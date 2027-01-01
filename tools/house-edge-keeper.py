#!/usr/bin/env python3
"""House Edge: takes the shopkeeper apart, so the head can turn to look at the pointer while the paws stay on the shelf.

tools/assets/house-edge-keeper.webp has seven renders in a row: looking left, ahead and right, a blink, talking, pleased, and a paw up for the
money. This writes images/house-edge/keeper.webp with eight pictures of the same size: the body with no head on it, the first six heads on their
own, and the last render as it was. house-edge-den.js puts them together and rotates the heads (turnedHead).

    python3 -m pip install pillow numpy
    python3 tools/house-edge-keeper.py
"""
from pathlib import Path

import numpy as np
from PIL import Image

ROOT, S = Path(__file__).resolve().parent.parent, 104
sheet = np.array(Image.open(ROOT / 'tools/assets/house-edge-keeper.webp').convert('RGBA')).astype(int)
poses = [sheet[:, i * S:(i + 1) * S].copy() for i in range(7)]
for f in poses:
    f[f[..., 3] < 128] = 0
    f[..., 3] = np.where(f[..., 3] > 0, 255, 0)
left, ahead, right, blink, talk, glad, take = poses
Y, X = np.mgrid[0:S, 0:S]


def line(points):
    """How far down a line through these points is at every pixel."""
    return np.interp(X, [p[0] for p in points], [p[1] for p in points])


# The body. Looking right leaves its left shoulder bare, and looking left leaves the other one and the tail.
body = np.where((X < 50)[..., None], right, left)
body[(Y < line([(0, 53), (30, 53), (34, 51), (66, 51), (72, 51), (78, 51), (79, 0), (103, 0)]))] = 0
# A throat for when the chin is up: the fur that hangs over the collar while it looks right, which is the most of it any render shows, turned
# over at the top to go on up behind the head. It is a little darker close to the chin.
for y in range(40, 62):
    for x in range(37, 66):
        if y < 52 and not 38 <= x <= 63:
            continue
        r, g, b, a = right[y if y >= 52 else 52 + (51 - y) % 3, x if y >= 52 or 43 < x < 57 else 113 - x if x > 56 else 87 - x]
        shade = 0.82 + 0.18 * min(max((y - 50) / 7, 0), 1)
        if a and (y >= 52 or r - b < 105):
            body[y, x] = [int(r * shade), int(g * shade), int(b * shade), 255]

# The heads: everything above the chin, and past that whatever is not body, which is the whiskers over the tail.
CHIN = {
    'left': [(0, 60), (22, 56), (30, 52), (36, 55), (42, 59), (47, 62), (53, 62), (57, 58), (63, 53), (72, 52), (80, 52), (103, 30)],
    'ahead': [(0, 50), (26, 51), (33, 54), (37, 51), (43, 54), (47, 58), (56, 58), (60, 54), (66, 51), (72, 52), (80, 60), (103, 60)],
    'right': [(0, 54), (28, 51), (36, 53), (42, 56), (47, 58), (54, 58), (60, 55), (65, 52), (72, 53), (80, 60), (103, 60)],
}


def head(pose, way):
    r, g, b, a = (pose[..., i] for i in range(4))
    nose = (X - 81) ** 2 + (Y - 41) ** 2 < 36 if way == 'right' else X < 0
    core = (X <= (72 if way == 'ahead' else 77)) | nose
    keep = (a > 0) & (Y < line(CHIN[way])) & (core | (np.abs(pose - body).sum(2) > 110))
    robe = (Y > 49) & ((r - b > 105) | (g < r * 0.5) & ((X < 36) | (X > 64)) & (r > 60))        # bits of collar and sleeve round the chin
    out = pose.copy()
    out[~keep | robe] = 0
    solid = out[..., 3] > 0
    near = sum(np.roll(np.roll(solid, i, 0), j, 1).astype(int) for i in (-1, 0, 1) for j in (-1, 0, 1))
    out[near < 3] = 0
    return out


cells = [body, head(left, 'left'), head(ahead, 'ahead'), head(right, 'right'), head(blink, 'ahead'), head(talk, 'ahead'), head(glad, 'ahead'), take]
Image.fromarray(np.concatenate(cells, axis=1).astype(np.uint8)).save(ROOT / 'images/house-edge/keeper.webp', lossless=True, quality=100, method=6)
