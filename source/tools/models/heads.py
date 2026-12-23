# Shapes the heads and paints their skin, starting from the MakeHuman base mesh (CC0).
# Reads kit.js as JSON (kit.json), writes heads.json and faces.png. Usage: MH=<makehuman checkout> python3 heads.py <folder>
import sys, os, json, base64, numpy as np
from body import *
from scipy.interpolate import LinearNDInterpolator
from scipy.ndimage import gaussian_filter as gf
from scipy.spatial import cKDTree
from PIL import Image, ImageDraw
O = sys.argv[1]; kit = json.load(open(O + '/kit.json'))
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1)); norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-9)
V0, vt, f, ft, g = load(); S = .1035; base = soldier(V0); gr = joint(base, f, g, 'ground')[1]
def M(V): return ((V - [0, gr, 0]) * S + [0, .02, 0]) * [-1, 1, -1]
c2 = lambda n, w: [('cheek/%s-cheek-%s' % (s, n.replace('cheek-', '')), w) for s in 'lr']; e2 = lambda n, w: [('eyes/%s-eye-%s' % (s, n), w) for s in 'lr']; r2 = lambda n, w: [('ears/%s-ear-%s' % (s, n), w) for s in 'lr']
U = 'expression/units/caucasian/'
EXP = e2('height2-decr', .25) + [('mouth/mouth-angles-down', .25), (U + 'mouth-compression', .3), ('eyebrows/eyebrows-angle-down', .25), (U + 'eyebrows-left-down', .3), (U + 'eyebrows-right-down', .3)]
HARD = e2('height2-decr', .4) + [('mouth/mouth-angles-down', .35), (U + 'mouth-compression', .45), ('eyebrows/eyebrows-angle-down', .4), (U + 'eyebrows-left-down', .5), (U + 'eyebrows-right-down', .5)]
SOFT = [('mouth/mouth-angles-down', .2), ('eyebrows/eyebrows-angle-up', .15)]
OLD = lambda k: [('macrodetails/caucasian-male-young', -k), ('macrodetails/caucasian-male-old', k)]
FEM = lambda k: [('macrodetails/caucasian-male-young', -1), ('macrodetails/universal-male-young-maxmuscle-averageweight', -.25), ('macrodetails/caucasian-female-young', 1 - k), ('macrodetails/caucasian-female-old', k), ('macrodetails/universal-female-young-averagemuscle-averageweight', .8)]
VAR = [  # 0 to 5 soldiers, 6 old man, 7 and 8 women
    None, None, None,
    [('head/head-round', .5), ('nose/nose-point-up', .35), ('nose/nose-scale-horiz-incr', .4), ('chin/chin-height-decr', .4), ('head/head-fat-incr', .35), ('head/head-age-decr', .5), ('mouth/mouth-lowerlip-volume-incr', .3), *r2('wing-incr', .5), *EXP],
    [('head/head-triangular', .4), ('nose/nose-hump-incr', .6), ('nose/nose-scale-vert-incr', .45), ('nose/nose-point-down', .35), *c2('bones-incr', .7), *c2('volume-decr', .7), ('chin/chin-prominent-incr', .3), ('head/head-fat-decr', .6), *e2('scale-decr', .15), *HARD],
    [*OLD(.45), ('head/head-square', .35), ('nose/nose-volume-incr', .5), ('chin/chin-width-incr', .5), ('head/head-fat-incr', .25), *e2('bag-incr', .5), *EXP],
    [*OLD(.95), ('head/head-rectangular', .4), ('nose/nose-volume-incr', .4), ('nose/nose-scale-vert-incr', .3), *c2('volume-decr', .5), *e2('bag-incr', .7), *r2('scale-incr', .4), *SOFT],
    [*FEM(.55), ('head/head-round', .35), ('nose/nose-point-up', .2), *e2('bag-incr', .3), *SOFT],
    [*FEM(.0), ('head/head-oval', .4), ('nose/nose-scale-vert-decr', .2), ('eyebrows/eyebrows-trans-up', .2), *e2('scale-incr', .1), *SOFT]]
OLD0 = [('head/head-oval', .5), ('nose/nose-hump-incr', .35), ('nose/nose-scale-vert-incr', .3), ('chin/chin-width-incr', .3), *c2('cheek-bones-incr', .4), ('head/head-age-incr', .25), *EXP]
lift = lambda P: P + np.stack([0 * P[:, 0], 0 * P[:, 0], .018 * sm(1.49, 1.60, P[:, 1])], 1)
full = soldier(V0, OLD0); H0 = lift(M(full)); Fq = np.array([(q + q[:1])[:4] for q in f])[g['body']]
near = (abs(H0[:, 0]) < .11) & (H0[:, 1] > 1.475) & (H0[:, 1] < 1.752); hf = Fq[near[Fq].all(1)]
cen = H0[hf].mean(1); hf = hf[~((abs(cen[:, 0]) < .03) & (abs(cen[:, 1] - 1.585) < .05) & (cen[:, 2] > H0[near][:, 2].min() + .045) & (cen[:, 2] < -.03))]
T = np.concatenate([hf[:, [0, 1, 2]], hf[hf[:, 2] != hf[:, 3]][:, [0, 2, 3]]])
dec = lambda k, t: np.frombuffer(base64.b64decode(k), t); enc = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
K = kit['head0']; Q = dec(K['p'], '<i2').reshape(-1, 3) / 16000 - [0, 0, .028]; I = dec(K['i'], '<u2').reshape(-1, 3)
def closest(P, A, B, C):  # barycentric closest point, P (n,3), triangles (n,k,3)
    ab, ac, ap = B - A, C - A, P[:, None] - A; d1, d2, d00, d01, d11 = (ab * ap).sum(-1), (ac * ap).sum(-1), (ab * ab).sum(-1), (ab * ac).sum(-1), (ac * ac).sum(-1); den = np.maximum(d00 * d11 - d01 * d01, 1e-18)
    v = (d11 * d1 - d01 * d2) / den; w = (d00 * d2 - d01 * d1) / den; b = np.clip(np.stack([1 - v - w, v, w], -1), 0, None); b /= b.sum(-1, keepdims=True); return b, np.linalg.norm(b[..., :1] * A + b[..., 1:2] * B + b[..., 2:] * C - P[:, None], axis=-1)
ix = cKDTree(H0[T].mean(1)).query(Q, 24)[1]; bc, dd = closest(Q, H0[T[ix, 0]], H0[T[ix, 1]], H0[T[ix, 2]]); j = dd.argmin(1); r = np.arange(len(Q)); tri, bc = T[ix[r, j]], bc[r, j]
print('fit of the light head on the full one, mm: mean %.2f, worst %.2f' % (dd[r, j].mean() * 1000, dd[r, j].max() * 1000))
carry = lambda P: (P[tri] * bc[:, :, None]).sum(1)
key = {}; same = np.array([key.setdefault(tuple(np.round(q * 16000).astype(int)), i) for i, q in enumerate(Q)])  # both sides of the seam share their normal
def normals(P): n = np.zeros_like(P); fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); [np.add.at(n, same[I[:, k]], fn) for k in range(3)]; return norm(n[same])
def eye(V, P): e = M(joint(V, f, g, 'l-eye')[None])[0]; return e + [0, 0, .018] + np.zeros(3)
E0 = eye(full, H0); print('eye', E0, kit['eye']); out = {'heads': {}, 'eyes': [None] * len(VAR)}
for i, v in enumerate(VAR):
    if v is None:
        nm = dict(enumerate(['', '', '']));  k = kit['head%d' % i]; out['heads'][i] = dict(p=k['p'], n=k['n']); q = dec(k['p'], '<i2').reshape(-1, 3) / 16000; W0 = [OLD0][0]; out['eyes'][i] = None; continue
    V = soldier(V0, v); P = M(V); sh = P[near & (H0[:, 1] < 1.51)].mean(0) - (H0[near & (H0[:, 1] < 1.51)] - [0, 0, .001]).mean(0); P = P - sh; P = lift(P)
    k = sm(1.485, 1.545, H0[:, 1])[:, None]; P = H0 * (1 - k) + P * k; q = carry(P); n = normals(q); out['heads'][i] = dict(p=enc(np.round((q + [0, 0, .028]) * 16000), '<i2'), n=enc(np.round(n * 127), 'i1')); e = eye(V, P) - sh + [0, 0, .028]; out['eyes'][i] = e.round(4).tolist(); print(i, 'eye', e.round(4), 'top', q[:, 1].max().round(3), 'chin front', q[:, 2].min().round(3))
for i in range(3): out['eyes'][i] = kit['eye'][0]
# light version: which corners of the full head it keeps
L = kit['head0_lo']; lp = dec(L['p'], '<i2').reshape(-1, 3); lu = dec(L['u'], '<u2').reshape(-1, 2); hp = dec(K['p'], '<i2').reshape(-1, 3); hu = dec(K['u'], '<u2').reshape(-1, 2)
D = cKDTree(np.c_[hp, hu / 200.]).query(np.c_[lp, lu / 200.]); print('light head is a subset, worst', D[0].max()); out['lo'] = dict(s=enc(D[1], '<u2'), i=L['i'])
json.dump(out, open(O + '/heads.json', 'w'))

# ---- skin, painted in the shared map: x = angle round the head, y = height
H = W = 768; u = (np.arange(W) + .5) / W * 2 - 1; yaw = np.sign(u) * np.abs(u) ** (1 / .72) * np.pi; yy = 1.47 + (1 - (np.arange(H) + .5) / H) * .29; A, Y = np.meshgrid(yaw, yy)
nb = np.zeros((len(V0), len(V0)), bool) if 0 else None
ed = np.unique(np.sort(np.concatenate([hf[:, [0, 1]], hf[:, [1, 2]], hf[:, [2, 3]], hf[:, [3, 0]]]), 1), axis=0); ed = ed[ed[:, 0] != ed[:, 1]]
def spread(m, n):
    for _ in range(n):
        a = np.zeros_like(m); c = np.zeros(len(m)); np.add.at(a, ed[:, 0], m[ed[:, 1]]); np.add.at(a, ed[:, 1], m[ed[:, 0]]); np.add.at(c, ed[:, 0], 1); np.add.at(c, ed[:, 1], 1); m = np.where((c > 0).reshape(-1, *[1] * (m.ndim - 1)), (m + a) / (1 + c).reshape(-1, *[1] * (m.ndim - 1)), m)
    return m
vn = np.zeros_like(H0); fn = np.cross(H0[hf[:, 1]] - H0[hf[:, 0]], H0[hf[:, 2]] - H0[hf[:, 0]]); [np.add.at(vn, hf[:, k], fn) for k in range(4)]; vn = norm(vn)
cav = lambda n: ((spread(H0, n) - H0) * vn).sum(1)
used = np.zeros(len(V0), bool); used[np.unique(hf)] = 1; ang = np.arctan2(H0[:, 0], -(H0[:, 2] + .035)); out_ = np.stack([np.sin(ang), 0 * ang, -np.cos(ang)], 1); sel = used & ((vn * out_).sum(1) > -.15)
D2 = LinearNDInterpolator(np.stack([ang[sel] * .1, H0[sel, 1]], 1), np.stack([H0[sel, 0], H0[sel, 2], cav(2)[sel], cav(8)[sel], cav(30)[sel], vn[sel, 1]], 1), fill_value=0)(A * .1, Y); X, Z, c1, c3, c9, ny = [gf(D2[:, :, i], s) for i, s in enumerate((3, 3, 2, 3, 5, 4))]
def mask(n): V = np.zeros_like(V0); target(V, n); m = np.linalg.norm(V, axis=1); return gf(np.nan_to_num(LinearNDInterpolator(np.stack([ang[sel] * .1, H0[sel, 1]], 1), (m / m.max())[sel], fill_value=0)(A * .1, Y)), 2)
# rim of the eye opening
cnt = {}; [cnt.__setitem__(k, cnt.get(k, 0) + 1) for q in hf for a, b in zip(q, np.roll(q, -1)) if a != b for k in [(min(a, b), max(a, b))]]; rim = [e for e, n in cnt.items() if n == 1 and all(abs(abs(H0[i, 0]) - .030) < .022 and abs(H0[i, 1] - 1.6625) < .018 for i in e)]; print('eye rim edges', len(rim))
# the rim runs back into the socket: the lid's edge is the frontmost ring around it
ey = E0[1]; ex = abs(E0[0])
rng = np.random.default_rng(5); N = lambda s, sx=None: (lambda n: n / n.std())(gf(rng.normal(size=(H, W)), (s, sx or s), mode=('reflect', 'wrap')))
px = lambda x, y, z=None: None
aX = np.abs(X); fr = np.abs(A) < 1.75; G = lambda x, y0, sx, sy: np.exp(-((aX - x) / sx) ** 2 - ((Y - y0) / sy) ** 2) * fr
lipU, lipL = mask('mouth/mouth-upperlip-volume-incr'), mask('mouth/mouth-lowerlip-volume-incr'); nose = mask('nose/nose-volume-incr'); bag = mask('eyes/l-eye-bag-incr') + mask('eyes/r-eye-bag-incr'); ear = mask('ears/l-ear-scale-incr') + mask('ears/r-ear-scale-incr')
row = X[:, :]; 
def at(x, y):  # map place of a point on the front of the face
    r = int(np.clip((1 - (y - 1.47) / .29) * H, 0, H - 1)); s = X[r]; m = np.abs(yaw) < 1.6; i = np.where(m)[0]; return float(np.interp(x, s[i], i)), r + .5
def strokes(items, k=3):  # hairs: (list of (x0,y0,x1,y1,width,value)) in pixels -> coverage
    im = Image.new('L', (W * k, H * k), 0); d = ImageDraw.Draw(im)
    for x0, y0, x1, y1, w, v in items: d.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=int(v * 255), width=max(1, int(round(w * k))))
    return np.asarray(im.resize((W, H), Image.LANCZOS)) / 255.
def hairs(m, n, ln, wd, dirf, vr=.35, seed=1):  # scatter hairs where m is high
    r = np.random.default_rng(seed); ys, xs = r.integers(0, H, n * 3), r.integers(0, W, n * 3); keep = r.random(n * 3) < m[ys, xs]; ys, xs = ys[keep][:n], xs[keep][:n]; it = []
    for x, y in zip(xs, ys): a = dirf(x, y) + r.normal(0, .22); l = ln * r.uniform(.6, 1.3); it.append((x, y, x + np.sin(a) * l, y + np.cos(a) * l, wd, r.uniform(1 - vr, 1)))
    return strokes(it)
def face(base, stub, hairc, age, tan, fem=False, mous=0, dirt=0, brow=1., greyT=0, seed=0):
    global rng; rng = np.random.default_rng(20 + seed); col = np.ones((H, W, 3)) * np.array(base)
    def mix(c, k): nonlocal col; k = np.clip(k * np.ones((H, W)), 0, 1)[:, :, None]; col = col * (1 - k) + np.array(c) * k
    def mul(c, k): nonlocal col; k = np.clip(k * np.ones((H, W)), 0, 1)[:, :, None]; col = col * (1 - k + np.array(c) * k)
    col *= 1 + (np.stack([N(34), N(30), N(30)], -1) * [.006, .009, .011]) + (.012 * N(9))[:, :, None]
    # blood under the skin: nose, cheeks, ears, chin; yellower forehead
    mul([1.0, .82, .78], .55 * G(.045, ey - .036, .022, .020) + .7 * nose * (Y < ey - .025) + .45 * G(0, ey - .105, .018, .012) + .6 * np.clip(ear, 0, 1)); mul([1.0, .98, .90], .6 * sm(ey + .025, ey + .05, Y) * fr)
    mul([.90, .80, .80], tan)
    # shade held by the form itself
    calm = 1 - .85 * np.exp(-((aX - .024) / .026) ** 4 - ((Y - ey + .008) / .026) ** 4) * fr; k3 = calm * np.clip(c3 / .0022, -1, 1.6); k9 = calm * np.clip(c9 / .008, -1, 1.5); k1 = np.clip(c1 / .0005, -1, 1.6)
    mul([.66, .52, .46], .30 * np.clip(k3, 0, 2) + .20 * np.clip(k9, 0, 2) + (.18 + .3 * age) * np.clip(k1, 0, 2)); col *= (1 + .05 * np.clip(-k3, 0, 1) + .04 * np.clip(-k9, 0, 1))[:, :, None]
    # eyes: thin bluish skin, bags, lashes
    mul([.80, .66, .66], .75 * np.exp(-((aX - ex) / .017) ** 2 - ((Y - ey + .002) / .0085) ** 2) * fr + (.35 + .4 * age) * G(ex - .002, ey - .0135, .014, .0045))
    for sg in (-1, 1):
        it = []; r = np.random.default_rng(7)
        for t in np.linspace(-1, 1, 46): # upper lashes along the lid, seen as a dark soft line
            x, y = at(sg * (ex + t * .0145), ey + .0046 * (1 - t * t) + .0006 * t); l = r.uniform(2.5, 4.5) * (1.5 if fem else 1); it.append((x, y, x + sg * (t * 2.6 + .8), y - l * .45, 1.3 if fem else 1., .8))
        for t in np.linspace(-1, 1, 30): x, y = at(sg * (ex + t * .0135), ey - .0050 * (1 - t * t)); it.append((x, y, x + sg * t * 1.5, y + 1.6, .8, .35))
        mix([.10, .065, .05], strokes(it) * (.95 if fem else .8))
    # creases
    if age > 0:
        for i, dy in enumerate((.034, .043, .052)): mul([.62, .48, .43], age * .55 * np.exp(-((Y - ey - dy - .002 * np.cos(aX * 90 + i)) / .0009) ** 2) * sm(.050, .025, aX) * fr * np.clip(.7 + .35 * N(3, 14), 0, 1.3))
        for i in range(4): mul([.62, .48, .43], age * .6 * np.exp(-((Y - ey - (i - 1.4) * (aX - .046) * .45 - .001) / .0008) ** 2) * sm(.047, .050, aX) * sm(.066, .056, aX) * fr)
        for x0 in (.0045,): mul([.62, .48, .43], age * .55 * np.exp(-((aX - x0 - .0008 * np.sin(Y * 700)) / .0009) ** 2) * sm(ey + .012, ey + .016, Y) * sm(ey + .032, ey + .024, Y) * fr)
        t = np.clip((ey - .038 - Y) / .040, 0, 1); mul([.60, .46, .42], age * .8 * np.exp(-((aX - (.0165 + .0145 * t ** .8)) / .0016) ** 2) * sm(0, .15, t) * sm(1, .75, t) * fr)
    # lips
    tp = np.clip(1 - (X / .0262) ** 2, 0, 1); my = 1.5905; top = my + (.0070 if not fem else .0082) * tp ** .75 * (1 - .22 * np.exp(-(X / .0045) ** 2)); bot = my - (.0082 if not fem else .0095) * tp ** .6
    lip = gf(sm(-.0012, .0016, top - Y) * sm(-.0012, .0020, Y - bot) * (tp > 0) * (np.abs(A) < 1), 1.3); mul([.86, .64, .62] if not fem else [.84, .56, .55], lip * .95 * (1 + .10 * N(5, .8))); mix([.16, .075, .06], .75 * np.exp(-((Y - my) / .0009) ** 2) * sm(.02, .25, tp) * (np.abs(A) < 1)); mul([.7, .56, .52], .55 * np.exp(-((Y - bot + .0035) / .0028) ** 2) * sm(.2, .8, tp) * (np.abs(A) < 1))
    # nostrils and the wing of the nose
    mix([.12, .05, .04], .85 * G(.0062, ey - .0465, .0032, .0016)); mul([.62, .45, .42], .6 * np.exp(-((aX - .0165) / .0016) ** 2 - ((Y - ey + .040) / .006) ** 2) * fr)
    # beard: single stubs over a bluish shade
    jaw = sm(ey - .040, ey - .066 - 0 * aX, Y + .012 * sm(.045, .07, aX)) * sm(1.522, 1.545, Y + .02 * sm(.03, .06, aX)) * sm(1.72, 1.45, np.abs(A)); must = np.exp(-((Y - ey + .0605) / .0065) ** 2) * sm(.033, .024, aX) * fr; side = sm(1.17, 1.30, np.abs(A) - .5 * np.clip(ey - Y, 0, .05)) * sm(1.52, 1.44, np.abs(A)) * sm(ey - .040, ey - .015, Y)
    br = np.clip(jaw * (1 - .45 * np.exp(-((aX - .036) / .014) ** 2) * sm(ey - .085, ey - .06, Y)) + must, 0, 1) * (1 - lip) * (1 - .8 * G(.012, ey - .092, .008, .005))
    if stub:
        mul([.78, .80, .82], stub * .62 * gf(br, 3)); mix(np.array(hairc) * .8 + .03, stub * .62 * hairs(br * .9, 15000, 2.6, .55, lambda x, y: 0, .6, seed + 3))
    if mous:
        mm = np.exp(-((Y - ey + .0600 + .0035 * (aX / .022) ** 2) / .0052) ** 2) * sm(.031, .025, aX) * sm(.0004, .002, aX) * fr * (1 - .6 * lip); mix(np.array(hairc) * .9, mous * .75 * gf(mm, 1.5)); mix(hairc, mous * hairs(np.clip(mm * 1.2, 0, 1), 1500, 9, .8, lambda x, y: np.sign(X[y, x]) * .75, .5, seed + 4)); mix(np.array(hairc) * 1.7, .5 * mous * hairs(np.clip(mm, 0, 1), 350, 8, .6, lambda x, y: np.sign(X[y, x]) * .8, .5, seed + 5))
    # brows, hair by hair
    t = (aX - .0095) / (.0465 if not fem else .044); by = ey + .0185 + (.0062 if not fem else .0085) * np.sin(np.clip(t, 0, 1) * np.pi * .72); bw = ((.0044 if not fem else .0027) * brow) * (1 - .62 * np.clip(t, 0, 1) ** 1.6); bm = np.exp(-np.abs((Y - by) / bw) ** 3) * sm(-.02, .10, t) * sm(1.02, .88, t) * fr
    mix(np.array(hairc) * 1.0, .62 * bm * brow); mix(np.array(hairc) * .7, 1. * hairs(np.clip(bm * 1.3, 0, 1), 2600 if not fem else 1800, 8.5, .75, lambda x, y: np.sign(X[y, x]) * (1.95 if aX[y, x] > .018 else 2.6), .4, seed + 6))
    # hair of the head: soft uneven edge, strands
    a = np.abs(A) + .05 * N(5) * .5; hl = np.clip(sm(1.50, 1.72, a) * sm(1.578, 1.612, Y + .012 * sm(1.9, 2.6, a)) * sm(-.1, .6, sm(1.50, 1.72, a) + 0) + sm(1.10, 1.26, a) * sm(ey - .004, ey + .016, Y) + sm(1.712, 1.728, Y + .0012 * N(4)) * (np.abs(A) < 1.9), 0, 1); hl = np.clip(hl + side * .95, 0, 1) * (1 - sm(1.42, 1.50, a) * sm(2.12, 2.02, a) * sm(ey + .032, ey + .020, Y))
    hc = np.array(hairc) * (1 - greyT) + np.array([.52, .50, .47]) * greyT; mix(hc * .62, .9 * gf(hl, 1.5)); fl = lambda x, y: np.sign(A[y, x]) * .5; mix(hc * 1.25, .75 * hairs(hl, 9000, 13, .8, fl, .6, seed + 8)); mix(hc * .45, .5 * hairs(hl, 5000, 12, .8, fl, .6, seed + 9)); mix(hc * .8, .55 * hairs(np.clip(gf(hl, 7) * 1.1 - .1, 0, 1) * (hl < .6), 2600, 8, .6, fl, .6, seed + 10))
    # dirt, sweat streaks, pores, freckles
    if dirt: d = np.clip(N(30) * .5 + N(9) * .3 + N(2.5) * .25 + .1, 0, 1.2); mul([.72, .63, .55], dirt * .36 * gf(d, 2) * (Y < 1.74)); mul([.55, .48, .42], dirt * .5 * sm(.030, .0, Y - 1.51)); mix([.10, .08, .065], dirt * .35 * np.clip(N(1.2) - 2.1, 0, 1))
    sp = np.clip(N(1.3) - 1.9, 0, 1); mul([.74, .56, .48], .45 * sp * (1 - hl)); col *= (1 + .030 * N(.7) + .022 * N(1.6))[:, :, None]
    return np.clip(col, 0, 1)
B = [.775, .615, .530]
tiles = [face([.725, .580, .500], .45, [.17, .115, .075], 0, .1, dirt=.55, seed=0), face([.690, .545, .465], .95, [.115, .080, .058], .45, .35, dirt=.9, seed=30),
         face([.710, .565, .490], .55, [.27, .215, .165], .95, .15, mous=1, dirt=.35, greyT=.35, seed=60), face([.750, .615, .545], 0, [.15, .095, .065], .10, 0, fem=True, brow=.75, seed=90)]
im = np.concatenate([np.concatenate(tiles[:2], 1), np.concatenate(tiles[2:], 1)]); im = im @ (np.eye(3) * .90 + .10 / 3); Image.fromarray((im * 255).astype(np.uint8)).save(O + '/faces.png'); print('painted', im.shape)
