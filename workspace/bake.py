"""Stores the light of the room, so that the website only has to show it.

    blender -b --factory-startup -P bake.py -- prepare <assets> <out> [size]             gives every surface a place in the light picture
    blender -b --factory-startup -P bake.py -- light <out> <group> [samples]             the light of one group of lamps on all of them
    blender -b --factory-startup -P bake.py -- clean <out> <group>                       takes the grain out of it
    blender -b --factory-startup -P bake.py -- air <assets> <out> <group> [samples]      the light on somebody walking about in the room
    blender -b --factory-startup -P bake.py -- mirror <assets> <out> <group> [samples]   what shiny things reflect

The groups are sun, sky, desk, room and wash. `write.py` turns the results into the files of the website.
"""
import math
import pathlib
import sys
import time

import bpy
import numpy as np
from mathutils import Matrix, Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
import room  # noqa: E402
from kit import KINDS, TURN, ready  # noqa: E402

GROUPS = ("sun", "sky", "desk", "room", "wash")
BACK = np.array(TURN.inverted())


def numbers(collection, name, width, kind=np.float32):
    a = np.empty(len(collection) * width, kind); collection.foreach_get(name, a)
    return a.reshape(-1, width) if width > 1 else a


def shape(o, graph):
    """One thing as triangles, in the axes of the website."""
    e = o.evaluated_get(graph); me = e.to_mesh(); me.calc_loop_triangles()
    M = BACK @ np.array(o.matrix_world)
    if o.get("live"):  # it moves, so it keeps its own middle
        M = np.array(Matrix.Diagonal(o.matrix_world.to_scale().to_4d()))
    p = numbers(me.vertices, "co", 3) @ M[:3, :3].T + M[:3, 3]
    n = numbers(me.corner_normals, "vector", 3) @ np.linalg.inv(M[:3, :3]); n /= np.maximum(1e-9, np.linalg.norm(n, axis=1, keepdims=True))
    tri = numbers(me.loop_triangles, "loops", 3, np.int32); v = numbers(me.loops, "vertex_index", 1, np.int32)
    face = numbers(me.loop_triangles, "polygon_index", 1, np.int32)
    slot = numbers(me.polygons, "material_index", 1, np.int32)[face]
    uv = numbers(me.uv_layers["UVMap"].data, "uv", 2) if "UVMap" in me.uv_layers else np.zeros((len(v), 2), np.float32)
    out = dict(p=p.astype(np.float32), v=v[tri], n=n[tri].astype(np.float32), uv=uv[tri])
    for name, width, what in (("tint", 4, "color"), ("rough", 1, "value"), ("metal", 1, "value")):
        a = me.attributes.get(name)
        d = numbers(a.data, what, width) if a else np.ones((len(p), width) if width > 1 else len(p), np.float32) * (0 if name == "metal" else 0.6)
        out[name] = (d[:, :3] if width == 4 else d)[v][tri]
    names = [m.name for m in me.materials]
    out["kind"] = np.array([list(KINDS).index(names[k]) for k in range(len(names))])[slot]
    e.to_mesh_clear()
    return out


# ------------------------------------------------------------------ places in the light picture

def islands(v, uv):
    """Which triangles lie together in the unfolded picture."""
    n = len(v); q = np.round(uv * 20000).astype(np.int64)
    rows = []
    for a, b in ((0, 1), (1, 2), (2, 0)):
        swap = v[:, a] > v[:, b]
        i, j = np.where(swap, b, a), np.where(swap, a, b); r = np.arange(n)
        rows.append(np.column_stack([v[r, i], v[r, j], q[r, i], q[r, j]]))
    _, key = np.unique(np.concatenate(rows), axis=0, return_inverse=True); key = key.reshape(3, n)
    label = np.arange(n)
    for _ in range(4000):
        low = np.full(key.max() + 1, n)
        for k in key:
            np.minimum.at(low, k, label)
        new = np.minimum.reduce([low[k] for k in key])
        new = new[new]
        if (new == label).all():
            break
        label = new
    return np.unique(label, return_inverse=True)[1]


def pack(w, h, size):
    """Puts all the rectangles into the square, tall ones first. Gives back their corners, or nothing if they don't fit."""
    order = np.argsort(-h, kind="stable"); xy = np.zeros((len(w), 2), np.int32)
    line = [(0, 0, size)]  # the skyline: from, height, width
    for i in order:
        a, b = int(w[i]), int(h[i]); best = None
        for k in range(len(line)):
            x = line[k][0]
            if x + a > size:
                break
            top, j, left = 0, k, a
            while left > 0:
                top = max(top, line[j][1]); left -= line[j][2] if j != k else line[j][0] + line[j][2] - x; j += 1
            if top + b <= size and (best is None or top < best[0]):
                best = (top, x)
        if best is None:
            return None
        top, x = best; xy[i] = (x, top)
        new = []
        for s in line:
            if s[0] + s[2] <= x or s[0] >= x + a:
                new.append(s); continue
            if s[0] < x:
                new.append((s[0], s[1], x - s[0]))
            if s[0] + s[2] > x + a:
                new.append((x + a, s[1], s[0] + s[2] - x - a))
        new.append((x, top + b, a)); new.sort()
        line = [new[0]]
        for s in new[1:]:
            if s[1] == line[-1][1]:
                line[-1] = (line[-1][0], s[1], line[-1][2] + s[2])
            else:
                line.append(s)
    return xy


def places(p, v, uv, lm, size):
    """Unfolded shapes, each as large as it is in the room times how much its light matters, all in one picture."""
    isle = islands(v, uv); count = isle.max() + 1
    e1, e2 = p[v[:, 1]] - p[v[:, 0]], p[v[:, 2]] - p[v[:, 0]]
    d1, d2 = uv[:, 1] - uv[:, 0], uv[:, 2] - uv[:, 0]
    det = d1[:, 0] * d2[:, 1] - d1[:, 1] * d2[:, 0]; ok = np.abs(det) > 1e-14; safe = np.where(ok, det, 1)
    area = np.linalg.norm(np.cross(e1, e2), axis=1) / 2 * ok + 1e-12
    along = lambda a, b: np.linalg.norm((e1 * a[:, None] + e2 * b[:, None]) / safe[:, None], axis=1)
    total = np.bincount(isle, area, count)
    su = np.bincount(isle, along(d2[:, 1], -d1[:, 1]) * area, count) / total
    sv = np.bincount(isle, along(-d2[:, 0], d1[:, 0]) * area, count) / total
    # Real centimetres, turned so that each lies as flat as it can.
    q = np.stack([uv[..., 0] * su[isle, None], uv[..., 1] * sv[isle, None]], -1).astype(np.float64)
    big = total > 0.0004
    best, turn = np.full(count, 1e9), np.zeros(count)
    for a in np.radians(np.arange(0, 90, 5)):
        c, s = math.cos(a), math.sin(a)
        x, y = q[..., 0] * c - q[..., 1] * s, q[..., 0] * s + q[..., 1] * c
        lo = [np.full(count, 1e9), np.full(count, 1e9)]; hi = [np.full(count, -1e9), np.full(count, -1e9)]
        for k, t in enumerate((x, y)):
            np.minimum.at(lo[k], isle, t.min(1)); np.maximum.at(hi[k], isle, t.max(1))
        box = (hi[0] - lo[0]) * (hi[1] - lo[1])
        better = (box < best * 0.985) & (big | (a == 0))
        best[better], turn[better] = box[better], a
    c, s = np.cos(turn)[isle][:, None], np.sin(turn)[isle][:, None]
    x, y = q[..., 0] * c - q[..., 1] * s, q[..., 0] * s + q[..., 1] * c
    ends = []
    for t in (x, y):
        lo, hi = np.full(count, 1e9), np.full(count, -1e9); np.minimum.at(lo, isle, t.min(1)); np.maximum.at(hi, isle, t.max(1)); ends.append((lo, hi - lo))
    dense = np.bincount(isle, lm * area, count) / total
    pad = 2

    def rects(D):
        w, h = (np.maximum(ends[k][1] * dense * D, 2.0) for k in (0, 1))
        return w, h, np.ceil(w).astype(int) + 2 * pad, np.ceil(h).astype(int) + 2 * pad
    lo, hi, found = 10.0, 400.0, None
    for _ in range(9):
        D = math.sqrt(lo * hi); w, h, W, H = rects(D)
        lying = W >= H
        xy = pack(np.where(lying, W, H), np.where(lying, H, W), size) if (W * H).sum() < size * size and max(W.max(), H.max()) <= size else None
        if xy is None:
            hi = D
        else:
            lo, found = D, (D, w, h, W, H, lying, xy)
    D, w, h, W, H, lying, xy = found
    fx = (x - ends[0][0][isle, None]) / np.maximum(1e-9, ends[0][1])[isle, None] * w[isle, None] + ((W - w) / 2)[isle, None]
    fy = (y - ends[1][0][isle, None]) / np.maximum(1e-9, ends[1][1])[isle, None] * h[isle, None] + ((H - h) / 2)[isle, None]
    flip = ~lying[isle, None]
    out = np.stack([np.where(flip, fy, fx) + xy[isle, None, 0], np.where(flip, fx, fy) + xy[isle, None, 1]], -1) / size
    print(f"light picture: {count} pieces, {D:.0f} points a metre, {(W * H).sum() / size / size:.0%} used")
    return out.astype(np.float32)


def prepare(files, out, size):
    room.build(files)
    graph = bpy.context.evaluated_depsgraph_get()
    still = [o for o in bpy.data.objects if o.type == "MESH" and not o.get("live")]
    moving = [o for o in bpy.data.objects if o.type == "MESH" and o.get("live")]
    parts, first = [], 0
    kinds = list(KINDS)
    papers = []
    for o in still:
        s = shape(o, graph); s["v"] = s["v"] + first; first += len(s["p"])
        n = len(s["v"])
        s["lm"] = np.full(n, o["lm"], np.float32); s["keep"] = np.full(n, o["way"] in ("keep", "leaf"))
        s["glow"] = np.full(n, o.get("glow", 0), np.int32)
        s["paper"] = np.full(n, -1, np.int32)
        if o.get("paper"):
            papers.append(o["paper"]); s["paper"][:] = len(papers) - 1
        parts.append(s)
    a = {k: np.concatenate([s[k] for s in parts]) for k in parts[0]}
    n = len(a["v"]); print("triangles", n, "points", first)

    # One thing made of everything that keeps still, to unfold and to light.
    me = bpy.data.meshes.new("still")
    me.vertices.add(first); me.vertices.foreach_set("co", (a["p"] @ np.array(TURN)[:3, :3].T).astype(np.float32).ravel())
    me.loops.add(n * 3); me.loops.foreach_set("vertex_index", a["v"].ravel().astype(np.int32))
    me.polygons.add(n); me.polygons.foreach_set("loop_start", np.arange(0, n * 3, 3, dtype=np.int32))
    me.polygons.foreach_set("material_index", a["kind"].astype(np.int32))
    for k in kinds:
        me.materials.append(KINDS[k])
    me.update()
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", a["uv"].ravel())
    me.uv_layers.new(name="Light"); me.uv_layers.active = me.uv_layers["Light"]
    loop = me.attributes.new("tint", "FLOAT_COLOR", "CORNER"); loop.data.foreach_set("color", np.concatenate([a["tint"], np.ones((n, 3, 1), np.float32)], -1).ravel())
    for k in ("rough", "metal"):
        me.attributes.new(k, "FLOAT", "CORNER").data.foreach_set("value", a[k].ravel())
    assert not me.validate(verbose=True), "the joined shape was not clean"
    one = bpy.data.objects.new("still", me); bpy.context.scene.collection.objects.link(one)
    bpy.ops.object.select_all(action="DESELECT"); one.select_set(True); bpy.context.view_layer.objects.active = one
    t = time.time()
    me.polygons.foreach_set("select", ~a["keep"]); me.update()
    bpy.ops.object.mode_set(mode="EDIT"); bpy.ops.mesh.select_mode(type="FACE")
    bpy.ops.uv.smart_project(angle_limit=math.radians(58), island_margin=0, area_weight=0, correct_aspect=False, scale_to_bounds=False)
    bpy.ops.object.mode_set(mode="OBJECT")
    lay = numbers(me.uv_layers["Light"].data, "uv", 2).reshape(n, 3, 2)
    lay = np.where(a["keep"][:, None, None], a["uv"], lay)
    print(f"unfolded in {time.time() - t:.0f} s"); t = time.time()
    lay = places(a["p"], a["v"], lay, a["lm"], size); print(f"placed in {time.time() - t:.0f} s")
    me.uv_layers["Light"].data.foreach_set("uv", lay.ravel())
    turned = (a["n"].reshape(-1, 3) @ np.array(TURN)[:3, :3].T).astype(np.float32)
    me.attributes.new("custom_normal", "FLOAT_VECTOR", "CORNER").data.foreach_set("vector", turned.ravel()); me.update()
    assert np.abs(numbers(me.corner_normals, "vector", 3) - turned).max() < 0.02, "the directions were not kept"
    a["light"] = lay
    live = {}
    for o in moving:
        s = shape(o, graph)
        for k, d in s.items():
            live[f"{o['live']}/{k}"] = d
        live[f"{o['live']}/place"] = BACK @ np.array(o.matrix_world.normalized())
    np.savez_compressed(out / "shapes.npz", kinds=np.array(kinds), papers=np.array(papers), size=size, **a, **live)

    # For the light every surface is dull, and nothing shines but the lamps.
    for m in KINDS.values():
        s = next(k for k in m.node_tree.nodes if k.bl_idname == "ShaderNodeBsdfPrincipled")
        for name, value in (("Metallic", 0), ("Roughness", 1), ("Specular IOR Level", 0), ("Emission Strength", 0)):
            for l in list(s.inputs[name].links):
                m.node_tree.links.remove(l)
            s.inputs[name].default_value = value
        # The grain of a surface is finer than the light picture. The website adds it.
        for l in list(s.inputs["Normal"].links):
            m.node_tree.links.remove(l)
        if m.name == "glow":
            s.inputs["Base Color"].default_value = (0.8, 0.8, 0.8, 1)
    for o in still:
        bpy.data.objects.remove(o)
    for name, g in room.lights().items():
        for o in g:
            o["group"] = name
    bpy.ops.wm.save_as_mainfile(filepath=str(out / "light.blend"), compress=True)


def only(group):
    for o in bpy.data.objects:
        if o.type == "LIGHT":
            o.hide_render = o["group"] != group


def light(out, group, samples):
    bpy.ops.wm.open_mainfile(filepath=str(out / "light.blend"))
    size = int(np.load(out / "shapes.npz")["size"])
    only(group)
    s = ready(samples, bounces=5); s.cycles.use_adaptive_sampling = False; s.cycles.sample_clamp_indirect = 0
    one = bpy.data.objects["still"]
    img = bpy.data.images.new("light", size, size, alpha=True, float_buffer=True); img.colorspace_settings.name = "Non-Color"
    for m in one.data.materials:
        n = m.node_tree.nodes.new("ShaderNodeTexImage"); n.image = img
        for k in m.node_tree.nodes:
            k.select = False
        n.select = True; m.node_tree.nodes.active = n
    bpy.ops.object.select_all(action="DESELECT"); one.select_set(True); bpy.context.view_layer.objects.active = one
    t = time.time()
    bpy.ops.object.bake(type="DIFFUSE", pass_filter={"DIRECT", "INDIRECT"}, margin=3, margin_type="EXTEND", use_clear=True, uv_layer="Light", target="IMAGE_TEXTURES")
    a = np.empty(size * size * 4, np.float32); img.pixels.foreach_get(a)
    np.save(out / f"light-{group}.npy", a.reshape(size, size, 4).astype(np.float16))
    print(f"{group}: {time.time() - t:.0f} s, middle {np.median(a.reshape(-1, 4)[:, :3].max(1)):.3f}, bright {np.percentile(a.reshape(-1, 4)[:, :3].max(1), 99.5):.2f}")


def plane(pixels):
    """Looks straight at a picture, which lets the renderer's own filter take the grain out."""
    bpy.ops.wm.read_factory_settings(use_empty=True)
    h, w = pixels.shape[:2]
    img = bpy.data.images.new("in", w, h, alpha=False, float_buffer=True); img.colorspace_settings.name = "Non-Color"
    img.pixels.foreach_set(np.concatenate([pixels[..., :3], np.ones((h, w, 1))], -1).astype(np.float32).ravel()); img.pack()
    m = bpy.data.materials.new("m"); t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    tex, em, end = t.nodes.new("ShaderNodeTexImage"), t.nodes.new("ShaderNodeEmission"), t.nodes.new("ShaderNodeOutputMaterial")
    tex.image = img; tex.interpolation = "Closest"; t.links.new(tex.outputs[0], em.inputs[0]); t.links.new(em.outputs[0], end.inputs[0])
    me = bpy.data.meshes.new("p"); me.from_pydata([(0, 0, 0), (w / h, 0, 0), (w / h, 1, 0), (0, 1, 0)], [], [(0, 1, 2, 3)])
    me.uv_layers.new(name="UVMap").data.foreach_set("uv", np.array([0, 0, 1, 0, 1, 1, 0, 1], np.float32)); me.materials.append(m)
    o = bpy.data.objects.new("p", me); bpy.context.scene.collection.objects.link(o)
    c = bpy.data.cameras.new("c"); c.type = "ORTHO"; c.ortho_scale = max(1, w / h); eye = bpy.data.objects.new("c", c); eye.location = (w / h / 2, 0.5, 1)
    bpy.context.scene.collection.objects.link(eye); bpy.context.scene.camera = eye
    s = ready(1, w, h); s.cycles.use_adaptive_sampling = False; s.cycles.denoising_input_passes = "RGB"; s.cycles.pixel_filter_type = "BOX"; s.cycles.filter_width = 0.01
    s.view_settings.view_transform = "Raw"
    s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"
    return s


def through(s, path):
    s.render.filepath = str(path); bpy.ops.render.render(write_still=True)
    img = bpy.data.images.load(str(path)); img.colorspace_settings.name = "Non-Color"
    w, h = img.size; a = np.empty(w * h * img.channels, np.float32); img.pixels.foreach_get(a); path.unlink()
    return a.reshape(h, w, img.channels)[..., :3]


def clean(out, group):
    a = np.load(out / f"light-{group}.npy").astype(np.float32)
    a = np.minimum(a, 14)  # right next to a lamp
    # The filter works best on numbers that are neither tiny nor huge.
    t = time.time(); b = through(plane(np.log2(1 + 32 * np.maximum(0, a[..., :3])) / 6), out / f"clean-{group}.exr")
    b = (2 ** (np.maximum(0, b) * 6) - 1) / 32
    # It must not make anything brighter than its surroundings were.
    roof = a[..., :3]
    for axis in (0, 1):
        roof = np.maximum.reduce([roof, np.roll(roof, 1, axis), np.roll(roof, -1, axis), np.roll(roof, 2, axis), np.roll(roof, -2, axis)])
    b = np.minimum(b, roof)
    np.save(out / f"clean-{group}.npy", b.astype(np.float16))
    print(f"{group}: cleaned in {time.time() - t:.0f} s, changed by {np.abs(b - a[..., :3]).mean() / max(1e-6, a[..., :3].mean()):.1%} on average")


# ------------------------------------------------------------------ light for somebody who moves

XS, YS, ZS = np.linspace(-3.0, 3.6, 12), np.array([0.25, 0.95, 1.6]), np.linspace(-2.6, 3.1, 11)


def air(files, out, group, samples):
    """Small white balls all over the room. How they are lit says how a person there is lit."""
    import bmesh
    room.build(files); groups = room.lights()
    for name, g in groups.items():
        for o in g:
            o.hide_render = name != group
    for o in list(bpy.data.objects):
        if o.get("live") == "chair":
            bpy.data.objects.remove(o)
    ball = bmesh.new(); bmesh.ops.create_icosphere(ball, subdivisions=2, radius=0.02)
    unit = np.array([v.co for v in ball.verts], np.float32); faces = np.array([[v.index for v in f.verts] for f in ball.faces], np.int32); ball.free()
    where = np.array([(x, y, z) for z in ZS for y in YS for x in XS], np.float32)
    p = (where[:, None] + unit[None]).reshape(-1, 3); f = (faces[None] + np.arange(len(where))[:, None, None] * len(unit)).reshape(-1, 3)
    me = bpy.data.meshes.new("balls"); me.from_pydata((p @ np.array(TURN)[:3, :3].T).tolist(), [], f.tolist())
    for q in me.polygons:
        q.use_smooth = True
    m = bpy.data.materials.new("white"); s = next(k for k in m.node_tree.nodes if k.bl_idname == "ShaderNodeBsdfPrincipled")
    s.inputs["Base Color"].default_value = (0.5, 0.5, 0.5, 1); s.inputs["Roughness"].default_value = 1; s.inputs["Specular IOR Level"].default_value = 0
    me.materials.append(m); c = me.color_attributes.new("light", "FLOAT_COLOR", "POINT"); me.color_attributes.active_color = c
    o = bpy.data.objects.new("balls", me); bpy.context.scene.collection.objects.link(o)
    bpy.ops.object.select_all(action="DESELECT"); o.select_set(True); bpy.context.view_layer.objects.active = o
    s = ready(samples, bounces=5); s.cycles.use_adaptive_sampling = False; s.cycles.sample_clamp_indirect = 0
    # The sun and the lamps on the desk are near or sharp: the website works those out itself, so only what they send on is kept.
    parts = {"INDIRECT"} if group in ("sun", "desk") else {"DIRECT", "INDIRECT"}
    t = time.time(); bpy.ops.object.bake(type="DIFFUSE", pass_filter=parts, target="VERTEX_COLORS")
    a = numbers(me.color_attributes["light"].data, "color", 4)[:, :3].reshape(len(where), len(unit), 3)
    x, y, z = (unit / np.linalg.norm(unit, axis=1, keepdims=True)).T
    B = np.stack([np.full_like(x, 0.282095), 0.488603 * y, 0.488603 * z, 0.488603 * x, 1.092548 * x * y, 1.092548 * y * z, 0.315392 * (3 * z * z - 1), 1.092548 * x * z, 0.546274 * (x * x - y * y)], 1)
    k = np.einsum("ij,pjc->pic", np.linalg.pinv(B), a)
    # A ball inside a piece of furniture is dark. It takes the light of its nearest free neighbours.
    np.savez(out / f"air-{group}.npz", k=k.astype(np.float32), xs=XS, ys=YS, zs=ZS)
    print(f"{group}: {time.time() - t:.0f} s, {len(where)} places, middle {np.median(k[:, 0]) * 0.282:.3f}")


def mirror(files, out, group, samples):
    """The whole room as seen from its middle, for reflections."""
    room.build(files); groups = room.lights()
    for name, g in groups.items():
        for o in g:
            o.hide_render = name != group
            o.visible_camera = False
    for o in list(bpy.data.objects):
        if o.get("live") == "chair":
            bpy.data.objects.remove(o)
    # Lamps that can be seen glow with the group they belong to.
    for o in bpy.data.objects:
        if o.type == "MESH" and o["kind"] == "glow":
            o.hide_render = {1: "room", 2: "wash", 0: "desk"}[o.get("glow", 0)] != group
    KINDS["glow"].node_tree.nodes["Principled BSDF"].inputs["Emission Strength"].default_value = 6
    w = bpy.data.worlds.new("w"); bpy.context.scene.world = w
    b = w.node_tree.nodes["Background"]; b.inputs[0].default_value = (1, 1, 1, 1); b.inputs[1].default_value = 2.2 if group == "sky" else 0
    w.cycles_visibility.diffuse = False
    s = ready(samples, 1024, 512, bounces=4)
    c = bpy.data.cameras.new("c"); c.type = "PANO"; c.panorama_type = "EQUIRECTANGULAR"
    e = bpy.data.objects.new("c", c); bpy.context.scene.collection.objects.link(e); s.camera = e
    e.location = TURN @ Vector((-0.3, 1.25, 0.1)); e.rotation_euler = (TURN.to_3x3() @ Vector((1, 0, 0))).to_track_quat("-Z", "Y").to_euler()
    s.view_settings.view_transform = "Raw"; s.render.image_settings.file_format = "OPEN_EXR"; s.render.image_settings.color_depth = "32"
    t = time.time(); a = through(s, out / f"mirror-{group}.exr")
    np.save(out / f"mirror-{group}.npy", a.astype(np.float16)); print(f"{group}: {time.time() - t:.0f} s, middle {np.median(a.max(-1)):.3f}, bright {np.percentile(a.max(-1), 99.5):.2f}")


if __name__ == "__main__":
    job, *args = sys.argv[sys.argv.index("--") + 1:]
    path = lambda i: pathlib.Path(args[i]).resolve()
    if job == "prepare":
        path(1).mkdir(parents=True, exist_ok=True); prepare(path(0), path(1), int(args[2]) if len(args) > 2 else 2048)
    elif job == "light":
        light(path(0), args[1], int(args[2]) if len(args) > 2 else 256)
    elif job == "clean":
        clean(path(0), args[1])
    elif job == "air":
        air(path(0), path(1), args[2], int(args[3]) if len(args) > 3 else 512)
    elif job == "mirror":
        mirror(path(0), path(1), args[2], int(args[3]) if len(args) > 3 else 96)
