"""Photo-facing shell, fittings and blackout props. All dimensions are in metres, Z up."""
import math

import bpy
import numpy as np
from mathutils import Vector

from mesh_parts import Parts
from photo_solve import GLASS, POSE, intersect
import film_set

WHITE = "Mineral white • shooting wall"
FLOOR = "Polished aggregate • actual studio floor"
BLUE = "Petrol enamel • rolled steel"
RED = "Oxblood • heating elements"
FRAME = "Window aluminium"
GLAZING = "Clear window glazing"
CONCRETE = "Cast concrete"
PANEL = "Acoustic panel"
SOFFIT = "Exposed ceiling concrete"
TRUSS = "Truss aluminium"
CHROME = "Chrome"
HEAD = "Moving head"
CLOTH = "Black molton"

# Photo chips are display sRGB. Clay chips are also used by the comparison renderer.
PALETTE = {
    WHITE: ("a4b3a9", "e2e2de"), FLOOR: ("87918a", "b4b4b0"),
    FRAME: ("9eaea9", "b9b9b5"), GLAZING: ("e4eaf3", "f4f6f6"),
    "Powder coat": ("a7b1a9", "d2d2ce"), CONCRETE: ("9a9f87", "96968f"),
    RED: ("82402c", "6a6a67"), BLUE: ("184452", "55585a"),
    CLOTH: ("0e201f", "161615"), PANEL: ("c2cebd", "dcdcd7"),
    SOFFIT: ("878879", "96968f"), TRUSS: ("bac2b4", "b9b9b5"),
    HEAD: ("142320", "232322"), CHROME: ("a7b3a7", "b0b0ac"),
    "Honey beech": ("e3c185", "c9a276"), "Rubber": ("1c312c", "1a1a19"),
    "Graphite": ("343a39", "232322"), "Power line": ("835e05", "55585a"),
    "Drawing paper": ("dad9cf", "ecece8"), "Opal diffuser": ("e4e3d9", "e8e8e4"),
    "Painted parapet": ("8e9287", "d6d6d1"),
    "Stainless steel": ("a3ada9", "b0b0ac"),
}


def linear(hexcode):
    srgb = [int(hexcode[i:i+2], 16)/255 for i in (0, 2, 4)]
    return tuple(c/12.92 if c <= .04045 else ((c+.055)/1.055)**2.4 for c in srgb)+(1,)


def drop(scene, prefix):
    obj = next(o for o in scene.objects if o.name.startswith(prefix))
    name = obj.name
    bpy.data.objects.remove(obj, do_unlink=True)
    return name


def windows(scene):
    for index, (left, right, bars) in enumerate([
        (-6.95, -4.05, [-6.65, -6.31, -5.41, -4.51]),
        (-3.20, -.04, [-2.91, -2.59, -1.66, -.74]),
    ]):
        name = drop(scene, f"Window bay 0{index+1}")
        p = Parts()
        width, middle = right-left, (right+left)/2
        # The sill, jamb and head are deeper than the narrow aluminium glazing bars.
        p.box((middle, GLASS, 2.52),(width,.15,.58), "Painted parapet")
        p.box((middle, GLASS, 5.11),(width,.15,1.18), WHITE)
        for low, high, rail in [(0,2.23,1.09),(2.81,4.52,3.76)]:
            for z in (low+.025,high-.025):
                p.box((middle,GLASS,z),(width,.095,.05),FRAME)
            p.box((middle,GLASS,rail),(width,.065,.063),FRAME)
            for x in [left+.024,*bars,right-.024]:
                p.box((x,GLASS,(low+high)/2),(.065 if low else .091,.08,high-low),FRAME)
            if low == 0:
                # The door leaf closes inside a recessed fixed lining.
                for z in (.059,high-.077):
                    p.box((middle,GLASS-.025,z),(width,.072,.082),FRAME)
            # One transparent sheet. The framing supplies the visible pane divisions.
            p.part([(left,GLASS+.01,low),(right,GLASS+.01,low),(right,GLASS+.01,high),(left,GLASS+.01,high)],
                   [(0,1,2,3)],GLAZING)
        # The upper light has a diagonal steel stay outside the glass.
        if index==0:
            p.tube(intersect((746,275),1,3.81),intersect((780,340),1,3.81),.033,"Powder coat",6)
            # A second diagonal is visible chiefly in silhouette on the white wall.
            p.tube((-5.97,3.79,.16),(-4.06,3.79,4.51),.051,"Powder coat",6)
        p.finish(scene,name)

    # Preserve the kitchen structure. Replace just the high-bay pier and its bearing block.
    facade = next(o for o in scene.objects if o.name.startswith("Long façade"))
    import bmesh
    bm = bmesh.new()
    bm.from_mesh(facade.data)
    bmesh.ops.delete(bm, geom=[v for v in bm.verts if -4<v.co.x<-3 or (v.co.x < -6.75 and 2.3 < v.co.z < 2.7)], context='VERTS')
    bm.to_mesh(facade.data)
    bm.free()
    p = Parts()
    p.box((-3.625,3.45,2.85),(.85,.28,5.7),CONCRETE)
    p.box((-3.58,3.25,2.31),(.73,.29,.31),CONCRETE)
    p.finish(scene,"Window pier • high bay")
    name = drop(scene,"Paired ribbed radiators • -")
    p = Parts()
    for x, width in [(-3.87,.27),(-3.36,.40)]:
        for lo,hi in [(.11,1.9),(2.81,4.52)]:
            for z in (lo+.03,hi-.03):
                p.tube((x-width/2,3.174,z),(x+width/2,3.174,z),.031,RED)
            for cx in np.linspace(x-width/2+.022,x+width/2-.022,6):
                p.tube((cx,3.163,lo),(cx,3.163,hi),.023,RED)
    for x in [-3.73,-3.62]:
        p.tube((x,3.14,.025),(x,3.14,5.08),.013,RED)
        p.tube((x,3.14,2.07),(x+.27,3.14,2.07),.015,RED)
        p.tube((x+.27,3.14,2.07),(x+.27,3.14,1.9),.015,RED)
    p.finish(scene,name)


def curtains(scene):
    drop(scene, "Pleated black molton • -6.6")
    for prefix, left, right in [("-3.8",-4.67,-3.82),("-0.5",-.94,-.10)]:
        name = drop(scene, "Pleated black molton • "+prefix)
        p = Parts()
        verts = []
        n = 48
        for i in range(n+1):
            t = i/n
            wave = math.cos(12*math.pi*t)
            for z in (.026,2.6,5.13):
                x = left+(right-left)*t + .044*(1-z/5.13)*(2*t-1)
                y = 3.135+.053*wave+.014*math.sin(t*11+z)
                # Hang the cloth in front of the heating pipes, on the same sightline.
                x = POSE[0]+(x-POSE[0])*(y-.115-POSE[1])/(y-POSE[1])
                verts.append((x,y-.115,z))
        p.part(verts, [(i*3+j,i*3+j+3,i*3+j+4,i*3+j+1) for i in range(n) for j in range(2)],CLOTH)
        # The outer fold returns into the jamb. It cuts the last stripe of direct sun.
        p.part([verts[0],(left,3.44,.026),(left,3.44,5.13),verts[2]],[(0,1,2,3)],CLOTH)
        p.finish(scene,name)


def rig(scene):
    p = Parts()
    name = drop(scene,"Box truss")
    # Rectangular perimeter and centre bridge. Narrow double chords face the camera.
    def span(a,b):
        a,b = Vector(a),Vector(b)
        side = (b-a).normalized().cross(Vector((0,0,1)))*.031
        rise = Vector((0,0,.235))
        count = round((b-a).length/.38)
        for dy in [side,-side]:
            for dz in [Vector((0,0,0)),rise]:
                p.tube(a+dy+dz,b+dy+dz,.018,TRUSS)
            for i in range(count):
                v = a.lerp(b,i/count)+dy
                w = a.lerp(b,(i+1)/count)+dy
                p.tube(v+(rise if i%2 else Vector()),w+(Vector() if i%2 else rise),.008,TRUSS,5)
        for i in range(0,count+1,2):
            v=a.lerp(b,i/count)
            p.tube(v-side,v+side+rise,.009,TRUSS,5)

    z = 4.407
    for x in [-6.57,-.38]:
        span((x,-3.0,z),(x,2.9,z))
    for y in [-3.0,-.067,2.90]:
        span((-6.57,y,z),(-.38,y,z))
    p.finish(scene,name)
    for i,y in enumerate([-2.72,2.7],1):
        p = Parts()
        x = -6.57
        p.tube((x,y,4.84),(x,y,5.14),.022,HEAD)
        p.box((x,y,4.86),(.18,.36,.12),HEAD)
        for side in [-.098,.098]:
            p.box((x+side,y,4.72),(.028,.17,.25),HEAD)
        p.tube((x-.045,y,4.70),(x+.055,y,4.53),.093,HEAD,12,.073)
        p.finish(scene,f"Moving head • {i}")

    beam = next(o for o in scene.objects if o.name.startswith("Rolled I-beams"))
    for v in beam.data.vertices:
        if v.co.x<.3:
            v.co.x+=.435
            if v.co.z<2.50:
                v.co.z-=.015
    p = Parts()
    p.tube((.548,-3.45,2.666),(.548,3.45,2.666),.0055,"Power line",6)
    p.finish(scene,"Beam • power cable")


def interior(scene):
    # The lower kitchen head shades the neighbouring floor. Its projection is
    # inferred from the floor shadow; keep it in the non-exported lighting roof.
    import bmesh
    roof=next(o for o in scene.objects if o.name.startswith("Roof planes"))
    bm=bmesh.new()
    bm.from_mesh(roof.data)
    bm.faces.new([bm.verts.new(p) for p in [(-.02,3.48,2.70),(7.02,3.48,2.70),
                                            (7.02,4.98,2.70),(-.02,4.98,2.70)]])
    bm.to_mesh(roof.data)
    bm.free()
    # Inward-facing finish sheets let the cutaway stay open when seen from outside.
    p = Parts()
    p.part([(-6.971,-3.45,0),(.0,-3.45,0),(.0,-3.45,5.7),(-6.971,-3.45,5.7)],[(3,2,1,0)],WHITE)
    p.finish(scene,"Interior • entrance return")
    p = Parts()
    def ceiling(y):
        return 5.155+.019*y
    corners = [(-6.98,-3.51),(-.02,-3.51),(-.02,3.51),(-6.98,3.51)]
    p.part([(x,y,ceiling(y)) for x,y in corners],[(3,2,1,0)],SOFFIT)
    p.finish(scene,"Interior • raw ceiling")
    p = Parts()
    p.part([(-.02,-3.51,2.697),(7,-3.51,2.697),(7,3.51,2.697),(-.02,3.51,2.697)],
           [(3,2,1,0)],WHITE)
    p.finish(scene,"Interior • kitchen soffit")
    p = Parts()
    for x0,x1 in [(-6.70,-3.70),(-3.56,-.56)]:
        for y0,y1 in [(-2.18,-.97),(-.62,.58),(.94,2.17)]:
            # Ease the corners as on the suspended acoustic rafts.
            r=.045
            loop=[(x0+r,y0),(x1-r,y0),(x1,y0+r),(x1,y1-r),
                  (x1-r,y1),(x0+r,y1),(x0,y1-r),(x0,y0+r)]
            p.part([(x,y,ceiling(y)-.058) for x,y in loop],[tuple(reversed(range(8)))],PANEL)
    p.finish(scene,"Interior • acoustic rafts")
    p = Parts()
    for x in np.arange(-6.38,-.40,.46):
        p.tube((x,-2.11,4.98),(x,2.33,5.06),.021,"Powder coat")
    for y in [-1.61,1.81]:
        p.tube((-6.85,y,5.04),(-.2,y,5.04),.014,CHROME)
    p.finish(scene,"Ceiling • linear battens")


def stool(scene):
    drop(scene,"Folding worktable")
    p = Parts()
    x,y,_ = intersect((543,605),2,0)
    for z0,z1,r,mat in [(.472,.502,.159,"Honey beech"),(.095,.49,.016,CHROME),(.09,.31,.024,HEAD)]:
        p.tube((x,y,z0),(x,y,z1),r,mat,32 if r>.1 else 10)
    for i in range(5):
        a=i*math.tau/5
        u,v=x+.275*math.cos(a),y+.275*math.sin(a)
        p.tube((x,y,.105),(u,v,.083),.018,CHROME)
        p.tube((u,v,.084),(u,v,.05),.013,CHROME)
        p.tube((u-.022,v,.031),(u+.022,v,.031),.031,"Rubber",10)
    p.finish(scene,"Stool • shooting bay")


def apply(scene):
    windows(scene)
    curtains(scene)
    rig(scene)
    interior(scene)
    stool(scene)
    film_set.build(scene)
    # Preserve the photo chips when the GLB is inspected without the stage's material table.
    for name in (PANEL, SOFFIT, TRUSS, CHROME, HEAD, "Painted parapet"):
        mat = bpy.data.materials[name]
        rgba = linear(PALETTE[name][0])
        mat.diffuse_color = rgba
        mat.use_nodes = True
        shader = mat.node_tree.nodes.get("Principled BSDF")
        shader.inputs["Base Color"].default_value = rgba
        shader.inputs["Roughness"].default_value = .9
    for name in (WHITE, PANEL, SOFFIT):
        bpy.data.materials[name].use_backface_culling = True
    bpy.context.view_layer.update()


def draw_curtains(scene, closed):
    curtains=sorted((o for o in scene.objects if o.name.startswith("Pleated black molton")),key=lambda o:o.name,reverse=True)
    span=6.9/len(curtains)
    for i,o in enumerate(curtains):
        xs=[v.co.x for v in o.data.vertices]
        scale=span/(max(xs)-min(xs)) if closed else 1.
        o.scale.x=scale
        o.location.x=(-6.95+span*(i+.5)-scale*(min(xs)+max(xs))/2) if closed else 0.


def cycles(scene, samples):
    scene.render.engine="CYCLES"
    prefs=bpy.context.preferences.addons["cycles"].preferences
    try:
        prefs.compute_device_type="METAL"
        prefs.get_devices()
        for device in prefs.devices:
            device.use=device.type=="METAL"
        gpu=any(d.use for d in prefs.devices)
    except (TypeError, RuntimeError):
        gpu=False
    scene.cycles.device="GPU" if gpu else "CPU"
    scene.cycles.samples=samples
    scene.cycles.use_denoising=True
    print("Cycles device",scene.cycles.device,flush=True)
