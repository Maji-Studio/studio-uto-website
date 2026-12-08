"""Separate chart regions keep the daylight and blackout props optically independent."""
import math

import bpy
import numpy as np
import film_charts

# Bounds in Blender UV space (lower left origin). Independent pack groups leave room for dilation.
REGIONS = {"room": (0,0,.755,1), "film": (.758,0,1,.47),
           "stool": (.765,.506,1,.555), "truss": (.765,.56,1,1)}
HERO = ("Seamless white", "Terrazzo", "Window bay 01", "Window bay 02", "Window pier")
HALF = ("Bent beech", "Kitchen-end radiator", "Glazed cabinet", "Espresso", "Wardrobe")
THIRD = ("External balcony", "Window plant", "Kitchen plant", "Red wire")


def group(o):
    if o.name.startswith("Film set • "):
        return "film"
    if o.name.startswith("Stool • "):
        return "stool"
    if o.name.startswith("Box truss"):
        return "truss"
    return "room"


def truss_chart(o):
    # In this assembly every cylinder has a ring of quads followed by its two caps.
    # Unroll an entire chord together so a long, narrow face cannot disappear in smart projection.
    mesh=o.data
    rods=[]
    start=0
    while start < len(mesh.polygons):
        n=0
        while len(mesh.polygons[start+n].vertices)==4:
            n+=1
        face=mesh.polygons[start]
        a,b=(mesh.vertices[face.vertices[i]].co for i in (0,3))
        rods.append(((b-a).length,start,n))
        start+=n+2

    # Pack long chords first, then fill the gaps with braces. Reserve UV space for both end caps.
    rows=[]
    capacity=max(length for length,_,_ in rods)+.21
    for length,start,n in sorted(rods,reverse=True):
        width=length+.20
        row=next((r for r in rows if r[0]+width<=capacity),None)
        if row is None:
            row=[0,[]]
            rows.append(row)
        row[1].append((row[0],length,start,n))
        row[0]+=width
    uv=mesh.uv_layers["lm"].data
    for j,(_,row) in enumerate(rows):
        for x,length,start,n in row:
            def put(face,coords):
                for li,(u,v) in zip(face.loop_indices,coords):
                    uv[li].uv=((x+.017+u)/capacity,(j+.075+.85*v)/len(rows))
            for i in range(n):
                put(mesh.polygons[start+i],[(0,i/n),(0,(i+1)/n),(length,(i+1)/n),(length,i/n)])
            for k in range(2):
                cap=mesh.polygons[start+n+k]
                coords=[]
                for i in range(n):
                    a=math.tau*i/n
                    coords.append((length+.09+.073*math.cos(a),.25+.5*k+.18*math.sin(a)))
                put(cap,coords)


def pack(targets):
    for o in targets:
        for layer in list(o.data.uv_layers):
            o.data.uv_layers.remove(layer)
        o.data.uv_layers.new(name="lm")
    for key,(x,y,u,v) in REGIONS.items():
        objects=[o for o in targets if group(o)==key]
        if key=="film":
            film_charts.pack(objects, (x,y,u,v))
            continue
        if key=="truss":
            truss_chart(objects[0])
        else:
            bpy.ops.object.select_all(action="DESELECT")
            for o in objects:
                o.select_set(True)
            bpy.context.view_layer.objects.active=objects[0]
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.smart_project(angle_limit=math.radians(60),island_margin=0.,scale_to_bounds=False)
            bpy.ops.uv.select_all(action="SELECT")
            bpy.ops.uv.average_islands_scale()
            bpy.ops.object.mode_set(mode="OBJECT")
            for o in objects:
                density=1.5 if o.name.startswith(HERO) else 1.
                if o.name.startswith(HALF):
                    density=.5
                elif o.name.startswith(THIRD):
                    density=.3
                if density!=1.:
                    for loop in o.data.uv_layers["lm"].data:
                        loop.uv*=density
            bpy.ops.object.mode_set(mode="EDIT")
            bpy.ops.mesh.select_all(action="SELECT")
            bpy.ops.uv.select_all(action="SELECT")
            bpy.ops.uv.pack_islands(margin=.002,rotate=True)
            bpy.ops.object.mode_set(mode="OBJECT")
        for o in objects:
            data=o.data.uv_layers["lm"].data
            coords=np.empty(len(data)*2,np.float32)
            data.foreach_get("uv",coords)
            coords=coords.reshape(-1,2)
            coords *= (u-x,v-y)
            coords += (x,y)
            data.foreach_set("uv",coords.ravel())


def clear_hidden(rgb, daylight):
    h,w=rgb.shape[:2]
    for key in (("film",) if daylight else ("stool",)):
        x,y,u,v = REGIONS[key]
        rgb[math.floor(y*h):math.ceil(v*h),math.floor(x*w):math.ceil(u*w)] = 0
