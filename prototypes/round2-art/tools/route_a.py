"""Route A — OVERPRINT. Styleframes built as riso ink plates.
usage: python route_a.py <frame> [vertical]"""
import sys, os, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from riso import *
from PIL import Image

OUT = os.path.join(ROOT, 'production', 'round2', 'art', 'routes', 'overprint')
BRIC = 'BricolageGrotesque-VF.ttf'
MONO = 'SpaceMono-Bold.ttf'

def bric(size, w=75, wt=800, opsz=96):
    return font(BRIC, size, [opsz, wt, w])

def accordion(m, squeeze=0.5, n=12, bulge=0.10):
    """Fold a mask like an accordion: returns (mask, shade) both same size.
    shade = fold shadow amount on receding panels (for halftone)."""
    h, w = m.shape
    W2 = int(w * squeeze)
    out = np.zeros((h, W2), np.float32)
    shade = np.zeros((h, W2), np.float32)
    src_pw = w / n
    pair = 2 * W2 / n
    a = pair * 0.78  # front panel width
    b = pair - a
    x = 0.0
    for j in range(n):
        pw = a if j % 2 == 0 else b
        x0, x1 = int(round(x)), int(round(x + pw))
        if x1 > x0:
            s0, s1 = int(j * src_pw), int((j + 1) * src_pw)
            strip = m[:, s0:max(s1, s0 + 1)]
            strip = resize(strip, w=x1 - x0, h=h)
            out[:, x0:x1] = strip[:, :x1 - x0]
            g = np.linspace(0, 1, x1 - x0)[None, :]
            if j % 2 == 1:
                shade[:, x0:x1] = 0.55 + 0.35 * g
            else:
                shade[:, x0:x1] = 0.10 * (1 - g)
        x += pw
    # barrel bulge: centre columns stretch vertically
    xs = np.linspace(-1, 1, W2)
    res = np.zeros_like(out); rs = np.zeros_like(shade)
    for i in range(W2):
        k = 1 + bulge * (1 - xs[i] ** 2)
        col = out[:, i]; scol = shade[:, i]
        yy = (np.arange(h) - h / 2) / k + h / 2
        res[:, i] = np.interp(yy, np.arange(h), col, left=0, right=0)
        rs[:, i] = np.interp(yy, np.arange(h), scol, left=0, right=0)
    return res, rs

def sticker_dot(S, ink, cx, cy, r, rim=10, shadow=None):
    rimm = circle(r + rim, 1.5)
    S.knockout(rimm, cx, cy, 'mc')
    S.put(ink, rough(circle(r, 1.2), 1.0, 0.8, seed=int(cx)), cx, cy, 'mc')
    if shadow is not None:
        sh = ndimage.gaussian_filter(S.full(np.pad(rimm, 30), cx + 6, cy + 10, 'mc'), 9)
        shadow[:] = np.maximum(shadow, sh)

IMG = os.path.join(ROOT, 'production', 'round2', 'art', 'imagegen')
def plate(rel, w=None, h=None):
    """Load an image-gen brush plate (original greyscale for clean AA) -> line coverage + filled silhouette."""
    im = Image.open(os.path.join(IMG, rel)).convert('L')
    W0, H0 = im.size
    if w and not h: h = int(H0 * w / W0)
    if h and not w: w = int(W0 * h / H0)
    im = im.resize((int(w), int(h)), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255
    line = np.clip((0.62 - a) * 5, 0, 1)
    b = line > 0.5
    b = ndimage.binary_closing(b, iterations=4)
    pb = np.pad(b, 1, constant_values=False); pb[:, 0] = True; pb[:, -1] = True
    sil = ndimage.binary_fill_holes(pb)[1:-1, 1:-1]
    sil = ndimage.binary_opening(sil, iterations=2)
    sil = ndimage.gaussian_filter(sil.astype(np.float32), 0.8)
    return line, np.clip(sil * 1.2, 0, 1)

def frame_open(vertical=False):
    W, H = (1920, 1080)
    S = Sheet(W, H, ['yellow', 'pink', 'blue', 'black'], seed=11)
    shadow = np.zeros((H, W), np.float32)
    S.flood('pink')
    # hands (image-gen plate A1 v1) squeezing the year
    line, sil = plate('A1/v1-original.png', w=2060)
    hx, hy = W / 2, 640
    # the squeezed year sits in the hands' grip, behind the fingers
    m = text_mask('2026', bric(980, 75, 800), tracking=-0.02)
    m = resize(m, h=640)
    acc, sh = accordion(m, squeeze=0.62, n=14, bulge=0.12)
    acc = resize(acc, w=800, h=640); sh = resize(sh, w=800, h=640)
    acc = rough(acc, 1.4, 1.0, seed=3)
    cx, cy = W / 2 + 6, 590
    full = S.full(acc, cx, cy, 'mc')
    S.knockout(acc, cx, cy, 'mc', inks=['pink'])
    S.put('yellow', acc, cx, cy, 'mc')
    shf = S.full(sh * (acc > 0.5), cx, cy, 'mc')
    S.p['blue'] = np.maximum(S.p['blue'], halftone(shf, cell=9, angle=75) * full)
    # hands: paper-white cut-outs in front, brush line printed blue, black shadow screen
    hand_only = sil.copy()
    # keep the paper stack area clear so the year shows through: carve the centre column of the silhouette
    Hh, Wh = hand_only.shape
    xx = np.arange(Wh)[None, :]
    centre = (np.abs(xx - Wh / 2) < 330) & (np.arange(Hh)[:, None] >= 0)
    carve = rough(centre.astype(np.float32), 3.0, 2.0, seed=12)
    hand_only = hand_only * (1 - carve)
    line = line * (~((np.abs(xx - Wh / 2) < 360) & (np.arange(Hh)[:, None] > Hh * 0.18)))
    S.knockout(hand_only, hx, hy, 'mc', inks=['pink', 'yellow', 'blue'])
    S.put('blue', line, hx, hy, 'mc')
    # flying sheets above stay as blue line on pink
    # headline + dots
    hl = text_mask('COMPACTING', bric(150, 75, 800), tracking=0.06)
    hl = rough(hl, 1.2, 1, seed=9)
    S.put('black', hl, W / 2 - 60, 40, 'tc')
    for i, x in enumerate([1395, 1470, 1545]):
        sticker_dot(S, 'yellow', x - 10, 110 - (i % 2) * 6, 26, rim=8, shadow=shadow)
    # thermal receipt strip = the terminal status line, printed
    rw, rh = 760, 92
    strip = np.ones((rh, rw), np.float32)
    edge = (np.random.default_rng(4).random(rw) * 7).astype(int)
    for i in range(rw):
        strip[:edge[i], i] = 0; strip[rh - 1 - (edge[(i * 7) % rw]):, i] = 0
    strip = rotate(strip, 2.2)
    sx, sy = W / 2, 1006
    S.knockout(strip, sx, sy, 'mc')
    shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(strip, 30), sx + 4, sy + 9, 'mc'), 8))
    t = rotate(text_mask('/compact  2026 · 295 days · 820 sessions', font(MONO, 25)), 2.2)
    S.put('black', t, sx, sy - 6, 'mc')
    bar = np.zeros((16, 560), np.float32); bar[:, :545] = 1
    for i in range(0, 545, 14): bar[:, i:i+4] = 0
    S.put('black', rotate(bar, 2.2), sx - 20, sy + 26, 'mc')
    S.render(misreg={'yellow': (0, 0), 'pink': (-3, 2), 'blue': (5, -3), 'black': (2, 4)},
             out=os.path.join(OUT, 'a-opening.png'), plates_dir=os.path.join(OUT, 'plates', 'a-opening'), shadow=shadow)

def numeral_994(height):
    m = text_mask('994', bric(int(height * 1.4), 75, 800), tracking=-0.035)
    return resize(m, h=height)

def wave_glyph(w, h, thick, amp, seed=0):
    """Hand-drawn ≈ : two brush waves."""
    m = np.zeros((h, w), np.float32)
    for k, yo in enumerate((h * 0.32, h * 0.68)):
        xs = np.linspace(thick, w - thick, 60)
        ys = yo + amp * np.sin((xs - thick) / (w - 2 * thick) * 2 * np.pi + np.pi * 0.15)
        m = np.maximum(m, stroke_path(w, h, list(zip(xs, ys)), thick))
    return rough(m, 1.5, 1.2, seed=seed)

def frame_reveal(vertical=False):
    if vertical:
        W, H = 1080, 1920
    else:
        W, H = 1920, 1080
    S = Sheet(W, H, ['yellow', 'pink', 'blue', 'black'], seed=21)
    shadow = np.zeros((H, W), np.float32)
    S.flood('blue')
    if not vertical:
        num = numeral_994(1180)  # taller than the frame: bleeds top & bottom
        num = rough(num, 1.4, 1.0, seed=7)
        nx, ny = W / 2 + 175, H / 2 + 30
        S.knockout(num, nx, ny, 'mc', inks=['blue'])
        S.put('pink', num, nx, ny, 'mc')
        # yellow second hit, offset: a deliberate double-strike shadow (overprint = orange)
        S.put('yellow', num * 0.0 + (ndimage.shift(num, (0, 0)) > 0.5) * 0, nx, ny, 'mc')
        # inside the counters: halftone tone ramp in yellow (vertical motion blur feel)
        ramp = np.tile(np.linspace(0.0, 0.9, num.shape[0])[:, None], (1, num.shape[1]))
        S.put('yellow', halftone(ramp, 12, 15) * num, nx, ny, 'mc')
        # the ≈ : hand-drawn waves, yellow knocked into blue, left of the number
        wv = wave_glyph(360, 330, 70, 26, seed=2)
        wx, wy = 150, 300
        S.put('black', wv, wx + 14, wy + 16, 'mc')
        S.knockout(wv, wx, wy, 'mc', inks=['blue', 'pink', 'black'])
        S.put('yellow', wv, wx, wy, 'mc')
        # HOURS on a strip of tape across the number's foot
        tw, th = 820, 170
        tape = np.ones((th, tw), np.float32)
        jag = np.random.default_rng(5)
        for i in range(th):
            tape[i, :int(jag.random() * 14)] = 0; tape[i, tw - int(jag.random() * 14):] = 0
        tape = rotate(tape, -4)
        tx, ty = 1010, 880
        S.knockout(tape, tx, ty, 'mc')
        shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(tape, 30), tx + 5, ty + 10, 'mc'), 9))
        S.put('yellow', tape * 0.0, tx, ty, 'mc')
        hrs = rotate(text_mask('HOURS', bric(160, 75, 800), tracking=0.02), -4)
        S.put('black', rough(hrs, 1, 1, 3), tx, ty + 4, 'mc')
        # round sticker: That's ≈ 41 days.
        r = 150
        cx, cy = 300, 820
        S.knockout(circle(r + 12, 1.5), cx, cy, 'mc')
        shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(circle(r + 12), 30), cx + 6, cy + 11, 'mc'), 10))
        S.put('yellow', circle(r, 1.2), cx, cy, 'mc')
        l1 = rotate(text_mask("THAT'S", bric(46, 75, 800)), 9)
        l2 = rotate(text_mask('≈41', bric(150, 75, 800), tracking=-0.03), 9)
        l3 = rotate(text_mask('DAYS', bric(62, 75, 800), tracking=0.04), 9)
        S.put('black', l1, cx - 10, cy - 98, 'mc'); S.put('black', l2, cx, cy - 8, 'mc'); S.put('black', l3, cx + 16, cy + 88, 'mc')
        # credit-line: WITH YOUR AGENTS, set big & vertical up the right edge (pink)

    else:
        num_h = 640
        y0 = 150
        S.put('black', rotate(text_mask('≈', bric(330, 75, 800)), 0) * 0, 0, 0)
        wv = wave_glyph(240, 220, 46, 18, seed=2)
        S.put('black', wv, 192, 222, 'mc'); S.knockout(wv, 180, 210, 'mc', inks=['blue', 'pink', 'black']); S.put('yellow', wv, 180, 210, 'mc')
        digits = ['9', '9', '4']
        for i, d in enumerate(digits):
            m = resize(text_mask(d, bric(1000, 75, 800)), h=num_h)
            m = rough(m, 1.4, 1.0, seed=i)
            x = W / 2 + [-90, 120, -20][i]
            y = 100 + i * 560 + num_h / 2
            S.knockout(m, x, y, 'mc', inks=['blue'])
            S.put('pink', m, x, y, 'mc')
            ramp = np.tile(np.linspace(0.0, 0.85, m.shape[0])[:, None], (1, m.shape[1]))
            S.put('yellow', halftone(ramp, 12, 15) * m, x, y, 'mc')
        tw, th = 760, 160
        tape = rotate(np.ones((th, tw), np.float32), -5)
        tx, ty = 520, 1830
        S.knockout(tape, tx, ty, 'mc')
        shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(tape, 30), tx + 5, ty + 10, 'mc'), 9))
        hrs = rotate(text_mask('HOURS', bric(150, 75, 800), tracking=0.02), -5)
        S.put('black', hrs, tx, ty + 4, 'mc')
        r = 140; cx, cy = 860, 300
        S.knockout(circle(r + 12, 1.5), cx, cy, 'mc')
        shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(circle(r + 12), 30), cx + 6, cy + 11, 'mc'), 10))
        S.put('yellow', circle(r, 1.2), cx, cy, 'mc')
        for t, sz, dy in (("THAT'S", 46, -98), ('≈41', 150, -8), ('DAYS', 62, 88)):
            S.put('black', rotate(text_mask(t, bric(sz, 75, 800), tracking=-0.02), 9), cx, cy + dy, 'mc')

    name = 'b-reveal-vertical.png' if vertical else 'b-reveal.png'
    S.render(misreg={'yellow': (4, -2), 'pink': (-4, 3), 'blue': (0, 0), 'black': (2, 3)},
             out=os.path.join(OUT, name), plates_dir=os.path.join(OUT, 'plates', name[:-4]), shadow=shadow)

def frame_cliff(vertical=False):
    W, H = 1920, 1080
    S = Sheet(W, H, ['yellow', 'pink', 'blue', 'black'], seed=31)
    shadow = np.zeros((H, W), np.float32)
    S.flood('pink'); S.flood('blue', mask=halftone(np.full((H, W), 0.62, np.float32), 5, 30))
    # alarm clock (image-gen plate A3 v3): yellow body, black brush line, jumping off the left edge
    line, sil = plate('A3/v3-original.png', h=1000)
    line = rotate(line, 8); sil = rotate(sil, 8)
    kx, ky = 430, 560
    S.knockout(sil, kx, ky, 'mc', inks=['blue', 'pink'])
    S.put('yellow', sil, kx, ky, 'mc')
    S.put('black', line, kx, ky, 'mc')
    # the time, huge, to the right; colon = two sticker dots
    big = bric(1000, 75, 800)
    xpos = 790
    for s_ in ('03', '58'):
        m = resize(text_mask(s_, big, tracking=-0.03), h=430)
        x = xpos; xpos += m.shape[1] + 100; colon_x = x + m.shape[1] + 50 if s_ == '03' else colon_x
        m = rough(m, 1.4, 1, seed=x)
        S.knockout(m, x, 470, 'ml', inks=['blue', 'pink'])
        S.put('yellow', m, x, 470, 'ml')
        g = np.tile(np.linspace(0.0, 1.0, m.shape[0])[:, None] ** 1.8, (1, m.shape[1]))
        S.put('pink', halftone(g * 0.9, 12, 45) * m, x, 470, 'ml')
    for y in (390, 570):
        sticker_dot(S, 'yellow', colon_x, y, 44, rim=10, shadow=shadow)
    st = text_mask('21:49 →', bric(84, 75, 800))
    S.knockout(st, 850, 95, 'ml', inks=['blue', 'pink']); S.put('pink', st, 850, 95, 'ml')
    # torn note
    nw, nh = 1160, 140
    note = np.ones((nh, nw), np.float32)
    rr = np.random.default_rng(8)
    tear = (np.cumsum(rr.standard_normal(nw)) * 1.3).astype(int); tear = tear - tear.min()
    for i in range(nw):
        note[:min(nh, tear[i] % 18), i] = 0
        note[nh - (int(rr.random() * 9)):, i] = 0
    note = rotate(note, -2.5)
    nx, ny = 1300, 940
    S.knockout(note, nx, ny, 'mc')
    shadow[:] = np.maximum(shadow, ndimage.gaussian_filter(S.full(np.pad(note, 30), nx + 6, ny + 11, 'mc'), 10))
    line_t = rotate(text_mask('We need to talk about 03:58.', bric(86, 75, 800, 96), tracking=-0.01), -2.5)
    S.put('black', line_t, nx, ny + 2, 'mc')
    S.render(misreg={'yellow': (3, -3), 'pink': (-5, 2), 'blue': (0, 0), 'black': (2, 3)},
             out=os.path.join(OUT, 'c-cliffhanger.png'), plates_dir=os.path.join(OUT, 'plates', 'c-cliffhanger'), shadow=shadow)

if __name__ == '__main__':
    f = sys.argv[1]
    v = len(sys.argv) > 2
    {'open': frame_open, 'reveal': frame_reveal, 'cliff': frame_cliff}[f](v)
    print('done', f, v)
