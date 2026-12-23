"""Replaces one picture in a pictures-*.js file by a PNG with transparency. python3 -I swap.py <picture.png> <key> <pictures-*.js> [gain]"""
import sys, io, base64, json
import numpy as np
from PIL import Image, ImageFilter
SRC, KEY, DST = sys.argv[1:4]; gain = float(sys.argv[4]) if len(sys.argv) > 4 else 1.

im = Image.open(SRC).convert('RGBA'); a = np.asarray(im).astype(np.float32); al = a[..., 3:] / 255; c = a[..., :3]
fill, done = np.zeros_like(c), np.zeros_like(al)  # carry leaf colours into the gaps, so that no dark edges show from afar
blur = lambda x, r: np.asarray(Image.fromarray(np.uint8(x)).filter(ImageFilter.GaussianBlur(r))).astype(np.float32)
for r in (2, 6, 20, 60):
    col, w = blur(c * al, r), blur(al[..., 0] * 255, r)[..., None] / 255; z = (done < .02) & (w > .02); fill = np.where(z, col / np.maximum(w, .02), fill); done = np.where(z, 1, done)
fill = np.where(done < .02, (c * al).sum((0, 1)) / al.sum(), fill)
c = np.clip(np.where(al > .5, c, fill) * gain, 0, 255)
b = io.BytesIO(); Image.fromarray(np.uint8(np.concatenate([c, al * 255], 2)), 'RGBA').save(b, 'WEBP', quality=80, method=4, exact=True)
text = open(DST).read(); at = text.index('export default ') + 15; data = json.loads(text[at:].rstrip().rstrip(';')); old = len(data.get(KEY, ''))
data[KEY] = 'data:image/webp;base64,' + base64.b64encode(b.getvalue()).decode()
open(DST, 'w').write(text[:at] + json.dumps(data, indent=0) + ';\n'); print(KEY, im.size, old // 1365, 'KB ->', len(data[KEY]) // 1365, 'KB')
