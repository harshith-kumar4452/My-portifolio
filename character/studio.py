"""Materials, the eye texture, and a small lighting studio that renders on a processor alone."""
import bpy
import numpy as np
from mathutils import Vector

from geo import srgb


def eye_image(size=256):
    """Painted iris: dark rim, warm brown lit from below, two catchlights."""
    y, x = np.mgrid[0:size, 0:size]
    u, v = (x + .5) / size * 2 - 1, (y + .5) / size * 2 - 1  # v is up, as in UV space
    r = np.hypot(u, v)
    aa = 2.5 / size

    def disc(radius, cx=0., cy=0., soft=aa):
        return np.clip((radius - np.hypot(u - cx, v - cy)) / soft + .5, 0, 1)[..., None]

    white = srgb("#f7f3ec") * np.ones((size, size, 3))
    white = white * (1 - .30 * np.clip((v - .12) / .55, 0, 1)[..., None])  # shade cast by the upper lid
    warm = np.clip((.30 - v) / .75, 0, 1)[..., None]
    angle = np.arctan2(v, u)
    fibres = (1 + .16 * np.sin(angle * 34) * np.sin(angle * 11 + 1))[..., None]
    iris = (srgb("#2a130b") * (1 - warm) + srgb("#74401f") * warm) * fibres
    img = white
    img = img * (1 - disc(.56)) + srgb("#140906") * disc(.56)
    img = img * (1 - disc(.50, soft=.10)) + iris * disc(.50, soft=.10)
    img = img * (1 - disc(.25, soft=.03)) + srgb("#070403") * disc(.25, soft=.03)
    img = img * (1 - disc(.115, -.17, .21)) + disc(.115, -.17, .21)
    img = img * (1 - .75 * disc(.055, .19, -.20)) + .75 * disc(.055, .19, -.20)
    encoded = np.where(img <= .0031308, img * 12.92, 1.055 * np.clip(img, 0, None) ** (1 / 2.4) - .055)
    image = bpy.data.images.new("mini-harshith-eye", size, size)
    image.pixels.foreach_set(np.concatenate([np.clip(encoded, 0, 1), np.ones((size, size, 1))], -1).astype(np.float32).ravel())
    image.pack()
    return image


def normal_image(name, height, strength):
    """A tiling normal map from a height field."""
    gx = (np.roll(height, -1, 1) - np.roll(height, 1, 1)) * strength
    gy = (np.roll(height, -1, 0) - np.roll(height, 1, 0)) * strength
    n = np.stack([-gx, -gy, np.ones_like(gx)], -1)
    n = n / np.linalg.norm(n, axis=-1, keepdims=True) * .5 + .5
    h, w = height.shape
    image = bpy.data.images.new(name, w, h)
    image.colorspace_settings.name = "Non-Color"
    image.pixels.foreach_set(np.concatenate([n, np.ones((h, w, 1))], -1).astype(np.float32).ravel())
    image.pack()
    return image


def noise(size, low, high, seed, stretch=1.0):
    """Tiling noise holding only the wavelengths between two frequencies, scaled to -1..1."""
    rng = np.random.default_rng(seed)
    f = np.fft.fftfreq(size) * size
    fx, fy = np.meshgrid(f, f * stretch)
    r = np.hypot(fx, fy)
    band = np.exp(-(((r - (low + high) / 2) / ((high - low) / 2 + 1e-6)) ** 2))
    out = np.fft.ifft2(np.fft.fft2(rng.normal(size=(size, size))) * band).real
    return out / np.abs(out).max()


def textures(size=256):
    v, u = np.mgrid[0:size, 0:size] / size
    # Strands run along v and wander a little. Built from whole waves so the picture tiles.
    rng = np.random.default_rng(3)
    drift = .012 * np.sin(2 * np.pi * v) + .006 * np.sin(4 * np.pi * v + 1)
    strands = sum(rng.uniform(.3, 1) * np.sin(2 * np.pi * (k * (u + drift) + rng.uniform())) for k in (5, 8, 11, 14, 19, 23, 31))
    # Ribbed knit for collar, cuffs and hem.
    rib = np.abs(np.sin(np.pi * u * 8)) ** .7 + .10 * np.sin(2 * np.pi * (v * 24 + np.abs((u * 8) % 1 - .5)))
    # Soft folds with a trace of weave.
    folds = 1 - np.abs(noise(size, 1, 5, 5, 1.7)) * 1.6
    weave = np.sin(2 * np.pi * (u + v) * 48) * np.sin(2 * np.pi * (u - v) * 48)
    return {"strands": normal_image("hair-strands", strands, .55), "rib": normal_image("knit-rib", rib, 1.6),
            "folds": normal_image("cloth-folds", folds, 5.0), "weave": normal_image("cloth-weave", folds * 1.3 + weave * .05, 4.0)}


def materials(detail=True):
    """Few materials, tinted by vertex colour, so the whole figure is a handful of draw calls."""
    out, maps = {}, textures(256 if detail else 128)

    def make(name, rough, metal=0., glow=None, bump=None, amount=1.0):
        m = bpy.data.materials.new(name)
        m.use_nodes = True
        tree = m.node_tree
        bsdf = tree.nodes["Principled BSDF"]
        colour = tree.nodes.new("ShaderNodeVertexColor")
        colour.layer_name = "Colour"
        tree.links.new(colour.outputs["Color"], bsdf.inputs["Base Color"])
        bsdf.inputs["Roughness"].default_value = rough
        bsdf.inputs["Metallic"].default_value = metal
        if glow:
            bsdf.inputs["Emission Color"].default_value = (*srgb(glow), 1)
            bsdf.inputs["Emission Strength"].default_value = 1.0
        if bump and (detail or bump == "strands"):
            texture = tree.nodes.new("ShaderNodeTexImage")
            texture.image = maps[bump]
            normal = tree.nodes.new("ShaderNodeNormalMap")
            normal.inputs["Strength"].default_value = amount
            tree.links.new(texture.outputs["Color"], normal.inputs["Color"])
            tree.links.new(normal.outputs["Normal"], bsdf.inputs["Normal"])
        out[name] = m
        return tree, bsdf

    make("skin", .55)
    make("hair", .50, bump="strands", amount=.9)
    make("rib", .85, bump="rib")
    make("satin", .44, bump="folds", amount=.42)
    make("cloth", .90, bump="weave", amount=.36)
    make("gloss", .30)
    make("metal", .32, metal=.9)
    make("glow", .5, glow="#c8f04a")
    tree, bsdf = make("eye", .12)
    texture = tree.nodes.new("ShaderNodeTexImage")
    texture.image = eye_image(256 if detail else 128)
    tree.links.new(texture.outputs["Color"], bsdf.inputs["Base Color"])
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
    world.node_tree.nodes["Background"].inputs[0].default_value = (*srgb(backdrop or "#d9d3c6"), 1)
    world.node_tree.nodes["Background"].inputs[1].default_value = .62
    s.world = world
    for name, at, power, area, tint in (("Key", (-1.9, -2.6, 3.0), 95, 1.4, "#fff3e2"), ("Fill", (2.6, -2.0, 1.6), 30, 2.4, "#dfe8ff"),
                                        ("Rim", (1.4, 2.4, 2.8), 120, 1.0, "#ffffff")):
        light = bpy.data.lights.new(name, "AREA")
        light.energy, light.size, light.color = power, area, srgb(tint)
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
