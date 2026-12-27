"""Turns the stored shapes and light into the files of the website.

    python -I write.py <assets> <work folder> <public folder>
"""
import json
import pathlib
import struct
import sys

if sys.flags.isolated:  # -I leaves out the packages installed for the user
    import site
    sys.path.append(site.getusersitepackages())
import numpy as np
from PIL import Image
from scipy.ndimage import distance_transform_edt

assets, work, public = (pathlib.Path(p) for p in sys.argv[1:4])
public.mkdir(parents=True, exist_ok=True)
GROUPS = ("sun", "sky", "desk", "room", "wash")
CURVE = 50.0  # how much room the darker tones get in the stored light
PAPERS = json.loads((pathlib.Path(__file__).parent.parent / "Frontend/src/workspace/papers.json").read_text())
said = {}


def save(image, name, quality=84, **more):
    image.save(public / name, "WEBP", quality=quality, method=6, **more)
    said[name] = (public / name).stat().st_size


def store(a, top):
    """Light as eight bits a colour, with fine steps in the dark."""
    v = np.log2(1 + CURVE * np.clip(a, 0, top)) / np.log2(1 + CURVE * top)
    return Image.fromarray((v * 255 + 0.5).astype(np.uint8))


# ------------------------------------------------------------------ light

ranges = {}
for g in GROUPS:
    a, seen = np.load(work / f"clean-{g}.npy").astype(np.float32), np.load(work / f"light-{g}.npy")[..., 3] > 0
    near = distance_transform_edt(~seen, return_distances=False, return_indices=True)
    a = a[tuple(near)]
    ranges[g] = float(round(min(16.0, max(0.5, np.percentile(a.max(-1), 99.93) * 1.05)), 3))
    a = a[::-1]
    save(store(a, ranges[g]), f"light-{g}.webp", 88)
    n = a.shape[0] // 2
    half = a.reshape(n, 2, n, 2, 3).mean((1, 3))
    save(store(half, ranges[g]), f"light-{g}-s.webp", 88)

mirrors, reach = [], {}
for g in GROUPS:
    a = np.load(work / f"mirror-{g}.npy").astype(np.float32)[::-1]
    reach[g] = float(round(min(24.0, max(0.5, np.percentile(a.max(-1), 99.8) * 1.05)), 3))
    mirrors.append(np.asarray(store(a, reach[g])))
stack = Image.fromarray(np.concatenate(mirrors))
save(stack, "mirror.webp", 82); save(stack.resize((512, 1280), Image.LANCZOS), "mirror-s.webp", 82)

# Light on somebody who walks about: the average as a number, and how it differs by direction as shares of it.
raw, tops = b"", {}
for g in GROUPS:
    d = np.load(work / f"air-{g}.npz"); k = d["k"].reshape(len(d["zs"]), len(d["ys"]), len(d["xs"]), 9, 3)
    if g == "sun":
        # Where a ball hung inside a piece of furniture hardly any daylight gets to it. Such places take the light next to them.
        sky = np.load(work / "air-sky.npz")["k"].reshape(k.shape)[..., 0, :].mean(-1)
        good = sky > np.median(sky, axis=(0, 2), keepdims=True) * 0.06
        near = distance_transform_edt(~good, sampling=(0.57, 1.6, 0.6), return_distances=False, return_indices=True)
        print("places without light of their own:", int((~good).sum()), "of", good.size)
    k = k[tuple(near)]
    mean = np.maximum(k[..., 0, :], 1e-5); tops[g] = float(mean.max())
    head = np.sqrt(mean / tops[g]) * 65535
    rest = np.clip(k[..., 1:, :] / mean[..., None, :] / 2, -1, 1) * 127
    raw += head.round().astype("<u2").tobytes() + rest.round().astype(np.int8).tobytes()
(public / "air.bin").write_bytes(raw); said["air.bin"] = len(raw)
grid = {k: [float(d[k][0]), float(d[k][-1]), len(d[k])] for k in ("xs", "zs")} | {"ys": [float(v) for v in d["ys"]]}

# ------------------------------------------------------------------ pictures of the materials

files = assets


def side(img, n):
    return img.convert("RGB").resize((n, n), Image.LANCZOS)


def surface(folder, n, name, quality=80):
    """Relief in red and green and roughness in blue, in one picture."""
    r = np.asarray(side(Image.open(folder / "nor_gl.jpg"), n)); k = np.asarray(side(Image.open(folder / "Rough.jpg"), n))
    save(Image.fromarray(np.dstack([r[..., 0], r[..., 1], k[..., 0]])), name, quality)


for folder, name, n in (("herringbone_parquet", "floor", 1536), ("walnut_veneer", "walnut", 1024), ("curly_teddy_natural", "rug", 512)):
    save(side(Image.open(files / folder / "Diffuse.jpg"), n), f"{name}.webp", 76); surface(files / folder, n // 2 if name == "floor" else n, f"{name}-n.webp")
wall = side(Image.open(files / "beige_wall_001" / "nor_gl.jpg"), 512); save(wall, "wall-n.webp", 78)
n = 1536
save(side(Image.open(files / "shared/colour.png"), n), "things.webp", 80)
r, k = (np.asarray(side(Image.open(files / f"shared/{p}.png"), n)) for p in ("relief", "surface"))
save(Image.fromarray(np.dstack([r[..., 0], r[..., 1], k[..., 1]])), "things-n.webp", 80)

if (work / "town-night.png").exists():
    a, b = (Image.open(work / f"town-{w}.png").convert("RGB") for w in ("evening", "night"))
    both = Image.new("RGB", (a.width, a.height * 2)); both.paste(a, (0, 0)); both.paste(b, (0, a.height))
    save(both, "town.webp", 80)

# ------------------------------------------------------------------ shapes


class Glb:
    KINDS = {np.dtype("<f4"): 5126, np.dtype("u1"): 5121, np.dtype("<u4"): 5125}

    def __init__(self, extras):
        self.j = {"asset": {"version": "2.0", "generator": "workspace/write.py"}, "scene": 0, "scenes": [{"nodes": [], "extras": extras}], "nodes": [], "meshes": [], "accessors": [], "bufferViews": []}
        self.b = b""

    def put(self, a, target, normalized=False):
        a = np.ascontiguousarray(a); size = a.shape[1] if a.ndim > 1 else 1
        self.j["bufferViews"].append({"buffer": 0, "byteOffset": len(self.b), "byteLength": a.nbytes, "target": target, **({"byteStride": a.itemsize * size} if target == 34962 else {})})
        c = {"bufferView": len(self.j["bufferViews"]) - 1, "componentType": self.KINDS[a.dtype], "count": len(a), "type": ("SCALAR", "VEC2", "VEC3", "VEC4")[size - 1]}
        if normalized:
            c["normalized"] = True
        if target == 34962 and a.dtype == np.dtype("<f4"):
            c["min"], c["max"] = a.min(0).tolist(), a.max(0).tolist()
        self.b += a.tobytes(); self.b += b"\0" * (-len(self.b) % 4)
        self.j["accessors"].append(c)
        return len(self.j["accessors"]) - 1

    def mesh(self, name, parts, index, matrix=None, extras=None):
        at = {k: self.put(a, 34962, a.dtype == np.dtype("u1")) for k, a in parts.items()}
        m = {"name": name, "primitives": [{"attributes": at, "indices": self.put(index.astype("<u4").ravel(), 34963)}]}
        self.j["meshes"].append(m)
        node = {"name": name, "mesh": len(self.j["meshes"]) - 1}
        if extras:
            node["extras"] = extras
        if matrix is not None:
            node["matrix"] = np.asarray(matrix).T.ravel().tolist()
        self.j["nodes"].append(node); self.j["scenes"][0]["nodes"].append(len(self.j["nodes"]) - 1)

    def write(self, path):
        self.j["buffers"] = [{"byteLength": len(self.b)}]
        j = json.dumps(self.j).encode(); j += b" " * (-len(j) % 4)
        path.write_bytes(struct.pack("<4sIIII", b"glTF", 2, 28 + len(j) + len(self.b), len(j), 0x4E4F534A) + j + struct.pack("<II", len(self.b), 0x004E4942) + self.b)


def weld(parts):
    """Corners that are the same in every way become one point."""
    rows = np.concatenate([np.round(a.reshape(len(a), -1).astype(np.float64) * s).astype(np.int64) for a, s in parts.values()], 1)
    _, first, index = np.unique(rows, axis=0, return_index=True, return_inverse=True)
    return {k: a[first] for k, (a, _) in parts.items()}, index.reshape(-1, 3)


def tinted(tint, rough, metal):
    """Colour by its square root, which keeps the dark ones apart. The last number is how rough it is, and above half it is metal."""
    c = np.sqrt(np.clip(tint, 0, 1)); s = np.clip(rough, 0, 1) * 0.49 + (metal > 0.5) * 0.51
    return np.round(np.column_stack([c, s]) * 255).astype(np.uint8)


d = np.load(work / "shapes.npz"); kinds, papers = list(d["kinds"]), list(d["papers"])
P, N, UV, UL = d["p"][d["v"]], d["n"], d["uv"], d["light"]
# Two books lie on the small table while the light is worked out. On the site the jar for questions stands on the shade they leave (see jar.ts).
books = (d["kind"] == kinds.index("paint")) & ((P > (-3.80, 0.461, -0.94)) & (P < (-3.50, 0.60, -0.62))).all((1, 2))
glb = Glb({"light": ranges, "mirror": reach, "air": tops, "grid": grid, "curve": CURVE})
count = {}
for i, kind in enumerate(kinds):
    for glow in ((1, 2, 0) if kind == "glow" else (None,)):
        on = (d["kind"] == i) & ~books
        if glow is not None:
            on &= d["glow"] == glow
        if not on.any() or kind == "screen":
            continue
        # The underside of the floor and everything that looks straight into a wall is never seen.
        n = int(on.sum()) * 3
        parts = {"POSITION": (P[on].reshape(n, 3).astype("<f4"), 1e4), "NORMAL": (N[on].reshape(n, 3).astype("<f4"), 200)}
        extras = {"kind": kind}
        if kind not in ("paint", "glow"):
            uv = UV[on].astype(np.float64)
            if kind == "paper":
                w, h = PAPERS["size"]
                for t, name in enumerate(papers):
                    x, y, a, b = PAPERS[name]; mine = d["paper"][on] == t
                    uv[mine] = uv[mine] * (a - 3, b - 3) + (x + 1.5, h - y - b + 1.5)
                uv /= (w, h)
            uv = uv.reshape(n, 2); low = np.floor(uv.min(0)) if kind in ("floor", "walnut", "rug", "plaster") else np.zeros(2)
            span = float(max(1, np.ceil((uv - low).max() * 8) / 8)); extras["tile"] = span
            parts["TEXCOORD_0"] = (((uv - low) / span).astype("<f4"), 2e4)
        if kind != "glow":
            parts["TEXCOORD_1"] = (UL[on].reshape(n, 2).astype("<f4"), 2e4)
        if kind in ("paint", "glow", "plaster"):
            parts["COLOR_0"] = (tinted(d["tint"][on].reshape(n, 3), d["rough"][on].ravel(), d["metal"][on].ravel()), 1)
        out, index = weld(parts)
        name = kind if glow is None else {0: "glow desk", 1: "glow room", 2: "glow wash"}[glow]
        glb.mesh(name, out, index, extras=extras); count[name] = (len(index), len(out["POSITION"]))
for name in sorted({k.split("/")[0] for k in d.files if "/" in k}):
    s = {k: d[f"{name}/{k}"] for k in ("p", "v", "n", "uv", "tint", "rough", "metal", "place")}
    n = len(s["v"]) * 3
    parts = {"POSITION": (s["p"][s["v"]].reshape(n, 3).astype("<f4"), 2e4), "NORMAL": (s["n"].reshape(n, 3).astype("<f4"), 200)}
    if name.startswith("screen"):
        parts["TEXCOORD_0"] = (s["uv"].reshape(n, 2).astype("<f4"), 2e4)
    else:
        parts["COLOR_0"] = (tinted(s["tint"].reshape(n, 3), s["rough"].ravel(), s["metal"].ravel()), 1)
    out, index = weld(parts); glb.mesh(name, out, index, None if name == "chair" else s["place"], {"live": True}); count[name] = (len(index), len(out["POSITION"]))
glb.write(work / "room.glb"); said["room.glb, before packing"] = (work / "room.glb").stat().st_size
print("ranges", ranges, "mirrors", reach)
print("triangles and points", count, "in all", tuple(int(sum(c[i] for c in count.values())) for i in (0, 1)))
print(", ".join(f"{k} {v / 1024:.0f} KB" for k, v in said.items()))
