"""The two shapes Harshith built the figure from, and the collector that turns them into meshes.

ball() is an ellipsoid whose corners can be squared off; tube() follows a curve and swells along it.
Measurements are in millimetres on a figure 1.209 m tall. x is his left, -y the way he faces, z up.
"""
import numpy as np

from maths import euler, unit

TALL = 1.75  # figure units from the floor to the top of his hair, which is what the website measures in
UNIT = TALL / 1209.1

# Sides of a ball, sides of a tube, and steps between the points of a tube.
DETAIL = {"high": (18, 12, 4), "main": (14, 9, 2), "lite": (7, 6, 1)}


def _close(rings, ends):
    """Quads between rings, closed at both ends by a single point or a flat cap."""
    rows, n = rings.shape[:2]
    v = [rings.reshape(-1, 3)]
    f = [(j * n + i, j * n + (i + 1) % n, (j + 1) * n + (i + 1) % n, (j + 1) * n + i) for j in range(rows - 1) for i in range(n)]
    for row, tip in zip((0, rows - 1), ends):
        ring = [row * n + i for i in range(n)]
        if row == 0:
            ring.reverse()
        if tip is None:
            f.append(tuple(ring))
        else:
            c = rows * n + len(v) - 1
            v.append(np.asarray(tip, float)[None])
            f += [(ring[i], ring[(i + 1) % n], c) for i in range(n)]
    return np.vstack(v), f


def ball(x, y, z, a, d, h, e=1., r=(0, 0, 0), n=18):
    """Half sizes a, d, h. e = 1 is round and smaller is boxier. r turns it about x, y and z, in degrees."""
    rows = max(4, round(n * .56))
    t = (np.arange(1, rows) / rows - .5) * 3.135
    p = np.arange(n) * 2 * np.pi / n
    soft = lambda v: np.sign(v) * np.abs(v) ** e
    u = soft(np.cos(t))[:, None]
    rings = np.stack([a * u * soft(np.cos(p)), d * u * soft(np.sin(p)), np.repeat(h * soft(np.sin(t))[:, None], n, 1)], -1)
    v, f = _close(rings, ([0, 0, -h], [0, 0, h]))
    return v @ euler(*r).T + [x, y, z], f


def tube(points, k=1., n=12, steps=4):
    """A smooth line through (x, y, z, radius) points. k widens it to one side."""
    pts = np.asarray(points, float)
    path = []
    for j in range(len(pts) - 1):
        a, c, d, f = pts[max(0, j - 1)], pts[j], pts[j + 1], pts[min(j + 2, len(pts) - 1)]
        for i in range(steps):
            t = i / steps
            path.append(c + .5 * t * ((d - a) + t * (2 * a - 5 * c + 4 * d - f + t * (3 * c - 3 * d + f - a))))
    path = np.array(path + [pts[-1]])
    angle = np.arange(n) * 2 * np.pi / n
    u, rings = np.array([0, 1., 0]), []
    for j, p in enumerate(path):
        w = unit(path[min(j + 1, len(path) - 1), :3] - path[max(j - 1, 0), :3])
        if abs(u @ w) > .98:
            u = np.array([1., 0, 0])
        v = unit(np.cross(w, u))
        u = np.cross(v, w)
        rings.append(p[:3] + max(.2, p[3]) * (k * np.cos(angle)[:, None] * u + np.sin(angle)[:, None] * v))
    tip = lambda p: p[:3] if p[3] < 3 else None
    return _close(np.array(rings), (tip(path[0]), tip(path[-1])))


class Part:
    """One named piece of him. Each piece can be shown, hidden and coloured on its own."""

    def __init__(self, name, quality, finer=1.):
        self.name, self.detail, self.finer = name, DETAIL[quality], finer
        self.n, self.v, self.f, self.m = 0, [], [], []
        self.weights, self.tags = {}, {}

    def add(self, shape, material, bone, tag=""):
        """bone is a name, or a function from points to {bone: weight}."""
        v, f = shape
        c = v - v.mean(0)
        volume = sum(float(np.dot(c[g[0]], np.cross(c[g[i]], c[g[i + 1]]))) for g in f for i in range(1, len(g) - 1))
        self.f += [tuple(self.n + i for i in (g if volume > 0 else g[::-1])) for g in f]
        self.m += [material] * len(f)
        self.v.append(v)
        for name, w in (bone(v) if callable(bone) else {bone: 1.}).items():
            self.weights.setdefault(name, []).append((self.n, np.broadcast_to(np.asarray(w, float), len(v))))
        self.tags.setdefault(tag, []).extend(range(self.n, self.n + len(v)))
        self.n += len(v)
        return self

    def ball(self, material, bone, *size, e=1., r=(0, 0, 0), q=1., tag="", shape=None):
        v, f = ball(*size, e=e, r=r, n=max(5, round(self.detail[0] * q * self.finer)))
        return self.add((shape(v) if shape else v, f), material, bone, tag)

    def tube(self, material, bone, points, k=1., q=1., tag=""):
        return self.add(tube(points, k, max(5, round(self.detail[1] * q)), max(1, round(self.detail[2] * q))), material, bone, tag)

    def points(self):
        return np.concatenate(self.v)

    def triangles(self):
        return sum(len(f) - 2 for f in self.f)

    def build(self, materials, armature=None, shapes=None):
        """shapes maps a name to every point of this piece, moved, in millimetres."""
        import bpy
        v = self.points()
        me = bpy.data.meshes.new(self.name)
        me.from_pydata((v * UNIT).tolist(), [], self.f)
        used = list(dict.fromkeys(self.m))
        for name in used:
            me.materials.append(materials[name])
        me.polygons.foreach_set("material_index", [used.index(m) for m in self.m])
        me.polygons.foreach_set("use_smooth", [True] * len(self.f))
        me.update()
        ob = bpy.data.objects.new(self.name, me)
        bpy.context.scene.collection.objects.link(ob)
        for bone, chunks in self.weights.items():
            group = ob.vertex_groups.new(name=bone)
            for start, w in chunks:
                for i in np.nonzero(w > .004)[0]:
                    group.add([int(start + i)], float(w[i]), "REPLACE")
        if shapes:
            ob.shape_key_add(name="Basis")
            for name, moved in shapes.items():
                key = ob.shape_key_add(name=name)
                key.data.foreach_set("co", (moved * UNIT).ravel())
                key.value = 0.  # this Blender version starts new keys at full strength
        if armature:
            ob.parent = armature
            ob.modifiers.new("Armature", "ARMATURE").object = armature
        return ob
