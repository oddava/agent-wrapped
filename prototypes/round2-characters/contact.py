# Contact sheet of every deliverable in production/round2/characters.
import subprocess, os
from PIL import Image, ImageDraw, ImageFont
C = 'production/round2/characters/'
F = 'prototypes/round2-characters/fonts/'
big = ImageFont.truetype(F + 'Archivo-VF.ttf', 44); big.set_variation_by_axes([900, 125])
lab = ImageFont.truetype(F + 'MartianMono-VF.ttf', 18)
# motion stills from the MP4s
os.makedirs(C + 'contact/motion-stills', exist_ok=True)
for name, ts in [('01-idle-loop', [0.0, 1.25, 3.0]), ('02-reaction-994', [1.75, 2.0, 2.1, 2.6, 4.6, 7.4])]:
    for t in ts:
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(t), '-i', C + f'motion/{name}.mp4', '-frames:v', '1', C + f'contact/motion-stills/{name}-{t:.2f}.png'], check=True)
items = [
  ('frames/a-opening.png', 'a · opening "Compacting 2026…" · anticipation'),
  ('frames/b0-tease.png', 'b0 · "Go on. Guess." · still, tense'),
  ('frames/b-reveal.png', 'b · ≈ 994 hours at peak · maximum'),
  ('frames/c-cliffhanger.png', 'c · 21:49 → 03:58 · quiet, tense'),
  ('frames/d-orchestra.png', 'd · 1,397 subagents (exact count) · spectacle'),
  ('frames/e-identity.png', 'e · nine agents deliver nine letters'),
  ('sheets/lineup-size-chart.png', 'lineup + size chart'),
  ('sheets/color-type-line-rules.png', 'colour · type · line rules'),
  ('frames/f-pfp-grid.png', 'f · PFP system (archetype × colourway), 32/64 px checks'),
] + [(f'sheets/sheet-{i}.png', f'model sheet · {i.upper()}') for i in ['grep', 'patch', 'bash', 'fork', 'todo', 'curl']] + [
  ('contact/motion-stills/02-reaction-994-1.75.png', 'motion · reaction · t 1.75 anticipation squash'),
  ('contact/motion-stills/02-reaction-994-2.00.png', 'motion · reaction · t 2.00 impact frame'),
  ('contact/motion-stills/02-reaction-994-2.10.png', 'motion · reaction · t 2.10 smear + slam'),
]
verts = [('frames/b-reveal-vertical.png', 'b · 9:16 reveal'), ('frames/e-card.png', 'e · Nocturnal Conductor card'), ('frames/f-pfp.png', 'f · 1:1 PFP'), ('frames/f-stickers.png', 'f · sticker sheet')]
tw, th, pad = 600, 338, 24
cols = 3
rows = (len(items) + cols - 1) // cols
W = pad + cols * (tw + pad) + 2 * (420 + pad)
H = 120 + rows * (th + 46) + pad
sheet = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(sheet)
d.text((pad, 34), 'THE COAUTHORS · Coauthored 2026 · characters contact sheet', font=big, fill=(244, 241, 234))
for i, (p, l) in enumerate(items):
    x = pad + (i % cols) * (tw + pad); y = 120 + (i // cols) * (th + 46)
    im = Image.open(C + p).convert('RGB').resize((tw, th)); sheet.paste(im, (x, y)); d.text((x, y + th + 8), l, font=lab, fill=(244, 241, 234))
vx = pad + cols * (tw + pad); vy = 120
for i, (p, l) in enumerate(verts):
    im = Image.open(C + p).convert('RGB'); w = 420; h = int(im.height * w / im.width)
    x = vx + (i % 2) * (w + pad); y = vy if i < 2 else vy + 800
    sheet.paste(im.resize((w, h)), (x, y)); d.text((x, y + h + 8), l, font=lab, fill=(244, 241, 234))
sheet.save(C + 'contact/contact-sheet.png'); print(sheet.size)
