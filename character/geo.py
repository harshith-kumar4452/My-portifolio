"""Small geometry toolkit: every surface of Mini Harshith is generated from these helpers."""
import bpy
import numpy as np


def smooth(a, b, x):
    """0 at a, 1 at b, eased. Works with a > b too."""
    t = np.clip((np.asarray(x, float) - a) / (b - a), 0, 1)
    return t * t * (3 - 2 * t)


def unit(v):
    v = np.asarray(v, float)
    return v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)


def pchip(xs, ys, x):
    """Monotone cubic interpolation: passes through every control point without overshooting."""
    xs, ys, x = np.asarray(xs, float), np.asarray(ys, float), np.asarray(x, float)
    h, d = np.diff(xs), np.diff(ys) / np.diff(xs)
    m = np.zeros_like(ys)
    m[0], m[-1] = d[0], d[-1]
    for i in range(1, len(xs) - 1):
        if d[i - 1] * d[i] > 0:
            a, b = 2 * h[i] + h[i - 1], h[i] + 2 * h[i - 1]
            m[i] = (a + b) / (a / d[i - 1] + b / d[i])
    x = np.clip(x, xs[0], xs[-1])
    i = np.clip(np.searchsorted(xs, x, side="right") - 1, 0, len(xs) - 2)
    t = (x - xs[i]) / h[i]
    return ((1 + 2 * t) * (1 - t) ** 2 * ys[i] + t * (1 - t) ** 2 * h[i] * m[i]
            + t * t * (3 - 2 * t) * ys[i + 1] + t * t * (t - 1) * h[i] * m[i + 1])


def srgb(hex_colour):
    """'#rrggbb' to the linear values Blender and glTF expect."""
    c = np.array([int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def grid(rows, cols, closed=True, offset=0):
    """Quads for a rows x cols lattice of vertices, with matching corner UVs."""
    faces, uvs = [], []
    n = cols if closed else cols - 1
    for i in range(rows - 1):
        for j in range(n):
            a, b = offset + i * cols + j, offset + i * cols + (j + 1) % cols
            faces.append((a, b, b + cols, a + cols))
            u0, u1, v0, v1 = j / n, (j + 1) / n, i / (rows - 1), (i + 1) / (rows - 1)
            uvs.append(((u0, v0), (u1, v0), (u1, v1), (u0, v1)))
    return faces, uvs


def fan(centre, ring, cols):
    """Triangles closing a ring of vertices onto one centre vertex."""
    return ([(centre, ring + j, ring + (j + 1) % cols) for j in range(cols)],
            [((0.5, 0), (j / cols, 0), ((j + 1) / cols, 0)) for j in range(cols)])


def frames(path):
    """Tangent, side and normal along a polyline, carried forward without sudden twists."""
    path = np.asarray(path, float)
    t = unit(np.gradient(path, axis=0))
    side = np.cross(t[0], [0, 0, 1.0])
    if np.linalg.norm(side) < 1e-3:
        side = np.cross(t[0], [0, 1.0, 0])
    sides = [unit(side)]
    for i in range(1, len(path)):
        s = sides[-1] - t[i] * np.dot(sides[-1], t[i])
        sides.append(unit(s))
    s = np.array(sides)
    return t, s, np.cross(t, s)


def ring_tube(path, rx, ry, cols, side=None, power=2.0):
    """Rings of a tube along a path. side fixes which way rx points; power > 2 squares the section."""
    path = np.asarray(path, float)
    t, s, n = frames(path)
    if side is not None:
        s = unit(np.asarray(side, float) - t * (t @ np.asarray(side, float))[:, None])
        n = np.cross(t, s)
    a = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    c, k = np.cos(a), np.sin(a)
    c, k = np.sign(c) * np.abs(c) ** (2 / power), np.sign(k) * np.abs(k) ** (2 / power)
    rx, ry = np.broadcast_to(rx, len(path)), np.broadcast_to(ry, len(path))
    return (path[:, None] + s[:, None] * (rx[:, None] * c)[..., None] + n[:, None] * (ry[:, None] * k)[..., None])


class Part:
    """One exported mesh, assembled from pieces that share its armature."""

    def __init__(self, name):
        self.name, self.n = name, 0
        self.v, self.f, self.uv, self.m, self.c = [], [], [], [], []
        self.weights, self.keys = {}, {}

    def add(self, verts, faces, mat, colour="#ffffff", uvs=None, weights="head", keys=None, ref=None, tile=(1, 1), turn=False):
        """ref is a point inside the piece; faces are flipped if they look towards it.
        tile repeats the fine texture; turn runs it across the piece instead of along it."""
        verts = np.asarray(verts, float).reshape(-1, 3)
        n = len(verts)
        ref = verts.mean(0) if ref is None else np.asarray(ref, float)
        score = 0.0
        for f in faces:
            p = verts[list(f)]
            normal = np.cross(p[1] - p[0], p[2] - p[0])
            if len(f) == 4:
                normal = normal + np.cross(p[2] - p[0], p[3] - p[0])
            score += float(np.dot(normal, p.mean(0) - ref))
        flip = score < 0
        for k, f in enumerate(faces):
            corner = uvs[k] if uvs else tuple((0.0, 0.0) for _ in f)
            corner = tuple(((v if turn else u) * tile[0], (u if turn else v) * tile[1]) for u, v in corner)
            self.f.append(tuple(self.n + i for i in (f[::-1] if flip else f)))
            self.uv.append(corner[::-1] if flip else corner)
            self.m.append(mat)
        self.v.append(verts)
        colour = srgb(colour) if isinstance(colour, str) else np.asarray(colour, float)
        self.c.append(np.broadcast_to(colour, (n, 3)))
        if isinstance(weights, str):
            weights = {weights: 1.0}
        for bone, w in weights.items():
            self.weights.setdefault(bone, []).append((self.n, np.broadcast_to(np.asarray(w, float), n)))
        for name, moved in (keys or {}).items():
            self.keys.setdefault(name, []).append((self.n, np.asarray(moved, float).reshape(-1, 3)))
        self.n += n
        return self

    def add_raw(self, verts, faces, mat, colour, uvs, weights, tile=(1, 1)):
        """For pieces that already face the right way, such as rings with a hole in the middle."""
        verts = np.asarray(verts, float)
        self.f += [tuple(self.n + i for i in f) for f in faces]
        self.uv += [tuple((u * tile[0], v * tile[1]) for u, v in c) for c in uvs]
        self.m += [mat] * len(faces)
        self.v.append(verts)
        self.c.append(np.broadcast_to(srgb(colour), (len(verts), 3)))
        self.weights.setdefault(weights, []).append((self.n, np.ones(len(verts))))
        self.n += len(verts)
        return self

    def triangles(self):
        return sum(len(f) - 2 for f in self.f)

    def build(self, materials, armature=None):
        verts = np.concatenate(self.v)
        me = bpy.data.meshes.new(self.name)
        me.from_pydata(verts.tolist(), [], self.f)
        used = sorted(set(self.m))
        for name in used:
            me.materials.append(materials[name])
        me.polygons.foreach_set("material_index", [used.index(m) for m in self.m])
        me.polygons.foreach_set("use_smooth", [True] * len(self.f))
        layer = me.uv_layers.new(name="UVMap")
        layer.data.foreach_set("uv", [x for face in self.uv for corner in face for x in corner])
        colours = me.color_attributes.new("Colour", "FLOAT_COLOR", "POINT")
        colours.data.foreach_set("color", np.hstack([np.concatenate(self.c), np.ones((self.n, 1))]).ravel())
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for bone, chunks in self.weights.items():
            group = ob.vertex_groups.new(name=bone)
            for start, w in chunks:
                for i in np.nonzero(w > 0.004)[0]:
                    group.add([int(start + i)], float(w[i]), "REPLACE")
        if self.keys:
            ob.shape_key_add(name="Basis")
            for name, chunks in self.keys.items():
                moved = verts.copy()
                for start, p in chunks:
                    moved[start:start + len(p)] = p
                key = ob.shape_key_add(name=name)
                key.data.foreach_set("co", moved.ravel())
                key.value = 0.0  # this Blender version starts new keys at full strength
        if armature:
            ob.parent = armature
            ob.modifiers.new("Armature", "ARMATURE").object = armature
        return ob
