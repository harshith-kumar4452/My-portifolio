"""Builds Harshith's studio in Blender.

    blender -b --factory-startup -P room.py -- look <assets> <out> [hour] [shot,shot…]   pictures from the site's own cameras
    blender -b --factory-startup -P room.py -- make <assets> <out>                       the model, ready for its light

`assets` holds the downloaded materials and models (see README.md). The measures are those of Frontend/src/workspace/plan.ts.
"""
import json
import math
import pathlib
import sys
import time

import bpy
import numpy as np
from mathutils import Vector

HERE = pathlib.Path(__file__).parent
sys.path.insert(0, str(HERE))
import things as T  # noqa: E402
from kit import (KINDS, TURN, add, at, box, camera, cube, grain, grid, lamp, lin, material, painted, picture, ready, shining, tiled)  # noqa: E402

LEFT, RIGHT, BACK, FRONT, TALL = -4.2, 4.2, -3.2, 6.0, 2.9
WINDOW = dict(z0=-2.5, z1=1.4, y0=0.44, y1=2.68, deep=0.3)
DESK = dict(x=-2.2, z=-2.72, w=1.9, d=0.78, h=0.74)
# Late sun from the left: it comes in low, across the desk, and reaches the shelf.
SUN = Vector((math.cos(math.radians(15)) * math.cos(math.radians(27)), -math.sin(math.radians(15)), -math.cos(math.radians(15)) * math.sin(math.radians(27))))
PLASTER, BACKWALL, CEILING = "#cbc2b4", "#69705f", "#cfc8bc"


def kinds(files):
    """The materials. Everything in one plain colour shares one of them."""
    material("paint", painted)
    material("glow", shining)
    material("floor", tiled(files / "herringbone_parquet", tint=(0.9, 0.85, 0.8), rough=(0.55, 0.16)))
    material("walnut", tiled(files / "walnut_veneer", tint=(0.72, 0.65, 0.6), rough=(0.7, 0.12), bump=0.5))
    material("rug", tiled(files / "curly_teddy_natural", tint=(0.82, 0.8, 0.78), bump=1.0))

    def plaster(nodes, links, s):
        painted(nodes, links, s)
        n = picture(nodes, files / "beige_wall_001" / "nor_gl.jpg", False)
        t = nodes.new("ShaderNodeNormalMap"); t.uv_map = "UVMap"; t.inputs[0].default_value = 1.6
        links.new(n.outputs[0], t.inputs[1]); links.new(t.outputs[0], s.inputs["Normal"])
    material("plaster", plaster)

    def shared(nodes, links, s):
        d = picture(nodes, files / "shared" / "colour.png"); links.new(d.outputs[0], s.inputs["Base Color"])
        a = picture(nodes, files / "shared" / "surface.png", False)
        split = nodes.new("ShaderNodeSeparateColor"); links.new(a.outputs[0], split.inputs[0])
        links.new(split.outputs[1], s.inputs["Roughness"]); links.new(split.outputs[2], s.inputs["Metallic"])
        n = picture(nodes, files / "shared" / "relief.png", False)
        t = nodes.new("ShaderNodeNormalMap"); t.uv_map = "UVMap"; links.new(n.outputs[0], t.inputs[1]); links.new(t.outputs[0], s.inputs["Normal"])
    material("asset", shared)

    def leafy(nodes, links, s):
        shared(nodes, links, s)
        s.inputs["Subsurface Weight"].default_value = 0.0
    material("leaf", leafy)

    def plain(colour, rough):
        def build(nodes, links, s):
            s.inputs["Base Color"].default_value = (*lin(colour), 1); s.inputs["Roughness"].default_value = rough
        return build
    material("paper", plain("#e9e2d4", 0.6))
    material("screen", plain("#0a0b0d", 0.25))
    T.TILES.update({k: tuple(v) for k, v in json.loads((files / "shared" / "tiles.json").read_text()).items()})


def flat(name, corners, kind, tint="#ffffff", rough=0.9, uv=None, lm=1.0, holes=None):
    """A wall. The corners go round it as seen from inside the room."""
    import bmesh
    bm = bmesh.new()
    for quad in corners:
        v = []
        for p in quad:
            old = next((q for q in bm.verts if (q.co - Vector(p)).length < 1e-5), None)
            v.append(old or bm.verts.new(p))
        bm.faces.new(v)
    return add(name, bm, kind, tint=tint, rough=rough, uv=uv, lm=lm, flat=True)


def shell():
    L, R, B, F, H = LEFT, RIGHT, BACK, FRONT, TALL
    flat("floor", [[(L - 0.02, 0, F), (R, 0, F), (R, 0, B), (L - 0.02, 0, B)]], "floor", uv=grain("x", 3.4), lm=1.0)
    flat("ceiling", [[(L, H, B), (R, H, B), (R, H, F), (L, H, F)]], "plaster", CEILING, uv=grain("x", 3.0), lm=0.42)
    flat("back wall", [[(L, 0, B), (R, 0, B), (R, H, B), (L, H, B)]], "plaster", BACKWALL, uv=grain("x", 3.0), lm=1.1)
    flat("long wall", [[(R, 0, B), (R, 0, F), (R, H, F), (R, H, B)]], "plaster", PLASTER, uv=grain("z", 3.0), lm=1.0)
    flat("front wall", [[(R, 0, F), (L, 0, F), (L, H, F), (R, H, F)]], "plaster", PLASTER, uv=grain("x", 3.0), lm=0.12)
    w = WINDOW
    zs, ys = [F, w["z1"], w["z0"], B], [0, w["y0"], w["y1"], H]
    quads = [[(L, ys[j], zs[i]), (L, ys[j], zs[i + 1]), (L, ys[j + 1], zs[i + 1]), (L, ys[j + 1], zs[i])] for i in range(3) for j in range(3) if (i, j) != (1, 1)]
    flat("window wall", quads, "plaster", PLASTER, uv=grain("z", 3.0), lm=0.7)
    a, b, c, d, o = w["z0"], w["z1"], w["y0"], w["y1"], L - w["deep"]
    flat("reveal", [[(L, c, a), (o, c, a), (o, d, a), (L, d, a)], [(o, c, b), (L, c, b), (L, d, b), (o, d, b)], [(L, d, b), (L, d, a), (o, d, a), (o, d, b)]], "plaster", PLASTER, uv=grain("y", 3.0), lm=0.8)
    box("sill", L - w["deep"] / 2 + 0.015, c - 0.018, (a + b) / 2, w["deep"] + 0.03, 0.036, b - a + 0.02, "walnut", r=0.005, lm=1.3)
    # The steel window: five by three panes.
    bars, x = cube(0.05, 0.05, b - a, 0.003, 1, o + 0.06, c + 0.025, (a + b) / 2), o + 0.06
    cube(0.05, 0.05, b - a, 0.003, 1, x, d - 0.025, (a + b) / 2, bars)
    for i in range(6):
        t = 0.05 if i in (0, 5) else 0.034
        cube(0.05 if i in (0, 5) else 0.042, d - c, t, 0.003, 1, x, (c + d) / 2, a + 0.025 + i * (b - a - 0.05) / 5, bars)
    for j in (1, 2):
        cube(0.042, 0.03, b - a, 0.003, 1, x, c + j * (d - c) / 3, (a + b) / 2, bars)
    add("window bars", bars, tint=T.BLACK, rough=0.45, lm=1.0)
    for name, px, pz, dx, dz in (("back skirting", 0, B + 0.008, R - L, 0.016), ("long skirting", R - 0.008, (B + F) / 2, 0.016, F - B), ("window skirting", L + 0.008, (B + F) / 2, 0.016, F - B)):
        box(name, px, 0.045, pz, dx, 0.09, dz, tint="#4d5246" if "back" in name else "#b5ab9c", rough=0.6, r=0.003, seg=1, lm=0.6)


def furnish(files):
    x, z, h = DESK["x"], DESK["z"], DESK["h"]
    T.desk(x, z, DESK["w"], DESK["d"], h)
    T.pedestal(x + 0.66, z + 0.02)
    T.tower(x - 0.68, z - 0.06)
    for s, side in ((-1, "left"), (1, "right")):
        T.monitor(x + s * 0.322, 1.165, -2.93 + 0.012, -s * 0.2, side)
    T.arms(x, -3.02, h, 1.2, 0.33)
    T.mat(x + 0.06, h, -2.49, 0.86, 0.36)
    T.keyboard(x, h + 0.003, -2.47)
    T.mouse(x + 0.27, h + 0.003, -2.45, 0.12)
    T.laptop(x - 0.765, h, -2.83, 0.42)
    T.rubik(x + 0.79, h, -2.45, 0.42)
    T.mini(HERE.parent / "character" / "mini-harshith.blend", x + 0.72, h, -2.73, 0.46)
    T.headphones(x - 0.45, h + 0.022, -2.6, 0.5)
    T.mug(x + 0.47, h, -2.6, "#d9d0bf")
    lampstand = T.asset(files, "desk_lamp_arm_01", ratio=0.34)
    T.place(lampstand, x + 0.86, h + 0.012, -2.95, math.radians(134), 0.86)
    T.place(T.asset(files, "potted_plant_04"), x - 0.8, h, -2.46, 0.7, 0.72)
    T.place(T.asset(files, "office_notepads", ("office_notepads_yellow_pad",)), x + 0.39, h, -2.56, 0.0, 0.9)
    for part, turn, dx, dz in (("pencilcup", None, 0, 0), ("pen_blue", (0.4, 1.36), 0.018, 0.006), ("pencil_new_a", (2.2, 1.42), -0.012, 0.012), ("pencil_new_b", (4.1, 1.33), 0.004, -0.016), ("pencil_used", (5.3, 1.38), -0.016, -0.008)):
        o = T.asset(files, "stationery_supplies", (f"stationery_supplies_{part}",))[0]
        P = np.array([v.co for v in o.data.vertices]); lo, hi = P.min(0), P.max(0)
        # Stands each thing on its own foot, the pens leaning in the cup.
        from mathutils import Matrix
        o.data.transform(Matrix.Translation((-(lo[0] + hi[0]) / 2 if turn is None else -hi[0], -lo[1] if turn is None else -(lo[1] + hi[1]) / 2, -(lo[2] + hi[2]) / 2)))
        T.place([o], x + 0.52 + dx, h + (0 if turn is None else 0.008), -2.97 + dz, 0.3 if turn is None else turn[0], 1.0, rz=0 if turn is None else -turn[1])

    # A board over the desk.
    box("ledge", x, 1.74, BACK + 0.095, 1.7, 0.03, 0.19, "walnut", r=0.004, lm=1.3)
    T.row(x - 0.8, 1.755, BACK + 0.17, [(0.03, 0.21, 0.14), (0.022, 0.19, 0.135), (0.036, 0.225, 0.15), (0.026, 0.2, 0.14), (0.031, 0.215, 0.145), (0.02, 0.18, 0.13), (0.028, 0.205, 0.14)], ["#d8cdb8", "#7c3b2a", "#2f4a52", "#c79a43", "#e4dccd", "#3b3f45", "#8a5a3a"], lean=0.2)
    T.trailing(x + 0.62, 1.755, BACK + 0.1)
    box("ledge light", x, 1.722, BACK + 0.03, 1.56, 0.006, 0.012, "glow", r=0, tint="#ffcf94")["glow"] = 1
    T.frame("small print", x + 0.12, 1.755 + 0.135, BACK + 0.05, 0.2, 0.27, 0.0, "small", wood="#6e4a33", t=0.012)

    # Shelf: one bay for each group of skills.
    s = dict(x=0.62, z=-3.02, w=2.3, h=2.16)
    T.shelf(**s)
    left, right = s["x"] - 0.56, s["x"] + 0.56
    floors = [0.0575 + 0.69 * k for k in (2, 1, 0)]
    spines = [(0.052, 0.3, 0.2), (0.044, 0.27, 0.19), (0.05, 0.285, 0.2), (0.058, 0.31, 0.21), (0.042, 0.26, 0.18), (0.048, 0.295, 0.2)]
    end = T.row(left - 0.46, floors[0], s["z"] + 0.1, spines, ["#2f5f6b", "#c9a03f", "#a8472a", "#e2dacb", "#3a3d43", "#7d8f52"], spines=0)
    T.brace(left + 0.2, floors[0], s["z"] + 0.02, 0.36, T.BRASS, 1.0)
    T.network(right, floors[0], s["z"] + 0.01)
    T.layout(left - 0.08, floors[1], s["z"] + 0.02)
    T.rack(right - 0.16, floors[1], s["z"] + 0.02)
    T.swords(right + 0.28, s["z"] + 0.01, 0.42, 9, 6, 0.072, 0.13, floors[1], "#d8d0c2")
    T.drums(left, floors[2], s["z"])
    T.crates(right - 0.36, floors[2], s["z"])

    # The corner with the schools, and what hangs on the long wall.
    top = T.sideboard(3.0, BACK + 0.225, 1.9)
    T.globe(3.72, top, BACK + 0.21)
    up = T.stack(2.98, top, BACK + 0.22, [(0.034, 0.26, 0.19), (0.028, 0.24, 0.18), (0.04, 0.22, 0.16)], ["#e2dacb", "#2f4a52", "#a8472a"])
    T.vase(2.32, top, BACK + 0.2, "#8d3f27", 0.95)
    T.mug(2.98, up, BACK + 0.22, "#26272b", 2.2)
    for i, px in enumerate((2.72, 3.36)):
        T.frame(f"school {i}", px, 1.6, BACK + 0.002, 0.52, 0.4, 0.0, f"school{i}", wood="#1b1c20")
    T.clock(-0.89, 2.02, BACK + 0.002)
    for i, pz in enumerate((-2.55, -2.2, -1.85)):
        T.lanyard(RIGHT - 0.001, 1.86, pz, i, ("#2d4f8f", "#a8472a", "#3f7d5a")[i])
    for i, pz in enumerate((-1.25, -0.65, -0.05)):
        T.frame(f"result {i}", RIGHT - 0.002, 1.55, pz, 0.46, 0.62, -math.pi / 2, f"result{i}")

    # Somewhere to sit by the window.
    lounge = T.asset(files, "mid_century_lounge_chair")
    T.place(lounge, -3.2, 0.0, 0.12, math.radians(112))
    y = T.table(-3.66, -0.78, 0.2, 0.44)
    T.stack(-3.66, y, -0.78, [(0.026, 0.23, 0.165), (0.03, 0.2, 0.15)], ["#c79a43", "#3b3f45"], 5)
    T.rug(-0.45, 0.2, 2.7, 1.9)
    T.fig(-3.72, -2.72)
    T.swords(-0.88, -2.9, 0.86, 15, 2, 0.13, 0.27)
    T.drape(LEFT + 0.09, -3.06, -2.56, 7)
    T.drape(LEFT + 0.09, 1.5, 2.05, 8, seed=9)
    T.track(2.75, -2.7, 4.4, TALL, [(-2.05, (3.04, 1.55, -3.2), 1), (-1.25, (4.2, 1.5, -1.25), 1), (-0.65, (4.2, 1.5, -0.65), 1), (-0.05, (4.2, 1.5, -0.05), 1), (0.95, (4.2, 1.1, 0.95), 2), (2.1, (4.2, 1.1, 2.1), 2), (3.25, (4.2, 1.1, 3.25), 2)])
    T.cables([[(x + 0.02, 1.13, -3.03), (x + 0.05, 0.98, -3.07), (x + 0.03, 0.8, -3.1), (x + 0.1, 0.5, -3.12), (x + 0.02, 0.25, -3.13), (x - 0.3, 0.12, -3.1)],
              [(x + 0.86, h, -3.05), (x + 0.86, 0.6, -3.12), (x + 0.7, 0.3, -3.14), (x + 0.5, 0.04, -3.14)],
              [(3.72, top + 0.01, BACK + 0.15), (3.8, top + 0.005, BACK + 0.06), (3.86, 0.6, BACK + 0.012), (3.87, 0.2, BACK + 0.012), (3.88, 0.05, BACK + 0.02)]])
    seat = T.chair()
    seat.matrix_world = TURN @ at(-2.2, 0, -1.98, math.pi)


def lights():
    """Five groups, each stored by itself, so the evening can pass on the website."""
    x, h = DESK["x"], DESK["h"]
    out = {k: [] for k in ("sun", "sky", "desk", "room", "wash")}
    s = lamp("SUN", "sun", (-7, 4, 2), 30, "#ffb469", aim=Vector((-7, 4, 2)) + SUN); s.data.angle = math.radians(1.4); out["sun"].append(s)
    w = WINDOW
    a = lamp("AREA", "sky", (LEFT - 0.75, (w["y0"] + w["y1"]) / 2 + 0.25, (w["z0"] + w["z1"]) / 2), 150, "#ffffff", aim=(0, 1.0, -0.7))
    a.data.shape, a.data.size, a.data.size_y = "RECTANGLE", w["z1"] - w["z0"] + 0.9, w["y1"] - w["y0"] + 0.5; out["sky"].append(a)
    head = Vector((x + 0.748, h + 0.56, -2.822))   # just inside the shade
    out["desk"].append(lamp("SPOT", "desk lamp", head, 26, "#ffb766", aim=(x + 0.48, h, -2.52), spot_size=math.radians(125), spot_blend=0.7, shadow_soft_size=0.035))
    for s_ in (-1, 1):
        m = Vector((x + s_ * 0.322, 1.165, -2.9))
        a = lamp("AREA", "monitor", m, 2.6, "#a9cbe0" if s_ < 0 else "#d6e2c0", aim=m + Vector((math.sin(-s_ * 0.2), 0, math.cos(-s_ * 0.2))))
        a.data.shape, a.data.size, a.data.size_y = "RECTANGLE", 0.6, 0.34; out["desk"].append(a)
    for i in range(3):
        for s_ in (-1, 1):
            a = lamp("AREA", "shelf", (0.62 + s_ * 0.56, 0.04 + (i + 1) * 0.69 - 0.03, -2.885), 2.3, "#ffcf94", aim=(0.62 + s_ * 0.56, 0.04 + i * 0.69 + 0.15, -3.1))
            a.data.shape, a.data.size, a.data.size_y = "RECTANGLE", 0.98, 0.02; out["room"].append(a)
    a = lamp("AREA", "ledge", (x, 1.714, BACK + 0.034), 5.5, "#ffb873", aim=(x, 1.0, BACK - 0.12))
    a.data.shape, a.data.size, a.data.size_y = "RECTANGLE", 1.56, 0.02; out["room"].append(a)
    out["room"].append(lamp("POINT", "globe", (3.72, 0.734 + 0.16, BACK + 0.21), 24, "#ffc585", shadow_soft_size=0.1))
    out["room"].append(lamp("SPOT", "schools", (2.76, TALL - 0.14, -2.0), 34, "#ffdcae", aim=(3.04, 1.5, -3.2), spot_size=math.radians(74), spot_blend=0.9, shadow_soft_size=0.03))
    for z in (-1.25, -0.65, -0.05):
        out["room"].append(lamp("SPOT", "print", (2.8, TALL - 0.14, z), 26, "#ffdcae", aim=(4.2, 1.5, z), spot_size=math.radians(50), spot_blend=0.85, shadow_soft_size=0.03))
    for z in (0.95, 2.1, 3.25):
        out["wash"].append(lamp("SPOT", "wash", (2.8, TALL - 0.14, z), 90, "#ffffff", aim=(4.2, 1.1, z), spot_size=math.radians(88), spot_blend=0.9, shadow_soft_size=0.05))
    return out


BASE = {}


def evening(groups, hour, tint=None):
    """How bright each group is at a moment between the last sun (0) and night (1). The website uses the same rules."""
    for o in (o for g in groups.values() for o in g):
        BASE.setdefault(o.name, (o.data.energy, tuple(o.data.color)))
    late = lambda a, b: min(1, max(0, (hour - a) / (b - a)))
    k = {"sun": (1 - late(0, 0.42)) ** 1.4, "sky": 1 - 0.82 * late(0, 0.75), "desk": 0.55 + 0.45 * late(0, 0.5), "room": 1.45 * late(0.02, 0.4), "wash": 1.0 if tint else 0.0}
    sky = np.array(lin("#ffd2b4")) * (1 - late(0.05, 0.6)) + np.array(lin("#8298c8")) * late(0.05, 0.6)
    for name, g in groups.items():
        for o in g:
            e, c = BASE[o.name]
            o.data.energy = e * k[name]
            o.data.color = tuple(sky) if name == "sky" else lin(tint) if name == "wash" and tint else c
            o.hide_render = k[name] <= 0
    return k


# The frames of Frontend/src/workspace/plan.ts that are used to look at the room.
SHOTS = {
    "home": ((1.15, 1.72, 2.9), (-1.95, 1.0, -2.2), 37, 0.15, 0.02, 0.0),
    "home2": ((0.35, 1.6, 1.5), (-2.0, 1.02, -2.2), 37, 0.15, 0.02, 0.05),
    "about": ((-1.75, 1.5, 3.0), (-0.35, 1.16, 0.1), 36, -0.17, 0, 0.14),
    "stack": ((0.45, 1.5, 2.0), (1.0, 1.16, -3.0), 40, 0.19, 0, 0.3),
    "education": ((3.0, 1.5, 0.9), (2.95, 1.25, -3.1), 36, -0.17, 0, 0.42),
    "corner": ((1.0, 1.5, 0.5), (3.7, 1.28, -2.35), 40, 0.15, 0, 0.52),
    "results": ((-0.6, 1.5, 0.6), (3.93, 1.34, -1.51), 40, 0.16, 0, 0.6),
    "work": ((-1.1, 1.45, 1.25), (4.2, 1.28, 1.25), 38, 0, 0, 0.72),
    "contact": ((-0.55, 1.42, -0.55), (-2.12, 1.04, -2.0), 35, -0.17, 0.01, 1.0),
    "night": ((0.15, 1.42, -1.25), (-2.12, 1.06, -1.95), 38, 0.17, 0, 1.0),
    "whole": ((3.2, 2.3, 5.2), (-0.8, 0.9, -1.4), 62, 0, 0, 0.1),
    "desk": ((-1.2, 1.55, -1.1), (-2.25, 0.86, -2.75), 40, 0, 0, 0.3),
    "right": ((-0.75, 1.32, -1.55), (-1.55, 0.92, -2.72), 32, 0, 0, 0.0),
    "figure": ((-1.25, 0.95, -2.3), (-1.47, 0.81, -2.68), 24, 0, 0, 0.9),
}


def outside(hour):
    """Only for these pictures. The website has its own view of the town."""
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w
    bg = w.node_tree.nodes["Background"]
    a, b = np.array(lin("#f0a066")), np.array(lin("#182238"))
    bg.inputs[0].default_value = (*(a + (b - a) * min(1, hour * 1.6)), 1); bg.inputs[1].default_value = 0.9 if hour < 0.3 else 0.5
    # Seen through the window, but not part of the light, which comes from the lamps above.
    w.cycles_visibility.diffuse = False; w.cycles_visibility.glossy = True


def build(files):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    kinds(files); shell(); furnish(files)


if __name__ == "__main__":
    args = sys.argv[sys.argv.index("--") + 1:]
    job, files, out = args[0], pathlib.Path(args[1]).resolve(), pathlib.Path(args[2]).resolve()
    out.mkdir(parents=True, exist_ok=True)
    t = time.time(); build(files); print(f"built in {time.time() - t:.1f} s")
    total = 0
    for o in bpy.data.objects:
        if o.type == "MESH":
            o.data.calc_loop_triangles(); total += len(o.data.loop_triangles)
    print("things", len([o for o in bpy.data.objects if o.type == "MESH"]), "triangles", total)
    if job == "look":
        hour = None if len(args) < 4 or args[3] == "-" else float(args[3])
        groups = lights()
        ready(int(args[5]) if len(args) > 5 else 48, 800, 450)
        for name in (args[4].split(",") if len(args) > 4 else SHOTS):
            eye, to, fov, sx, sy, own = SHOTS[name]
            evening(groups, own if hour is None else hour, "#b8651b" if name == "work" else None)
            outside(own if hour is None else hour)
            camera(eye, to, fov, sx, sy)
            s = bpy.context.scene
            s.view_settings.view_transform = "AgX"; s.view_settings.look = "AgX - Medium High Contrast"; s.view_settings.exposure = 1.5
            s.render.filepath = str(out / f"{name}.png")
            t = time.time(); bpy.ops.render.render(write_still=True); print(f"{name} {time.time() - t:.1f} s")
    else:
        bpy.ops.wm.save_as_mainfile(filepath=str(out / "room.blend"))
