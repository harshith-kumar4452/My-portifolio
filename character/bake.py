"""Turns the skeleton and the poses into Blender's bones and animation curves."""
import bpy
import numpy as np
from mathutils import Matrix, Vector

from figure import JOINTS
from rig import HEAD, PARENT, I


def armature():
    data = bpy.data.armatures.new("Rig")
    ob = bpy.data.objects.new("Rig", data)
    bpy.context.scene.collection.objects.link(ob)
    bpy.context.view_layer.objects.active = ob
    bpy.ops.object.mode_set(mode="EDIT")
    for name, at in HEAD.items():
        b = data.edit_bones.new(name)
        b.head, b.tail, b.roll = at, at + [0, 0, .06], 0
        if PARENT[name]:
            b.parent = data.edit_bones[PARENT[name]]
    bpy.ops.object.mode_set(mode="OBJECT")
    for b in ob.pose.bones:
        b.rotation_mode = "QUATERNION"
    return ob


MOVES = ("Root", "Hips", "Football", "Laptop", "Book", "OrbL", "OrbR")  # everything else only turns


def quaternions(ob, pose):
    """Blender's per-bone values for a pose."""
    out = {}
    for name in JOINTS:
        M = ob.data.bones[name].matrix_local.to_3x3()
        R = Matrix(np.asarray(pose.R.get(name, I)).tolist())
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
        if not still or bone in ("Root", "Hips"):
            for i in range(4):
                curve(f'pose.bones["{bone}"].rotation_quaternion', i, q[:, i], bone)
        if sampled[0][bone][1] is not None:
            loc = np.array([list(s[bone][1]) for s in sampled])
            if np.abs(loc).max() > 1e-5 or bone in ("Root", "Hips"):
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
