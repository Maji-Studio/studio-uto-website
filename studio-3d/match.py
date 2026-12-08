"""Blender -b 'Studio Uto.blend' --python match.py -- OUT [percentage] [samples]."""
import math
from pathlib import Path
import subprocess
import sys

import bpy
import numpy as np
from mathutils import Matrix, Vector


sys.dont_write_bytecode = True
HERE=Path(__file__).resolve().parent
sys.path.insert(0,str(HERE))
import film_set
import remodel
from photo_solve import POSE, FOV, SUN_AZ, SUN_EL, SUN_SIZE, axes

args=sys.argv[sys.argv.index("--")+1:]
out=Path(args[0])
out.mkdir(parents=True,exist_ok=True)
percent=int(args[1]) if len(args)>1 else 100
samples=int(args[2]) if len(args)>2 else 64
photo=HERE.parent/"media/sicht-von-der-kueche-original.jpg"
source=bpy.data.scenes[0]
remodel.apply(source)
scene=bpy.data.scenes.new("Photo comparison")
bpy.context.window.scene=scene
for o in source.objects:
    if o.type=="MESH" and not o.name.startswith(("Linear ceiling","Entrance elevation")):
        scene.collection.objects.link(o)
        o.hide_render=False

# Close the same entrance side used for the interior bakes.
bpy.ops.mesh.primitive_cube_add(size=1,location=(0,-3.68,2.85))
closure=bpy.context.object
closure.name="Interior • lighting closure"
closure.scale=(14.4,.12,5.7)
closure.data.materials.append(bpy.data.materials[remodel.WHITE])
remodel.cycles(scene,samples)
scene.cycles.max_bounces=8
scene.cycles.transparent_max_bounces=12
scene.render.resolution_percentage=percent
scene.render.resolution_x=1500
scene.render.resolution_y=1000
scene.render.image_settings.color_mode="RGB"
scene.render.image_settings.file_format="PNG"
scene.view_settings.view_transform='AgX'
scene.view_settings.exposure=.5

world=bpy.data.worlds.new("Open sky")
world.use_nodes=True
scene.world=world
bg=world.node_tree.nodes.get("Background")
bg.inputs["Color"].default_value=(.86,.92,1,1)
bg.inputs["Strength"].default_value=10.2
# A camera ray sees the bright sky beyond the panes.
bg_cam=world.node_tree.nodes.new("ShaderNodeBackground")
bg_cam.inputs["Color"].default_value=(.79,.85,1.,1)
bg_cam.inputs["Strength"].default_value=4.5
def mix_sky():
    nodes=world.node_tree.nodes
    links=world.node_tree.links
    mixer=nodes.new("ShaderNodeMixShader")
    links.new(nodes.new("ShaderNodeLightPath").outputs["Is Camera Ray"],mixer.inputs[0])
    links.new(bg.outputs[0],mixer.inputs[1])
    links.new(bg_cam.outputs[0],mixer.inputs[2])
    links.new(mixer.outputs[0],nodes.get("World Output").inputs["Surface"])
mix_sky()

cam=bpy.data.objects.new("Comparison lens",bpy.data.cameras.new("Comparison lens"))
scene.collection.objects.link(cam)
scene.camera=cam
cam.data.sensor_fit="VERTICAL"
cam.data.sensor_height=24
def fov(degrees):
    cam.data.lens=cam.data.sensor_height/(2*math.tan(math.radians(degrees)/2))
def camera(position,target,angle):
    cam.location=film_set.three(position)
    cam.rotation_euler=(film_set.three(target)-cam.location).to_track_quat('-Z','Y').to_euler()
    fov(angle)

def lamp(name,kind,location,at,energy):
    data=bpy.data.lights.new(name,kind)
    data.energy=energy
    o=bpy.data.objects.new(name,data)
    scene.collection.objects.link(o)
    o.location=location
    o.rotation_euler=(Vector(at)-o.location).to_track_quat('-Z','Y').to_euler()
    return o

az,el=math.radians(SUN_AZ),math.radians(SUN_EL)
sun=lamp("Midday","SUN",(math.sin(az)*math.cos(el),math.cos(az)*math.cos(el),math.sin(el)),(0,0,0),18.)
sun.data.angle=math.radians(SUN_SIZE)

def materials(clay=False):
    for m in {s.material for o in scene.objects if o.type=="MESH" for s in o.material_slots}:
        chip=remodel.PALETTE.get(m.name)
        rgba=remodel.linear(chip[int(clay)]) if chip else tuple(m.diffuse_color)
        if clay and chip is None:
            other_cards={"Milk crate":"8a8a86","Terracotta":"8f8f8a","Soil":"2a2a28","Leaf":"4d544c"}
            rgba=remodel.linear(next((c for prefix,c in other_cards.items() if m.name.startswith(prefix)),"a0a09c"))
        m.use_nodes=True
        nodes=m.node_tree.nodes
        nodes.clear()
        shader=nodes.new("ShaderNodeBsdfTransparent" if m.name.startswith("Clear") else "ShaderNodeBsdfDiffuse")
        if not m.name.startswith("Clear"):
            shader.inputs["Color"].default_value=rgba
            if m.name==remodel.FLOOR and not clay:
                # The source file contains a seamless photograph of this aggregate.
                tex=nodes.new("ShaderNodeTexImage")
                tex.image=bpy.data.images["floor.jpg"]
                mix=nodes.new("ShaderNodeMixRGB")
                mix.blend_type="SOFT_LIGHT"
                mix.inputs[0].default_value=.64
                mix.inputs[1].default_value=rgba
                m.node_tree.links.new(tex.outputs["Color"],mix.inputs[2])
                m.node_tree.links.new(mix.outputs[0],shader.inputs["Color"])
        m.node_tree.links.new(shader.outputs[0],nodes.new("ShaderNodeOutputMaterial").inputs["Surface"])

def visibility(night, outside):
    remodel.draw_curtains(scene,night)
    for o in scene.objects:
        if o.type!="MESH":
            continue
        n=o.name
        o.hide_render=(n.startswith("Film set • ") and not night
                       or n.startswith("Stool • ") and night
                       or n.startswith(("Interior • ","Roof planes")) and outside)
    bpy.context.view_layer.update()

def render(name):
    scene.render.filepath=str(out/(name+".png"))
    bpy.ops.render.render(write_still=True)

def compare():
    # Retain both complete frames on top, with corresponding 1:1 details below.
    w=int(1500*percent/100)
    h=int(1000*percent/100)
    def ff(args):
        subprocess.run(["ffmpeg","-loglevel","error","-y",*map(str,args)],check=True)
    a,b=["-i",photo],["-i",out/"model.png"]
    ff([*a,*b,"-filter_complex",f"[0:v]scale={w}:{h},setsar=1[a];[a][1:v]blend=all_expr=(A+B)/2",
        "-frames:v","1",out/"overlay.png"])
    ff([*a,*b,"-filter_complex",f"[0:v]scale={w}:{h},split[a][b];[1:v]split[c][d];"
        f"[a]scale={w//2}:{h//2},setsar=1[e];[c]scale={w//2}:{h//2},setsar=1[f];"
        f"[b]crop={w//2}:{h//2}:{int(w*.46)}:{int(h*.27)},setsar=1[g];"
        f"[d]crop={w//2}:{h//2}:{int(w*.46)}:{int(h*.27)},setsar=1[i];"
        "[e][f]hstack[j];[g][i]hstack[k];[j][k]vstack","-frames:v","1",out/"side.png"])

def lines():
    # Rasterise the visible polygon edges against a triangle depth buffer in camera space.
    # Glazing supplies no depth: opening and railing edges must both remain visible.
    w=int(1500*percent/100)
    h=int(1000*percent/100)
    depth=np.full((h,w),np.inf,np.float32)
    pixels=np.zeros((h,w),bool)
    objects=[]
    f=h/(2*math.tan(math.radians(FOV)/2))
    for o in scene.objects:
        if o.type!="MESH" or o.hide_render:
            continue
        mesh=o.data
        xyz=np.array([v.co[:] for v in mesh.vertices])
        mat=np.asarray(cam.matrix_world.inverted() @ o.matrix_world)
        coords=xyz @ mat[:3,:3].T + mat[:3,3]
        z=-coords[:,2]
        uv=coords[:,:2]*[f,-f]/np.where(abs(z)>1e-6,z,1e-6)[:,None]+[w/2,h/2]
        mesh.calc_loop_triangles()
        edges=set()
        for poly in mesh.polygons:
            if mesh.materials[poly.material_index].name.startswith("Clear"):
                continue
            edges.update(poly.edge_keys)
        objects.append((edges,uv,z))
        for tri in mesh.loop_triangles:
            if mesh.materials[tri.material_index].name.startswith("Clear"):
                continue
            ids=list(tri.vertices)
            polygon=list(coords[ids])
            if z[ids].min()<.025:
                # Clip triangles crossing the eye plane before testing occlusion.
                clipped=[]
                for start,end in zip(polygon,polygon[1:]+polygon[:1]):
                    visible=start[2]<=-.025
                    if visible:
                        clipped.append(start)
                    if visible!=(end[2]<=-.025):
                        t=(-.025-start[2])/(end[2]-start[2])
                        clipped.append(start+t*(end-start))
                polygon=clipped
            for k in range(1,len(polygon)-1):
                tri_coords=np.array([polygon[0],polygon[k],polygon[k+1]])
                zs=-tri_coords[:,2]
                screen=tri_coords[:,:2]*[f,-f]/zs[:,None]+[w/2,h/2]
                a,b,c=screen
                lo=np.maximum(np.floor(screen.min(axis=0)).astype(int),0)
                hi=np.minimum(np.ceil(screen.max(axis=0)).astype(int)+1,[w,h])
                if np.any(lo>=hi):
                    continue
                iy,ix=np.ogrid[lo[1]:hi[1],lo[0]:hi[0]]
                vx,vy=ix+.5-a[0],iy+.5-a[1]
                e,g=b-a,c-a
                det=e[0]*g[1]-e[1]*g[0]
                if abs(det)<1e-7:
                    continue
                u=(vx*g[1]-vy*g[0])/det
                v=(e[0]*vy-e[1]*vx)/det
                mask=(u>=0)&(v>=0)&(u+v<=1)
                local=depth[lo[1]:hi[1],lo[0]:hi[0]]
                inv=(1-u-v)/zs[0]+u/zs[1]+v/zs[2]
                np.minimum(local,1/np.maximum(inv,1e-6),out=local,where=mask)
    for edges,uv,z in objects:
        for i,j in edges:
            if min(z[i],z[j])<.025:
                continue
            p,q=uv[i],uv[j]
            if np.any(np.maximum(p,q)<0) or np.any(np.minimum(p,q)>=[w,h]):
                continue
            n=min(8000,max(2,int(np.linalg.norm(q-p)*1.5)))
            t=np.linspace(0,1,n)
            xy=(p+(q-p)*t[:,None]).astype(int)
            x,y=xy.T
            valid=(x>=0)&(x<w)&(y>=0)&(y<h)
            x,y,t=x[valid],y[valid],t[valid]
            visible=1/((1-t)/z[i]+t/z[j]) <= depth[y,x]+.035
            pixels[y[visible],x[visible]]=True
    rgb=subprocess.check_output(["ffmpeg","-v","error","-i",str(photo),"-vf",f"scale={w}:{h}","-f","rawvideo","-pix_fmt","rgb24","-"])
    rgb=np.frombuffer(rgb,np.uint8).reshape(h,w,3).copy()
    rgb[pixels]=(.24*rgb[pixels]+.76*np.array([250,75,20])).astype(np.uint8)
    subprocess.run(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","rgb24","-s",f"{w}x{h}","-i","-","-frames:v","1",str(out/"lines.png")],input=rgb.tobytes(),check=True)

visibility(False,False)
materials()
r,u,d=axes(POSE)
cam.matrix_world=Matrix(np.vstack([r,u,-d]).T.tolist()).to_4x4()
cam.location=Vector(POSE[:3])
fov(FOV)
render("model")
compare()
lines()

visibility(False,True)
scene.view_settings.exposure=0
sun.data.energy=3.0
materials(clay=True)
camera([3,11,80],[0,2.3,0],12)
scene.render.resolution_y=938
bg.inputs["Strength"].default_value=.95
bg_cam.inputs["Strength"].default_value=1.0
render("outside")

visibility(True,False)
sun.hide_render=True
bg.inputs["Strength"].default_value=0
bg_cam.inputs["Strength"].default_value=0
film_set.lamps(scene)
spot=lamp("Truss spot","SPOT",film_set.three([-1.2,5.12,2.2]),film_set.three([-5.6,.9,-.6]),1000)
spot.data.spot_size=.72
spot.data.spot_blend=.7
spot.data.shadow_soft_size=.12
inside=film_set.SET["camera"]
camera(inside["position"],inside["target"],inside["fov"])
scene.render.resolution_y=1000
render("set")
visibility(True,True)
bg_cam.inputs["Strength"].default_value=.32
camera([-2.5,3,60],[-3.5,2.8,0],12)
scene.render.resolution_y=938
render("set-outside")
