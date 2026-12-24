# Works out how the hands hold each gun: bends the fingers until they lie on the gun without going into it.
# Needs numpy, scipy and libigl. Usage: python3 grips.py <hands.json> <guns.json> <out.json> [gun ...]
# guns.json: per gun p (corners), i (triangles), r.count, k (surface kind per corner), H (where the hands were, as 4x4 matrices in gun space).
import sys, json, base64, numpy as np, igl
from scipy.optimize import least_squares
from scipy.ndimage import map_coordinates
from scipy.spatial.transform import Rotation as Ro
norm = lambda v: v / np.linalg.norm(v, axis=-1, keepdims=True); dec = lambda s, t: np.frombuffer(base64.b64decode(s), t)
h = json.load(open(sys.argv[1])); kj = h['frame']; wr = np.array(kj['wr']); f = np.array(kj['fing'])
yb = -norm(f[2] - wr); zb = f[3] - f[1]; zb = norm(zb - yb * (zb @ yb)); xb = np.cross(yb, zb); B = np.stack([xb, yb, zb], 1)  # the hand bone's own directions, as in soldier.js
P = (dec(h['p'], '<i2').reshape(-1, 3) / 16000 - wr) @ B; N = norm(dec(h['n'], 'i1').reshape(-1, 3) / 127.) @ B; J = dec(h['j'], 'u1').reshape(-1, 4); W = dec(h['w'], 'u1').reshape(-1, 4) / 255.
s = dec(h['near']['s'], '<u2'); P, N, J, W = P[s], N[s], J[s], W[s]; WM = np.zeros((len(P), 12)); [np.add.at(WM, (np.arange(len(P)), J[:, c]), W[:, c]) for c in range(4)]
JT = (np.array(h['joints']) - wr) @ B; AX = np.array(h['axes']) @ B; PAL = np.array(h['palm']) @ B; keep = WM[:, 0] < .3; P, N, WM = P[keep], N[keep], WM[keep]
tip = [(WM[:, 3 + 2 * k] > .9) for k in range(5)]; fingers = [(WM[:, 2 + 2 * k] + WM[:, 3 + 2 * k] > .5) for k in range(1, 5)]; low = [(WM[:, 2 + 2 * k] > .6) for k in range(5)]
def posed(q):  # q: per finger a turn (3) of the knuckle and the bend of the middle joint, degrees, as if for a left hand
    V = P * WM[:, 1:2] + P * WM[:, 0:1]; n = N * (WM[:, 1:2] + WM[:, 0:1])
    for k in range(5):
        r = Ro.from_rotvec(np.radians(q[k, :3])).as_matrix(); m = r @ Ro.from_rotvec(np.radians(q[k, 3]) * AX[k]).as_matrix(); a, b = JT[k]; mid = r @ (b - a) + a
        V = V + WM[:, 2 + 2 * k, None] * ((P - a) @ r.T + a) + WM[:, 3 + 2 * k, None] * ((P - b) @ m.T + mid); n = n + WM[:, 2 + 2 * k, None] * (N @ r.T) + WM[:, 3 + 2 * k, None] * (N @ m.T)
    return V, n
def gunfield(g, c, half=.15, d=.003):
    I = np.array(g['i']).reshape(-1, 3)[:g['r']['count'] // 3]; V = np.array(g['p']).reshape(-1, 3); kind = np.array(g['k']); long = V[:, 2].min() < -.6
    if long: I = I[kind[I[:, 0]] != 4]  # the sling gives way
    n = int(2 * half / d) + 1; ax = [c[k] - half + d * np.arange(n) for k in range(3)]; Q = np.stack(np.meshgrid(*ax, indexing='ij'), -1).reshape(-1, 3)
    use = (np.abs(V[I].mean(1) - c) < half + .25).all(1)
    D = igl.signed_distance(Q, V, I.astype(np.int64), igl.SIGNED_DISTANCE_TYPE_FAST_WINDING_NUMBER)[0].reshape(n, n, n); return lambda X: map_coordinates(D, ((X - c + half) / d).T, order=1, mode='nearest')
SPREAD = PAL  # turning round the palm's direction spreads the fingers
def unpack(x): q = np.zeros((5, 4)); q[0] = x[6:10]; 
def build(x):
    q = np.zeros((5, 4)); q[0, :3] = x[6:9]; q[0, 3] = x[9]
    for k in range(1, 5): a, sp, b = x[10 + 3 * (k - 1):13 + 3 * (k - 1)]; q[k, :3] = (Ro.from_rotvec(np.radians(sp) * PAL) * Ro.from_rotvec(np.radians(a) * AX[k])).as_rotvec(degrees=True); q[k, 3] = b
    return q
def fit(gun, name, hand, opt):
    H = np.array(gun['H']['aimha' + hand]).reshape(4, 4).T.copy(); H = H.copy(); mir = np.array([-1, 1, 1]) if hand == 'R' else np.ones(3)
    R0, T0 = H[:3, :3], H[:3, 3] + np.array(opt.get('move', [0, 0, 0])); R0 = Ro.from_euler('xyz', opt.get('turn', [0, 0, 0]), degrees=True).as_matrix() @ R0; T0 = T0 + 0
    c = T0 + R0 @ (np.array([0, -.08, 0])); D = gunfield(gun, c); index = opt.get('index')  # where the trigger finger's tip goes, in gun space
    x0 = np.zeros(22); x0[10::3] = opt.get('bend', 0); x0[12::3] = opt.get('mid', 0)
    def world(x): V, n = posed(build(x)); R = R0 @ Ro.from_rotvec(np.radians(x[3:6])).as_matrix(); t = T0 + x[:3] / 1000; return (V * mir) @ R.T + t, (n * mir) @ R.T
    pp = lambda n0: (n0 @ PAL)  # palm side
    palmpts = (WM[:, 1] > .7) & (pp(N) > .6) & (P[:, 1] < -.03)
    def res(x):
        X, _ = world(x); _, nl = posed(build(x)); d = D(X); pen = np.maximum(0, .0004 - d) * 1000; out = [pen * 1.2]
        for k in range(5):
            free = index is not None and k == 1
            for part in (tip[k], low[k]):
                e = np.sort(d[part])[:6].mean() * 1000 if part.any() else 0
                if not free: out.append([np.clip(e, 0, 25) * (.9 if part is tip[k] else .35) * (opt.get('thumb', 1) if k == 0 else 1)])
            if free: far = X[tip[k]][np.argsort(P[tip[k]][:, 1])[:8]].mean(0); out.append((far - np.array(index)) * 1000 * .8)
        out.append([np.clip(np.sort(d[palmpts])[:12].mean() * 1000, 0, 25) * opt.get('palm', .8)])
        if 'over' in opt: out.append([max(0, X[tip[0]][:, 0].mean() * 1000 - opt['over']) * .5])  # the thumb comes round to the left side
        if 'under' in opt: out.append(np.maximum(0, X[:, 1] * 1000 - opt['under']) * .3)  # keep the sights clear
        t0 = X[tip[0]].mean(0); out.append([max(0, 12 - np.linalg.norm(X[z] - t0, axis=1).min() * 1000) * 1.5 for z in fingers])  # the thumb lies beside the fingers, not in them
        a, b, sp = x[10::3], x[12::3], x[11::3]; lead = slice(1, None) if index is not None else slice(None)
        out += [x[:3] * opt.get('stay', .18), x[3:6] * opt.get('stiff', .16), x[6:10] * .05, a * .02, sp * .16, b * .02, np.diff(a[lead]) * .06, np.diff(b[lead]) * .06, np.maximum(0, np.abs(x[6:9]) - 35) * .5]
        return np.concatenate([np.atleast_1d(np.asarray(o, float)).ravel() for o in out])
    lo = np.r_[[-45] * 3, [-40] * 3, [-60] * 3, -30, np.tile([-45, -9, -42], 4)]; hi = np.r_[[45] * 3, [40] * 3, [60] * 3, 60, np.tile([62, 9, 60], 4)]
    best = None; rng = np.random.default_rng(1); step = np.r_[[5] * 3, [5] * 3, [8] * 16]; sigma = np.r_[[7] * 3, [8] * 3, [22] * 3, 15, np.tile([14, 3, 14], 4)]
    for start in range(opt.get('tries', 1)):  # rough tries from different places, then the best one finely
        x = np.clip(x0 + (rng.normal(size=22) * sigma if start else 0), lo + .01, hi - .01); r = least_squares(res, x, bounds=(lo, hi), diff_step=2e-3, x_scale=step, max_nfev=14); best = r if best is None or r.cost < best.cost else best
    best = least_squares(res, best.x, bounds=(lo, hi), diff_step=1e-3, x_scale=step, max_nfev=opt.get('n', 35))
    x = best.x; X, _ = world(x); d = D(X); R = R0 @ Ro.from_rotvec(np.radians(x[3:6])).as_matrix(); X0_, _ = world(x0); print(f'{name:12s}{hand} cost {best.cost:7.1f} deepest {max(0, -d.min()) * 1000:4.1f} mm (before {max(0, -D(X0_).min()) * 1000:4.1f}), corners over 1 mm {(d < -.001).sum()}, moved {x[:3].round(0)} mm, turned {x[3:6].round(0)}, tips off', [round(float(np.sort(d[t])[:4].mean() * 1000), 1) for t in tip], flush=True)
    return dict(at=(T0 + x[:3] / 1000).round(4).tolist(), turn=Ro.from_matrix(R).as_quat().round(4).tolist(), q=build(x).round(1).tolist())
# Trigger: in front of its middle, from guard(b, z, y, len, h) in weapons.js. fist: the left hand holds a grip or a magazine. two: both hands on a pistol.
TR = lambda z, y, hh: [-.002, y - hh * .45, z - .014]
GUNS = dict(kar98k=TR(-.012, -.006, .032), wz29=TR(-.012, -.006, .032), mp38=TR(-.03, .026, .032), mors=TR(-.015, -.006, .03), mg34=TR(-.03, .044, .045), wz28=TR(-.038, .017, .034), p08=[-.002, -.002, -.065], vis35=TR(-.03, .012, .028))
if __name__ == '__main__':
    guns = json.load(open(sys.argv[2])); out = {}
    for name in sys.argv[4:] or GUNS:
        g = guns[name]; pistol = name in ('p08', 'vis35'); fist = name in ('mp38', 'mors')
        r = fit(g, name, 'R', dict(index=GUNS[name], bend=10, mid=5, tries=10, over=-12, stay=.30, palm=1.6, **(dict(under=40) if pistol else {})))
        if pistol:  # the left hand closes over the right one: that counts as part of the gun
            V, _ = posed(np.array(r['q'])); V = (V * [-1, 1, 1]) @ Ro.from_quat(r['turn']).as_matrix().T + r['at']; I = dec(h['near']['i'], '<u2').reshape(-1, 3); full = np.cumsum(keep) - 1; I = full[I[keep[I].all(1)]][:, [0, 2, 1]]
            n = len(g['p']) // 3; c = g['r']['count']; g = dict(g, p=g['p'] + V.ravel().tolist(), i=g['i'][:c] + (I + n).ravel().tolist(), k=g['k'] + [0] * len(V), r=dict(count=c + I.size))
        l = fit(g, name, 'L', dict(tries=8, stay=.05, stiff=.05, palm=1.2, move=[-.02, -.02, -.03], under=32) if pistol else dict(bend=15, mid=10, tries=6) if fist else dict(tries=4))
        out[name] = dict(R=r, L=l)
    json.dump(out, open(sys.argv[3], 'w'))
