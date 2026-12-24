"""Mini Harshith's head. Proportions are read from the portrait on the site: broad face, full cheeks,
straight heavy brows, rounded nose, a moustache apart from the beard, a jawline beard, and a fringe
swept towards his right.

Local coordinates: x is his left, -y is the way he faces, z is up, origin at the middle of the head.
"""
import numpy as np

from geo import Part, fan, frames, grid, pchip, smooth, srgb, unit

CENTRE = np.array([0.0, 0.0, 1.412])
UP, DOWN = 0.275, 0.262
SKIN, LIP, DARK_HAIR = "#b87a57", "#a4594f", "#1b1512"

MOUTH_Z, MOUTH_W = -0.136, 0.056
EYE = np.array([0.097, -0.142, 0.004])  # his left eye; mirrored for the right
EYE_R = 0.068


# ---------------------------------------------------------------- the skull as a function

def _cap(s, p):
    return np.clip(1 - np.abs(s) ** p, 0, None) ** (1 / p)


def _span(z, high, low):
    z = np.clip(z, -DOWN, UP)
    return np.where(z >= 0, _cap(z / UP, high), _cap(z / DOWN, low))


def half_width(z):
    return 0.236 * _span(z, 2.35, 3.0) * pchip([-.262, -.2, -.12, -.03, .08, .275], [.80, .915, 1, 1.01, .995, .98], z)


def front_depth(z):
    return 0.222 * _span(z, 2.35, 3.4)


def back_depth(z):
    return 0.250 * _span(z, 2.2, 2.1) * pchip([-.262, -.15, 0, .275], [.8, .9, 1, 1], z)


def bumps(x, z):
    """How far the features stand out from the smooth skull, towards the viewer."""
    def g(cx, cz, sx, sz, below=None):
        d = z - cz
        s = np.where(d < 0, below or sz, sz)
        return np.exp(-(((x - cx) / sx) ** 2 + (d / s) ** 2) / 2)

    out = 0.019 * g(0, -.002, .016, .040) + 0.045 * g(0, -.062, .027, .025, .0165)
    for k in (-1, 1):
        out = out + 0.023 * g(k * .034, -.071, .0135, .0135, .0105)
        out = out + 0.007 * g(k * .085, .072, .05, .018)      # brow ridge
        out = out - 0.024 * g(k * .097, .002, .046, .036)     # eye socket
        out = out + 0.013 * g(k * .128, -.082, .05, .042)     # full cheeks
    out = out + 0.008 * g(0, MOUTH_Z, .06, .032)
    out = out + 0.013 * g(0, -.216, .05, .026) - 0.006 * g(0, -.179, .036, .010)
    return out


def _dress(p):
    p = p.copy()
    p[..., 1] -= bumps(p[..., 0], p[..., 2]) * smooth(.02, -.08, p[..., 1])
    return p


def by_angle(theta, z, raw=False):
    """Surface point at an angle around the head (0 is front, + is his left) and a height."""
    theta, z = np.broadcast_arrays(np.asarray(theta, float), np.asarray(z, float))
    s, c = np.sin(theta), np.cos(theta)
    w = np.maximum(half_width(z), 1e-5)
    d = np.maximum(np.where(c > 0, front_depth(z), back_depth(z)), 1e-5)
    n = np.where(c > 0, 2.4, 2.1)
    r = ((np.abs(s) / w) ** n + (np.abs(c) / d) ** n) ** (-1 / n)
    p = np.stack([r * s, -r * c, z], -1)
    return p if raw else _dress(p)


def by_face(x, z):
    """Surface point on the front of the face at a given x and height."""
    x, z = np.broadcast_arrays(np.asarray(x, float), np.asarray(z, float))
    w = np.maximum(half_width(z), 1e-5)
    y = -front_depth(z) * np.clip(1 - np.clip(np.abs(x) / w, 0, 1) ** 2.4, 0, 1) ** (1 / 2.4)
    return _dress(np.stack([x, y, z], -1))


def by_direction(d):
    """Surface point along a ray from the middle of the head."""
    d = unit(d)
    lo, hi = np.zeros(d.shape[:-1]), np.full(d.shape[:-1], .45)
    for _ in range(44):
        r = (lo + hi) / 2
        p = d * r[..., None]
        w = np.maximum(half_width(p[..., 2]), 1e-6)
        depth = np.maximum(np.where(p[..., 1] < 0, front_depth(p[..., 2]), back_depth(p[..., 2])), 1e-6)
        n = np.where(p[..., 1] < 0, 2.4, 2.1)
        inside = ((np.abs(p[..., 0]) / w) ** n + (np.abs(p[..., 1]) / depth) ** n < 1) & (p[..., 2] < UP) & (p[..., 2] > -DOWN)
        lo, hi = np.where(inside, r, lo), np.where(inside, hi, r)
    return _dress(d * lo[..., None])


def normal_dir(d):
    d = unit(d)
    a = unit(np.cross(d, np.where(np.abs(d[..., 2:3]) < .9, [0, 0, 1.0], [1.0, 0, 0])))
    b = np.cross(d, a)
    e = .02
    n = np.cross(by_direction(d + a * e) - by_direction(d - a * e), by_direction(d + b * e) - by_direction(d - b * e))
    return unit(np.where((n * d).sum(-1, keepdims=True) < 0, -n, n))


def lift(p, h):
    """Raise surface points along the local normal."""
    p = np.asarray(p, float)
    return p + normal_dir(p) * np.asarray(h, float)[..., None]


# ---------------------------------------------------------------- expressions

class Look:
    """One mouth shape: lips parting, corners, width, jaw and cheeks."""
    def __init__(self, up=0., low=0., wide=1., corner=0., jaw=0., pout=0., cheek=0., round_=.62):
        self.up, self.low, self.wide, self.corner = up, low, wide, corner
        self.jaw, self.pout, self.cheek, self.round = jaw, pout, cheek, round_


LOOKS = {
    "smile": Look(wide=1.24, corner=.019, cheek=.011, low=.001),
    "grin": Look(up=.007, low=.024, wide=1.30, corner=.021, jaw=.008, cheek=.013, round_=.5),
    "aa": Look(up=.007, low=.046, wide=.98, jaw=.034, round_=.55),
    "ee": Look(up=.006, low=.015, wide=1.20, corner=.004, jaw=.006, round_=.45),
    "oh": Look(up=.010, low=.032, wide=.66, jaw=.022, pout=.013, round_=.55),
    "sad": Look(wide=.94, corner=-.014),
}


def mouth_line(x):
    return MOUTH_Z + .011 * np.minimum(np.abs(x) / MOUTH_W, 1.25) ** 2  # a hint of a smile at rest


def pose_mouth(p, side, look):
    """Move points of the lower face into a mouth shape. side is +1 above the lips, -1 below."""
    x, z = p[..., 0], p[..., 2]
    u = np.abs(x) / MOUTH_W
    line = mouth_line(x)
    far = np.abs(z - line)
    front = smooth(.0, -.09, p[..., 1])
    near = np.exp(-(far / .06) ** 2) * front
    reach = np.where(u <= 1, 1, np.exp(-((u - 1) / .85) ** 2))
    dx = np.sign(x) * (look.wide - 1) * MOUTH_W * np.minimum(u, 1) * reach * near
    dz = look.corner * np.minimum(u, 1) ** 2 * reach * near
    part = np.clip(1 - u ** 2, 0, 1) ** look.round
    chin = smooth(.018, .10, far) * np.exp(-(x / .16) ** 2)
    drop = np.where(side > 0, look.up * part * np.exp(-np.maximum(far - .014, 0) / .017),
                    -(look.low * part * (1 - smooth(.018, .10, far)) + look.jaw * chin) * front)
    cheek = np.exp(-(((np.abs(x) - .118) / .042) ** 2 + ((z + .068) / .036) ** 2) / 2) * look.cheek
    pout = look.pout * np.exp(-((x / .05) ** 2 + ((z - line) / .035) ** 2)) * front
    slide = by_face(x + dx, z + dz) - by_face(x, z)
    out = p + slide * front[..., None]
    out[..., 2] += drop + cheek * .55
    out[..., 1] += .28 * np.where(side > 0, 0, look.jaw * chin) * front - pout - cheek
    return out


def mouth_keys(p, side):
    return {name: pose_mouth(p, side, look) + CENTRE for name, look in LOOKS.items()}


# ---------------------------------------------------------------- pieces

def skin(part, q):
    """The head as rings spreading from the mouth, so the lips are real edge loops."""
    m = q["around"]
    b = np.linspace(0, 2 * np.pi, m, endpoint=False)
    c, s = np.cos(b), np.sin(b)
    side = np.where(s >= 0, 1, -1)
    env = np.clip(1 - c ** 2, 0, 1)
    upper = .0125 * env ** .55 * (1 - .22 * np.exp(-(c / .16) ** 2))
    lower = .0205 * env ** .5
    h = np.where(s >= 0, upper, lower)

    rows, colours = [], []
    skin_c, lip_c, inner = srgb(SKIN), srgb(LIP), srgb("#3a1210")

    def lip_row(width, reach, push, colour):
        x = MOUTH_W * width * c
        z = mouth_line(MOUTH_W * c) + side * reach
        p = by_face(x, z)
        p[:, 1] -= push
        rows.append(p)
        colours.append(np.broadcast_to(colour, (m, 3)))

    lip_row(.62, .0008, -.046, inner)
    lip_row(.93, .0008, -.022, inner)
    lip_row(1.0, .0005, .0005, lip_c * .72)
    lip_row(1.012, h * .30, .0088 * env ** .4, lip_c)
    lip_row(1.03, h * .72, .0080 * env ** .4, lip_c)
    lip_row(1.06, h + .0008, .0026 * env ** .4, lip_c * .5 + skin_c * .5)
    lip_row(1.13, h + .0055, .0, skin_c)
    first = rows[-1]

    mid = unit(by_face(0, MOUTH_Z))
    e1 = np.array([1.0, 0, 0])
    e2 = unit(np.array([0, 0, 1.0]) - mid * mid[2])
    around = c[:, None] * e1 + s[:, None] * e2
    angles = np.radians(q["angles"])
    ring = lambda a: by_direction(np.cos(a) * mid + np.sin(a) * around)
    start = ring(angles[0])
    for t in q["blend"]:
        k = first * (1 - t) + start * t
        rows.append(by_face(k[:, 0], k[:, 2]))
        colours.append(None)
    for a in angles:
        rows.append(ring(a))
        colours.append(None)

    pts = np.concatenate(rows)
    for i, col in enumerate(colours):
        if col is None:
            colours[i] = paint(rows[i])
    pole_in = by_face(0, MOUTH_Z) + [0, .055, 0]
    pole_out = by_direction(-mid[None])[0]
    n = len(rows)
    verts = np.vstack([pts, pole_in, pole_out])
    faces, uvs = grid(n, m)
    f1, u1 = fan(n * m, 0, m)
    f2, u2 = fan(n * m + 1, (n - 1) * m, m)
    colour = np.vstack(colours + [inner[None], skin_c[None]])
    sides = np.concatenate([np.tile(side, 7), np.where(pts[7 * m:, 2] >= mouth_line(pts[7 * m:, 0]), 1, -1), [-1, 1]])
    part.add(verts + CENTRE, faces + f1 + f2, "skin", colour, uvs + u1 + u2, keys=mouth_keys(verts, sides), ref=CENTRE)


def paint(p):
    """Skin tone with warmth in the cheeks, nose and ears, and a shadow of stubble round the mouth."""
    x, y, z = p[:, 0], p[:, 1], p[:, 2]
    base = np.tile(srgb(SKIN), (len(p), 1))
    front = smooth(.02, -.1, y)
    blush = front * (np.exp(-(((np.abs(x) - .13) / .05) ** 2 + ((z + .06) / .04) ** 2)) * .55
                     + np.exp(-((x / .035) ** 2 + ((z + .066) / .03) ** 2)) * .4)
    base = base * (1 - blush[:, None]) + srgb("#c26f52") * blush[:, None]
    eyes = front * np.exp(-(((np.abs(x) - .097) / .062) ** 2 + ((z - .004) / .046) ** 2)) * .42
    base = base * (1 - eyes[:, None]) + srgb("#8f5741") * eyes[:, None]
    theta = np.degrees(np.abs(np.arctan2(x, -y)))
    jaw = smooth(.050, .0, np.abs(z - pchip([0, 25, 45, 60, 72, 80, 90], [-.215, -.200, -.165, -.115, -.05, .0, .05], theta)) - .030)
    jaw = jaw * smooth(96, 84, theta) * (z < .02)
    lip = front * np.exp(-((x / .085) ** 4 + ((z + .122) / .026) ** 2)) * .75
    chin = front * np.exp(-((x / .035) ** 2 + ((z + .182) / .022) ** 2)) * .6
    s = np.clip(np.maximum(np.maximum(jaw * .85, lip), chin), 0, .85)[:, None]
    return base * (1 - s) + srgb("#4a3126") * s


def strip(part, x, z, half, height, mat, colour, cols=7, keys=None, keep=None):
    """A soft raised band lying on the face: brows and moustache."""
    t = np.linspace(-1, 1, cols)
    dx, dz = np.gradient(x), np.gradient(z)
    ln = np.hypot(dx, dz)
    nx, nz = -dz / ln, dx / ln

    def shape(sx, sz):
        px = (x + sx)[:, None] + (nx * half)[:, None] * t
        pz = (z + sz)[:, None] + (nz * half)[:, None] * t
        rise = height[:, None] * (1 - np.abs(t) ** 2.6) - .0022
        return lift(by_face(px, pz), rise)

    pts = shape(0 * x, 0 * z)
    faces, uvs = grid(len(x), cols, closed=False)
    moved = {k: shape(*f).reshape(-1, 3) + CENTRE for k, f in (keys or {}).items()}
    if keep is not None:
        flat = pts.reshape(-1, 3)
        moved.update(mouth_keys(flat, np.full(len(flat), keep)))
    part.add(pts + CENTRE, faces, mat, colour, uvs, keys=moved, ref=CENTRE, tile=(.5, 1.5))


def brows(part, q):
    for k in (-1, 1):
        t = np.linspace(0, 1, q["brow"])
        x = k * (.034 + .128 * t)
        z = .0865 + .0085 * np.sin(np.pi * np.clip(t * .92, 0, 1)) - .009 * t ** 2
        half = pchip([0, .08, .35, .75, 1], [.0105, .0150, .0158, .0110, .002], t)
        height = pchip([0, .1, .6, 1], [.006, .0105, .0095, .004], t)
        inner = (1 - t) ** 1.3
        moves = {
            "brow_up": (0 * t, .021 + .004 * np.sin(np.pi * t)),
            "brow_down": (-k * .007 * inner, -.017 * inner - .003),
            "brow_worry": (-k * .003 * inner, .019 * inner - .007 * t),
            "brow_left": (0 * t, (.024 if k > 0 else -.005) + 0 * t),
        }
        strip(part, x, z, half, height, "hair", DARK_HAIR, keys=moves)


def moustache(part, q):
    t = np.linspace(-1, 1, q["moustache"])
    a = np.abs(t)
    x = .081 * t
    z = -.1055 + .0035 * smooth(0, .25, a) - .027 * smooth(.35, 1.05, a) ** 1.25
    half = pchip([0, .1, .35, .7, 1], [.0070, .0096, .0115, .0098, .0022], a)
    height = pchip([0, .12, .4, .8, 1], [.0060, .0100, .0118, .0090, .0030], a)
    strip(part, x, z, half, height, "hair", DARK_HAIR, keep=1)


def meridian(theta, length):
    """Height reached after travelling a distance down the head from its middle at one angle."""
    tau = np.linspace(0, np.pi / 2, 240)
    z = -DOWN * np.sin(tau)
    p = by_angle(theta, z, raw=True)
    run = np.concatenate([[0], np.cumsum(np.linalg.norm(np.diff(p, axis=0), axis=1))])
    return np.interp(length, run, z)


def beard(part, q):
    """From sideburn to sideburn over the jaw, deepest at the chin, thinning out to nothing at its edges."""
    turn = np.array([0, 16, 30, 44, 57, 68, 76, 80.5, 83])
    down = np.array([.231, .229, .218, .198, .168, .124, .064, .000, -.064])
    width = np.array([.056, .053, .049, .046, .041, .034, .026, .0200, .0170])
    run = np.concatenate([[0], np.cumsum(np.hypot(np.radians(np.diff(turn)) * .21, np.diff(down)))])
    s = np.linspace(-1, 1, q["beard"])
    a = np.abs(s) * run[-1]
    th, dn, hw = np.sign(s) * pchip(run, turn, a), pchip(run, down, a), pchip(run, width, a)
    arc = np.gradient(np.radians(th)) * .21
    fall = np.gradient(dn)
    ln = np.hypot(arc, fall)
    na, nd = -fall / ln, arc / ln
    t = np.linspace(-1, 1, q["beard_rows"])
    pts = np.zeros((len(s), len(t), 3))
    for i in range(len(s)):
        ang = np.radians(th[i]) + na[i] * hw[i] * t / .21
        dist = dn[i] + nd[i] * hw[i] * t
        z = np.array([meridian(g, max(d, 0)) if d >= 0 else -d for g, d in zip(ang, dist)])
        pts[i] = by_angle(ang, z)
    curl = .0012 * np.sin(np.arange(len(s))[:, None] * 2.4 + t * 3) * (1 - t ** 2)
    rise = .0125 * (1 - t ** 2) ** .75 - .0016 + curl
    p = lift(pts, np.broadcast_to(rise, pts.shape[:2])).reshape(-1, 3)
    faces, uvs = grid(len(s), len(t), closed=False)
    edge = np.tile(np.abs(t) ** 5, len(s))[:, None] * .8
    colour = srgb(DARK_HAIR) * (1 - edge) + srgb("#4a3126") * edge  # melts into the stubble painted on the skin
    part.add(p + CENTRE, faces, "hair", colour, uvs, keys=mouth_keys(p, np.full(len(p), -1)), ref=CENTRE, tile=(9, .6), turn=True)


def teeth_and_tongue(part, q):
    n = 13
    x = np.linspace(-.043, .043, n)
    top, low = MOUTH_Z + .013, MOUTH_Z - .0035
    rows = []
    for z, back in ((top, .013), (low + .002, .0115), (low, .0135), (low + .002, .020)):
        p = by_face(x, np.full(n, MOUTH_Z))
        p[:, 1] += back + 3.2 * x ** 2
        p[:, 2] = z + .9 * x ** 2
        rows.append(p)
    p = np.concatenate(rows)
    faces, uvs = grid(4, n, closed=False)
    part.add(p + CENTRE, faces, "gloss", "#f4efe6", uvs, ref=CENTRE + [0, 0, MOUTH_Z + .02])

    a, e = np.meshgrid(np.linspace(0, 2 * np.pi, 12, endpoint=False), np.linspace(-1.35, 1.35, 7))
    base = by_face(0, MOUTH_Z) + [0, .036, -.013]
    p = np.stack([.027 * np.cos(e) * np.cos(a), .022 * np.cos(e) * np.sin(a), .010 * np.sin(e)], -1).reshape(-1, 3) + base
    faces, uvs = grid(7, 12)
    drop = lambda k: p + CENTRE - [0, 0, k]
    part.add(p + CENTRE, faces, "gloss", "#a8433f", uvs,
             keys={"aa": drop(.022), "oh": drop(.012), "grin": drop(.008), "ee": drop(.004)})


def ears(part, q):
    for k in (-1, 1):
        rows, cols = q["ear"]
        rho = np.linspace(0, 1, rows)
        a = np.linspace(0, 2 * np.pi, cols, endpoint=False)
        R, A = np.meshgrid(rho, a, indexing="ij")
        lobe = 1 - .24 * smooth(.2, 1, -np.sin(A))
        u, w = .031 * R * np.cos(A) * lobe, .054 * R * np.sin(A)
        bowl = -.013 * np.exp(-((R / .55) ** 2)) + .007 * np.exp(-(((R - .8) / .14) ** 2)) - .010 * smooth(.86, 1, R)
        ridge = .004 * np.exp(-(((R - .45) / .1) ** 2)) * smooth(-.6, .4, np.cos(A - 2.7))
        out = .024 + bowl + ridge
        # A second layer closes the back of the ear.
        front = np.stack([out, u, w], -1)
        back = np.stack([.004 + .006 * (1 - R ** 2) * 0 - .008 * (1 - R), u * .82, w * .84], -1)[::-1]
        p = np.concatenate([front, back[:-1] if rows > 1 else back]).reshape(-1, 3)
        yaw, tilt = .42, .16
        p = p @ np.array([[np.cos(yaw), np.sin(yaw), 0], [-np.sin(yaw), np.cos(yaw), 0], [0, 0, 1]])
        p = p @ np.array([[1, 0, 0], [0, np.cos(tilt), np.sin(tilt)], [0, -np.sin(tilt), np.cos(tilt)]])
        p = p * [k, 1, 1] + [k * .222, .018, -.022]
        n = 2 * rows - 1
        faces, uvs = grid(n, cols)
        shade = np.concatenate([np.repeat(1 - .30 * np.exp(-((rho / .5) ** 2)), cols), np.ones((rows - 1) * cols)])
        colour = (srgb(SKIN) * .55 + srgb("#c26f52") * .45)[None] * shade[:, None]
        part.add(p + CENTRE, faces, "skin", colour, uvs, ref=CENTRE + [k * .19, .03, -.022])


def eyes(part, q):
    rows, cols = q["eye"]
    for k, tag in ((-1, "R"), (1, "L")):
        c = EYE * [k, 1, 1]
        # The front of the ball. Texture coordinates are a flat projection, so the iris stays round.
        a = np.linspace(0, 2 * np.pi, cols, endpoint=False)
        e = np.linspace(.06, 1.75, rows)
        E, A = np.meshgrid(e, a, indexing="ij")
        d = np.stack([np.sin(E) * np.cos(A), -np.cos(E), np.sin(E) * np.sin(A)], -1).reshape(-1, 3)
        verts = np.vstack([d * EYE_R, [0, -EYE_R, 0]])
        out = np.radians(5.5) * k
        gaze = np.vstack([d, [0, -1, 0]])
        flat = .5 + .5 * np.stack([gaze[:, 0] * np.cos(out) + gaze[:, 1] * np.sin(out), gaze[:, 2]], -1)
        faces, _ = grid(rows, cols)
        f1, _ = fan(rows * cols, 0, cols)
        faces += f1
        uvs = [tuple((float(flat[i, 0]), float(flat[i, 1])) for i in f) for f in faces]
        part.add(verts + c + CENTRE, faces, "eye", "#ffffff", uvs, weights="eye." + tag, ref=c + CENTRE)
        lid(part, c, k, tag, q)


def lid(part, c, k, tag, q):
    """Upper and lower lids are visors on the eyeball, so a blink is a rotation and never clips."""
    n = q["lid"]
    t = np.linspace(.06, np.pi - .06, n)
    tone = srgb("#a56a4c")

    def arc(radius, angle):
        """Half circle over the ball, hinged on the line through both corners."""
        angle = np.broadcast_to(angle, n)
        return np.stack([-np.cos(t) * radius, -np.sin(t) * np.cos(angle) * radius, np.sin(t) * np.sin(angle) * radius], -1)

    for upper in (True, False):
        bone = ("lid_up." if upper else "lid_lo.") + tag
        s = 1 if upper else -1
        edge = np.radians(38 if upper else 31)
        rest = edge + np.radians(3.0) * (np.cos(t) * k if upper else 0)
        lip = EYE_R + .0045
        rows = [arc(EYE_R + .0006, s * rest)]
        rows += [arc(lip, s * (rest + np.radians(1.5)))]
        rows += [arc(lip + .0006, s * (rest + np.radians(v))) for v in (12, 28, 46, 66, 88)]
        p = np.concatenate(rows)
        faces, uvs = grid(len(rows), n, closed=False)
        part.add(p + c + CENTRE, faces, "skin", tone, uvs, weights=bone, ref=c + CENTRE)
        # Lash line: heavier above, and heavier towards the outer corner.
        path = arc(EYE_R + .0042, s * (rest - np.radians(.6)))
        outer = np.clip(-np.cos(t) * k * .5 + .5, 0, 1)
        r = (.0021 + .0026 * outer) if upper else np.full(n, .0011)
        r = r * np.sin(t) ** .35
        cols = 6
        _, sd, nm = frames(path)
        g = np.linspace(0, 2 * np.pi, cols, endpoint=False)
        ring = path[:, None] + (sd[:, None] * np.cos(g)[None, :, None] + nm[:, None] * np.sin(g)[None, :, None]) * r[:, None, None]
        faces, uvs = grid(n, cols)
        part.add(ring + c + CENTRE, faces, "hair", "#120c0a" if upper else "#5d382a", uvs, weights=bone, ref=path.mean(0) + c + CENTRE)


# ---------------------------------------------------------------- hair

def way(theta, elevation):
    """Direction from the middle of the head, in degrees."""
    t, e = np.radians(theta), np.radians(elevation)
    return np.stack([np.sin(t) * np.cos(e), -np.cos(t) * np.cos(e), np.sin(e) * np.ones_like(t)], -1)


def hairline(theta):
    """Height where hair begins, by angle round the head."""
    a = np.abs(theta)
    return pchip([0, 28, 46, 58, 66, 73, 80, 90, 97, 108, 118, 128, 145, 180],
                 [.158, .156, .146, .112, .070, .030, .002, .000, .046, .036, -.040, -.105, -.142, -.150], a)


def hair_cap(part, q):
    cols, rows = q["cap"]
    th = np.linspace(-180, 180, cols, endpoint=False)
    line = by_angle(np.radians(th), hairline(th))
    low = np.degrees(np.arcsin(unit(line)[:, 2]))
    t = np.linspace(0, 1, rows)
    pts = np.zeros((rows, cols, 3))
    for i, k in enumerate(t):
        el = 86 + (low - 86) * k
        d = way(th, el)
        p = by_direction(d)
        z = p[:, 2]
        thick = .013 + .026 * smooth(.06, .20, z) + .006 * smooth(90, 160, np.abs(th))
        rise = thick * (1 - k ** 7) - .003 * smooth(.9, 1, k)
        rise = rise + .0014 * np.sin(np.radians(th) * 26 + k * 9) * (1 - k ** 6)
        pts[i] = lift(p, rise)
    top = lift(by_direction(way(np.array([0.0]), np.array([90.0]))), np.array([.037]))
    verts = np.vstack([pts.reshape(-1, 3), top])
    faces, uvs = grid(rows, cols)
    f1, u1 = fan(rows * cols, 0, cols)
    part.add(verts + CENTRE, faces + f1, "hair", srgb(DARK_HAIR) * .8, uvs + u1, ref=CENTRE, tile=(9, 1))


def lock(part, start, end, bend, width, thick, h, seg, tone, twist=0.0, wave=0.0):
    """One tapering lock lying over the scalp from start to end, both as (angle, elevation)."""
    t = np.linspace(0, 1, seg)
    d0, d1 = way(*map(np.array, map(float, start))), way(*map(np.array, map(float, end)))
    mid = unit(d0 + d1) + np.asarray(bend, float)
    d = unit((1 - t)[:, None] ** 2 * d0 + (2 * t * (1 - t))[:, None] * mid + t[:, None] ** 2 * d1)
    base, nrm = by_direction(d), normal_dir(d)
    path = base + nrm * pchip([0, .45, 1], h, t)[:, None]
    tan = unit(np.gradient(path, axis=0))
    side = unit(np.cross(tan, nrm))
    path = path + side * (wave * np.sin(t * np.pi * 1.6))[:, None]
    ang = twist * t
    side, up = side * np.cos(ang)[:, None] + nrm * np.sin(ang)[:, None], nrm * np.cos(ang)[:, None] - side * np.sin(ang)[:, None]
    w = width * pchip([0, .25, .6, .88, 1], [.55, 1, .92, .48, .03], t)
    k = thick * pchip([0, .3, .75, 1], [.6, 1, .7, .05], t)
    section = [(1, 0), (.55, .75), (0, 1), (-.55, .75), (-1, 0), (0, -.55)]
    pts = np.stack([path + side * (w * a)[:, None] + up * (k * b)[:, None] for a, b in section], 1)
    faces, uvs = grid(seg, len(section))
    n = seg * len(section)
    verts = np.vstack([pts.reshape(-1, 3), path[0] - tan[0] * .004, path[-1] + tan[-1] * .004])
    f1, u1 = fan(n, 0, len(section))
    f2, u2 = fan(n + 1, n - len(section), len(section))
    part.add(verts + CENTRE, faces + f1 + f2, "hair", srgb(DARK_HAIR) * tone, uvs + u1 + u2, tile=(.8, 1))


def hair(part, q):
    hair_cap(part, q)
    rng = np.random.default_rng(7)
    seg = q["lock"]
    jitter = lambda s: float(rng.normal(0, s))
    tone = lambda: float(rng.uniform(.75, 1.75))

    # Back and sides, laid like tiles from the neck upwards so each row covers the roots below it.
    for row, (root, tip, w, lift_) in enumerate(((22, -20, .034, .008), (46, -2, .036, .012), (68, 16, .038, .016), (84, 34, .042, .021))):
        n = q["back"] - (row == 3)
        for i in range(n):
            u = (i + .5 * (row % 2)) / (n - 1 + .5 * (row % 2))
            wide = (118, 124, 100, 84)[row]
            th = wide + (360 - 2 * wide) * u
            sag = 8 * np.cos(np.pi * u) ** 2 * (row < 2)
            s = (180 + (th - 180) * (.94 if row < 3 else .8) + jitter(4), root + jitter(5))
            e = (th + jitter(6) - 9, tip + sag + jitter(7))
            lock(part, s, e, np.array([.02, .14, .03]), w * rng.uniform(.75, 1.25), .013, (.016, .021 + lift_, .010), seg, tone(),
                 twist=jitter(.16), wave=jitter(.012))

    # The sweep: roots run from his left temple over the crown, tips fall into a fringe that drops to his right.
    a = [0, .16, .32, .48, .64, .80, 1]
    root_t, root_e = [46, 62, 84, 116, 150, 182, 214], [47, 58, 67, 74, 78, 77, 70]
    tip_t, tip_e = [30, 8, -12, -30, -47, -66, -92], [41, 37, 33.5, 30.5, 28, 23, 18]
    for layer, (count, lift_, w) in enumerate(((q["sweep"], .010, .046), (q["sweep"] - 1, .024, .040), (q["sweep"] - 3, .036, .034))):
        for i in range(count):
            u = (i + .5 * (layer % 2)) / (count - 1 + .5 * (layer % 2))
            s = (np.interp(u, a, root_t) + jitter(4), np.interp(u, a, root_e) + jitter(2))
            e = (np.interp(u, a, tip_t) + layer * 5 + jitter(3), np.interp(u, a, tip_e) + layer * 5.5 + jitter(1.6))
            bend = np.array([.10, -.16 + .12 * u, .20]) * (1 - layer * .10)
            lock(part, s, e, bend, w * rng.uniform(.85, 1.15), .017, (.018 + lift_ * .6, .034 + lift_, .010 + lift_ * .35),
                 seg, tone(), twist=jitter(.12), wave=jitter(.006))
    # Curls standing up on his left, as in the portrait.
    for i in range(q["curls"]):
        u = i / max(q["curls"] - 1, 1)
        s = (50 + 66 * u + jitter(5), 56 + jitter(5))
        e = (50 + 70 * u + jitter(8), 27 + 9 * np.sin(np.pi * u) + jitter(4))
        lock(part, s, e, np.array([.22, .02, .12]), .033, .016, (.022, .050, .026), seg, tone(), twist=jitter(.45), wave=jitter(.012))
    # A few loose tips break up the fringe.
    for s, e in (((20, 50), (-3, 34)), ((-6, 52), (-34, 26)), ((-24, 48), (-56, 23)), ((34, 50), (18, 38))):
        lock(part, s, e, np.array([.02, -.12, .10]), .020, .010, (.040, .038, .012), seg, tone(), wave=jitter(.01))


QUALITY = {
    "high": dict(around=64, blend=[.16, .36, .58, .8], angles=[27, 31, 35, 39, 43, 47, 51, 55, 59, 64, 70, 77, 86, 97, 110, 125, 142, 160],
                 brow=12, moustache=23, beard=58, beard_rows=8, ear=(7, 16), eye=(9, 24), lid=17, cap=(56, 13), lock=8,
                 sweep=13, curls=9, back=14),
    "low": dict(around=36, blend=[.3, .65], angles=[27, 34, 41, 48, 55, 64, 78, 98, 125, 155],
                brow=6, moustache=13, beard=30, beard_rows=5, ear=(5, 10), eye=(6, 14), lid=9, cap=(30, 8), lock=5,
                sweep=9, curls=5, back=8),
}


def build(quality="high"):
    """Two meshes: the face, which changes shape, and everything on the head that does not."""
    q = QUALITY[quality]
    face, head = Part("Face"), Part("Head")
    skin(face, q)
    brows(face, q)
    moustache(face, q)
    beard(face, q)
    teeth_and_tongue(face, q)
    ears(head, q)
    eyes(head, q)
    hair(head, q)
    return face, head
