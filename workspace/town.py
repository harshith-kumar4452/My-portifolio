"""The view from the window: a city across a lake, with a cable bridge, at the last sun and at night.

    blender -b --factory-startup -P town.py -- <out> <evening|night> [samples] [width]

Drawn as a strip that goes round the window, 120 degrees wide. No real building is copied.
"""
import math
import pathlib
import random
import sys

import bmesh
import bpy
from mathutils import Matrix, Vector

sys.path.insert(0, str(pathlib.Path(__file__).parent))
from kit import TURN, curve, lin, ready, sweep  # noqa: E402

out, when = pathlib.Path(sys.argv[sys.argv.index("--") + 1]), sys.argv[sys.argv.index("--") + 2]
more = sys.argv[sys.argv.index("--") + 3:]
NIGHT = when == "night"
EYE, SHORE = 34.0, 380.0          # how high the room is over the water, and how far the other side is
WEST, SPAN, LOW, HIGH = -10.0, 120.0, -19.0, 23.0   # degrees: middle and width of the strip, lowest and highest line of sight
rnd = random.Random(12)

bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene


def way(azimuth, far, up=0.0):
    """A place seen from the window: degrees towards +z from straight out, metres away, metres over the water."""
    a = math.radians(azimuth)
    return Vector((-math.cos(a) * far, up - EYE, math.sin(a) * far))


def nodes_of(name):
    m = bpy.data.materials.new(name); t = m.node_tree
    for n in list(t.nodes):
        t.nodes.remove(n)
    return m, t


def new(t, kind, **values):
    n = t.nodes.new(kind)
    for k, v in values.items():
        if k.startswith("i"):
            n.inputs[int(k[1:])].default_value = v
        else:
            setattr(n, k, v)
    return n


def math_(t, op, a, b=None, c=None):
    n = new(t, "ShaderNodeMath", operation=op)
    for i, v in enumerate((a, b, c)):
        if v is None:
            continue
        if isinstance(v, (int, float)):
            n.inputs[i].default_value = v
        else:
            t.links.new(v, n.inputs[i])
    return n.outputs[0]


# ------------------------------------------------------------------ air: things far away take on the colour of the sky

HAZE = "#1d2740" if NIGHT else "#eaa579"
THICK = 2600.0 if NIGHT else 1150.0


def finish(t, surface, glow=None):
    """Mixes a surface with the air in front of it."""
    cam = new(t, "ShaderNodeCameraData")
    f = math_(t, "SUBTRACT", 1.0, math_(t, "EXPONENT", math_(t, "DIVIDE", cam.outputs["View Distance"], -THICK)))
    air = new(t, "ShaderNodeEmission", i0=(*lin(HAZE), 1), i1=0.16 if NIGHT else 0.72)
    mix = new(t, "ShaderNodeMixShader")
    t.links.new(f, mix.inputs[0]); t.links.new(surface, mix.inputs[1]); t.links.new(air.outputs[0], mix.inputs[2])
    end = mix.outputs[0]
    if glow:
        a = new(t, "ShaderNodeAddShader"); t.links.new(end, a.inputs[0]); t.links.new(glow, a.inputs[1]); end = a.outputs[0]
    t.links.new(end, new(t, "ShaderNodeOutputMaterial").inputs[0])


def plain(name, colour, rough=0.8, light=None, power=0.0):
    m, t = nodes_of(name)
    if light:
        e = new(t, "ShaderNodeEmission", i0=(*lin(light), 1), i1=power)
        t.links.new(e.outputs[0], new(t, "ShaderNodeOutputMaterial").inputs[0])
        return m
    s = new(t, "ShaderNodeBsdfPrincipled"); s.inputs["Base Color"].default_value = (*lin(colour), 1); s.inputs["Roughness"].default_value = rough
    finish(t, s.outputs[0])
    return m


def facade(name, wall, glass, bay, floor, lit, seed):
    """Rows of windows. At night some of them are on: many in one building, hardly any in the next."""
    m, t = nodes_of(name)
    uv = new(t, "ShaderNodeUVMap", uv_map="UVMap")
    xy = new(t, "ShaderNodeSeparateXYZ"); t.links.new(uv.outputs[0], xy.inputs[0])
    cx, cy = math_(t, "DIVIDE", xy.outputs[0], bay), math_(t, "DIVIDE", xy.outputs[1], floor)
    fx, fy = math_(t, "FRACT", cx), math_(t, "FRACT", cy)
    inside = math_(t, "MULTIPLY", math_(t, "MULTIPLY", math_(t, "GREATER_THAN", fx, 0.12), math_(t, "LESS_THAN", fx, 0.9)), math_(t, "MULTIPLY", math_(t, "GREATER_THAN", fy, 0.26), math_(t, "LESS_THAN", fy, 0.9)))
    cell = new(t, "ShaderNodeCombineXYZ"); t.links.new(math_(t, "FLOOR", cx), cell.inputs[0]); t.links.new(math_(t, "FLOOR", cy), cell.inputs[1]); cell.inputs[2].default_value = seed
    noise = new(t, "ShaderNodeTexWhiteNoise"); t.links.new(cell.outputs[0], noise.inputs[0])
    colour = new(t, "ShaderNodeMix", data_type="RGBA"); colour.inputs[6].default_value = (*lin(wall), 1); colour.inputs[7].default_value = (*lin(glass), 1); t.links.new(inside, colour.inputs[0])
    s = new(t, "ShaderNodeBsdfPrincipled"); t.links.new(colour.outputs[2], s.inputs["Base Color"])
    t.links.new(math_(t, "SUBTRACT", 0.75, math_(t, "MULTIPLY", inside, 0.6)), s.inputs["Roughness"])
    own = new(t, "ShaderNodeSeparateXYZ"); t.links.new(new(t, "ShaderNodeUVMap", uv_map="Own").outputs[0], own.inputs[0])
    busy = math_(t, "MULTIPLY", lit, math_(t, "ADD", 0.12, math_(t, "MULTIPLY", 2.4, math_(t, "POWER", own.outputs[0], 2.2))))
    on = math_(t, "MULTIPLY", inside, math_(t, "LESS_THAN", noise.outputs[0], busy))
    warm = new(t, "ShaderNodeMix", data_type="RGBA"); warm.inputs[6].default_value = (*lin("#ffbe74"), 1); warm.inputs[7].default_value = (*lin("#dfe6ee"), 1)
    parts = new(t, "ShaderNodeSeparateColor"); t.links.new(noise.outputs[1], parts.inputs[0])
    t.links.new(math_(t, "GREATER_THAN", math_(t, "ADD", math_(t, "MULTIPLY", parts.outputs[1], 0.5), own.outputs[1]), 0.95), warm.inputs[0])
    e = new(t, "ShaderNodeEmission"); t.links.new(warm.outputs[2], e.inputs[0])
    cam = new(t, "ShaderNodeCameraData")
    near = math_(t, "EXPONENT", math_(t, "DIVIDE", cam.outputs["View Distance"], -1500.0))
    each = math_(t, "ADD", 0.06, math_(t, "POWER", parts.outputs[2], 2.4))   # most are dim, a few are bright
    t.links.new(math_(t, "MULTIPLY", math_(t, "MULTIPLY", on, each), math_(t, "MULTIPLY", near, 3.0 if NIGHT else 1.3)), e.inputs[1])
    finish(t, s.outputs[0], e.outputs[0])
    return m


def put(name, bm, m):
    me = bpy.data.meshes.new(name); bm.to_mesh(me); bm.free(); me.materials.append(m)
    o = bpy.data.objects.new(name, me); scene.collection.objects.link(o); o.matrix_world = TURN
    return o


# ------------------------------------------------------------------ what there is to see

lit = 0.3 if NIGHT else 0.1
LOOKS = [facade(f"facade {i}", *f, lit * k, i * 7.3) for i, (f, k) in enumerate((
    (("#b9a590", "#2d3a44", 3.4, 3.4), 0.9), (("#8b8f96", "#26343f", 1.9, 3.9), 1.15), (("#cbbba4", "#3a3f45", 4.2, 3.2), 0.8), (("#5d6a74", "#1f2d38", 1.6, 3.9), 1.3), (("#a8755a", "#2b3036", 3.0, 3.2), 0.85)))]
towers = [bmesh.new() for _ in LOOKS]
layers, owns = [b.loops.layers.uv.new("UVMap") for b in towers], [b.loops.layers.uv.new("Own") for b in towers]
beacons = bmesh.new()


def tower(place, w, d, h, turn, look):
    """A block on the far shore, sometimes with a smaller one on top."""
    bm, layer, own = towers[look], layers[look], owns[look]
    base, start, mine = 0.0, rnd.uniform(0, 50), (rnd.random(), rnd.random())
    for part in range(rnd.choice((1, 1, 2, 3))):
        hh = h if part == 0 else h * rnd.uniform(0.08, 0.22)
        q = [Matrix.Rotation(turn, 3, "Y") @ Vector((sx * w / 2, 0, sz * d / 2)) + place for sx, sz in ((-1, -1), (1, -1), (1, 1), (-1, 1))]
        lo = [bm.verts.new(p + Vector((0, base, 0))) for p in q]; hi = [bm.verts.new(p + Vector((0, base + hh, 0))) for p in q]
        u = start
        for i in range(4):
            j = (i + 1) % 4; wide = (q[j] - q[i]).length
            f = bm.faces.new([lo[i], lo[j], hi[j], hi[i]])
            for loop, c in zip(f.loops, ((u, base), (u + wide, base), (u + wide, base + hh), (u, base + hh))):
                loop[layer].uv, loop[own].uv = c, mine
            u += wide
        f = bm.faces.new(hi)
        for loop in f.loops:
            loop[layer].uv = (0.05, 0.05)
        base += hh; w *= rnd.uniform(0.45, 0.8); d *= rnd.uniform(0.45, 0.8)
    if h > 95:
        bmesh.ops.create_icosphere(beacons, subdivisions=1, radius=1.1, matrix=Matrix.Translation(place + Vector((0, base + 3, 0))))


# Three rows, each further and taller, with gaps to let the sky through.
for far, step, low, high, chance in ((470, 2.7, 16, 46, 0.8), (720, 2.4, 40, 120, 0.72), (1150, 1.7, 60, 190, 0.7), (1900, 1.1, 60, 230, 0.75)):
    a = -76.0
    while a < 56:
        if rnd.random() < chance:
            crowd = 0.62 + 0.55 * math.exp(-((a + 24) / 13) ** 2) + 0.35 * math.exp(-((a - 12) / 9) ** 2)   # two centres, not an even wall
            h = rnd.uniform(low, high) * crowd
            r = far * rnd.uniform(0.92, 1.12)
            tower(way(a, r, 4), rnd.uniform(18, 40) * (1 + far / 3000), rnd.uniform(16, 32), h, rnd.uniform(0, 3), rnd.randrange(len(LOOKS)))
        a += step * rnd.uniform(0.7, 1.4)
# Two nearer ones close the picture on both sides.
tower(way(-64, 250, 3), 34, 30, 118, 0.5, 1); tower(way(-71, 235, 3), 30, 30, 86, 1.4, 0); tower(way(43, 300, 3), 36, 28, 92, 2.0, 0); tower(way(50, 230, 3), 30, 30, 70, 1.0, 2)
for i, b in enumerate(towers):
    put(f"towers {i}", b, LOOKS[i])
put("beacons", beacons, plain("beacon", None, light="#ff3b2a", power=14 if NIGHT else 1.0))

# The far shore: trees in front of the houses, and a road with lamps.
trees, lamps = bmesh.new(), bmesh.new()
for i in range(1100):
    a = rnd.uniform(-76, 58); r = SHORE + rnd.uniform(4, 90) ** 1.02
    s = rnd.uniform(4, 9)
    bmesh.ops.create_icosphere(trees, subdivisions=1, radius=1, matrix=Matrix.Translation(way(a, r, 3 + s * 0.6)) @ Matrix.Diagonal((s * rnd.uniform(0.9, 1.5), s * rnd.uniform(0.8, 1.15), s * rnd.uniform(0.9, 1.5), 1)))
for v in trees.verts:
    v.co += Vector((rnd.uniform(-1, 1), rnd.uniform(-1, 1), rnd.uniform(-1, 1)))
put("trees", trees, plain("tree", "#2c3a22", 1.0))
for i in range(142):
    bmesh.ops.create_icosphere(lamps, subdivisions=1, radius=0.75, matrix=Matrix.Translation(way(-75 + i * 0.93, SHORE + 3, 7.5)))
put("street lamps", lamps, plain("street lamp", None, light="#ffb765", power=26 if NIGHT else 2.0))
land = bmesh.new()
for far, up in ((SHORE, 0.0),):
    ring = [land.verts.new(way(a, far + 6 * math.sin(a * 0.9), up)) for a in range(-80, 65, 2)]
    ring2 = [land.verts.new(way(a, 4200, up + 3)) for a in range(-80, 65, 2)]
    edge = [land.verts.new(v.co - Vector((0, 3, 0))) for v in ring]
    for i in range(len(ring) - 1):
        land.faces.new([ring[i], ring[i + 1], ring2[i + 1], ring2[i]]); land.faces.new([edge[i], edge[i + 1], ring[i + 1], ring[i]])
put("land", land, plain("land", "#4c4030", 1.0))
# Low hills behind everything.
hills = bmesh.new()
line = [(a, 90 + 55 * math.sin(a * 0.11 + 1) + 28 * math.sin(a * 0.31) + 10 * math.sin(a * 0.9)) for a in range(-82, 66, 1)]
up, dn = [hills.verts.new(way(a, 5200, h)) for a, h in line], [hills.verts.new(way(a, 5200, -30)) for a, h in line]
for i in range(len(line) - 1):
    hills.faces.new([dn[i], dn[i + 1], up[i + 1], up[i]])
put("hills", hills, plain("hill", "#4a4a48", 1.0))

# The bridge: two masts, a slender deck and a fan of cables.
A, B = way(-46, 372, 13), way(8, 372, 13)
along = (B - A).normalized(); length = (B - A).length
side = along.cross(Vector((0, 1, 0)))
deck, cables, glow = bmesh.new(), bmesh.new(), bmesh.new()
sweep([A - along * 40, B + along * 40], 0, bm=deck, flat=(17, 2.4))
for t in (0.32, 0.68):
    foot = A + along * length * t
    top = foot + Vector((0, 62, 0))
    for s in (-1, 1):
        sweep([foot + side * s * 11 - Vector((0, 14, 0)), foot + side * s * 9 + Vector((0, 14, 0)), top + side * s * 1.2], lambda k: 2.0 - 0.7 * k, 8, deck)
    for k in range(1, 13):
        for d in (-1, 1):
            for s in (-1, 1):
                a = top - Vector((0, 1.2 + k * 1.15 if k < 13 else 0, 0)); b = foot + along * d * k * 7.6 + side * s * 7.5 + Vector((0, 1, 0))
                sweep([a, b], 0.22, 4, cables, cap=False)
for i in range(46):
    for s in (-1, 1):
        bmesh.ops.create_icosphere(glow, subdivisions=1, radius=0.55, matrix=Matrix.Translation(A + along * (length * i / 45) + side * s * 8 + Vector((0, 5.5, 0))))
put("bridge", deck, plain("bridge", "#cfc4b2", 0.7))
put("cables", cables, plain("cable", "#e8dfd0", 0.6) if not NIGHT else plain("cable", None, light="#f2c27c", power=0.05))
put("bridge lamps", glow, plain("bridge lamp", None, light="#ffd9a0", power=30 if NIGHT else 3))

water = bmesh.new()
ring = [way(a, SHORE + 30, 0) for a in range(-85, 71, 5)] + [way(66, 30, 0), way(-80, 30, 0)]
water.faces.new([water.verts.new(p) for p in ring]); water.normal_update()
m, t = nodes_of("water")
s = new(t, "ShaderNodeBsdfPrincipled"); s.inputs["Base Color"].default_value = (*lin("#101a20" if NIGHT else "#2d3436"), 1); s.inputs["Roughness"].default_value = 0.07; s.inputs["IOR"].default_value = 1.33
g = new(t, "ShaderNodeNewGeometry"); mp = new(t, "ShaderNodeMapping"); mp.inputs[3].default_value = (0.35, 0.35, 0.35); t.links.new(g.outputs[0], mp.inputs[0])
n = new(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 0.42; n.inputs["Detail"].default_value = 4; t.links.new(mp.outputs[0], n.inputs[0])
b = new(t, "ShaderNodeBump"); b.inputs[0].default_value = 0.24; b.inputs[1].default_value = 1.0; t.links.new(n.outputs[0], b.inputs["Height"]); t.links.new(b.outputs[0], s.inputs["Normal"])
finish(t, s.outputs[0])
put("water", water, m)

# ------------------------------------------------------------------ sky and sun

w = bpy.data.worlds.new("sky"); scene.world = w; t = w.node_tree
bg = next(n for n in t.nodes if n.bl_idname == "ShaderNodeBackground")
co = new(t, "ShaderNodeTexCoord"); xyz = new(t, "ShaderNodeSeparateXYZ"); t.links.new(co.outputs["Generated"], xyz.inputs[0])
ramp = new(t, "ShaderNodeValToRGB"); r = ramp.color_ramp
stops = ((0.0, "#2a3350"), (0.12, "#1f2a49"), (0.35, "#131c38"), (1.0, "#0a1024")) if NIGHT else ((0.0, "#ffbf7d"), (0.045, "#ffae72"), (0.12, "#f0937a"), (0.22, "#c58394"), (0.36, "#8f86ab"), (1.0, "#4b6697"))
while len(r.elements) < len(stops):
    r.elements.new(0.5)
for e, (p, c) in zip(r.elements, stops):
    e.position, e.color = p, (*lin(c), 1)
t.links.new(xyz.outputs[2], ramp.inputs[0])
# Long, thin clouds, lit from below.
mp = new(t, "ShaderNodeMapping"); mp.inputs[3].default_value = (1.1, 1.1, 9.5); mp.inputs[1].default_value = (0.4, 2.2, 0.1); t.links.new(co.outputs["Generated"], mp.inputs[0])
n = new(t, "ShaderNodeTexNoise"); n.inputs["Scale"].default_value = 2.1; n.inputs["Detail"].default_value = 7; n.inputs["Roughness"].default_value = 0.56; t.links.new(mp.outputs[0], n.inputs[0])
cr = new(t, "ShaderNodeValToRGB"); cr.color_ramp.elements[0].position, cr.color_ramp.elements[1].position = 0.5, 0.74; t.links.new(n.outputs[0], cr.inputs[0])
mix = new(t, "ShaderNodeMix", data_type="RGBA"); mix.inputs[7].default_value = (*lin("#2c3654" if NIGHT else "#ffcfa0"), 1)
t.links.new(math_(t, "MULTIPLY", cr.outputs[0], 0.55 if NIGHT else 0.62), mix.inputs[0]); t.links.new(ramp.outputs[0], mix.inputs[6]); t.links.new(mix.outputs[2], bg.inputs[0])
if not NIGHT:
    # The sun stands low, and the air around it glows.
    a, e = math.radians(27), math.radians(9)
    way_up = new(t, "ShaderNodeCombineXYZ"); d = TURN.to_3x3() @ Vector((-math.cos(a) * math.cos(e), math.sin(e), math.sin(a) * math.cos(e)))
    for i in range(3):
        way_up.inputs[i].default_value = d[i]
    dot = new(t, "ShaderNodeVectorMath", operation="DOT_PRODUCT"); t.links.new(co.outputs["Generated"], dot.inputs[0]); t.links.new(way_up.outputs[0], dot.inputs[1])
    near = math_(t, "MAXIMUM", dot.outputs["Value"], 0.0)
    halo = math_(t, "ADD", math_(t, "MULTIPLY", math_(t, "POWER", near, 28.0), 0.55), math_(t, "ADD", math_(t, "MULTIPLY", math_(t, "POWER", near, 420.0), 1.6), math_(t, "MULTIPLY", math_(t, "POWER", near, 14000.0), 26.0)))
    warm = new(t, "ShaderNodeMix", data_type="RGBA", blend_type="ADD", clamp_factor=False); warm.inputs[7].default_value = (*lin("#ffb56b"), 1)
    t.links.new(halo, warm.inputs[0]); t.links.new(mix.outputs[2], warm.inputs[6]); t.links.new(warm.outputs[2], bg.inputs[0])
bg.inputs[1].default_value = 0.55 if NIGHT else 1.0
if not NIGHT:
    l = bpy.data.lights.new("sun", "SUN"); l.energy = 4.2; l.color = lin("#ffb070"); l.angle = math.radians(2)
    o = bpy.data.objects.new("sun", l); scene.collection.objects.link(o)
    a = math.radians(27); d = Vector((math.cos(a), -0.17, -math.sin(a)))
    o.rotation_euler = (TURN.to_3x3() @ d).to_track_quat("-Z", "Y").to_euler()

# ------------------------------------------------------------------ the strip

width = int(more[1]) if len(more) > 1 else 2048
ready(int(more[0]) if more else 48, width, int(round(width * (HIGH - LOW) / SPAN / 16)) * 16, bounces=3)
scene.cycles.sample_clamp_indirect = 3
cam = bpy.data.cameras.new("eye"); eye = bpy.data.objects.new("eye", cam); scene.collection.objects.link(eye); scene.camera = eye
cam.type = "PANO"; cam.panorama_type = "EQUIRECTANGULAR"
cam.latitude_min, cam.latitude_max = math.radians(LOW), math.radians(HIGH)
cam.longitude_min, cam.longitude_max = -math.radians(SPAN / 2), math.radians(SPAN / 2)
cam.clip_end = 9000
a = math.radians(WEST)
eye.rotation_euler = (TURN.to_3x3() @ Vector((-math.cos(a), 0, math.sin(a)))).to_track_quat("-Z", "Y").to_euler()
s = scene.render
s.image_settings.file_format = "PNG"; s.image_settings.color_depth = "8"
scene.view_settings.view_transform = "AgX"; scene.view_settings.look = "AgX - Medium High Contrast"; scene.view_settings.exposure = 0.9 if NIGHT else 0.0
out.mkdir(parents=True, exist_ok=True)
s.filepath = str(out / f"town-{when}.png")
bpy.ops.render.render(write_still=True)
print("drawn", when, s.resolution_x, s.resolution_y)
