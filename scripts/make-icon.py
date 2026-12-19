"""Zeichnet das Home-Bildschirm-Symbol: großes „Z“ wie die Wochentags-Überschrift,
darunter drei Feed-Zeilen (Quellenpunkt + Zeile) in den Farben von Köln, Welt und Themen.

Aufruf:  python3 scripts/make-icon.py [vorschau.png]
Schreibt static/apple-touch-icon.png (180 × 180); optional zusätzlich eine 1024er Vorschau.
"""
import sys
from pathlib import Path
from PIL import Image, ImageDraw, ImageFont

FONT = '/System/Library/Fonts/Supplemental/Iowan Old Style.ttc'
BOLD = 1  # Iowan Old Style Bold
BG = '#1C2430'  # Schriftfarbe der Seite
INK = '#FFFFFF'
ROWS = [('#7DB3E8', 560), ('#F0895A', 470), ('#B69CFF', 380)]  # Köln (KStA), Welt (Spiegel), Themen (Decoder)

S = 2048  # in doppelter Größe zeichnen, dann verkleinern = glatte Kanten
k = S / 1024


def draw() -> Image.Image:
    img = Image.new('RGB', (S, S), BG)
    d = ImageDraw.Draw(img)
    font = ImageFont.truetype(FONT, int(560 * k), index=BOLD)
    left, top, right, bottom = d.textbbox((0, 0), 'Z', font=font)
    z_h = bottom - top
    gap, row_h, dot_r, bar_h = 118 * k, 92 * k, 26 * k, 34 * k
    block = z_h + gap + 2 * row_h + 2 * dot_r
    y0 = (S - block) / 2 - 10 * k  # optisch minimal nach oben
    x0 = 182 * k
    d.text((x0 - left, y0 - top), 'Z', font=font, fill=INK)
    for i, (color, w) in enumerate(ROWS):
        cy = y0 + z_h + gap + dot_r + i * row_h
        d.ellipse((x0, cy - dot_r, x0 + 2 * dot_r, cy + dot_r), fill=color)
        bx = x0 + 2 * dot_r + 30 * k
        bar = Image.new('RGBA', img.size, (0, 0, 0, 0))
        ImageDraw.Draw(bar).rounded_rectangle((bx, cy - bar_h / 2, bx + w * k, cy + bar_h / 2), radius=bar_h / 2,
                                              fill=(255, 255, 255, 77))
        img = Image.alpha_composite(img.convert('RGBA'), bar).convert('RGB')
        d = ImageDraw.Draw(img)
    return img


if __name__ == '__main__':
    icon = draw()
    out = Path(__file__).resolve().parent.parent / 'static' / 'apple-touch-icon.png'
    icon.resize((180, 180), Image.LANCZOS).save(out, optimize=True)
    print(f'geschrieben: {out}')
    if len(sys.argv) > 1:
        icon.resize((1024, 1024), Image.LANCZOS).save(sys.argv[1])
        print(f'Vorschau: {sys.argv[1]}')
