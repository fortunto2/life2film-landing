#!/usr/bin/env python3
"""Twelve synthetic month shots (JAN..DEC) for the "your year in one video" film of holiday-video-maker.
Drawn, never anyone's photos (PROJECT.md). Output: video/assets/fixtures/year/m01.jpg .. m12.jpg, 1080x1920."""
import math
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

OUT = Path(__file__).resolve().parent.parent / "assets/fixtures/year"
FONT = Path(__file__).resolve().parent / "fonts/space-grotesk.ttf"
W, H = 1080, 1920
# (label, sky top, sky bottom, ground, sun/accent, scene)
MONTHS = [
    ("JAN", (150, 190, 235), (225, 238, 250), (245, 248, 252), (255, 255, 255), "snow"),
    ("FEB", (240, 150, 175), (255, 214, 222), (250, 232, 236), (255, 120, 150), "heart"),
    ("MAR", (130, 190, 140), (200, 235, 190), (110, 170, 100), (255, 232, 120), "sun"),
    ("APR", (120, 200, 235), (214, 240, 250), (120, 190, 110), (255, 160, 200), "flower"),
    ("MAY", (90, 190, 230), (200, 240, 250), (70, 170, 90), (255, 236, 90), "flower"),
    ("JUN", (60, 170, 240), (170, 225, 250), (240, 215, 150), (255, 210, 60), "sun"),
    ("JUL", (255, 150, 70), (255, 214, 140), (70, 170, 190), (255, 245, 200), "sun"),
    ("AUG", (255, 120, 90), (255, 190, 130), (40, 140, 170), (255, 230, 150), "sun"),
    ("SEP", (240, 170, 80), (250, 220, 150), (190, 120, 60), (255, 200, 80), "leaf"),
    ("OCT", (190, 90, 50), (240, 170, 100), (120, 70, 40), (255, 140, 40), "leaf"),
    ("NOV", (100, 100, 150), (180, 180, 210), (90, 90, 110), (230, 230, 250), "rain"),
    ("DEC", (130, 25, 40), (200, 60, 70), (250, 245, 245), (255, 215, 90), "snow"),
]


def lerp(a, b, t):
    return tuple(int(a[i] + (b[i] - a[i]) * t) for i in range(3))


def shot(i, label, top, bot, ground, accent, scene):
    im = Image.new("RGB", (W, H))
    d = ImageDraw.Draw(im)
    horizon = int(H * 0.68)
    for y in range(horizon):
        d.line([(0, y), (W, y)], fill=lerp(top, bot, y / horizon))
    d.rectangle([0, horizon, W, H], fill=ground)
    cx, cy = W // 2, int(H * 0.42)
    if scene in ("sun", "flower"):
        d.ellipse([cx - 190, cy - 190, cx + 190, cy + 190], fill=accent)
    if scene == "flower":
        for k in range(8):
            a = k * math.pi / 4
            px, py = cx + 260 * math.cos(a), cy + 260 * math.sin(a)
            d.ellipse([px - 80, py - 80, px + 80, py + 80], fill=accent)
        d.ellipse([cx - 110, cy - 110, cx + 110, cy + 110], fill=(250, 220, 80))
    if scene == "heart":
        d.ellipse([cx - 250, cy - 200, cx, cy + 50], fill=accent)
        d.ellipse([cx, cy - 200, cx + 250, cy + 50], fill=accent)
        d.polygon([(cx - 243, cy - 40), (cx + 243, cy - 40), (cx, cy + 290)], fill=accent)
    if scene == "leaf":
        for k in range(7):
            px, py = 180 + k * 125, int(H * 0.56) + (k % 3) * 70
            d.polygon([(px, py - 90), (px + 55, py), (px, py + 90), (px - 55, py)], fill=accent)
    if scene == "rain":
        for k in range(60):
            x, y = (k * 197) % W, (k * 311) % horizon
            d.line([(x, y), (x - 14, y + 70)], fill=accent, width=5)
    if scene == "snow":
        d.ellipse([cx - 190, int(H * 0.50) - 40, cx + 190, int(H * 0.50) + 330], fill=(255, 255, 255))
        d.ellipse([cx - 135, int(H * 0.36), cx + 135, int(H * 0.36) + 270], fill=(255, 255, 255))
        d.ellipse([cx - 85, int(H * 0.36) + 100, cx - 55, int(H * 0.36) + 130], fill=(30, 30, 40))
        d.ellipse([cx + 55, int(H * 0.36) + 100, cx + 85, int(H * 0.36) + 130], fill=(30, 30, 40))
        d.polygon([(cx, int(H * 0.36) + 140), (cx + 110, int(H * 0.36) + 165), (cx, int(H * 0.36) + 185)], fill=(255, 140, 40))
        for k in range(45):
            x, y = (k * 241) % W, (k * 137) % int(H * 0.66)
            d.ellipse([x - 9, y - 9, x + 9, y + 9], fill=(255, 255, 255))
    for k in range(3):  # a few tree-like shapes for depth on the ground
        bx = 140 + k * 400
        d.rectangle([bx, horizon - 120, bx + 28, horizon + 40], fill=lerp(ground, (30, 30, 30), 0.5))
    big, small = ImageFont.truetype(str(FONT), 300), ImageFont.truetype(str(FONT), 90)
    ink = (30, 40, 70) if i in (1, 2, 4, 6, 12) else (255, 255, 255)
    d.text((W // 2, int(H * 0.82)), label, font=big, fill=ink, anchor="mm")
    d.text((W // 2, int(H * 0.92)), "2026", font=small, fill=ink, anchor="mm")
    return im


if __name__ == "__main__":
    OUT.mkdir(parents=True, exist_ok=True)
    for i, m in enumerate(MONTHS, 1):
        shot(i, *m).save(OUT / f"m{i:02d}.jpg", quality=90)
    print(f"{len(MONTHS)} shots in {OUT}")
