"""Draws the twig cards of all trees from scanned leaves (ambientCG LeafSets, CC0). python3 -I leaves.py <folder with the LeafSets> <out.png>
Leaves are turned and foreshortened at random, in layers from dark and deep to light and near, so that a flat card reads as a thick spray."""
import sys, math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFilter
SRC, OUT = sys.argv[1:3]
S = 1024  # drawn at twice the final size

def leaves(name, turn=0):
    p = f'{SRC}/{name}/1K-JPG/{name}_1K-JPG_'; im = Image.open(p + 'Color.jpg').convert('RGB'); m = Image.open(p + 'Opacity.jpg').convert('L').resize(im.size)
    im.putalpha(m); im = im.rotate(turn, expand=True); small = np.asarray(im.getchannel('A').resize((im.width // 4, im.height // 4))) > 90
    seen, out = np.zeros_like(small), []
    for y0, x0 in zip(*np.nonzero(small)):
        if seen[y0, x0]: continue
        q, box = [(y0, x0)], [y0, x0, y0, x0]; seen[y0, x0] = True
        while q:
            y, x = q.pop(); box = [min(box[0], y), min(box[1], x), max(box[2], y), max(box[3], x)]
            for u, v in ((y + 1, x), (y - 1, x), (y, x + 1), (y, x - 1)):
                if 0 <= u < small.shape[0] and 0 <= v < small.shape[1] and small[u, v] and not seen[u, v]: seen[u, v] = True; q.append((u, v))
        if box[2] - box[0] > 20: out.append(im.crop((box[1] * 4, box[0] * 4, box[3] * 4 + 4, box[2] * 4 + 4)))
    return out  # stalk at the bottom, tip at the top

def tone(im, light, tint, flat):
    """Puts a leaf on a common colour, keeping `1 - flat` of its own."""
    a = np.asarray(im).astype(np.float32); on = a[..., 3] > 128; mean = a[on][:, :3].mean(0); c = a[..., :3] / mean
    base = mean * (1 - flat) + np.array(tint) * flat; a[..., :3] = np.clip(c * base * light, 0, 255); return Image.fromarray(np.uint8(a), 'RGBA')

def stamp(c, s, x, y, ang, size, squash):
    s = s.resize((max(3, int(s.width * size / s.height * squash)), max(3, int(size))), 1); d = 2 * max(s.size) + 4; b = Image.new('RGBA', (d, d)); b.paste(s, ((d - s.width) // 2, d // 2 - s.height)); b = b.rotate(-math.degrees(ang), 2)
    over(c, b, int(x - d / 2), int(y - d / 2))

def over(c, b, x, y):
    x0, y0 = max(0, x), max(0, y); x1, y1 = min(c.width, x + b.width), min(c.height, y + b.height)
    if x1 > x0 and y1 > y0: c.alpha_composite(b.crop((x0 - x, y0 - y, x1 - x, y1 - y)), (x0, y0))

def twigs(R, n, spread, reach, side, droop, bend):
    """Lines of a spray that grows up from the middle of the bottom edge: [(points, thickness)]."""
    path = [(S / 2 + bend * math.sin(t * 2.6 + bend) * t, S - 2 - t * S * reach) for t in [i / 30 for i in range(31)]]; lines = [(path, 12)]
    for i in range(n):
        t = .1 + .88 * i / (n - 1); x, y = path[int(t * 30)]; s = 1 if i % 2 else -1; a = s * math.radians(spread * (1.15 - .6 * t) * R.uniform(.75, 1.2)); l = S * side * (1.12 - t) ** .55 * R.uniform(.7, 1.1); q = [(x, y)]
        for _ in range(12): a += s * R.uniform(-.06, .06) + droop * s * .07; x += math.sin(a) * l / 12; y -= math.cos(a) * l / 12; q.append((x, y))
        lines.append((q, 6 * (1.15 - t)))
        if l > S * .2:  # a fork
            x, y = q[5]; b = a - s * R.uniform(.5, .9); f = [(x, y)]
            for _ in range(8): x += math.sin(b) * l * .5 / 8; y -= math.cos(b) * l * .5 / 8; f.append((x, y))
            lines.append((f, 3))
    return lines

def draw(c, lines, col, k=1.):
    d = ImageDraw.Draw(c)
    for q, w in lines:
        for i in range(len(q) - 1): d.line([q[i], q[i + 1]], fill=col, width=max(2, int(w * k * (1 - .7 * i / len(q)))))

def spray(seed, set_, count, size, tint, flat=.6, n=11, spread=62, reach=.8, side=.44, droop=0., bend=40, bark=(70, 58, 46, 255)):
    R = random.Random(seed); c = Image.new('RGBA', (S, S)); lines = twigs(R, n, spread, reach, side, droop, bend); w = [len(q) for q, _ in lines]
    for i in range(count):
        f = i / count
        if i == int(count * .45): draw(c, lines, bark)
        q, _ = R.choices(lines, w)[0]; j = R.randrange(1, len(q)); (x0, y0), (x, y) = q[j - 1], q[j]; a = math.atan2(x - x0, y0 - y) + R.choice((-1, 1)) * R.uniform(.25, 1.25) * (j < len(q) - 2); a += droop * (math.copysign(math.pi, a) - a) * R.uniform(.15, .55)
        light = (.42 + .62 * f) * R.uniform(.82, 1.18); warm = R.uniform(-.1, .14); col = (tint[0] * (1 + warm), tint[1], tint[2] * (1 - warm))
        if R.random() < .012: col = (tint[0] * 1.9, tint[1] * 1.3, tint[2] * .8)  # September: a few leaves have turned
        stamp(c, tone(R.choice(set_), light, col, flat), x, y, a, size * R.uniform(.7, 1.15), R.uniform(.35, 1.) if R.random() < .75 else .18)
    return c.resize((512, 512), 1)

def pine(seed, bark=(104, 72, 50, 255)):
    """Narrow shoots with needles all round, bare close to the branch, with sky between them."""
    R = random.Random(seed); c = Image.new('RGBA', (S, S)); lines = twigs(R, 17, 64, .84, .4, -.25, 40); parts = []
    for n, (q, _) in enumerate(lines):
        for j in range(1, len(q)):
            if j / len(q) > (.45 if n == 0 else .22): parts.append((q[j - 1], q[j], j / len(q)))
    R.shuffle(parts)
    for lay in range(3):
        if lay == 1: draw(c, lines, bark, .8)
        d = ImageDraw.Draw(c)
        for (x0, y0), (x1, y1), t in parts:
            a = math.atan2(x1 - x0, y0 - y1); far = math.hypot(x1 - x0, y1 - y0); own = R.uniform(.8, 1.15)
            for _ in range(int(far * .34) + 2):
                u = R.random(); x, y = x0 + (x1 - x0) * u, y0 + (y1 - y0) * u; e = a + R.choice((-1, 1)) * R.uniform(.12, 1.05); l = 46 * R.uniform(.5, 1.15) * (1 - .3 * t); g = (.5 + .27 * lay) * own * R.uniform(.75, 1.25); m = R.uniform(-.1, .12)
                d.line([(x, y), (x + math.sin(e) * l, y - math.cos(e) * l)], fill=(int(86 * g * (1 + m)), int(106 * g), int(62 * g * (1 - m)), 255), width=2 if lay else 3)
    return c.resize((512, 512), 1)

def bush(seed, set_, tint, size=46, count=2100):
    """Many stems from one root, thick with leaves down to the ground. Goes into the `bush` cell of the plants picture."""
    R = random.Random(seed); c = Image.new('RGBA', (S, S)); lines = []
    for i in range(17):
        a = (i / 16 - .5) * 1.35 + R.uniform(-.1, .1); x, y = S / 2 + (i - 8) * 14, S - 1; l = S * (.86 - .2 * abs(a)) * R.uniform(.72, 1.05); q = [(x, y)]; b = a * .7
        for _ in range(16): b += a * .035 + R.uniform(-.05, .05); x += math.sin(b) * l / 16; y -= math.cos(b) * l / 16; q.append((x, y))
        lines.append((q, 7))
        for j in (5, 8, 11, 13):
            x, y = q[j]; s = R.choice((-1, 1)); d = b + s * R.uniform(.4, .9); f = [(x, y)]
            for _ in range(7): x += math.sin(d) * l * .032; y -= math.cos(d) * l * .032; f.append((x, y))
            lines.append((f, 3))
    for i in range(count):
        f = i / count
        if i == int(count * .3): draw(c, lines, (78, 66, 52, 255))
        q, _ = R.choice(lines); j = R.randrange(1, len(q)); (x0, y0), (x, y) = q[j - 1], q[j]; a = math.atan2(x - x0, y0 - y) + R.choice((-1, 1)) * R.uniform(.3, 1.3)
        light = (.4 + .62 * f) * R.uniform(.8, 1.2) * (.62 + .45 * (1 - y / S)); warm = R.uniform(-.08, .16)
        stamp(c, tone(R.choice(set_), light, (tint[0] * (1 + warm), tint[1], tint[2] * (1 - warm)), .6), x + R.uniform(-14, 14), y + R.uniform(-10, 14), a, size * R.uniform(.7, 1.15), R.uniform(.35, 1.))
    return c.resize((512, 512), 1)

if __name__ == '__main__':
    if len(sys.argv) > 3: bush(11, leaves('LeafSet024') + leaves('LeafSet001'), (98, 112, 56)).save(OUT); sys.exit()  # any third word: only the bush

    lime, birch, poplar, apple = leaves('LeafSet023', 90) + leaves('LeafSet004', 0), leaves('LeafSet014'), leaves('LeafSet024'), leaves('LeafSet022') + leaves('LeafSet003')
    cells = [pine(1), pine(2), spray(3, lime, 1900, 40, (86, 96, 50), side=.56), spray(4, lime, 1800, 40, (92, 99, 52), spread=70, bend=-60, side=.52), spray(5, birch, 1200, 32, (110, 114, 58), n=13, spread=48, droop=.6, side=.36, bark=(92, 70, 60, 255)), spray(6, birch, 1150, 32, (115, 116, 56), n=12, spread=52, droop=.7, bend=-50, side=.36, bark=(92, 70, 60, 255)),
             spray(7, poplar, 1500, 36, (90, 98, 56), spread=44, side=.5), spray(8, apple, 1100, 44, (92, 102, 60), spread=66, side=.52)]
    a = Image.new('RGBA', (2048, 1024))
    for i, im in enumerate(cells): a.paste(im, (i % 4 * 512, i // 4 * 512))
    a.save(OUT)
