"""Puts the simulated frames (simulate.py) on two sheets (12 x 12 cells, and 10 x 5 tall ones for the smoke column) and writes src/fx/pictures.js.  Usage: python3 pack.py <dir with .npy files>"""
import sys, io, base64, numpy as np
from pathlib import Path
from PIL import Image
src = Path(sys.argv[1]); load = lambda k: np.load(src / f'{k}.npy'); S = 170; W = 2048
blast, dirt, fire = load('blast'), load('dirt'), load('fire')
def loop(f, n):  # the frames after the nth fade into the first ones, so that the last picture leads back to the first
    f = f.copy(); more = len(f) - n
    for i in range(more):
        k = (i + 0.5) / more; a, b = f[n + i], f[i]; wa, wb = a[..., 3:4] * (1 - k), b[..., 3:4] * k
        light = (a[..., :3] * (wa + 1e-4) + b[..., :3] * (wb + 1e-4)) / (wa + wb + 2e-4); f[i] = np.concatenate([light, a[..., 3:] * (1 - k) + b[..., 3:] * k], -1)
    return f[:n]
fire = loop(fire, 28); plume = loop(load('plume'), 50); plume[..., 3] = 1 - (1 - plume[..., 3]) ** 2  # soot is thick

dirt[..., 3] = 1 - (1 - dirt[..., 3]) ** 1.9  # earth is denser than smoke
cells = [f[..., :4] for f in blast] + [np.concatenate([np.ones_like(f[..., :3]) * 0.5, f[..., 4:5]], -1) for f in blast[:20]] + [f[..., :4] for f in dirt]
cells += [np.concatenate([np.ones_like(f[..., :3]) * 0.5, f[..., 4:5]], -1) for f in fire] + [f[..., :4] for k in range(3) for f in load(f'puff{k}')]
assert len(cells) == 144, len(cells)
sheet = np.zeros((W, W, 4), np.float32); sheet[..., :3] = 0.5
rim = np.minimum(np.arange(S), S - 1 - np.arange(S)); fade = np.clip((rim - 1) / 10, 0, 1); fade = np.minimum.outer(fade, fade)[..., None] ** 0.8  # nothing may touch the edge of its cell
for i, c in enumerate(cells):
    y, x = i // 12 * S, i % 12 * S; c = c.copy(); c[..., 3:] *= fade; sheet[y:y + S, x:x + S] = c
sheet[..., 3] = np.where(sheet[..., 3] < 0.012, 0, sheet[..., 3])
b = (np.clip(sheet, 0, 1) * 255 + 0.5).astype(np.uint8)
def webp(img, q): f = io.BytesIO(); img.save(f, 'WEBP', quality=q, method=6); return 'data:image/webp;base64,' + base64.b64encode(f.getvalue()).decode()
tall = np.zeros((W, W, 4), np.float32); tall[..., :3] = 0.5; PH, PW = plume.shape[1:3]
up = np.arange(PH)[::-1] / PH; across = np.abs(np.arange(PW) / (PW - 1) * 2 - 1)
# Towards the sides and the top the smoke is eaten away from its thin parts first, so its lumps keep their shape and no straight edge shows. Loose puffs take over at the top.
room = 0.62 + 0.3 * np.clip(up / 0.6, 0, 1); eat = np.clip((across[None, :] - room[:, None] + 0.34) / 0.38, 0, 1) ** 1.5 + np.clip((up[:, None] - 0.55) / 0.42, 0, 1) ** 1.3; eat = np.clip(eat, 0, 1)[..., None]; fade_up = np.clip((0.97 - up) / 0.4, 0, 1)[:, None, None] ** 1.3
for i, c in enumerate(plume): y, x = i // 10 * PH, i % 10 * PW; a = np.clip((c[..., 3:4] * 1.04 - 0.02 - eat) / (1.02 - 0.75 * eat), 0, 1) * fade_up; tall[y:y + PH, x:x + PW] = np.concatenate([c[..., :3], a], -1)
t = (np.clip(tall, 0, 1) * 255 + 0.5).astype(np.uint8)
column, columnCover = webp(Image.fromarray(t[..., :3]).resize((W // 2, W // 2), Image.BOX), 80), webp(Image.fromarray(t[..., 3]).convert('RGB'), 82)
light, cover = webp(Image.fromarray(b[..., :3]), 82), webp(Image.fromarray(b[..., 3]).convert('RGB'), 94)
out = Path(__file__).resolve().parents[2] / 'src/fx/pictures.js'
out.write_text('// Smoke and fire simulated for this game with tools/fx/simulate.py and packed by tools/fx/pack.py.\n// light: how much light from the right, the left and above reaches each point. cover: how dense it is, or how hot. column: the tall smoke of a fire.\n' + f'export default {{\n"light": "{light}",\n"cover": "{cover}",\n"column": "{column}",\n"columnCover": "{columnCover}",\n}};\n')
print(*(len(x) // 1024 for x in (light, cover, column, columnCover)), 'KB')
