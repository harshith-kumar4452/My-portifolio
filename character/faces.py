"""Harshith's face shapes. Each is a whole expression or one movement of the eyes, brows or lips, made by moving the
tagged pieces of the face. The website blends them."""
import numpy as np

PRESETS = {
    "Neutral": {}, "Smiling": dict(sm=.92, jaw=.22), "Laughing": dict(sm=1, jaw=.9, blink=1), "Excited": dict(up=1, jaw=.8, sm=.65),
    "Surprised": dict(up=1, jaw=1, round=.46), "Thinking": dict(side=.9, up=-.4, sm=-.45), "Confused": dict(skew=1, side=-.7),
    "Concerned": dict(skew=-.22, sm=-1, up=.35), "Winking": dict(wink=1, sm=.7), "Listening": dict(up=.55), "Speaking": dict(jaw=.5),
    "Celebrating": dict(up=.6, jaw=1, sm=.85), "Sleeping": dict(blink=1, up=-1, sm=-.6), "Blink": dict(blink=1),
    "LookLeft": dict(side=-1), "LookRight": dict(side=1), "LookUp": dict(look=1), "LookDown": dict(look=-1),
    "BrowL": dict(left=1), "BrowR": dict(right=1), "Jaw": dict(jaw=1), "AA": dict(jaw=1), "EE": dict(sm=.8, jaw=.2),
    "OH": dict(round=.6, jaw=.9), "OU": dict(round=.75, jaw=.25), "MBP": dict(close=1),
}
CLOSED = ("Concerned", "Sleeping", "Thinking", "Confused", "Surprised", "Neutral")


def move(name, tag, v):
    """One tagged piece in one face shape. Works in metres, as the original did."""
    k, v = PRESETS[name], v * .001
    x, y, z = v.T.copy()
    i = np.where(x > 0, 1, -1)
    if tag.startswith(("eye", "iris")):
        if name in ("Smiling", "Winking"):
            z = .982 + (z - .982) * .91 + .002
        if name in ("Excited", "Surprised"):
            z = .982 + (z - .982) * 1.12
        if name == "Surprised" and tag.startswith("iris"):
            x, z = i * .051 + (x - i * .051) * .82, .982 + (z - .982) * .8
        t = np.where(i == 1, k.get("blink", k.get("wink", 0)), k.get("blink", 0))
        z = .983 + (z - .983) * (1 - .95 * t)
        y = y + t * (.032 if tag.startswith(("iris", "eyeWhite")) else -.009)
        if tag.startswith("eye") and "White" not in tag:
            z = z + t * (.002 - .005 * ((np.abs(x) - .054) / .033) ** 2)
        if tag.startswith("iris"):
            x, y, z = x + .007 * k.get("side", 0), y + .002 * i * k.get("side", 0), z + .004 * k.get("look", 0)
    elif tag.startswith("brow"):
        tilt = {"Concerned": -.014, "Thinking": -.006, "Confused": i * .011, "Sleeping": -.005, "Laughing": .004, "Winking": i * -.006}.get(name, 0)
        z = z + tilt * (np.abs(x) - .055) / .04
        if name in ("Smiling", "Excited", "Surprised", "Laughing"):
            z = z + .006 * (1 - ((np.abs(x) - .055) / .04) ** 2)
        z = z + .01 * (k.get("up", 0) + i * k.get("skew", 0) + np.where(i == 1, k.get("left", 0), k.get("right", 0)))
    else:
        z = z + (z - .921) * k.get("jaw", 0) * 1.26 + .006 * (x / .036) ** 2 * k.get("sm", 0)
        x = x * (1 + .14 * k.get("sm", 0) - k.get("round", 0))
        if name in CLOSED:
            if tag != "mouth":
                y = y + .016
            if name == "Surprised":
                z = .917 + (z - .917) * .93
            else:
                z = .918 + (z - .918) * .27 + (-.006 if name == "Concerned" else .001) * (x / .036) ** 2
                if name == "Confused":
                    z = z + .004 * x / .036
        if k.get("close"):
            z = .918 + (z - .918) * .18
            y = y + (.006 if tag != "mouth" else 0)
    return np.stack([x, y, z], 1) * 1000


def shapes(face):
    """Every face shape for the Expression piece."""
    v, out = face.points(), {}
    for name in PRESETS:
        out[name] = v.copy()
        for tag, ids in face.tags.items():
            out[name][ids] = move(name, tag, v[ids])
    return out


def quiff(hair):
    """The two ways the wind can take his hair."""
    v = hair.points() * .001
    x, y, z = v.T
    w = np.clip((-y - .028) * 10, 0, 1) * np.clip((.09 - x) * 7, 0, 1)
    lift = np.stack([x, y - .006 * w, z + w * (.016 + .006 * np.sin(x * 32))], 1)
    sweep = np.stack([x - .018 * w, y - .004 * w, z + .009 * w * np.sin(21 * x)], 1)
    return {"Lift": lift * 1000, "Sweep": sweep * 1000}
