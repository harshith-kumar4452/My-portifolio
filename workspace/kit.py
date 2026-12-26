"""Small parts every script here uses.

Everything is given in the website's own axes, in metres: x right, y up, z towards the visitor. Blender has z up, so each
thing is turned once, when it is put in its place.
"""
import math
import random

import bmesh
import bpy
import numpy as np
from mathutils import Euler, Matrix, Vector

TURN = Matrix.Rotation(math.pi / 2, 4, "X")
KINDS = {}


def lin(colour):
    """A colour as people write it, as the light it stands for."""
    if not isinstance(colour, str):
        return tuple(colour)
    v = [int(colour[i:i + 2], 16) / 255 for i in (1, 3, 5)]
    return tuple(c / 12.92 if c <= 0.04045 else ((c + 0.055) / 1.055) ** 2.4 for c in v)


def at(x=0, y=0, z=0, ry=0, rx=0, rz=0, s=1):
    size = Matrix.Diagonal((s, s, s, 1) if isinstance(s, (int, float)) else (*s, 1))
    return Matrix.Translation((x, y, z)) @ Euler((rx, ry, rz), "ZXY").to_matrix().to_4x4() @ size


# ------------------------------------------------------------------ materials

def material(kind, build):
    """Makes a material once. `build` gets the nodes, the links and the surface."""
    m = bpy.data.materials.new(kind)
    nodes, links = m.node_tree.nodes, m.node_tree.links
    build(nodes, links, next(n for n in nodes if n.bl_idname == "ShaderNodeBsdfPrincipled"))
    KINDS[kind] = m
    return m


def picture(nodes, path, colour=True, uv="UVMap"):
    n = nodes.new("ShaderNodeTexImage")
    n.image = bpy.data.images.load(str(path), check_existing=True)
    n.image.colorspace_settings.name = "sRGB" if colour else "Non-Color"
    where = nodes.new("ShaderNodeUVMap")
    where.uv_map = uv
    n.id_data.links.new(where.outputs[0], n.inputs[0])
    return n


def tiled(folder, tint=(1, 1, 1), bump=1.0, rough=(1.0, 0.0), dark=1.0):
    """A material made of a repeating picture. `rough` scales and shifts how rough the picture says it is."""
    def build(nodes, links, s):
        d = picture(nodes, folder / "Diffuse.jpg")
        mix = nodes.new("ShaderNodeMix"); mix.data_type = "RGBA"; mix.blend_type = "MULTIPLY"; mix.inputs[0].default_value = 1
        mix.inputs[7].default_value = (*[c * dark for c in tint], 1)
        links.new(d.outputs[0], mix.inputs[6]); links.new(mix.outputs[2], s.inputs["Base Color"])
        if (folder / "Rough.jpg").exists():
            r = picture(nodes, folder / "Rough.jpg", False)
            m = nodes.new("ShaderNodeMath"); m.operation = "MULTIPLY_ADD"; m.inputs[1].default_value, m.inputs[2].default_value = rough
            links.new(r.outputs[0], m.inputs[0]); links.new(m.outputs[0], s.inputs["Roughness"])
        if bump and (folder / "nor_gl.jpg").exists():
            n = picture(nodes, folder / "nor_gl.jpg", False)
            t = nodes.new("ShaderNodeNormalMap"); t.uv_map = "UVMap"; t.inputs[0].default_value = bump
            links.new(n.outputs[0], t.inputs[1]); links.new(t.outputs[0], s.inputs["Normal"])
    return build


def painted(nodes, links, s):
    """One material for everything in a single colour. The colour, the roughness and whether it is metal are in the mesh."""
    for name, to in (("tint", "Base Color"), ("rough", "Roughness"), ("metal", "Metallic")):
        a = nodes.new("ShaderNodeAttribute"); a.attribute_name = name
        links.new(a.outputs["Color" if name == "tint" else "Fac"], s.inputs[to])


def shining(nodes, links, s):
    a = nodes.new("ShaderNodeAttribute"); a.attribute_name = "tint"
    links.new(a.outputs["Color"], s.inputs["Emission Color"])
    s.inputs["Emission Strength"].default_value = 1; s.inputs["Base Color"].default_value = (0, 0, 0, 1)


# ------------------------------------------------------------------ shapes

def paint(me, tint, rough, metal):
    n = len(me.vertices)
    c = me.attributes.new("tint", "FLOAT_COLOR", "POINT")
    c.data.foreach_set("color", np.tile((*lin(tint), 1), n).astype(np.float32))
    for name, v in (("rough", rough), ("metal", metal)):
        me.attributes.new(name, "FLOAT", "POINT").data.foreach_set("value", np.full(n, v, np.float32))


def add(name, bm, kind="paint", where=None, tint="#ffffff", rough=0.6, metal=0.0, lm=1.0, sharp=52, uv=None, way="smart", flat=False):
    """Turns a drawn shape into a thing in the room. `lm` says how finely its light is stored."""
    layer = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    bm.normal_update()
    if uv:
        uv(bm, layer)
    for e in bm.edges:
        e.smooth = not flat and e.calc_face_angle(0) < math.radians(sharp)
    for f in bm.faces:
        f.smooth = True
    me = bpy.data.meshes.new(name)
    bm.to_mesh(me); bm.free()
    paint(me, tint, rough, metal)
    me.materials.append(KINDS[kind])
    o = bpy.data.objects.new(name, me)
    bpy.context.scene.collection.objects.link(o)
    o.matrix_world = TURN @ (where or Matrix())
    w = o.modifiers.new("w", "WEIGHTED_NORMAL"); w.keep_sharp = True; w.weight = 50
    o["kind"], o["lm"], o["way"] = kind, lm, way
    return o


def grain(along="x", size=1.0, seed=None):
    """Lays a repeating picture over a shape from its three sides, with the grain of the wood along one direction."""
    rnd = random.Random(seed)
    du, dv = rnd.random() if seed is not None else 0, rnd.random() if seed is not None else 0
    i = "xyz".index(along)

    def lay(bm, layer):
        for f in bm.faces:
            n = [abs(c) for c in f.normal]
            k = n.index(max(n))
            rest = [a for a in range(3) if a != k]
            v = i if i in rest else rest[-1]
            u = next(a for a in rest if a != v)
            for loop in f.loops:
                loop[layer].uv = (loop.vert.co[u] / size + du, loop.vert.co[v] / size + dv)
    return lay


def cube(w, h, d, r=0.004, seg=2, x=0, y=0, z=0, bm=None, turn=None):
    """A box with softened edges, which is what makes light catch on them."""
    bm = bm or bmesh.new()
    made = bmesh.ops.create_cube(bm, size=1, matrix=Matrix.Translation((x, y, z)) @ (turn or Matrix()) @ Matrix.Diagonal((w, h, d, 1)))
    if r:
        edges = list({e for v in made["verts"] for e in v.link_edges})
        bmesh.ops.bevel(bm, geom=edges, offset=min(r, 0.49 * min(w, h, d)), offset_type="OFFSET", segments=seg, profile=0.5, affect="EDGES", clamp_overlap=True)
    return bm


def box(name, x, y, z, w, h, d, kind="paint", r=0.004, seg=2, ry=0, rx=0, rz=0, **more):
    if kind in ("walnut", "plaster") and "uv" not in more:
        more["uv"] = grain("xyz"[[w, h, d].index(max(w, h, d))], {"walnut": 1.0, "plaster": 3.0}[kind], seed=name)
    return add(name, cube(w, h, d, r, seg), kind, at(x, y, z, ry, rx, rz), **more)


def lathe(profile, n=32, bm=None, x=0, y=0, z=0, closed=False):
    """Turns a line round an upright axis. The line is a list of (radius, height)."""
    bm = bm or bmesh.new()
    rings = []
    for r, h in profile:
        if r < 1e-6:
            rings.append([bm.verts.new((x, y + h, z))])
        else:
            rings.append([bm.verts.new((x + r * math.cos(2 * math.pi * i / n), y + h, z + r * math.sin(2 * math.pi * i / n))) for i in range(n)])
    pairs = list(zip(rings, rings[1:])) + ([(rings[-1], rings[0])] if closed else [])
    for a, b in pairs:
        for i in range(n):
            j = (i + 1) % n
            quad = [a[i % len(a)], b[i % len(b)], b[j % len(b)], a[j % len(a)]]
            quad = [v for k, v in enumerate(quad) if v not in quad[:k]]
            if len(quad) > 2:
                bm.faces.new(quad)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def sweep(points, radius, n=8, bm=None, cap=True, flat=None):
    """A tube along a line. `radius` may change along the way; `flat` gives (width, thickness) of a ribbon instead."""
    bm = bm or bmesh.new()
    p = [Vector(q) for q in points]
    side = None
    rings = []
    for i, q in enumerate(p):
        t = (p[min(i + 1, len(p) - 1)] - p[max(i - 1, 0)]).normalized()
        if side is None:
            side = t.cross(Vector((0, 1, 0)) if abs(t.y) < 0.9 else Vector((1, 0, 0))).normalized()
        side = (side - t * side.dot(t)).normalized()
        up = side.cross(t)
        r = radius(i / (len(p) - 1)) if callable(radius) else radius
        if flat:
            w, h = flat[0] / 2, flat[1] / 2
            ring = [side * w + up * h, -side * w + up * h, -side * w - up * h, side * w - up * h]
        else:
            ring = [side * (r * math.cos(2 * math.pi * k / n)) + up * (r * math.sin(2 * math.pi * k / n)) for k in range(n)]
        rings.append([bm.verts.new(q + c) for c in ring])
    m = len(rings[0])
    for a, b in zip(rings, rings[1:]):
        for k in range(m):
            bm.faces.new([a[k], a[(k + 1) % m], b[(k + 1) % m], b[k]])
    if cap:
        bm.faces.new(rings[0][::-1]); bm.faces.new(rings[-1])
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces)
    return bm


def curve(points, n=24):
    """A soft line through the given points."""
    p = [Vector(q) for q in points]
    p = [p[0] * 2 - p[1], *p, p[-1] * 2 - p[-2]]
    out, parts = [], len(p) - 3
    for i in range(n + 1):
        t = i / n * parts
        k = min(int(t), parts - 1); t -= k
        a, b, c, d = p[k:k + 4]
        out.append(0.5 * ((2 * b) + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t ** 3))
    return out


def grid(f, nu, nv, bm=None, two_sided=False):
    """A sheet: f(u, v) says where each point of it goes, with u and v from 0 to 1."""
    bm = bm or bmesh.new()
    layer = bm.loops.layers.uv.get("UVMap") or bm.loops.layers.uv.new("UVMap")
    v = [[bm.verts.new(f(i / nu, j / nv)) for i in range(nu + 1)] for j in range(nv + 1)]
    for j in range(nv):
        for i in range(nu):
            face = bm.faces.new([v[j][i], v[j][i + 1], v[j + 1][i + 1], v[j + 1][i]])
            for loop, (a, b) in zip(face.loops, ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1))):
                loop[layer].uv = (a / nu, b / nv)
    return bm


def merge(name, objects):
    """Puts several things together into one, with all their colours and materials."""
    objects = [o for o in objects if o]
    kept = {k: objects[0][k] for k in ("kind", "lm", "way")}
    bpy.ops.object.select_all(action="DESELECT")
    for o in objects:
        o.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    bpy.ops.object.join()
    o = bpy.context.view_layer.objects.active
    o.name = name
    for k, v in kept.items():
        o[k] = v
    return o


# ------------------------------------------------------------------ light and camera

def lamp(kind, name, place, energy, colour="#ffffff", aim=None, **more):
    l = bpy.data.lights.new(name, kind)
    l.color, l.energy = lin(colour), energy
    for k, v in more.items():
        setattr(l, k, v)
    o = bpy.data.objects.new(name, l)
    bpy.context.scene.collection.objects.link(o)
    p = TURN @ Vector(place)
    if aim is not None:
        o.rotation_euler = ((TURN @ Vector(aim)) - p).to_track_quat("-Z", "Y").to_euler()
    o.location = p
    return o


def camera(eye, to, fov, sx=0.0, sy=0.0, aspect=16 / 9):
    """The same framing the website makes from the same numbers."""
    c = bpy.data.objects.get("eye") or bpy.data.objects.new("eye", bpy.data.cameras.new("eye"))
    if c.name not in bpy.context.scene.collection.objects:
        bpy.context.scene.collection.objects.link(c)
    a, b = TURN @ Vector(eye), TURN @ Vector(to)
    c.location, c.rotation_euler = a, (b - a).to_track_quat("-Z", "Y").to_euler()
    cam = c.data
    cam.sensor_fit = "VERTICAL"; cam.angle = math.radians(fov); cam.clip_start = 0.02
    # With this fit Blender measures the shift in picture heights.
    cam.shift_x, cam.shift_y = -sx * aspect, -sy
    bpy.context.scene.camera = c
    return c


def ready(samples=64, width=960, height=540, bounces=6):
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    c = s.cycles
    c.device = "CPU"; c.samples = samples; c.use_adaptive_sampling = True; c.adaptive_threshold = 0.03
    c.use_denoising = True; c.denoiser = "OPENIMAGEDENOISE"
    c.max_bounces = bounces; c.diffuse_bounces = bounces; c.glossy_bounces = 3; c.transmission_bounces = 4
    c.caustics_reflective = c.caustics_refractive = False; c.sample_clamp_indirect = 6; c.use_light_tree = True
    s.render.resolution_x, s.render.resolution_y = width, height
    s.render.threads_mode = "FIXED"; s.render.threads = 10
    return s
