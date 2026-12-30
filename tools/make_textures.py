"""Bakes textures/surfaces.webp: thirteen tileable 512px layers stacked top to bottom.
Red/green = surface normal, blue = brightness (0.714 is neutral). u runs left to right, along the grain."""
import numpy as np, sys
from PIL import Image, ImageDraw, ImageFilter
N = 512
R = np.random.default_rng(4)
V, U = np.mgrid[0:N, 0:N] / N
fy, fx = np.meshgrid(np.fft.fftfreq(N) * N, np.fft.fftfreq(N) * N, indexing='ij')

def noise(power=1.6, lo=2, hi=200, su=1.0, sv=1.0):
    """tileable noise; su/sv > 1 stretch it along u/v"""
    f = np.hypot(fx * su, fy * sv); amp = np.where((f >= lo) & (f <= hi), 1 / np.maximum(f, 1) ** power, 0)
    n = np.fft.ifft2(np.fft.fft2(R.standard_normal((N, N))) * amp).real; return n / n.std()
unit = lambda a: (a - a.min()) / (a.max() - a.min())
def warp(a, du, dv): return a[((V + dv) * N).astype(int) % N, ((U + du) * N).astype(int) % N]
def blur(a, r):
    k = np.exp(-2 * (np.pi * r / N) ** 2 * (fx ** 2 + fy ** 2)); return np.fft.ifft2(np.fft.fft2(a) * k).real

def strokes(n, length, width, angle, spread, curl=0.0):
    """thousands of overlapping hairs or needles; returns (height, shade)"""
    S = 2; im = Image.new('L', (N * S, N * S), 0); d = ImageDraw.Draw(im); lean = noise(2.2, 1, 6) * spread
    for i in range(n):
        x, y = R.random(2) * N; a = angle + lean[int(y), int(x)] + R.normal(0, spread * .45); L = length * R.uniform(.6, 1.3); c = R.normal(0, curl); lvl = int(40 + 215 * (i / n) * R.uniform(.72, 1)); pts = []
        for k in range(6): pts.append((x, y)); x += np.cos(a) * L / 5; y += np.sin(a) * L / 5; a += c
        for ox in (-N, 0, N):
            for oy in (-N, 0, N):
                p = [((px + ox) * S, (py + oy) * S) for px, py in pts]
                if max(q[0] for q in p) < 0 or min(q[0] for q in p) > N * S or max(q[1] for q in p) < 0 or min(q[1] for q in p) > N * S: continue
                for k in range(5): d.line(p[k:k + 2], fill=min(255, int(lvl * (.62 + .1 * k))), width=max(1, int(width * S * (1 - k * .14))))
    return np.asarray(im.resize((N, N), Image.LANCZOS)) / 255.

def pack(h, shade, strength):
    dx = (np.roll(h, -1, 1) - np.roll(h, 1, 1)) * strength; dy = (np.roll(h, -1, 0) - np.roll(h, 1, 0)) * strength
    l = np.sqrt(dx * dx + dy * dy + 1); return np.stack([.5 - .5 * dx / l, .5 - .5 * dy / l, np.clip(shade * .714, 0, 1)], -1)
def lines(n, w):  # wandering cracks: zero crossings of noise
    return np.exp(-(np.abs(n) / w) ** 1.3)

def grunge():
    """worn, stained plaster: blotches, pits, scratches and pale rubbed patches"""
    bl = noise(1.7, 1, 90); st = noise(1.4, 3, 256, 1, 2.6); rub = np.clip(noise(1.8, 2, 120) - .7, 0, 2); pit = np.clip(noise(.7, 12, 200) - 1.5, 0, 2); w = noise(2, 2, 14) * .02
    cr = lines(warp(noise(1.6, 2, 70), w, w), .035); sc = np.clip(noise(.6, 8, 256, 22, 1) - 2.3, 0, 1.5) + np.clip(noise(.6, 8, 256, 1, 26) - 2.5, 0, 1.5)
    return bl, st, rub, pit, cr, sc
def concrete():
    bl, st, rub, pit, cr, sc = grunge(); g = noise(.3, 60, 256)
    return pack(bl * .35 + rub * .35 - pit * .5 - cr * .9 + g * .1, .84 + .13 * bl + .09 * st + .24 * rub - .2 * pit - .3 * cr + .16 * sc + .05 * g, 1.7)
def wood():
    plank = np.floor(V * 4).astype(int); off = R.random(4)[plank]; vv = V * 4 % 1
    g = noise(1.3, 2, 220, 14, 1); big = noise(2, 1, 12, 5, 1)
    g = warp(g, off, 0); big = warp(big, off, 0); rings = np.sin((vv * 9 + big * 1.1 + off * 20) * 6.283) * .5 + .5
    pores = np.clip(noise(.5, 20, 256, 12, 1) - 1.1, 0, 2); gap = np.exp(-(np.minimum(vv, 1 - vv) / .022) ** 2)
    wear = noise(1.8, 2, 40); tone = np.array([.92, 1.08, .98, 1.12])[plank]
    return pack(g * .1 + rings * .18 - pores * .16 - gap * 1.8, tone * (.97 + .05 * grunge()[0] - .08 * grunge()[3] + .07 * g + .17 * (rings - .5) + .05 * wear - pores * .16) * (1 - gap * .72), 2.2)
def mud():
    """churned earth: clods, pebbles, drying cracks"""
    clod = 1 - np.abs(noise(1.5, 4, 90)); w = noise(2, 2, 12) * .02; peb = blur((R.random((N, N)) > .9982) * 1., 2.6); peb = np.clip(peb / peb.max() * 1.5, 0, 1); fine = noise(.8, 30, 256); cr = lines(warp(noise(1.7, 4, 50), w, -w), .05)
    return pack(clod * .75 + fine * .13 + peb * 1.5 + noise(2, 2, 20) * .45 - cr * .5, .86 + .13 * noise(1.8, 1, 40) + .12 * clod + .05 * fine + .22 * peb - .22 * cr, 1.9)
def sandbag():
    """courses of stuffed burlap bags; one tile = 2 bags by 6 rows"""
    v6 = V * 6 + noise(2, 1, 7) * .055 + 6; row = np.floor(v6).astype(int) % 6; vv = v6 % 1; uu = U * 2 + (row % 2) * .5 + R.random(6)[row] * .12; col = np.floor(uu).astype(int) % 2; uu = uu % 1
    x = np.abs(uu - .5) * 2; y = np.abs(vv - .5) * 2; h = np.clip(1 - x ** 3.4, 0, 1) ** .5 * np.clip(1 - y ** 2.1, 0, 1) ** .55; k = 96; weave = np.sin(U * k * 6.283) * np.sin(V * k * 6.283)
    sag = noise(1.9, 3, 40); tone = R.uniform(.86, 1.12, (6, 2))[row, col]; seam = np.exp(-((uu - .06) / .012) ** 2) + np.exp(-((uu - .94) / .012) ** 2)
    return pack(h * 5.2 + sag * .55 + weave * .14 - seam * .4, tone * (.3 + .72 * h) * (1 + .06 * sag + .05 * weave + .05 * noise(1.4, 4, 160)), 1.5)
def brick():
    row = np.floor(V * 8).astype(int); vv = V * 8 % 1; uu = U * 4 + (row % 2) * .5; col = np.floor(uu).astype(int) % 4; uu = uu % 1; n = noise(1.4, 4, 160)
    e = np.minimum(np.minimum(uu, 1 - uu) * 2, np.minimum(vv, 1 - vv)) + n * .012; m = np.clip((e - .05) / .05, 0, 1); tone = R.uniform(.72, 1.16, (8, 4))[row, col]; _, st, rub, pit, cr, _ = grunge()
    return pack(m * 1.7 + n * .22 - pit * .4 - cr * .4, np.where(m > .5, tone, .98 + .05 * n) * (.94 + .07 * n + .06 * st - .16 * pit - .2 * cr) + .16 * rub, 1.8)
def grass():
    h = np.maximum(strokes(5200, 34, 1.9, .3, 1.5, .08), strokes(3000, 30, 1.8, 1.9, 1.5, .08) * .96); return pack(blur(h, .5) * 3.6, .42 + .92 * h + .07 * noise(1.8, 1, 20), 1.5)
def rock():
    a = noise(1.5, 2, 200); r = 1 - np.abs(noise(1.7, 3, 60)); w = noise(2, 1, 10) * .02; cr = lines(warp(noise(1.9, 2, 40), w, w), .045); strata = np.sin((U * 5 + noise(2, 1, 8) * .22) * 6.283)
    h = a * .5 + r * .55 + strata * .22 - cr * 1.5; bl, st, rub, pit, _, _ = grunge(); return pack(h - pit * .3, .9 + .09 * bl + .05 * st + .2 * rub - .13 * pit + .1 * a + .09 * r + .05 * strata - cr * .42 + .05 * noise(.4, 60, 256), 1.9)
def ice():
    w = noise(2, 1, 12) * .025; c = lines(warp(noise(2, 2, 24), w, -w), .02) + .6 * lines(warp(noise(1.9, 5, 60), -w, w), .018); b = blur((R.random((N, N)) > .9988) * 1., 1.6); b = np.clip(b / b.max() * 1.4, 0, 1); cl = noise(2.2, 1, 14)
    return pack(noise(2.2, 2, 40) * .5 - c * .25, .93 + .08 * cl + .42 * blur(c, 1) + .3 * b, 1.1)
def metal():
    s = np.zeros((N, N)); 
    for a in range(3): s += np.clip(np.roll(noise(.7, 6, 256, 26, 1).T if a % 2 else noise(.7, 6, 256, 26, 1), a * 77, 0) - 2.2, 0, 2)
    gr = noise(2, 2, 60); chips = np.clip(noise(1.5, 10, 120) - 2.5, 0, 1); bl, st, rub, pit, _, _ = grunge(); return pack(noise(2.2, 1, 12) * .35 - s * .2 - chips * .5 - pit * .12, .96 + .07 * bl + .05 * st + .08 * rub - .08 * pit + .035 * gr + .02 * noise(0, 90, 256) + s * .1 - chips * .4 - .1 * np.clip(gr - 1, 0, 2), 1.3)
def fabric():
    k = 64; a = np.sin(U * k * 6.283) * .5 + .5; b = np.sin(V * k * 6.283) * .5 + .5; ch = ((U * k).astype(int) + (V * k).astype(int)) % 2; h = np.where(ch, a ** .6, b ** .6); return pack(h * .7 + noise(2.2, 1, 9) * .3, .8 + .24 * h + .05 * noise(1, 4, 160), 1.6)
def bark():
    w = noise(1.9, 2, 20); r = np.abs(np.sin((V * 9 + w * .3) * 3.1416)) ** .6; a = noise(1.3, 3, 220, 5, 1); cr = np.clip(noise(1.4, 6, 80, 1, 5) - 1.3, 0, 1.4); return pack(r * 1.9 + a * .32 - cr * .7, .5 + .52 * r + .1 * a - cr * .24, 2.4)
def fur():
    h = strokes(9500, 74, 1.7, 0, .24, .035); return pack(blur(h, .5) * 4.2, .5 + .78 * h + .05 * noise(2, 1, 9), 1.5)
def skin():
    w = noise(2, 2, 14) * .012; c = lines(warp(noise(1.2, 14, 60), w, w), .1); p = np.clip(noise(.3, 50, 200) - 1.2, 0, 2); return pack(-c * .35 - p * .3 + noise(1.8, 3, 30) * .16, 1 + .035 * noise(1.8, 2, 40) - c * .07 - p * .05, 1.5)

L = [f() for f in (wood, mud, rock, ice, sandbag, metal, fabric, bark, fur, skin, concrete, brick, grass)]
Image.fromarray((np.concatenate(L) * 255).round().astype('uint8')).save('textures/surfaces.webp', quality=90, method=5)
if len(sys.argv) > 1:
    o = np.concatenate([np.concatenate([np.repeat(a[..., 2:], 3, 2) for a in L[i:i + 5]], 1) for i in (0, 5, 8)]); Image.fromarray((o * 255).astype('uint8')).resize((1600, 960)).save(sys.argv[1])
