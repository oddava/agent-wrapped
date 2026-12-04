# Side-by-side comparison sheet: best references vs. our frames, with the verdict per row.
import sys
from PIL import Image, ImageDraw, ImageFont
R = 'production/round2/research/frames/'
C = 'production/round2/characters/'
SP = sys.argv[1]
font = ImageFont.truetype('prototypes/round2-characters/fonts/Archivo-VF.ttf', 30)
try: font.set_variation_by_axes([900, 112])
except Exception: pass
small = ImageFont.truetype('prototypes/round2-characters/fonts/MartianMono-VF.ttf', 19)
rows = [
  (R + 'duolingo2023_00-34.50.jpg', C + 'frames/b-reveal.png', 'Character-led recap (Duolingo YIR 2023) vs our reveal peak',
   'Duo is one mascot with a costume; ours is a cast reacting, each in character. Ours wins on type and scale; Duo wins on finish (render, lighting).'),
  (R + 'oshinoko-op_01-12.00.jpg', C + 'frames/c-cliffhanger.png', 'Anime OP night frame (Oshi no Ko "Idol") vs our 03:58 cliffhanger',
   'The OP owns light and depth; we have none. Our frame is still and readable but flat: the night needs one light source (the clock should light the crew).'),
  (R + 'wrapped2022_00-09.60.jpg', C + 'frames/b0-tease.png', 'Wrapped 2022 tease vs our "Go on. Guess." (the quiet frame)',
   'Comparable confidence. The pink cursor (the user) and Fork-in-the-dark gag are ours alone. Risk: the agents are still a lineup, not a staging.'),
  (C + 'imagegen/K5-FORK/v1.png', C + 'frames/f-pfp.png', 'Toy-photo test (generated, K5) vs our vector PFP',
   'The same design survives as a physical object: proof the silhouette is collectible. The PFP is the strongest asset; it would be set as an avatar.'),
  (SP + '/v1/a-opening.png', C + 'frames/a-opening.png', 'Revision: opening v1 vs v2',
   'v2: agents 35% larger, toy-nub arms, larger cursor eyes, Patch squashed flatter. Still a row; next pass needs overlap and depth.'),
]
W, cellW, cellH, pad, head = 2400, 1120, 630, 40, 120
H = len(rows) * (cellH + head + pad) + 140
sheet = Image.new('RGB', (W, H), (244, 241, 234)); d = ImageDraw.Draw(sheet)
d.text((pad, 40), 'COAUTHORS · COMPARISON SHEET · references (left) vs ours (right)', font=font, fill=(22, 22, 26))
y = 140
def fit(p):
    im = Image.open(p).convert('RGB'); im.thumbnail((cellW, cellH))
    bg = Image.new('RGB', (cellW, cellH), (30, 30, 34)); bg.paste(im, ((cellW - im.width) // 2, (cellH - im.height) // 2)); return bg
for a, b, title, verdict in rows:
    d.text((pad, y), title, font=font, fill=(22, 22, 26))
    d.text((pad, y + 46), verdict, font=small, fill=(22, 22, 26))
    sheet.paste(fit(a), (pad, y + head - 20)); sheet.paste(fit(b), (pad * 2 + cellW, y + head - 20))
    y += cellH + head + pad
sheet.save(C + 'contact/comparison-sheet.png')
print('ok')
