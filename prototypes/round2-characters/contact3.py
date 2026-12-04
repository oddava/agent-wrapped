# Pass-3 contact sheet: proof v1 / pass 2 (before) vs pass 3 drawings (after), at close-up scale.
from PIL import Image, ImageDraw, ImageFont
C = 'production/round2/characters/'; V1 = 'production/round2/proof/v1/keyframes/'; F = 'prototypes/round2-characters/fonts/'
big = ImageFont.truetype(F + 'Archivo-VF.ttf', 46); big.set_variation_by_axes([900, 125])
lab = ImageFont.truetype(F + 'MartianMono-VF.ttf', 20)
pairs = [
  (V1 + '04-4.2s-our-turn.png', C + 'pass3/cu-our-turn-4.0.png', '“Our turn.” 4.0: crew at ~7% of frame → group close-up at 45–60%, pink type floods ~90% width'),
  (V1 + '04-4.2s-our-turn.png', C + 'pass3/cu-our-turn-4.5-blink.png', '4.5: they blink together (blinkHalf → blink, 2 drawings)'),
  (V1 + '22-17.2s-so-close.png', C + 'pass3/cu-so-close-17.0.png', '“So close.” 17.0: crop of “94” → push in on BASH’s face (droop + crushed eyes + tremble mouth)'),
  (V1 + '15-12.0s-impact.png', C + 'pass3/impact-12.042-yellow-on-ink.png', '12.0 impact: mid-tone pair → one frame mostly dark ink; designed silhouettes (GREP thrown, PATCH in the hole, FORK still)'),
  (C + 'pass3/impact-silhouettes.png', C + 'pass3/impact-12.000-ink-on-yellow.png', 'BASH smear (blob) → launch (tapered, notch kept) · impact frame A, ink on yellow'),
  (V1 + '03-3.4s-stomp.png', C + 'pass3/squash-depth-climb.png', 'Squash: a row on one line → stomp on top, climbers on the sides of 2 and 6, PATCH pushing inside the 0'),
  (V1 + '07-6.8s-one-summary.png', C + 'pass3/squash-depth-cube-7.267.png', '“One summary.”: a plain square → the dense black cube with the crushed 2026 strata on its face'),
  (V1 + '09-7.85s-stop.png', C + 'pass3/cube-7.800-fills-frame.png', '7.800: the cube fills the frame; its black face becomes the 8.0 quiz ground'),
  (V1 + '03-3.4s-stomp.png', C + 'pass3/squash-depth-low-angle.png', 'Low-angle variant: the year towers, two faces in the foreground looking up'),
  (V1 + '29-25.5s-cliffhanger.png', C + 'pass3/night-drawings.png', 'Night: a lineup → true seated silhouettes, doze 1–2–3, a snap that lands, FORK’s 4-drawing turn'),
  (C + 'sheets/rig-extremes.png', C + 'pass3/rig-closeup.png', 'Rig at close-up scale (cu: true): cel side-shade, tampo, blink in 2, crushed, snap, launch, climb, pushUp, hang, sit'),
]
W = 2800; pad = 28; pw = 1040; ph = 585
H = 120 + len(pairs) * (ph + 70)
sheet = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(sheet)
d.text((pad, 30), 'THE COAUTHORS · pass 3 · before (proof v1 / pass 2) → after (pass 3 drawings)', font=big, fill=(244, 241, 234))
y = 120
for a, b, l in pairs:
    for j, p in enumerate([a, b]):
        im = Image.open(p).convert('RGB'); im.thumbnail((pw, ph))
        bg = Image.new('RGB', (pw, ph), (40, 40, 46)); bg.paste(im, ((pw - im.width) // 2, (ph - im.height) // 2)); sheet.paste(bg, (pad + j * (pw + pad), y))
    # wrap label
    words = l.split(' '); line = ''; ly = y + 10
    for w in words:
        if len(line + ' ' + w) > 44: d.text((pad * 3 + pw * 2, ly), line.strip(), font=lab, fill=(244, 241, 234)); ly += 28; line = w
        else: line += ' ' + w
    d.text((pad * 3 + pw * 2, ly), line.strip(), font=lab, fill=(244, 241, 234))
    y += ph + 70
sheet.save(C + 'contact/contact-sheet-pass3.png'); print(sheet.size)
