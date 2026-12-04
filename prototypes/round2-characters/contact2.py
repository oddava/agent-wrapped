# Pass-2 contact sheet: staging boards, before/after pairs, motion stills.
import subprocess, os, sys
from PIL import Image, ImageDraw, ImageFont
C = 'production/round2/characters/'
F = 'prototypes/round2-characters/fonts/'
P1 = sys.argv[1]  # folder with pass-1 renders (frames + sheets copied before pass 2)
big = ImageFont.truetype(F + 'Archivo-VF.ttf', 46); big.set_variation_by_axes([900, 125])
mid = ImageFont.truetype(F + 'Archivo-VF.ttf', 30); mid.set_variation_by_axes([900, 112])
lab = ImageFont.truetype(F + 'MartianMono-VF.ttf', 18)
os.makedirs(C + 'contact/motion-stills', exist_ok=True)
stills = []
for name, ts in [('03-night-0358-lit', [0.7, 2.4, 3.0, 4.75, 5.6]), ('04-year-squash', [1.0, 4.0, 6.4, 7.7]), ('05-reveal-reaction-v2', [0.3, 0.75, 2.9])]:
    for t in ts:
        out = C + f'contact/motion-stills/{name}-{t:.2f}.png'
        subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-ss', str(t), '-i', C + f'motion/{name}.mp4', '-frames:v', '1', out], check=True)
        stills.append((out, f'{name} · t {t}'))
W = 2800; pad = 28
boards = [('boards/board-squash-16x9.png', 'A · year squash 16:9'), ('boards/board-reveal-16x9.png', 'B · reveal 16:9'), ('boards/board-night-16x9.png', 'C · 03:58 night 16:9'),
          ('boards/board-squash-9x16.png', 'A · 9:16'), ('boards/board-reveal-9x16.png', 'B · 9:16'), ('boards/board-night-9x16.png', 'C · 9:16')]
pairs = [(P1 + '/sheet-todo.png', C + 'sheets/sheet-todo.png', 'TODO: object → creature (head slab, tapering body, ribbon tail)'),
         (P1 + '/sheet-fork.png', C + 'sheets/sheet-fork.png', 'FORK: rabbit ears → a U (tines continuous with the body)'),
         (P1 + '/sheet-grep.png', C + 'sheets/sheet-grep.png', 'GREP: angler lens in front of the face + permanent squint'),
         (P1 + '/sheet-curl.png', C + 'sheets/sheet-curl.png', 'CURL: forward egg, double-loop spring, eyes up'),
         (P1 + '/c-cliffhanger.png', C + 'contact/motion-stills/03-night-0358-lit-4.75.png', '03:58: flat row → one light source, depth, shadows, turn'),
         (P1 + '/a-opening.png', C + 'contact/motion-stills/04-year-squash-6.40.png', 'Opening: a row on the year → arrivals, stomps, foreground planes'),
         (P1 + '/b-reveal.png', C + 'contact/motion-stills/05-reveal-reaction-v2-2.90.png', 'Reveal: tiny crew → one big foreground BASH + keylines')]
tw = (W - pad * 4) // 3; th = int(tw * 9 / 16)
H = 120 + (th + 60) + (int(((W - pad * 4) // 3) * 1920 / 1080 / 2.2) + 60) + len(pairs) * (int((W / 2 - pad * 2) * 9 / 16 / 1.6) + 60) + 80 + ((len(stills) + 5) // 6) * (int((W - pad * 7) / 6 * 9 / 16) + 50) + 200
sheet = Image.new('RGB', (W, H), (22, 22, 26)); d = ImageDraw.Draw(sheet)
d.text((pad, 30), 'THE COAUTHORS · pass 2 · staging boards, redesigns, light', font=big, fill=(244, 241, 234))
y = 120
for i, (p, l) in enumerate(boards[:3]):
    im = Image.open(C + p).convert('RGB').resize((tw, th)); x = pad + i * (tw + pad); sheet.paste(im, (x, y)); d.text((x, y + th + 10), l, font=lab, fill=(244, 241, 234))
y += th + 60
vh = int(tw * 1920 / 1080 / 2.2); vw = int(vh * 1080 / 1920)
for i, (p, l) in enumerate(boards[3:]):
    im = Image.open(C + p).convert('RGB').resize((vw, vh)); x = pad + i * (tw + pad); sheet.paste(im, (x, y)); d.text((x + vw + 16, y), l, font=lab, fill=(244, 241, 234))
y += vh + 60
d.text((pad, y), 'BEFORE (pass 1)  →  AFTER (pass 2)', font=mid, fill=(244, 241, 234)); y += 50
pw = int((W / 2 - pad * 2) / 1.6); ph = int(pw * 9 / 16)
for a, b, l in pairs:
    for j, p in enumerate([a, b]):
        im = Image.open(p).convert('RGB').resize((pw, ph)); sheet.paste(im, (pad + j * (pw + pad), y))
    d.text((pad * 3 + pw * 2, y + 10), l, font=lab, fill=(244, 241, 234))
    y += ph + 24
y += 30
d.text((pad, y), 'MOTION (03 night with light · 04 year squash · 05 reveal v2)', font=mid, fill=(244, 241, 234)); y += 50
sw = (W - pad * 7) // 6; sh = int(sw * 9 / 16)
for i, (p, l) in enumerate(stills):
    im = Image.open(p).convert('RGB').resize((sw, sh)); x = pad + (i % 6) * (sw + pad); yy = y + (i // 6) * (sh + 50)
    sheet.paste(im, (x, yy)); d.text((x, yy + sh + 8), l, font=lab, fill=(244, 241, 234))
y += ((len(stills) + 5) // 6) * (sh + 50)
sheet = sheet.crop((0, 0, W, y + 20))
sheet.save(C + 'contact/contact-sheet-pass2.png'); print(sheet.size)
