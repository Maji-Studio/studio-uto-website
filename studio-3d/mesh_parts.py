"""Small faceted primitives, batched into a single named mesh per assembly."""
import math

import bpy
from mathutils import Vector


def material(name):
    return bpy.data.materials.get(name) or bpy.data.materials.new(name)


film_pieces = {}


class Parts:
    def __init__(self):
        self.vertices, self.faces, self.slots, self.indices = [], [], [], []

        self.pieces = []

    def part(self, vertices, faces, mat, shape="faces"):
        self.pieces.append((len(self.faces), len(faces), shape))
        if mat not in self.slots:
            self.slots.append(mat)
        start = len(self.vertices)
        self.vertices.extend(tuple(v) for v in vertices)
        for face in faces:
            self.faces.append(tuple(start+i for i in face))
            self.indices.append(self.slots.index(mat))

    def box(self, centre, size, mat):
        x, y, z = centre
        a, b, c = (v/2 for v in size)
        self.part([(x+i*a,y+j*b,z+k*c) for k in (-1,1) for j in (-1,1) for i in (-1,1)],
                  [(0,2,3,1),(4,5,7,6),(0,1,5,4),(1,3,7,5),(3,2,6,7),(2,0,4,6)], mat)

    def tube(self, start, end, radius, mat, sides=8, end_radius=None):
        a, b = Vector(start), Vector(end)
        direction = (b-a).normalized()
        u = direction.cross(Vector((0,1,0)) if abs(direction.y)<.9 else Vector((0,0,1))).normalized()
        v = direction.cross(u)
        ring = [u*math.cos(i*math.tau/sides)+v*math.sin(i*math.tau/sides) for i in range(sides)]
        r = radius if end_radius is None else end_radius
        verts = [a+radius*k for k in ring]+[b+r*k for k in ring]
        faces = [(i,(i+1)%sides,(i+1)%sides+sides,i+sides) for i in range(sides)]
        self.part(verts, faces+[tuple(reversed(range(sides))),tuple(range(sides,2*sides))], mat, "tube")

    def disc(self, centre, normal, radius, mat, sides):
        u = normal.cross(Vector((0,1,0))).normalized()
        v = normal.cross(u)
        ring = [centre + radius*(u*math.cos(i*math.tau/sides) + v*math.sin(i*math.tau/sides))
                for i in range(sides)]
        self.part(ring, [tuple(range(sides))], mat)

    def finish(self, scene, name):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.vertices, [], self.faces)
        for mat in self.slots:
            mesh.materials.append(material(mat))
        mesh.polygons.foreach_set("material_index", self.indices)
        mesh.update()
        obj = bpy.data.objects.new(name, mesh)
        scene.collection.objects.link(obj)
        if name.startswith("Film set • "):
            film_pieces[name] = self.pieces
        return obj
