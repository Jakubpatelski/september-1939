"""City surfaces for the Warsaw battle, from Poly Haven scans (CC0). Usage: python3 pack-city.py <folder with *_diff.jpg, *_nor_gl.jpg, *_arm.jpg> <out.js>"""
import sys, io, base64, json
import numpy as np
from PIL import Image

src, dst = sys.argv[1:3]
# name: scan, average colour, saturation, contrast, picture size
SURFACES = {
    'cobble': ('cobblestone_square', (112, 107, 100), 0.55, 1.15, 1024),
    'slabs': ('square_concrete_pavers', (134, 128, 118), 0.3, 1.2, 768),
    'facade': ('damaged_plaster', (186, 172, 152), 0.75, 0.9, 1024),
    'rubble': ('concrete_debris', (132, 116, 104), 0.95, 1.2, 1024),
}
out = {}


def put(name, image, quality):
    buf = io.BytesIO()
    image.save(buf, 'WEBP', quality=quality, method=4)
    out[name] = 'data:image/webp;base64,' + base64.b64encode(buf.getvalue()).decode()
    print(name, image.size, len(buf.getvalue()) // 1024, 'KB')


for name, (scan, target, saturation, contrast, size) in SURFACES.items():
    a = (np.asarray(Image.open(f'{src}/{scan}_diff.jpg').convert('RGB').resize((size, size), 1)).astype(np.float32) / 255) ** 2.2
    grey = (a @ [.3, .6, .1])[..., None]
    a = grey + (a - grey) * saturation
    want = (np.array(target, float) / 255) ** 2.2
    a = want * np.clip(a / a.mean((0, 1)), 0, None) ** contrast
    a *= want / a.mean((0, 1))
    put(name, Image.fromarray((np.clip(a, 0, 1) ** (1 / 2.2) * 255 + .5).astype(np.uint8)), 80)
    put(name + 'N', Image.open(f'{src}/{scan}_nor_gl.jpg').convert('RGB').resize((size, size), 1), 78)
    put(name + 'R', Image.open(f'{src}/{scan}_arm.jpg').convert('RGB').resize((512, 512), 1), 72)
with open(dst, 'w') as f:
    f.write('// City surfaces from Poly Haven scans (CC0). Made by tools/gfx/pack-city.py.\nexport default ' + json.dumps(out, indent=0) + ';\n')
