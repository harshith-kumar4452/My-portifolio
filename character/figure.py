"""Mini Harshith himself. The design, the proportions and every number here are Harshith's; this file only gives each
piece a name, so the website can recolour it or take it off.

Same axes as shapes.py: x is his left, -y the way he faces, z up, in millimetres.
"""
import numpy as np

from maths import smooth
from shapes import Part

# Default colours. The website looks materials up by these names, and the admin's avatar editor changes them.
COLOURS = {
    "skin": "#ab6243", "skin-deep": "#863e2d",
    "hair": "#19151a", "hair-shine": "#29232a", "brows": "#19151a", "beard": "#21191a",
    "eye-line": "#21191a", "eye-white": "#fffaf3", "iris": "#713818", "pupil": "#160e10", "mouth": "#46191b", "tongue": "#de6963",
    "jacket": "#191a21", "rib": "#25252b", "detail": "#303039", "trim": "#ff7610", "letter": "#fffaf3", "tee": "#f3f2f6",
    "trousers": "#25252b", "cuff": "#191a21", "pocket": "#303039", "gear": "#191a21", "panel": "#303039", "phones": "#191a21", "strap": "#19151a", "metal": "#484854", "shoes": "#f3f2f6", "laces": "#fffaf3", "glass": "#160e10",
    "screen": "#97deff", "book": "#087ac4", "paper": "#fffaf3", "ball-white": "#fffaf3", "ball-black": "#191a21",
}
SHINY = ("iris", "pupil", "glass", "screen")
SIDES = ((-1, "R"), (1, "L"))


def head(part):
    skin = part("Skin")
    skin.ball("skin", "Head", 0, -4, 1005, 133, 121, 137, e=.83, q=2)
    skin.ball("skin", "Head", 0, -24, 977, 126, 110, 87, e=.84, q=2.3)
    skin.ball("skin", "Head", 0, -123, 920, 54, 12, 19, q=1.3)
    skin.ball("skin", "Head", 0, -134, 949, 19, 15, 12, q=1.3)
    skin.ball("skin-deep", "Head", 91, -111, 955, 2, 2, 2)
    for i, _ in SIDES:
        skin.ball("skin", "Head", i * 132, 0, 948, 25, 19, 36)
        skin.ball("skin-deep", "Head", i * 138, -14, 949, 13, 6, 22)
        skin.ball("skin", "Head", i * 136, -19, 945, 7, 4, 12)
    skin.ball("skin", "Neck", 0, 0, 838, 54, 52, 76)

    beard = part("Beard")
    beard.ball("beard", "Head", 0, -8, 938, 124, 116, 82, e=.88, q=2.25)
    beard.ball("beard", "Head", 0, -132, 902, 11, 3, 5)
    lip = part("Moustache")
    for i, _ in SIDES:
        lip.tube("beard", "Head", [(0, -138, 933, 2), (i * 17, -138, 934, 6), (i * 39, -130, 933, 6), (i * 49, -120, 914, 7), (i * 56, -112, 908, 1)], q=1.35)


def expression(part):
    """Eyes, brows and mouth. Every piece is tagged, because the face shapes in faces.py move them by tag."""
    face = part("Expression", 1.43)
    for i, _ in SIDES:
        r = (0, 0, i * 18)
        face.ball("eye-line", "Head", i * 54, -118, 984, 35, 11, 27, e=.9, r=r, q=1.4, tag=f"eye{i}")
        face.ball("eye-white", "Head", i * 54, -119, 981, 34, 12, 25, e=.91, r=r, q=1.4, tag=f"eyeWhite{i}")
        iris = dict(tag=f"iris{i}")
        face.ball("pupil", "Head", i * 51, -129, 982, 21, 6, 23, r=r, q=1.35, **iris)
        face.ball("iris", "Head", i * 51, -131, 981, 19, 6, 20, r=r, q=1.25, **iris)
        face.ball("pupil", "Head", i * 51, -134, 984, 14, 5, 16, r=r, q=1.25, **iris)
        face.ball("eye-white", "Head", i * 51 - 5, -140, 993, 5, 2, 5, **iris)
        face.ball("eye-white", "Head", i * 51 + 7, -138, 974, 2, 1, 2, **iris)
        face.tube("brows", "Head", [(i * 20, -126, 1023, 5), (i * 30, -126, 1025, 9), (i * 74, -112, 1026, 9), (i * 96, -93, 1018, 1)], .69, 1.5, tag=f"brow{i}")

    def arc(v):
        """The lips follow the curve of the face and turn up at the corners."""
        c = (v[:, 0] / 36) ** 2
        return v + np.stack([0 * c, 4 * c, 6 * c - 2], 1)

    face.ball("mouth", "Head", 0, -136, 918, 36, 3, 7, e=.8, q=1.7, tag="mouth", shape=arc)
    face.ball("eye-white", "Head", 0, -138, 921, 31, 2, 3, e=.6, q=1.35, tag="teeth", shape=arc)
    face.ball("tongue", "Head", 0, -138, 914, 19, 1, 2, tag="tongue", shape=arc)


def hair(part):
    crop = part("Crop")
    crop.ball("hair", "Head", 0, 32, 1050, 151, 134, 137, e=.9, q=1.7)
    crop.ball("hair", "Head", 0, 66, 991, 136, 83, 101, q=1.4)
    for i, _ in SIDES:
        crop.tube("hair", "Head", [(i * 86, -58, 1119, 42), (i * 118, -46, 1071, 34), (i * 132, -27, 1018, 20), (i * 121, -44, 954, 2)], 1.55, 1.5)
        for j in range(4):
            crop.tube("hair", "Head", [(i * 63, 8 + j * 24, 1165 - j * 16, 7), (i * (135 - 5 * j), j * 23, 1114 - j * 13, 26),
                                       (i * (146 - 9 * j), 22 + j * 23, 1058 - j * 17, 17), (i * (132 - 13 * j), 50 + j * 18, 1000 - j * 18, 1)], 1.5)
    quiff = part("Hair")
    sin, cos = np.sin, np.cos
    for j in range(5):
        quiff.tube("hair", "Head", [(83, -66 + j * 18, 1090 + j * 6, 12), (47 - j * 14, -103 + j * 19, 1111 + j * 15, 32),
                                    (8 - j * 17, -121 + j * 20, 1090 + j * 19, 32 + 4 * sin(j * 3.7)), (-87 - j * 9, -103 + j * 15, 1064 + j * 20 + 8 * sin(j * 2), 25),
                                    (-151 - j * 2, -46 + j * 8, 1057 + j * 22 + 12 * cos(j * 4), 2)], 1.1, 1.5)
    quiff.tube("hair", "Head", [(66, -112, 1095, 12), (30, -137, 1092, 18), (-8, -144, 1050, 11), (-40, -145, 1042, 1)], 1, 1.5)
    quiff.tube("hair", "Head", [(55, -100, 1094, 14), (96, -89, 1108, 27), (146, -54, 1078, 22), (155, -12, 1041, 2)], 1.1, 1.5)
    # The fringe is overlapping curls, with fine ridges that follow the sweep.
    for j in range(4):
        x, z = j * 18, j * 24
        quiff.tube("hair", "Head", [(75 - x, -104 + j * 21, 1102 + z * .65, 4), (38 - x, -131 + j * 22, 1114 + z * .7, 14), (-11 - x, -150 + j * 22, 1086 + z, 17),
                                    (-79 - x * .7, -132 + j * 18, 1061 + z, 14), (-128 - x * .5, -102 + j * 11, 1078 + z, 5), (-132 - x * .5, -86 + j * 12, 1096 + z, .6)], .86, 1.22)
        quiff.tube("hair-shine", "Head", [(46 - x, -144 + j * 22, 1113 + z * .7, .5), (-11 - x, -165 + j * 22, 1088 + z, 2.2),
                                          (-75 - x * .7, -144 + j * 18, 1064 + z, 1.8), (-116 - x * .5, -117 + j * 11, 1073 + z, .4)], .7, .84)
    quiff.tube("hair", "Head", [(59, -104, 1104, 4), (26, -141, 1096, 10), (2, -151, 1067, 9), (-26, -151, 1043, 5), (-56, -139, 1045, .6)], .9, 1.45)
    quiff.tube("hair", "Head", [(58, -109, 1102, 5), (96, -116, 1103, 15), (118, -103, 1066, 14), (136, -74, 1035, 8), (148, -52, 1030, 1)], 1, 1.2)


def short(part):
    """The other haircut: a neat cap in place of the quiff. Not part of the original design."""
    cap = part("Short")
    cap.ball("hair", "Head", 0, -10, 1104, 139, 122, 66, e=.86, q=1.7)
    for j in range(5):
        x = -88 + j * 44
        cap.tube("hair", "Head", [(x + 30, 6, 1166 - abs(x) * .25, 6), (x + 12, -62, 1163 - abs(x) * .30, 21), (x - 6, -112, 1122 - abs(x) * .22, 19), (x - 20, -124, 1078 - abs(x) * .04, 3)], 1.25, 1.2)
        cap.tube("hair-shine", "Head", [(x + 22, -30, 1176 - abs(x) * .28, .5), (x + 8, -84, 1163 - abs(x) * .28, 2), (x - 8, -130, 1112 - abs(x) * .16, .5)], .8, .84)


def hands(part):
    skin = part("Skin")
    for i, d in SIDES:
        skin.ball("skin", "Wrist" + d, i * 219, -2, 440, 23, 35, 49, e=.8)
        skin.ball("skin", "Thumb" + d, i * 198, -32, 429, 12, 14, 29, e=.86, r=(-20, i * 20, 0))
        for j in range(4):
            skin.ball("skin", f"Digit{d}{j}", i * 220, j * 15 - 24, 399 + abs(1 - j) * 5, 13, 9, 28, e=.85, r=(0, i * 10, 0), q=.74)
        skin.ball("skin", "Foot" + d, i * 91, 0, 96, 38, 40, 44)


def jacket(part):
    top = part("Jacket")
    top.ball("jacket", "Chest", 0, 0, 651, 143, 92, 173, e=.47, q=1.45)
    top.ball("rib", "Chest", 0, 0, 493, 139, 91, 22, e=.43)
    top.ball("jacket", "Chest", 0, 4, 808, 105, 86, 42, e=.65)
    for i, d in SIDES:
        top.tube("detail", "Chest", [(i * 46, -90, 481, 4), (i * 45, -95, 654, 4), (i * 41, -93, 785, 4)])
        top.ball("trim", "Chest", i * 96, -87, 563, 5, 4, 40, e=.4, r=(0, -i * 24, 0))
        top.ball("jacket", "Arm" + d, i * 160, 0, 683, 54, 64, 110, e=.78, r=(0, -i * 17, 0))
        for z, x, w, h in ((555, 194, 55, 83), (526, 203, 55, 32), (499, 210, 43, 21)):
            top.ball("jacket" if z > 500 else "rib", "Elbow" + d, i * x, 0, z, w, w + 3, h, e=.62, r=(0, -i * 14, 0))
    letter = part("Letter")
    for x in (66, 89):
        letter.ball("letter", "Chest", x, -94, 704, 5, 4, 20, e=.28, r=(0, 4, 0))
    letter.ball("letter", "Chest", 78, -94, 704, 13, 4, 4, e=.32)
    tee = part("Tee")
    tee.ball("tee", "Chest", 0, -84, 645, 43, 14, 157, e=.38)
    tee.ball("tee", "Chest", 0, -46, 785, 70, 51, 29, e=.65)
    part("Skin").ball("skin", "Chest", 0, -53, 812, 51, 36, 29)


def shirt(part):
    """What he wears when the jacket is off: the same tee as a whole garment, and the arms that come with it."""
    top = part("Shirt")
    top.ball("tee", "Chest", 0, 0, 648, 130, 86, 170, e=.52, q=1.45)
    top.ball("tee", "Chest", 0, 2, 800, 92, 70, 34, e=.7)
    for i, d in SIDES:
        top.ball("tee", "Arm" + d, i * 152, 0, 708, 50, 57, 72, e=.72, r=(0, -i * 17, 0))
        top.ball("skin", "Arm" + d, i * 160, 0, 682, 37, 40, 90, e=.84, r=(0, -i * 17, 0))
        top.ball("skin", "Elbow" + d, i * 198, 0, 541, 30, 34, 79, e=.8, r=(0, -i * 14, 0))


def legs(part):
    low = part("Trousers")
    low.ball("trousers", "Hips", 0, 0, 467, 119, 78, 63, e=.62)
    shoes = part("Shoes")
    toe = lambda s: lambda v: {f"Foot{s}": 1 - smooth(-62, -98, v[:, 1]), f"Toe{s}": smooth(-62, -98, v[:, 1])}
    for i, d in SIDES:
        low.ball("trousers", "Leg" + d, i * 72, 0, 368, 68, 76, 132, e=.65, r=(0, -i * 5, 0))
        low.ball("trousers", "Knee" + d, i * 85, 0, 201, 62, 65, 105, e=.65, r=(0, -i * 4, 0))
        low.ball("trousers", "Knee" + d, i * 89, 0, 139, 63, 64, 33, e=.67)
        low.ball("cuff", "Knee" + d, i * 90, 0, 111, 47, 51, 23, e=.45)
        shoes.ball("shoes", toe(d), i * 91, -28, 44, 62, 100, 44, e=.65)
        shoes.ball("shoes", toe(d), i * 91, -30, 18, 65, 105, 18, e=.45, q=1.3)
        shoes.ball("shoes", "Foot" + d, i * 91, 3, 67, 58, 64, 36, e=.6)
        for j in range(3):
            shoes.ball("laces", "Foot" + d, i * 91, -77 + j * 17, 81 + j * 6, 35, 7, 5, e=.64, q=.77)


def wears(part):
    """Things he can put on and take off."""
    phones, pack, watch, pockets, glasses = (part(n) for n in ("Headphones", "Backpack", "Watch", "Pockets", "Glasses"))
    pack.ball("gear", "Chest", 0, 116, 647, 129, 69, 153, e=.46)
    pack.ball("panel", "Chest", 0, 158, 650, 118, 34, 137, e=.44)
    pack.ball("gear", "Chest", 0, 189, 596, 103, 25, 65, e=.42)
    pack.ball("panel", "Chest", 0, 207, 641, 103, 11, 21, e=.4)
    pack.ball("trim", "Chest", 0, 194, 708, 18, 3, 6, e=.4)
    pack.tube("gear", "Chest", [(-37, 124, 792, 9), (-25, 124, 822, 9), (25, 124, 822, 9), (37, 124, 792, 9)])
    for i, d in SIDES:
        pack.ball("trim", "Chest", i * 79, 218, 625, 9, 4, 37, e=.4)
        pack.tube("panel", "Chest", [(i * 116, -64, 641, 12), (i * 114, -71, 742, 15), (i * 114, -32, 796, 18), (i * 112, 48, 799, 16), (i * 108, 114, 734, 13)], .65)
        for a, m in ((0, "phones"), (12, "trim"), (18, "phones"), (24, "detail")):
            phones.ball(m, "Chest", i * (66 + a * .96), -87 - a * .7, 795, 21 if a == 0 else 9, 42 - a * .38, 43 - a * .38, e=.77, r=(0, 0, -i * 36))
        turned = dict(e=.4, r=(0, 0, i * 32))
        pockets.ball("pocket", "Leg" + d, i * 126, -36, 341, 31, 48, 68, **turned)
        pockets.ball("trim", "Leg" + d, i * 143, -84, 337, 9, 6, 54, **{**turned, "e": .38})
        pockets.ball("trousers", "Leg" + d, i * 133, -53, 392, 32, 48, 22, **{**turned, "e": .39})
        pockets.ball("metal", "Leg" + d, i * 138, -102, 387, 5, 3, 5)
        # Frames that sit just clear of his lashes, with arms back to the ears. Not part of the original outfit.
        a = np.linspace(0, 2 * np.pi, 13)
        lens = np.stack([i * 55 + 43 * np.cos(a), -143 + 26 * ((np.abs(55 + i * 43 * np.cos(a)) - 14) / 84) ** 2, 982 + 35 * np.sin(a), np.full(13, 3.4)], 1)
        glasses.tube("detail", "Head", lens, 1, .7)
        glasses.tube("detail", "Head", [(i * 97, -118, 990, 3.2), (i * 122, -80, 990, 3), (i * 137, -8, 984, 3)], 1, .7)
    glasses.tube("detail", "Head", [(-13, -143, 989, 3), (0, -146, 992, 3), (13, -143, 989, 3)], 1, .7)
    watch.ball("strap", "ElbowL", 215, 0, 472, 33, 39, 15, e=.46)
    watch.ball("detail", "ElbowL", 230, -35, 473, 21, 9, 22, e=.39)
    watch.ball("glass", "ElbowL", 230, -43, 473, 17, 4, 18, e=.38)
    watch.ball("trim", "ElbowL", 230, -47, 474, 9, 2, 3)


def props(part):
    """Things he picks up. Each has its own bone."""
    ball = part("football")
    c = np.array([0, -212, 84.])
    ball.ball("ball-white", "Football", *c, 83, 83, 83, q=1.35)
    turns = [(0, 0, 1), (0, 0, -1)] + [(.9 * np.cos(j * np.pi / 5), .9 * np.sin(j * np.pi / 5), .45 * (-1) ** j) for j in range(10)]
    for u in turns:
        u = np.array(u) / np.linalg.norm(u)
        pitch, turn = np.degrees(np.arccos(u[2])), np.degrees(np.arctan2(u[1], u[0])) + 90
        ball.ball("ball-black", "Football", *(c + u * 79), 25, 25, 6, e=.8, r=(pitch, 0, turn), q=.65)
    laptop = part("laptop")
    laptop.ball("metal", "Laptop", 0, -204, 563, 150, 97, 7, e=.2)
    laptop.ball("detail", "LaptopLid", 0, -296, 653, 150, 7, 94, e=.22, r=(-9, 0, 0))
    laptop.ball("screen", "LaptopLid", 0, -287, 653, 139, 5, 84, e=.2, r=(-9, 0, 0))
    laptop.ball("trim", "LaptopLid", 0, -306, 653, 15, 5, 15)
    book = part("book")
    for i, _ in SIDES:
        book.ball("book", "Book", i * 69, -210, 630, 78, 14, 81, e=.3, r=(20, 0, i * 18))
        book.ball("paper", "Book", i * 69, -199, 637, 75, 12, 78, e=.3, r=(20, 0, i * 18))
    orbs = part("orbs")
    orbs.ball("screen", "OrbL", 210, -190, 775, 42, 42, 42)
    orbs.ball("trim", "OrbR", -210, -190, 775, 42, 42, 42)


# Joints, in the same millimetres. Chest, Toe and LaptopLid are additions, so his back, feet and laptop can bend.
JOINTS = {
    "Root": (None, (0, 0, 0)), "Hips": ("Root", (0, 0, 484)), "Spine": ("Hips", (0, 0, 517)), "Chest": ("Spine", (0, 0, 610)),
    "Neck": ("Chest", (0, 0, 790)), "Head": ("Neck", (0, 0, 867)),
}
for _i, _d in SIDES:
    JOINTS.update({
        "Shoulder" + _d: ("Chest", (_i * 81, 0, 765)), "Arm" + _d: ("Shoulder" + _d, (_i * 136, 0, 752)),
        "Elbow" + _d: ("Arm" + _d, (_i * 182, 0, 603)), "Wrist" + _d: ("Elbow" + _d, (_i * 214, 0, 477)),
        "Thumb" + _d: ("Wrist" + _d, (_i * 206, -23, 449)),
        **{f"Digit{_d}{j}": ("Wrist" + _d, (_i * 222, j * 15 - 24, 420)) for j in range(4)},
        "Leg" + _d: ("Hips", (_i * 64, 0, 470)), "Knee" + _d: ("Leg" + _d, (_i * 80, 0, 263)),
        "Foot" + _d: ("Knee" + _d, (_i * 91, 0, 95)), "Toe" + _d: ("Foot" + _d, (_i * 91, -80, 14)),
    })
JOINTS.update({
    "Football": ("Root", (0, -212, 84)), "Laptop": ("Root", (0, -204, 563)), "LaptopLid": ("Laptop", (0, -304, 563)),
    "Book": ("Root", (0, -210, 630)), "OrbL": ("Root", (210, -190, 775)), "OrbR": ("Root", (-210, -190, 775)),
})

# In small letters, because their bones have the same names with a capital.
PROPS = ("football", "laptop", "book", "orbs")


def build(quality):
    parts = {}

    def part(name, finer=1.):
        return parts.setdefault(name, Part(name, quality, finer if quality == "lite" else 1.))

    for piece in (head, expression, hair, short, hands, jacket, shirt, legs, wears, props):
        piece(part)
    return parts
