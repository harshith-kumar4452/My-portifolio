"""Runs all the steps from the downloaded materials to the files of the website, one after the other.

    python make.py <blender> <assets> <work folder> [size] [samples] [steps]

`steps` is a list like prepare,light,clean,air,mirror,town,write,pack. Without it everything is made.
At 2048 points and 96 samples it takes about an hour and a half on a laptop. It runs with low priority, so the computer stays usable.
"""
import pathlib
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
PUBLIC = HERE.parent / "Frontend" / "public" / "workspace"
GROUPS = ("sun", "sky", "desk", "room", "wash")

blender, assets, work = sys.argv[1], pathlib.Path(sys.argv[2]).resolve(), pathlib.Path(sys.argv[3]).resolve()
size, samples = (int(sys.argv[i]) if len(sys.argv) > i else d for i, d in ((4, 2048), (5, 96)))
steps = sys.argv[6].split(",") if len(sys.argv) > 6 else ["prepare", "light", "clean", "air", "mirror", "town", "write", "pack"]
low = getattr(subprocess, "BELOW_NORMAL_PRIORITY_CLASS", 0)


def run(*command):
    t = time.time()
    r = subprocess.run([str(c) for c in command], capture_output=True, text=True, encoding="utf8", errors="replace", creationflags=low)
    said = [l for l in r.stdout.splitlines() if l.strip() and not any(k in l for k in ("INFO", "CUEW", "Info:", "Blender", "Read blend", "Saved:", "Fra:"))]
    print(f"[{time.time() - t:5.0f} s] {' '.join(str(c) for c in command[5:])}\n   " + "\n   ".join(said[-6:]), flush=True)
    if r.returncode or "Traceback" in r.stdout + r.stderr:
        sys.exit(r.stdout[-3000:] + r.stderr[-3000:])


def draw(script, *args):
    run(blender, "-b", "--factory-startup", "-P", HERE / script, "--", *args)


for step in steps:
    if step == "prepare":
        run(sys.executable, "-I", HERE / "shared.py", assets); draw("bake.py", "prepare", assets, work, size)
    elif step == "light":
        for g in GROUPS:
            draw("bake.py", "light", work, g, samples)
    elif step == "clean":
        for g in GROUPS:
            draw("bake.py", "clean", work, g)
    elif step == "air":
        for g in GROUPS:
            draw("bake.py", "air", assets, work, g, 384)
    elif step == "mirror":
        for g in GROUPS:
            draw("bake.py", "mirror", assets, work, g, samples)
    elif step == "town":
        for w in ("evening", "night"):
            draw("town.py", work, w, samples // 3, 2048)
    elif step == "write":
        run(sys.executable, "-I", HERE / "write.py", assets, work, PUBLIC)
    elif step == "pack":
        run("node", HERE / "pack.mjs", work / "room.glb", PUBLIC / "room.glb")
print("done")
