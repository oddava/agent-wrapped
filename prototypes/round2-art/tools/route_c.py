"""Route C — TEXT MODE. Every image is built from monospace cells.
usage: python route_c.py <open|reveal|cliff> [v]"""
import sys, os, json, numpy as np
sys.path.insert(0, os.path.dirname(__file__))
from riso import ROOT, FONTS, text_mask, resize, font
from PIL import Image, ImageDraw, ImageFont

OUT = os.path.join(ROOT, 'production', 'round2', 'art', 'routes', 'text-mode')
MM = 'MartianMono-VF.ttf'
C = dict(tang='#FF6A13', tangD='#C84300', mag='#FF2E93', magD='#C4006A', yel='#FFE500', ink='#141012',
         wht='#FFF8EE', night='#1A1150', nightD='#2B1F7A', lil='#8F7CFF')
FIX = json.load(open(os.path.join(ROOT, 'production', 'fixtures', 'night-owl.json'), encoding='utf8'))

_fc = {}
def mm(size, wdth=112, wght=800):
    k = (int(size), int(wdth), int(wght))
    if k not in _fc:
        f = ImageFont.truetype(os.path.join(FONTS, MM), k[0]); f.set_variation_by_axes([k[2], k[1]]); _fc[k] = f
    return _fc[k]

def cellmask(s, cols, rows, size=600, wdth=112, tracking=-0.02, fnt=None):
    m = text_mask(s, fnt or mm(size, wdth, 800), tracking=tracking)
    return resize(m, w=cols, h=rows)

RAMP = ' .·:;=+x*#%@'
def ramp(v):
    return RAMP[int(np.clip(v, 0, 0.999) * len(RAMP))]

def draw_braille(d, x, y, cw, ch, bits, color, r=None):
    """custom braille cell: 2x4 dots. bits: 8 booleans col-major like U+2800."""
    r = r or min(cw, ch) * 0.16
    for i, (cx, cy) in enumerate([(0, 0), (0, 1), (0, 2), (1, 0), (1, 1), (1, 2), (0, 3), (1, 3)]):
        if bits[i]:
            px = x + cw * (0.3 + 0.4 * cx); py = y + ch * (0.14 + 0.24 * cy)
            d.rounded_rectangle([px - r, py - r, px + r, py + r], radius=r * 0.35, fill=color)

def heli_field(rows, cols):
    days = FIX['helicorder']['days']
    a = np.array([d['buckets'] for d in days], np.float32)  # days x 48
    # rows = groups of days (max), cols = time of day starting at 12:00 so the night is centred
    a = np.roll(a, -24, axis=1)
    g = np.array_split(a, rows, axis=0)
    a = np.stack([x.max(0) for x in g])
    xi = np.linspace(0, 47, cols)
    out = np.stack([np.interp(xi, np.arange(48), r) for r in a])
    return out

def frame_open():
    W, H = 1920, 1080
    img = Image.new('RGB', (W, H), C['tang']); d = ImageDraw.Draw(img)
    rows, cols = 26, 96
    top, bot = 96, 1000
    rh = (bot - top) / rows
    # compaction: column widths shrink toward the centre (Martian Mono width axis does the squeezing)
    u = np.linspace(-1, 1, cols + 1)
    xs = W / 2 + np.sign(u) * (np.abs(u) ** 1.55) * (W / 2 - 30)
    field = heli_field(rows, cols)
    num = cellmask('2026', cols, rows, wdth=75, tracking=-0.06)
    # remap the numeral mask through the same squeeze so it reads squashed in the middle
    for r in range(rows):
        for c in range(cols):
            x0, x1 = xs[c], xs[c + 1]; cw = x1 - x0; y0 = top + r * rh
            wd = float(np.clip(75 + (cw - 12) / (26 - 12) * 37, 75, 112))
            sz = int(rh * 0.78)
            inside = num[r, c] > 0.5
            v = field[r, c]
            if inside:
                d.rectangle([x0, y0, x1 + 0.5, y0 + rh + 0.5], fill=C['ink'])
                ch = ramp(0.35 + v * 0.65) if v > 0.02 else ':'
                d.text((x0 + cw / 2, y0 + rh / 2), ch, font=mm(sz, wd, 800), fill=C['yel'] if v > 0.45 else C['tang'], anchor='mm')
            else:
                if v > 0.02:
                    d.text((x0 + cw / 2, y0 + rh / 2), ramp(v), font=mm(sz, wd, 700), fill=C['ink'] if v > 0.5 else C['tangD'], anchor='mm')
                else:
                    d.text((x0 + cw / 2, y0 + rh / 2), '·', font=mm(sz, wd, 400), fill=C['tangD'], anchor='mm')
    # prompt line, top-left
    f = mm(54, 112, 800)
    d.text((40, 22), '> compacting 2026', font=f, fill=C['ink'])
    tw = d.textlength('> compacting 2026', font=f)
    for i in range(3):
        d.rectangle([40 + tw + 14 + i * 40, 52, 40 + tw + 14 + i * 40 + 24, 76], fill=C['mag'] if i < 2 else C['ink'])
    # status bar: full-bleed inverse band
    d.rectangle([0, 1010, W, H], fill=C['ink'])
    draw_braille(d, 30, 1018, 40, 56, [1, 1, 0, 1, 1, 0, 0, 0], C['mag'])
    d.text((90, 1045), 'compacting conversation   295 days   820 sessions   1 summary', font=mm(30, 100, 700), fill=C['wht'], anchor='lm')
    d.text((W - 36, 1045), 'esc to interrupt', font=mm(30, 100, 400), fill=C['lil'], anchor='rm')
    # time axis hint on the field (the year, noon to noon)
    img.save(os.path.join(OUT, 'a-opening.png'))

def extrude_cells(mask, depth):
    ext = np.zeros_like(mask, bool)
    m = mask > 0.5
    for k in range(1, depth + 1):
        sh = np.zeros_like(m); sh[k:, k:] = m[:-k, :-k]
        ext |= sh
    return ext & ~m

def tune_mask(s_, target, aspect, lo=10, hi=200, wdth=100):
    """find a cell grid so the numeral uses ~target cells (the easter egg: 994 h's)."""
    best = None
    for cols in range(lo, hi):
        rows = max(1, int(round(cols / aspect)))
        m = cellmask(s_, cols, rows, wdth=wdth, tracking=-0.02)
        n = int((m > 0.5).sum())
        if best is None or abs(n - target) < abs(best[1] - target):
            best = (m, n)
        if n > target + 40:
            break
    return best

def frame_reveal(vertical=False):
    W, H = (1080, 1920) if vertical else (1920, 1080)
    img = Image.new('RGB', (W, H), C['mag']); d = ImageDraw.Draw(img)
    cw, ch = (18, 31) if not vertical else (16, 25)
    cols, rows = W // cw, H // ch
    # aspect of the numeral block in cells (cells are not square)
    probe = text_mask('994', mm(600, 100, 800), tracking=-0.02)
    aspect = (probe.shape[1] / cw) / (probe.shape[0] / ch)
    face = np.zeros((rows, cols))
    if not vertical:
        nm, count = tune_mask('994', 994, aspect, lo=20, hi=140)
        nm = (nm > 0.5).astype(np.float32)
        # make it exact: trim/add cells at the numeral's lowest tips so the face holds exactly 994 h's
        ys, xs = np.nonzero(nm)
        order = np.argsort(-ys * 1000 - xs)
        k = 0
        while nm.sum() > 994:
            nm[ys[order[k]], xs[order[k]]] = 0; k += 1
        count = int(nm.sum())
        ox, oy = cols - nm.shape[1] - 2, 2
        hh, ww = nm.shape
        face[oy:oy + hh, ox:ox + ww] = nm
    else:
        count = 0
        pr = text_mask('9', mm(600, 100, 800)); asp = (pr.shape[1] / cw) / (pr.shape[0] / ch)
        for i, (dg, tgt) in enumerate((('9', 335), ('9', 335), ('4', 324))):
            nm, n = tune_mask(dg, tgt, asp, lo=8, hi=80)
            count += n
            hh, ww = nm.shape
            ox = [5, 30, 10][i]; oy = 5 + i * 19
            face[oy:oy + hh, ox:ox + ww] = np.maximum(face[oy:oy + hh, ox:ox + ww], nm)
    face = (face > 0.5).astype(np.float32)
    ys, xs = np.nonzero(face); order = np.argsort(-ys * 1000 - xs); k = 0
    while face.sum() > 994:
        face[ys[order[k]], xs[order[k]]] = 0; k += 1
    count = int(face.sum())
    ext = extrude_cells(face, 3)
    for r in range(rows):
        for c in range(cols):
            x, y = c * cw, r * ch
            if face[r, c] > 0.5:
                d.rectangle([x, y, x + cw - 1, y + ch - 1], fill=C['ink'])
                d.text((x + cw / 2, y + ch / 2 + 1), 'h', font=mm(int(ch * 0.82), 80, 800), fill=C['yel'], anchor='mm')
            elif ext[r, c]:
                d.rectangle([x, y, x + cw - 1, y + ch - 1], fill=C['magD'])
    # ≈ : inverse cells (white blocks, ink ≈)
    am = cellmask('≈', 15, 7, wdth=112) if not vertical else cellmask('≈', 22, 8, wdth=112)
    ax, ay = (1, 9) if not vertical else (40, 3)
    for r in range(am.shape[0]):
        for c in range(am.shape[1]):
            if am[r, c] > 0.5:
                x, y = (ax + c) * cw, (ay + r) * ch
                d.rectangle([x, y, x + cw - 1, y + ch - 1], fill=C['wht'])
                d.text((x + cw / 2, y + ch / 2), '≈', font=mm(int(ch * 0.7), 100, 800), fill=C['ink'], anchor='mm')
    if not vertical:
        d.text((W - 40, 1040), 'hours', font=mm(150, 112, 800), fill=C['wht'], anchor='rs')
        d.text((40, 1036), "// that's ≈ 41 days.", font=mm(48, 100, 700), fill=C['ink'], anchor='ls')
    else:
        d.text((40, 1830), 'hours', font=mm(170, 112, 800), fill=C['wht'], anchor='ls')
        d.text((44, 1895), "// that's ≈ 41 days.", font=mm(50, 100, 700), fill=C['ink'], anchor='ls')
    name = 'b-reveal-vertical.png' if vertical else 'b-reveal.png'
    img.save(os.path.join(OUT, name))
    print('h cells in numeral:', count)

def frame_cliff():
    W, H = 1920, 1080
    img = Image.new('RGB', (W, H), C['night']); d = ImageDraw.Draw(img)
    # glyph moon: shaded sphere through the ramp, lit from upper-left, top-right of frame
    cw, ch = 14, 24
    cols, rows = W // cw + 1, H // ch + 1
    mx, my, mr = 1600, 300, 330
    for r in range(rows):
        for c in range(cols):
            x, y = c * cw + cw / 2, r * ch + ch / 2
            dx, dy = (x - mx) / mr, (y - my) / mr
            dd = dx * dx + dy * dy
            if dd < 1:
                nz = np.sqrt(1 - dd)
                lit = max(0, (-0.75 * dx - 0.35 * dy + 0.55 * nz))
                # terminator offset: crescent
                sx, sy = (x - (mx + 150)) / mr, (y - (my - 60)) / mr
                if sx * sx + sy * sy < 0.82:
                    lit *= 0.12
                if lit > 0.06:
                    d.text((x, y), ramp(0.2 + lit * 0.8), font=mm(22, 100, 800), fill=C['yel'] if lit > 0.35 else C['lil'], anchor='mm')
    # 03:58 in custom braille-dot cells (the spinner's alphabet), huge
    bcw, bch = 15, 27
    NC, NR = 82, 16
    nm = cellmask('03:58', NC * 2, NR * 4, wdth=100, tracking=-0.02)
    bx, by = 50, 400
    for r in range(NR):
        for c in range(NC):
            sub = nm[r * 4:(r + 1) * 4, c * 2:(c + 1) * 2] > 0.5
            if sub.any():
                bits = [sub[0, 0], sub[1, 0], sub[2, 0], sub[0, 1], sub[1, 1], sub[2, 1], sub[3, 0], sub[3, 1]]
                draw_braille(d, bx + c * bcw, by + r * bch, bcw, bch, bits, C['mag'], r=3.4)
    # copy
    f = mm(66, 100, 800)
    t = 'We need to talk about 03:58.'
    d.text((60, 990), t, font=f, fill=C['wht'], anchor='ls')
    tw = d.textlength(t, font=f)
    d.rectangle([60 + tw + 16, 935, 60 + tw + 56, 1000], fill=C['yel'])
    d.text((60, 90), '// 21:49 →', font=mm(44, 100, 700), fill=C['lil'], anchor='ls')
    img.save(os.path.join(OUT, 'c-cliffhanger.png'))

if __name__ == '__main__':
    os.makedirs(OUT, exist_ok=True)
    f = sys.argv[1]; v = len(sys.argv) > 2
    if f == 'open': frame_open()
    elif f == 'reveal': frame_reveal(v)
    else: frame_cliff()
    print('done', f, v)
