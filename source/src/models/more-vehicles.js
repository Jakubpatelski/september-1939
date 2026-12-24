// The motorcycle with sidecar and the dive bomber. Same rules as vehicles.js, whose helpers come in through `h`.
import * as THREE from 'three';
import { Builder, mat, KIND, box, prism, cylX, cylY, cylZ, ball, torus, tube, loft, plate } from './geo.js';

const rot = Math.PI / 2, block = (x, y, z) => new THREE.BoxGeometry(x, y, z);

export const more = ({ both, place, cross, headlamp, roll, can, GREY, RUBBER, STEEL, SLIT, GLASS, RUST, LEATHER, WHITE }) => ({
  // BMW R 12 with sidecar, seen from the saddle: machine on the left, sidecar on the right.
  bmw() {
    const b = new Builder(), g = new Builder(), G = GREY, X = -0.42, S = 0.5, R = 0.33;
    // frame of pressed steel, fork, engine with a cylinder on each side
    both(s => {
      b.add(tube([[X + s * 0.05, 0.86, -0.46], [X + s * 0.09, 0.66, 0.1], [X + s * 0.10, 0.52, 0.45], [X + s * 0.10, 0.36, 0.67]], 0.022, 10, 6), G); b.add(tube([[X + s * 0.04, 0.82, -0.46], [X + s * 0.09, 0.45, -0.36], [X + s * 0.11, 0.24, -0.2], [X + s * 0.11, 0.24, 0.3], [X + s * 0.10, 0.33, 0.67]], 0.022, 14, 6), G);
      b.add(tube([[X + s * 0.075, 0.95, -0.46], [X + s * 0.085, 0.6, -0.61], [X + s * 0.085, 0.33, -0.72]], 0.026, 8, 7), G); b.add(cylZ(0.035, 0.035, 0.05, 10), STEEL, { p: [X + s * 0.085, 0.33, -0.72], r: [rot, 0, 0] });
      b.add(cylX(0.052, 0.2, 14), STEEL, { p: [X + s * 0.21, 0.42, -0.14] }); for (let i = 0; i < 6; i++) b.add(cylX(0.086, 0.012, 14), STEEL, { p: [X + s * (0.15 + i * 0.026), 0.42, -0.14] }); b.add(ball(0.078, 12, 8), STEEL, { p: [X + s * 0.31, 0.42, -0.14], s: [0.5, 1, 1] });
      b.add(tube([[X + s * 0.24, 0.35, -0.16], [X + s * 0.25, 0.25, -0.05], [X + s * 0.2, 0.2, 0.2], [X + s * 0.19, 0.22, 0.95]], 0.024, 14, 7), RUST); b.add(cylZ(0.035, 0.04, 0.42, 10), RUST, { p: [X + s * 0.19, 0.22, 0.78] });
      b.add(box(0.12, 0.025, 0.24, 0.01), RUBBER, { p: [X + s * 0.24, 0.29, 0.1] }); // footboards
      b.add(tube([[X, 0.97, -0.44], [X + s * 0.14, 1.0, -0.42], [X + s * 0.30, 0.98, -0.32], [X + s * 0.38, 0.96, -0.22]], 0.012, 12, 6), STEEL); b.add(cylZ(0.018, 0.018, 0.13, 8), RUBBER, { p: [X + s * 0.365, 0.962, -0.245], r: [0, -s * 0.65, 0] });
      b.add(tube([[X + s * 0.30, 0.95, -0.38], [X + s * 0.36, 0.95, -0.32], [X + s * 0.42, 0.945, -0.24]], 0.006, 6, 4), STEEL);
    });
    b.add(box(0.24, 0.25, 0.36, 0.05), STEEL, { p: [X, 0.42, -0.1] }); b.add(box(0.2, 0.2, 0.24, 0.05), STEEL, { p: [X, 0.42, 0.2] }); b.add(cylZ(0.1, 0.1, 0.05, 16), STEEL, { p: [X, 0.43, -0.29] }); b.add(cylZ(0.03, 0.03, 0.36, 8), STEEL, { p: [X + 0.09, 0.34, 0.48] });
    b.add(loft([[0.08, 0.05, 0.05, X, 0.75, 2], [0.02, 0.095, 0.085, X, 0.76, 2.4], [-0.16, 0.135, 0.125, X, 0.785, 2.6], [-0.33, 0.125, 0.12, X, 0.81, 2.4], [-0.42, 0.06, 0.07, X, 0.83, 2]], 18, 'z'), G); b.add(cylY(0.03, 0.03, 0.03, 12), STEEL, { p: [X, 0.92, -0.22] });
    headlamp(b, X, 0.87, -0.6, 0.095, G); b.add(cylY(0.03, 0.03, 0.24, 10), G, { p: [X, 0.86, -0.46] });
    // mudguards
    const over = (x, z, from, to, w, r) => { const n = 9; for (let i = 0; i < n; i++) { const a = from + (to - from) * (i + 0.5) / n, l = r * (to - from) / n * 1.04; b.add(box(w, 0.014, l, 0.004), G, { p: [x, R + Math.sin(a) * r, z - Math.cos(a) * r], r: [a - rot, 0, 0] }); both(s => b.add(block(0.012, 0.035, l), G, { p: [x + s * w / 2, R + Math.sin(a) * (r - 0.012), z - Math.cos(a) * (r - 0.012)], r: [a - rot, 0, 0] })); } };
    over(X, -0.72, 0.35, 2.5, 0.13, 0.375); over(X, 0.67, 0.75, 3.0, 0.15, 0.375); over(S + 0.44, 0.14, 0.3, 2.8, 0.14, 0.375);
    b.add(plate([[-0.17, 0], [0.17, 0], [0.13, 0.09], [-0.13, 0.09]], 0.006), WHITE, { m: place(X + 0.003, 0.72, -0.76, rot) }); // number plate, left blank
    // saddles, bags, spare can
    for (const [y, z] of [[0.76, 0.17], [0.83, 0.62]]) { b.add(loft([[-0.15, 0.05, 0.03, X, y, 2], [-0.06, 0.08, 0.035, X, y + 0.004, 2.4], [0.06, 0.13, 0.04, X, y + 0.012, 2.6], [0.13, 0.12, 0.035, X, y + 0.018, 2.4], [0.15, 0.08, 0.02, X, y + 0.018, 2]].map(q => [q[0] + z, ...q.slice(1)]).reverse(), 16, 'z'), LEATHER); both(s => b.add(cylY(0.022, 0.022, 0.1, 8), STEEL, { p: [X + s * 0.07, y - 0.06, z + 0.08] })); }
    b.add(tube([[X - 0.1, 0.9, 0.42], [X, 0.94, 0.4], [X + 0.1, 0.9, 0.42]], 0.012, 8, 6), STEEL);
    b.add(box(0.12, 0.27, 0.32, 0.03), LEATHER, { p: [X - 0.19, 0.56, 0.72] }); b.add(box(0.13, 0.12, 0.33, 0.03), LEATHER, { p: [X - 0.195, 0.65, 0.72] }); for (const z of [0.63, 0.81]) b.add(box(0.012, 0.18, 0.025, 0.003), STEEL, { p: [X - 0.262, 0.58, z] });
    // sidecar: a sheet-metal boat, open on top, with its struts and the wheel outside
    b.add(loft([[0.8, 0.13, 0.13, S, 0.53, 3], [0.7, 0.21, 0.2, S, 0.52, 3.2], [0.4, 0.27, 0.235, S, 0.52, 3.6], [0.0, 0.275, 0.235, S, 0.51, 3.6], [-0.35, 0.255, 0.22, S, 0.5, 3.2], [-0.7, 0.19, 0.16, S, 0.49, 2.8], [-0.9, 0.1, 0.09, S, 0.49, 2.4], [-0.96, 0.03, 0.03, S, 0.49, 2]], 22, 'z'), G);
    b.add(box(0.44, 0.02, 0.66, 0.008), SLIT, { p: [S, 0.752, 0.22] }); b.add(tube([[S - 0.23, 0.76, -0.1], [S + 0.23, 0.76, -0.1], [S + 0.24, 0.77, 0.3], [S + 0.2, 0.8, 0.56], [S - 0.2, 0.8, 0.56], [S - 0.24, 0.77, 0.3], [S - 0.23, 0.76, -0.1]], 0.02, 36, 6), LEATHER); b.add(box(0.42, 0.2, 0.05, 0.02), LEATHER, { p: [S, 0.85, 0.57], r: [0.18, 0, 0] });
    for (const z of [-0.36, 0.5]) { b.add(cylX(0.02, 1.3, 8), STEEL, { p: [0.26, 0.3, z] }); b.add(tube([[X + 0.08, 0.62, z * 0.7], [X + 0.4, 0.36, z]], 0.014, 4, 6), STEEL); } both(s => b.add(cylZ(0.022, 0.022, 1.5, 8), STEEL, { p: [S + s * 0.2, 0.28, 0.02] })); b.add(cylX(0.03, 0.24, 10), STEEL, { p: [S + 0.33, R, 0.14] });
    b.add(torus(0.285, 0.045, 8, 22), RUBBER, { p: [S, 0.66, 0.88], r: [-0.12, 0, 0] }); b.add(torus(0.235, 0.016, 5, 20), G, { p: [S, 0.66, 0.88], r: [-0.12, 0, 0] }); b.add(cylZ(0.05, 0.05, 0.1, 10), G, { p: [S, 0.66, 0.88], r: [-0.12, 0, 0] });
    roll(b, S, 0.755, -0.52, 0.4, 0.075); b.add(box(0.1, 0.12, 0.26, 0.012), G, { p: [S - 0.33, 0.44, 0.1] }); can(b, X + 0.22, 0.6, 0.72, 0); b.add(cylY(0.02, 0.026, 0.16, 8), STEEL, { p: [S, 0.79, -0.3] });
    // MG 34 on its bracket
    g.add(cylZ(0.024, 0.024, 0.5, 12), STEEL, { p: [0, 0, -0.36] }); for (let i = 0; i < 8; i++) both(s => g.add(cylX(0.007, 0.05, 6), SLIT, { p: [0, s * 0.008, -0.16 - i * 0.055] })); g.add(cylZ(0.012, 0.012, 0.06, 8), STEEL, { p: [0, 0, -0.64] }); g.add(cylZ(0.02, 0.016, 0.05, 10), STEEL, { p: [0, 0, -0.68] });
    g.add(box(0.05, 0.075, 0.34, 0.01), STEEL, { p: [0, 0, 0.06] }); g.add(prism([[0.23, 0.02], [0.23, -0.02], [0.46, -0.08], [0.48, 0.035], [0.32, 0.025]], 0.035), STEEL); g.add(box(0.03, 0.1, 0.035, 0.008), STEEL, { p: [0, -0.08, 0.17], r: [-0.25, 0, 0] }); g.add(cylX(0.062, 0.07, 14), G, { p: [-0.06, -0.02, 0.02] }); g.add(block(0.006, 0.05, 0.006), STEEL, { p: [0, 0.045, -0.58] });
    const wheels = [['wheel', X, R, -0.72, R], ['wheel', X, R, 0.67, R], ['wheel', S + 0.44, R, 0.14, R]];
    const wheel = () => {
      const q = new Builder(); q.add(torus(0.285, 0.046, 9, 28), RUBBER, { r: [0, rot, 0] }); q.add(torus(0.238, 0.016, 5, 28), G, { r: [0, rot, 0] }); q.add(cylX(0.06, 0.09, 14), STEEL); q.add(cylX(0.085, 0.03, 16), G);
      for (let i = 0; i < 18; i++) { const a = i / 18 * Math.PI * 2; q.add(block(0.005, 0.18, 0.005), STEEL, { p: [(i % 2 ? 1 : -1) * 0.014, Math.cos(a) * 0.15, Math.sin(a) * 0.15], r: [a, 0, (i % 2 ? 1 : -1) * 0.16] }); }
      for (let i = 0; i < 28; i++) { const a = i / 28 * Math.PI * 2; q.add(block(0.06, 0.012, 0.03), RUBBER, { p: [0, Math.cos(a) * 0.326, Math.sin(a) * 0.326], r: [a, 0, 0] }); }
      return q.bake(0.03, 0.7).build();
    };
    return { size: [1.9, 1.05, 2.15], b, g, wheelShade: true, gun: [S, 0.9, -0.3], muzzle: [0, 0, -0.72], paint: G, wheels, wheelGeo: { wheel } };
  },

  // Junkers Ju 87 B: bent wings, fixed wheels under covers, a long glass canopy. Origin in the middle of the body.
  stuka() {
    const b = new Builder(), GREEN = mat(0x3d4a34, 0.75, 0.05, KIND.paint), DARK = mat(0x2c362b, 0.75, 0.05, KIND.paint), PALE = mat(0x8fa3b0, 0.75, 0.05, KIND.paint), BLACK = mat(0x15181a, 0.6, 0.1);
    // hull, with a pale belly just below it
    const hull = [[-4.7, 0.34, 0.36, 0, -0.05, 2.1], [-4.4, 0.5, 0.62, 0, -0.12, 2.4], [-3.2, 0.56, 0.7, 0, -0.12, 2.6], [-2.2, 0.58, 0.68, 0, -0.04, 2.6], [-0.6, 0.58, 0.66, 0, 0, 2.4], [1.2, 0.5, 0.6, 0, 0.05, 2.2], [3.4, 0.3, 0.42, 0, 0.12, 2], [5.4, 0.12, 0.26, 0, 0.18, 2], [5.9, 0.03, 0.12, 0, 0.2, 2]];
    b.add(loft(hull, 24, 'z'), GREEN); b.add(loft(hull.map(([z, a, c, x, y, e]) => [z, a * 0.94, c * 0.8, x, y - c * 0.23, e]), 24, 'z'), PALE);
    b.add(loft([[-5.35, 0.03, 0.03, 0, -0.02], [-5.2, 0.17, 0.17, 0, -0.02], [-4.9, 0.29, 0.29, 0, -0.03], [-4.7, 0.33, 0.33, 0, -0.04]], 18, 'z'), DARK); b.add(loft([[-4.55, 0.3, 0.2, 0, -0.62, 3], [-3.9, 0.34, 0.24, 0, -0.68, 3], [-3.2, 0.2, 0.12, 0, -0.66, 2.5]], 16, 'z'), GREEN); b.add(box(0.5, 0.28, 0.02, 0.01), BLACK, { p: [0, -0.62, -4.56] });
    both(s => { for (let i = 0; i < 6; i++) b.add(cylZ(0.03, 0.03, 0.13, 6), RUST, { p: [s * 0.55, 0.12, -4.1 + i * 0.26], r: [0, s * 0.5, 0] }); });
    // canopy: glass with its frames
    b.add(loft([[-1.75, 0.3, 0.05, 0, 0.6, 2.4], [-1.15, 0.37, 0.36, 0, 0.68, 2.6], [0.2, 0.38, 0.42, 0, 0.7, 2.6], [1.5, 0.34, 0.36, 0, 0.66, 2.6], [2.05, 0.2, 0.12, 0, 0.55, 2.2]], 18, 'z'), GLASS); for (const [z, a, c, y] of [[-1.15, 0.37, 0.36, 0.68], [-0.5, 0.38, 0.4, 0.69], [0.2, 0.385, 0.42, 0.7], [0.85, 0.37, 0.4, 0.68], [1.5, 0.345, 0.36, 0.66]]) b.add(loft([[z - 0.03, a + 0.012, c + 0.012, 0, y, 2.6], [z + 0.03, a + 0.012, c + 0.012, 0, y, 2.6]], 18, 'z'), DARK); b.add(tube([[0, 1.05, -1.2], [0, 1.13, 0.2], [0, 1.03, 1.5]], 0.025, 8, 5), DARK);
    b.add(cylZ(0.02, 0.02, 0.9, 6), STEEL, { p: [0, 1.0, 2.1], r: [Math.PI - 0.25, 0, 0] });
    // wings: down to the wheels, then up again. rings: [distance from the middle, half depth, half thickness, back, height]
    const wing = [[0.3, 1.62, 0.2, -0.55, -0.42, 1.7], [2.25, 1.5, 0.19, -0.55, -0.88, 1.7], [4.6, 1.12, 0.13, -0.42, -0.56, 1.7], [6.4, 0.8, 0.08, -0.3, -0.3, 1.7], [6.9, 0.42, 0.04, -0.22, -0.23, 1.7]], flat = [[0.15, 0.62, 0.06, 0, 0, 1.8], [2.4, 0.5, 0.05, 0.04, 0, 1.8]];
    both(s => {
      const out = new THREE.Matrix4().makeBasis(new THREE.Vector3(0, 0, 1), new THREE.Vector3(s, 0, 0), new THREE.Vector3(0, 1, 0));
      b.add(loft(wing, 20), GREEN, { m: out }); b.add(loft(wing.map(([t, c, h, x, y, e]) => [t, c * 0.985, h * 0.9, x, y - h * 0.16, e]), 20), PALE, { m: out });
      // splinter pattern: a few darker patches lying on the wing
      for (const [t0, t1, z0, z1] of [[1.0, 2.1, -1.6, 0.2], [2.9, 4.3, -0.4, 0.7], [4.7, 5.9, -1.0, 0.0]]) { const y = t => (t < 2.25 ? -0.42 - (t - 0.3) * 0.236 : -0.88 + (t - 2.25) * 0.137), h = t => 0.2 - t * 0.0165, P = [[t0, z0], [t1, z0 + 0.35], [t1 - 0.3, z1], [t0 + 0.25, z1 - 0.3]], v = []; for (const i of [0, 1, 2, 0, 2, 3]) v.push(s * P[i][0], y(P[i][0]) + h(P[i][0]) * 0.99 + 0.02, P[i][1]); const g = new THREE.BufferGeometry(); if (s > 0) for (let i = 0; i < v.length; i += 9) { const a = v.slice(i + 3, i + 6), c = v.slice(i + 6, i + 9); v.splice(i + 3, 6, ...c, ...a); } g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.computeVertexNormals(); b.add(g, DARK); }
      cross(b, 1.15, place(s * 5.0, -0.35, -0.45, 0, -rot)); cross(b, 1.3, place(s * 5.0, -0.68, -0.45, 0, rot)); cross(b, 0.85, place(s * 0.34, 0.12, 3.0, s * rot + s * 0.09, 0));
      for (const [t0, t1] of [[2.5, 4.5], [4.6, 6.4]]) { const y = t => -0.9 + (t - 2.25) * 0.137, z = t => 1.05 - (t - 2.25) * 0.17; b.add(box(Math.hypot(t1 - t0, y(t1) - y(t0)), 0.05, 0.3, 0.015), GREEN, { p: [s * (t0 + t1) / 2, (y(t0) + y(t1)) / 2 - 0.1, (z(t0) + z(t1)) / 2], r: [0.12, s * 0.17, s * 0.136] }); } // the separate flaps behind the wing
      // wheel, its cover, siren and dive brake
      b.add(loft([[-0.95, 0.13, 0.42, 0, -0.95, 2], [-1.5, 0.15, 0.48, 0, -1.0, 2.2], [-1.95, 0.15, 0.55, 0, -1.02, 2.4], [-2.2, 0.12, 0.42, 0, -1.0, 2.2]].reverse(), 14), GREEN, { p: [s * 2.25, 0, 0] }); b.add(cylX(0.36, 0.17, 18), RUBBER, { p: [s * 2.25, -2.12, -1.05] }); b.add(cylZ(0.05, 0.05, 0.2, 8), STEEL, { p: [s * 2.25, -1.25, -1.5] }); b.add(box(0.5, 0.06, 0.02, 0.004), DARK, { p: [s * 2.25, -1.25, -1.62], r: [0, 0, 0.6] });
      for (const z of [0, 0.12]) b.add(box(1.9, 0.02, 0.06, 0.006), DARK, { p: [s * 3.7, -0.92, -1.1 + z], r: [0, 0, s * 0.136] });
      // tail
      b.add(loft(flat, 14), GREEN, { m: out, p: [5.05, 0, 0.42] }); b.add(tube([[s * 0.1, -0.02, 5.0], [s * 1.3, 0.4, 5.0]], 0.035, 3, 6), GREEN); b.add(box(0.03, 0.5, 0.5, 0.01), GREEN, { p: [s * 2.42, 0.42, 5.15] });
    });
    b.add(prism([[4.5, 0.35], [5.0, 1.55], [5.3, 1.68], [5.75, 1.62], [5.95, 0.9], [5.95, 0.1], [5.5, 0.1]], 0.09), GREEN); b.add(cylX(0.13, 0.08, 10), RUBBER, { p: [0, -0.22, 5.3] });
    // bomb between the wheels
    b.add(loft([[-2.3, 0.03, 0.03, 0, -1.0], [-2.05, 0.18, 0.18, 0, -1.0], [-1.2, 0.2, 0.2, 0, -1.0], [-0.6, 0.06, 0.06, 0, -1.0]], 14, 'z'), DARK); both(s => { b.add(block(0.4, 0.015, 0.25), DARK, { p: [0, -1.0, -0.62], r: [0, 0, s * 0.785] }); });
    return { size: [13.8, 3.9, 11.1], b, paint: GREEN, wheels: [], wheelGeo: {}, high: true, prop: { r: 1.68, z: -4.86, y: -0.02 } };
  },
});
