"""Render emission-only delivery proofs from the bake mesh and its actual encoded texels.

The offscreen rasterizer records perspective-correct UVs and material IDs.
This lets all three GI panels share exactly the same camera samples.
"""
import json
import math
import re
import sys
import subprocess
from pathlib import Path

import bpy
import gpu
import numpy as np
from gpu_extras.batch import batch_for_shader
from mathutils import Matrix, Vector, geometry
sys.dont_write_bytecode = True
sys.path.insert(0,str(Path(__file__).resolve().parent))
from film_set import SET, three
from mesh_parts import Parts
from photo_solve import POSE, FOV, axes
import remodel

GAIN = dict(sky=2.1, sun=11., tubes=1.5, set=.22, fill=.2, evening=6., spot=3.2)
TINT = dict(sky="f3f5f6", sun="fff1dc", tubes="ffd9ad", set="ffe6c4", evening="ff8f3d", spot="fff1dc")
ROOT = Path(__file__).resolve().parents[1]


def sharp(code, data, *args):
    result = subprocess.run(["node", "-e", """
const sharp = require('sharp');
const b = []; process.stdin.on('data', c=>b.push(c));
process.stdin.on('end',async()=>{const input=Buffer.concat(b);""" + code + """
}).on("error", e=>{console.error(e);process.exit(1)});""", *map(str,args)], cwd=ROOT,
                            input=data, stdout=subprocess.PIPE, check=True)
    return result.stdout


def delivered(samples):
    h,w = samples.shape
    data = sharp("""
const w=+process.argv[1],h=+process.argv[2];
const webp=await sharp(input,{raw:{width:w,height:h,channels:1}})
  .resize(Math.min(w,2048),Math.min(h,2048),{kernel:'lanczos3'}).webp({quality:90}).toBuffer();
process.stdout.write(await sharp(webp).removeAlpha().extractChannel(0).raw().toBuffer());
""", samples[::-1].tobytes(), w, h)
    return np.frombuffer(data,np.uint8).reshape(min(h,2048),min(w,2048))[::-1]


def rgb(chip):
    return np.array(remodel.linear(chip)[:3],np.float32)


def aces(value, exposure):
    v = (value*exposure/.6) @ np.float32([[.59719,.076,.0284],[.35458,.90834,.13383],[.04823,.01566,.83777]])
    v = (v*(v+.0245786)-.000090537)/(v*(.983729*v+.432951)+.238081)
    v = np.clip(v @ np.float32([[1.60475,-.10208,-.00327],[-.53108,1.10813,-.07276],[-.07367,-.00605,1.07602]]),0,1)
    return np.where(v <= .0031308,12.92*v,1.055*np.power(v,1/2.4)-.055)


def lens(position, target, fov, size, at=(.5,.5), exterior=False):
    w,h=size
    p,t=three(position),three(target)
    rotation=(t-p).to_track_quat("-Z","Y")
    span=(t-p).length*2*math.tan(math.radians(fov)/2)
    p += rotation @ Vector((-(at[0]-.5)*span*w/h,(at[1]-.5)*span,0))
    return p,rotation.to_matrix(),fov,size,exterior


def exterior_lens(position,target,fit,rise,at):
    size=(1440,900)
    p,t=np.array(position),np.array(target)
    direction=p-t
    factor=max(1, max(fit,rise*1.6)/(np.linalg.norm(direction)*2*math.tan(math.radians(6))*1.6))
    return lens(t+factor*direction,t,12,size,at,exterior=True)


def photo(size):
    return Vector(POSE[:3]), Matrix(np.vstack([axes(POSE)[0],axes(POSE)[1],-axes(POSE)[2]]).T.tolist()),FOV,size,False


def stage_mats(targets):
    # Runtime-only dressing for the yoga regression camera. Use the floor's
    # own affine UV mapping, just as the stage does for its twelve loose mats.
    floor=next(obj for obj in targets if obj.name.startswith("Terrazzo"))
    face=next(face for face in floor.data.polygons if face.normal.z>.9)
    xy=[(*floor.data.vertices[i].co[:2],1.) for i in face.vertices]
    st=[floor.data.uv_layers.active.data[i].uv[:] for i in face.loop_indices]
    mapping=np.linalg.lstsq(xy,st,rcond=None)[0]
    parts=Parts()
    for row in range(3):
        for col in range(4):
            parts.box((-5.7+1.45*col,1.9-2.05*row,.008),(.62,1.8,.012),"Proof mat")
    mats=parts.finish(bpy.context.scene,"Proof • yoga mats")
    layer=mats.data.uv_layers.new(name="lm")
    for loop in mats.data.loops:
        co=mats.data.vertices[loop.vertex_index].co
        layer.data[loop.index].uv=np.array([co.x,co.y,1.]) @ mapping
    globes=[]
    for x,z in [(-6.2,2.6),(-6.3,-.9),(-3.55,2.7),(-.75,.15),(-2.1,-2.75)]:
        bpy.ops.mesh.primitive_uv_sphere_add(segments=12,ring_count=8,radius=.11,location=(x,-z,.13))
        obj=bpy.context.object
        obj.name="Proof • yoga lantern"
        mat=bpy.data.materials.get("Proof globe") or bpy.data.materials.new("Proof globe")
        obj.data.materials.append(mat)
        globes.append(obj)
    return [mats,*globes]


class Raster:
    def __init__(self, targets, ground):
        gpu.init()
        info=gpu.types.GPUShaderCreateInfo()
        stage=gpu.types.GPUStageInterfaceInfo("uv_proof")
        stage.smooth("VEC2","st")
        stage.flat("FLOAT","materialID")
        info.vertex_in(0,"VEC3","position")
        info.vertex_in(1,"VEC2","uv")
        info.vertex_in(2,"FLOAT","material")
        info.vertex_out(stage)
        info.push_constant("MAT4","mvp")
        info.fragment_out(0,"VEC4","result")
        info.vertex_source("void main(){st=uv;materialID=material;gl_Position=mvp*vec4(position,1);}")
        info.fragment_source("void main(){result=vec4(st,materialID,1./gl_FragCoord.w);}")
        self.shader=gpu.shader.create_from_info(info)
        self.objects=[]
        self.names=[("",False)]
        for obj in [*targets, ground, *stage_mats(targets)]:
            mesh=obj.data
            mesh.calc_loop_triangles()
            xyz=np.empty((len(mesh.vertices),3),np.float32)
            mesh.vertices.foreach_get("co",xyz.ravel())
            uv=np.empty((len(mesh.loops),2),np.float32)
            mesh.uv_layers.active.data.foreach_get("uv",uv.ravel())
            vertex=np.empty(len(mesh.loops),np.int32)
            mesh.loops.foreach_get("vertex_index",vertex)
            n=len(mesh.loop_triangles)
            tri=np.empty((n,3),np.int32)
            mesh.loop_triangles.foreach_get("loops",tri.ravel())
            index=np.empty(n,np.int32)
            mesh.loop_triangles.foreach_get("material_index",index)
            ids=[]
            for slot in obj.material_slots:
                name="Ground" if obj==ground else slot.material.name
                key=(name,obj.name.startswith("Film set • "))
                if key not in self.names:
                    self.names.append(key)
                ids.append(self.names.index(key))
            for two_sided in (False,True):
                visible=[i for i,id_ in enumerate(ids) if not self.names[id_][0].startswith("Clear")
                         and self.names[id_][0].startswith("Black molton")==two_sided]
                mask=np.isin(index,visible)
                if not mask.any():
                    continue
                loops=tri[mask].ravel()
                attributes={"position":xyz[vertex[loops]],"uv":uv[loops],
                            "material":np.repeat(np.array(ids,np.float32)[index[mask]],3)}
                self.objects.append((obj,two_sided,batch_for_shader(self.shader,"TRIS",attributes)))
        code=(ROOT/"src/components/studio-3d/stage.ts").read_text()
        cards=re.findall(r'\["([^"]+)", "#([a-f0-9]+)"\]',code.split("const card:")[1].split("];")[0])
        cards.append(("Proof mat","3a3a38"))
        self.card=np.array([rgb("77777a" if prop and name.startswith("Graphite") else
                                next((chip for prefix,chip in cards if name.startswith(prefix)),"a0a09c"))
                            for name,prop in self.names])

    def frame(self, setup, night, show_set=True):
        pos,rotation,angle,(w,h),outside=setup
        remodel.draw_curtains(bpy.context.scene,night)
        bpy.context.view_layer.update()
        view=rotation.to_4x4()
        view.translation=pos
        f=1/math.tan(math.radians(angle)/2)
        proj=Matrix(((f*h/w,0,0,0),(0,f,0,0),(0,0,-1.00033,-.20003),(0,0,-1,0)))
        vp=proj @ view.inverted()
        w,h=w*2,h*2
        fb=gpu.types.GPUOffScreen(w,h,format="RGBA32F")
        with fb.bind():
            target=gpu.state.active_framebuffer_get()
            target.clear(color=(0,0,0,0),depth=1)
            gpu.state.depth_mask_set(True)
            gpu.state.depth_test_set("LESS")
            self.shader.bind()
            for obj,two,batch in self.objects:
                name=obj.name
                if (name.startswith("Proof • yoga") and show_set or
                    name.startswith("Film set • ") and (not night or not show_set) or
                    name.startswith("Stool • ") and (night or not show_set) or
                    name.startswith("Interior • ") and outside):
                    continue
                gpu.state.face_culling_set("NONE" if two else "BACK")
                self.shader.uniform_float("mvp",vp @ obj.matrix_world)
                batch.draw(self.shader)
            data=np.array(target.read_color(0,0,w,h,4,0,"FLOAT"),np.float32).reshape(h,w,4)[::-1].copy()
            gpu.state.face_culling_set("NONE")
            gpu.state.depth_test_set("NONE")
        fb.free()
        return data


def sample(image, uv):
    h,w=image.shape
    x=np.clip(uv[:,:,0]*w-.5,0,w-1)
    y=np.clip(uv[:,:,1]*h-.5,0,h-1)
    i,j=x.astype(np.int32),y.astype(np.int32)
    dx,dy=x-i,y-j
    ni,nj=np.minimum(i+1,w-1),np.minimum(j+1,h-1)
    return ((image[j,i]*(1-dx)+image[j,ni]*dx)*(1-dy)+
            (image[nj,i]*(1-dx)+image[nj,ni]*dx)*dy).astype(np.float32)


def shade(frame, raster, maps, weights, fog=None, part=None, glow=False):
    uv,ids=frame[:,:,:2],frame[:,:,2].astype(np.int32)
    bg=rgb(fog) if fog else np.zeros(3,np.float32)
    ground=ids==raster.names.index(("Ground",False))
    light=np.zeros((*ids.shape,3),np.float32)
    ground_day=np.zeros_like(light)
    ground_lamps=np.zeros_like(light)
    open_day=np.zeros(3,np.float32)
    for name,amount in weights.items():
        if name=="fill":
            tint=bg*4.2
        else:
            tint=rgb(TINT[name])
        k=tint*GAIN[name]*amount
        if part:
            values=sample(maps[name,part],uv)
        else:
            encoded,scale=maps[name]
            values=(sample(encoded,uv)/255)**2*scale
        light+=values[:,:,None]*k
        if ground.any() and "ground-"+name in maps:
            texture,scale=maps["ground-"+name]
            values=(sample(texture,uv)/255)**2*scale
            if name in ("sky","fill","sun","evening"):
                ground_day+=values[:,:,None]*k
                far={"sky":1,"fill":1,"sun":math.sin(math.radians(34))/math.pi,
                     "evening":math.sin(math.radians(11))/math.pi}[name]
                open_day+=k*far
            else:
                ground_lamps+=values[:,:,None]*k
    colour=light*raster.card[ids]
    if glow:
        for i,(name,prop) in enumerate(raster.names):
            if name.startswith("Opal"):
                colour[ids==i]+=rgb("ffe6c4" if prop else "ffe2b8")*(
                    6*weights.get("set",0) if prop else .03+5*weights.get("tubes",0))
    if ("Proof globe",False) in raster.names:
        colour[ids==raster.names.index(("Proof globe",False))]=rgb("ffb060")*7
    colour[ids==0]=bg
    if ground.any():
        shade=np.clip(ground_day[ground]/np.maximum(open_day,1e-4),0,1.6)
        day=min(1,float(np.linalg.norm(open_day))*4)
        boundary=np.max(np.abs(uv[ground]-.5),axis=1)
        edge=np.clip((.5-boundary)/.14,0,1)
        edge=(edge*edge*(3-2*edge))[:,None]
        colour[ground]=bg*(1+edge*day*(shade-1))+.5*ground_lamps[ground]*edge
    return colour


def pixels(colour,exposure):
    h,w,_=colour.shape
    display=aces(colour.reshape(h//2,2,w//2,2,3).mean(axis=(1,3)),exposure)
    return np.rint(display*255).astype(np.uint8)


def save(out,name,picture,labels=()):
    h,w=picture.shape[:2]
    image=sharp("""
let image=sharp(input,{raw:{width:+process.argv[1],height:+process.argv[2],channels:3}});
const labels=JSON.parse(process.argv[3]), w=+process.argv[1];
if(labels.length){
 const panel=w/labels.length;
 const text=labels.map((s,i)=>'<text x="'+(i*panel+16)+'" y="26" fill="white" font-family="Helvetica" font-size="18">'+s+'</text>').join('');
 const header=Buffer.from('<svg width="'+w+'" height="40"><rect width="100%" height="40" fill="#202020"/>'+text+'</svg>');
 image=image.extend({top:40,bottom:0,left:0,right:0,background:'#202020'}).composite([{input:header,top:0,left:0}]);
}
process.stdout.write(await image.png().toBuffer());
""",picture.tobytes(),w,h,json.dumps(labels))
    (out/(name+".png")).write_bytes(image)
    print("PROOF",name,flush=True)


def detail_metrics(targets, maps):
    # The same world-space patch on each finish, independent of atlas placement.
    for prop in ("raw ceiling","kitchen soffit","entrance return"):
        obj=next(o for o in targets if o.name.startswith("Interior • "+prop))
        mesh=obj.data
        face=mesh.polygons[0]
        st=np.array([mesh.uv_layers.active.data[i].uv[:] for i in face.loop_indices])
        if len(st)!=4:
            # A GLB importer returns triangles. Recover the quad corners by position.
            corners={}
            for f in mesh.polygons:
                for vert,loop in zip(f.vertices,f.loop_indices):
                    corners[tuple(mesh.vertices[vert].co[:])]=mesh.uv_layers.active.data[loop].uv[:]
            points=list(corners)
            start=np.array(min(points))
            edges=sorted((p for p in points if not np.allclose(start,p)),key=lambda p:np.linalg.norm(p-start))
            st=np.array([corners[tuple(start)],corners[edges[0]],corners[edges[2]],corners[edges[1]]])
        t=np.linspace(.22,.78,80)
        for layer in ("sky","sun"):
            if layer not in maps:
                continue
            encoded,scale=maps[layer]
            tile=st[0]+t[:,None,None]*(st[1]-st[0])+t[None,:,None]*(st[-1]-st[0])
            irradiance=(sample(encoded,tile)/255)**2*scale
            hp=irradiance[1:-1,1:-1]-(irradiance[1:-1,:-2]+irradiance[1:-1,2:]+
                                       irradiance[:-2,1:-1]+irradiance[2:,1:-1])/4
            print("DETAIL",prop,layer,"p90 high-pass",round(float(np.percentile(abs(hp),90)),6),flush=True)


def probe(targets, maps):
    encoded, scale = maps["set"]
    for prefix, lateral in [("Film set • paper sweep",0),("Seamless white",-3.05),("Seamless white",3.05)]:
        obj = next(o for o in targets if o.name.startswith(prefix))
        mesh = obj.data
        mesh.calc_loop_triangles()
        uv = mesh.uv_layers.active.data
        readings = []
        for y in np.linspace(lateral-.06,lateral+.06,5):
            for z in np.linspace(1.32,1.44,5):
                # Probe the front-facing vertical sheet from inside the room.
                ray = Vector((.5,y,z))
                hits = []
                for tri in mesh.loop_triangles:
                    if tri.normal.x < .98:
                        continue
                    a,b,c = [obj.matrix_world @ mesh.vertices[i].co for i in tri.vertices]
                    hit = geometry.intersect_ray_tri(a,b,c,Vector((-1,0,0)),ray)
                    if hit is not None:
                        st = [Vector((*uv[i].uv,0)) for i in tri.loops]
                        point = geometry.barycentric_transform(hit,a,b,c,*st)
                        hits.append((hit.x,point))
                if hits:
                    st = max(hits,key=lambda h:h[0])[1]
                    readings.append(float((sample(encoded,np.array([[[st.x,st.y]]]))[0,0]/255)**2*scale))
        if readings:
            print("PROBE",prefix,lateral,"median",np.median(readings),flush=True)

    obj=next(o for o in targets if o.name.startswith("Film set • paper sweep"))
    mesh=obj.data
    mesh.calc_loop_triangles()
    triangles=[]
    for tri in mesh.loop_triangles:
        if tri.normal.x>.99:
            xyz=[obj.matrix_world @ mesh.vertices[i].co for i in tri.vertices]
            st=[Vector((*mesh.uv_layers.active.data[i].uv,0)) for i in tri.loops]
            triangles.append((xyz,st))
    def edge_values(y):
        coords=[]
        for z in np.linspace(.52,2.77,301):
            for xyz,st in triangles:
                hit=geometry.intersect_ray_tri(*xyz,Vector((-1,0,0)),Vector((0,y,z)))
                if hit is not None:
                    point=geometry.barycentric_transform(hit,*xyz,*st)
                    coords.append((point.x,point.y))
                    break
        return (sample(encoded,np.array(coords)[None,:,:])/255)**2
    for side in (-1,1):
        edge=edge_values(side*1.5499)
        inner=edge_values(side*1.49)
        print("PAPER EDGE",side,"under half of adjacent paper",int(np.sum(edge<.5*inner)),"of",edge.size,flush=True)


def run(scene,targets,ground,meta,maps,out,production):
    out.mkdir(parents=True,exist_ok=True)
    if production:
        previous=json.loads((ROOT/"public/studio-3d/baked/bake.json").read_text())
        def shape(value):
            if isinstance(value,dict):
                return {key:shape(item) for key,item in value.items()}
            if isinstance(value,list):
                return [shape(item) for item in value]
            return "number" if isinstance(value,(float,int)) else type(value).__name__
        if shape(meta)!=shape(previous):
            raise ValueError("Production metadata differs from the shipped seven-layer schema")
        print("Verified seven atlas/ground pairs, floor correspondence and set metadata",flush=True)
    for key,value in list(maps.items()):
        if isinstance(value,tuple):
            encoded,scale=value
            maps[key]=(delivered(encoded),scale)
    if "set" in maps:
        probe(targets,maps)
    detail_metrics(targets,maps)
    raster=Raster(targets,ground)
    prefix="final-" if production else ""
    pos,at=SET["camera"]["position"],SET["camera"]["target"]
    wide=lens(pos,at,50,(1440,900),(.6,.5))
    tall=lens(pos,at,80,(390,844))
    for name,cam in [("set-web-1440",wide),("set-web-390",tall)]:
        if "set" not in maps:
            break
        frame=raster.frame(cam,True)
        isolated=shade(frame,raster,maps,{"set":1},glow=True)
        img=pixels(isolated,.85)
        save(out,prefix+name,img)
        if name=="set-web-1440":
            gear=np.isin(frame[:,:,2].astype(int),[i for i,(_,prop) in enumerate(raster.names) if prop])
            yy,xx=np.nonzero(gear)
            print("Prop pixels inside text footprint",int(gear[round(.78*gear.shape[0]):,:gear.shape[1]//2].sum()),"of",int(gear.sum()),flush=True)
            print("Set frame bounds (pixels)",(xx.min()//2,yy.min()//2,xx.max()//2,yy.max()//2),flush=True)
            mix={"set":1,"spot":.3,"tubes":.03,"fill":1}
            if mix.keys() <= maps.keys():
                save(out,prefix+"set-scenario",pixels(shade(frame,raster,maps,mix,"2b4c8c",glow=True),.85*(1-.5*.3)))
            crop=isolated[max(0,yy.min()-20):yy.max()+21,max(0,xx.min()-20):xx.max()+21]
            save(out,prefix+"set-crop",np.rint(255*aces(crop,.85)).astype(np.uint8))
    continuity=[]
    if {"sky","sun"} <= maps.keys():
        frame=raster.frame(photo((1500,1000)),False)
        hero=pixels(shade(frame,raster,maps,{"sky":1,"sun":1},"e3ebf6"),1)
        save(out,prefix+"hero",hero)
        continuity.append((photo((1500,1000)),False,True,{"sky":1,"sun":1},"e3ebf6",1,False,hero))
    outs=[("tag-exterior",[3,11,80],[0,2.3,0],False,{"sky":1,"sun":1,"fill":1},"a9a9a6",1),
          ("abend-exterior",[36,30,50],[0,1.6,0],False,{"sky":.3,"evening":1,"fill":1},"c98f66",1),
          ("dunkel-exterior",[-2.5,3,60],[-3.5,2.8,0],True,{"set":1,"tubes":.03,"spot":.3,"fill":1},"2b4c8c",.85),
          ("yoga-exterior",[7,50,36],[-3.5,.6,.2],False,{"sky":.22,"tubes":.07,"fill":1},"6a6134",1)]
    for name,p,t,night,weights,fog,exposure in outs:
        if not weights.keys() <= maps.keys():
            continue
        framing={"tag-exterior":(30,14,(.70,.47)),"abend-exterior":(36,22,(.68,.55)),
                 "dunkel-exterior":(28,14,(.60,.50)),"yoga-exterior":(30,21,(.63,.58))}
        setup=exterior_lens(p,t,*framing[name])
        show_set=name!="yoga-exterior"
        frame=raster.frame(setup,night,show_set)
        exterior=pixels(shade(frame,raster,maps,weights,fog,glow=True),exposure)
        save(out,prefix+name,exterior)
        continuity.append((setup,night,show_set,weights,fog,exposure,True,exterior))
    if production:
        old_targets,old_ground,old_maps=shipped_maps()
        old_raster=Raster(old_targets,old_ground)
        rows=[]
        for setup,night,show_set,weights,fog,exposure,glow,current in continuity:
            old_frame=old_raster.frame(setup,night,show_set)
            previous=pixels(shade(old_frame,old_raster,old_maps,weights,fog,glow=glow),exposure)
            if not glow:
                # Fixed shooting-wall crop excludes glazing. Measure the
                # bright window pattern in the two matched hero frames.
                crop=np.s_[310:714,75:805]
                before=previous[crop].mean(axis=2)>200
                after=current[crop].mean(axis=2)>200
                overlap=np.logical_and(before,after).sum()/np.logical_or(before,after).sum()
                print("PROBE hero bright-patch overlap",float(overlap),flush=True)
            compare=np.hstack([previous,current])
            thumb=sharp("process.stdout.write(await sharp(input,{raw:{width:+process.argv[1],height:+process.argv[2],channels:3}}).resize(960,300,{fit:'contain',background:'#202020'}).raw().toBuffer());",compare.tobytes(),compare.shape[1],compare.shape[0])
            rows.append(np.frombuffer(thumb,np.uint8).reshape(300,960,3))
        save(out,"final-continuity",np.vstack(rows),("Previous delivery","Production rebake"))
        print("BAKED production scales",json.dumps(meta["layers"]),flush=True)
        return
    for name in ("sky","sun","tubes","set"):
        if (name,"direct") not in maps:
            continue
        size=(640,426)
        camera=(photo(size) if name in ("sky","sun") else
                lens(pos,at,50,size) if name=="set" else lens([-2.6,1.6,1.4],[4,1.4,-.3],56,size))
        frame=raster.frame(camera,name in ("tubes","set"))
        direct=shade(frame,raster,maps,{name:1},part="direct")
        bounce=shade(frame,raster,maps,{name:1},part="indirect")
        total=direct+bounce
        ids=frame[:,:,2].astype(int)
        visible=(ids>0)&(ids!=raster.names.index(("Ground",False)))
        print("GI",name,"visible linear indirect fraction",float(bounce[visible].sum()/max(total[visible].sum(),1e-6)),flush=True)
        save(out,"gi-"+name,np.hstack([pixels(v,1) for v in (direct,bounce,total)]),("Direct","Indirect","Direct + indirect"))
        if name=="set":
            occluded=total*sample(maps["ao"],frame[:,:,:2])[:,:,None]
            # A native two-times detail of the paper, feet and floor contacts.
            h,w=frame.shape[:2]
            left=w//4
            top=round(.61*h)
            panels=[np.vstack((pixels(v,1),np.rint(255*aces(v[top:top+210,left:left+w//2],1)).astype(np.uint8)))
                    for v in (total,occluded)]
            print("AO visible energy retained",float(occluded[visible].sum()/total[visible].sum()),flush=True)
            save(out,"ao-compare",np.hstack(panels),("Direct + indirect","Same light × closed-room AO"))

def shipped_maps():
    # Use an already packed in-repository GLB as a baseline for the delivery proof.
    source = ROOT/"public/studio-3d/baked"
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene=bpy.context.scene
    bpy.ops.import_scene.gltf(filepath=str(source/"studio-baked.glb"))
    targets=[o for o in scene.objects if o.type=="MESH"]
    bpy.ops.mesh.primitive_plane_add(size=64,location=(0,0,-.24))
    ground=bpy.context.object
    ground.name="Ground"
    ground.data.materials.append(bpy.data.materials.new("Ground clay"))
    meta=json.loads((source/"bake.json").read_text())
    maps={}
    for key in [prefix+name for name in GAIN for prefix in ("","ground-")]:
        image=bpy.data.images.load(str(source/(key+".webp")))
        image.colorspace_settings.name="Non-Color"
        w,h=image.size
        rgba=np.empty((h,w,4),np.float32)
        image.pixels.foreach_get(rgba.ravel())
        maps[key]=(np.rint(rgba[:,:,0]*255).astype(np.uint8),meta["layers"][key.removeprefix("ground-")][
            "groundScale" if key.startswith("ground-") else "scale"])
    return targets,ground,maps


def shipped_reference():
    targets,ground,maps=shipped_maps()
    if "set" in maps:
        probe(targets,maps)
    detail_metrics(targets,maps)
    if "--metrics-only" in sys.argv:
        return
    raster=Raster(targets,ground)
    cam=lens(SET["camera"]["position"],SET["camera"]["target"],50,(1440,900),(.6,.5))
    colour=shade(raster.frame(cam,True),raster,maps,{"set":1},glow=True)
    out=Path(sys.argv[-1])
    out.mkdir(parents=True,exist_ok=True)
    save(out,"previous-set-crop",np.rint(255*aces(colour[700:1460,1020:2460],.85)).astype(np.uint8))


if __name__=="__main__":
    sys.dont_write_bytecode=True
    shipped_reference()
