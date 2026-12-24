"""Simulates smoke and fire in 3D and photographs them with light from the right, the left and above.
Usage: python3 simulate.py <kind> <outdir>   kinds: blast, dirt, fire, plume, puff0, puff1, puff2   (needs numpy, scipy, numba)
Writes <kind>.npy: frames x 170 x 170 x 5 = light from right, left, above, cover (alpha), heat. pack.py puts them on the sheets.
The plume is 192 x 384. fire and plume are steady, and pack.py closes them into a loop.
"""
import sys, numpy as np
from numba import njit, prange
from scipy import fft, ndimage

kind, out = sys.argv[1], sys.argv[2]
SIZE = 170
N = int(sys.argv[3]) if len(sys.argv) > 3 else 72 if kind == 'fire' else 128; H = N * 2 if kind == 'plume' else N; GRID = (N, H, N)  # a smaller grid gives a quick look
rs = np.random.default_rng({'blast': 11, 'dirt': 5, 'fire': 3, 'plume': 8, 'puff0': 21, 'puff1': 22, 'puff2': 23}[kind])

@njit(parallel=True, fastmath=True, cache=True)
def advect(f, u, v, w, dt, out):  # fields are [x, y up, z towards the viewer], in cells
    n, h = f.shape[0], f.shape[1]
    for i in prange(n):
        for j in range(h):
            for k in range(n):
                x = min(max(i - dt * u[i, j, k], 0.0), n - 1.001); y = min(max(j - dt * v[i, j, k], 0.0), h - 1.001); z = min(max(k - dt * w[i, j, k], 0.0), n - 1.001)
                a, b, c = int(x), int(y), int(z); p, q, r = x - a, y - b, z - c
                out[i, j, k] = (((f[a, b, c] * (1 - r) + f[a, b, c + 1] * r) * (1 - q) + (f[a, b + 1, c] * (1 - r) + f[a, b + 1, c + 1] * r) * q) * (1 - p)
                    + ((f[a + 1, b, c] * (1 - r) + f[a + 1, b, c + 1] * r) * (1 - q) + (f[a + 1, b + 1, c] * (1 - r) + f[a + 1, b + 1, c + 1] * r) * q) * p)
    return out

def carry(f, vel, dt, sharp=True):
    a = advect(f, *vel, dt, np.empty_like(f))
    if not sharp: return a
    b = advect(a, *vel, -dt, np.empty_like(f))  # there and back again shows the blur, half of which is taken off
    c = a + 0.5 * (f - b)
    return np.clip(c, ndimage.minimum_filter(a, 2), ndimage.maximum_filter(a, 2)).astype(np.float32)

kx = np.fft.fftfreq(N)[:, None, None].astype(np.float32); ky = np.fft.fftfreq(H)[None, :, None].astype(np.float32); kz = np.fft.rfftfreq(N)[None, None, :].astype(np.float32)
k2 = kx * kx + ky * ky + kz * kz; k2[0, 0, 0] = 1
def project(vel, swell=None):  # keeps the flow from piling up; swell = where the gas expands
    F = [fft.rfftn(c, workers=4) for c in vel]
    d = (kx * F[0] + ky * F[1] + kz * F[2]) / k2
    if swell is not None: d = d + 1j * fft.rfftn(swell, workers=4) / (2 * np.pi * k2)
    return [fft.irfftn(f - k * d, s=GRID, workers=4).astype(np.float32) for f, k in zip(F, (kx, ky, kz))]

def curl_push(vel, eps):  # keeps small whirls alive
    g = lambda f, ax: (np.roll(f, -1, ax) - np.roll(f, 1, ax)) * 0.5
    u, v, w = vel
    o = [g(w, 1) - g(v, 2), g(u, 2) - g(w, 0), g(v, 0) - g(u, 1)]
    m = np.sqrt(o[0] ** 2 + o[1] ** 2 + o[2] ** 2)
    n = [g(m, a) for a in range(3)]; l = np.sqrt(sum(a * a for a in n)) + 1e-4; n = [a / l for a in n]
    return [vel[0] + eps * (n[1] * o[2] - n[2] * o[1]), vel[1] + eps * (n[2] * o[0] - n[0] * o[2]), vel[2] + eps * (n[0] * o[1] - n[1] * o[0])]

def noise(scale):  # smooth random field, about -1 to 1
    f = ndimage.gaussian_filter(rs.standard_normal(GRID).astype(np.float32), scale, mode='wrap'); return f / (f.std() * 2)
X, Y, Z = np.meshgrid(*[np.arange(n, dtype=np.float32) for n in GRID], indexing='ij'); C = N / 2
edge = np.clip(np.minimum.reduce([X, Y, Z, N - 1 - X, H - 1 - Y, N - 1 - Z]) / 9, 0, 1)
fbm = lambda s: noise(s) * 0.55 + noise(s / 2) * 0.3 + noise(s / 4) * 0.2

def photograph(dens, heat, thick, glow_from=0.25):
    d = dens * thick; one = lambda ax, rev: np.exp(-0.55 * (np.flip(np.cumsum(np.flip(s, ax), ax), ax) if rev else np.cumsum(s, ax)))
    s = ndimage.gaussian_filter(d, 1.0)
    see = np.exp(-(np.flip(np.cumsum(np.flip(d, 2), 2), 2) - d * 0.5)); w = see * (1 - np.exp(-d))
    a = w.sum(2); planes = []
    for ax, rev in ((0, True), (0, False), (1, True)): planes.append((w * one(ax, rev)).sum(2) / np.maximum(a, 1e-3))
    h = np.clip((heat - glow_from) / (1 - glow_from), 0, 1.5); hot = 1 - np.exp(-(see * h ** 1.5).sum(2) * 0.16)
    # Colour the empty parts from their neighbours, so that edges have no dark rim.
    soft = ndimage.gaussian_filter(a, 6) + 1e-4
    for i in range(3): planes[i] = np.where(a > 0.05, planes[i], ndimage.gaussian_filter(planes[i] * a, 6) / soft)
    img = np.stack(planes + [np.clip(a, 0, 1), hot], -1).transpose(1, 0, 2)[::-1]  # row 0 = top
    img = ndimage.zoom(img, (384 / H, 192 / N, 1) if kind == 'plume' else (SIZE / N, SIZE / N, 1), order=3)
    return np.clip(img, 0, 1).astype(np.float32)

zero = lambda: np.zeros(GRID, np.float32)
vel = [zero(), zero(), zero()]; dens = zero(); heat = zero(); shots = []

if kind == 'blast':  # fireball that turns into rolling dark smoke
    F, T = 36, 150; when = [max(1, round(T * ((i + 1) / F) ** 1.6)) for i in range(F)]; ball = zero(); warp = fbm(5) * 5
    for i in range(13):  # many small bursts thrown apart, so that no two sides look the same
        way = rs.standard_normal(3); way /= np.linalg.norm(way); way[1] = way[1] * 0.8 + 0.25; far = 2 + rs.random() * 7; p = [C + way[0] * far, N * 0.43 + way[1] * far, C + way[2] * far]; size = rs.uniform(1.8, 4.6)
        b = np.clip((size + warp - np.sqrt((X - p[0]) ** 2 + (Y - p[1]) ** 2 + (Z - p[2]) ** 2)) / 2, 0, 1); ball = np.maximum(ball, b); k = rs.uniform(1.0, 3.2)
        for j in range(3): vel[j] += ndimage.gaussian_filter(b, 1.5) * way[j] * k
    ball = ndimage.gaussian_filter(ball, 0.8); heat = ball * np.clip(1.35 + fbm(3) * 1.1, 0.3, 2.2); dens = ball * np.clip(0.8 + fbm(2.5) * 0.9, 0.1, 2); lumps = np.clip(0.8 + fbm(3) * 2.6, 0.0, 4); stir = [noise(5) for _ in range(3)]
    for t in range(1, T + 1):
        q = (t - 1) / 26; swell = np.clip(heat - 0.3, 0, 1) * lumps * 0.3 * max(0, 1 - q) ** 1.5
        vel[1] = vel[1] + 0.05 * heat - 0.002 * dens
        vel = [f + 0.26 * np.roll(n, t // 3, 1) * np.clip(dens + heat, 0, 1) * (t < 50) for f, n in zip(vel, stir)]; vel = curl_push(vel, 0.22); vel = project(vel, swell); vel = [carry(f, vel, 1, False) * edge * 0.985 for f in vel]
        sw = np.exp(-swell * 0.35); dens = carry(dens, vel, 1) * sw * edge; heat = carry(heat, vel, 1) * edge
        heat = np.maximum(heat - 0.007 - 0.028 * heat ** 2, 0); dens = dens + np.clip(heat, 0, 1) * 0.05 * (t < 50); dens *= 0.994 if t > 60 else 1
        if t in when: shots += [photograph(dens, heat, 0.42)] * when.count(t)
elif kind == 'dirt':  # earth thrown up by a shell: fingers and a skirt of dust
    # Not a gas but grains: heavy ones fly in fingers and fall back, fine ones stop in the air and drift.
    F, T = 36, 150; when = [max(1, round(T * ((i + 1) / F) ** 1.5)) for i in range(F)]; base = N * 0.08; M = 400000; J = 46
    ang, tilt, power = rs.uniform(0, 6.283, J), np.abs(rs.normal(0, 0.42, J)), rs.uniform(0.45, 1.0, J) ** 0.8; tilt[:7] = rs.uniform(1.0, 1.35, 7); j = rs.choice(J, M, p=(q := rs.uniform(0.3, 1, J)) / q.sum())
    grain = rs.random(M) ** 1.3; reach = rs.random(M) ** 0.7; a = ang[j] + rs.normal(0, 0.07, M); th = tilt[j] + rs.normal(0, 0.045, M); sp = power[j] * (0.12 + 0.88 * reach) * 9.2 / (1 + 0.55 * tilt[j])
    V = np.stack([np.sin(th) * np.cos(a), np.cos(th), np.sin(th) * np.sin(a)], 1) * sp[:, None]; P = np.stack([np.full(M, C), np.full(M, base), np.full(M, C)], 1) + rs.normal(0, 1.6, (M, 3)); mass = rs.uniform(0.4, 1.6, M) * np.where(rs.random(J)[j] < 0.3, 1.5, 1)
    drag = 0.055 + 0.16 * grain; fall = 0.105 * (1 - grain) ** 1.2 + 0.002; pot = [fbm(9) * 9 for _ in range(3)]; g = lambda f, ax: np.gradient(f, axis=ax); gust = np.stack([g(pot[2], 1) - g(pot[1], 2), g(pot[0], 2) - g(pot[2], 0), g(pot[1], 0) - g(pot[0], 1)], -1)
    for t in range(1, T + 1):
        c = np.clip(P, 0, N - 1).astype(int); air = gust[c[:, 0], (c[:, 1] + t // 2) % N, c[:, 2]] * 0.5 * grain[:, None]; air[:, 0] += (P[:, 0] - C) * 0.004; air[:, 2] += (P[:, 2] - C) * 0.004; air[:, 1] += 0.03
        V += (air - V) * drag[:, None]; V[:, 1] -= fall; P += V; down = P[:, 1] < base; P[down, 1] = base; V[down] *= [0.7, 0, 0.7]; mass[down] *= 0.93; mass *= 0.999 if t < 50 else 0.99
        if t in when:
            grid = np.zeros((N,) * 3, np.float32); fine = grain > 0.45
            for part, blur in ((~fine, 0.75 + t * 0.006), (fine, 1.0 + t * 0.017)):
                h, _ = np.histogramdd(P[part], bins=N, range=[(0, N)] * 3, weights=mass[part]); grid += ndimage.gaussian_filter(h.astype(np.float32), blur)
            dens = grid * 0.55 * edge; shots += [photograph(dens, heat, 0.36)] * when.count(t)
elif kind == 'fire':  # a burning heap: tongues that tear off. Gas glows where it burns, so the thin hot sheets are brightest.
    F, L, T = 40, 3, 70; base = N * 0.07; r = np.hypot(X - C, (Z - C) * 1.25); q = N / 128
    beds = [(C + rs.normal(0, N * 0.09), C + rs.normal(0, N * 0.06), rs.uniform(0.08, 0.13) * N) for _ in range(7)]; bed = np.maximum.reduce([np.clip(1.4 - np.hypot(X - a, Z - b) / c, 0, 1) for a, b, c in beds])
    for t in range(1, T + F * L + 1):
        if t % 6 == 1: spots = np.clip(0.5 + fbm(6 * q) * 1.3, 0, 1.4); stir = [noise(7 * q) for _ in range(3)]
        src = np.clip(bed * spots * 1.3 - np.abs(Y - base) / (N * 0.06), 0, 1)
        heat = np.maximum(heat, src * 1.3); vel = [f + 0.10 * q * n * np.clip(heat, 0, 1) for f, n in zip(vel, stir)]; vel[1] = vel[1] + 0.5 * q * heat
        vel = curl_push(vel, 0.36); vel = project(vel, src * 0.25); vel = [carry(f, vel, 1, False) * edge * 0.985 for f in vel]
        heat = carry(heat, vel, 1) * edge; heat = np.maximum(heat - 0.0045 - 0.006 * heat, 0)
        if t > T and (t - T) % L == 0: shots.append(photograph(zero(), heat * 1.05, 0.22 / q, 0.12))
elif kind == 'plume':  # thick smoke rolling up from a fire. Straight up: the game leans it with the wind.
    F, L, T = 62, 3, 360; base = H * 0.035; q = N / 128; top = np.clip((H - 1 - Y) / (H * 0.08), 0, 1); wall = np.clip(np.minimum.reduce([X, Z, N - 1 - X, N - 1 - Z, Y + 3]) / 8, 0, 1)
    for t in range(1, T + F * L + 1):
        if t % 9 == 1: spots = np.clip(0.75 + fbm(7 * q) * 1.5, 0, 2); stir = [noise(6 * q) for _ in range(3)]; cx, cz = C + rs.normal(0, 3 * q), C + rs.normal(0, 3 * q)
        src = np.clip(1.5 - np.hypot(X - cx, Z - cz) / (N * 0.07), 0, 1) * (np.abs(Y - base) < 4 * q) * spots
        dens = np.maximum(dens, src); heat = np.maximum(heat, src)
        vel = [f + 0.2 * q * n * np.clip(dens * 2, 0, 1) for f, n in zip(vel, stir)]; vel[1] = vel[1] + 0.32 * q * heat
        vel = curl_push(vel, 0.30); vel = project(vel, src * 0.12 + 0.004 / q * np.clip(dens, 0, 1) * (Y < H * 0.5)); vel = [carry(f, vel, 1, False) * wall * 0.985 for f in vel]
        sw = 1 - 0.002 * np.clip(Y / H * 2, 0, 1); dens = carry(dens, vel, 1) * wall * top * sw; dens = np.maximum(dens - 0.0003, 0); heat = carry(heat, vel, 1) * wall * top * 0.993
        if t > T and (t - T) % L == 0: shots.append(photograph(dens, zero(), 0.30 / q))
else:  # puffs of smoke or dust: a lump that rolls apart
    F, T = 8, 88; when = [6 + round((T - 6) * (i / (F - 1)) ** 1.2) for i in range(F)]
    r = np.sqrt((X - C) ** 2 + (Y - C) ** 2 + (Z - C) ** 2); f = fbm(9); dens = np.clip((N * 0.17 + f * N * 0.10 - r) / 5, 0, 1) * np.clip(0.8 + fbm(4) * 0.7, 0.1, 1.6)
    vel = [noise(8) * 1.0 + (c - C) / N * 1.7 for c in (X, Y, Z)]
    for t in range(1, T + 1):
        vel = curl_push(vel, 0.36); vel = project(vel, np.clip(dens, 0, 1) * 0.02 * (t < 40)); vel = [carry(f, vel, 1, False) * edge * 0.99 for f in vel]; dens = carry(dens, vel, 1) * edge * 0.993
        if t in when: shots.append(photograph(dens, heat, 0.24))
np.save(f'{out}/{kind}.npy', np.stack(shots)); print(kind, len(shots))
