"""Puts the simulated frames (simulate.py) on one 12 x 12 sheet and writes src/fx/pictures.js.  Usage: python3 pack.py <dir with .npy files>"""
import sys, io, base64, numpy as np
from pathlib import Path
from PIL import Image
src = Path(sys.argv[1]); load = lambda k: np.load(src / f'{k}.npy'); S = 170; W = 2048
blast, dirt, fire = load('blast'), load('dirt'), load('fire')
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
light, cover = webp(Image.fromarray(b[..., :3]), 82), webp(Image.fromarray(b[..., 3]).convert('RGB'), 94)
out = Path(__file__).resolve().parents[2] / 'src/fx/pictures.js'
out.write_text('// Smoke and fire simulated for this game with tools/fx/simulate.py and packed by tools/fx/pack.py.\n// light: how much light from the right, the left and above reaches each point. cover: how dense it is, or how hot.\n' + f'export default {{\n"light": "{light}",\n"cover": "{cover}",\n}};\n')
print(len(light) // 1024, len(cover) // 1024, 'KB')
