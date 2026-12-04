import os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from riso import ROOT, FONTS
J = lambda *p: os.path.join(ROOT, *p)
rows = [
 ('REFERENCE  Wrapped 2024 / 2025 / Persona 5', [J('production/round2/art/references/img/wrapped24-b.png'), J('production/round2/art/references/img/wrapped25.png'), J('production/round2/art/references/img/persona5.jpg')]),
 ('REJECTED  round-1 type direction / current UI', [J('production/directions/a-type/captures/desktop-night-owl/05-scale.png'), J('.playwright-artifacts/wrapped-preview/01-hook.png'), J('production/directions/c-duet/captures/contact-desktop-night-owl.png')]),
 ('A  OVERPRINT', [J('production/round2/art/routes/overprint', f) for f in ('a-opening.png', 'b-reveal.png', 'c-cliffhanger.png')]),
 ('B  CO-OP', [J('production/round2/art/routes/co-op', f) for f in ('a-opening.png', 'b-reveal.png', 'c-cliffhanger.png')]),
 ('C  TEXT MODE', [J('production/round2/art/routes/text-mode', f) for f in ('a-opening.png', 'b-reveal.png', 'c-cliffhanger.png')]),
]
cw, ch, pad, lab = 640, 360, 16, 40
S = Image.new('RGB', (pad + 3 * (cw + pad), 60 + len(rows) * (ch + lab + pad)), '#0f0f10'); d = ImageDraw.Draw(S)
f = ImageFont.truetype(os.path.join(FONTS, 'SpaceMono-Bold.ttf'), 24)
d.text((pad, 16), 'COMPARISON — routes at thumbnail size beside the references and the rejected round 1', font=f, fill='#fff')
for i, (t, ims) in enumerate(rows):
    y = 60 + i * (ch + lab + pad)
    d.text((pad, y), t, font=f, fill='#ffd21f' if i < 2 else '#fff')
    for j, p in enumerate(ims):
        im = Image.open(p).convert('RGB'); im.thumbnail((cw, ch), Image.LANCZOS)
        S.paste(im, (pad + j * (cw + pad) + (cw - im.width) // 2, y + lab + (ch - im.height) // 2))
S.save(J('production/round2/art/references/comparison-sheet.png')); print(S.size)
