"""Skeleton and pose maths.

Every rotation is written in the figure's own axes at rest (x his left, -y forwards, z up), so a pose reads
the same whichever way a bone happens to point: +x leans forwards, +y tips towards his left, +z turns to his left.
Positions are in figure units, where he is 1.75 tall.
"""
import numpy as np

from figure import JOINTS
from maths import about, euler, rx, ry, rz, unit
from shapes import UNIT

I = np.eye(3)
HEAD = {name: np.array(at, float) * UNIT for name, (_, at) in JOINTS.items()}
PARENT = {name: parent for name, (parent, _) in JOINTS.items()}
TOE, HEEL = -.112, .100  # where the sole leaves the ground, forwards and back


def side(k):
    return "L" if k > 0 else "R"


def frame(d, f):
    d = unit(d)
    f = unit(np.asarray(f, float) - d * np.dot(d, f))
    return np.stack([d, f, np.cross(d, f)], 1)


_arm = HEAD["ElbowL"] - HEAD["ArmL"]
SPREAD = float(np.degrees(np.arctan2(_arm[0], -_arm[2])))  # his arms rest this far out from straight down
DROP = {k: ry(k * SPREAD) for k in (1, -1)}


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
        """Orientation and position of a joint in this pose."""
        parent, head = PARENT[bone], HEAD[bone]
        R, T = self.R.get(bone, I), self.T.get(bone, 0)
        if parent is None:
            return R, head + T
        G, P = self.where(parent)
        return G @ R, P + G @ (head - HEAD[parent] + T)

    def point(self, bone, at):
        """Where a point that belongs to a bone at rest has gone."""
        G, P = self.where(bone)
        return P + G @ (np.asarray(at, float) - HEAD[bone])

    def _aim(self, bone, G):
        self.R[bone] = self.where(PARENT[bone])[0].T @ G

    def _reach(self, upper, lower, end, target, pole, rest_pole):
        """Two bones to a point, bending towards the pole."""
        self.R.pop(upper, None)
        H = self.where(upper)[1]
        a, b, c = HEAD[upper], HEAD[lower], HEAD[end]
        l1, l2 = np.linalg.norm(b - a), np.linalg.norm(c - b)
        d = np.asarray(target, float) - H
        far = np.clip(np.linalg.norm(d), abs(l1 - l2) + .004, (l1 + l2) * .9985)
        d = unit(d)
        along = (l1 ** 2 - l2 ** 2 + far ** 2) / (2 * far)
        p = unit(np.asarray(pole, float) - d * np.dot(pole, d))
        joint = H + d * along + p * np.sqrt(max(l1 ** 2 - along ** 2, 0))
        self._aim(upper, frame(joint - H, p) @ frame(b - a, rest_pole).T)
        self._aim(lower, frame(H + d * far - joint, p) @ frame(c - b, rest_pole).T)

    # -- limbs. k is 1 for his left and -1 for his right.

    def arm(self, k, swing=0., out=16., twist=0., bend=18., hand=(0, 0, 0)):
        """Arm by angles. swing forwards, out sideways, twist turns the elbow, bend folds it."""
        s, d = side(k), DROP[k]
        self.R["Arm" + s] = ry(-k * out) @ rx(-swing) @ rz(k * twist) @ d
        self.R["Elbow" + s] = d.T @ rx(-bend) @ d
        self.R["Wrist" + s] = d.T @ rx(-hand[0]) @ ry(k * hand[1]) @ rz(k * hand[2]) @ d
        return self

    def hand(self, k, at, fingers=None, palm=None, pole=None):
        """Wrist to a point, with the hand's direction and the way the palm faces."""
        s = side(k)
        self._reach("Arm" + s, "Elbow" + s, "Wrist" + s, at, pole if pole is not None else (k * .5, .7, -.6), (0, 1, 0))
        self.R.pop("Wrist" + s, None)
        if fingers is not None:
            self._aim("Wrist" + s, frame(np.asarray(fingers, float), palm) @ frame((0, 0, -1), (-k, 0, 0)).T)
        return self

    def grip(self, k, index=0., mid=0., thumb=0.):
        """Curl fingers: 0 open, 1 fist. A negative thumb sticks up."""
        s = side(k)
        curl = lambda deg: about((0, k, 0), deg)  # fingers hang down at rest, and fold towards his body
        for j in range(4):
            self.R[f"Digit{s}{j}"] = curl(128 * (index if j == 0 else mid)) @ about((1, 0, 0), (1.5 - j) * -4 * (1 - mid))
        self.R["Thumb" + s] = curl(38 * thumb) @ rx(26 * thumb) if thumb >= 0 else about((0, k, 0), -30 * thumb * 0 - 12) @ rx(84 * thumb)
        return self

    def foot(self, k, x=0., y=0., z=0., pitch=0., turn=0., knee=0.):
        """Foot placed on the ground plane, rolling over its heel (pitch < 0) or its toes (pitch > 0)."""
        s = side(k)
        G, ankle = rz(turn) @ rx(pitch), HEAD["Foot" + s]
        pivot = np.array([ankle[0], TOE if pitch > 0 else HEEL, 0 if pitch < 0 else .016])
        at = pivot + G @ (ankle - pivot) + [x, y, z]
        G0, P0 = self.where("Root")
        ahead = self.where("Hips")[0] @ rz(k * knee) @ np.array([k * .10, -1., 0])
        self._reach("Leg" + s, "Knee" + s, "Foot" + s, P0 + G0 @ at, ahead, (0, -1, 0))
        self._aim("Foot" + s, G0 @ G)
        self.R["Toe" + s] = rx(-max(pitch, 0) * .85) if z < .02 else I
        return self

    def leg(self, k, swing=0., out=0., bend=5., foot=0.):
        """Leg by angles, for when no ground is involved."""
        s = side(k)
        self.R["Leg" + s] = ry(-k * out) @ rx(-swing)
        self.R["Knee" + s] = rx(bend)
        self.R["Foot" + s] = rx(foot)
        return self
