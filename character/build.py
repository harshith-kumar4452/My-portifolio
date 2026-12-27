"""Builds Mini Harshith.

    blender -b --factory-startup -P build.py -- high|main|lite <output folder>

Writes mini-harshith-<quality>.glb. "high" also writes the editable mini-harshith.blend.
"""
import json
import os
import sys
import time

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
import clips
import faces
import figure
import studio

quality, out = sys.argv[sys.argv.index("--") + 1:][:2]
started = time.time()
studio.clear()
materials = studio.materials()
armature = bake.armature()
parts = figure.build(quality)
shapes = {"Expression": faces.shapes, "Hair": faces.quiff}
for name, p in parts.items():
    p.build(materials, armature, shapes[name](p) if name in shapes else None)
for name, (clip, seconds, _) in clips.CLIPS.items():
    bake.bake(armature, name, clip, seconds, rate=15 if quality == "lite" else 20)
scene = bpy.context.scene
scene.render.fps = 60
scene.frame_start, scene.frame_end = 0, 300
bake.apply(armature, clips.idle(0))

path = os.path.join(out, f"mini-harshith-{quality}.glb")
bpy.ops.export_scene.gltf(
    filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_animations=True,
    export_animation_mode="NLA_TRACKS", export_force_sampling=False, export_optimize_animation_size=True,
    export_morph=True, export_morph_normal=False, export_skins=True, export_influence_nb=4, export_texcoords=False,
    export_cameras=False, export_lights=False, export_extras=False,
)
with open(os.path.join(out, "clips.json"), "w", encoding="utf8", newline="\n") as f:
    json.dump({"clips": {n: {"seconds": s, "loop": l} for n, (_, s, l) in clips.CLIPS.items()},
               "speed": {n: round(v, 3) for n, v in clips.SPEED.items()}, "seat": round(clips.stool(), 3), "room": clips.ROOM}, f, indent=2)
    f.write("\n")
if quality == "high":
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "mini-harshith.blend"), compress=True)
print("BUILT", quality, "triangles", sum(p.triangles() for p in parts.values()), {p.name: p.triangles() for p in parts.values()},
      "bytes", os.path.getsize(path), "seconds", round(time.time() - started, 1))
