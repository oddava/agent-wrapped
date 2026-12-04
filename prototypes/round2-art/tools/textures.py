"""Procedural print textures for Coauthored round-2 art. CC0 (authored here).
Outputs: riso ink-coverage masks, paper, ink-spread edge noise, halftone helper."""
import numpy as np, sys, os
from PIL import Image, ImageFilter
from scipy import ndimage
rng = np.random.default_rng(2026)
OUT = sys.argv[1]
os.makedirs(OUT, exist_ok=True)

def fbm(h, w, octaves=5, base=8, seed=0):
    r = np.random.default_rng(seed)
    acc = np.zeros((h, w)); amp = 1; tot = 0
    for o in range(octaves):
        s = base * 2**o
        g = r.random((s, s * w // h + 1))
        up = np.array(Image.fromarray((g*255).astype(np.uint8)).resize((w, h), Image.BICUBIC), float)/255
        acc += up*amp; tot += amp; amp *= 0.5
    return acc/tot

S = 2048
# 1) riso ink coverage: drum-roller banding + dropouts + clumpy grain. white = ink lands.
band = fbm(S, S, 4, 3, 1)
band = 0.5 + 0.5*np.sin(np.linspace(0, 9*np.pi, S))[None, :]*0.15 + (band-0.5)*0.6
grain = rng.random((S, S))
grain = ndimage.gaussian_filter(grain, 0.7)
grain = (grain - grain.mean())/grain.std()
cov = 0.93 + 0.07*band - 0.10*np.clip(grain, 0, None)
drop = ndimage.gaussian_filter(rng.random((S, S)), 1.4)
drop = (drop - drop.mean())/drop.std()
cov[drop > 2.6] = 0.15      # white specks where the ink didn't take
cov = np.clip(cov, 0, 1)
Image.fromarray((cov*255).astype(np.uint8)).save(f"{OUT}/riso-coverage.png")

# lighter, sparser variant for big floods (so floods don't look digital)
cov2 = 0.90 + 0.10*band - 0.16*np.clip(grain, 0, None)
cov2[drop > 2.3] = 0.35
Image.fromarray((np.clip(cov2,0,1)*255).astype(np.uint8)).save(f"{OUT}/riso-coverage-flood.png")

# 2) paper: bright stock with fibre + tooth. multiply over everything.
fib = ndimage.gaussian_filter(rng.random((S, S)), (0.6, 3.0))
fib = (fib-fib.mean())/fib.std()
tooth = ndimage.gaussian_filter(rng.random((S, S)), 0.8); tooth=(tooth-tooth.mean())/tooth.std()
p = 1 - 0.018*np.abs(fib) - 0.012*np.clip(tooth,0,None) - 0.02*(1-fbm(S,S,4,2,7))
rgb = np.stack([p*247, p*244, p*238], -1)
Image.fromarray(np.clip(rgb,0,255).astype(np.uint8)).save(f"{OUT}/paper.png")

# 3) dust & scratches overlay (black specks with alpha) for print grime
dust = np.zeros((S, S, 4), np.uint8)
n = ndimage.gaussian_filter(rng.random((S, S)), 1.0); n=(n-n.mean())/n.std()
m = n > 3.2
dust[m] = [20, 20, 20, 200]
Image.fromarray(dust).save(f"{OUT}/dust.png")

# 4) generic grain overlay (grey noise) for digital routes - very fine
g = (ndimage.gaussian_filter(rng.random((1024,1024)),0.5)-0.5)*2
a = np.clip(np.abs(g)*90,0,255).astype(np.uint8)
gl = np.where(g>0,255,0).astype(np.uint8)
Image.fromarray(np.stack([gl,gl,gl,a],-1)).save(f"{OUT}/fine-grain.png")
print("textures ok")
