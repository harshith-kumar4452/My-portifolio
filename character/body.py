"""Mini Harshith from the neck down: black bomber over a white crew neck, charcoal cargos, white trainers, a watch.

Same axes as the head: x is his left, -y is the way he faces, z is up, feet on z = 0. Metres.
"""
import numpy as np

from geo import Part, fan, grid, pchip, ring_tube, smooth, srgb, unit
from head import SKIN

# Joints, left side. Mirrored for the right. The rig uses the same numbers.
SHOULDER = np.array([.150, .004, 1.030])
ARM_DOWN = np.radians(48)  # arms rest this far below level, which skins well both up and down
UPPER, FORE, PALM = .158, .150, .060
HAND = 1.22  # hands are drawn a little large so gestures read at small sizes
HIP, KNEE, ANKLE = np.array([.082, .0, .585]), np.array([.088, -.006, .330]), np.array([.092, .010, .085])

BLACK, CHARCOAL, WHITE, LIME = "#17171b", "#3d4046", "#f1eee7", "#c8f04a"


def arm_axes(k):
    """Along the arm, across it (towards the back of the hand is up), and forwards."""
    along = np.array([k * np.cos(ARM_DOWN), 0, -np.sin(ARM_DOWN)])
    forward = np.array([0, -1.0, 0])
    return along, forward, np.cross(forward, along) * k


def arm_joints(k):
    s = SHOULDER * [k, 1, 1]
    along, _, _ = arm_axes(k)
    return s, s + along * UPPER, s + along * (UPPER + FORE)


def closed_tube(part, rings, mat, colour, weights, cap=(True, True), ref=None, **kw):
    """A tube of rings with optional end caps."""
    rows, cols, _ = rings.shape
    verts = rings.reshape(-1, 3)
    faces, uvs = grid(rows, cols)
    extra = []
    for end, ring in ((0, 0), (1, rows - 1)):
        if cap[end]:
            f, u = fan(rows * cols + len(extra), ring * cols, cols)
            faces += f if end else [t[::-1] for t in f]
            uvs += u if end else [t[::-1] for t in u]
            extra.append(rings[ring].mean(0))
    if extra:
        verts = np.vstack([verts, extra])
    if callable(weights):
        weights = weights(verts)
    part.add(verts, faces, mat, colour, uvs, weights=weights, ref=ref, **kw)


# ---------------------------------------------------------------- torso

Z = [.560, .610, .650, .690, .760, .860, .950, 1.010, 1.050, 1.080, 1.105]
W = [.128, .140, .143, .147, .150, .156, .163, .160, .135, .092, .070]
D = [.108, .116, .116, .114, .110, .112, .112, .102, .088, .074, .066]


def torso_ring(theta, z, out=0.0):
    """Point on the body at an angle (0 front, + his left), pushed out by a margin."""
    theta, z = np.broadcast_arrays(np.asarray(theta, float), np.asarray(z, float))
    w, d = pchip(Z, W, z) + out, pchip(Z, D, z) + out
    s, c = np.sin(theta), np.cos(theta)
    n = 2.5
    r = ((np.abs(s) / w) ** n + (np.abs(c) / d) ** n) ** (-1 / n)
    return np.stack([r * s, -r * c + .010 * smooth(.95, 1.1, z), z], -1)


def torso_weights(v):
    """Hips to spine to chest by height, with the outer shoulder following the arm a little."""
    z, x = v[:, 2], v[:, 0]
    low, high = smooth(.66, .76, z), smooth(.80, .92, z)
    hips, spine, chest = 1 - low, low * (1 - high), low * high
    pull = smooth(.095, .165, np.abs(x)) * smooth(.93, 1.02, z) * .65
    w = {"hips": hips, "spine": spine, "chest": chest * (1 - pull)}
    w["shoulder.L"], w["shoulder.R"] = chest * pull * (x > 0), chest * pull * (x < 0)
    return w


def tee(part, q):
    n = q["torso"]
    theta = np.linspace(0, 2 * np.pi, n, endpoint=False)
    z = np.array([.60, .66, .74, .84, .94, 1.01, 1.05, 1.078, 1.098])
    rings = np.stack([torso_ring(theta, k, -.004) for k in z])
    closed_tube(part, rings, "cloth", WHITE, torso_weights, cap=(True, False), ref=[0, 0, .85], tile=(2, 1.5))
    # Crew neck: a ribbed ring lying on the base of the neck.
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    path = np.stack([.069 * np.sin(a), -.066 * np.cos(a) + .010, 1.100 + .012 * -np.cos(a)], -1)
    ring_of(part, path, .0095, .0125, "rib", WHITE, "chest", 8)


def ring_of(part, path, r1, r2, mat, colour, weights, cols, tile=(1, 6)):
    """A closed loop with an elliptical section, standing upright."""
    n = len(path)
    t = unit(np.roll(path, -1, 0) - np.roll(path, 1, 0))
    up = np.array([0, 0, 1.0])
    side = unit(np.cross(t, up))
    up = np.cross(side, t)
    g = np.linspace(0, 2 * np.pi, cols, endpoint=False)
    rings = path[:, None] + side[:, None] * (np.cos(g) * r1)[None, :, None] + up[:, None] * (np.sin(g) * r2)[None, :, None]
    faces, uvs = [], []
    for i in range(n):
        for j in range(cols):
            a, b = i * cols + j, i * cols + (j + 1) % cols
            c, d = ((i + 1) % n) * cols + (j + 1) % cols, ((i + 1) % n) * cols + j
            faces.append((a, b, c, d))
            uvs.append(((j / cols, i / n), ((j + 1) / cols, i / n), ((j + 1) / cols, (i + 1) / n), (j / cols, (i + 1) / n)))
    # A loop has no middle to face away from, so orient by one face against the section's centre.
    p = rings.reshape(-1, 3)[list(faces[0])]
    if np.dot(np.cross(p[1] - p[0], p[2] - p[0]), p.mean(0) - path[0]) < 0:
        faces, uvs = [f[::-1] for f in faces], [u[::-1] for u in uvs]
    part.add_raw(rings.reshape(-1, 3), faces, mat, colour, uvs, weights, tile)


def opening(z):
    """Half angle of the jacket's open front: wide at the collar, narrow at the hem."""
    return np.radians(pchip([.63, .70, .85, .98, 1.06, 1.10], [15, 19, 27, 38, 52, 62], z))


def jacket(part, q):
    n = q["torso"] + 6
    puff = lambda z: pchip([.628, .660, .668, .700, .80, .95, 1.03, 1.075, 1.10], [.016, .018, .026, .036, .031, .023, .017, .013, .012], z)

    def shell(z, mat, extra=0.0, tile=(2, 1)):
        rows = []
        for k in z:
            a = opening(k)
            t = np.linspace(a, 2 * np.pi - a, n)
            out = torso_ring(t, k, puff(k) + extra)
            lip = torso_ring(np.array([a, a, 2 * np.pi - a, 2 * np.pi - a]) + np.array([.02, .10, -.10, -.02]), k, .0015)
            rows.append(np.vstack([lip[1::-1], out, lip[:1:-1]]))
        rows = np.stack(rows)
        faces, uvs = grid(len(rows), rows.shape[1], closed=False)
        v = rows.reshape(-1, 3)
        part.add(v, faces, mat, BLACK, uvs, weights=torso_weights(v), ref=[0, 0, .85], tile=tile)
        return rows

    body = shell(np.array([.664, .676, .70, .75, .81, .87, .93, .98, 1.02, 1.05, 1.075, 1.094]), "satin")
    shell(np.array([.622, .628, .645, .662, .668]), "rib", .003, (14, 1))

    # Zip along both edges, with a lime pull.
    for edge in (2, -3):
        path = body[:, edge] + [0, -.0015, 0]
        path = np.vstack([torso_ring(np.sign(path[0, 0]) * opening(.63), .630, .019), path])
        r = ring_tube(path, .0032, .0032, 5)
        closed_tube(part, r, "metal", "#b9bcc2", torso_weights, ref=path.mean(0) + [0, .05, 0])
    pull = body[4, 2] + [0, -.004, 0]
    box(part, pull - [0, 0, .016], [.0045, .0025, .014], "glow", LIME, "spine")

    # Ribbed collar, open at the front and standing a little proud of the neck.
    a = np.linspace(np.radians(40), np.radians(320), q["torso"])
    path = np.stack([.086 * np.sin(a), -.081 * np.cos(a) + .014, 1.100 + .016 * -np.cos(a)], -1)
    rings = ring_tube(path, .0095, .0225, 10, side=np.array([0, 0, 1.0]))
    # ring_tube puts its first axis on "side"; swap so the band stands upright.
    t = unit(np.gradient(path, axis=0))
    out = unit(np.cross(t, [0, 0, 1.0]))
    g = np.linspace(0, 2 * np.pi, 10, endpoint=False)
    ends = np.clip(np.minimum(np.arange(len(a)), np.arange(len(a))[::-1]) / 2.5, .35, 1)[:, None, None]
    rings = path[:, None] + ends * (out[:, None] * (np.cos(g) * .0095)[None, :, None] + np.array([0, 0, 1.0]) * (np.sin(g) * .0225)[None, :, None])
    closed_tube(part, rings, "rib", BLACK, "chest", ref=None, tile=(1, 7))

    # Slanted pockets.
    for k in (-1, 1):
        c = torso_ring(np.array([k * .86, k * .98]), np.array([.775, .715]), .034)
        path = np.linspace(c[0], c[1], 5)
        closed_tube(part, ring_tube(path, .0036, .0036, 5), "metal", "#8d9096", torso_weights)
    # A small lime patch on his left chest.
    p = torso_ring(np.array([.80]), np.array([.945]), .0275)[0]
    box(part, p, [.013, .0022, .0075], "glow", LIME, "chest", yaw=.62)


def box(part, centre, half, mat, colour, weights, yaw=0.0, axes=None, soft=.35):
    """A box with softened corners."""
    v = []
    s = np.linspace(-1, 1, 4) * [1, 1, 1, 1]
    s = np.array([-1, -1 + soft, 1 - soft, 1])
    idx, faces = {}, []

    def vert(p):
        key = tuple(np.round(p, 5))
        if key not in idx:
            idx[key] = len(v)
            q = np.asarray(p, float)
            out = np.abs(q) > 1 - soft - 1e-6
            if out.sum() > 1:
                core = np.clip(q, -1 + soft, 1 - soft)
                q = core + unit(q - core) * soft
            v.append(q)
        return idx[key]

    for axis in range(3):
        for sign in (-1, 1):
            for i in range(3):
                for j in range(3):
                    quad = []
                    for a, b in ((i, j), (i + 1, j), (i + 1, j + 1), (i, j + 1)):
                        p = [0, 0, 0]
                        p[axis], p[(axis + 1) % 3], p[(axis + 2) % 3] = sign, s[a], s[b]
                        quad.append(vert(p))
                    faces.append(tuple(quad if sign > 0 else quad[::-1]))
    v = np.array(v) * half
    if axes is not None:
        v = v @ np.asarray(axes)
    c, k = np.cos(yaw), np.sin(yaw)
    v = v @ np.array([[c, k, 0], [-k, c, 0], [0, 0, 1]])
    part.add(v + centre, faces, mat, colour, weights=weights)


# ---------------------------------------------------------------- arms and hands

def sleeves(part, q):
    for k, tag in ((-1, "R"), (1, "L")):
        along, forward, up = arm_axes(k)
        s, e, w = arm_joints(k)
        d = np.array([-.058, -.030, .0, .035, .075, .115, .145, .165, .190, .225, .262, .285, .296])
        path = s + along * d[:, None]
        path[:3] += np.array([[-k * .004, 0, -.046], [-k * .003, 0, -.024], [0, 0, -.004]])
        r = pchip(d, [.026, .047, .0590, .060, .056, .0535, .0525, .0520, .0525, .0540, .0525, .0440, .0330], d)
        wob = 1 + .025 * np.sin(np.arange(len(d)) * 2.1)
        rings = ring_tube(path, r * wob, r * .96 * wob, q["arm"], side=up)

        def weights(v, s=s, along=along, tag=tag):
            t = (v - s) @ along
            a, b = smooth(-.045, .030, t), smooth(UPPER - .038, UPPER + .038, t)
            return {"shoulder." + tag: 1 - a, "upper_arm." + tag: a * (1 - b), "forearm." + tag: b}

        closed_tube(part, rings, "satin", BLACK, weights, ref=s + along * .12, tile=(1.4, 1.4))
        # Cuff.
        d = np.array([.284, .288, .300, .312, .316])
        rings = ring_tube(s + along * d[:, None], np.array([.028, .0345, .0355, .0345, .027]), np.array([.026, .0325, .0335, .0325, .025]), q["arm"], side=up)
        closed_tube(part, rings, "rib", BLACK, "forearm." + tag, tile=(3, .6))


def hands(part, q):
    """Palm, four fingers and a thumb. Built flat along the arm, palm facing his body."""
    for k, tag in ((-1, "R"), (1, "L")):
        along, forward, up = arm_axes(k)  # up is the back of the hand
        _, _, w = arm_joints(k)
        place = lambda p: w + (p[..., :1] * along + p[..., 1:2] * forward + p[..., 2:3] * up) * HAND
        n = q["finger"] + 4

        d = np.array([-.030, -.010, .006, .022, .040, .054, .062])
        a = np.linspace(0, 2 * np.pi, n, endpoint=False)
        wide = np.array([.0190, .0205, .0235, .0285, .0320, .0315, .0250])
        thick = np.array([.0170, .0165, .0165, .0170, .0165, .0140, .0080])
        ca, sa = np.sign(np.cos(a)) * np.abs(np.cos(a)) ** .8, np.sign(np.sin(a)) * np.abs(np.sin(a)) ** .8
        rings = np.stack([np.stack([np.full(n, x), .002 + wa * ca, th * sa], -1) for x, wa, th in zip(d, wide, thick)])
        hand = lambda v, tag=tag, w=w, along=along: {"hand." + tag: smooth(-.03, .004, (v - w) @ along), "forearm." + tag: 1 - smooth(-.03, .004, (v - w) @ along)}
        closed_tube(part, place(rings), "skin", SKIN, hand, ref=place(np.array([.03, 0, 0.])))

        for i, (name, y, length, r) in enumerate((("index", .0235, .054, .0098), ("mid", .0080, .058, .0100), ("mid", -.0075, .054, .0097), ("mid", -.0220, .045, .0086))):
            finger(part, q, place, tag, name, np.array([.050, y, .000]), np.array([1, (y - .001) * 2.4, -.02]), length, r)
        finger(part, q, place, tag, "thumb", np.array([.010, .0220, -.004]), np.array([.66, .72, -.16]), .052, .0108)


def finger(part, q, place, tag, name, base, way, length, r):
    way = unit(way)
    t = np.array([-.10, .08, .26, .42, .50, .58, .74, .88, .96, 1.0])
    size = np.array([.92, 1.0, 1.0, .98, 1.0, .98, .95, .86, .66, .30]) * r
    path = base + way * (t * length)[:, None]
    n = q["finger"]
    side = unit(np.cross(way, [0, 0, 1.0]))
    nrm = np.cross(side, way)
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    rings = path[:, None] + side * (np.cos(a)[None, :, None] * size[:, None, None]) + nrm * (np.sin(a)[None, :, None] * size[:, None, None] * .94)
    s = np.repeat(t, n)
    root, tip = smooth(-.08, .14, s), smooth(.38, .62, s)
    w = {"hand." + tag: 1 - root, f"{name}1.{tag}": root * (1 - tip), f"{name}2.{tag}": root * tip}
    w = {b: np.append(v, [v[0], v[-1]]) for b, v in w.items()}
    warm = np.repeat(smooth(.6, 1.0, t), n)[:, None] * .35
    colour = srgb(SKIN) * (1 - warm) + srgb("#c98666") * warm
    colour = np.vstack([colour, colour[:1], colour[-1:]])
    closed_tube(part, place(rings), "skin", colour, w)


def finger_joints(k):
    """Where the finger bones start and bend, for the rig."""
    along, forward, up = arm_axes(k)
    _, _, w = arm_joints(k)
    place = lambda p: w + (p[0] * along + p[1] * forward + p[2] * up) * HAND
    out = {}
    for name, base, way, length in (("index", [.050, .0235, 0], [1, .054, -.02], .054), ("mid", [.050, -.004, 0], [1, 0, -.02], .056),
                                    ("thumb", [.010, .022, -.004], [.66, .72, -.16], .052)):
        way = unit(way)
        base = np.array(base, float)
        out[name] = [place(base), place(base + way * length * .5), place(base + way * length)]
    return out


def watch(part, q):
    k, tag = 1, "L"
    along, forward, up = arm_axes(k)
    _, _, w = arm_joints(k)
    c = w - along * .0005
    a = np.linspace(0, 2 * np.pi, q["arm"], endpoint=False)
    rows = np.stack([c + along * x + np.outer(np.cos(a), forward) * (r * 1.12) + np.outer(np.sin(a), up) * r
                     for x, r in ((-.0080, .0185), (-.0085, .0212), (.0, .0220), (.0085, .0212), (.0080, .0185))])
    closed_tube(part, rows, "gloss", "#26272c", "hand." + tag)
    axes = np.stack([along, forward, up])
    box(part, c + up * .0235, [.0128, .0118, .0042], "metal", "#54575e", "hand." + tag, axes=axes)
    box(part, c + up * .0272, [.0100, .0092, .0014], "glow", LIME, "hand." + tag, axes=axes)


# ---------------------------------------------------------------- legs and shoes

def trousers(part, q):
    n = q["torso"]
    theta = np.linspace(0, 2 * np.pi, n, endpoint=False)
    z = np.array([.668, .640, .610, .580, .556, .538])
    out = np.array([.004, .007, .007, .001, -.012, -.045])
    rings = np.stack([torso_ring(theta, max(k, .562), o) * [1, 1, 0] + [0, 0, k] for k, o in zip(z, out)])
    closed_tube(part, rings, "cloth", CHARCOAL, "hips", cap=(False, True), ref=[0, 0, .6], tile=(4, 1))
    for k, tag in ((-1, "R"), (1, "L")):
        m = np.array([k, 1, 1])
        z = np.array([.625, .585, .540, .480, .420, .370, .330, .290, .240, .190, .150, .120, .104])
        x = pchip([.085, .33, .585, .63], [.092, .088, .079, .074], z)
        y = pchip([.085, .33, .585, .63], [.010, -.004, .002, .004], z)
        r = pchip([.104, .120, .15, .24, .33, .42, .54, .60, .625], [.050, .066, .0725, .0690, .0705, .0745, .0815, .0840, .080], z)
        r = r * (1 + .022 * np.sin(np.arange(len(z)) * 2.4 + k))
        path = np.stack([x, y, z], -1) * m
        rings = ring_tube(path, r * .97, r * 1.05, q["leg"], side=[1, 0, 0])

        def weights(v, tag=tag):
            thigh, shin = smooth(.640, .545, v[:, 2]), smooth(KNEE[2] + .045, KNEE[2] - .045, v[:, 2])
            return {"hips": 1 - thigh, "thigh." + tag: thigh * (1 - shin), "shin." + tag: thigh * shin}

        closed_tube(part, rings, "cloth", CHARCOAL, weights, cap=(False, False), ref=path[6], tile=(3, 3))
        # Gathered cuff.
        zc = np.array([.122, .118, .104, .090, .086])
        path = np.stack([np.full(5, .092), np.full(5, .009), zc], -1) * m
        closed_tube(part, ring_tube(path, np.array([.044, .0525, .0535, .0515, .040]), np.array([.046, .0545, .0555, .0535, .042]), q["leg"], side=[1, 0, 0]),
                    "rib", "#33363b", "shin." + tag, tile=(4, .5))
        # Cargo pocket with a flap, wrapped on the outside of the thigh.
        c = np.array([k * .1555, .004, .432])
        tilt = np.array([[1, 0, -.06 * k], [0, 1, 0], [.06 * k, 0, 1.0]])
        box(part, c, [.0125, .040, .043], "cloth", "#383b41", "thigh." + tag, axes=tilt, soft=.4)
        box(part, c + [k * .0050, 0, .034], [.0120, .0425, .0145], "cloth", "#43464d", "thigh." + tag, axes=tilt, soft=.45)
        box(part, c + [k * .0165, 0, .029], [.0022, .0048, .0048], "metal", "#8d9096", "thigh." + tag, axes=tilt)


def shoes(part, q):
    n = q["shoe"]
    a = np.linspace(0, 2 * np.pi, n, endpoint=False)
    ca, sa = np.cos(a), np.sin(a)

    def loft(y, wide, low, high, power, m, tag, mat, colour, tile=(2, 1), toe=True):
        """Sections across the foot, from the heel forwards. The bottom stays flat."""
        rings = []
        for yy, w, lo, hi, p in zip(y, wide, low, high, np.broadcast_to(power, len(y))):
            cx = .092 + .010 * smooth(.0, -.14, yy) * 0
            sx = np.sign(ca) * np.abs(ca) ** (2 / p)
            sz = np.sign(sa) * np.abs(sa) ** (2 / p)
            rings.append(np.stack([cx + w * sx, np.full(n, yy), (lo + hi) / 2 + (hi - lo) / 2 * sz], -1))
        rings = np.stack(rings) * m

        def weights(v):
            t = smooth(-.055, -.095, v[:, 1]) if toe else np.zeros(len(v))
            return {"foot." + tag: 1 - t, "toe." + tag: t}

        closed_tube(part, rings, mat, colour, weights, tile=tile)

    for k, tag in ((-1, "R"), (1, "L")):
        m = np.array([k, 1, 1])
        y = np.array([.078, .070, .045, .010, -.030, -.070, -.105, -.130, -.145, -.150])
        loft(y, [.026, .040, .046, .046, .049, .053, .053, .046, .031, .014], [.004, .001, 0, 0, 0, 0, .001, .004, .010, .016],
             [.034, .036, .036, .035, .034, .034, .035, .037, .036, .030], 3.6, m, tag, "gloss", "#ffffff")
        y = np.array([.072, .062, .040, .010, -.020, -.050, -.080, -.108, -.128, -.139])
        loft(y, [.022, .035, .040, .040, .042, .046, .0475, .043, .031, .012], [.024] * 10,
             [.086, .098, .104, .104, .098, .086, .073, .063, .053, .040], 2.5, m, tag, "cloth", "#f3f1ec")
        # Toe cap line, tongue, laces, heel tab.
        loft([-.004, -.012, -.022, -.030], [.018, .023, .023, .018], [.088, .090, .086, .082], [.118, .122, .114, .100], 2.6, m, tag, "cloth", "#e4e1da", toe=False)
        for i, yy in enumerate((-.024, -.040, -.056)):
            top = np.interp(yy, y[::-1], np.array([.086, .098, .104, .104, .098, .086, .073, .063, .053, .040])[::-1])
            x = np.linspace(-.024, .024, 6)
            path = np.stack([.092 + x, np.full(6, yy) - .004 * (x / .024) ** 2 * 0, top + .0035 - 11 * x ** 2 * .9], -1) * m
            closed_tube(part, ring_tube(path, .0038, .0030, 5), "gloss", "#ffffff", "foot." + tag)
        box(part, np.array([.092, .0745, .070]) * m, [.012, .0052, .020], "glow", LIME, "foot." + tag)
        box(part, np.array([.1385, -.012, .058]) * m, [.0025, .024, .0050], "gloss", "#1f2024", "foot." + tag)


def neck(part, q):
    n = q["arm"]
    z = np.array([1.055, 1.085, 1.115, 1.150, 1.190, 1.225])
    path = np.stack([0 * z, .012 + .10 * (z - 1.055), z], -1)
    rings = ring_tube(path, np.array([.072, .067, .0640, .0635, .066, .070]), np.array([.067, .063, .0610, .0610, .066, .072]), n, side=[1, 0, 0])
    shade = lambda v: smooth(1.20, 1.12, v[:, 2])[:, None]
    v = np.vstack([rings.reshape(-1, 3), rings[0].mean(0), rings[-1].mean(0)])
    colour = srgb(SKIN) * (1 - .22 * (1 - shade(v)))

    def weights(p):
        a, b = smooth(1.07, 1.11, p[:, 2]), smooth(1.13, 1.19, p[:, 2])
        return {"chest": 1 - a, "neck": a * (1 - b), "head": a * b}

    closed_tube(part, rings, "skin", colour, weights)


# ---------------------------------------------------------------- props

BALL_R = .085


def football(part, q):
    """The classic pattern: twelve dark patches on a white ball, painted by distance to an icosahedron's corners."""
    rows, cols = q["ball"]
    g = (1 + 5 ** .5) / 2
    corners = unit(np.array([v for a in (-1, 1) for b in (-g, g) for v in ((0, a, b), (a, b, 0), (b, 0, a))]))
    e, a = np.meshgrid(np.linspace(.0, np.pi, rows), np.linspace(0, 2 * np.pi, cols, endpoint=False), indexing="ij")
    d = np.stack([np.sin(e) * np.cos(a), np.sin(e) * np.sin(a), np.cos(e)], -1).reshape(-1, 3)
    near = np.degrees(np.arccos(np.clip(d @ corners.T, -1, 1))).min(1)
    dark = smooth(22.5, 18.5, near)[:, None]
    faces, uvs = grid(rows, cols)
    part.add(d * (BALL_R * (1 - .006 * np.exp(-((near - 20.5) / 2.2) ** 2)))[:, None] + [0, -.30, BALL_R], faces, "gloss",
             srgb("#f6f4ee") * (1 - dark) + srgb("#1b1b1f") * dark, uvs, weights="ball")


def laptop(part, q):
    box(part, np.array([0, -.26, .60]), [.115, .078, .0055], "metal", "#a7abb3", "laptop", soft=.12)
    box(part, np.array([0, -.272, .6058]), [.098, .042, .0012], "gloss", "#26272c", "laptop", soft=.12)
    box(part, np.array([0, -.338, .683]), [.115, .0045, .078], "metal", "#a7abb3", "laptop_lid", soft=.12)
    box(part, np.array([0, -.3333, .683]), [.106, .0012, .069], "glow", "#dff7a0", "laptop_lid", soft=.12)
    box(part, np.array([0, -.3428, .683]), [.014, .0012, .014], "glow", LIME, "laptop_lid", soft=.4)


QUALITY = {
    "high": dict(torso=36, arm=18, finger=9, leg=20, shoe=20, ball=(25, 36)),
    "low": dict(torso=20, arm=10, finger=6, leg=12, shoe=12, ball=(15, 22)),
}


def build(quality="high"):
    q = QUALITY[quality]
    body, ball, lap = Part("Body"), Part("Ball"), Part("Laptop")
    for piece in (neck, tee, jacket, sleeves, hands, watch, trousers, shoes):
        piece(body, q)
    football(ball, q)
    laptop(lap, q)
    return body, ball, lap
