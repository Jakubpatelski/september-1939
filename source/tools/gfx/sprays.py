"""Draws branch cards from scanned twigs and leaves (Poly Haven, CC0), and cards of ripe grain and reeds. python3 -I sprays.py <models> <out folder>"""
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw
M, OUT = sys.argv[1:3]
S = 1024  # drawn at twice the final size

def keyed(path, box, lo=14, hi=34):
    a = np.asarray(Image.open(path).convert('RGB').crop(box)).astype(np.float32)
    m = a.max(2); al = np.clip((m - lo) / (hi - lo), 0, 1)
    return Image.fromarray(np.uint8(np.dstack([a, al * 255])), 'RGBA')

def largest(im):  # keep only the main shape, dropping neighbours at the edge of the crop
    from collections import deque
    a = np.asarray(im).copy(); on = a[..., 3] > 60; H, W = on.shape; seen = np.zeros_like(on, int); best = (0, 0); k = 0
    for y0, x0 in zip(*np.nonzero(on)):
        if seen[y0, x0]: continue
        k += 1; q = deque([(y0, x0)]); seen[y0, x0] = k; n = 0
        while q:
            y, x = q.popleft(); n += 1
            for u, v in ((y+1, x), (y-1, x), (y, x+1), (y, x-1)):
                if 0 <= u < H and 0 <= v < W and on[u, v] and not seen[u, v]: seen[u, v] = k; q.append((u, v))
        best = max(best, (n, k))
    a[..., 3] = np.where(seen == best[1], a[..., 3], 0); im = Image.fromarray(a, 'RGBA'); return im.crop(im.getbbox())

pt = f'{M}/pine_tree_01/1k/textures/pine_tree_01_twig_diff_1k.jpg'
P = [largest(keyed(pt, (20, 30, 240, 455))), largest(keyed(pt, (660, 330, 970, 545)).rotate(62, expand=True))]
isl = f'{M}/island_tree_02/1k/textures/island_tree_02_leaves_diff_1k.jpg'
L = [largest(keyed(isl, b)) for b in ((15, 10, 155, 460), (165, 10, 350, 410), (355, 20, 500, 380), (520, 20, 670, 380), (700, 10, 840, 440), (10, 630, 190, 1000), (215, 580, 370, 1010), (430, 610, 580, 1010))]
ts = f'{M}/tree_small_02/1k/textures/tree_small_02_leaves_diff_1k.jpg'
Q = [largest(keyed(ts, (565, 30, 885, 700), 40, 70))]

def put(c, s, x, y, ang, size, light=1., mirror=False):  # base of the sprite at x, y; ang 0 = up, clockwise
    k = size / s.height; w = max(2, int(s.width * k)); s = s.resize((w, max(2, int(size))), 1)
    if mirror: s = s.transpose(0)
    if light != 1: r, g, b, a = s.split(); s = Image.merge('RGBA', [Image.eval(v, lambda t: min(255, int(t * light))) for v in (r, g, b)] + [a])
    box = Image.new('RGBA', (s.width + 2 * s.height, 2 * s.height)); box.paste(s, (s.height, 0)); box = box.rotate(-ang, 2, center=(box.width / 2, box.height / 2))
    c.alpha_composite(box, (int(x - box.width / 2), int(y - box.height / 2))) if 0 <= x - box.width / 2 and 0 <= y - box.height / 2 else c.paste(Image.alpha_composite(c, shift(box, c.size, x, y)))

def shift(b, size, x, y): o = Image.new('RGBA', size); o.paste(b, (int(x - b.width / 2), int(y - b.height / 2))); return o

def branch(seed, sprites, n, size, spread, twig, sub=7, bend=60, droop=0, light=(.7, 1.1), reach=.8):
    """A branch growing up from the middle of the bottom edge, with side twigs that carry the sprites."""
    R = random.Random(seed); c = Image.new('RGBA', (S, S)); d = ImageDraw.Draw(c); lines, spots = [], []
    path = [(S / 2 + bend * math.sin(t * 2.6 + seed) * t, S - 4 - t * S * reach) for t in [i / 30 for i in range(31)]]
    lines.append((path, 13))
    for i in range(n):
        t = .12 + .86 * i / (n - 1); x, y = path[int(t * 30)]; side = 1 if i % 2 else -1; a = side * math.radians(spread * (1.12 - .55 * t) * R.uniform(.8, 1.2)); l = S * .47 * (1.12 - t) ** .6 * R.uniform(.75, 1.1); q = [(x, y)]
        for k in range(12): a += side * R.uniform(-.05, .05) + droop * side * .06; x += math.sin(a) * l / 12; y -= math.cos(a) * l / 12; q.append((x, y))
        lines.append((q, 7 * (1.15 - t)))
        for k in range(sub):
            j = int((k + 1.5) / (sub + .5) * 12); s2 = 1 if k % 2 else -1; spots.append((q[min(j, 12)], a + s2 * R.uniform(.35, 1.05) * (k < sub - 1), R.uniform(.8, 1.15)))
    for k in range(4): spots.append((path[-1 - k * 2], R.uniform(-.8, .8), 1.05))
    R.shuffle(spots)
    def twigs():
        for q, w in lines:
            for i in range(len(q) - 1): d.line([q[i], q[i + 1]], fill=twig, width=max(2, int(w * (1 - .7 * i / len(q)))))
    half = len(spots) // 2
    for i, ((x, y), a, k) in enumerate(spots):
        if i == half: twigs()
        put(c, R.choice(sprites), x, y, math.degrees(a) + droop * R.uniform(-25, 25), size * k, light[0] + (light[1] - light[0]) * i / len(spots), R.random() < .5)
    return c.resize((512, 512), 1)

def grain(seed):
    R = random.Random(seed); W, H = 2048, 1024; c = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(c)
    for i in range(150):
        f = i / 150; x = R.uniform(60, W - 60); lean = R.uniform(-60, 60); h = R.uniform(.6, .78) * H; k = .55 + .5 * f; col = tuple(int(v * k) for v in (R.randint(196, 222), R.randint(160, 182), R.randint(92, 112))) + (255,)
        p = [(x + lean * t * t, H - h * t) for t in [j / 14 for j in range(15)]]; d.line(p, fill=col, width=5)
        for _ in range(2): j = R.randint(2, 9); s = R.choice((-1, 1)); a, b = p[j]; d.line([(a, b), (a + s * 26, b - 45), (a + s * R.uniform(45, 80), b - R.uniform(10, 50))], fill=tuple(int(v * .86) for v in col[:3]) + (255,), width=5)
        x, y = p[-1]; a = math.atan2(lean * 2, h) + R.choice((-1, 1)) * R.uniform(.05, .7)
        for j in range(9):
            for s in (-1, 1):
                u, v = x + math.sin(a) * j * 11, y - math.cos(a) * j * 11; e = (u + math.sin(a + s * .5) * 21, v - math.cos(a + s * .5) * 21); q = .8 + .3 * ((j + s) % 2); g = tuple(min(255, int(t * q * 1.05)) for t in col[:3]) + (255,)
                d.line([(u, v), e], fill=g, width=10); d.line([e, (e[0] + math.sin(a + s * .16) * 62, e[1] - math.cos(a + s * .16) * 62)], fill=col, width=2)
    return c.resize((1024, 512), 1)

def reeds(seed):
    R = random.Random(seed); W, H = 1024, 1024; c = Image.new('RGBA', (W, H)); d = ImageDraw.Draw(c)
    def blade(x, y, a, l, w, col, curl):
        p = []; 
        for j in range(17): t = j / 16; p.append((x, y, w * (1 - t) ** .6 * min(1, .4 + t * 3))); a += curl / 16; x += math.sin(a) * l / 16; y -= math.cos(a) * l / 16
        L1 = [(q[0] - q[2] / 2, q[1]) for q in p]; L2 = [(q[0] + q[2] / 2, q[1]) for q in p]; d.polygon(L1 + L2[::-1], fill=col); d.line([(q[0], q[1]) for q in p], fill=tuple(int(v * 1.18) for v in col[:3]) + (255,), width=2)
    for i in range(46):
        k = .5 + .55 * i / 46; x = R.uniform(150, W - 150); base = R.choice(((112, 122, 62), (134, 130, 70), (150, 132, 80))); col = tuple(int(v * k) for v in base) + (255,); lean = R.uniform(-.12, .12); h = R.uniform(.55, .82) * H
        d.line([(x, H), (x + lean * h, H - h)], fill=col, width=8)
        for j in range(5): t = .15 + .16 * j; s = R.choice((-1, 1)); blade(x + lean * h * t, H - h * t, s * R.uniform(.25, .6), R.uniform(200, 340), 17, col, s * R.uniform(.3, 1.5))
        if i % 3 == 0:  # a feathery head that nods to one side
            u, v = x + lean * h, H - h; s = R.choice((-1, 1)); tone = R.uniform(.8, 1.15)
            for j in range(150):
                t = R.random() ** .8; a, e = u + s * t * t * 46, v - 120 * t + 24; l = 34 * (1 - t) ** .6 + 12; g = R.uniform(-.4, 1.3); q = tone * R.uniform(.72, 1.2)
                d.line([(a, e), (a + s * g * l * .45, e - l * .35), (a + s * g * l * .8, e + l * R.uniform(-.1, .5))], fill=tuple(int(m * q) for m in (126, 114, 96)) + (255,), width=3)
    return c.resize((512, 512), 1)

jt = f'{M}/jacaranda_tree/1k/textures/jacaranda_tree_leaves_diff_1k.jpg'
F = [largest(keyed(jt, (160, 20, 1024, 490)).rotate(82, expand=True)), largest(keyed(jt, (240, 560, 1024, 1024)).rotate(-84, expand=True).transpose(1))]

def fern(seed):  # fronds bent outwards from one root
    R = random.Random(seed); W, H = 2048, 1024; c = Image.new('RGBA', (W, H))
    for i in range(17):
        f = i / 16; a0 = (i * 5 % 17 - 8) * .19; s = R.choice(F); l = R.uniform(900, 1150) * (1 - .08 * abs(a0)); w = l * R.uniform(.15, .2); k = .5 + .6 * f
        t = np.asarray(s.resize((int(w), int(l)), 1)).astype(np.float32); t[..., :3] *= k * np.array([.82, 1.02, .75]); o = np.zeros((H, W, 4), np.float32); x, y, a = W / 2 + R.uniform(-50, 50), H - 6., a0 * .55; curl = (1 if a0 > 0 else -1) * R.uniform(.5, 1.2); n = t.shape[0]
        for j in range(n):  # row by row along a curve
            u = np.arange(0, w, .6); q = u - w / 2; px, py = (x + math.cos(a) * q).astype(int), (y + math.sin(a) * q).astype(int); ok = (px >= 0) & (px < W) & (py >= 0) & (py < H); src = t[n - 1 - j, np.minimum(u.astype(int), t.shape[1] - 1)]; ok &= src[:, 3] > 100
            o[py[ok], px[ok]] = src[ok]; x += math.sin(a) * .9; y -= math.cos(a) * .9; a += curl / n
        c.alpha_composite(Image.fromarray(np.uint8(np.clip(o, 0, 255)), 'RGBA'))
    return c.resize((1024, 512), 1)

T = (74, 60, 46, 255)
cells = [branch(1, P, 13, 175, 62, T, 7, reach=.72), branch(2, P, 12, 180, 66, T, 7, 70, reach=.72), branch(3, L[:4], 16, 92, 58, T, 12, reach=.78), branch(4, L, 15, 92, 64, T, 12, 70, reach=.78),
         branch(5, [L[1], L[3], L[5]], 17, 58, 48, (96, 78, 66, 255), 16, 50, 1.2, reach=.8), branch(6, [L[0], L[3], L[4]], 16, 58, 52, (96, 78, 66, 255), 16, 70, 1.4, reach=.8), branch(7, [L[5], L[6], L[1]], 18, 70, 40, T, 13, 30), branch(8, [L[1], L[7]], 14, 86, 66, T, 11, 40, reach=.78)]
a = Image.new('RGBA', (2048, 1024))
for i, im in enumerate(cells): a.paste(im, (i % 4 * 512, i // 4 * 512))
a.save(f'{OUT}/branches.png'); fern(5).save(f'{OUT}/fern.png'); grain(3).save(f'{OUT}/grain.png'); reeds(4).save(f'{OUT}/reed.png')
for n in ('branches', 'grain', 'reed', 'fern'):
    im = Image.open(f'{OUT}/{n}.png'); b = Image.new('RGBA', im.size, (150, 165, 180, 255)); b.alpha_composite(im); b.convert('RGB').save(f'{OUT}/_{n}.jpg')
