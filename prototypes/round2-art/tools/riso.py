"""Tiny riso/screenprint compositor for Coauthored round-2 styleframes.
Each ink is a float coverage plate (0..1). Plates composite subtractively over paper
with per-ink misregistration and a drum-coverage texture, like a real riso pass.
Authored for this project (MIT/CC0)."""
import numpy as np, os
from PIL import Image, ImageFont, ImageDraw, ImageFilter
from scipy import ndimage

ROOT = os.path.abspath(os.path.join(os.path.dirname(__file__), '..', '..', '..'))
FONTS = os.path.join(ROOT, 'production', 'round2', 'art', 'fonts')
TEX = os.path.join(ROOT, 'production', 'round2', 'art', 'textures')

INKS = {  # approximate sRGB of standard riso drums
    'pink':   (255, 72, 176),   # Fluorescent Pink
    'yellow': (255, 232, 0),    # Yellow
    'blue':   (0, 120, 191),    # Blue
    'black':  (34, 30, 32),     # Black
    'red':    (255, 102, 94),   # Bright Red
    'teal':   (0, 131, 138),
}

def font(name, size, axes=None):
    f = ImageFont.truetype(os.path.join(FONTS, name), int(size))
    if axes is not None:
        f.set_variation_by_axes(axes)
    return f

def text_mask(s, fnt, tracking=0.0, pad=40):
    """Render string to a tight float mask. tracking in em fraction."""
    size = fnt.size
    advs = [fnt.getlength(c) for c in s]
    tr = tracking * size
    w = int(sum(advs) + tr * (len(s) - 1) + pad * 2)
    asc, desc = fnt.getmetrics()
    h = int(asc + desc + pad * 2)
    im = Image.new('L', (max(w, 1), h), 0)
    d = ImageDraw.Draw(im)
    x = pad
    for c, a in zip(s, advs):
        d.text((x, pad), c, font=fnt, fill=255)
        x += a + tr
    a = np.asarray(im, np.float32) / 255
    ys, xs = np.nonzero(a > 0.02)
    if len(xs) == 0:
        return a
    return a[ys.min():ys.max() + 1, xs.min():xs.max() + 1]

def resize(mask, w=None, h=None, sx=1.0, sy=1.0):
    H, W = mask.shape
    if w is None and h is None:
        w, h = W * sx, H * sy
    elif w is None:
        w = W * (h / H) * sx
    elif h is None:
        h = H * (w / W) * sy
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.resize((max(1, int(w)), max(1, int(h))), Image.LANCZOS), np.float32) / 255

def rotate(mask, deg):
    im = Image.fromarray((np.clip(mask, 0, 1) * 255).astype(np.uint8))
    return np.asarray(im.rotate(deg, resample=Image.BICUBIC, expand=True), np.float32) / 255

def rough(mask, amt=2.5, scale=1.2, seed=0):
    """Cut-paper / ink-spread edge: perturb the iso-contour with noise."""
    r = np.random.default_rng(abs(int(seed)))
    n = ndimage.gaussian_filter(r.standard_normal(mask.shape), scale * 3)
    n /= (n.std() + 1e-6)
    n2 = ndimage.gaussian_filter(r.standard_normal(mask.shape), scale)
    n2 /= (n2.std() + 1e-6)
    b = ndimage.gaussian_filter(mask, amt)
    t = 0.5 + 0.10 * n + 0.05 * n2
    return np.clip((b - t) * 6 + 0.5, 0, 1)

def halftone(gray, cell=10, angle=15, gain=1.0, shape='dot'):
    """gray: float 0..1 coverage. Returns AM halftone coverage at given screen angle."""
    H, W = gray.shape
    yy, xx = np.mgrid[0:H, 0:W].astype(np.float32)
    t = np.deg2rad(angle)
    u = (xx * np.cos(t) + yy * np.sin(t)) / cell
    v = (-xx * np.sin(t) + yy * np.cos(t)) / cell
    fu = u - np.floor(u) - 0.5
    fv = v - np.floor(v) - 0.5
    if shape == 'line':
        d = np.abs(fv) * 2  # 0 at line centre
        cov = np.clip(gray * gain, 0, 1)
        return np.clip((cov - d) * cell * 0.6 + 0.5, 0, 1)
    d = np.sqrt(fu * fu + fv * fv) / 0.7071
    cov = np.clip(gray * gain, 0, 1)
    r = np.sqrt(cov)  # area-correct
    return np.clip((r - d) * cell * 0.5 + 0.5, 0, 1)

def load_gray(path, w=None, h=None, invert=True):
    im = Image.open(path).convert('L')
    if w or h:
        W, H = im.size
        if w and not h: h = int(H * w / W)
        if h and not w: w = int(W * h / H)
        im = im.resize((int(w), int(h)), Image.LANCZOS)
    a = np.asarray(im, np.float32) / 255
    return 1 - a if invert else a

class Sheet:
    def __init__(self, W, H, inks, paper=True, seed=1):
        self.W, self.H = W, H
        self.inks = list(inks)
        self.p = {k: np.zeros((H, W), np.float32) for k in self.inks}
        self.extra = []  # (rgb, alpha) non-ink overlays (sticker shadows)
        self.paper = paper
        self.seed = seed
        self.knock = np.zeros((H, W), np.float32)  # paper-white overlay (stickers, tape)
        self.top = []  # list of (plates dict, mask) for sticker layers printed after knock

    def _blit(self, dst, m, x, y, mode='add', alpha=1.0):
        H, W = dst.shape
        h, w = m.shape
        x, y = int(round(x)), int(round(y))
        x0, y0 = max(0, x), max(0, y)
        x1, y1 = min(W, x + w), min(H, y + h)
        if x1 <= x0 or y1 <= y0:
            return
        src = m[y0 - y:y1 - y, x0 - x:x1 - x] * alpha
        reg = dst[y0:y1, x0:x1]
        if mode == 'add':
            dst[y0:y1, x0:x1] = np.maximum(reg, src)
        elif mode == 'knock':
            dst[y0:y1, x0:x1] = reg * (1 - src)
        elif mode == 'set':
            dst[y0:y1, x0:x1] = src

    def put(self, ink, m, x, y, anchor='tl', alpha=1.0):
        h, w = m.shape
        ax = {'l': 0, 'c': 0.5, 'r': 1}[anchor[1]] if len(anchor) == 2 else 0
        ay = {'t': 0, 'm': 0.5, 'b': 1}[anchor[0]] if len(anchor) == 2 else 0
        self._blit(self.p[ink], m, x - w * ax, y - h * ay, 'add', alpha)
        return (x - w * ax, y - h * ay, w, h)

    def knockout(self, m, x, y, anchor='tl', inks=None):
        h, w = m.shape
        ax = {'l': 0, 'c': 0.5, 'r': 1}[anchor[1]]
        ay = {'t': 0, 'm': 0.5, 'b': 1}[anchor[0]]
        for k in (inks or self.inks):
            self._blit(self.p[k], m, x - w * ax, y - h * ay, 'knock')
        if inks is None:
            self._blit(self.knock, m, x - w * ax, y - h * ay, 'add')

    def flood(self, ink, alpha=1.0, mask=None):
        if mask is None:
            self.p[ink][:] = np.maximum(self.p[ink], alpha)
        else:
            self.p[ink][:] = np.maximum(self.p[ink], mask * alpha)

    def full(self, m, x, y, anchor='tl'):
        """Return a full-canvas mask with m placed."""
        c = np.zeros((self.H, self.W), np.float32)
        h, w = m.shape
        ax = {'l': 0, 'c': 0.5, 'r': 1}[anchor[1]]
        ay = {'t': 0, 'm': 0.5, 'b': 1}[anchor[0]]
        self._blit(c, m, x - w * ax, y - h * ay, 'set')
        return c

    def render(self, misreg=None, coverage=True, out=None, plates_dir=None, shadow=None):
        W, H = self.W, self.H
        if self.paper:
            pap = np.asarray(Image.open(os.path.join(TEX, 'paper.png')).convert('RGB'), np.float32) / 255
            pap = np.tile(pap, (H // pap.shape[0] + 1, W // pap.shape[1] + 1, 1))[:H, :W]
        else:
            pap = np.ones((H, W, 3), np.float32)
        img = pap.copy()
        cov = np.asarray(Image.open(os.path.join(TEX, 'riso-coverage.png')).convert('L'), np.float32) / 255
        covf = np.asarray(Image.open(os.path.join(TEX, 'riso-coverage-flood.png')).convert('L'), np.float32) / 255
        r = np.random.default_rng(self.seed)
        misreg = misreg or {}
        if shadow is not None:
            shadow = shadow * (1 - self.knock)
        if shadow is not None:  # soft contact shadow for stickers (applied before inks that sit "under")
            img *= (1 - 0.28 * shadow[..., None])
        for i, k in enumerate(self.inks):
            pl = self.p[k]
            dx, dy = misreg.get(k, (0, 0))
            if dx or dy:
                pl = ndimage.shift(pl, (dy, dx), order=1, mode='constant')
            if coverage:
                oy, ox = r.integers(0, 1024, 2)
                c = np.roll(np.roll(cov if i % 2 else covf, oy, 0), ox, 1)
                c = np.tile(c, (H // c.shape[0] + 1, W // c.shape[1] + 1))[:H, :W]
                pl = pl * c
            if plates_dir:
                os.makedirs(plates_dir, exist_ok=True)
                Image.fromarray((255 - np.clip(pl, 0, 1) * 255).astype(np.uint8)).save(os.path.join(plates_dir, f'plate-{i}-{k}.png'))
            ink = np.array(INKS[k], np.float32) / 255
            img *= (1 - pl[..., None] * (1 - ink[None, None, :]))
        out_img = Image.fromarray(np.clip(img * 255, 0, 255).astype(np.uint8))
        if out:
            os.makedirs(os.path.dirname(out), exist_ok=True)
            out_img.save(out)
        return out_img

def circle(r, soft=1.0):
    yy, xx = np.mgrid[-r:r + 1, -r:r + 1]
    d = np.sqrt(xx * xx + yy * yy)
    return np.clip((r - d) / soft + 0.5, 0, 1).astype(np.float32)

def dilate(m, px):
    if px <= 0: return m
    return np.clip(ndimage.gaussian_filter((m > 0.5).astype(np.float32), px / 2.2) * 3, 0, 1) if False else \
        (ndimage.distance_transform_edt(m < 0.5) <= px).astype(np.float32)

def pad(m, p):
    return np.pad(m, p)

def poly_mask(W, H, pts, ss=2):
    im = Image.new('L', (W * ss, H * ss), 0)
    ImageDraw.Draw(im).polygon([(x * ss, y * ss) for x, y in pts], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255

def stroke_path(W, H, pts, width, ss=2):
    im = Image.new('L', (W * ss, H * ss), 0)
    d = ImageDraw.Draw(im)
    p = [(x * ss, y * ss) for x, y in pts]
    d.line(p, fill=255, width=int(width * ss), joint='curve')
    for x, y in p[:1] + p[-1:]:
        rr = width * ss / 2
        d.ellipse([x - rr, y - rr, x + rr, y + rr], fill=255)
    return np.asarray(im.resize((W, H), Image.LANCZOS), np.float32) / 255
