"""Unfold the prop primitives before packing them in delivered (2048 px) texels."""
import math
import numpy as np
from mesh_parts import film_pieces


def charts(obj):
    mesh = obj.data
    for first, count, shape in film_pieces[obj.name]:
        faces = list(mesh.polygons[first:first + count])
        if shape == "tube":
            sides = count - 2
            corners = [mesh.vertices[i].co for i in faces[0].vertices]
            length = (corners[3] - corners[0]).length
            # Each facet keeps two full texels even on the narrowest camera rail.
            circumference = sides * max((corners[1]-corners[0]).length, (corners[3]-corners[2]).length)
            strip = [[(0,i/sides),(0,(i+1)/sides),(1,(i+1)/sides),(1,i/sides)] for i in range(sides)]
            yield faces[:-2], strip, (length, circumference), (3, 2.25*sides)
            faces = faces[-2:]
        elif shape == "sweep":
            strip = []
            length = 0
            for face in faces:
                a,b,c,_ = [mesh.vertices[i].co for i in face.vertices]
                end = length + (b-a).length
                strip.append([(length,0),(end,0),(end,1),(length,1)])
                length = end
            coords = np.asarray(strip) / (length,1)
            yield faces, coords, (length,(c-b).length), (1,1)
            continue
        for face in faces:
            points = [mesh.vertices[i].co for i in face.vertices]
            x = (points[1] - points[0]).normalized()
            y = face.normal.cross(x).normalized()
            coords = np.array([((p-points[0]).dot(x),(p-points[0]).dot(y)) for p in points])
            extent = np.ptp(coords, axis=0)
            yield [face], [(coords-coords.min(axis=0))/np.maximum(extent,1e-8)], extent, (3,3)


def pack(objects, bounds):
    entries = [(obj, *entry) for obj in objects for entry in charts(obj)]
    origin = np.ceil(np.array(bounds[:2])*2048)
    width, height = np.floor(np.array(bounds[2:])*2048) - origin
    pad = 4

    def arrange(density):
        items = []
        for i,(_,_,_,extent,minimum) in enumerate(entries):
            dims = np.ceil(np.maximum(np.array(extent)*density, minimum))
            # Place the long dimension vertically in the tall prop allocation.
            if dims[0] > dims[1]:
                dims = dims[::-1]
            items.append((dims[1]+2*pad, dims[0]+2*pad, i))
        columns = []
        packed = {}
        for h,w,i in sorted(items, key=lambda item: (-item[1], -item[0])):
            col = next((c for c in columns if c[1]+h <= height and c[2]>=w), None)
            if col is None:
                x = sum(c[2] for c in columns)
                if x+w > width or h > height:
                    return None
                col = [x,0,w]
                columns.append(col)
            packed[i] = origin + (col[0]+pad,col[1]+pad)
            col[1] += h
        return packed

    lo, hi = 0, 512
    for _ in range(16):
        mid = (lo+hi)/2
        if arrange(mid) is None:
            hi = mid
        else:
            lo = mid
    packed = arrange(lo)
    for i,(obj,faces,coords,extent,minimum) in enumerate(entries):
        dims = np.ceil(np.maximum(np.array(extent)*lo, minimum))
        layer = obj.data.uv_layers["lm"].data
        for face, points in zip(faces,coords):
            xy = np.asarray(points)*dims
            if dims[0]>dims[1]:
                xy = np.column_stack((xy[:,1],dims[0]-xy[:,0]))
            for loop, uv in zip(face.loop_indices, (packed[i]+xy)/2048):
                layer[loop].uv = uv
    print(f"Film atlas: {len(entries)} charts, {lo:.1f} texels/metre, {2*pad}px gutter", flush=True)
