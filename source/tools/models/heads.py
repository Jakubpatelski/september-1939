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
OLD0 = [('head/head-oval', .5), ('nose/nose-hump-incr', .35), ('nose/nose-scale-vert-incr', .3), ('chin/chin-width-incr', .3), *c2('cheek-bones-incr', .4), ('head/head-age-incr', .25), *EXP]
VAR = [  # 0 to 5 soldiers, 6 old man, 7 and 8 women
    OLD0,
    [('head/head-square', .45), ('nose/nose-volume-incr', .3), ('nose/nose-hump-incr', .3), ('chin/chin-width-incr', .55), ('chin/chin-prominent-incr', .2), *c2('cheek-bones-incr', .35), ('head/head-age-incr', .35), *HARD],
    [('head/head-oval', .6), ('nose/nose-scale-vert-incr', .35), ('nose/nose-point-up', .2), ('chin/chin-height-incr', .25), *c2('cheek-volume-decr', .35), ('head/head-fat-decr', .3), *EXP],
    [('head/head-round', .5), ('nose/nose-point-up', .35), ('nose/nose-scale-horiz-incr', .4), ('chin/chin-height-decr', .4), ('head/head-fat-incr', .35), ('head/head-age-decr', .5), ('mouth/mouth-lowerlip-volume-incr', .3), *r2('wing-incr', .5), *EXP],
    [('head/head-triangular', .4), ('nose/nose-hump-incr', .6), ('nose/nose-scale-vert-incr', .45), ('nose/nose-point-down', .35), *c2('bones-incr', .7), *c2('volume-decr', .7), ('chin/chin-prominent-incr', .3), ('head/head-fat-decr', .6), *e2('scale-decr', .15), *HARD],
    [*OLD(.45), ('head/head-square', .35), ('nose/nose-volume-incr', .5), ('chin/chin-width-incr', .5), ('head/head-fat-incr', .25), *e2('bag-incr', .5), *EXP],
    [*OLD(.95), ('head/head-rectangular', .4), ('nose/nose-volume-incr', .4), ('nose/nose-scale-vert-incr', .3), *c2('volume-decr', .5), *e2('bag-incr', .7), *r2('scale-incr', .4), *SOFT],
    [*FEM(.55), ('head/head-round', .35), ('nose/nose-point-up', .2), *e2('bag-incr', .3), *SOFT],
    [*FEM(.0), ('head/head-oval', .4), ('nose/nose-scale-vert-decr', .2), ('eyebrows/eyebrows-trans-up', .2), *e2('scale-incr', .1), *SOFT]]
lift = lambda P: P + np.stack([0 * P[:, 0], 0 * P[:, 0], .018 * sm(1.49, 1.60, P[:, 1])], 1)
full = soldier(V0, OLD0); H0 = lift(M(full)); Fq = np.array([(q + q[:1])[:4] for q in f])[g['body']]
near = (abs(H0[:, 0]) < .11) & (H0[:, 1] > 1.475) & (H0[:, 1] < 1.90); hf = Fq[near[Fq].all(1)]
cen = H0[hf].mean(1); hf = hf[~((abs(cen[:, 0]) < .03) & (abs(cen[:, 1] - 1.585) < .05) & (cen[:, 2] > H0[near][:, 2].min() + .045) & (cen[:, 2] < -.03))]
T = np.concatenate([hf[:, [0, 1, 2]], hf[hf[:, 2] != hf[:, 3]][:, [0, 2, 3]]])
dec = lambda k, t: np.frombuffer(base64.b64decode(k), t); enc = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
# Every head has the corners of the MakeHuman head. The shared map: u = angle round the head, v = height; corners at the back are doubled where the map ends.
low = lambda q: ((np.abs(H0[q][:, :, 0]).max(1) > .070) & (H0[q][:, :, 1].min(1) < 1.514)) | ((np.abs(H0[q][:, :, 0]).max(1) > .076) & (H0[q][:, :, 1].min(1) < 1.535)); hq = hf[~low(hf)]
yaw0 = np.arctan2(H0[:, 0], -(H0[:, 2] + .035)); uq = yaw0[hq]; wrap = (np.ptp(uq, axis=1) > np.pi) & (H0[hq][:, :, 2].mean(1) > -.035); uq = np.where(wrap[:, None] & (uq < 0), uq + 2 * np.pi, uq)
key = {}; corner = np.array([[key.setdefault((int(v), bool(u > np.pi - 1e-6 and yaw0[v] < 0)), len(key)) for v, u in zip(q, r)] for q, r in zip(hq, uq)]); src = np.array([k[0] for k in key]); over = np.array([k[1] for k in key])
I = np.concatenate([corner[:, [0, 1, 2]], corner[hq[:, 2] != hq[:, 3]][:, [0, 2, 3]]]); I = I[(I[:, 0] != I[:, 1]) & (I[:, 1] != I[:, 2]) & (I[:, 0] != I[:, 2])]
yw = yaw0[src] + 2 * np.pi * over; uu = np.sign(yw) * (np.abs(yw) / np.pi) ** .72 * .5 + .5; vv = (H0[src, 1] - 1.47) / .29
inmap = np.clip(uu, 0, 1); UVN = np.stack([inmap, np.clip(vv, 0, 1)], 1); print('corners', len(src), 'triangles', len(I), 'past the end of the map', (uu > 1).sum())
def normals(P): n = np.zeros((len(V0), 3)); t = src[I]; fn = np.cross(P[I[:, 1]] - P[I[:, 0]], P[I[:, 2]] - P[I[:, 0]]); [np.add.at(n, t[:, k], fn) for k in range(3)]; return norm(n[src])
wind = np.sign((normals(H0[src]) * (H0[src] - H0[src].mean(0))).sum()); I = I if wind > 0 else I[:, [0, 2, 1]]
def eye(P_, V): e = M(joint(V, f, g, 'l-eye')[None])[0]; return e
E0 = eye(None, full); print('eye', E0, kit['eyes'][0]); out = {'heads': {}, 'eyes': [None] * len(VAR)}
for i, v in enumerate(VAR):
    V = soldier(V0, v); P = M(V); neck = near & (H0[:, 1] < 1.51); sh = P[neck].mean(0) - (H0[neck] - [0, 0, .001]).mean(0) if i else 0 * E0; P = P - sh; P = lift(P) if i else H0
    k = sm(1.485, 1.545, H0[:, 1])[:, None]; P = H0 * (1 - k) + P * k; q = P[src]; e = eye(None, V) - sh; e = e + [0, 0, .018 * sm(1.49, 1.60, e[1])] + [0, 0, .028]
    out['heads'][i] = dict(p=enc(np.round((q + [0, 0, .028]) * 16000), '<i2')); out['eyes'][i] = e.round(4).tolist(); print(i, 'eye', e.round(4), 'top', q[:, 1].max().round(3), 'chin front', q[:, 2].min().round(3))
# which bone carries what: neck and chest as before, and on the face the jaw, the upper lids and the brows
R = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
def rig(*names):
    w = np.zeros(len(V0))
    for n in names:
        for m in (n, n + '.L', n + '.R'):
            for a_, x in R.get(m, []): w[int(a_)] += x
    return w[src]
K = {k: v for k, v in kit['head0'].items()}; Q = dec(K['p'], '<i2').reshape(-1, 3) / 16000 - [0, 0, .028]; near_ = cKDTree(Q).query(H0[src])[1]; kj, kw = dec(K['j'], 'u1').reshape(-1, 4), dec(K['w'], 'u1').reshape(-1, 4) / 255.
full_w = np.zeros((len(src), 24)); [np.add.at(full_w, (np.arange(len(src)), kj[near_][:, c]), kw[near_][:, c]) for c in range(4)]
jaw = rig('jaw', 'oris01', 'oris02', 'oris07'); lid = rig('orbicularis03'); brow = rig('oculi01') * .8; face_ = np.stack([jaw, lid, brow], 1); face_ /= np.maximum(1, face_.sum(1, keepdims=True)); JAW, LID, BROW = 18, 19, 20
moved = full_w[:, 4:5] * face_; full_w[:, 4] *= 1 - face_.sum(1); full_w[:, [JAW, LID, BROW]] = moved
top4 = np.argsort(-full_w, 1)[:, :4]; tw = np.take_along_axis(full_w, top4, 1); tw /= tw.sum(1, keepdims=True); wi = np.round(tw * 255).astype(int); wi[:, 0] += 255 - wi.sum(1); top4[wi == 0] = 4
out['heads'][0].update(u=enc(np.round(UVN * 65535), '<u2'), i=enc(I, '<u2'), j=enc(top4, 'u1'), w=enc(wi, 'u1'))
# dark inside of the mouth and the nose: corners that lie behind the skin seen from the front
HX = H0[src]; mouth = (np.abs(HX[:, 0]) < .027) & (np.abs(HX[:, 1] - 1.592) < .020) & (HX[:, 2] < -.04); front = np.array([HX[(np.abs(HX[:, 0] - p[0]) < .004) & (np.abs(HX[:, 1] - p[1]) < .004)][:, 2].min() if m else 0 for p, m in zip(HX, mouth)]); inside = mouth & (HX[:, 2] > front + .0075)
out['heads'][0]['dark'] = enc(np.where(inside)[0], '<u2'); print('inside the mouth', inside.sum())
# edge of the upper lids, inner corner of the eye last: the lashes grow there
edge = np.array([[-.0418, 1.6629, -.1283], [-.0381, 1.6640, -.1307], [-.0344, 1.6639, -.1316], [-.0305, 1.6641, -.1323], [-.0267, 1.6634, -.1319], [-.0230, 1.6628, -.1314]])
out['heads'][0]['lash'] = [[int(np.argmin(np.linalg.norm(H0[src] - p * [s_, 1, 1], axis=1) + (lid < .5))) for p in edge] for s_ in (1, -1)]; print('lashes', out['heads'][0]['lash'])
# light version: the corners of the full head that its few triangles use
if 'headLo' in kit:
    L = dec(kit['headLo']['s'], '<u2'); lu = dec(K['u'], '<u2').reshape(-1, 2)[L] / 65535.; lp = Q[L] if len(Q) > L.max() else None; DD = cKDTree(np.c_[H0[src], UVN * .02]).query(np.c_[lp, lu * .02]); print('light head, mm off', (np.percentile(DD[0], [50, 90, 100]) * 1000).round(1)); LI = dec(kit['headLo']['i'], '<u2').reshape(-1, 3); LI = LI[(DD[0][LI] < .004).all(1)]; out['lo'] = dict(s=enc(DD[1], '<u2'), i=enc(LI, '<u2'))
json.dump(out, open(O + '/heads.json', 'w'))

# ---- skin, painted in the shared map: x = angle round the head, y = height
H = W = 1024; q_ = H / 768; u = (np.arange(W) + .5) / W * 2 - 1; yaw = np.sign(u) * np.abs(u) ** (1 / .72) * np.pi; yy = 1.47 + (1 - (np.arange(H) + .5) / H) * .29; A, Y = np.meshgrid(yaw, yy)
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
rng = np.random.default_rng(5); N = lambda s, sx=None: (lambda n: n / n.std())(gf(rng.normal(size=(H, W)), (s * q_, (sx or s) * q_), mode=('reflect', 'wrap')))
px = lambda x, y, z=None: None
aX = np.abs(X); fr = np.abs(A) < 1.75; G = lambda x, y0, sx, sy: np.exp(-((aX - x) / sx) ** 2 - ((Y - y0) / sy) ** 2) * fr
lipU, lipL = mask('mouth/mouth-upperlip-volume-incr'), mask('mouth/mouth-lowerlip-volume-incr'); nose = mask('nose/nose-volume-incr'); bag = mask('eyes/l-eye-bag-incr') + mask('eyes/r-eye-bag-incr'); ear = mask('ears/l-ear-scale-incr') + mask('ears/r-ear-scale-incr')
row = X[:, :]; 
def at(x, y):  # map place of a point on the front of the face
    r = int(np.clip((1 - (y - 1.47) / .29) * H, 0, H - 1)); s = X[r]; m = np.abs(yaw) < 1.6; i = np.where(m)[0]; return float(np.interp(x, s[i], i)), r + .5
def strokes(items, k=3):  # hairs: (list of (x0,y0,x1,y1,width,value)) in pixels -> coverage
    im = Image.new('L', (W * k, H * k), 0); d = ImageDraw.Draw(im)
    for x0, y0, x1, y1, w, v in items: d.line([x0 * k, y0 * k, x1 * k, y1 * k], fill=int(v * 255), width=max(1, int(round(w * q_ * k))))
    return np.asarray(im.resize((W, H), Image.LANCZOS)) / 255.
def hairs(m, n, ln, wd, dirf, vr=.35, seed=1):  # scatter hairs where m is high
    ln = ln * q_; r = np.random.default_rng(seed); ys, xs = r.integers(0, H, n * 3), r.integers(0, W, n * 3); keep = r.random(n * 3) < m[ys, xs]; ys, xs = ys[keep][:n], xs[keep][:n]; it = []
    for x, y in zip(xs, ys): a = dirf(x, y) + r.normal(0, .22); l = ln * r.uniform(.6, 1.3); it.append((x, y, x + np.sin(a) * l, y + np.cos(a) * l, wd, r.uniform(1 - vr, 1)))
    return strokes(it)
def face(base, stub, hairc, age, tan, fem=False, mous=0, dirt=0, brow=1., greyT=0, seed=0):
    global rng; rng = np.random.default_rng(20 + seed); col = np.ones((H, W, 3)) * np.array(base)
    def mix(c, k): nonlocal col; k = np.clip(k * np.ones((H, W)), 0, 1)[:, :, None]; col = col * (1 - k) + np.array(c) * k
    def mul(c, k): nonlocal col; k = np.clip(k * np.ones((H, W)), 0, 1)[:, :, None]; col = col * (1 - k + np.array(c) * k)
    col *= 1 + (np.stack([N(34), N(30), N(30)], -1) * [.006, .009, .011]) + (.012 * N(9))[:, :, None]
    # blood in fine patches, paler where the bone is close, freckles
    red = np.clip(N(7) * .6 + N(3) * .5, -1.5, 2.2); mul([1.0, .90, .87], .28 * np.clip(red, 0, 2) * (1 - .5 * sm(ey + .02, ey + .05, Y))); mul([.93, .96, .97], .22 * np.clip(-red, 0, 2))
    # blood under the skin: nose, cheeks, ears, chin; yellower forehead
    mul([1.0, .82, .78], .55 * G(.045, ey - .036, .022, .020) + .7 * nose * (Y < ey - .025) + .45 * G(0, ey - .105, .018, .012) + .6 * np.clip(ear, 0, 1)); mul([1.0, .98, .90], .6 * sm(ey + .025, ey + .05, Y) * fr)
    mul([.90, .80, .80], tan)
    # shade held by the form itself
    calm = 1 - .85 * np.exp(-((aX - .024) / .026) ** 4 - ((Y - ey + .008) / .026) ** 4) * fr; k3 = calm * np.clip(c3 / .0022, -1, 1.6); k9 = calm * np.clip(c9 / .008, -1, 1.5); k1 = np.clip(c1 / .0005, -1, 1.6)
    face_part = sm(1.30, .95, np.abs(A)) * sm(1.545, 1.565, Y); quiet = 1 - .93 * face_part  # the finer shape shades itself on the face
    mul([.70, .56, .50], quiet * (.24 * gf(np.clip(k3, 0, 2), 4) + .16 * gf(np.clip(k9, 0, 2), 6)) + .10 * age * gf(np.clip(k1, 0, 2), 2)); col *= (1 + .03 * np.clip(-k3, 0, 1) + .04 * np.clip(-k9, 0, 1))[:, :, None]
    # eyes: thin bluish skin, bags, lashes
    mul([.80, .66, .66], .75 * np.exp(-((aX - ex) / .017) ** 2 - ((Y - ey + .002) / .0085) ** 2) * fr + (.22 + .30 * age) * G(ex - .003, ey - .0150, .013, .0060))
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
    sp = np.clip(N(1.1) - 2.2, 0, 1); mul([.72, .55, .46], .45 * sp * (1 - hl))
    pore = np.clip((lambda n: n / n.std())(N(.75) - .8 * N(1.7)) - .75, 0, 2.2); oily = np.clip(.35 + .9 * nose + .7 * G(.034, ey - .030, .020, .020) + .5 * G(0, ey - .100, .02, .014) + .35 * sm(ey + .02, ey + .04, Y), 0, 1.4) * fr; mul([.80, .69, .64], .34 * pore * oily * (1 - hl))
    col *= (1 + .020 * N(.6) + .018 * N(1.5))[:, :, None]
    return np.clip(col, 0, 1)
B = [.775, .615, .530]
tiles = [face([.725, .580, .500], .45, [.17, .115, .075], 0, .1, dirt=.55, seed=0), face([.690, .545, .465], .95, [.115, .080, .058], .45, .35, dirt=.9, seed=30),
         face([.710, .565, .490], .55, [.27, .215, .165], .95, .15, mous=1, dirt=.35, greyT=.35, seed=60), face([.750, .615, .545], 0, [.15, .095, .065], .10, 0, fem=True, brow=.75, seed=90)]
im = np.concatenate([np.concatenate(tiles[:2], 1), np.concatenate(tiles[2:], 1)]); im = im @ (np.eye(3) * .90 + .10 / 3); Image.fromarray((im * 255).astype(np.uint8)).save(O + '/faces.png'); print('painted', im.shape)
