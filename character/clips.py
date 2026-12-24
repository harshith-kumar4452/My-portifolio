"""Everything Mini Harshith can do. Each clip is a function of time from 0 to 1 that returns a pose."""
import numpy as np

from geo import pchip, smooth
from rig import Pose

TAU = 2 * np.pi
sin = lambda t, n=1, p=0.: float(np.sin(TAU * (n * t + p)))
cos = lambda t, n=1, p=0.: float(np.cos(TAU * (n * t + p)))


def at(t, *points):
    """Value on a smooth line through (time, value) points."""
    xs, ys = zip(*points)
    return float(pchip(xs, ys, t))


def feet(p, spread=.004, turn=7):
    for k in (1, -1):
        p.foot(k, x=k * spread, turn=k * turn, knee=4)
    return p


def relaxed(p, breath=0., k=(1, -1)):
    for side in k:
        p.turn("shoulder." + ("L" if side > 0 else "R"), tip=-side * 1.2 * breath)
        p.arm(side, swing=4 + breath, out=21 + breath, twist=-14, bend=20 + 1.5 * breath, hand=(6, 0, 0)).grip(side, .22, .30, .25)
    return p


def idle(t):
    b = sin(t, 2)
    p = Pose().move("hips", x=.007 * sin(t), z=-.007 - .0025 * b)
    p.turn("hips", tip=.8 * sin(t)).turn("spine", pitch=1 + .5 * b, tip=-.6 * sin(t)).turn("chest", pitch=-1.2 - 1.1 * b)
    p.turn("neck", pitch=.8 * b).turn("head", pitch=.3 * b, tip=1.2 * sin(t, 1, .1), turn=1.5 * sin(t, 1, .3))
    return relaxed(feet(p), b)


def _stride(p, k, u, reach, plant, lift, roll):
    """One foot through a step. u runs 0..1 from landing; plant is the share of time on the ground."""
    u = u % 1
    if u < plant:
        v = u / plant
        y, z = -reach + 2 * reach * v, 0.
        pitch = -roll * .55 * (1 - smooth(0, .22, v)) + roll * smooth(.58, 1, v)
    else:
        v = (u - plant) / (1 - plant)
        y = reach - 2 * reach * float(smooth(0, 1, v))
        z = lift * np.sin(np.pi * v) ** 1.2
        pitch = roll * (1 - smooth(0, .55, v)) * 1.25 - roll * .55 * smooth(.6, 1, v)
    p.foot(k, y=y, z=z, pitch=float(pitch), turn=k * 3)


def _gait(t, reach, plant, lift, roll, lean, bob, swing, bend, drop):
    p = Pose().move("hips", z=-drop + bob * cos(t, 2, .12), x=.010 * sin(t, 1, .05))
    p.turn("hips", pitch=lean * .4, tip=2.5 * sin(t), turn=7 * cos(t))
    p.turn("spine", pitch=lean * .4, turn=-6 * cos(t)).turn("chest", pitch=lean * .2, tip=-1.5 * sin(t), turn=-8 * cos(t))
    p.turn("neck", pitch=-lean * .4).turn("head", pitch=-lean * .4, turn=5 * cos(t))
    _stride(p, 1, t, reach, plant, lift, roll)
    _stride(p, -1, t + .5, reach, plant, lift, roll)
    for k in (1, -1):
        s = -k * cos(t, 1, .02)
        p.arm(k, swing=swing * s + 4, out=19, twist=-12 - 10 * (bend > 50), bend=bend + 14 * s, hand=(4, 0, 0)).grip(k, .35, .45, .4)
    return p


def walk(t):
    return _gait(t, .125, .56, .055, 26, 3, .009, 27, 26, .018)


def run(t):
    p = _gait(t, .185, .38, .150, 44, 15, .022, 46, 88, .030)
    for k in (1, -1):
        p.grip(k, .8, .85, .7)
    return p


def jump(t):
    crouch = at(t, (0, 0), (.20, 1), (.32, -.15), (.68, -.1), (.80, .8), (1, 0))
    up = .30 * float(np.clip(np.sin(np.pi * np.clip((t - .27) / .45, 0, 1)), 0, 1)) ** .85
    air = float(smooth(.27, .36, t) * smooth(.72, .62, t))
    p = Pose().move("root", z=up).move("hips", z=-.010 - .115 * crouch, y=.030 * max(crouch, 0))
    p.turn("hips", pitch=16 * max(crouch, 0)).turn("spine", pitch=10 * crouch).turn("chest", pitch=6 * crouch - 6 * air)
    p.turn("head", pitch=-18 * max(crouch, 0) - 5 * air)
    for k in (1, -1):
        p.foot(k, x=k * (.004 - .03 * air), y=.05 * air * (1 if k > 0 else .3), z=.075 * air * (1 if k > 0 else .45), pitch=28 * air, turn=k * 6, knee=6 * air)
        p.arm(k, swing=-38 * max(crouch, 0) + 10 * air, out=22 + 105 * air, twist=-10, bend=22 + 26 * air).grip(k, .2 + .7 * air, .3 + .6 * air, .3 + .5 * air)
    return p


def fly(t):
    """One arm ahead, body stretched out behind."""
    b = sin(t)
    p = Pose().move("hips", z=.02 * b)
    p.turn("hips", pitch=58 + 2 * b, tip=2 * sin(t, 1, .2)).turn("spine", pitch=-7).turn("chest", pitch=-10 + 1.5 * b)
    p.turn("neck", pitch=-14).turn("head", pitch=-24 - 1.5 * b)
    p.arm(-1, swing=142 + 2 * b, out=6, twist=-20, bend=10).grip(-1, 1, 1, 1)
    p.arm(1, swing=-22 + 3 * b, out=24, twist=-10, bend=30).grip(1, .7, .8, .6)
    p.leg(1, swing=-8 + 7 * sin(t, 2), out=4, bend=14 + 6 * sin(t, 2, .2), foot=38)
    p.leg(-1, swing=2 - 7 * sin(t, 2), out=4, bend=30 - 6 * sin(t, 2, .2), foot=38)
    return p


def hover(t):
    b = sin(t)
    p = Pose().move("hips", z=.022 * b).turn("hips", pitch=4, tip=1.5 * cos(t)).turn("chest", pitch=-4 - b).turn("head", pitch=-2 + b, tip=-1.5 * cos(t))
    for k in (1, -1):
        p.arm(k, swing=6, out=42 + 5 * sin(t, 1, .25), twist=-8, bend=30 - 4 * b, hand=(-6, -8 * b, 0)).grip(k, .12, .2, .15)
    p.leg(1, swing=12 + 3 * b, out=5, bend=22 + 5 * b, foot=30)
    p.leg(-1, swing=30 + 3 * b, out=5, bend=62 - 5 * b, foot=26)
    return p


def land(t):
    height = .26 * float(smooth(.30, 0, t))
    squash = at(t, (0, 0), (.28, .1), (.46, 1), (.70, .35), (1, 0))
    air = float(smooth(.32, .10, t))
    p = Pose().move("root", z=height).move("hips", z=-.007 - .12 * squash, y=.03 * squash)
    p.turn("hips", pitch=16 * squash + 4 * air).turn("spine", pitch=10 * squash).turn("chest", pitch=6 * squash)
    p.turn("head", pitch=-20 * squash)
    for k in (1, -1):
        p.foot(k, x=k * .012 * squash + k * .004, z=.03 * air * (k > 0), pitch=26 * air, turn=k * 7, knee=5 * squash)
        p.arm(k, swing=4 + 14 * squash, out=21 + 30 * squash + 22 * air, twist=-14, bend=20 + 10 * squash).grip(k, .2, .28, .24)
    return p


def _raise(t, start=.0, end=1., ease=.16):
    """0..1..0 envelope for a gesture that starts and finishes at rest."""
    return float(smooth(start, start + ease, t) * smooth(end, end - ease, t))


def _blend(p, k, pose_arm, amount):
    """Fade an arm between hanging and a gesture, joint by joint."""
    from mathutils import Matrix
    s = "L" if k > 0 else "R"
    a, b = Pose(), Pose()
    a.R, a.T, b.R, b.T = dict(p.R), dict(p.T), dict(p.R), dict(p.T)
    relaxed(a, 0, (k,))
    pose_arm(b)
    for bone in [n for n in set(a.R) | set(b.R) if n.endswith("." + s) and not n.startswith(("thigh", "shin", "foot", "toe"))]:
        q0 = Matrix(a.R.get(bone, np.eye(3)).tolist()).to_quaternion()
        q1 = Matrix(b.R.get(bone, np.eye(3)).tolist()).to_quaternion()
        p.R[bone] = np.array(q0.slerp(q1, amount).to_matrix())
    return p


def _standing(t, sway=1.):
    p = Pose().move("hips", x=.006 * sway * sin(t), z=-.008).turn("hips", tip=.7 * sway * sin(t))
    return p


def wave(t):
    e, w = _raise(t), sin(t, 4)
    p = _standing(t).turn("spine", tip=2.5 * e).turn("chest", pitch=-2 * e, tip=3 * e, turn=-3 * e).turn("head", tip=-6 * e, turn=2 * e, pitch=-2 * e)
    feet(p)
    relaxed(p, 0, (1,))
    return _blend(p, -1, lambda q: q.hand(-1, (-.330 - .022 * w, -.075, 1.215), (-.10 - .42 * w, -.08, 1), (.05, -1, -.05), (-.55, .25, -1)).grip(-1, -.04, -.02, -.0), e)


def _point(t, k):
    b = sin(t)
    p = _standing(t).turn("spine", turn=k * 5).turn("chest", tip=-k * 2, turn=k * 8, pitch=-2).turn("head", turn=k * 14, tip=k * 3 + b)
    feet(p)
    relaxed(p, 0, (-k,))
    return p.hand(k, (k * .405, -.145, 1.075 + .008 * b), (k, -.38, .10), (0, -.25, -1), (k * .2, .5, -1)).grip(k, 0, .95, .8)


def point_left(t):
    return _point(t, 1)


def point_right(t):
    return _point(t, -1)


def present(t):
    b = sin(t)
    p = _standing(t).turn("chest", pitch=-3, turn=5).turn("head", turn=8, tip=3 + b)
    feet(p)
    relaxed(p, 0, (-1,))
    return p.hand(1, (.335, -.205, .985 + .010 * b), (.80, -.55, .22), (-.15, -.30, 1), (.4, .5, -1)).grip(1, .06, .12, .0)


def thumbs(t):
    e, pop = _raise(t), at(t, (0, 0), (.20, 0), (.30, 1), (.42, 0), (.55, .5), (.68, 0), (1, 0))
    p = _standing(t).turn("chest", pitch=-2 * e, turn=5 * e).turn("head", tip=5 * e, pitch=5 * pop * e)
    feet(p)
    relaxed(p, 0, (1,))
    return _blend(p, -1, lambda q: q.hand(-1, (-.150, -.265 - .02 * pop, 1.035 + .015 * pop), (.42, -.9, .06), (1, .42, 0), (-.8, .4, -.7)).grip(-1, 1, 1, -1), e)


def think(t):
    b = sin(t)
    p = _standing(t).turn("spine", pitch=2).turn("chest", pitch=1, turn=-3).turn("neck", pitch=2).turn("head", tip=7 + b, turn=6 + 3 * sin(t, 1, .2), pitch=-3)
    feet(p)
    p.hand(1, (-.045, -.200, .885), (-1, -.10, .12), (0, 1, -.1), (.8, .2, -.8)).grip(1, .35, .4, .3)
    return p.hand(-1, (-.118, -.238, 1.075 + .003 * b), (.42, -.05, .9), (.55, .8, -.1), (-.55, -.10, -1)).grip(-1, .30, .92, .35)


def listen(t):
    b = sin(t)
    p = _standing(t).turn("spine", pitch=3, tip=-2).turn("chest", pitch=2, tip=-3).turn("head", tip=-9 + b, turn=9, pitch=2 + b)
    feet(p)
    relaxed(p, 0, (1,))
    return p.hand(-1, (-.318, -.045, 1.255), (.30, .12, .94), (.35, -.95, .05), (-.6, .2, -1)).grip(-1, .18, .22, .1)


def talk(t):
    a, b = sin(t, 2), sin(t, 3, .2)
    p = _standing(t).turn("spine", turn=2 * sin(t)).turn("chest", pitch=-1 + a * .8, turn=4 * sin(t, 1, .1)).turn("head", pitch=2.2 * b, tip=2.5 * sin(t, 1, .4), turn=3 * sin(t, 2, .3))
    feet(p)
    p.hand(-1, (-.205 - .02 * a, -.215, .955 + .035 * a), (-.10, -.75, .55 + .2 * a), (.55, .25, .75), (-.8, .5, -.8)).grip(-1, .10, .22 + .1 * a, .05)
    return p.hand(1, (.195 + .02 * b, -.205, .905 + .028 * b), (.05, -.85, .40 + .2 * b), (-.6, .15, .8), (.8, .5, -.8)).grip(1, .15, .28, .1)


def celebrate(t):
    u = (t * 2) % 1
    up = .15 * float(np.sin(np.pi * np.clip((u - .22) / .60, 0, 1)))
    squash = at(u, (0, .75), (.12, 1), (.28, 0), (.80, 0), (.90, .55), (1, .75))
    air = min(up / .10, 1)
    p = Pose().move("root", z=up).move("hips", z=-.010 - .060 * squash).turn("hips", pitch=7 * squash).turn("chest", pitch=-7 * air).turn("head", pitch=-9 * air - 5 * squash, tip=4 * sin(t))
    for k in (1, -1):
        p.foot(k, x=k * .02, y=.05 * air, z=.055 * air, pitch=26 * air, turn=k * 9, knee=8)
        pump = .5 + .5 * k * sin(t, 2)
        p.hand(k, (k * (.300 + .02 * air), -.070, 1.185 + .050 * air + .02 * pump), (-k * .12, -.12, 1), (-k * .5, -1, 0), (k, .2, -.7)).grip(k, 1, 1, 1)
    return p


def dance(t):
    beat = abs(sin(t, 2))                       # four bounces a loop
    s, c = sin(t), cos(t)
    p = Pose().move("hips", x=.048 * s, z=-.050 + .030 * beat).turn("hips", tip=7 * s, turn=-9 * s)
    p.turn("spine", tip=-5 * s, pitch=3).turn("chest", tip=-6 * s, turn=13 * s, pitch=-2 + 3 * beat).turn("head", tip=7 * s, pitch=6 * beat - 3, turn=-5 * s)
    for k in (1, -1):
        free = max(-k * s, 0) ** 1.4
        p.foot(k, x=k * .045, z=.045 * free, pitch=20 * free, turn=k * 12, knee=10)
        a = k * s
        p.hand(k, (k * (.265 + .045 * a), -.170 - .03 * c, 1.010 + .165 * a), (-k * .35, -.35, .8), (-k * .75, .1, -.2), (k, .35, -.6)).grip(k, .85, .9, .75)
    return p


def stretch(t):
    e, side = _raise(t, 0, 1, .22), sin(np.clip((t - .25) / .5, 0, 1)) * float(smooth(.2, .3, t) * smooth(.8, .7, t))
    p = Pose().move("hips", z=-.008 + .012 * e, x=-.02 * side).turn("spine", pitch=-5 * e, tip=9 * side).turn("chest", pitch=-9 * e, tip=10 * side).turn("head", pitch=-9 * e, tip=-6 * side)
    for k in (1, -1):
        p.foot(k, x=k * .004, turn=k * 7, pitch=10 * e * (1 - abs(side)))
        p.arm(k, swing=4 + 8 * e, out=21 + 112 * e, twist=-14 + 6 * e, bend=20 - 6 * e, hand=(6, -14 * e, 0)).grip(k, .22 + .5 * e, .30 + .5 * e, .25 + .4 * e)
    return p


SEAT = -.538  # brings the seat of his trousers to the origin, so he can sit on any edge


def _seated(t, lean=0.):
    p = Pose().move("hips", z=SEAT, y=.02).turn("hips", pitch=-4 + lean).turn("spine", pitch=5 + lean).turn("chest", pitch=2)
    return p


def sit(t):
    b = sin(t, 2)
    p = _seated(t).turn("chest", pitch=-.8 * b).turn("head", pitch=-2 + .6 * b, tip=3 * sin(t), turn=5 * sin(t, 1, .2))
    p.leg(1, swing=82, out=5, bend=76 + 15 * sin(t), foot=6)
    p.leg(-1, swing=82, out=5, bend=76 - 15 * sin(t), foot=6)
    for k in (1, -1):
        p.hand(k, (k * .232, .035, .100), (k * .35, -.55, -.80), (0, -.55, -1), (k, 1, .2)).grip(k, .1, .12, .1)
    return p


def laptop(t):
    p = _seated(t, 3).turn("chest", pitch=4 + .6 * sin(t)).turn("neck", pitch=5).turn("head", pitch=9 + sin(t), turn=3 * sin(t, 1, .3))
    p.leg(1, swing=84, out=4, bend=80 + 4 * sin(t), foot=6)
    p.leg(-1, swing=84, out=4, bend=80 - 4 * sin(t), foot=6)
    p.move("laptop", y=.010, z=-.452).turn("laptop", pitch=3).turn("laptop_lid", pitch=16)
    for k in (1, -1):
        tap = max(sin(t, 6, .25 * k), 0)
        p.hand(k, (k * .080, -.180, .188 + .006 * tap), (-k * .18, -1, -.22), (0, .2, -1), (k, .4, -.2)).grip(k, .22 + .16 * tap, .30 + .14 * (1 - tap), .25)
    return p


def dribble(t):
    """A jog with the ball kept close. The ball turns exactly twice, so the loop is seamless."""
    p = _gait(t, .150, .42, .105, 34, 10, .018, 34, 70, .030)
    p.turn("head", pitch=9)
    ahead = -.045 - .060 * abs(sin(t, 1, .08))
    return p.move("ball", y=ahead, x=.030 * sin(t, 1, .1), z=.004 * abs(sin(t, 2))).turn("ball", pitch=720 * t)


def kick(t):
    """Wind up, strike at 0.42, follow through. The ball leaves in the direction he faces."""
    back = at(t, (0, 0), (.24, 1), (.42, -.75), (.56, -1), (.78, -.2), (1, 0))
    lift = at(t, (0, 0), (.22, .75), (.41, .06), (.56, 1), (.78, .3), (1, 0))
    p = Pose().move("hips", z=-.020 - .012 * abs(back), y=-.03 * lift, x=.030 * _raise(t)).turn("hips", pitch=-6 * -back, turn=14 * back)
    p.turn("spine", pitch=7 - 3 * back, turn=-9 * back).turn("chest", turn=-13 * back).turn("head", pitch=6, turn=8 * back)
    p.foot(1, x=.004, turn=7, knee=4)
    p.foot(-1, x=.030 * _raise(t), y=.24 * back, z=.150 * lift, pitch=(42 * max(back, 0) + 24 * max(-back, 0)) * float(smooth(1, .8, t)), turn=-7)
    e = _raise(t)
    p.arm(1, swing=4 - 40 * back * -1 * e, out=21 + 34 * e, twist=-14, bend=24 + 14 * e).grip(1, .3, .4, .3)
    p.arm(-1, swing=4 - 36 * back * e, out=21 + 30 * e, twist=-14, bend=26 + 14 * e).grip(-1, .3, .4, .3)
    f = np.clip((t - .42) / .58, 0, 1)
    return p.move("ball", x=-.085, y=-4.2 * f, z=float(1.5 * f - .9 * f * f)).turn("ball", pitch=float(900 * f))


def juggle(t):
    """Keeps it up, left then right."""
    p = Pose()
    u, k = (t * 2) % 1, 1 if t % 1 < .5 else -1
    top = 4 * u * (1 - u)
    p.move("hips", z=-.024 + .012 * cos(t, 2), x=-.026 * k * float(np.sin(np.pi * ((u + .5) % 1)))).turn("spine", pitch=3).turn("chest", pitch=2, turn=6 * cos(t))
    p.turn("head", pitch=12 - 14 * top)
    for side in (1, -1):
        centre = 0. if side > 0 else .5
        d = min(abs(t - centre), 1 - abs(t - centre))
        hit = float(smooth(.20, 0, d))
        p.foot(side, x=-side * .035 * hit + side * .004, y=-.165 * hit, z=.175 * hit, pitch=-10 * hit, turn=side * 7, knee=2)
        p.arm(side, swing=8 + 10 * hit, out=40 + 8 * top, twist=-12, bend=36).grip(side, .2, .3, .2)
    side_x = .055 * cos(t)
    return p.move("ball", x=side_x, y=.028, z=.205 + .56 * top).turn("ball", pitch=360 * t)


# name: (function, seconds, loops)
CLIPS = {
    "idle": (idle, 5.0, True), "walk": (walk, .95, True), "run": (run, .62, True), "jump": (jump, 1.2, False),
    "fly": (fly, 1.6, True), "hover": (hover, 2.4, True), "land": (land, .9, False), "wave": (wave, 2.4, False),
    "point_left": (point_left, 2.6, True), "point_right": (point_right, 2.6, True), "present": (present, 2.6, True),
    "thumbs": (thumbs, 2.0, False), "think": (think, 3.6, True), "listen": (listen, 2.8, True), "talk": (talk, 3.4, True),
    "celebrate": (celebrate, 1.5, True), "dance": (dance, 1.9, True), "stretch": (stretch, 3.4, False), "sit": (sit, 3.6, True),
    "laptop": (laptop, 2.8, True), "dribble": (dribble, 1.0, True), "kick": (kick, 1.3, False), "juggle": (juggle, 1.3, True),
}
# Ground speed, in figure units a second, at which the feet do not slide.
SPEED = {"walk": 2 * .125 / (.56 * .95), "run": 2 * .185 / (.38 * .62), "dribble": 2 * 2 * np.pi * .085}
