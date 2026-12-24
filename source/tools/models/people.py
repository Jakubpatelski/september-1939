# Heads for the game from Microsoft Rocketbox avatars (MIT licence, github.com/microsoft/Microsoft-Rocketbox).
# Usage: python3 people.py <folder> ; the folder is filled by get-people.sh. Writes heads.json, faces.webp, facenx.webp, faceny.webp there.
import base64, glob, json, os, subprocess, sys
import numpy as np
from PIL import Image
from scipy.ndimage import gaussian_filter, map_coordinates

D = sys.argv[1] + '/'; HERE = os.path.dirname(os.path.abspath(__file__))
TILE, SIDE, ROWS = 1024, 4, 5  # twenty faces in one picture
SCALE, EYE_Y, EYE_Z = 0.955, 1.6625, -0.0868
# name, how far the brows are drawn down, how far the eyes are narrowed, lids lowered, (colour strength, brightness, and for sooty men a lift of the dark parts) of the skin
PEOPLE = [
    ('Male_Adult_08', .35, .45, .14, (.86, 1.0)), ('Male_Adult_16', .25, .35, .10, (.86, .97)), ('Police_Male_07', .45, .40, .16, (.90, 1.05)), ('Male_Adult_13', .30, .50, .14, (.80, .98)),
    ('Fire_Male_03', .50, .55, .12, (.80, 1.03, .84)), ('Fire_Male_05', .55, .60, .10, (.80, 1.03, .86)), ('Male_Adult_11', .10, .30, .08, (.90, .93)), ('Police_Male_04', .30, .55, .12, (.86, .95)),
    ('Delivery_Male_01', .40, .50, .14, (.76, 1.05, .90)), ('Sports_Male_01', .20, .45, .16, (.86, .96)), ('Medical_Male_03', .35, .40, .16, (.78, .97)), ('Pilot_Male_02', .50, .50, .14, (.80, 1.0)),
    ('Male_Adult_05', .25, .35, .16, (.84, .97)), ('Female_Adult_02', .20, .30, .10, (.84, .95)), ('Female_Adult_07', .10, .25, .08, (.88, .97)), ('Female_Adult_04', .10, .25, .08, (.86, .92)),
    ('Male_Adult_20', .30, .45, .14, (.80, .92)), ('Fire_Male_01', .45, .50, .12, (.80, 1.03, .88)), ('Male_Adult_03', .30, .40, .16, (.72, .97)), ('Male_Adult_07', .25, .45, .12, (.84, 1.05)),
]
# Colour of the eyes (the photographs share one grey pair): the light part of the iris
IRIS = dict(blue=(118, 142, 165), grey=(128, 134, 134), green=(116, 126, 92), hazel=(134, 108, 66), brown=(104, 66, 38), dark=(74, 47, 30))
EYES = 'brown blue dark grey hazel green blue grey dark hazel grey blue brown brown green blue hazel brown grey green'.split()
# Loose hairs, length in mm: on the head, on the chin and cheeks, on the upper lip
HAIR = {5: 5, 7: 4, 8: 0, 10: 9, 3: 10, 18: 9, 11: 8, 13: 24, 14: 25, 15: 20}; BEARD = {2: (3.5, 3.5), 4: (2.5, 3), 8: (10, 8), 9: (4, 4.5), 10: (0, 7), 11: (5, 6), 12: (10, 8)}
MOUTH, EYE = (.0, .0, .20, .43), (.205, .0, .335, .145)  # where mouth and eye lie in the avatars' picture

# The face gets most of the room in the new picture, the back of the head little.
def warp(mid, half, lo, hi, much):
    x = np.linspace(lo, hi, 2049); d = 1 + much * np.exp(-((x - mid) / half) ** 4); c = np.r_[0, np.cumsum((d[1:] + d[:-1]) / 2)]; return x, c / c[-1]
UX, UY = warp(.5, .20, 0, 1, 2.6); VX, VY = warp(.67, .20, .17, 1, 1.1)
BOX_EYE, BOX_MOUTH = (.004, .004, .124, .134), (.876, .004, .996, .204)  # in the corners under the shoulders
def into(u, v, a, b): return b[0] + (u - a[0]) / (a[2] - a[0]) * (b[2] - b[0]), b[1] + (v - a[1]) / (a[3] - a[1]) * (b[3] - b[1])

def picture(im):  # im: float array, row 0 at the top
    n = im.shape[0]; im = gaussian_filter(im, (.5, .5, 0)); out = np.zeros((TILE, TILE, im.shape[2]), 'f4'); g = (np.arange(TILE) + .5) / TILE; U, V = np.meshgrid(g, 1 - g)
    u, v = np.interp(U, UY, UX), np.interp(V, VY, VX)
    for (src, box) in ((EYE, BOX_EYE), (MOUTH, BOX_MOUTH)):
        m = (U > box[0] - .004) & (U < box[2] + .004) & (V > box[1] - .004) & (V < box[3] + .004); a, b = into(U[m], V[m], box, src); u[m] = a; v[m] = b
    for c in range(im.shape[2]): out[..., c] = map_coordinates(im[..., c], [np.clip((1 - v) * n - .5, 0, n - 1), np.clip(u * n - .5, 0, n - 1)], order=1)
    return out

def hairs(q, a, P, kind, nu, nv, t, E, rng):  # where hair grows, from the photograph: triangle, place in it, length, kind (0 head, 1 beard, 2 moustache, 3 lashes)
    a = np.clip(a, 1, 255)[::2, ::2]; n = a.shape[0]; L = a @ [.3, .59, .11]; f = np.median(a[90:120, 230:280].reshape(-1, 3), 0); c = np.median(a[215:260, 150:190].reshape(-1, 3), 0); skin = max(f @ [.3, .59, .11], c @ [.3, .59, .11])
    fine = np.sqrt(gaussian_filter((L - gaussian_filter(L, 3)) ** 2, 5)) / skin; red = lambda x: (x[..., 0] - x[..., 1]) / x[..., 0]; pale = 1 - gaussian_filter(red(a), 3) / red(f); dark = 1 - gaussian_filter(L, 2) / skin
    m = np.clip((fine - .035) / .05, 0, 1) * .7 + np.clip((dark - .35) / .3, 0, 1) + np.clip((pale - .22) / .25, 0, 1) * .8; m = np.clip(gaussian_filter(m, 2) * 1.3 - .4, 0, 1)
    A, B, C = P[t[:, 0]], P[t[:, 1]], P[t[:, 2]]; area = np.linalg.norm(np.cross(B - A, C - A), axis=1) / 2; area[(kind[t] != 0).any(1)] = 0; N = 60000
    T = rng.choice(len(t), N, p=area / area.sum()); r, s = np.sqrt(rng.random(N)), rng.random(N); b = np.stack([1 - r, r * (1 - s), r * s], 1)
    x = (nu[t[T]] * b).sum(1); y = 1 - (nv[t[T]] * b).sum(1); m = m[np.clip((y * n).astype(int), 0, n - 1), np.clip((x * n).astype(int), 0, n - 1)]; side = np.abs(x - .5)
    ear = (side > .29) & (side < .41) & (y > .37) & (y < .66); eyes = (side < .24) & (y > .24) & (y < .42)
    head = ~ear & ~eyes & ((y < .40) | ((side > .40) & (y < .64)) | ((side > .26) & (y < .46))); lip = (side < .11) & (y > .495) & (y < .53); chin = ~lip & (y > .46) & (y < .80) & (side < .33) & ~((side < .12) & (y > .44) & (y < .60)) & ~((side < .10) & (y < .50))
    K = np.where(head, 0, np.where(lip, 2, np.where(chin, 1, -1))); cm, lm = BEARD.get(q, (0, 0)); mm = np.select([K == 0, K == 1, K == 2], [HAIR.get(q, 12), cm, lm], 0); ok = (rng.random(N) < m) & (mm > 0)
    out = []
    for k, much in ((0, 880), (1, 640), (2, 150)):
        at = np.flatnonzero(ok & (K == k)); share = min(1, len(at) / (N * (.22 if k == 0 else .05 if k == 1 else .004))); at = at[:int(much * share)]; long = mm[at] * (.6 + .8 * rng.random(len(at))) * np.clip(m[at] + .25, .4, 1); out += [(T[i], b[i, 1] * 255, b[i, 2] * 255, l * 10, k) for i, l in zip(at, long)]
    for s in (-1, 1):  # lashes: the lowest skin above the eyeball, seen from the front
        ex = s * abs(E[0]); near = np.flatnonzero((np.abs(P[t][:, :, 0] - ex).max(1) < .03) & (np.abs(P[t][:, :, 1] - E[1]).max(1) < .03)); a2, b2, c2 = (P[t[near, k]] for k in range(3)); d = (b2[:, 0] - a2[:, 0]) * (c2[:, 1] - a2[:, 1]) - (c2[:, 0] - a2[:, 0]) * (b2[:, 1] - a2[:, 1]); d = np.where(np.abs(d) < 1e-12, 1e-12, d)
        for dx in np.linspace(-.0135, .0135, 26 if 13 <= q <= 15 else 20):
            last = None
            for yy in np.arange(E[1] + .012, E[1] - .008, -.0003):
                px, py = ex + dx - a2[:, 0], yy - a2[:, 1]; u = (px * (c2[:, 1] - a2[:, 1]) - py * (c2[:, 0] - a2[:, 0])) / d; v = (py * (b2[:, 0] - a2[:, 0]) - px * (b2[:, 1] - a2[:, 1])) / d; hit = np.flatnonzero((u >= 0) & (v >= 0) & (u + v <= 1))
                if not len(hit): continue
                z = a2[hit, 2] + u[hit] * (b2[hit, 2] - a2[hit, 2]) + v[hit] * (c2[hit, 2] - a2[hit, 2]); h = hit[z.argmin()]
                if kind[t[near[h], 0]] == 1: break
                last = (near[h], u[h] * 255, v[h] * 255)
            else: last = None
            if last: out.append((*last, (62 if 13 <= q <= 15 else 46) * (.8 + .4 * rng.random()), 3))
    n = [sum(o[4] == k for o in out) for k in range(4)]; print('  hairs', n); r = np.array(out, 'f8').round().astype(int); return dict(t=b64(r[:, 0], '<u2'), b=b64(r[:, 1:5].clip(0, 255), 'u1'))

old = json.load(open(HERE + '/head0.json')); oP = np.array(old['p']).reshape(-1, 3); oJ = np.array(old['j']).reshape(-1, 4); oW = np.array(old['w']).reshape(-1, 4) / 255
neckW = np.stack([((oJ == b) * oW).sum(1) for b in (2, 3)], 1)
b64 = lambda a, t: base64.b64encode(np.asarray(a).astype(t).tobytes()).decode()

sheet = np.zeros((TILE * ROWS, TILE * SIDE, 3), 'u1'); half = TILE // 2; nsheet = np.full((half * ROWS, half * SIDE, 2), 128, 'u1'); heads = []; jobs = []
for q, (name, brow, squint, lid, (sat, light, *lift)) in enumerate(PEOPLE):
    d = np.load(D + f'js/{name}.npz'); p, u = d['p'].astype('f8'), d['u'].astype('f8'); mo = {k: d[k].astype('f8') for k in d.files if k not in 'pu'}
    # corners, and which piece of the picture they hang together in
    key = np.c_[p.round(3), u.round(5)]; _, first, idx = np.unique(key, axis=0, return_index=True, return_inverse=True); t = idx.reshape(-1, 3)
    P, U = p[first], u[first]; M = {k: v[first] for k, v in mo.items()}
    from scipy.sparse import coo_matrix; from scipy.sparse.csgraph import connected_components
    lab = connected_components(coo_matrix((np.ones(2 * len(t)), (np.r_[t[:, 0], t[:, 1]], np.r_[t[:, 1], t[:, 2]])), shape=(len(P), len(P))))[1]
    kind = np.full(len(P), -1)
    for c in np.unique(lab):
        s = lab == c; a, b = U[s].min(0), U[s].max(0); n = s.sum()
        if a[0] > EYE[0] - .01 and b[0] < EYE[2] + .01 and b[1] < EYE[3] + .01 and 50 < n < 130: kind[s] = 1
        elif b[0] < MOUTH[2] and b[1] < MOUTH[3] and np.abs(P[s][:, 0]).max() < 4.5: kind[s] = 2
        elif b[0] - a[0] > .5 and b[1] > .8: kind[s] = 0
        elif n > 20: print('  left out', name, n, a.round(2), b.round(2), P[s].min(0).round(1), P[s].max(0).round(1))
    # expression
    P = P + M['AU_04_BrowLowerer'] * brow + M['AU_07_LidTightener'] * squint + (M['AK_09_EyeBlinkLeft'] + M['AK_10_EyeBlinkRight']) * lid
    e = P[kind == 1]; left = e[:, 0] > 0; el = e[left]; eye = np.array([el[:, 0].mean(), (el[:, 1].min() + el[:, 1].max()) / 2, el[:, 2].max() - 1.74])
    turn = np.array([-1, 1, -1]) * SCALE / 100; at = np.array([0, EYE_Y, EYE_Z]) - np.array([0, eye[1], eye[2]]) * turn
    P = P * turn + at; M = {k: v * turn for k, v in M.items()}; E = [-abs(eye[0]) * SCALE / 100, EYE_Y, EYE_Z]
    keep = (kind[t] >= 0).all(1) & (P[t][:, :, 1].max(1) > 1.462); t = t[keep]
    # weights: neck from the old head, face from the avatar's own expressions
    from scipy.spatial import cKDTree
    dist, near = cKDTree(oP).query(P, k=6); w = 1 / (dist + .002); w /= w.sum(1, keepdims=True); body = (neckW[near] * w[..., None]).sum(1); body[kind > 0] = 0
    def turnfit(delta, pivot, ang):
        r = P - pivot; c, s = np.cos(ang), np.sin(ang); rot = np.stack([0 * r[:, 0], r[:, 1] * (c - 1) - r[:, 2] * s, r[:, 1] * s + r[:, 2] * (c - 1)], 1); return np.clip((delta * rot).sum(1) / np.maximum((rot ** 2).sum(1), 1e-9), 0, 1.4)
    jaw = turnfit(M['AK_25_JawOpen'], np.array([0, EYE_Y - .024, EYE_Z + .068]), -.17); jaw[kind == 1] = 0
    blink = M['AK_09_EyeBlinkLeft'] + M['AK_10_EyeBlinkRight']; blink = blink * (blink[:, 1:2] < 0); lids = turnfit(blink, np.array([0, EYE_Y, EYE_Z]), -.62); lids[(kind != 0)] = 0
    br = M['AU_04_BrowLowerer'][:, 1]; brows = np.clip(br / br.min(), 0, 1); brows[kind != 0] = 0; brows = brows * (1 - np.clip(lids, 0, 1)); mj, ml = jaw.max(), lids.max()
    if jaw[kind == 2].size: jaw[kind == 2] = np.maximum(jaw[kind == 2], .55 * (np.ptp(P[kind == 2][:, 1]) > 0) * (P[kind == 2][:, 1] < EYE_Y - .060))
    jaw = np.clip(jaw, 0, 1); lids = np.clip(lids / ml, 0, 1); f = np.maximum(1, jaw + lids + brows); jaw /= f; lids /= f; brows /= f; body *= (1 - jaw - lids - brows)[:, None]
    W5 = np.c_[body, jaw, lids, brows]
    # map
    nu, nv = np.interp(U[:, 0], UX, UY), np.interp(U[:, 1], VX, VY)
    for c, src, box in ((1, EYE, BOX_EYE), (2, MOUTH, BOX_MOUTH)): s = kind == c; nu[s], nv[s] = into(U[s, 0], U[s, 1], src, box)
    use = np.unique(t); re = np.full(len(P), -1); re[use] = np.arange(len(use)); t = re[t]; P, nu, nv, W5, kind = P[use], nu[use], nv[use], W5[use], kind[use]
    # pictures
    im = np.asarray(Image.open(glob.glob(D + f'head/{name}__*head*color*')[0]).convert('RGB')).astype('f4'); 
    a = picture(im); a = 255 * np.clip(a / 255, 0, 1) ** (lift[0] if lift else 1); g = a @ [.3, .59, .11]; a = (g[..., None] + (a - g[..., None]) * sat) * light
    S = TILE; eb = slice(int(S * (1 - BOX_EYE[3])), S), slice(0, int(S * BOX_EYE[2])); a[eb] = a[eb] * [.92, .88, .85]
    yy, xx = np.mgrid[:S, :S]; rad = np.hypot(xx - (59.3), yy - (887 + 67.5)); lum = a @ [.3, .59, .11]; ring = np.clip((17.2 - rad) / 1.5, 0, 1) * np.clip((rad - 5) / 1.5, 0, 1) * np.clip((150 - lum) / 40, 0, 1); a = a + ring[..., None] * (np.array(IRIS[EYES[q]]) * (lum[..., None] / 116) - a)
    if 13 <= q <= 15: # no earrings
        g2 = np.arange(S) / S; X, Y = np.meshgrid(np.abs(g2 - .5), g2); zone = (X > .28) & (X < .42) & (Y > .50) & (Y < .68); red = (a[..., 0] - a[..., 1]) / (a[..., 0] + 1); bad = gaussian_filter((zone & (red > .52)).astype('f4'), 3); bad = np.clip(bad * 4, 0, 1)[..., None]; a = a * (1 - bad) + np.median(a[zone & (red < .45) & (lum > 90)], 0) * bad
    r, c = q // SIDE, q % SIDE; sheet[r * S:(r + 1) * S, c * S:(c + 1) * S] = np.clip(a, 0, 255)
    nm = picture(np.asarray(Image.open(D + f'norm/{name}.tga').convert('RGB')).astype('f4'))[..., :2]; nm = (nm[::2, ::2] + nm[1::2, ::2] + nm[::2, 1::2] + nm[1::2, 1::2]) / 4; nsheet[r * half:(r + 1) * half, c * half:(c + 1) * half] = np.clip(nm, 0, 255)
    nk = (kind == 0) & (P[:, 1] < 1.57) & (P[:, 1] > 1.50) & (P[:, 2] < 0); tone = np.median(a[np.clip(((1 - nv[nk]) * S).astype(int), 0, S - 1), np.clip((nu[nk] * S).astype(int), 0, S - 1)], 0)
    heads.append(dict(p=b64(np.round(P * 16000), '<i2'), u=b64(np.round(np.c_[nu, nv] * 65535), '<u2'), w=b64(np.round(W5 * 255), 'u1'), i=b64(t, '<u2'), e=[round(float(x), 4) for x in E], tone='#%02x%02x%02x' % tuple(int(x) for x in tone), h=hairs(q, a, P, kind, nu, nv, t, E, np.random.default_rng(q))))
    jobs.append(dict(p=P.round(5).ravel().tolist(), i=t.ravel().tolist(), kind=kind.tolist()))
    print(name, 'corners', len(P), 'triangles', len(t), 'jaw %.2f lids %.2f' % (mj, ml), 'eyes', E, heads[-1]['tone'])
json.dump(jobs, open(D + 'full.json', 'w')); subprocess.run(['node', HERE + '/lighter.mjs', D + 'full.json', D + 'lo.json'], check=True, env={**os.environ})
for h, l in zip(heads, json.load(open(D + 'lo.json'))): h['lo'] = dict(s=b64(l['s'], '<u2'), i=b64(l['i'], '<u2'))
json.dump(heads, open(D + 'heads.json', 'w'))
Image.fromarray(sheet).save(D + 'faces.webp', quality=73, method=4)
for i, n in enumerate(('facenx', 'faceny')): Image.fromarray(nsheet[..., i]).save(D + n + '.webp', quality=60, method=4)
print({f: os.path.getsize(D + f) >> 10 for f in ('heads.json', 'faces.webp', 'facenx.webp', 'faceny.webp')}, 'KB')
