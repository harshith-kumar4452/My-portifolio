"""Puts the pictures of all small things into one shared picture, and draws the leaves.

    python -I shared.py <assets>

Writes shared/colour.png, shared/surface.png (roughness in green, metal in blue), shared/relief.png and shared/tiles.json.
"""
import json
import math
import pathlib
import random
import sys

if sys.flags.isolated:  # -I leaves out the packages installed for the user
    import site
    sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image, ImageChops, ImageDraw, ImageFilter

files = pathlib.Path(sys.argv[1]); out = files / "shared"; out.mkdir(exist_ok=True)
SIZE = 2048
# name: (left, top, width, height) in points of the shared picture
PLACES = {
    "mid_century_lounge_chair": (0, 0, 1024, 1024), "desk_lamp_arm_01": (1024, 0, 512, 512), "potted_plant_04": (1536, 0, 512, 512),
    "stationery_supplies": (1024, 512, 512, 512), "office_notepads": (1536, 512, 512, 512), "leaf": (0, 1024, 768, 1024), "blade": (768, 1024, 192, 1024),
}
colour, surface, relief = Image.new("RGB", (SIZE, SIZE), "#808080"), Image.new("RGB", (SIZE, SIZE), (255, 153, 0)), Image.new("RGB", (SIZE, SIZE), (128, 128, 255))


def leaf(w, h):
    """A dark, slightly glossy leaf with pale veins. Its foot is at the bottom."""
    s = 2
    img = Image.new("RGB", (w * s, h * s), "#2c4a22")
    d = ImageDraw.Draw(img); rnd = random.Random(3)
    veins, bump = Image.new("L", img.size, 0), Image.new("L", img.size, 128)
    v, b = ImageDraw.Draw(veins), ImageDraw.Draw(bump)
    # Patches of slightly different green between the side veins.
    n = 9
    for side in (-1, 1):
        for i in range(n + 1):
            y0 = h * s * (0.97 - i * 0.98 / n); y1 = y0 - h * s * 0.98 / n
            rise = h * s * 0.13
            c = (40 + rnd.randint(-5, 6), 72 + rnd.randint(-8, 9), 32 + rnd.randint(-5, 5))
            x0, x1 = w * s / 2, w * s / 2 + side * w * s / 2
            d.polygon([(x0, y0), (x1, y0 - rise), (x1, y1 - rise), (x0, y1)], fill=c)
            b.polygon([(x0, y0), (x1, y0 - rise), (x1, y1 - rise), (x0, y1)], fill=138)
            pts = [(x0 + (x1 - x0) * t, y0 - rise * t ** 0.8) for t in np.linspace(0, 1, 14)]
            v.line(pts, fill=165, width=int(3.2 * s)); b.line(pts, fill=96, width=int(9 * s))
            for k in range(1, 5):
                q = pts[k * 2 + 2]
                v.line([q, (q[0] + side * rnd.uniform(8, 30) * s, q[1] - rnd.uniform(28, 52) * s)], fill=70, width=s)
    v.line([(w * s / 2, h * s), (w * s / 2, 0)], fill=235, width=int(9 * s)); b.line([(w * s / 2, h * s), (w * s / 2, 0)], fill=70, width=int(18 * s))
    veins = veins.filter(ImageFilter.GaussianBlur(1.6 * s))
    img = Image.composite(Image.new("RGB", img.size, "#a9b66a"), img.filter(ImageFilter.GaussianBlur(7 * s)), veins)
    # Lighter towards the rim, darker in the middle, as leaves are.
    g = np.asarray(img).astype(np.float32); xx = np.abs(np.linspace(-1, 1, w * s))[None, :, None]; yy = np.linspace(1, 0, h * s)[:, None, None]
    g *= 0.9 + 0.22 * xx ** 2 + 0.06 * yy; g += np.random.default_rng(1).normal(0, 3, g.shape[:2])[..., None]
    return Image.fromarray(g.clip(0, 255).astype(np.uint8)).resize((w, h), Image.LANCZOS), bump.filter(ImageFilter.GaussianBlur(5 * s)).resize((w, h), Image.LANCZOS)


def blade(w, h):
    """The banded green of a snake plant, with its yellow edges."""
    rng = np.random.default_rng(4)
    y, x = np.mgrid[0:h, 0:w]
    u = np.abs(x / w * 2 - 1)
    wob = sum(math.pow(0.55, k) * np.sin(x / w * (5 + 7 * k) + rng.uniform(0, 6)) for k in range(4)) * 13
    band = np.sin((y + wob) / h * 2 * math.pi * 21 + 1.8 * np.sin(y / h * 9))
    t = 1 / (1 + np.exp(-(band - 0.15) * 4))[..., None]
    c = np.array([46, 74, 44]) * (1 - t) + np.array([132, 152, 112]) * t
    edge = 1 / (1 + np.exp(-(u - 0.8) * 40))[..., None]
    c = c * (1 - edge) + np.array([196, 182, 98]) * edge
    c = c + rng.normal(0, 3, (h, w, 1))
    return Image.fromarray(c.clip(0, 255).astype(np.uint8)), Image.fromarray((128 + 20 * np.sin(x / w * 40) * (1 - u)).astype(np.uint8))


def normals(bump, strength):
    b = np.asarray(bump).astype(np.float32) / 255
    dx, dy = np.gradient(b, axis=1) * strength, np.gradient(b, axis=0) * strength
    n = np.stack([-dx, dy, np.ones_like(b)], -1); n /= np.linalg.norm(n, axis=-1, keepdims=True)
    return Image.fromarray(((n * 0.5 + 0.5) * 255).astype(np.uint8))


for name, (x, y, w, h) in PLACES.items():
    if name in ("leaf", "blade"):
        c, b = (leaf if name == "leaf" else blade)(w, h)
        colour.paste(c, (x, y)); relief.paste(normals(b, 9), (x, y)); surface.paste((255, 110 if name == "leaf" else 100, 0), (x, y, x + w, y + h))
        continue
    t = files / name / "textures"
    get = lambda k: Image.open(next(t.glob(f"*_{k}_*"))).convert("RGB").resize((w, h), Image.LANCZOS)
    c = get("diff")
    if name == "desk_lamp_arm_01":  # black enamel instead of orange; the inside of the shade stays white
        g = np.asarray(c).astype(np.float32); orange = np.clip((g[..., 0] - g[..., 2] - 60) / 90, 0, 1)[..., None]
        shade = g.mean(-1, keepdims=True) / 125
        g = g * (1 - orange) + np.array([168, 62, 34]) * shade * orange
        c = Image.fromarray(g.clip(0, 255).astype(np.uint8))
    colour.paste(c, (x, y)); surface.paste(get("arm"), (x, y)); relief.paste(get("nor_gl"), (x, y))
colour.save(out / "colour.png"); surface.save(out / "surface.png"); relief.save(out / "relief.png")
# Where each picture is, counted from the lower left corner.
(out / "tiles.json").write_text(json.dumps({k: [x / SIZE, 1 - (y + h) / SIZE, w / SIZE, h / SIZE] for k, (x, y, w, h) in PLACES.items()}))
print("shared picture", colour.size)
