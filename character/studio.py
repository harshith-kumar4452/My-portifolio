"""Plain coloured materials, and a small lighting studio that renders on a processor alone."""
import bpy
import numpy as np
from mathutils import Vector

from figure import COLOURS, SHINY


def linear(hex_colour):
    """'#rrggbb' to the values Blender and glTF expect."""
    c = np.array([int(hex_colour[i:i + 2], 16) / 255 for i in (1, 3, 5)])
    return np.where(c <= .04045, c / 12.92, ((c + .055) / 1.055) ** 2.4)


def materials():
    out = {}
    for name, colour in COLOURS.items():
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        m.use_backface_culling = True
        p = m.node_tree.nodes["Principled BSDF"]
        p.inputs["Base Color"].default_value = (*linear(colour), 1)
        p.inputs["Roughness"].default_value = .32 if name in SHINY else .65
        out[name] = m
    return out


def clear():
    bpy.ops.wm.read_factory_settings(use_empty=True)


def stage(size=(640, 640), samples=24, backdrop="#d9d3c6"):
    """Key, fill and rim lights with a plain backdrop."""
    s = bpy.context.scene
    s.render.engine = "CYCLES"
    s.cycles.device = "CPU"
    s.cycles.samples = samples
    s.cycles.use_denoising = True
    s.cycles.max_bounces = 4
    s.render.resolution_x, s.render.resolution_y = size
    s.view_settings.view_transform = "Standard"
    s.render.film_transparent = backdrop is None
    world = bpy.data.worlds.new("Studio")
    world.use_nodes = True
    world.node_tree.nodes["Background"].inputs[0].default_value = (*linear(backdrop or "#d9d3c6"), 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .62
    s.world = world
    for name, at, power, area, tint in (("Key", (-1.9, -2.6, 3.0), 105, 1.4, "#fff3e2"), ("Fill", (2.6, -2.0, 1.6), 34, 2.4, "#dfe8ff"),
                                        ("Rim", (1.4, 2.4, 2.8), 130, 1.0, "#ffffff")):
        light = bpy.data.lights.new(name, "AREA")
        light.energy, light.size, light.color = power, area, linear(tint)
        ob = bpy.data.objects.new(name, light)
        ob.location = at
        ob.rotation_euler = (Vector((0, 0, 1.0)) - Vector(at)).to_track_quat("-Z", "Y").to_euler()
        s.collection.objects.link(ob)
    cam = bpy.data.objects.new("Camera", bpy.data.cameras.new("Camera"))
    cam.data.lens = 85
    s.collection.objects.link(cam)
    s.camera = cam
    return cam


def aim(cam, target, turn, height, distance):
    """Put the camera on a circle round the target. turn is in degrees: 0 looks him in the face."""
    a = np.radians(turn)
    target = Vector(target)
    cam.location = target + Vector((np.sin(a) * distance, -np.cos(a) * distance, height))
    cam.rotation_euler = (target - cam.location).to_track_quat("-Z", "Y").to_euler()


def shoot(path):
    bpy.context.scene.render.filepath = path
    bpy.ops.render.render(write_still=True)
