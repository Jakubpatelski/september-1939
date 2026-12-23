# Poses and paints the hands the player sees, starting from the MakeHuman base mesh and its rig weights (CC0).
# Reads kit.js as JSON (kit.json), writes hands.json and hands.png. Usage: MH=<makehuman checkout> python3 hands.py <folder>
import sys, json, base64, numpy as np
from body import *
from scipy.ndimage import gaussian_filter as gf, distance_transform_edt
from scipy.spatial import cKDTree
from PIL import Image
O = sys.argv[1]; kit = json.load(open(O + '/kit.json')); S = .1035; rng = np.random.default_rng(3)
norm = lambda v: v / np.maximum(np.linalg.norm(v, axis=-1, keepdims=True), 1e-12)
sm = lambda a, b, x: (lambda t: t * t * (3 - 2 * t))(np.clip((x - a) / (b - a), 0, 1))
enc = lambda a, t: base64.b64encode(np.ascontiguousarray(a).astype(t).tobytes()).decode()
V0, vt, f, ft, g = load(); V = soldier(V0); gr = joint(V, f, g, 'ground')[1]
M = lambda P: ((P - [0, gr, 0]) * S + [0, .02, 0]) * [-1, 1, -1]
JO = lambda n: M(joint(V, f, g, n)[None])[0]
P0 = M(V); wr, el = JO('l-hand'), JO('l-elbow'); F = [[JO(f'l-finger-{k}-{i}') for i in range(1, 5)] for k in range(1, 6)]  # thumb first
W = json.load(open(D + 'rigs/default_weights.mhw'))['weights']
def weight(*names):
    w = np.zeros(len(V))
    for n in names:
        for i, x in W.get(n + '.L', []): w[int(i)] += x
    return w
FW = [[weight(f'finger{k}-{i}') for i in (1, 2, 3)] for k in range(1, 6)]; ANY = sum(sum(x) for x in FW)
fore = weight('lowerarm01', 'lowerarm02'); hand = ANY + weight('wrist', 'metacarpal1', 'metacarpal2', 'metacarpal3', 'metacarpal4')
body = np.array(g['body']); alongarm = (P0 - wr) @ norm(el - wr)
keep = [q for q in body if all((hand[v] + fore[v]) > .5 and alongarm[v] < .075 for v in f[q])]
print('quads', len(keep), 'joints wr', wr.round(3))

used = sorted({v for q in keep for v in f[q]}); at = {v: i for i, v in enumerate(used)}; Q = [[at[v] for v in f[q]] for q in keep]; QT = [ft[q] for q in keep]
Q = [q if len(q) == 4 else q + q[-1:] for q in Q]; QT = [q if len(q) == 4 else q + q[-1:] for q in QT]
Q = np.array(Q); QT = np.array(QT)
X0 = P0[used]; WT = [[w[used] for w in x] for x in FW]; HD, FO = hand[used], fore[used]

# ---- poses: how far each joint is bent, in degrees
R = lambda ax, a: (lambda K: np.eye(3) + np.sin(a) * K + (1 - np.cos(a)) * K @ K)(np.array([[0, -ax[2], ax[1]], [ax[2], 0, -ax[0]], [-ax[1], ax[0], 0]]))
hd = norm(F[2][0] - wr); side = norm(F[1][0] - F[4][0]); pal = norm(np.cross(hd, side)); 
if pal @ (F[2][3] - F[2][0] - hd * ((F[2][3] - F[2][0]) @ hd)) < 0: pal = -pal  # relaxed fingers bend towards the palm
print('palm at rest', pal.round(2), 'towards thumb', side.round(2))
def pose(bend, spread, thumb):
    A = X0.copy(); base = np.clip(1 - sum(sum(x) for x in WT), 0, 1)[:, None] * X0; out = base
    for k in range(5):
        c, d, e, tip = F[k]; dirs = norm(tip - c); ax = norm(np.cross(dirs, pal)) if k else norm(np.cross(norm(F[0][2] - F[0][1]), norm(pal * .35 - side * .94)))
        T = np.eye(4); 
        for i, a in enumerate(bend[k]):
            p = F[k][i]; r = R(ax, np.radians(a))
            if i == 0: r = R(pal, np.radians(spread[k])) @ r
            if i == 0 and k == 0: r = R(hd, np.radians(thumb[0])) @ R(side, np.radians(thumb[1])) @ r
            m = np.eye(4); m[:3, :3] = r; m[:3, 3] = p - r @ p; T = T @ m; out = out + WT[k][i][:, None] * (X0 @ T[:3, :3].T + T[:3, 3])
    return out
POSES = dict(right=pose([(12, 22, 30), (38, 48, 22), (56, 74, 42), (60, 76, 44), (62, 74, 42)], [0, 4, 0, -2, -5], (18, 0)),
             left=pose([(0, 10, 12), (30, 52, 30), (34, 54, 32), (38, 54, 32), (44, 52, 30)], [0, 5, 1, -3, -8], (-6, 0)))

# ---- into the place of the light hand in the draped uniform
KJ = {k: np.array(v) for k, v in kit['J'].items()}; kf = np.array(kit['fing']); kp = np.array(kit['palm'])
frame = lambda d, p: np.stack([norm(d), norm(p - norm(d) * (p @ norm(d))), np.cross(norm(d), norm(p - norm(d) * (p @ norm(d))))], 1)
A = frame(kf[2] - KJ['wr'], kp) @ frame(F[2][0] - wr, pal).T; Af = frame(KJ['el'] - KJ['wr'], kp) @ frame(el - wr, pal).T
def place(P): w = sm(-.012, .03, (X0 - wr) @ norm(el - wr))[:, None]; return ((P - wr) @ A.T) * (1 - w) + ((P - wr) @ Af.T) * w + KJ['wr']
out = {}; ids = np.unique(QT); wrist = vt[:, 1] > .5; w0 = vt[ids[wrist[ids]]].min(0); lo, hi = vt[ids[~wrist[ids]]].min(0), vt[ids[~wrist[ids]]].max(0)
NU = np.where(wrist[:, None], (vt - w0) * 1.2 + [lo[0] + .01, lo[1] + .13], vt); NU = (NU - lo) / (hi - lo).max() * .97 + .015  # the piece of forearm fills the empty corner
NX, NQ, NT = X0, Q, QT
pairs, inv = np.unique(np.stack([NQ.ravel(), NT.ravel()], 1), axis=0, return_inverse=True); inv = inv.reshape(-1, 4)
tris = np.concatenate([inv[:, [0, 1, 2]], inv[:, [0, 2, 3]]]); tris = tris[(tris[:, 0] != tris[:, 1]) & (tris[:, 1] != tris[:, 2]) & (tris[:, 0] != tris[:, 2])]; tri3 = lambda: np.concatenate([NQ[:, [0, 1, 2]], NQ[:, [0, 2, 3]]])
def normals(P): t = tri3(); n = np.zeros_like(P); fn = np.cross(P[t[:, 1]] - P[t[:, 0]], P[t[:, 2]] - P[t[:, 0]]); [np.add.at(n, t[:, k], fn) for k in range(3)]; return norm(n)
nrest = normals(NX); outward = np.sign((nrest * (NX - NX.mean(0))).sum()); print('winding', outward)
for name, P in POSES.items():
    X = place(P); n = normals(X) * outward
    q = X[pairs[:, 0]]; out[name] = dict(p=enc(np.round(q * 16000), '<i2'), n=enc(np.round(n[pairs[:, 0]] * 127), 'i1')); print(name, len(q), len(tris), q.min(0).round(3), q.max(0).round(3))
out['u'] = enc(np.round(NU[pairs[:, 1]] * 65535), '<u2'); out['i'] = enc(tris if outward > 0 else tris[:, [0, 2, 1]], '<u2'); json.dump(out, open(O + '/hands.json', 'w')); print('KB', len(json.dumps(out)) >> 10)

# ---- paint: every dot of the picture knows where on the resting hand it lies
N = 1024; pos = np.zeros((N, N, 3)); nor = np.zeros((N, N, 3)); hit = np.zeros((N, N), bool); PU = NU[pairs[:, 1]] * N; PX, PN = NX[pairs[:, 0]], nrest[pairs[:, 0]] * outward
for t in tris:
    a, b, c = PU[t]; x0, y0 = np.floor(np.minimum(np.minimum(a, b), c)).astype(int) - 1; x1, y1 = np.ceil(np.maximum(np.maximum(a, b), c)).astype(int) + 1; x0, y0 = max(x0, 0), max(y0, 0); x1, y1 = min(x1, N - 1), min(y1, N - 1)
    gx, gy = np.meshgrid(np.arange(x0, x1 + 1) + .5, np.arange(y0, y1 + 1) + .5); d = (b[0] - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (b[1] - a[1])
    if abs(d) < 1e-9: continue
    v = ((gx - a[0]) * (c[1] - a[1]) - (c[0] - a[0]) * (gy - a[1])) / d; w = ((b[0] - a[0]) * (gy - a[1]) - (gx - a[0]) * (b[1] - a[1])) / d; ok = (v > -.03) & (w > -.03) & (v + w < 1.03); yy, xx = np.nonzero(ok); B = np.stack([1 - v - w, v, w], -1)[ok]
    pos[yy + y0, xx + x0] = B @ PX[t]; nor[yy + y0, xx + x0] = B @ PN[t]; hit[yy + y0, xx + x0] = True
print('covered', hit.mean().round(2)); near = distance_transform_edt(~hit, return_distances=False, return_indices=True); pos, nor = pos[near[0], near[1]], norm(nor[near[0], near[1]])

noise = lambda r, seed: (lambda a: a / a.std())(gf(np.random.default_rng(seed).standard_normal((N, N)), r, mode='wrap'))
big, mid, fine, dots = noise(40, 1), noise(9, 2), noise(1.6, 3), noise(.8, 4); back = sm(-.25, .45, -(nor @ pal))
mix = lambda c, d, k: c * (1 - k[..., None]) + np.array(d) * k[..., None]
C = mix(np.ones((N, N, 3)) * [.77, .615, .515], [.70, .545, .44], back)  # paler palm, tanned back
C *= (1 + .035 * big + .03 * mid)[..., None]; C = mix(C, [.70, .47, .39], np.clip(.08 + .10 * mid, 0, .3))
line = lambda d, w: np.exp(-(d / w) ** 2)
red, crease, nail, rim, edge, moon = (np.zeros((N, N)) for _ in range(6)); own = np.full((N, N), 9.); part = np.zeros((N, N), int)
for k in range(5):  # which finger a dot belongs to
    for i in range(3): a, b = F[k][i], F[k][i + 1]; h = np.clip(((pos - a) @ (b - a)) / ((b - a) @ (b - a)), 0 if i or not k else -.5, 1.2); d = np.linalg.norm(pos - a - h[..., None] * (b - a), axis=-1); part = np.where(d < own, k, part); own = np.minimum(own, d)
for k in range(5):
    m = part == k; tip = F[k][3]; r = .0085 if k else .0105; r *= .86 if k == 4 else 1
    top = norm(np.cross(np.cross(norm(tip - F[k][2]), -pal), norm(tip - F[k][2]))) if k else None
    dist = norm(tip - F[k][2])
    if k == 0: top = norm(-pal * .25 + side * .97); top = norm(top - dist * (top @ dist))
    across = np.cross(dist, top); up = nor @ top
    for i in range(3):
        u = norm(F[k][i + 1] - F[k][i]); 
        if i: u = norm(u + norm(F[k][i] - F[k][i - 1]))
        q = pos - F[k][i]; t = q @ u + .0010 * mid + .0004 * noise(5, 20 + k); x = q @ np.cross(u, top); bk = sm(.05, .5, nor @ top) * m; pm = sm(.0, .45, -(nor @ top)) * m
        near_ = line(t, .008 if i else .012); red += near_ * bk * (.9 if i else .7)
        if i:
            for off, g_ in ((-.0046, .4), (-.0028, .7), (-.0011, 1), (.0007, .9), (.0025, .65), (.0044, .35)): crease += line(t - off - .10 * abs(x) * np.sign(off), .00038) * bk * g_ * np.clip(.75 + .35 * noise(7, 40 + k), .2, 1.2)
        for off, g_ in ((-.0009, .9), (.0012, .7)) if i else ((.012, .8),): crease += line(t - off, .0006) * pm * g_ * (.55 if i else .3)
    # nail, in the finger's own directions
    q = pos - tip; al = q @ dist; ac = q @ across; e = (np.abs((al - (-.0052 if k else -.0062)) / (r * .80)) ** 2.8 + np.abs(ac / (r * .72)) ** 2.8) ** (1 / 2.8)
    on = m & (up > .25); nail += on * sm(1.03, .95, e); rim += on * line(e - 1.05, .05); edge += on * line((al - (-.0052 if k else -.0062)) / (r * .80) - .86, .10) * sm(1.05, .95, e); moon += on * sm(.55, .35, np.hypot((al + (.0052 if k else .0062) + r * .80) / r, ac / r * .9))
tend = sum(line(np.linalg.norm(np.cross(pos - F[k][0], norm(wr + side * (.004 * (2.5 - k)) - F[k][0])), axis=-1), .0050) * sm(.0, .02, (F[k][0] - pos) @ hd) for k in range(1, 5)) * back
C = mix(C, [.78, .40, .33], np.clip(red * .28, 0, .35)); C *= (1 + .05 * tend)[..., None]
vein = np.clip(1 - np.abs(noise(16, 7)) * 6, 0, 1) * back * sm(.02, .035, own); C = mix(C, [.52, .50, .47], gf(vein, 2) * .22)
C *= (1 + .028 * fine + .022 * dots)[..., None]; C *= (1 - .36 * np.clip(crease, 0, 1))[..., None]
C = mix(C, [.76, .59, .51], np.clip(nail, 0, 1) * .8); C = mix(C, [.88, .74, .67], np.clip(moon * nail, 0, 1) * .5); C = mix(C, [.80, .72, .60], np.clip(edge * nail, 0, 1) * .7); C *= (1 - .28 * np.clip(rim * (1 - .8 * nail), 0, 1))[..., None]
dirt = np.clip(crease * .22 + rim * .25 + sm(.3, 1.6, mid * .6 + big * .7 + fine * .25) * .22, 0, .75) * (1 - .6 * nail); C *= 1 - dirt[..., None] * (1 - np.array([.50, .41, .33]))
im = Image.fromarray((np.clip(C, 0, 1) * 255).astype('u1')); im.save(O + '/hands.png'); im.save(O + '/hands.webp', quality=78, method=6); import os; print('picture KB', os.path.getsize(O + '/hands.webp') >> 10)
