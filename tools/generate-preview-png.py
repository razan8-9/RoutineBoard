#!/usr/bin/env python3
"""Render local PNG/GIF previews of the sample board with Pillow.

These binaries are for local sharing only (see .gitignore); the
committed preview is preview/app-preview.svg, generated from the app's
own data by tools/generate-preview.mjs. This script redraws the same
board in the same colours so the three previews agree.
"""
from pathlib import Path

from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parent.parent
OUT = ROOT / "preview"

BG = (244, 241, 234)
SURFACE = (255, 253, 248)
TEXT = (47, 53, 50)
MUTED = (93, 102, 96)
BORDER = (216, 208, 191)
ACCENT = (62, 124, 107)

STEPS = [
    ("sun", "Wake up", "5 minutes", (253, 238, 201), (138, 100, 20)),
    ("droplet", "Wash hands and face", "5 minutes", (215, 240, 242), (29, 106, 115)),
    ("shirt", "Get dressed", "10 minutes", (228, 222, 247), (76, 63, 143)),
    ("bowl", "Eat breakfast", "15 minutes", (253, 227, 207), (149, 80, 29)),
    ("tooth", "Brush teeth", "3 minutes", (217, 238, 245), (31, 99, 124)),
    ("backpack", "Pack my bag", "5 minutes", (221, 239, 216), (55, 102, 58)),
    ("shoe", "Shoes on", "3 minutes", (249, 222, 222), (140, 52, 52)),
    ("bus", "Ride the bus", "20 minutes", (255, 240, 191), (125, 100, 16)),
]


def font(size, bold=False):
    candidates = [
        "/usr/share/fonts/truetype/dejavu/DejaVuSans-Bold.ttf" if bold
        else "/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf",
    ]
    for path in candidates:
        if Path(path).exists():
            return ImageFont.truetype(path, size)
    return ImageFont.load_default()


def draw_icon(d, kind, tx, ty, ink):
    """Distinct line pictogram per step, in the card's ink colour.
    Coordinates are inside the 84x84 tile at (tx, ty)."""
    w = 5
    def line(points):
        d.line([(tx + x, ty + y) for x, y in points], fill=ink, width=w, joint="curve")
    if kind == "sun":
        d.ellipse([tx+28, ty+28, tx+56, ty+56], outline=ink, width=w)
        for x1, y1, x2, y2 in [(42,12,42,20),(18,24,24,30),(66,24,60,30),(14,42,22,42),(70,42,62,42)]:
            line([(x1, y1), (x2, y2)])
        line([(20, 70), (64, 70)])
    elif kind == "droplet":
        d.polygon([(tx+42, ty+14), (tx+60, ty+44), (tx+24, ty+44)], outline=ink, width=w)
        d.arc([tx+24, ty+30, tx+60, ty+70], start=0, end=180, fill=ink, width=w)
    elif kind == "shirt":
        pts = [(32,16),(18,26),(26,36),(30,32),(30,68),(54,68),(54,32),(58,36),(66,26),(52,16)]
        d.polygon([(tx+x, ty+y) for x, y in pts], outline=ink, width=w)
        d.arc([tx+32, ty+8, tx+52, ty+28], start=0, end=180, fill=ink, width=w)
    elif kind == "bowl":
        d.arc([tx+16, ty+26, tx+68, ty+74], start=0, end=180, fill=ink, width=w)
        line([(12, 38), (72, 38)])
        line([(32, 28), (32, 18)]); line([(48, 28), (48, 18)])
    elif kind == "tooth":
        pts = [(28,18),(20,24),(24,66),(32,66),(38,50),(46,50),(52,66),(60,66),(64,24),(56,18),(42,24)]
        d.polygon([(tx+x, ty+y) for x, y in pts], outline=ink, width=w)
    elif kind == "backpack":
        d.rounded_rectangle([tx+22, ty+24, tx+62, ty+70], radius=12, outline=ink, width=w)
        d.arc([tx+32, ty+12, tx+52, ty+32], start=180, end=360, fill=ink, width=w)
        d.rounded_rectangle([tx+32, ty+46, tx+52, ty+62], radius=5, outline=ink, width=w)
    elif kind == "shoe":
        pts = [(16,58),(16,34),(30,40),(42,48),(68,54),(68,58)]
        d.polygon([(tx+x, ty+y) for x, y in pts], outline=ink, width=w)
        line([(14, 66), (70, 66)])
    elif kind == "bus":
        d.rounded_rectangle([tx+16, ty+16, tx+68, ty+60], radius=8, outline=ink, width=w)
        line([(16, 38), (68, 38)]); line([(34, 16), (34, 38)]); line([(50, 16), (50, 38)])
        for cx in (28, 56):
            d.ellipse([tx+cx-6, ty+60, tx+cx+6, ty+72], outline=ink, width=w)


def draw_board(done_count):
    img = Image.new("RGB", (1200, 800), BG)
    d = ImageDraw.Draw(img)
    d.text((48, 34), "RoutineBoard", font=font(40, bold=True), fill=TEXT)
    d.text((48, 84), "Visual routines and social stories, built in minutes.",
           font=font(19), fill=MUTED)
    d.rounded_rectangle([48, 188, 1152, 716], radius=18, fill=SURFACE,
                        outline=BORDER, width=2)
    d.text((80, 210), "Morning routine", font=font(28, bold=True), fill=TEXT)
    label = f"{done_count} of {len(STEPS)} done"
    d.text((1120 - d.textlength(label, font=font(19, bold=True)), 214), label,
           font=font(19, bold=True), fill=TEXT)
    d.rounded_rectangle([80, 256, 1120, 274], radius=9, fill=(239, 233, 221),
                        outline=BORDER)
    if done_count:
        w = 80 + int(1040 * done_count / len(STEPS))
        d.rounded_rectangle([80, 256, w, 274], radius=9, fill=ACCENT)
    if done_count < len(STEPS):
        d.text((80, 288), f"Next up: {STEPS[done_count][1]}.",
               font=font(18), fill=MUTED)
    else:
        d.text((80, 288), "All finished. Well done.", font=font(18), fill=MUTED)

    card_w, card_h, gap = 248, 178, 16
    for i, (kind, name, meta, tile_bg, ink) in enumerate(STEPS):
        x = 80 + (i % 4) * (card_w + gap)
        y = 326 + (i // 4) * (card_h + gap)
        done = i < done_count
        nxt = i == done_count
        d.rounded_rectangle([x, y, x + card_w, y + card_h], radius=16,
                            fill=(255, 255, 255),
                            outline=ACCENT if nxt else BORDER,
                            width=4 if nxt else 2)
        d.text((x + 16, y + 10), str(i + 1), font=font(19, bold=True), fill=MUTED)
        tile = 84
        tx, ty = x + (card_w - tile) // 2, y + 14
        d.rounded_rectangle([tx, ty, tx + tile, ty + tile], radius=20, fill=tile_bg)
        draw_icon(d, kind, tx, ty, ink)
        name_font = font(19, bold=True)
        while d.textlength(name, font=name_font) > card_w - 20 and name_font.size > 13:
            name_font = font(name_font.size - 1, bold=True)
        d.text((x + (card_w - d.textlength(name, font=name_font)) / 2, y + 112),
               name, font=name_font, fill=TEXT)
        meta_text = ("Done · " if done else "") + meta
        d.text((x + (card_w - d.textlength(meta_text, font=font(16))) / 2, y + 142),
               meta_text, font=font(16), fill=MUTED)
    d.text((48, 742),
           "App preview — the sample morning routine (local PNG render).",
           font=font(17), fill=MUTED)
    return img


def main():
    OUT.mkdir(exist_ok=True)
    draw_board(3).save(OUT / "app-preview.png")
    frames = [draw_board(n) for n in range(len(STEPS) + 1)]
    frames[0].save(OUT / "app-preview.gif", save_all=True,
                   append_images=frames[1:], duration=700, loop=0)
    print("Wrote", OUT / "app-preview.png", "and", OUT / "app-preview.gif")


if __name__ == "__main__":
    main()
