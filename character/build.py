"""Builds Mini Harshith from nothing.

    blender -b --factory-startup -P build.py -- high|low <output folder>

Writes mini-harshith-<quality>.glb, and for "high" the editable mini-harshith.blend as well.
"""
import json
import os
import sys
import time

import bpy

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body
import clips
import head
import rig
import studio

quality, out = sys.argv[sys.argv.index("--") + 1:][:2]
started = time.time()
studio.clear()
materials = studio.materials(detail=quality == "high")
armature = rig.armature()
parts = [*head.build(quality), *body.build(quality)]
objects = [p.build(materials, armature) for p in parts]
for name, (clip, seconds, _) in clips.CLIPS.items():
    rig.bake(armature, name, clip, seconds, rate=20 if quality == "high" else 15)
scene = bpy.context.scene
scene.render.fps = 60
scene.frame_start, scene.frame_end = 0, 300
rig.apply(armature, clips.idle(0))

path = os.path.join(out, f"mini-harshith-{quality}.glb")
bpy.ops.export_scene.gltf(
    filepath=path, export_format="GLB", export_yup=True, export_apply=False, export_animations=True,
    export_animation_mode="NLA_TRACKS", export_force_sampling=False, export_optimize_animation_size=True,
    export_morph=True, export_morph_normal=quality == "high", export_skins=True, export_influence_nb=4,
    export_vertex_color="MATERIAL", export_cameras=False, export_lights=False, export_extras=False,
)
if quality == "high":
    with open(os.path.join(out, "clips.json"), "w", encoding="utf8", newline="\n") as f:
        json.dump({"clips": {n: {"seconds": s, "loop": l} for n, (_, s, l) in clips.CLIPS.items()},
                   "speed": {n: round(v, 3) for n, v in clips.SPEED.items()}}, f, indent=2)
    bpy.ops.wm.save_as_mainfile(filepath=os.path.join(out, "mini-harshith.blend"), compress=True)
print("BUILT", quality, "triangles", sum(p.triangles() for p in parts), {p.name: p.triangles() for p in parts},
      "bytes", os.path.getsize(path), "seconds", round(time.time() - started, 1))
