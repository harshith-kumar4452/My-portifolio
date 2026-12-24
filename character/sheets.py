"""Reference sheets and the still picture used where 3D is unavailable.

    blender -b --factory-startup -P sheets.py -- turnaround|expressions|poses|still <output folder> [samples]
"""
import os
import sys

import bpy
import numpy as np
from mathutils import Quaternion

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import body
import clips
import head
import rig
import studio

which, out, *rest = sys.argv[sys.argv.index("--") + 1:]
samples = int(rest[0]) if rest else 24
studio.clear()
materials = studio.materials()
armature = rig.armature()
face, hair, figure, ball, laptop = [p.build(materials, armature) for p in (*head.build("high"), *body.build("high"))]
keys = face.data.shape_keys.key_blocks


def look(upper=0, lower=0, **weights):
    for k in keys:
        k.value = weights.get(k.name, 0)
    for s in "LR":
        armature.pose.bones["lid_up." + s].rotation_quaternion = Quaternion((1, 0, 0), np.radians(upper))
        armature.pose.bones["lid_lo." + s].rotation_quaternion = Quaternion((1, 0, 0), np.radians(lower))


def pose(name, t):
    rig.apply(armature, clips.CLIPS[name][0](t))
    ball.hide_render = name not in ("dribble", "kick", "juggle")
    laptop.hide_render = name != "laptop"


def shot(cam, index, at, turn, height, distance):
    studio.aim(cam, at, turn, height, distance)
    studio.shoot(os.path.join(out, f"{which}-{index}.png"))


if which == "turnaround":
    cam = studio.stage((420, 760), samples)
    pose("idle", 0)
    look(smile=.5)
    for i, turn in enumerate((0, 40, 90, 180)):
        shot(cam, i, (0, 0, .87), turn, .10, 4.7)
elif which == "expressions":
    cam = studio.stage((400, 420), samples)
    pose("idle", 0)
    for i, w in enumerate((dict(smile=.55), dict(grin=1, brow_up=.5), dict(aa=.8, brow_up=.3), dict(oh=1, brow_up=1),
                           dict(smile=1, upper=-52, lower=26), dict(ee=.7, brow_left=1), dict(brow_worry=1, sad=.5), dict(brow_down=.8, smile=.2))):
        look(**w)
        shot(cam, i, (0, 0, 1.41), 12, .05, 1.8)
elif which == "poses":
    cam = studio.stage((400, 520), samples)
    look(smile=.7)
    for i, (name, t, turn, z) in enumerate((("wave", .5, 10, .95), ("walk", .12, 50, .88), ("run", .10, 60, .88), ("fly", .2, 65, .80),
                                            ("think", .2, 12, .88), ("laptop", .3, 35, .30), ("juggle", .25, 30, .88), ("celebrate", .27, 10, .95))):
        pose(name, t)
        shot(cam, i, (0, 0, z), turn, .22, 4.4 if name != "laptop" else 3.8)
else:
    cam = studio.stage((640, 900), samples, backdrop=None)
    pose("wave", .47)
    look(grin=.55, smile=.3, brow_up=.4)
    shot(cam, 0, (-.05, 0, .92), 8, .10, 4.75)
    # A close-up for the round button in the corner of the site.
    bpy.context.scene.render.resolution_x = bpy.context.scene.render.resolution_y = 320
    pose("idle", 0)
    look(smile=.8, brow_up=.2)
    shot(cam, 1, (0, 0, 1.405), 14, .06, 1.72)
print("SHEET", which)
