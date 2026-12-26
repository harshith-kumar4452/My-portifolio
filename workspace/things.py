"""The furniture and everything lying about. Each function builds one thing and puts it where it is told."""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Matrix, Vector

from kit import KINDS, TURN, add, at, box, cube, curve, grain, grid, lathe, merge, sweep

BLACK, STEEL, BRASS, PAPER = "#17181b", "#8d9096", "#b88f45", "#ece5d8"
CREAM, GREY, LIME, RUST = "#ddd5c6", "#4a4d53", "#b7e35a", "#b4532a"
TILES = {}


def tile(name, u, v):
    """A point of one picture inside the shared one."""
    x, y, w, h = TILES[name]
    return x + u * w, y + v * h


# ------------------------------------------------------------------ desk

def desk(x, z, w, d, h):
    box("desk top", x, h - 0.018, z, w, 0.036, d, "walnut", r=0.007, seg=3, lm=2.2)
    for s in (-1, 1):
        a = x + s * (w / 2 - 0.09)
        bm = cube(0.045, h - 0.036, 0.045, 0.003, 1, a, (h - 0.036) / 2, z - 0.3)
        cube(0.045, h - 0.036, 0.045, 0.003, 1, a, (h - 0.036) / 2, z + 0.3, bm)
        cube(0.045, 0.03, 0.6, 0.003, 1, a, 0.02, z, bm); cube(0.045, 0.03, 0.6, 0.003, 1, a, h - 0.052, z, bm)
        add("desk leg", bm, tint=BLACK, rough=0.42)
    box("cable tray", x, h - 0.12, z - 0.3, w - 0.3, 0.07, 0.09, tint=BLACK, rough=0.5, r=0.003, seg=1)


def pedestal(x, z):
    """Three drawers on wheels."""
    box("drawers", x, 0.3, z, 0.38, 0.5, 0.52, "walnut", r=0.005, lm=0.8)
    bm = bmesh.new()
    for i in range(3):
        cube(0.35, 0.145, 0.012, 0.003, 1, x, 0.137 + i * 0.158, z + 0.264, bm)
    add("drawer fronts", bm, tint="#26272b", rough=0.5)
    bm = bmesh.new()
    for i in range(3):
        cube(0.12, 0.008, 0.016, 0.003, 1, x, 0.185 + i * 0.158, z + 0.276, bm)
    add("drawer handles", bm, tint=BRASS, rough=0.32, metal=1)


def tower(x, z):
    """The computer, under the desk."""
    box("computer", x, 0.245, z, 0.2, 0.43, 0.42, tint="#1b1c20", rough=0.55, r=0.008, seg=2)
    bm = bmesh.new()
    for i in range(9):
        cube(0.15, 0.006, 0.006, 0, 1, x, 0.11 + i * 0.034, z + 0.212, bm)
    add("computer grille", bm, tint="#0c0c0e", rough=0.7)
    box("computer light", x + 0.07, 0.43, z + 0.2115, 0.012, 0.004, 0.003, "glow", r=0, tint=LIME)


def monitor(x, y, z, turn, side):
    """A 27 inch screen on an arm. The picture on it is drawn by the website."""
    w = at(x, y, z, turn)
    add("monitor", cube(0.617, 0.364, 0.012, 0.004, 2), where=w, tint="#1a1b1e", rough=0.45, lm=1.4)
    add("monitor back", cube(0.36, 0.2, 0.034, 0.012, 2, 0, -0.01, -0.02), where=w, tint="#202125", rough=0.55)
    bm = grid(lambda u, v: ((u - 0.5) * 0.6, (v - 0.5) * 0.3375, 0.0064), 1, 1)
    o = add(f"screen {side}", bm, "screen", w); o["live"] = f"screen_{side}"


def arms(x, z, h, top, reach):
    """The pole and the two arms that hold the screens."""
    bm = lathe([(0, 0), (0.05, 0), (0.05, 0.012), (0.018, 0.016), (0.018, top - h), (0, top - h)], 20, x=x, y=h, z=z)
    for s in (-1, 1):
        sweep(curve([(x, top - 0.05, z), (x + s * reach * 0.5, top - 0.05, z + 0.05), (x + s * reach, top - 0.02, z + 0.04)], 8), 0.013, 10, bm)
    add("screen arms", bm, tint=BLACK, rough=0.4)


def keyboard(x, y, z, turn=0.0):
    w, u, bm = at(x, y, z, turn), 0.0191, bmesh.new()
    add("keyboard body", cube(0.324, 0.014, 0.134, 0.005, 2, 0, 0.007, 0), where=w, tint="#c9c1b2", rough=0.5, lm=1.6)
    rows = [[1] * 15, [1] * 13 + [2], [1.5] + [1] * 12 + [1.5], [1.75] + [1] * 11 + [2.25], [2.25] + [1] * 10 + [1.75, 1], [1.25, 1.25, 1.25, 6.25, 1, 1, 1, 1, 1]]
    keys = {"#e6dfd1": bmesh.new(), "#6d6a63": bmesh.new(), LIME: bmesh.new(), RUST: bmesh.new()}
    for r, row in enumerate(rows):
        px, n = -0.143, len(row)
        for k, s in enumerate(row):
            kw = s * u - 0.0016
            cx, cz = px + s * u / 2, -0.0478 + r * u
            colour = LIME if (r, k) == (0, 0) else RUST if (r, k) == (3, n - 1) else "#6d6a63" if (k == 0 or k >= n - 1 or r == 5 and k != 3) else "#e6dfd1"
            b = keys[colour]
            lower = [b.verts.new((cx + sx * kw / 2, 0.0135, cz + sz * 0.0087)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            upper = [b.verts.new((cx + sx * (kw / 2 - 0.0022), 0.0212, cz + sz * 0.0066)) for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
            b.faces.new(upper[::-1])
            for i in range(4):
                b.faces.new([lower[i], upper[i], upper[(i + 1) % 4], lower[(i + 1) % 4]])
            px += s * u
    parts = []
    for colour, b in keys.items():
        bmesh.ops.recalc_face_normals(b, faces=b.faces)
        parts.append(add("keys", b, where=w, tint=colour, rough=0.55, lm=0.8, way="top", flat=True))
    bm.free()
    merge("keys", parts)


def mouse(x, y, z, turn=0.0):
    bm = bmesh.new()
    bmesh.ops.create_uvsphere(bm, u_segments=20, v_segments=12, radius=1)
    for v in bm.verts:
        a, b, c = v.co
        t = max(0, c)
        v.co = (a * 0.031 * (1 - 0.12 * (b < 0)), max(0.0, t ** 0.8 * 0.036 * (1 - 0.25 * b * b)), b * 0.054)
    add("mouse", bm, where=at(x, y, z, turn), tint="#26272b", rough=0.4)


def mat(x, y, z, w, d):
    box("desk mat", x, y + 0.0015, z, w, 0.003, d, tint="#2b2d31", rough=0.95, r=0.001, seg=1, lm=1.6)


def laptop(x, y, z, turn):
    w = at(x, y, z, turn)
    add("laptop base", cube(0.312, 0.013, 0.22, 0.005, 2, 0, 0.0065, 0), where=w, tint="#6f7277", rough=0.38, metal=0.0, lm=1.4)
    add("laptop keys", cube(0.27, 0.001, 0.1, 0, 1, 0, 0.0133, -0.035), where=w, tint="#1d1e21", rough=0.6)
    lid = w @ at(0, 0.012, -0.108, 0, math.radians(-20)) @ at(0, 0.104, 0)
    add("laptop lid", cube(0.312, 0.208, 0.006, 0.003, 2), where=lid, tint="#6f7277", rough=0.38, lm=1.2)
    o = add("screen laptop", grid(lambda u, v: ((u - 0.5) * 0.298, (v - 0.5) * 0.19, 0.0034), 1, 1), "screen", lid); o["live"] = "screen_laptop"


def mug(x, y, z, tint, turn=0.6):
    w = at(x, y, z, turn)
    bm = lathe([(0, 0.0), (0.034, 0.0), (0.039, 0.006), (0.041, 0.09), (0.0385, 0.092), (0.036, 0.09), (0.0345, 0.012), (0, 0.008)], 28)
    sweep(curve([(0.039, 0.075, 0), (0.064, 0.073, 0), (0.07, 0.046, 0), (0.06, 0.024, 0), (0.038, 0.02, 0)], 12), 0.0052, 8, bm)
    add("mug", bm, where=w, tint=tint, rough=0.35)
    add("coffee", lathe([(0, 0.07), (0.0362, 0.07)], 24), where=w, tint="#1c0f08", rough=0.2)


def headphones(x, y, z, turn, tint=BLACK):
    """Lying on the desk on one ear."""
    w = at(x, y, z, turn, math.radians(-68))
    band = [(0.082 * math.cos(a), 0.092 * math.sin(a) * 1.12 + 0.02, 0) for a in np.linspace(math.radians(-14), math.radians(194), 22)]
    parts = [add("band", sweep(band, 0, flat=(0.024, 0.006)), where=w, tint=tint, rough=0.5)]
    for s in (-1, 1):
        cup = lathe([(0, 0), (0.03, 0), (0.037, 0.006), (0.038, 0.018), (0.034, 0.02), (0, 0.02)], 24)
        parts.append(add("cup", cup, where=w @ at(s * 0.083, 0.0, 0, 0, 0, s * math.radians(-90)), tint=tint, rough=0.4))
        pad = lathe([(0.018, 0.0), (0.03, -0.002), (0.037, 0.006), (0.034, 0.015), (0.022, 0.016), (0.018, 0.01)], 24, closed=True)
        parts.append(add("pad", pad, where=w @ at(s * 0.081, 0, 0, 0, 0, s * math.radians(90)), tint="#4b3a30", rough=0.8))
    merge("headphones", parts)


def rubik(x, y, z, turn, size=0.057):
    """Solved, waiting for someone to pick it up."""
    w, u = at(x, y + size / 2, z, turn), size / 3
    faces = {"#d9d6cb": (1, 1), "#d8b019": (1, -1), "#1f8a4c": (2, 1), "#1c4fa3": (2, -1), "#b3261f": (0, 1), "#d9641c": (0, -1)}
    parts = [add("cube core", cube(size, size, size, 0.004, 2), where=w, tint="#101114", rough=0.45)]
    for colour, (axis, s) in faces.items():
        bm = bmesh.new()
        for a in (-1, 0, 1):
            for b in (-1, 0, 1):
                p = [0, 0, 0]; p[axis] = s * (size / 2); p[(axis + 1) % 3] = a * u; p[(axis + 2) % 3] = b * u
                d = [u * 0.86] * 3; d[axis] = 0.0012
                cube(*d, 0.0005, 1, *p, bm)
        parts.append(add("stickers", bm, where=w, tint=colour, rough=0.35))
    o = merge("cube", parts); o["lm"] = 1.6
    return o


def mini(model, x, y, z, turn, height=0.145, faces=5200):
    """Mini Harshith as a small figure on a wooden foot, cast from the model in /character while he waves."""
    show = ("Skin", "Expression", "Hair", "Beard", "Moustache", "Jacket", "Tee", "Letter", "Trousers", "Shoes", "Watch")
    with bpy.data.libraries.load(str(model)) as (there, here):
        here.objects = [n for n in there.objects if n in (*show, "Rig")]
        here.actions = ["wave"]
    rig = next(o for o in here.objects if o.type == "ARMATURE")
    for o in here.objects:
        bpy.context.scene.collection.objects.link(o)
    rig.animation_data_create().action = here.actions[0]
    if here.actions[0].slots:
        rig.animation_data.action_slot = here.actions[0].slots[0]
    face = next(o for o in here.objects if o.name.startswith("Expression")).data.shape_keys.key_blocks
    face["Smiling"].value = 1
    bpy.context.scene.frame_set(int(here.actions[0].frame_range[0] + 0.42 * (here.actions[0].frame_range[1] - here.actions[0].frame_range[0])))
    seen, parts = bpy.context.evaluated_depsgraph_get(), {}
    for o in here.objects:
        if o.type != "MESH":
            continue
        e = o.evaluated_get(seen); me = e.to_mesh()
        me.transform(TURN.inverted() @ e.matrix_world)
        for i, m in enumerate(me.materials):
            s = next(n for n in m.node_tree.nodes if n.type == "BSDF_PRINCIPLED")
            bm, _ = parts.setdefault(m.name, (bmesh.new(), (*s.inputs["Base Color"].default_value[:3],)))
            v = {}
            for f in me.polygons:
                if f.material_index == i:
                    try:
                        bm.faces.new([v.setdefault(k, None) or v.__setitem__(k, bm.verts.new(me.vertices[k].co)) or v[k] for k in f.vertices])
                    except ValueError:
                        pass   # the same face twice
        e.to_mesh_clear()
    for o in here.objects:
        bpy.data.objects.remove(o)
    P = np.array([v.co for bm, _ in parts.values() for v in bm.verts]); low, high = P.min(0), P.max(0)
    total, made, size = sum(len(bm.faces) * 2 for bm, _ in parts.values()), [], float((height - 0.012) / (high[1] - low[1]))
    for name, (bm, tint) in parts.items():
        bmesh.ops.transform(bm, matrix=at(0, 0.012, 0, s=size) @ Matrix.Translation((-(low[0] + high[0]) / 2, -low[1], -(low[2] + high[2]) / 2)), verts=bm.verts)
        bmesh.ops.triangulate(bm, faces=bm.faces)
        o = add(name, bm, where=at(x, y, z, turn), tint=tint, rough=0.3 if name in ("iris", "pupil", "glass") else 0.46, lm=2.0)
        d = o.modifiers.new("d", "DECIMATE"); d.ratio = min(1.0, max(faces / total, 40 / max(1, len(o.data.polygons))))
        o.modifiers.move(1, 0)
        bpy.context.view_layer.objects.active = o
        bpy.ops.object.modifier_apply(modifier="d")
        made.append(o)
    foot = add("figure foot", lathe([(0, 0), (0.034, 0), (0.036, 0.002), (0.036, 0.01), (0.034, 0.012), (0, 0.012)], 40), where=at(x, y, z), tint="#5a3a26", rough=0.45, lm=2.0)
    return merge("mini", [*made, foot])


def book(x, y, z, w, h, d, tint, ry=0.0, rz=0.0, lying=False, spine=None):
    """w is how thick it is. Standing it shows its back, lying it shows its cover."""
    m = at(x, y, z, ry, 0, rz) @ (at(0, w / 2, 0, 0, 0, math.pi / 2) if lying else at(0, h / 2, 0))
    c = 0.0028
    bm = cube(c, h, d, 0.0008, 1, -w / 2 + c / 2, 0, 0)
    cube(c, h, d, 0.0008, 1, w / 2 - c / 2, 0, 0, bm)
    # The back is a little round.
    back = [bm.verts.new((math.sin(a) * w / 2, s * h / 2, d / 2 - 0.001 + 0.004 * math.cos(a))) for s in (-1, 1) for a in np.linspace(-1.571, 1.571, 6)]
    for i in range(5):
        bm.faces.new([back[i], back[i + 1], back[i + 7], back[i + 6]])
    a = add("book cover", bm, where=m, tint=tint, rough=0.62, lm=0.9)
    b = add("book pages", cube(w - 2 * c, h - 0.006, d - 0.008, 0, 1, 0, 0, -0.003), where=m, tint="#d9cfb9", rough=0.9, lm=0.9)
    o = merge("book", [a, b])
    if spine is not None:
        f = lambda u, v: (math.sin((u - 0.5) * 2.4) / math.sin(1.2) * w * 0.47, (v - 0.5) * h * 0.96, d / 2 + 0.0004 + 0.004 * math.cos((u - 0.5) * 2.4))
        s = add(f"spine {spine}", grid(f, 4, 1), "paper", m); s["paper"] = f"spine{spine}"
    return o


def stack(x, y, z, sizes, tints, seed=1):
    """Books lying on each other. Returns how high the pile is."""
    rnd = random.Random(seed)
    for (w, h, d), t in zip(sizes, tints):
        book(x + rnd.uniform(-0.01, 0.01), y, z, w, h, d, t, ry=math.pi / 2 + rnd.uniform(-0.16, 0.16), lying=True)
        y += w
    return y


def row(x, y, z, books, tints, lean=None, spines=None):
    """Standing books, from left to right. The last one may lean on the others."""
    for i, (w, h, d) in enumerate(books):
        last = lean and i == len(books) - 1
        book(x + w / 2 + (h * math.sin(lean) / 1 if last else 0), y + (w / 2 * math.sin(lean) if last else 0), z - d / 2 + (0 if i % 3 else 0.004), w, h, d, tints[i % len(tints)], rz=lean if last else 0, spine=None if spines is None else spines + i)
        x += w + 0.0012
    return x


# ------------------------------------------------------------------ shelf and what each group of skills is shown by

def shelf(x, z, w, h, step=0.69, base=0.04):
    d = 0.34
    for i in range(4):
        box("shelf board", x, base + i * step, z, w, 0.035, d, "walnut", r=0.004, lm=1.3)
    bm = bmesh.new()
    for s in (-1, 0, 1):
        for f in (-1, 1):
            cube(0.024, h, 0.024, 0.002, 1, x + s * (w / 2 - 0.02), h / 2, z + f * (d / 2 - 0.013), bm)
        for i in range(4):
            cube(0.02, 0.02, d - 0.05, 0, 1, x + s * (w / 2 - 0.02), base + i * step - 0.027, z, bm)
    add("shelf frame", bm, tint=BLACK, rough=0.42)
    bm = bmesh.new()
    for i in range(1, 4):
        for s in (-1, 1):
            cube(w / 2 - 0.1, 0.006, 0.01, 0, 1, x + s * w / 4, base + i * step - 0.021, z + d / 2 - 0.03, bm)
    o = add("shelf light", bm, "glow", tint="#ffd9a0"); o["glow"] = 1
    bm = bmesh.new()
    for i in range(4):
        cube(w - 0.02, 0.028, 0.006, 0.001, 1, x, base + i * step - 0.004, z + d / 2 + 0.0035, bm)
    add("shelf edge", bm, tint="#3a2a20", rough=0.5)


def brace(x, y, z, size, tint, metal=0.0):
    """The two curly brackets every program is written between."""
    font = bpy.data.curves.new("brace", "FONT"); font.body = "{ }"; font.align_x = "CENTER"; font.size = size; font.extrude = size * 0.055; font.bevel_depth = size * 0.008; font.bevel_resolution = 1; font.resolution_u = 5
    t = bpy.data.objects.new("brace", font); bpy.context.scene.collection.objects.link(t)
    bpy.context.view_layer.update()
    me = bpy.data.meshes.new_from_object(t.evaluated_get(bpy.context.evaluated_depsgraph_get()))
    bpy.data.objects.remove(t)
    bm = bmesh.new(); bm.from_mesh(me); low = min(v.co.y for v in bm.verts)
    bmesh.ops.translate(bm, vec=(0, -low, 0), verts=bm.verts)
    add("braces", bm, where=at(x, y, z), tint=tint, rough=0.34, metal=metal)


def network(x, y, z, w=0.62, h=0.42):
    """A small neural network: what goes in, two hidden layers, what comes out."""
    box("network base", x, y + 0.012, z, w + 0.08, 0.024, 0.12, "walnut", r=0.003)
    layers = [3, 5, 5, 2]
    at_ = [[(x - w / 2 + i * w / (len(layers) - 1), y + 0.07 + h / 2 + (k - (n - 1) / 2) * h / 5.2, z) for k in range(n)] for i, n in enumerate(layers)]
    bm = bmesh.new()
    for a, b in zip(at_, at_[1:]):
        for p in a:
            for q in b:
                sweep([p, q], 0.0013, 4, bm, cap=False)
    for col in at_:
        sweep([(col[0][0], y + 0.02, z), (col[0][0], col[0][1], z)], 0.0022, 6, bm)
    add("network links", bm, tint=BRASS, rough=0.35, metal=1)
    lit = {(0, 1), (1, 1), (1, 3), (2, 2), (3, 1)}
    for on in (True, False):
        bm = bmesh.new()
        for i, col in enumerate(at_):
            for k, p in enumerate(col):
                if ((i, k) in lit) == on:
                    bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.0215, matrix=Matrix.Translation(p))
        add("network nodes", bm, tint=LIME if on else PAPER, rough=0.35)


def layout(x, y, z):
    """A web page as a relief: a menu, a picture, cards, and the same page on a phone."""
    w = at(x, y, z, 0.0, math.radians(-9))
    add("page", cube(0.46, 0.3, 0.012, 0.006, 2, 0, 0.16, 0), where=w, tint="#e9e3d6", rough=0.55)
    parts = [("#23252a", [(0.0, 0.29, 0.42, 0.016)]), (LIME, [(-0.13, 0.215, 0.16, 0.1), (0.155, 0.187, 0.07, 0.022)]),
             ("#7e8794", [(0.095, 0.25, 0.19, 0.014), (0.08, 0.226, 0.16, 0.009), (0.07, 0.21, 0.14, 0.009)]), (RUST, [(-0.147, 0.085, 0.125, 0.11)]), ("#2f6f7c", [(0.0, 0.085, 0.125, 0.11)]), ("#d2a03c", [(0.147, 0.085, 0.125, 0.11)])]
    for tint, blocks in parts:
        bm = bmesh.new()
        for px, py, pw, ph in blocks:
            cube(pw, ph, 0.007, 0.002, 1, px, py, 0.009, bm)
        add("page blocks", bm, where=w, tint=tint, rough=0.5)
    p = at(x + 0.33, y, z + 0.03, -0.25, math.radians(-9))
    add("phone", cube(0.092, 0.186, 0.009, 0.006, 2, 0, 0.095, 0), where=p, tint="#1b1c20", rough=0.35)
    for tint, blocks in ((PAPER, [(0, 0.095, 0.082, 0.172)]), (LIME, [(0, 0.139, 0.066, 0.06)]), ("#7e8794", [(0, 0.095, 0.066, 0.008), (-0.008, 0.081, 0.05, 0.008)]), (RUST, [(0, 0.042, 0.066, 0.048)])):
        bm = bmesh.new()
        for i, (px, py, pw, ph) in enumerate(blocks):
            cube(pw, ph, 0.001, 0, 1, px, py, 0.005 if tint == PAPER else 0.0058, bm)
        add("phone blocks", bm, where=p, tint=tint, rough=0.5)
    box("page rest", x + 0.03, y + 0.008, z + 0.012, 0.62, 0.016, 0.05, "walnut", r=0.003)


def rack(x, y, z):
    """A small server, open at the front."""
    w, h, d = 0.36, 0.5, 0.24
    bm = bmesh.new()
    for sx in (-1, 1):
        for sz in (-1, 1):
            cube(0.014, h, 0.014, 0.001, 1, x + sx * (w / 2 - 0.007), y + h / 2, z + sz * (d / 2 - 0.007), bm)
    for yy in (0.007, h - 0.007):
        cube(w, 0.014, d, 0.002, 1, x, y + yy, z, bm)
    add("rack", bm, tint=BLACK, rough=0.45)
    units = [(0.045, "#2a2c31"), (0.045, "#2a2c31"), (0.09, "#3a3d44"), (0.045, "#2a2c31"), (0.09, "#3a3d44"), (0.045, "#2a2c31")]
    yy = y + 0.03
    vents, lights, warm = bmesh.new(), bmesh.new(), bmesh.new()
    for i, (uh, tint) in enumerate(units):
        box("rack unit", x, yy + uh / 2, z + 0.004, w - 0.034, uh - 0.004, d - 0.03, tint=tint, rough=0.42, r=0.002, seg=1)
        front = z + 0.004 + (d - 0.03) / 2
        for k in range(12 if uh > 0.06 else 16):
            if uh > 0.06:
                cube(0.014, uh - 0.03, 0.002, 0, 1, x - 0.135 + k * 0.019, yy + uh / 2, front, vents)
            else:
                cube(0.006, 0.02, 0.002, 0, 1, x - 0.135 + k * 0.0115, yy + uh / 2, front, vents)
        for k in range(3):
            cube(0.006, 0.006, 0.003, 0, 1, x + 0.105 + k * 0.016, yy + uh / 2 + 0.004, front, warm if (i + k) % 4 == 0 else lights)
        yy += uh + 0.002
    add("rack vents", vents, tint="#0b0b0d", rough=0.8)
    o = add("rack lights", lights, "glow", tint="#8fe06a"); o["glow"] = 1
    o = add("rack warm lights", warm, "glow", tint="#ffb45a"); o["glow"] = 1
    for k, (c, off) in enumerate(((LIME, 0.0), (RUST, 0.014), ("#3d7f8f", 0.028))):
        a, b = y + 0.055 + k * 0.05, y + 0.27 + k * 0.05
        sweepx = x + 0.15
        add("rack cable", sweep(curve([(sweepx - 0.02, a, z + 0.11), (sweepx + off * 0.4, a - 0.01, z + 0.15 + off * 0.3), (sweepx + 0.01, (a + b) / 2, z + 0.155 + off * 0.3), (sweepx - 0.004, b + 0.01, z + 0.145), (sweepx - 0.02, b, z + 0.11)], 16), 0.0032, 6), tint=c, rough=0.5)


def drums(x, y, z):
    """The sign everyone draws for a database, in clay and brass."""
    for px, pz, r, n, dh, tint in ((-0.2, 0.0, 0.088, 4, 0.082, PAPER), (0.03, 0.03, 0.074, 3, 0.07, "#2f6f7c"), (0.23, 0.0, 0.08, 2, 0.082, RUST)):
        bm, gold = bmesh.new(), bmesh.new()
        for i in range(n):
            a = i * (dh + 0.007)
            lathe([(0, a), (r - 0.006, a), (r, a + 0.006), (r, a + dh - 0.006), (r - 0.006, a + dh), (0, a + dh)], 36, bm)
            lathe([(r - 0.012, a + dh - 0.001), (r - 0.012, a + dh + 0.008)], 36, gold)
        add("drum", bm, where=at(x + px, y, z + pz), tint=tint, rough=0.42)
        add("drum ring", gold, where=at(x + px, y, z + pz), tint=BRASS, rough=0.3, metal=1)


def crates(x, y, z):
    """Containers in a stack, and the branches of a repository."""
    cw, ch, cd = 0.23, 0.098, 0.1
    for px, py, tint in ((0, 0, "#2f6f7c"), (0.236, 0, RUST), (0.09, 1, "#d2a03c"), (0.15, 2, "#3f6b4d")):
        bm = cube(cw, ch, cd, 0.002, 1, 0, ch / 2, 0)
        for k in range(13):
            cube(0.006, ch - 0.016, 0.004, 0, 1, -cw / 2 + 0.014 + k * (cw - 0.028) / 12, ch / 2, cd / 2, bm)
        for sy in (0.004, ch - 0.004):
            cube(cw + 0.003, 0.008, cd + 0.005, 0.001, 1, 0, sy, 0, bm)
        add("container", bm, where=at(x + px, y + py * (ch + 0.001), z + 0.02 * py, 0.04 * (px - 0.1) * 4), tint=tint, rough=0.55)
    g = (x + 0.56, y)
    box("branch base", g[0], y + 0.01, z, 0.24, 0.02, 0.09, "walnut", r=0.003)
    main = [(g[0] - 0.055, y + 0.02 + i * 0.105, z) for i in range(5)]
    side = [(g[0] + 0.055, y + 0.02 + 0.105 * 1.75, z), (g[0] + 0.055, y + 0.02 + 0.105 * 2.55, z)]
    bm = sweep([main[0], main[-1]], 0.0042, 8)
    sweep(curve([main[1], (g[0] + 0.012, main[1][1] + 0.03, z), side[0], side[1], (g[0] + 0.012, main[4][1] - 0.035, z), main[4]], 26), 0.0042, 8, bm)
    add("branches", bm, tint=BRASS, rough=0.32, metal=1)
    for pts, tint in ((main[1:], PAPER), (side, LIME)):
        bm = bmesh.new()
        for p in pts:
            bmesh.ops.create_uvsphere(bm, u_segments=16, v_segments=10, radius=0.0165, matrix=Matrix.Translation(p))
        add("commits", bm, tint=tint, rough=0.38)


# ------------------------------------------------------------------ walls

def frame(name, x, y, z, w, h, turn, paper, wood=BLACK, border=0.05, t=0.018):
    """A picture in a frame. What is on it is drawn by the website from its own content."""
    m = at(x, y, z, turn)
    bm = bmesh.new()
    for s in (-1, 1):
        cube(t, h, 0.024, 0.002, 1, s * (w / 2 - t / 2), 0, 0.012, bm)
        cube(w - 2 * t, t, 0.024, 0.002, 1, 0, s * (h / 2 - t / 2), 0.012, bm)
    add(f"{name} frame", bm, where=m, tint=wood, rough=0.4, lm=1.2)
    add(f"{name} back", cube(w - 0.01, h - 0.01, 0.006, 0, 1, 0, 0, 0.004), where=m, tint=wood, rough=0.6)
    a, b = w - 2 * t, h - 2 * t
    o = add(name, grid(lambda u, v: ((u - 0.5) * a, (v - 0.5) * b, 0.009), 1, 1), "paper", m, lm=1.4); o["paper"] = paper


def clock(x, y, z, r=0.15):
    m = at(x, y, z)
    add("clock case", lathe([(0, 0), (r, 0), (r, 0.028), (r - 0.008, 0.032), (r - 0.012, 0.024), (r - 0.012, 0.018), (0, 0.018)], 48), where=m @ at(rx=math.pi / 2), tint=BLACK, rough=0.35)
    bm, q = bmesh.new(), r - 0.012
    layer = bm.loops.layers.uv.new("UVMap")
    f = bm.faces.new([bm.verts.new((math.cos(a) * q, math.sin(a) * q, 0.0186)) for a in np.linspace(0, 2 * math.pi, 48, endpoint=False)])
    for loop in f.loops:
        loop[layer].uv = (loop.vert.co.x / q / 2 + 0.5, loop.vert.co.y / q / 2 + 0.5)
    o = add("clock face", bm, "paper", m, lm=1.4); o["paper"] = "clock"
    for name, length, w, d in (("hour_hand", 0.075, 0.009, 0.022), ("minute_hand", 0.11, 0.006, 0.0245)):
        h = add(name, cube(w, length + 0.02, 0.0018, 0, 1, 0, length / 2 - 0.01, d), where=m, tint=BLACK, rough=0.5); h["live"] = name


def lanyard(x, y, z, i, tint):
    """A name badge on a ribbon, on a hook. Turned to the room, so it hangs along the wall."""
    m = at(x, y, z, -math.pi / 2)
    hook = sweep(curve([(0, 0, 0), (0, 0, 0.03), (0, 0.004, 0.042), (0, 0.02, 0.046)], 8), 0.004, 8)
    lathe([(0, 0), (0.014, 0), (0.014, 0.006), (0, 0.006)], 20, hook)
    add("hook", hook, where=m, tint=BRASS, rough=0.32, metal=1)
    bm = bmesh.new()
    for s in (-1, 1):
        sweep(curve([(0, 0.004, 0.03 + s * 0.004), (s * 0.02, -0.05, 0.026), (s * 0.03, -0.2, 0.016), (s * 0.012, -0.36, 0.012), (0, -0.4, 0.012)], 18), 0, bm=bm, flat=(0.014, 0.0014), cap=False)
    add("ribbon", bm, where=m, tint=tint, rough=0.7)
    clip = cube(0.012, 0.03, 0.005, 0.002, 1, 0, -0.415, 0.012)
    add("clip", clip, where=m, tint=STEEL, rough=0.3, metal=1)
    w, h = 0.118, 0.16
    add("badge", cube(w, h, 0.003, 0.0012, 1, 0, -0.43 - h / 2, 0.012), where=m, tint=PAPER, rough=0.4)
    o = add(f"badge {i}", grid(lambda u, v: ((u - 0.5) * (w - 0.004), -0.43 - h + v * h * 0.99, 0.0142), 1, 1), "paper", m, lm=1.6); o["paper"] = f"badge{i}"


# ------------------------------------------------------------------ the rest of the room

def sideboard(x, z, w, d=0.42, y=0.13, h=0.58):
    box("sideboard body", x, y + h / 2, z - 0.012, w, h, d - 0.024, "walnut", r=0.005, lm=1.2)
    box("sideboard top", x, y + h + 0.012, z, w + 0.02, 0.024, d + 0.01, "walnut", r=0.004, lm=1.6)
    bm, n = bmesh.new(), int((w - 0.06) / 0.022)
    for i in range(n):
        cube(0.0145, h - 0.05, 0.014, 0.003, 1, x - w / 2 + 0.03 + (i + 0.5) * (w - 0.06) / n, y + h / 2, z + d / 2 - 0.018, bm)
    add("slats", bm, "walnut", uv=grain("y", 1.0, 3), lm=0.7, way="front")
    bm = bmesh.new()
    for sx in (-1, 1):
        for sz in (-1, 1):
            sweep([(x + sx * (w / 2 - 0.12), y, z + sz * (d / 2 - 0.09)), (x + sx * (w / 2 - 0.09), 0, z + sz * (d / 2 - 0.06))], lambda t: 0.014 - 0.005 * t, 10, bm)
    add("sideboard legs", bm, tint=BLACK, rough=0.4)
    return y + h + 0.024


def globe(x, y, z, r=0.1):
    """A lamp like a small moon."""
    add("globe foot", lathe([(0, 0), (0.062, 0), (0.064, 0.008), (0.016, 0.014), (0.012, 0.05), (0.03, 0.062), (0.032, 0.07), (0, 0.07)], 32), where=at(x, y, z), tint=BRASS, rough=0.3, metal=1)
    bm = bmesh.new(); bmesh.ops.create_uvsphere(bm, u_segments=32, v_segments=20, radius=r, matrix=Matrix.Translation((0, 0.06 + r, 0)))
    o = add("globe", bm, "glow", at(x, y, z), tint="#e9a75f"); o["glow"] = 1
    return (x, y + 0.06 + r, z)


def vase(x, y, z, tint, scale=1.0, stems=9, seed=4):
    p = [(0, 0), (0.045, 0), (0.07, 0.03), (0.082, 0.085), (0.07, 0.15), (0.04, 0.19), (0.028, 0.215), (0.034, 0.235), (0.03, 0.234), (0.023, 0.215), (0, 0.2)]
    add("vase", lathe([(r * scale, h * scale) for r, h in p], 32), where=at(x, y, z), tint=tint, rough=0.5)
    rnd, bm, heads = random.Random(seed), bmesh.new(), bmesh.new()
    for i in range(stems):
        a, tilt, h = rnd.uniform(0, 6.28), rnd.uniform(0.08, 0.38), rnd.uniform(0.3, 0.46)
        top = Vector((math.cos(a) * tilt * h, h + 0.2 * scale, math.sin(a) * tilt * h * 0.6))
        line = curve([(0, 0.12 * scale, 0), (top.x * 0.3, 0.2 * scale + h * 0.45, top.z * 0.3), tuple(top)], 7)
        sweep(line, 0.0016, 4, bm, cap=False)
        way = (line[-1] - line[-3]).normalized()
        sweep([line[-1] - way * 0.05 + way * t * 0.13 + Vector((0, -0.012 * t * t, 0)) for t in (0, 0.2, 0.45, 0.75, 1)], lambda t: 0.0135 * math.sin(math.pi * (0.08 + 0.9 * t)) ** 0.8, 7, heads)
    add("stems", bm, where=at(x, y, z), tint="#9b8255", rough=0.8)
    add("grass heads", heads, where=at(x, y, z), tint="#c9ae7d", rough=0.95)


def pot(x, z, r, h, tint, y=0.0):
    p = [(0, 0), (r * 0.78, 0), (r * 0.82, 0.01), (r, h - 0.012), (r, h), (r - 0.012, h), (r - 0.02, h - 0.05), (0, h - 0.05)]
    add("pot", lathe(p, 40), where=at(x, y, z), tint=tint, rough=0.62, lm=0.9)
    add("soil", lathe([(0, h - 0.045), (r - 0.016, h - 0.045)], 24), where=at(x, y, z), tint="#2a1d14", rough=1)


def leaf(bm, layer, base, along, up, length, width, tile_name, droop=0.35, cup=0.18, nu=4, nv=7, shape=None, twist=0.0, rnd=random):
    """One leaf. It grows from `base` in the direction `along`, with its upper side towards `up`."""
    along, up = Vector(along).normalized(), Vector(up)
    side = along.cross(up).normalized(); up = side.cross(along).normalized()
    shape = shape or (lambda t: math.sin(math.pi * min(1, t ** 0.72 * 0.985 + 0.012)) ** 0.75 * (0.72 + 0.42 * t))
    wave, phase = rnd.uniform(0.004, 0.012), rnd.uniform(0, 6)
    p, d, rows = Vector(base), along.copy(), []
    step = length / nv
    for j in range(nv + 1):
        t = j / nv
        s, u = side.copy(), up.copy()
        if twist:
            q = Matrix.Rotation(twist * t, 3, d); s, u = q @ s, q @ u
        half = max(0.0015, shape(t) * width / 2)
        line = []
        for i in range(nu + 1):
            a = i / nu * 2 - 1
            line.append(bm.verts.new(p + s * (a * half) + u * (cup * half * abs(a) ** 1.5 + wave * math.sin(phase + t * 9 + a * 2) * abs(a))))
        rows.append(line)
        d = (d - Vector((0, 1, 0)) * droop / nv - up * 0.02).normalized()
        up = side.cross(d).normalized()
        p = p + d * step
    for j in range(nv):
        for i in range(nu):
            f = bm.faces.new([rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]])
            for loop, (a, b) in zip(f.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[layer].uv = tile(tile_name, a / nu, b / nv)


def leaves():
    bm = bmesh.new()
    return bm, bm.loops.layers.uv.new("UVMap")


def fig(x, z, height=1.75, seed=5, lean=(0.05, 0.1)):
    """A fiddle-leaf fig, as tall as a person."""
    rnd = random.Random(seed)
    pot(x, z, 0.17, 0.32, "#d8d0c2")
    top = Vector((lean[0], height, lean[1]))
    stems = [curve([(0, 0.26, 0), (0.03, height * 0.45, -0.02), tuple(top)], 14), curve([(0.02, height * 0.42, -0.01), (-0.09, height * 0.62, 0.06), (-0.13, height * 0.86, 0.1)], 8)]
    bark = bmesh.new()
    for s, r in zip(stems, (0.013, 0.009)):
        sweep(s, lambda t, r=r: r * (1 - 0.55 * t), 8, bark)
    add("fig stem", bark, where=at(x, 0, z), tint="#6b5238", rough=0.9)
    bm, layer = leaves()
    a = 0.4
    for s, n, lowest in ((stems[0], 23, 0.36), (stems[1], 9, 0.2)):
        for i in range(n):
            t = lowest + (1 - lowest) * i / (n - 1)
            k = min(int(t * (len(s) - 1)), len(s) - 2)
            p = s[k].lerp(s[k + 1], t * (len(s) - 1) - k)
            a += 2.4 + rnd.uniform(-0.3, 0.3)
            rise = 0.25 + 0.95 * t ** 2 + rnd.uniform(-0.15, 0.15)
            out = Vector((math.cos(a), rise, math.sin(a)))
            size = rnd.uniform(0.2, 0.29) * (1.05 - 0.35 * t ** 3)
            leaf(bm, layer, p + out.normalized() * 0.02, out, (0, 1, 0) if rise < 1.2 else (-math.cos(a), 0.3, -math.sin(a)), size, size * rnd.uniform(0.62, 0.72), "leaf", droop=rnd.uniform(0.5, 1.0), rnd=rnd)
    add("fig leaves", bm, "leaf", at(x, 0, z), lm=0.55, way="leaf", rough=0.45)


def swords(x, z, height=0.8, n=15, seed=2, r=0.13, h=0.26, y=0.0, tint="#26272a"):
    """A snake plant: straight, patterned blades."""
    rnd = random.Random(seed)
    pot(x, z, r, h, tint, y)
    bm, layer = leaves()
    for i in range(n):
        a, k = i * 2.4 + rnd.uniform(-0.2, 0.2), math.sqrt((i + 0.5) / n)
        base = Vector((math.cos(a) * r * 0.62 * k, h - 0.06, math.sin(a) * r * 0.62 * k))
        size = height * rnd.uniform(0.62, 1) * (1.05 - 0.35 * k)
        leaf(bm, layer, base, (math.cos(a) * 0.17 * k, 1, math.sin(a) * 0.17 * k), (math.cos(a), 0.0, math.sin(a)), size, rnd.uniform(0.045, 0.06), "blade", droop=0.02, cup=0.35, nu=2, nv=8, twist=rnd.uniform(-0.9, 0.9), rnd=rnd, shape=lambda t: (0.62 + 0.45 * math.sin(math.pi * min(1, t * 1.1) * 0.62)) * min(1, (1 - t) * 5) ** 0.7 + 0.01)
    add("blades", bm, "leaf", at(x, y, z), lm=0.6, way="leaf", rough=0.4)


def trailing(x, y, z, seed=8, vines=6, length=0.55, r=0.065, h=0.1):
    """A small plant whose stems hang over the edge."""
    rnd = random.Random(seed)
    pot(x, z, r, h, RUST, y)
    vine, (bm, layer) = bmesh.new(), leaves()
    heart = lambda t: (math.sin(math.pi * min(1, 0.1 + t * 0.9)) ** 0.62) * (1.12 - 0.62 * t)
    for i in range(vines):
        a = i / vines * 6.28 + rnd.uniform(-0.3, 0.3)
        fall = length * rnd.uniform(0.35, 1) if math.sin(a) > -0.35 else 0.03
        out = r + rnd.uniform(0.03, 0.06)
        line = curve([(math.cos(a) * r * 0.5, h - 0.03, math.sin(a) * r * 0.5), (math.cos(a) * out * 0.9, h + 0.05, math.sin(a) * out * 0.9), (math.cos(a) * out * 1.3, h - 0.03 - fall * 0.35, math.sin(a) * out * 1.15), (math.cos(a) * out * 1.35 + rnd.uniform(-0.04, 0.04), h - fall, math.sin(a) * out * 1.1)], 14)
        sweep(line, 0.0016, 4, vine, cap=False)
        for k in range(1, 15):
            if rnd.random() < 0.12:
                continue
            d = a + (1.1 if k % 2 else -1.1) + rnd.uniform(-0.4, 0.4)
            s = rnd.uniform(0.045, 0.072)
            leaf(bm, layer, line[k], (math.cos(d), 0.35, math.sin(d)), (0, 1, 0), s, s * 0.86, "leaf", droop=1.4, cup=0.12, nu=2, nv=4, rnd=rnd, shape=heart)
    add("vines", vine, where=at(x, y, z), tint="#6f8a3f", rough=0.7)
    add("trailing leaves", bm, "leaf", at(x, y, z), lm=0.7, way="leaf", rough=0.45)


def drape(x, z0, z1, folds, top=2.8, seed=3, depth=0.055):
    """A linen curtain, drawn to the side."""
    rnd = random.Random(seed)
    ph = [rnd.uniform(0, 6.28) for _ in range(3)]

    def f(u, v):
        s = u * folds * 2 * math.pi
        gather = 1 - 0.16 * math.sin(math.pi * v) ** 2
        c = (z0 + z1) / 2
        a = depth * (0.75 + 0.25 * math.sin(u * 5 + ph[0])) * (0.8 + 0.2 * (1 - v))
        return (x + a * math.sin(s + 0.35 * math.sin(v * 3 + ph[1])) + 0.01 * math.sin(v * 7 + u * 9 + ph[2]), 0.015 + v * (top - 0.015), c + (z0 + (z1 - z0) * u - c) * gather + 0.012 * math.sin(2 * s))
    add("drape", grid(f, folds * 10, 10), tint="#b9ab93", rough=0.95, lm=0.8, way="keep", sharp=180)


def rug(x, z, w, d):
    """Wool, with a quiet border. Thin enough to walk on without tripping."""
    bm = cube(w, 0.006, d, 0.003, 1)
    add("rug", bm, "rug", at(x, 0.003, z), uv=grain("x", 0.5), lm=1.0, rough=0.95)
    bm = bmesh.new()
    for inset in (0.1, 0.135):
        for s in (-1, 1):
            cube(w - 2 * inset, 0.001, 0.014, 0, 1, x, 0.0063, z + s * (d / 2 - inset), bm); cube(0.014, 0.001, d - 2 * inset, 0, 1, x + s * (w / 2 - inset), 0.0063, z, bm)
    # Fine lines across the middle, woven in the colours of the room.
    for k in range(-3, 4):
        for s in (-1, 1):
            q = Matrix.Rotation(s * math.radians(38), 4, "Y")
            cube(0.62, 0.001, 0.011, 0, 1, x + k * (w - 0.5) / 7 + s * 0.0, 0.0062, z + s * 0.19, bm, turn=q)
    add("rug border", bm, tint="#4d4238", rough=0.95, lm=0.5)


def table(x, z, r=0.23, h=0.46):
    add("side table top", lathe([(0, 0), (r - 0.004, 0), (r, 0.004), (r, 0.018), (r - 0.004, 0.022), (0, 0.022)], 40), "walnut", at(x, h, z), uv=grain("x", 1.0, 9), lm=1.2)
    add("side table leg", lathe([(0, 0), (0.15, 0), (0.15, 0.008), (0.016, 0.014), (0.013, h - 0.01), (0.05, h), (0, h)], 32), where=at(x, 0, z), tint=BLACK, rough=0.42)
    return h + 0.022


def track(x, z0, z1, y, heads):
    """Rail and spotlights. Each head is (place along the rail, place it looks at)."""
    box("rail", x, y - 0.012, (z0 + z1) / 2, 0.034, 0.024, z1 - z0, tint=BLACK, rough=0.45, r=0.002, seg=1)
    body, face = bmesh.new(), {1: bmesh.new(), 2: bmesh.new()}
    for z, aim, group in heads:
        p, a = Vector((x, y - 0.12, z)), Vector(aim)
        d = (a - p).normalized()
        sweep([(x, y - 0.024, z), (x, y - 0.1, z)], 0.006, 8, body)
        r = 0.031
        sweep([p - d * 0.07, p - d * 0.065, p + d * 0.06], lambda t, r=r: r * (0.86 if t == 0 else 1), 20, body)
        sweep([p + d * 0.06, p + d * 0.0605], r * 0.86, 20, face[group])
    add("spots", body, tint=BLACK, rough=0.45)
    for g, bm in face.items():
        o = add("spot faces", bm, "glow", tint="#ffe2b8"); o["glow"] = g


def cables(points, r=0.003, tint="#141518"):
    bm = bmesh.new()
    for p in points:
        sweep(curve(p, 18), r, 6, bm)
    add("cables", bm, tint=tint, rough=0.6)


# ------------------------------------------------------------------ his chair, which moves

def chair():
    """A desk chair with leather pads in a slim frame, looking along z. It turns, so it is lit live and not baked."""
    parts = []
    # The line of the seat and the back, from the front edge to the top, as (z, y).
    line = curve([(0, 0.405, 0.262), (0, 0.432, 0.225), (0, 0.424, 0.08), (0, 0.412, -0.1), (0, 0.43, -0.2), (0, 0.52, -0.262), (0, 0.7, -0.29), (0, 0.88, -0.325), (0, 1.01, -0.372), (0, 1.035, -0.39)], 60)
    far = [0.0]
    for p, q in zip(line, line[1:]):
        far.append(far[-1] + (q - p).length)

    def on(s):
        """The point `s` metres along that line, and which way is up from it."""
        s = min(max(s, 0), far[-1])
        k = min(next((i for i in range(1, len(far)) if far[i] >= s), len(far) - 1), len(far) - 1)
        t = (s - far[k - 1]) / max(1e-9, far[k] - far[k - 1])
        p, d = line[k - 1].lerp(line[k], t), (line[min(k + 1, len(line) - 1)] - line[max(k - 2, 0)]).normalized()
        return p, Vector((0, -d.z, d.y))

    def pad(s0, s1, half, thick):
        """A cushion between two places on the line, fullest in the middle and drawn in at its seams."""
        nu, nv = 16, 8
        bm = bmesh.new()
        for side in (1, -1):
            rows = []
            for j in range(nv + 1):
                v = j / nv * 2 - 1
                row_ = []
                for i in range(nu + 1):
                    u = i / nu * 2 - 1
                    p, n = on(s0 + (s1 - s0) * (0.5 + 0.5 * math.sin(v * math.pi / 2)))
                    full = (1 - abs(math.sin(u * math.pi / 2)) ** 5) ** 0.5 * (1 - abs(math.sin(v * math.pi / 2)) ** 3.2) ** 0.55
                    x = math.sin(u * math.pi / 2) * half * (1 - 0.035 * (1 - v * v))
                    row_.append(bm.verts.new(Vector((x, p.y, p.z)) + n * (0.003 + (thick if side == 1 else -0.004) * full)))
                rows.append(row_)
            for j in range(nv):
                for i in range(nu):
                    q = [rows[j][i], rows[j][i + 1], rows[j + 1][i + 1], rows[j + 1][i]]
                    bm.faces.new(q if side == -1 else q[::-1])
        bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=0.0004)
        bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
        return add("pad", bm, tint="#8a4b28", rough=0.44, sharp=180)

    seats, backs = [0.03, 0.155, 0.28, 0.405], [0.535, 0.665, 0.795, 0.925, 1.06]
    for a, b in list(zip(seats, seats[1:])) + list(zip(backs, backs[1:])):
        parts.append(pad(a + 0.003, b - 0.003, 0.214, 0.036))
    sling = grid(lambda u, v: tuple(Vector(((u - 0.5) * 0.45, 0, 0)) + on(v * far[-1])[0]), 4, 40)
    parts.append(add("sling", sling, tint="#4f2b18", rough=0.55, sharp=180))
    rails = bmesh.new()
    for s in (-1, 1):
        sweep([p + Vector((s * 0.232, 0, 0)) for p in line[::2]], 0.0115, 10, rails)
    for s in (0.0, 0.47, far[-1]):
        p = on(s)[0]
        sweep([p + Vector((-0.23, 0, 0)), p + Vector((0.23, 0, 0))], 0.0095, 10, rails)
    parts.append(add("rails", rails, tint="#a9acb1", rough=0.28, metal=1))
    under = sweep(curve([(-0.225, 0.415, 0.1), (-0.12, 0.372, 0.03), (0, 0.362, 0.0), (0.12, 0.372, 0.03), (0.225, 0.415, 0.1)], 16), 0, flat=(0.03, 0.016))
    sweep(curve([(-0.225, 0.418, -0.14), (-0.12, 0.374, -0.05), (0, 0.362, 0.0), (0.12, 0.374, -0.05), (0.225, 0.418, -0.14)], 16), 0, bm=under, flat=(0.03, 0.016))
    cube(0.13, 0.03, 0.15, 0.008, 2, 0, 0.352, 0, under)
    parts.append(add("under", under, tint="#17181b", rough=0.4))
    parts.append(add("column", lathe([(0, 0.075), (0.031, 0.075), (0.031, 0.2), (0.022, 0.204), (0.022, 0.345), (0, 0.345)], 24), tint="#2a2b2f", rough=0.3))
    star, wheels = bmesh.new(), bmesh.new()
    lathe([(0, 0.07), (0.04, 0.072), (0.045, 0.084), (0.041, 0.112), (0.03, 0.122), (0, 0.124)], 24, star)
    for i in range(5):
        a = i / 5 * 2 * math.pi + 0.3
        c, s = math.cos(a), math.sin(a)
        sweep([(c * t, 0.108 - 0.036 * ((t - 0.03) / 0.27) ** 1.4, s * t) for t in (0.03, 0.09, 0.15, 0.22, 0.3)], lambda t: 0.019 - 0.008 * t, 10, star)
        for k in (-1, 1):
            bmesh.ops.create_cone(wheels, cap_ends=True, segments=18, radius1=0.026, radius2=0.026, depth=0.016, matrix=Matrix.Translation((c * 0.305 - s * k * 0.013, 0.027, s * 0.305 + c * k * 0.013)) @ Matrix.Rotation(-a + math.pi / 2, 4, "Y"))
        sweep([(c * 0.302, 0.07, s * 0.302), (c * 0.305, 0.027, s * 0.305)], 0.007, 8, wheels)
    parts.append(add("star", star, tint="#a9acb1", rough=0.26, metal=1))
    parts.append(add("wheels", wheels, tint="#101114", rough=0.5))
    o = merge("chair", parts)
    o["live"] = "chair"
    return o


# ------------------------------------------------------------------ things from Poly Haven

def asset(folder, name, pick=None, ratio=1.0, prefix=None):
    """Brings in a downloaded model, as one object whose picture is its tile of the shared one."""
    before = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(next((folder / name).glob("*.gltf"))))
    new = [o for o in bpy.data.objects if o not in before]
    keep = [o for o in new if o.type == "MESH" and (pick is None or o.name.startswith(pick))]
    for o in new:
        if o not in keep:
            bpy.data.objects.remove(o)
    out = []
    for o in keep:
        me = o.data
        me.transform(TURN.inverted() @ o.matrix_world); o.matrix_world = Matrix(); o.parent = None
        layer = me.uv_layers[0]; layer.name = "UVMap"
        for extra in list(me.uv_layers)[1:]:
            me.uv_layers.remove(extra)
        uv = np.empty(len(me.loops) * 2, np.float32); layer.data.foreach_get("uv", uv)
        x, y, w, h = TILES[name]
        uv = np.clip(uv.reshape(-1, 2), 0.002, 0.998) * (w, h) + (x, y)
        layer.data.foreach_set("uv", uv.astype(np.float32).ravel())
        for a in [a.name for a in me.attributes if a.name in ("Col", "Color", "COLOR_0")]:
            me.attributes.remove(me.attributes[a])
        me.materials.clear(); me.materials.append(KINDS["asset"])
        me.polygons.foreach_set("material_index", np.zeros(len(me.polygons), np.int32))
        if ratio < 1:
            d = o.modifiers.new("d", "DECIMATE"); d.ratio = ratio
            bpy.context.view_layer.update()
            small = bpy.data.meshes.new_from_object(o.evaluated_get(bpy.context.evaluated_depsgraph_get()))
            o.modifiers.clear(); o.data = small; me = small
        o["kind"], o["lm"], o["way"] = "asset", 0.8, "smart"
        out.append(o)
    return out


def place(objects, x, y, z, ry=0.0, s=1.0, rx=0.0, rz=0.0, lm=None):
    o = merge(objects[0].name, objects) if len(objects) > 1 else objects[0]
    o.matrix_world = TURN @ at(x, y, z, ry, rx, rz, s)
    if lm:
        o["lm"] = lm
    return o
