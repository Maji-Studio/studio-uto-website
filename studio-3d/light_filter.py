"""Filter linear irradiance only between texels owned by the same UV island."""
import bpy
import numpy as np
from bpy_extras.mesh_utils import mesh_linked_uv_islands


def bake_labels(objects):
    # Use the same rasterizer and EXTEND dilation as the light passes. A black
    # texel is valid surface data, including surfaces hidden in other layers.
    textures = {}
    material = {}
    index = 1
    bpy.ops.object.select_all(action="DESELECT")
    for obj in objects:
        obj.select_set(True)
        attr = obj.data.attributes.new("bake_chart", "FLOAT", "FACE")
        labels = np.empty(len(obj.data.polygons), np.float32)
        for faces in mesh_linked_uv_islands(obj.data):
            labels[faces] = index
            index += 1
        attr.data.foreach_set("value", labels)
        old = [s.material for s in obj.material_slots]
        material[obj.name] = old
        for slot in obj.material_slots:
            tex = slot.material.node_tree.nodes.active.image
            if tex.name not in textures:
                m = bpy.data.materials.new("Chart IDs " + tex.name)
                m.use_nodes = True
                nodes = m.node_tree.nodes
                emitter = nodes.new("ShaderNodeEmission")
                ids = nodes.new("ShaderNodeAttribute")
                ids.attribute_name = "bake_chart"
                m.node_tree.links.new(ids.outputs["Fac"], emitter.inputs["Color"])
                m.node_tree.links.new(emitter.outputs[0], nodes["Material Output"].inputs["Surface"])
                target = nodes.new("ShaderNodeTexImage")
                target.image = tex
                nodes.active = target
                textures[tex.name] = m
            slot.material = textures[tex.name]
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.bake(type="EMIT")
    for obj in objects:
        for slot, mat in zip(obj.material_slots, material[obj.name]):
            slot.material = mat
        obj.data.attributes.remove(obj.data.attributes["bake_chart"])


def smooth(light, labels, steps):
    # Short separable binomial kernels at increasing spacings. Adjacent charts
    # never contribute, including where two dilated gutters meet.
    for step in steps:
        for axis in (0, 1):
            a = light if axis == 0 else light.T
            ids = labels if axis == 0 else labels.T
            same = (ids[step:] == ids[:-step]) & (ids[step:] != 0)
            result = 2*a
            weight = np.full(a.shape, 2, np.uint8)
            result[step:] += a[:-step]*same
            result[:-step] += a[step:]*same
            weight[step:] += same
            weight[:-step] += same
            light = result / weight
            if axis == 1:
                light = light.T
    return light
