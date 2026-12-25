"""Reference sheets: how he looks from every side, his faces, his movements and his wardrobe.

    blender -b --factory-startup -P sheets.py -- turnaround|expressions|poses|wardrobe <output folder> [samples]

Writes <name>.webp.
"""
import os
import sys

import bpy
import numpy as np

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import bake
import clips
import faces
import figure
import studio

which, out, *rest = sys.argv[sys.argv.index("--") + 1:]
samples = int(rest[0]) if rest else 24
studio.clear()
materials = studio.materials()
armature = bake.armature()
shapes = {"Expression": faces.shapes, "Hair": faces.quiff}
parts = figure.build("high")
pieces = {name: p.build(materials, armature, shapes[name](p) if name in shapes else None) for name, p in parts.items()}
PROPS = {"dribble": "football", "kick": "football", "juggle": "football", "laptop": "laptop", "read": "book", "orbs": "orbs"}
SMILE = {"Neutral": .6, "Smiling": .7}
shots = []


def pose(name="idle", t=0., wear=(), off=(), face=None, colours=None):
    bake.apply(armature, clips.CLIPS[name][0](t))
    hidden = {"Shirt", "Short", "Glasses", *off} - set(wear)
    for piece, ob in pieces.items():
        ob.hide_render = piece in hidden or (piece in figure.PROPS and piece != PROPS.get(name))
    for key in pieces["Expression"].data.shape_keys.key_blocks:
        key.value = (face or SMILE).get(key.name, 0)
    for material, colour in {**figure.COLOURS, **(colours or {})}.items():
        materials[material].node_tree.nodes["Principled BSDF"].inputs["Base Color"].default_value = (*studio.linear(colour), 1)


def shot(cam, at, turn, height, distance):
    studio.aim(cam, at, turn, height, distance)
    shots.append(os.path.join(out, f"{which}-{len(shots)}.png"))
    studio.shoot(shots[-1])


columns = 4
if which == "turnaround":
    cam = studio.stage((420, 760), samples)
    pose()
    for turn in (0, 40, 90, 180):
        shot(cam, (0, 0, .87), turn, .10, 4.7)
elif which == "expressions":
    cam = studio.stage((400, 420), samples)
    for face in (SMILE, {"Smiling": .85}, {"Excited": .7, "Smiling": .3}, {"Laughing": 1}, {"Thinking": .75, "BrowL": .6}, {"Surprised": 1}, {"Concerned": 1}, {"Sleeping": 1}):
        pose(face=face)
        shot(cam, (0, 0, 1.43), 12, .05, 1.9)
elif which == "poses":
    cam = studio.stage((400, 520), samples)
    for name, t, turn, z in (("wave", .5, 10, .88), ("walk", .12, 50, .88), ("run", .10, 60, .88), ("fly", .2, 65, .80), ("think", .2, 12, .88), ("juggle", .25, 30, .88),
                             ("celebrate", .27, 10, .95), ("dance", .2, 10, .90), ("laptop", .3, 35, .42), ("read", .2, 20, .42), ("sleep", .2, 20, .42), ("orbs", .15, 10, .90)):
        pose(name, t, face={"Sleeping": 1} if name == "sleep" else None)
        shot(cam, (0, 0, z), turn, .22, 5.2 if name == "fly" else 4.4)
else:
    cam = studio.stage((400, 640), samples)
    bare = ("Jacket", "Letter", "Tee")
    pose(wear=("Shirt", "Glasses"), off=(*bare, "Headphones", "Backpack"))
    shot(cam, (0, 0, .87), 20, .10, 4.9)
    pose(wear=("Short",), off=("Hair", "Backpack"), colours={"jacket": "#0a5c36", "rib": "#16673f", "trousers": "#c9b48a", "cuff": "#bda97f", "pocket": "#d4bf97"})
    shot(cam, (0, 0, .87), 20, .10, 4.9)
    pose(off=("Beard", "Letter"), colours={"jacket": "#f2efe6", "rib": "#fefaf0", "trim": "#3f6df6"})
    shot(cam, (0, 0, .87), 20, .10, 4.9)
    pose(wear=("Shirt", "Short"), off=(*bare, "Hair", "Beard", "Moustache", "Headphones", "Watch", "Pockets"), colours={"tee": "#d9482b", "gear": "#2c3e66", "panel": "#435377"})
    shot(cam, (0, 0, .87), 20, .10, 4.9)

# One picture from all the shots.
tiles = []
for path in shots:
    image = bpy.data.images.load(path)
    tiles.append(np.array(image.pixels[:], np.float32).reshape(image.size[1], image.size[0], 4))
    os.remove(path)
rows = [np.concatenate(tiles[i:i + columns], 1) for i in range(0, len(tiles), columns)]
page = np.concatenate(rows[::-1], 0)  # Blender counts rows from the bottom
sheet = bpy.data.images.new("sheet", page.shape[1], page.shape[0])
sheet.pixels.foreach_set(page.ravel())
sheet.filepath_raw, sheet.file_format = os.path.join(out, f"{which}.webp"), "WEBP"
sheet.save(quality=84)
print("SHEET", which)
