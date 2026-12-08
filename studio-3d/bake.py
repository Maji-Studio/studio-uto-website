# Bakes the lighting of the cutaway for the website's 3D stage.
#
#   /Applications/Blender.app/Contents/MacOS/Blender -b "studio-3d/Studio Uto.blend" \
#       --python studio-3d/bake.py -- <out-dir> [size=4096] [samples=512] [layers] [proof-dir]
#
# Light is linear, so every light source is baked on its own (Cycles, diffuse
# direct + indirect, no colour) and the website mixes the maps per scenario:
#
#   sky      daylight from the haze through the windows; roof and entrance wall closed
#   fill     the same sky with the roof and the entrance wall removed (the cutaway as an open model)
#   sun      midday sun through the window front
#   evening  low evening sun
#   tubes    the four ceiling luminaires
#   spot     one spot from the truss onto the shooting wall
#   set      softbox and fresnel in the closed room
#
# Output: studio-baked.glb (lightmap UVs in TEXCOORD_0), <layer>.png and
# ground-<layer>.png (square-root encoded, 8 bit) and bake.json with the scale
# of each map. The .blend is not saved.
import json
import math
import subprocess
import os
import sys
import time
from pathlib import Path

import bpy
import numpy as np
from mathutils import Vector

argv = sys.argv[sys.argv.index("--") + 1 :]
OUT = argv[0]
SIZE = int(argv[1]) if len(argv) > 1 else 4096
SAMPLES = int(argv[2]) if len(argv) > 2 else 512
requested = argv[3].split(",") if len(argv)>3 else None
proof_dir = Path(argv[4]) if len(argv)>4 else None
production = SIZE >= 4096
started = time.monotonic()
GROUND_SIZE = 512
GROUND_EXTENT = 64.0  # metres, square, centred on the model
os.makedirs(OUT, exist_ok=True)

sys.dont_write_bytecode = True
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from light_filter import bake_labels, smooth
import remodel
import atlas as charts
from film_set import SET, lamps as set_lamps
from photo_solve import SUN_AZ, SUN_EL, SUN_SIZE

source = bpy.data.scenes[0]
remodel.apply(source)
SKIP = ("Roof planes", "Entrance elevation", "Linear ceiling luminaires")
targets = [o for o in source.objects if o.type == "MESH" and not o.name.startswith(SKIP)]
roof = next(o for o in source.objects if o.name.startswith("Roof planes"))

scene = bpy.data.scenes.new("bake")
bpy.context.window.scene = scene
for o in targets + [roof]:
    scene.collection.objects.link(o)
    o.hide_render = False
    o.hide_set(False)


def three(x, y, z):
    """A point given in the website's coordinates (y up, window front at z −3.5)."""
    return Vector((x, -z, y))


# ── Extra geometry ────────────────────────────────────────────────────────
def box(name, centre, size):
    bpy.ops.mesh.primitive_cube_add(size=1, location=centre)
    o = bpy.context.object
    o.name = name
    o.scale = size
    bpy.ops.object.transform_apply(scale=True)
    return o


# The open side of the cutaway, closed for the light.
wall = box("Occluder entrance wall", three(0, 2.85, 3.68), (14.4, 0.12, 5.7))

bpy.ops.mesh.primitive_plane_add(size=GROUND_EXTENT, location=(0, 0, -0.24))
ground = bpy.context.object
ground.name = "Ground"

# ── Lightmap UVs: one atlas for the model ─────────────────────────────────
charts.pack(targets)


# ── Clay materials for the bake ───────────────────────────────────────────
def image(name, size):
    img = bpy.data.images.new(name, size, size, float_buffer=True, alpha=False)
    img.colorspace_settings.name = "Non-Color"
    return img


atlas = image("atlas", SIZE)
ground_map = image("ground", GROUND_SIZE)

ALBEDO = [
    ("Painted parapet", 0.68),
    ("Acoustic panel", 0.72),
    ("Exposed ceiling concrete", 0.37),
    ("Moving head", 0.035),
    ("Chrome", 0.48),
    ("Truss aluminium", 0.52),
    ("Black molton", 0.03),
    ("Graphite", 0.06),
    ("Rubber", 0.04),
    ("Mineral white", 0.8),
    ("Powder coat", 0.7),
    ("Opal", 0.8),
    ("Polished aggregate", 0.55),
    ("Cast concrete", 0.45),
    ("Honey beech", 0.4),
    ("Leaf", 0.12),
    ("Soil", 0.08),
]
clays = {}


def clay(name, target):
    key = (name, target.name)
    if key in clays:
        return clays[key]
    m = bpy.data.materials.new("clay " + name)
    m.use_nodes = True
    nodes = m.node_tree.nodes
    nodes.clear()
    out = nodes.new("ShaderNodeOutputMaterial")
    if name.startswith("Clear"):
        shader = nodes.new("ShaderNodeBsdfTransparent")
    else:
        shader = nodes.new("ShaderNodeBsdfDiffuse")
        value = next((v for key, v in ALBEDO if name.startswith(key)), 0.5)
        shader.inputs["Color"].default_value = (value, value, value, 1)
    m.node_tree.links.new(shader.outputs[0], out.inputs["Surface"])
    tex = nodes.new("ShaderNodeTexImage")
    tex.image = target
    nodes.active = tex
    clays[key] = m
    return m


original = {}
for o in targets:
    original[o.name] = [slot.material for slot in o.material_slots]
    for slot in o.material_slots:
        slot.material = clay(slot.material.name, atlas)
ground.data.materials.append(clay("Ground", ground_map))
for o in (roof, wall):
    o.data.materials.clear()
    o.data.materials.append(clay("Mineral white occluder", atlas))

# ── Lights ────────────────────────────────────────────────────────────────
world = bpy.data.worlds.new("bake")
world.use_nodes = True
background = world.node_tree.nodes["Background"]
scene.world = world


def light(name, kind, location, **settings):
    data = bpy.data.lights.new(name, kind)
    for key, value in settings.items():
        setattr(data, key, value)
    o = bpy.data.objects.new(name, data)
    o.location = location
    scene.collection.objects.link(o)
    return o


def aim(o, at):
    o.rotation_euler = (Vector(at) - o.location).to_track_quat("-Z", "Y").to_euler()


def sun(name, azimuth, elevation):
    a, e = math.radians(azimuth), math.radians(elevation)
    direction = three(math.sin(a) * math.cos(e), math.sin(e), -math.cos(a) * math.cos(e))
    o = light(name, "SUN", direction * 50, energy=1.0, angle=math.radians(3))
    aim(o, (0, 0, 0))
    return o


suns = {"sun": sun("Sun day", SUN_AZ, SUN_EL), "evening": sun("Sun evening", 30, 11)}
suns["sun"].data.angle = math.radians(SUN_SIZE)
tubes = []
for x, z in [(1.82, -1.57), (5.16, -1.57), (1.82, 1.7), (5.16, 1.7)]:
    tubes.append(
        light("Tube", "AREA", three(x, 2.585, z), shape="RECTANGLE", size=2.76, size_y=0.16, energy=100.0)
    )
spot = light(
    "Spot",
    "SPOT",
    three(-1.2, 5.12, 2.2),
    energy=1000.0,
    spot_size=2 * 0.36,
    spot_blend=0.7,
    shadow_soft_size=0.12,
)
aim(spot, three(-5.6, 0.9, -0.6))
practicals = set_lamps(scene)
lamps = list(suns.values()) + tubes + [spot] + practicals

# ── Bake ──────────────────────────────────────────────────────────────────
remodel.cycles(scene, SAMPLES)
scene.cycles.max_bounces = 6
scene.cycles.diffuse_bounces = 5
# The margin is set for a 2048 atlas and grows with it, so a larger bake
# can be scaled down to 2048 without islands bleeding into each other.
scene.render.bake.margin_type = "EXTEND"
scene.render.bake.margin = max(1, round(4 * SIZE / 2048))
scene.render.bake.use_clear = True
scene.render.bake.use_pass_direct = True
scene.render.bake.use_pass_indirect = True
scene.render.bake.use_pass_color = False

LAYERS = {
    "fill": dict(world=1.0, closed=False, on=[]),
    "sky": dict(world=1.0, closed=True, on=[]),
    "sun": dict(world=0.0, closed=True, on=[suns["sun"]]),
    "evening": dict(world=0.0, closed=True, on=[suns["evening"]]),
    "tubes": dict(world=0.0, closed=True, on=tubes),
    "spot": dict(world=0.0, closed=True, on=[spot]),
    "set": dict(world=0.0, closed=True, on=practicals),
}
meta = {"size": SIZE, "groundSize": GROUND_SIZE, "groundExtent": GROUND_EXTENT, "layers": {}, "set": SET}


def read(img):
    w, h = img.size
    pixels = np.empty(w * h * 4, dtype=np.float32)
    img.pixels.foreach_get(pixels)
    return np.maximum(pixels.reshape(h,w,4)[:,:,0], 0)


def encode(light, path, percentile=99.7):
    """Encode neutral irradiance without applying a display transfer."""
    lit = light[light > 1e-5]
    scale = float(np.percentile(lit, percentile)) if len(lit) else 1.
    samples = np.rint(255*np.sqrt(np.clip(light/scale,0,1))).astype(np.uint8)
    # The same byte samples go to the production PNG and the delivery proof.
    h,w = samples.shape
    subprocess.run(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","gray",
                    "-s",f"{w}x{h}","-i","pipe:0","-frames:v","1",path],
                   input=samples[::-1].tobytes(),check=True)
    return scale, samples


scene.cycles.use_denoising = False
bake_labels(targets+[ground])
labels = {key: np.rint(read(img)).astype(np.int32)
          for key,img in (("atlas",atlas),("ground",ground_map))}
print("Atlas chart IDs", int(labels["atlas"].max()), flush=True)
proof_maps = {}
for name, layer in LAYERS.items():
    if requested and name not in requested:
        continue
    background.inputs["Strength"].default_value = layer["world"]
    background.inputs["Color"].default_value = (1, 1, 1, 1)
    for lamp in lamps:
        lamp.hide_render = lamp not in layer["on"]
    roof.hide_render = not layer["closed"]
    # The sun keeps the roof but not the entrance wall, so the window light
    # also falls out of the open side onto the ground.
    wall.hide_render = not layer["closed"] or name in ("sun", "evening")
    daylight = name in ("sky", "fill", "sun", "evening")
    bpy.ops.object.select_all(action="DESELECT")
    remodel.draw_curtains(scene, not daylight)
    for o in targets + [ground]:
        o.hide_render = (
            (daylight and o.name.startswith("Film set • "))
            or (not daylight and o.name.startswith("Stool • "))
            or (name == "fill" and o.name.startswith("Interior • "))
        )
        o.select_set(not o.hide_render)
    bpy.context.view_layer.objects.active = targets[0]
    total = {}
    for part in ("direct", "indirect"):
        scene.render.bake.use_pass_direct = part == "direct"
        scene.render.bake.use_pass_indirect = part == "indirect"
        bpy.ops.object.bake(type="DIFFUSE")
        for key, img in (("atlas", atlas), ("ground", ground_map)):
            rgb = read(img)
            unit = max(1, round(img.size[0]/2048))
            if part == "indirect":
                steps = [unit,2*unit,4*unit,6*unit,8*unit]
            elif name in ("sky","fill","tubes"):
                steps = [unit,2*unit,3*unit] if name in ("sky","fill") else [unit,unit]
            elif name == "set":
                steps = [unit]
            else:
                steps = []
            rgb = smooth(rgb, labels[key], steps)
            if proof_dir and not production and key == "atlas" and name in ("sky","sun","tubes","set"):
                proof_maps[name,part] = rgb
            total[key] = total.get(key,0) + rgb
    charts.clear_hidden(total["atlas"],daylight)
    scales = {}
    for key,prefix,field in [("atlas","","scale"),("ground","ground-","groundScale")]:
        # A gridded key concentrates the highlight on a small part of the paper.
        # Give it headroom without allowing a near-emitter texel to set the range.
        percentile = 99.97 if name == "set" and key == "atlas" else 99.7
        scale,encoded = encode(total[key], os.path.join(OUT,f"{prefix}{name}.png"), percentile)
        scales[field] = scale
        if proof_dir:
            proof_maps[prefix+name] = (encoded, scale)
    meta["layers"][name] = scales
    print("BAKED", name, meta["layers"][name], flush=True)

if proof_dir and not production and "set" in meta["layers"]:
    # Limit the occlusion test to local contacts around the feet and corners.
    world.light_settings.distance = .35
    bpy.ops.object.bake(type="AO")
    proof_maps["ao"] = np.clip(read(atlas), 0, 1)
    occlusion = np.rint(255*proof_maps["ao"][::-1]).astype(np.uint8)
    subprocess.run(["ffmpeg","-v","error","-y","-f","rawvideo","-pix_fmt","gray",
                    "-s",f"{SIZE}x{SIZE}","-i","pipe:0","-frames:v","1",os.path.join(OUT,"ao-study.png")],
                   input=occlusion.tobytes(),check=True)

# Where the floor's lightmap sits, so loose props (yoga mats) can borrow its light.
floor = next(o for o in targets if o.name.startswith("Terrazzo"))
uv = floor.data.uv_layers["lm"].data
top = next(p for p in floor.data.polygons if p.normal.z > 0.9)
meta["floor"] = [
    {"x": floor.data.vertices[v].co.x, "z": -floor.data.vertices[v].co.y, "u": uv[l].uv.x, "v": uv[l].uv.y}
    for v, l in zip(top.vertices, top.loop_indices)
]
with open(os.path.join(OUT, "bake.json"), "w") as handle:
    json.dump(meta, handle, indent=1)

# ── Export ────────────────────────────────────────────────────────────────
remodel.draw_curtains(scene, False)
for o in targets:
    for slot, material in zip(o.material_slots, original[o.name]):
        slot.material = material
bpy.ops.object.select_all(action="DESELECT")
for o in targets:
    o.hide_render = False
    o.select_set(True)
bpy.ops.export_scene.gltf(
    filepath=os.path.join(OUT, "studio-baked.glb"),
    export_format="GLB",
    use_selection=True,
    export_apply=True,
    export_texcoords=True,
    export_normals=True,
    export_image_format="NONE",
    export_cameras=False,
    export_lights=False,
    export_yup=True,
)
print("DONE", flush=True)

print(f"Bake duration {time.monotonic()-started:.1f} seconds",flush=True)
if proof_dir:
    import bake_proof
    bake_proof.run(scene, targets, ground, meta, proof_maps, proof_dir, production)
