"""Ground surfaces from Poly Haven scans (CC0). python3 pack-ground.py <folder with *_diff.jpg and *_nor_gl.jpg> <out.js>"""
import sys, io, base64, json
import numpy as np
from PIL import Image
src, dst = sys.argv[1:3]
# name: scan, average colour, saturation, contrast
SURFACES = {'road': ('gravel_ground_01', (130, 113, 90), .8, 1.05), 'soil': ('brown_mud_dry', (104, 84, 64), .8, .95), 'sand': ('dense_sand', (190, 176, 146), .8, 1.5), 'needles': ('forrest_ground_03', (112, 84, 60), .85, 1.3)}
out = {}
def put(name, im, q):
    b = io.BytesIO(); im.save(b, 'WEBP', quality=q, method=4); out[name] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode(); print(name, len(b.getvalue()) // 1024, 'KB')
for name, (scan, target, sat, con) in SURFACES.items():
    a = (np.asarray(Image.open(f'{src}/{scan}_diff.jpg').convert('RGB')).astype(np.float32) / 255) ** 2.2; g = (a @ [.3, .6, .1])[..., None]; a = g + (a - g) * sat; want = (np.array(target, float) / 255) ** 2.2
    a = want * np.clip(a / a.mean((0, 1)), 0, None) ** con; a *= want / a.mean((0, 1)); put(name, Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)), 78); put(name + 'N', Image.open(f'{src}/{scan}_nor_gl.jpg').convert('RGB'), 76)
with open(dst, 'w') as f: f.write('// Ground surfaces from Poly Haven scans (CC0). Made by tools/gfx/pack-ground.py.\nexport default ' + json.dumps(out, indent=0) + ';\n')
