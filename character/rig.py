"""Skeleton, pose maths and baking.

Every rotation is written in the figure's own axes at rest (x his left, -y forwards, z up), so a pose reads
the same whichever way a bone happens to point: +x leans forwards, +y tips towards his left, +z turns to his left.
"""
import bpy
import numpy as np
from mathutils import Matrix, Vector

from body import ANKLE, BALL_R, FORE, HAND, HIP, KNEE, PALM, UPPER, arm_axes, arm_joints, finger_joints
from geo import unit
from head import CENTRE, EYE

I = np.eye(3)
BONES = {}


def _bone(name, parent, head, tail):
    BONES[name] = (parent, np.array(head, float), np.array(tail, float))


_bone("root", None, (0, 0, 0), (0, 0, .10))
_bone("hips", "root", (0, .004, .600), (0, .004, .690))
_bone("spine", "hips", (0, .004, .690), (0, .006, .830))
_bone("chest", "spine", (0, .006, .830), (0, .012, 1.060))
_bone("neck", "chest", (0, .014, 1.080), (0, .018, 1.160))
_bone("head", "neck", (0, .018, 1.160), (0, .018, 1.680))
for _k, _s in ((1, "L"), (-1, "R")):
    _m = np.array([_k, 1, 1])
    _a, _f, _u = arm_axes(_k)
    _sh, _el, _wr = arm_joints(_k)
    _eye = EYE * _m + CENTRE
    for _n in ("eye", "lid_up", "lid_lo"):
        _bone(f"{_n}.{_s}", "head", _eye, _eye + [0, -.05, 0])
    _bone(f"shoulder.{_s}", "chest", (.035 * _k, .004, 1.030), _sh)
    _bone(f"upper_arm.{_s}", f"shoulder.{_s}", _sh, _el)
    _bone(f"forearm.{_s}", f"upper_arm.{_s}", _el, _wr)
    _bone(f"hand.{_s}", f"forearm.{_s}", _wr, _wr + _a * PALM * HAND)
    for _n, (_p0, _p1, _p2) in finger_joints(_k).items():
        _bone(f"{_n}1.{_s}", f"hand.{_s}", _p0, _p1)
        _bone(f"{_n}2.{_s}", f"{_n}1.{_s}", _p1, _p2)
    _bone(f"thigh.{_s}", "hips", HIP * _m, KNEE * _m)
    _bone(f"shin.{_s}", f"thigh.{_s}", KNEE * _m, ANKLE * _m)
    _bone(f"foot.{_s}", f"shin.{_s}", ANKLE * _m, (.092 * _k, -.075, .030))
    _bone(f"toe.{_s}", f"foot.{_s}", (.092 * _k, -.075, .030), (.092 * _k, -.140, .026))
_bone("ball", "root", (0, -.30, BALL_R), (0, -.30, BALL_R + .05))
_bone("laptop", "root", (0, -.26, .600), (0, -.31, .600))
_bone("laptop_lid", "laptop", (0, -.338, .605), (0, -.338, .700))


def rx(d):
    c, s = np.cos(np.radians(d)), np.sin(np.radians(d))
    return np.array([[1, 0, 0], [0, c, -s], [0, s, c]])


def ry(d):
    c, s = np.cos(np.radians(d)), np.sin(np.radians(d))
    return np.array([[c, 0, s], [0, 1, 0], [-s, 0, c]])


def rz(d):
    c, s = np.cos(np.radians(d)), np.sin(np.radians(d))
    return np.array([[c, -s, 0], [s, c, 0], [0, 0, 1]])


def euler(pitch=0., tip=0., turn=0.):
    return rz(turn) @ ry(tip) @ rx(pitch)


def frame(d, f):
    d = unit(d)
    f = unit(np.asarray(f, float) - d * np.dot(d, f))
    return np.stack([d, f, np.cross(d, f)], 1)


DROP = {1: ry(42), -1: ry(-42)}  # from the resting A-pose to arms straight down


class Pose:
    def __init__(self):
        self.R, self.T = {}, {}

    def turn(self, bone, pitch=0., tip=0., turn=0.):
        self.R[bone] = self.R.get(bone, I) @ euler(pitch, tip, turn)
        return self

    def move(self, bone, x=0., y=0., z=0.):
        self.T[bone] = self.T.get(bone, 0) + np.array([x, y, z])
        return self

    def where(self, bone):
        parent, head, _ = BONES[bone]
        R, T = self.R.get(bone, I), self.T.get(bone, 0)
        if parent is None:
            return R, head + T
        G, P = self.where(parent)
        return G @ R, P + G @ (head - BONES[parent][1] + T)

    def _aim(self, bone, G):
        self.R[bone] = self.where(BONES[bone][0])[0].T @ G

    def _reach(self, upper, lower, end, target, pole, rest_pole):
        """Two bones to a point, bending towards the pole."""
        self.R.pop(upper, None)
        H = self.where(upper)[1]
        a, b, c = (BONES[n][1] for n in (upper, lower, end))
        l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b)
        d = np.asarray(target, float) - H
        far = np.clip(np.linalg.norm(d), abs(l1 - l2) + .004, (l1 + l2) * .9985)
        d = unit(d)
        along = (l1 ** 2 - l2 ** 2 + far ** 2) / (2 * far)
        p = unit(np.asarray(pole, float) - d * np.dot(pole, d))
        joint = H + d * along + p * np.sqrt(max(l1 ** 2 - along ** 2, 0))
        self._aim(upper, frame(joint - H, p) @ frame(b - a, rest_pole).T)
        self._aim(lower, frame(H + d * far - joint, p) @ frame(c - b, rest_pole).T)

    # -- limbs

    def arm(self, k, swing=0., out=20., twist=0., bend=18., hand=(0, 0, 0)):
        """Arm by angles. swing forwards, out sideways, twist turns the elbow, bend folds it."""
        s = "L" if k > 0 else "R"
        d = DROP[k]
        self.R["upper_arm." + s] = ry(-k * out) @ rx(-swing) @ rz(k * twist) @ d
        self.R["forearm." + s] = d.T @ rx(-bend) @ d
        self.R["hand." + s] = d.T @ rx(-hand[0]) @ ry(k * hand[1]) @ rz(k * hand[2]) @ d
        return self

    def hand(self, k, at, fingers=None, palm=None, pole=None):
        """Wrist to a point, with the hand's direction and the way the palm faces."""
        s = "L" if k > 0 else "R"
        self._reach("upper_arm." + s, "forearm." + s, "hand." + s, at, pole if pole is not None else (k * .5, .7, -.6), (0, 1, 0))
        self.R.pop("hand." + s, None)
        if fingers is not None:
            along, _, up = arm_axes(k)
            self._aim("hand." + s, frame(np.asarray(fingers, float), palm) @ frame(along, -up).T)
        return self

    def grip(self, k, index=0., mid=0., thumb=0.):
        """Curl fingers: 0 open, 1 fist."""
        s = "L" if k > 0 else "R"
        along, forward, up = arm_axes(k)
        curl = lambda deg: _about(np.cross(along, -up), deg)
        for name, amount in (("index", index), ("mid", mid)):
            self.R[f"{name}1.{s}"] = curl(82 * amount)
            self.R[f"{name}2.{s}"] = curl(104 * amount)
        if thumb >= 0:
            self.R[f"thumb1.{s}"] = curl(46 * thumb) @ _about(up * k, 22 * thumb)
            self.R[f"thumb2.{s}"] = _about(up * k, 58 * thumb)
        else:  # thumbs up
            self.R[f"thumb1.{s}"] = _about(up * k, 50 * thumb)
            self.R[f"thumb2.{s}"] = _about(up * k, 10 * thumb)
        return self

    def foot(self, k, x=0., y=0., z=0., pitch=0., turn=0., knee=0.):
        """Foot placed on the ground plane, rolling over its heel (pitch < 0) or its toes (pitch > 0)."""
        s = "L" if k > 0 else "R"
        G = rz(turn) @ rx(pitch)
        pivot = np.array([.092 * k, -.075 if pitch > 0 else .068, .0 if pitch < 0 else .02])
        ankle = pivot + G @ (ANKLE * [k, 1, 1] - pivot) + [x, y, z]
        G0, P0 = self.where("root")
        ahead = self.where("hips")[0] @ rz(k * knee) @ np.array([k * .12, -1.0, 0])
        self._reach("thigh." + s, "shin." + s, "foot." + s, P0 + G0 @ ankle, ahead, (0, -1, 0))
        self._aim("foot." + s, G0 @ G)
        self.R["toe." + s] = rx(-max(pitch, 0) * .8) if z < .02 else I
        return self

    def leg(self, k, swing=0., out=3., bend=5., foot=0.):
        """Leg by angles, for when no ground is involved."""
        s = "L" if k > 0 else "R"
        self.R["thigh." + s] = ry(-k * out) @ rx(-swing)
        self.R["shin." + s] = rx(bend)
        self.R["foot." + s] = rx(foot)
        return self


def _about(axis, degrees):
    return np.array(Matrix.Rotation(np.radians(degrees), 3, Vector(axis)))


def armature():
    data = bpy.data.armatures.new("Rig")
    ob = bpy.data.objects.new("Rig", data)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for name, (parent, head, tail) in BONES.items():
        b = data.edit_bones.new(name)
        b.head, b.tail = head, tail
        b.roll = 0
        if parent:
            b.parent = data.edit_bones[parent]
    bpy.ops.object.mode_set(mode="OBJECT")
    for b in ob.pose.bones:
        b.rotation_mode = "QUATERNION"
    return ob


SKIP = ("eye.", "lid_")  # the site moves these itself, so gaze and blinks never depend on a clip
MOVES = ("root", "hips", "ball", "laptop")


def quaternions(ob, pose):
    """Blender's per-bone values for a pose."""
    out = {}
    for name in BONES:
        if name.startswith(SKIP):
            continue
        M = ob.data.bones[name].matrix_local.to_3x3()
        R = Matrix(pose.R.get(name, I).tolist())
        q = (M.inverted() @ R @ M).to_quaternion()
        out[name] = (q, M.inverted() @ Vector(pose.T.get(name, np.zeros(3))) if name in MOVES else None)
    return out


def bake(ob, name, clip, seconds, rate=20, fps=60):
    """Sample a clip into an action on its own NLA track."""
    count = max(2, round(seconds * rate)) + 1
    times = np.linspace(0, 1, count)
    keys = np.round(times * seconds * fps)
    sampled = [quaternions(ob, clip(t)) for t in times]
    action = bpy.data.actions.new(name)
    slot = action.slots.new(id_type="OBJECT", name=ob.name)
    bag = action.layers.new("Base").strips.new(type="KEYFRAME").channelbag(slot, ensure=True)

    def curve(path, index, values, group):
        c = bag.fcurves.new(path, index=index, group_name=group)
        c.keyframe_points.add(count)
        c.keyframe_points.foreach_set("co", np.stack([keys, values], 1).ravel())
        c.keyframe_points.foreach_set("interpolation", [1] * count)  # linear
        c.update()

    for bone in sampled[0]:
        q = np.array([list(s[bone][0]) for s in sampled])
        for i in range(1, count):
            if np.dot(q[i], q[i - 1]) < 0:
                q[i] = -q[i]
        still = np.abs(q - [1, 0, 0, 0]).max() < 1e-4
        if not still or bone in ("root", "hips"):
            for i in range(4):
                curve(f'pose.bones["{bone}"].rotation_quaternion', i, q[:, i], bone)
        if sampled[0][bone][1] is not None:
            loc = np.array([list(s[bone][1]) for s in sampled])
            if np.abs(loc).max() > 1e-5 or bone in ("root", "hips"):
                for i in range(3):
                    curve(f'pose.bones["{bone}"].location', i, loc[:, i], bone)
    ob.animation_data_create()
    track = ob.animation_data.nla_tracks.new()
    track.name = name
    strip = track.strips.new(name, 0, action)
    strip.action_slot = slot
    strip.name = name
    track.mute = True
    return action


def apply(ob, pose):
    for bone, (q, loc) in quaternions(ob, pose).items():
        b = ob.pose.bones[bone]
        b.rotation_quaternion = q
        b.location = loc if loc is not None else (0, 0, 0)
