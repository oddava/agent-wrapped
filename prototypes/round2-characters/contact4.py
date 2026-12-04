# Pass-4 before/after: proof v2 keyframes (before) vs pass-4 drawings (after).
from PIL import Image, ImageDraw, ImageFont
C = 'production/round2/characters/'; V2 = 'production/round2/proof/v2/keyframes/'; F = 'prototypes/round2-characters/fonts/'
big = ImageFont.truetype(F + 'Archivo-VF.ttf', 46); big.set_variation_by_axes([900, 125])
lab = ImageFont.truetype(F + 'MartianMono-VF.ttf', 20)
pairs = [
  (V2 + '28-20.1s-reels-lock.png', C + 'pass4/night-relit-21.49-all-awake.png', 'Night relit: tinted into indigo (khaki TODO, aubergine PATCH) on a low stage → one warm key light from the clock, FULL colour lit side + one flat navy shadow shape; camera raised; contact shadows only'),
  (V2 + '31-23.05s-03-58.png', C + 'pass4/night-relit-00.41-two-off.png', 'Switching off one by one: TODO, then PATCH have gone to flat navy with line eyes; the others still work'),
  (V2 + '31-23.05s-03-58.png', C + 'pass4/night-relit-03.58-only-fork.png', '03:58: everyone switched off; only FORK’s yellow eyes, the baton and the numerals are bright; the Japanese hook type is set large in the frame'),
  (V2 + '33-25.5s-cliffhanger.png', C + 'pass4/night-24.5-fork-turns-in-the-dark.png', '24.0 the lamp cuts; 24.5 FORK turns to camera in the dark: eyes only (FORK_TURN + eyesOnly)'),
  (V2 + '33-25.5s-cliffhanger.png', C + 'pass4/night-26.0-final-frame.png', 'Last frame (share frame): the user’s cursor block + the line on near-black, FORK’s eyes, the coauthored mark'),
  (V2 + 'portrait-19-25.5s-cliffhanger.png', C + 'pass4/night-relit-9x16-00.41.png', '9:16 night relit, high camera'),
  (C + 'pass3/night-drawings.png', C + 'pass4/seated-high-camera-set.png', 'Seated: soles to a low camera read as wheels → high camera: boots splayed in a V; FORK upright'),
  (C + 'pass3/night-drawings.png', C + 'pass4/switch-off-sheet.png', 'SWITCH_OFF[id]: 4 drawings each (eyes → lines, body settles, signature droops, lit k .8 → 0) + FORK_DARK + the turn in the dark'),
  (V2 + '21-12.9s-reveal.png', C + 'pass4/patch-trapped-in-9-b-push.png', 'PATCH trapped in the 9 at close-up scale: pressed against the counter walls, indignant (not distressed)'),
  (V2 + '04-4.1s-our-turn.png', C + 'pass4/our-turn-depth-4.0.png', '“Our turn.”: frontal line-up → depth and scale contrast (GREP huge in the foreground, the others stepping back)'),
  (V2 + '11-8.2s-crew-lands.png', C + 'pass4/quiz-crew-perched-on-rows.png', 'Quiz: the crew perched on grid rows (cells as seats, legs dangling); 200 cells lit for “200 h?”'),
]
W = 2800; pad = 28; pw = 1040; ph = 585
H = 120 + len(pairs) * (ph + 60)
sheet = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(sheet)
d.text((pad, 30), 'THE COAUTHORS · pass 4 · before (proof v2 / pass 3) → after (pass 4)', font=big, fill=(244, 241, 234))
y = 120
for a, b, l in pairs:
    for j, p in enumerate([a, b]):
        im = Image.open(p).convert('RGB'); im.thumbnail((pw, ph))
        bg = Image.new('RGB', (pw, ph), (40, 40, 46)); bg.paste(im, ((pw - im.width) // 2, (ph - im.height) // 2)); sheet.paste(bg, (pad + j * (pw + pad), y))
    words = l.split(' '); line = ''; ly = y + 10
    for w in words:
        if len(line + ' ' + w) > 44: d.text((pad * 3 + pw * 2, ly), line.strip(), font=lab, fill=(244, 241, 234)); ly += 28; line = w
        else: line += ' ' + w
    d.text((pad * 3 + pw * 2, ly), line.strip(), font=lab, fill=(244, 241, 234))
    y += ph + 60
sheet.save(C + 'contact/contact-sheet-pass4.png'); print(sheet.size)
