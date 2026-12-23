"""Packs plant cards and the three skies into src/gfx/pictures-plants.js. python3 pack-plants.py <cards folder> <folder with .hdr skies> <out.js>"""
import sys, io, os, base64, json
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import numpy as np
from PIL import Image, ImageFilter
from hdr import rd
CARDS, SKIES, DST = sys.argv[1:4]
out = {}
lin = lambda a: (a / 255.) ** 2.2

def put(k, im, q, **kw):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=4, **kw); v = b.getvalue()
    out[k] = 'data:image/webp;base64,' + base64.b64encode(v).decode(); print(k, im.size, len(v) // 1024, 'KB')

def card(name, size, gain, tint, sat=1.):
    im = Image.open(f'{CARDS}/{name}.png').convert('RGBA').resize(size, 1); a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; c = a[..., :3]
    fill, w = np.zeros_like(c), np.zeros_like(al)  # carry leaf colours into the gaps, so that no dark edges show from afar
    for r in (2, 6, 20, 60):
        ca = np.asarray(Image.fromarray(np.uint8(c * al)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32); wa = np.asarray(Image.fromarray(np.uint8(al[..., 0] * 255)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)[..., None] / 255
        z = (w < .02) & (wa > .02); fill = np.where(z, ca / np.maximum(wa, .02), fill); w = np.where(z, 1, w)
    fill = np.where(w < .02, (c * al).sum((0, 1)) / al.sum(), fill); c = lin(np.where(al > .5, c, fill)); g = (c @ [.3, .6, .1])[..., None]
    c = np.clip((g + (c - g) * sat) * gain * np.array(tint), 0, 1) ** (1 / 2.2) * 255
    return Image.fromarray(np.uint8(np.concatenate([c, al * 255], 2)), 'RGBA')

def sheet(size, cells):
    s = Image.new('RGBA', size)
    for x, y, im in cells: s.paste(im, (x, y))
    return s

b = card('branches', (2048, 1024), 1., (1, 1, 1))
pine = card('branches', (2048, 1024), 2.3, (.8, 1.1, .66)).crop((0, 0, 1024, 512)); leaf = card('branches', (2048, 1024), 1.7, (1.02, 1, .8), .85)
leaf.paste(pine, (0, 0)); put('branches', leaf, 80, exact=True)
put('plants', sheet((2048, 1536), [
    (0, 0, card('grassA', (1024, 512), 2.3, (1.1, 1, .66))), (1024, 0, card('grassB', (1024, 512), 1.05, (1.1, 1, .66))),
    (0, 512, card('grain', (1024, 512), 1., (1, .95, .85), .8)), (1024, 512, card('nettle', (512, 512), 1.5, (1.05, 1, .8), .85)), (1536, 512, card('seed', (512, 512), 1.7, (1.1, 1, .8), .8)),
    (0, 1024, card('fern', (1024, 512), .75, (1.05, 1, .8), .75)), (1024, 1024, card('reed', (512, 512), 1.2, (1.1, 1, .6), 1.2)), (1536, 1024, card('bushC', (512, 512), 1.3, (.95, 1, .75), .9))]), 80, exact=True)

def sky(name, scan, el, sat=1., gain=1., scale=6., width=1024):
    """Upper half of a sky. The sun sits in the middle column, moved to `el` degrees, the height it has in that battle."""
    h = rd(f'{SKIES}/{scan}.hdr') * gain; H, W = h.shape[:2]; y, x = divmod(int(h.sum(2).argmax()), W); was = 90 - 180 * (y + .5) / H; h = np.roll(h, W // 2 - x, 1)
    want = np.linspace(90, 0, 512); src = np.interp(want, [0, el, 90], [0, was, 90]) if el else want; yy = (90 - src) / 180 * H - .5; i = np.clip(yy.astype(int), 0, H - 2); f = (yy - i)[:, None, None]; h = h[i] * (1 - f) + h[i + 1] * f
    # Low clouds are pulled up with the sun, so smooth the fine lines this would leave near the horizon.
    if el: s = max(1, H // 256); soft = sum(np.roll(h, k, 1) for k in range(-3 * s, 3 * s + 1)) / (6 * s + 1); t = np.clip((el * 1.6 - want) / (el * 1.6), 0, 1)[:, None, None]; h = h * (1 - t) + soft * t
    g = (h @ [.3, .6, .1])[..., None]; h = np.maximum(g + (h - g) * sat, 0); print(name, 'mean', h.mean((0, 1)), 'horizon', h[-20:].mean((0, 1)))
    if W > width: h = h.reshape(512, width, W // width, 3).mean(2)
    e = np.clip(h / scale, 0, 1) ** (1 / 2.2) * 255 + np.random.default_rng(1).uniform(-.7, .7, h.shape); put(name, Image.fromarray(np.uint8(np.clip(e, 0, 255))), 96)

sky('sky', 'kloppenheim_06_2k', 17, 1.05, width=2048); sky('skyMist', 'kloppenheim_01', 14); sky('skySmoke', 'overcast_soil', None)
with open(DST, 'w') as f: f.write('// Plants and skies from Poly Haven scans (CC0). Made by tools/gfx/sprays.py and pack-plants.py.\nexport default ' + json.dumps(out, indent=0) + ';\n')
