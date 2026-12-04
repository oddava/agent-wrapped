import os, sys
from PIL import Image, ImageDraw, ImageFont
sys.path.insert(0, os.path.dirname(__file__))
from riso import ROOT, FONTS
R = os.path.join(ROOT, 'production/round2/art/routes')
routes = [('overprint', 'A  OVERPRINT', 'riso print shop, edition of one; brush-ink plates, overprinted drums'),
          ('co-op', 'B  CO-OP', 'co-op game victory broadcast; cel-shaded 3D type, key-colour slams'),
          ('text-mode', 'C  TEXT MODE', 'everything built from monospace cells; real data as texture')]
fw, fh = 720, 405; vw = int(fh * 9 / 16 * 2 + 10); vh = fh * 2 + 10
pad = 24; lab = 70
W = pad + 3 * (fw + pad) + vw + pad
H = 90 + len(routes) * (lab + fh * 1 + pad) + 40
rowh = lab + vh + pad
H = 90 + len(routes) * rowh + 20
S = Image.new('RGB', (W, H), '#0f0f10'); d = ImageDraw.Draw(S)
f1 = ImageFont.truetype(os.path.join(FONTS, 'SpaceMono-Bold.ttf'), 34)
f2 = ImageFont.truetype(os.path.join(FONTS, 'SpaceMono-Bold.ttf'), 20)
d.text((pad, 24), 'COAUTHORED 2026 · ROUND 2 STYLE ROUTES · opening / ≈994 reveal / cliffhanger / 9:16 reveal', font=f1, fill='#fff')
names = ['a-opening.png', 'b-reveal.png', 'c-cliffhanger.png']
for i, (folder, title, sub) in enumerate(routes):
    y = 90 + i * rowh
    d.text((pad, y), title, font=f1, fill='#fff'); d.text((pad + 330, y + 10), sub, font=f2, fill='#aaa')
    for j, n in enumerate(names):
        im = Image.open(os.path.join(R, folder, n)).convert('RGB').resize((fw * 1, fh * 1), Image.LANCZOS)
        big = Image.open(os.path.join(R, folder, n)).convert('RGB').resize((fw, fh), Image.LANCZOS)
        S.paste(big, (pad + j * (fw + pad), y + lab + (vh - fh) // 2))
        d.text((pad + j * (fw + pad), y + lab + (vh - fh) // 2 + fh + 6), ['opening · bar 1–4', 'reveal · bar 7–8', 'cliffhanger · bar 12'][j], font=f2, fill='#888')
    v = Image.open(os.path.join(R, folder, 'b-reveal-vertical.png')).convert('RGB')
    v.thumbnail((vw, vh), Image.LANCZOS)
    S.paste(v, (pad + 3 * (fw + pad), y + lab))
S.save(os.path.join(R, 'contact-sheet.png'))
print(S.size)
