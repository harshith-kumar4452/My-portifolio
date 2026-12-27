"""Everything Mini Harshith can do. Each clip is a function of time from 0 to 1 that returns a pose.

The list and the ideas are Harshith's. The movements are worked out here by the arm and leg solver in rig.py, so
that feet stay where they are planted, hands reach what they touch, and the ball rolls as far as he walks.
"""
import numpy as np

from maths import about, between, pchip, smooth
from rig import HEAD, HEEL, TOE, Pose, side

TAU = 2 * np.pi
sin = lambda t, n=1, p=0.: float(np.sin(TAU * (n * t + p)))
cos = lambda t, n=1, p=0.: float(np.cos(TAU * (n * t + p)))
BALL = float(HEAD["Football"][2])  # radius


def at(t, *points):
    """Value on a smooth line through (time, value) points."""
    xs, ys = zip(*points)
    return float(pchip(xs, ys, t))


def feet(p, spread=.0, turn=8):
    for k in (1, -1):
        p.foot(k, x=k * spread, turn=k * turn, knee=6)
    return p


def relaxed(p, breath=0., k=(1, -1)):
    for s in k:
        p.turn("Shoulder" + side(s), tip=-s * 1.2 * breath)
        p.arm(s, swing=5 + breath, out=18 + breath, twist=-16, bend=20 + 1.5 * breath, hand=(6, 0, 0)).grip(s, .14, .20, .25)
    return p


def idle(t):
    b = sin(t, 2)
    p = Pose().move("Hips", x=.007 * sin(t), z=-.010 - .0025 * b)
    p.turn("Hips", tip=.8 * sin(t)).turn("Spine", pitch=1 + .5 * b, tip=-.6 * sin(t)).turn("Chest", pitch=-1.2 - 1.1 * b)
    p.turn("Neck", pitch=.8 * b).turn("Head", pitch=.3 * b, tip=1.2 * sin(t, 1, .1), turn=1.5 * sin(t, 1, .3))
    return relaxed(feet(p), b)


# ---------------------------------------------------------------- getting about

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
    p.foot(k, x=-k * .022, y=y, z=z, pitch=float(pitch), turn=k * 3)


def _gait(t, reach, plant, lift, roll, lean, bob, swing, bend, drop):
    p = Pose().move("Hips", z=-drop + bob * cos(t, 2, .12), x=.012 * sin(t, 1, .05))
    p.turn("Hips", pitch=lean * .4, tip=2.5 * sin(t), turn=7 * cos(t))
    p.turn("Spine", pitch=lean * .4, turn=-6 * cos(t)).turn("Chest", pitch=lean * .2, tip=-1.5 * sin(t), turn=-8 * cos(t))
    p.turn("Neck", pitch=-lean * .4).turn("Head", pitch=-lean * .4, turn=5 * cos(t))
    _stride(p, 1, t, reach, plant, lift, roll)
    _stride(p, -1, t + .5, reach, plant, lift, roll)
    for k in (1, -1):
        s = -k * cos(t, 1, .02)
        p.arm(k, swing=swing * s + 4, out=18, twist=-14 - 10 * (bend > 50), bend=bend + 14 * s, hand=(4, 0, 0)).grip(k, .30, .40, .4)
    return p


WALK, RUN, JOG = (.135, .56, .95), (.200, .38, .62), (np.pi * BALL * .42, .42, 1.0)  # reach, share of a step on the ground, seconds


def walk(t):
    return _gait(t, WALK[0], WALK[1], .055, 22, 3, .009, 26, 24, .026)


def run(t):
    p = _gait(t, RUN[0], RUN[1], .160, 40, 14, .022, 44, 84, .046)
    for k in (1, -1):
        p.grip(k, .9, .9, .7)
    return p


def jump(t):
    crouch = at(t, (0, 0), (.20, 1), (.32, -.15), (.68, -.1), (.80, .8), (1, 0))
    up = .30 * float(np.clip(np.sin(np.pi * np.clip((t - .27) / .45, 0, 1)), 0, 1)) ** .85
    air = float(smooth(.27, .36, t) * smooth(.72, .62, t))
    p = Pose().move("Root", z=up).move("Hips", z=-.012 - .125 * crouch, y=.030 * max(crouch, 0))
    p.turn("Hips", pitch=16 * max(crouch, 0)).turn("Spine", pitch=10 * crouch).turn("Chest", pitch=6 * crouch - 6 * air)
    p.turn("Head", pitch=-18 * max(crouch, 0) - 5 * air)
    for k in (1, -1):
        p.foot(k, x=-k * .03 * air, y=.05 * air * (1 if k > 0 else .3), z=.080 * air * (1 if k > 0 else .45), pitch=26 * air, turn=k * 6, knee=6 * air)
        p.arm(k, swing=-38 * max(crouch, 0) + 10 * air, out=19 + 108 * air, twist=-10, bend=20 + 26 * air).grip(k, .2 + .7 * air, .2 + .7 * air, .3 + .5 * air)
    return p


def fly(t):
    """One arm ahead, body stretched out behind."""
    b = sin(t)
    p = Pose().move("Hips", z=.02 * b)
    p.turn("Hips", pitch=56 + 2 * b, tip=2 * sin(t, 1, .2)).turn("Spine", pitch=-6).turn("Chest", pitch=-9 + 1.5 * b)
    p.turn("Neck", pitch=-13).turn("Head", pitch=-22 - 1.5 * b)
    p.arm(-1, swing=146 + 2 * b, out=9, twist=-20, bend=8).grip(-1, 1, 1, 1)
    p.arm(1, swing=-24 + 3 * b, out=20, twist=-10, bend=26).grip(1, .8, .8, .6)
    p.leg(1, swing=-8 + 7 * sin(t, 2), out=1, bend=14 + 6 * sin(t, 2, .2), foot=36)
    p.leg(-1, swing=2 - 7 * sin(t, 2), out=1, bend=30 - 6 * sin(t, 2, .2), foot=36)
    return p


def hover(t):
    b = sin(t)
    p = Pose().move("Hips", z=.022 * b).turn("Hips", pitch=4, tip=1.5 * cos(t)).turn("Chest", pitch=-4 - b).turn("Head", pitch=-2 + b, tip=-1.5 * cos(t))
    for k in (1, -1):
        p.arm(k, swing=6, out=40 + 5 * sin(t, 1, .25), twist=-8, bend=28 - 4 * b, hand=(-6, -8 * b, 0)).grip(k, .05, .10, .1)
    p.leg(1, swing=12 + 3 * b, out=2, bend=22 + 5 * b, foot=28)
    p.leg(-1, swing=30 + 3 * b, out=2, bend=62 - 5 * b, foot=24)
    return p


def land(t):
    height = .26 * float(smooth(.30, 0, t))
    squash = at(t, (0, 0), (.28, .1), (.46, 1), (.70, .35), (1, 0))
    air = float(smooth(.32, .10, t))
    p = Pose().move("Root", z=height).move("Hips", z=-.010 - .13 * squash, y=.03 * squash)
    p.turn("Hips", pitch=16 * squash + 4 * air).turn("Spine", pitch=10 * squash).turn("Chest", pitch=6 * squash)
    p.turn("Head", pitch=-20 * squash)
    for k in (1, -1):
        p.foot(k, x=k * .012 * squash, z=.03 * air * (k > 0), pitch=24 * air, turn=k * 8, knee=6 + 5 * squash)
        p.arm(k, swing=5 + 14 * squash, out=18 + 30 * squash + 22 * air, twist=-16, bend=20 + 10 * squash).grip(k, .15, .20, .24)
    return p


# ---------------------------------------------------------------- talking with his hands

def _raise(t, start=.0, end=1., ease=.16):
    """0..1..0 envelope for a gesture that starts and finishes at rest."""
    return float(smooth(start, start + ease, t) * smooth(end, end - ease, t))


def _blend(p, k, pose_arm, amount):
    """Fade an arm between hanging and a gesture, joint by joint."""
    a, b = Pose(), Pose()
    a.R, a.T, b.R, b.T = dict(p.R), dict(p.T), dict(p.R), dict(p.T)
    relaxed(a, 0, (k,))
    pose_arm(b)
    s = side(k)
    for bone in ["Arm" + s, "Elbow" + s, "Wrist" + s, "Thumb" + s, *(f"Digit{s}{j}" for j in range(4))]:
        p.R[bone] = between(a.R.get(bone, np.eye(3)), b.R.get(bone, np.eye(3)), amount)
    return p


def _standing(t, sway=1.):
    return Pose().move("Hips", x=.006 * sway * sin(t), z=-.011).turn("Hips", tip=.7 * sway * sin(t))


def wave(t):
    e, w = _raise(t), sin(t, 4)
    p = _standing(t).turn("Spine", tip=2.5 * e).turn("Chest", pitch=-2 * e, tip=3 * e, turn=-3 * e).turn("Head", tip=-6 * e, turn=2 * e, pitch=-2 * e)
    relaxed(feet(p), 0, (1,))
    return _blend(p, -1, lambda q: q.hand(-1, (-.405 - .022 * w, -.120, 1.225), (-.10 - .42 * w, -.08, 1), (.05, -1, -.05), (-.55, .10, -1)).grip(-1, 0, 0, 0), e)


def _point(t, k):
    b = sin(t)
    p = _standing(t).turn("Spine", turn=k * 4).turn("Chest", tip=-k * 2, turn=k * 7, pitch=-2).turn("Head", turn=k * 12, tip=k * 3 + b)
    relaxed(feet(p), 0, (-k,))
    return p.hand(k, (k * .480, -.200, 1.110 + .008 * b), (k, -.36, .10), (0, -.25, -1), (k * .2, .5, -1)).grip(k, 0, 1, .9)


def point_left(t):
    return _point(t, 1)


def point_right(t):
    return _point(t, -1)


def present(t):
    b = sin(t)
    p = _standing(t).turn("Chest", pitch=-3, turn=5).turn("Head", turn=8, tip=3 + b)
    relaxed(feet(p), 0, (-1,))
    return p.hand(1, (.395, -.250, 1.000 + .010 * b), (.80, -.55, .22), (-.15, -.30, 1), (.4, .5, -1)).grip(1, .02, .06, 0)


def thumbs(t):
    e, pop = _raise(t), at(t, (0, 0), (.20, 0), (.30, 1), (.42, 0), (.55, .5), (.68, 0), (1, 0))
    p = _standing(t).turn("Chest", pitch=-2 * e, turn=5 * e).turn("Head", tip=5 * e, pitch=5 * pop * e)
    relaxed(feet(p), 0, (1,))
    return _blend(p, -1, lambda q: q.hand(-1, (-.265, -.310 - .02 * pop, 1.050 + .015 * pop), (.30, -.95, .06), (1, .30, 0), (-.8, .4, -.7)).grip(-1, 1, 1, -1), e)


def think(t):
    b = sin(t)
    p = _standing(t).turn("Spine", pitch=1).turn("Chest", turn=-3).turn("Neck", pitch=1).turn("Head", tip=6 + b, turn=5 + 3 * sin(t, 1, .2), pitch=-3)
    feet(p)
    p.hand(1, (-.055, -.235, .900), (-1, -.10, .10), (0, 1, -.1), (.8, .1, -.8)).grip(1, .25, .3, .3)
    return p.hand(-1, (-.135, -.275, 1.145 + .003 * b), (.48, .16, .86), (.40, .90, -.2), (-.45, -.25, -1)).grip(-1, .10, .85, .2)


def listen(t):
    b = sin(t)
    p = _standing(t).turn("Spine", pitch=3, tip=-2).turn("Chest", pitch=2, tip=-3).turn("Head", tip=-8 + b, turn=8, pitch=2 + b)
    relaxed(feet(p), 0, (1,))
    return p.hand(-1, (-.385, -.075, 1.265), (.24, .12, .95), (.35, -.95, .05), (-.6, .2, -1)).grip(-1, .10, .12, .1)


def talk(t):
    a, b = sin(t, 2), sin(t, 3, .2)
    p = _standing(t).turn("Spine", turn=2 * sin(t)).turn("Chest", pitch=-1 + a * .8, turn=4 * sin(t, 1, .1)).turn("Head", pitch=2.2 * b, tip=2.5 * sin(t, 1, .4), turn=3 * sin(t, 2, .3))
    feet(p)
    p.hand(-1, (-.265 - .02 * a, -.265, .985 + .035 * a), (-.10, -.75, .55 + .2 * a), (.55, .25, .75), (-.8, .5, -.8)).grip(-1, .05, .12 + .1 * a, .05)
    return p.hand(1, (.255 + .02 * b, -.255, .930 + .028 * b), (.05, -.85, .40 + .2 * b), (-.6, .15, .8), (.8, .5, -.8)).grip(1, .08, .18, .1)


def nod(t):
    e = _raise(t, 0, 1, .2)
    p = _standing(t).turn("Chest", pitch=1.5 * e).turn("Neck", pitch=e * 3 * (1 - cos(t, 2))).turn("Head", pitch=e * 6 * (1 - cos(t, 2)))
    return relaxed(feet(p))


def shake(t):
    e = _raise(t, 0, 1, .2)
    p = _standing(t).turn("Neck", turn=6 * e * sin(t, 2)).turn("Head", turn=15 * e * sin(t, 2), pitch=3 * e)
    return relaxed(feet(p))


def clap(t):
    apart = .5 - .5 * cos(t, 2)
    p = _standing(t).turn("Chest", pitch=-2).turn("Head", pitch=3 * (1 - apart), tip=2 * sin(t))
    feet(p)
    for k in (1, -1):
        p.hand(k, (k * (.052 + .085 * apart), -.300, 1.045 + .012 * k), (-k * .06, -.72, .70), (-k, -.05, 0), (k, .3, -.8)).grip(k, 0, 0, -.35)
    return p


# ---------------------------------------------------------------- having fun

def celebrate(t):
    u = (t * 2) % 1
    up = .15 * float(np.sin(np.pi * np.clip((u - .22) / .60, 0, 1)))
    squash = at(u, (0, .75), (.12, 1), (.28, 0), (.80, 0), (.90, .55), (1, .75))
    air = min(up / .10, 1)
    p = Pose().move("Root", z=up).move("Hips", z=-.012 - .065 * squash).turn("Hips", pitch=7 * squash).turn("Chest", pitch=-7 * air).turn("Head", pitch=-9 * air - 5 * squash, tip=4 * sin(t))
    for k in (1, -1):
        p.foot(k, y=.05 * air, z=.055 * air, pitch=24 * air, turn=k * 9, knee=8)
        pump = .5 + .5 * k * sin(t, 2)
        p.hand(k, (k * (.375 + .02 * air), -.080, 1.290 + .045 * air + .02 * pump), (-k * .12, -.12, 1), (-k * .5, -1, 0), (k, .2, -.7)).grip(k, 1, 1, .9)
    return p


def dance(t):
    beat = abs(sin(t, 2))  # four bounces a loop
    s, c = sin(t), cos(t)
    p = Pose().move("Hips", x=.050 * s, z=-.055 + .030 * beat).turn("Hips", tip=7 * s, turn=-9 * s)
    p.turn("Spine", tip=-5 * s, pitch=3).turn("Chest", tip=-6 * s, turn=13 * s, pitch=-2 + 3 * beat).turn("Head", tip=7 * s, pitch=6 * beat - 3, turn=-5 * s)
    for k in (1, -1):
        free = max(-k * s, 0) ** 1.4
        p.foot(k, x=k * .02, z=.045 * free, pitch=18 * free, turn=k * 12, knee=10)
        a = k * s
        p.hand(k, (k * (.325 + .055 * a), -.225 - .03 * c, 1.050 + .165 * a), (-k * .35, -.35, .8), (-k * .75, .1, -.2), (k, .35, -.6)).grip(k, .9, .9, .75)
    return p


def stretch(t):
    e, lean = _raise(t, 0, 1, .22), sin(np.clip((t - .25) / .5, 0, 1)) * float(smooth(.2, .3, t) * smooth(.8, .7, t))
    p = Pose().move("Hips", z=-.011 + .012 * e, x=-.02 * lean).turn("Spine", pitch=-5 * e, tip=9 * lean).turn("Chest", pitch=-9 * e, tip=10 * lean).turn("Head", pitch=-9 * e, tip=-6 * lean)
    for k in (1, -1):
        p.foot(k, turn=k * 8, knee=6, pitch=9 * e * (1 - abs(lean)))
        p.arm(k, swing=5 + 8 * e, out=18 + 120 * e, twist=-16 + 6 * e, bend=20 - 8 * e, hand=(6, -10 * e, 0)).grip(k, .14 + .6 * e, .20 + .6 * e, .25 + .4 * e)
    return p


def dribble(t):
    """A jog with the ball kept close. The ball turns once as he covers its circumference, so it never slides."""
    p = _gait(t, JOG[0], JOG[1], .105, 30, 9, .016, 32, 66, .036)
    p.turn("Head", pitch=9)
    return p.move("Football", x=.055 * cos(t, 1, .03), y=-.160 - .080 * abs(sin(t, 1, .03))).turn("Football", pitch=360 * t)


def kick(t):
    """Wind up, strike at 0.42, follow through. The ball leaves in the direction he faces."""
    back = at(t, (0, 0), (.24, 1), (.42, -.75), (.56, -1), (.78, -.2), (1, 0))
    lift = at(t, (0, 0), (.22, .75), (.41, .06), (.56, 1), (.78, .3), (1, 0))
    p = Pose().move("Hips", z=-.024 - .012 * abs(back), y=-.03 * lift, x=.040 * _raise(t)).turn("Hips", pitch=-6 * -back, turn=14 * back)
    p.turn("Spine", pitch=7 - 3 * back, turn=-9 * back).turn("Chest", turn=-13 * back).turn("Head", pitch=6, turn=8 * back)
    p.foot(1, turn=8, knee=6)
    p.foot(-1, x=.030 * _raise(t), y=.24 * back, z=.150 * lift, pitch=(38 * max(back, 0) + 22 * max(-back, 0)) * float(smooth(1, .8, t)), turn=-8)
    e = _raise(t)
    p.arm(1, swing=5 + 40 * back * e, out=18 + 36 * e, twist=-16, bend=22 + 14 * e).grip(1, .3, .4, .3)
    p.arm(-1, swing=5 - 36 * back * e, out=18 + 32 * e, twist=-16, bend=24 + 14 * e).grip(-1, .3, .4, .3)
    f = np.clip((t - .42) / .58, 0, 1)
    return p.move("Football", x=-.105, y=-.165 - 4.2 * f, z=float(1.5 * f - .9 * f * f)).turn("Football", pitch=float(900 * f))


def juggle(t):
    """Keeps it up, left then right."""
    p = Pose()
    u, k = (t * 2) % 1, 1 if t % 1 < .5 else -1
    top = 4 * u * (1 - u)
    p.move("Hips", z=-.028 + .012 * cos(t, 2), x=-.032 * k * float(np.sin(np.pi * ((u + .5) % 1)))).turn("Spine", pitch=3).turn("Chest", pitch=2, turn=6 * cos(t))
    p.turn("Head", pitch=12 - 14 * top)
    for s in (1, -1):
        centre = 0. if s > 0 else .5
        d = min(abs(t - centre), 1 - abs(t - centre))
        hit = float(smooth(.20, 0, d))
        p.foot(s, x=-s * .050 * hit, y=-.165 * hit, z=.175 * hit, pitch=-10 * hit, turn=s * 8, knee=4)
        p.arm(s, swing=8 + 10 * hit, out=36 + 8 * top, twist=-12, bend=34).grip(s, .15, .2, .2)
    return p.move("Football", x=.075 * cos(t), y=.030, z=.232 + .56 * top).turn("Football", pitch=360 * t)


def orbs(t):
    """Two glowing balls going round from hand to hand: high on the way across, low on the way back, so they never meet."""
    p = _standing(t).turn("Chest", pitch=-1, turn=4 * sin(t)).turn("Head", pitch=3 - 2 * cos(t, 2), turn=7 * cos(t, 1, .1), tip=2 * sin(t))
    feet(p)
    dip = {1: 0., -1: 0.}
    for name, home, phase in (("OrbL", 1, 0.), ("OrbR", -1, .5)):
        c, s = cos(t, 1, phase), sin(t, 1, phase)
        height = (.23 if s > 0 else .06) * abs(s)
        p.move(name, x=.270 * c - home * HEAD["OrbL"][0], y=-.045 - .05 * abs(s), z=height - .125)
        dip[1 if c > 0 else -1] += max(0., 1 - height / .12) ** 2
    for k in (1, -1):
        p.hand(k, (k * .272, -.215, .900 - .030 * dip[k]), (-k * .06, -1, .12), (-k * .1, .1, 1), (k * .8, .5, -.8)).grip(k, .04, .06, .1)
    return p


def music(t):
    """A hand on each side of his headphones, nodding to the beat."""
    beat = .5 - .5 * cos(t, 4)
    p = Pose().move("Hips", x=.018 * sin(t), z=-.014 - .016 * beat).turn("Hips", tip=2.5 * sin(t)).turn("Chest", tip=-3 * sin(t), pitch=1 + 1.5 * beat)
    p.turn("Neck", pitch=5 * beat).turn("Head", pitch=7 * beat - 3, tip=5 * sin(t))
    for k in (1, -1):
        p.foot(k, turn=k * 9, knee=6, pitch=0 if k > 0 else -9 * beat)
        G, P = p.where("Chest")
        hold = P + G @ (np.array([k * .232, -.215, 1.075]) - HEAD["Chest"])
        p.hand(k, hold, G @ np.array([-k * .30, .10, .95]), G @ np.array([-k * .85, .50, .15]), (k, -.05, -.75)).grip(k, .15, .20, .1)
    return p


def watch(t):
    """Checks the time."""
    e = _raise(t, 0, 1, .2)
    p = _standing(t).turn("Chest", pitch=2 * e, turn=4 * e).turn("Neck", pitch=6 * e).turn("Head", pitch=13 * e, turn=4 * e, tip=2 * e)
    relaxed(feet(p), 0, (-1,))
    return _blend(p, 1, lambda q: q.hand(1, (.055, -.290, .975), (-1, -.12, .04), (0, 1, 0), (.35, .1, -1)).grip(1, .6, .7, .5), e)


# ---------------------------------------------------------------- sitting

SEAT = -.566  # brings the seat of his trousers to the origin, so he can sit on any edge


def _seated(t, lean=0.):
    return Pose().move("Hips", z=SEAT, y=.02).turn("Hips", pitch=-4 + lean).turn("Spine", pitch=5 + lean).turn("Chest", pitch=2)


def _dangle(p, t, swing, bend=80.):
    for k in (1, -1):
        p.leg(k, swing=83, out=3, bend=bend + k * swing * sin(t), foot=6)
    return p


def sit(t):
    b = sin(t, 2)
    p = _dangle(_seated(t).turn("Chest", pitch=-.8 * b).turn("Head", pitch=-2 + .6 * b, tip=3 * sin(t), turn=5 * sin(t, 1, .2)), t, 14, 76)
    for k in (1, -1):
        p.hand(k, (k * .292, .030, .150), (k * .30, -.50, -.85), (0, -.55, -1), (k, 1, .2)).grip(k, .05, .08, .1)
    return p


def sleep(t):
    b = sin(t)
    p = _dangle(_seated(t, 4).turn("Chest", pitch=2 + 1.6 * b, tip=3).turn("Neck", pitch=3 + b, tip=8).turn("Head", pitch=5 + 1.4 * b, tip=15), t, 3)
    for k in (1, -1):
        p.turn("Shoulder" + side(k), tip=-k * b)
        p.hand(k, (k * .150, -.200, .275 + .004 * b), (-k * .55, -.85, -.20), (0, -.1, -1), (k, .5, -.2)).grip(k, .15, .2, .2)
    return p


def laptop(t):
    p = _dangle(_seated(t, 3).turn("Chest", pitch=4 + .6 * sin(t)).turn("Neck", pitch=5).turn("Head", pitch=9 + sin(t), turn=3 * sin(t, 1, .3)), t, 4)
    p.move("Laptop", y=-.040, z=-.572).turn("Laptop", pitch=2).turn("LaptopLid", pitch=26)
    for k in (1, -1):
        tap = max(sin(t, 6, .25 * k), 0)
        p.hand(k, (k * .105, -.225, .315 + .006 * tap), (-k * .16, -1, -.24), (0, .2, -1), (k, .4, -.2)).grip(k, .10 + .12 * tap, .10 + .12 * (1 - tap), .25)
    return p


def read(t):
    """A book open on his lap. His eyes and head follow the lines, twice a loop."""
    line = (t * 2) % 1
    along = float(smooth(0, .86, line) - smooth(.86, 1, line))
    p = _dangle(_seated(t, 2).turn("Chest", pitch=3 + .6 * sin(t)).turn("Neck", pitch=5).turn("Head", pitch=11 + sin(t), turn=-5 + 10 * along), t, 5)
    p.move("Book", y=-.045, z=-.455 + .004 * sin(t)).turn("Book", pitch=16)
    for k in (1, -1):
        p.hand(k, (k * .232, -.265, .385 + .004 * sin(t)), (-k * .30, -.80, .45), (-k * .85, .10, .55), (k, .5, -.4)).grip(k, .25, .30, -.2)
    return p


# ---------------------------------------------------------------- at his desk
#
# In the 3D room he works in a real chair. These start from the floor under that chair, so he can get up and walk away.

CHAIR = .5  # height of the seat, in figure units
SLIDE = .33  # how far in front of the chair he comes to stand
RISE, SETTLE = (.18, .58), (.26, .62)  # when he moves away from the seat, and when he moves back onto it


def _typing(seconds, seed=4):
    """Bursts of keys with short stops to read: (moment, hand, finger), the moment as a share of the loop."""
    rng, now, keys, hand = np.random.default_rng(seed), .3, [], 1
    while now < seconds - .45:
        keys.append((now / seconds, hand, int(rng.integers(0, 4))))
        hand = hand if rng.random() < .22 else -hand
        now += .55 + .5 * rng.random() if rng.random() < .09 else .10 + .10 * rng.random()
    return keys


DESK = 7.
KEYS = _typing(DESK)


def desk(t):
    p = _seated(t, 2).move("Hips", z=CHAIR).turn("Chest", pitch=3 + .7 * sin(t, 2)).turn("Neck", pitch=2).turn("Head", pitch=1 + sin(t, 2, .1), tip=1.5 * sin(t), turn=3 * sin(t, 1, .3))
    _dangle(p, t, 5, 84)
    for k in (1, -1):
        s, hit = side(k), [0.] * 4
        for when, hand, finger in KEYS:
            if hand == k:
                hit[finger] = max(hit[finger], 1 - abs(t - when) * DESK / .11)
        drift = .012 * sin(t, 2, .2 * k)
        p.hand(k, (k * .112 + drift, -.345, .905 - .006 * max(hit)), (-k * .12, -1, -.20), (0, -.2, -1), (k, .15, -.55)).grip(k, .10, .12, .12)
        for j in range(4):
            p.R[f"Digit{s}{j}"] = about((0, k, 0), 14 + 17 * hit[j]) @ about((1, 0, 0), (1.5 - j) * -4)
    return p


def chair(t):
    """Turned away from the desk, with his hands on his knees."""
    b = sin(t, 2)
    p = _dangle(_seated(t, 1).move("Hips", z=CHAIR).turn("Chest", pitch=-1 - .9 * b).turn("Neck", pitch=.6 * b).turn("Head", pitch=-2 + .4 * b, tip=2 * sin(t), turn=2 * sin(t, 1, .2)), t, 9, 78)
    for k in (1, -1):
        p.turn("Shoulder" + side(k), tip=-k * b)
        p.hand(k, (k * .165, -.205, CHAIR + .272 + .003 * b), (-k * .35, -.90, -.22), (0, -.1, -1), (k, .5, -.2)).grip(k, .12, .16, .15)
    return p


def _off(p, ahead, up, squash, reach, hold):
    """Between the chair and the floor. His feet are already over the spot where he will stand."""
    p.move("Hips", y=.02 * up).turn("Hips", pitch=-2 * up + 15 * squash + 9 * reach).turn("Spine", pitch=6 * up + 9 * squash + 5 * reach).turn("Chest", pitch=2 * up + 4 * squash)
    p.turn("Head", pitch=-15 * squash - 9 * reach)
    for k in (1, -1):
        p.foot(k, x=k * .01, y=-SLIDE * ahead + .03 * up, z=(CHAIR + SEAT + .255) * up, pitch=10 * up, turn=k * 8, knee=6)
        a = Pose()
        a.R, a.T = dict(p.R), dict(p.T)
        G, P = p.where("Hips")
        a.hand(k, P + G @ np.array([k * .235, -.02, -.030]), (k * .10, -.55, -.85), (0, -.55, -1), (k, .9, .1)).grip(k, .1, .15, .1)
        p.arm(k, swing=5 - 16 * reach + 10 * squash, out=18 + 26 * squash + 16 * reach, twist=-16, bend=20 + 14 * squash).grip(k, .14, .20, .25)
        s = side(k)
        for bone in ["Arm" + s, "Elbow" + s, "Wrist" + s, "Thumb" + s, *(f"Digit{s}{j}" for j in range(4))]:
            p.R[bone] = between(p.R.get(bone, np.eye(3)), a.R.get(bone, np.eye(3)), hold)
    return p


def rise(t):
    """Pushes himself off the seat, lands on both feet and straightens up."""
    ahead, down = float(smooth(*RISE, t)), float(smooth(.20, .52, t))
    squash, reach = at(t, (0, 0), (.44, .15), (.62, .85), (.80, .25), (1, 0)), at(t, (0, 0), (.24, 1), (.55, .2), (.75, 0), (1, 0))
    p = Pose().move("Hips", z=at(t, (0, CHAIR + SEAT), (.22, CHAIR + SEAT + .012), (.40, -.050), (.62, -.115), (.82, -.030), (1, -.011)))
    return _off(p, 1 - ahead, 1 - down, squash, reach, float(smooth(0, .12, t) * smooth(.50, .34, t)))


def settle(t):
    """A small hop backwards onto the seat. His feet leave the floor last and swing a little."""
    back, up = float(smooth(*SETTLE, t)), at(t, (0, 0), (.30, 0), (.60, 1.12), (.74, .93), (.88, 1.03), (1, 1))
    squash, reach = at(t, (0, 0), (.24, .9), (.40, 0), (.66, .22), (.82, 0), (1, 0)), at(t, (0, 0), (.36, .2), (.52, .8), (.76, .1), (1, 0))
    p = Pose().move("Hips", z=at(t, (0, -.011), (.24, -.110), (.46, .030), (.66, CHAIR + SEAT - .014), (.80, CHAIR + SEAT + .008), (1, CHAIR + SEAT)))
    return _off(p, back, up, squash, reach, float(smooth(.36, .52, t) * smooth(1, .86, t)))


def stride(t):
    """Crossing a room: longer steps than a stroll."""
    return _gait(t, STRIDE[0], STRIDE[1], .075, 28, 4, .013, 30, 30, .034)


STRIDE = (.200, .54, .72)


def stool():
    """How far below the seat his soles hang, so that whatever he sits on can be made to reach the ground."""
    poses = [clip(t) for clip in (laptop, read, sleep) for t in np.linspace(0, 1, 9)]
    return -min(p.point("Foot" + d, (HEAD["Foot" + d][0], y, 0))[2] for p in poses for d in "LR" for y in (TOE, HEEL))


# name: (function, seconds, loops)
CLIPS = {
    "idle": (idle, 5.0, True), "walk": (walk, WALK[2], True), "run": (run, RUN[2], True), "jump": (jump, 1.2, False),
    "fly": (fly, 1.6, True), "hover": (hover, 2.4, True), "land": (land, .9, False), "wave": (wave, 2.4, False),
    "point_left": (point_left, 2.6, True), "point_right": (point_right, 2.6, True), "present": (present, 2.6, True),
    "thumbs": (thumbs, 2.0, False), "think": (think, 3.6, True), "listen": (listen, 2.8, True), "talk": (talk, 3.4, True),
    "nod": (nod, 1.5, False), "shake": (shake, 1.5, False), "clap": (clap, .84, True),
    "celebrate": (celebrate, 1.5, True), "dance": (dance, 1.9, True), "stretch": (stretch, 3.4, False),
    "dribble": (dribble, JOG[2], True), "kick": (kick, 1.3, False), "juggle": (juggle, 1.3, True),
    "orbs": (orbs, 1.7, True), "music": (music, 2.2, True), "watch": (watch, 3.0, False),
    "sit": (sit, 3.6, True), "sleep": (sleep, 4.6, True), "laptop": (laptop, 2.8, True), "read": (read, 6.0, True),
    "desk": (desk, DESK, True), "chair": (chair, 5.0, True), "rise": (rise, .95, False), "settle": (settle, 1.1, False), "stride": (stride, STRIDE[2], True),
}
# Ground speed, in figure units a second, at which the feet do not slide.
SPEED = {name: 2 * reach / (plant * seconds) for name, (reach, plant, seconds) in (("walk", WALK), ("run", RUN), ("dribble", JOG), ("stride", STRIDE))}
# What the room has to know to put a real chair under him.
ROOM = {"chair": CHAIR, "slide": SLIDE, "rise": RISE, "settle": SETTLE}
