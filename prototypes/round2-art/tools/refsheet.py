import os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from riso import ROOT, FONTS
R = os.path.join(ROOT, 'production/round2/art/references')
items = [
 ('wrapped22-a.png', 'Wrapped 2022 — monogram system, 16x16 grid'),
 ('wrapped22-b.jpg', 'Wrapped 2022 — interlocking shapes, flat colour'),
 ('wrapped23-a.png', 'Wrapped 2023 — chaotic, early-internet, pixel'),
 ('wrapped23-b.png', 'Wrapped 2023 — Sound Town'),
 ('wrapped24-a.jpg', 'Wrapped 2024 — Spotify Mix, playful loops'),
 ('wrapped24-b.png', 'Wrapped 2024 — vibrant colour combos'),
 ('wrapped25.png', 'Wrapped 2025 — "visual mixtape", analog+digital'),
 ('persona5.jpg', 'Persona 5 — one key colour, ransom-note type'),
 ('hifirush.jpg', 'Hi-Fi Rush — cel-shaded, comic ink, on-beat'),
 ('nbc-nba.jpg', 'NBA on NBC 2026 — bold ownable broadcast pkg'),
]
cw, chh, lab = 640, 360, 44
cols = 5
rows = (len(items) + cols - 1) // cols
S = Image.new('RGB', (cols * cw + (cols + 1) * 16, rows * (chh + lab) + (rows + 1) * 16 + 70), '#111')
d = ImageDraw.Draw(S)
f = ImageFont.truetype(os.path.join(FONTS, 'SpaceMono-Bold.ttf'), 18)
ft = ImageFont.truetype(os.path.join(FONTS, 'SpaceMono-Bold.ttf'), 30)
d.text((16, 18), 'REFERENCE SHEET — internal study only, not for redistribution (see references/REFERENCES.md)', font=ft, fill='#fff')
for i, (fn, label) in enumerate(items):
    im = Image.open(os.path.join(R, 'img', fn)).convert('RGB')
    im.thumbnail((cw, chh))
    x = 16 + (i % cols) * (cw + 16); y = 70 + 16 + (i // cols) * (chh + lab + 16)
    S.paste(im, (x + (cw - im.width) // 2, y + (chh - im.height) // 2))
    d.text((x, y + chh + 8), label, font=f, fill='#ddd')
S.save(os.path.join(R, 'reference-sheet.png'))
print(S.size)
