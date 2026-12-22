// Simple stand-in guns, used until (or if) ctx.models.weapon(id) provides the real one.
import { DEFS } from './defs.js';

export function createPlaceholders(ctx) {
  const { THREE } = ctx;
  const steel = new THREE.MeshStandardMaterial({ color: 0x2b2d30, metalness: 0.7, roughness: 0.42 });
  const wood = new THREE.MeshStandardMaterial({ color: 0x5f3a1f, roughness: 0.65 });
  const olive = new THREE.MeshStandardMaterial({ color: 0x4d5239, roughness: 0.6, metalness: 0.3 });

  const box = (p, m, x, y, z, w, h, d, rx = 0) => {
    const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
    o.position.set(x, y, z); o.rotation.x = rx; p.add(o); return o;
  };
  const tube = (p, m, x, y, z, r, len, r2 = r) => {
    const o = new THREE.Mesh(new THREE.CylinderGeometry(r2, r, len, 14).rotateX(-Math.PI / 2), m);
    o.position.set(x, y, z); p.add(o); return o;
  };
  const mark = (p, name, x, y, z) => { const o = new THREE.Object3D(); o.name = name; o.position.set(x, y, z); p.add(o); return o; };

  // Muzzle at the origin, everything else behind it on +Z.
  return function placeholder(id) {
    const def = DEFS[id], g = new THREE.Group();
    g.name = id;
    if (def.kind === 'grenade') {
      if (id === 'stielhandgranate') {
        const h = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.014, 0.25, 10), wood); h.position.y = 0.05; g.add(h);
        const c = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.034, 0.09, 16), olive); c.position.y = 0.21; g.add(c);
      } else {
        const b = new THREE.Mesh(new THREE.SphereGeometry(0.03, 14, 10).scale(1, 1.35, 1), olive); g.add(b);
        const f = new THREE.Mesh(new THREE.CylinderGeometry(0.01, 0.012, 0.035, 10), steel); f.position.y = 0.055; g.add(f);
      }
      return g;
    }
    const { len, sightBack: sb, sightUp: su, gripBack: gb, foreBack: fb } = def.geo;
    mark(g, 'muzzle', 0, 0, 0);
    mark(g, 'sight', 0, su, sb);
    const mag = new THREE.Group(); mag.name = 'magazine';
    const bolt = new THREE.Group(); bolt.name = 'bolt';
    // sights: post at the front, U notch at the back
    const fz = def.type === 'pistol' ? 0.01 : 0.03;
    box(g, steel, 0, su - 0.008, fz, 0.0022, 0.016, 0.004);
    box(g, steel, 0, (su - 0.016) / 2, fz, 0.008, su - 0.016, 0.012);
    for (const s of [-1, 1]) box(g, steel, s * 0.0065, su - 0.005, sb, 0.008, 0.012, 0.004);
    box(g, steel, 0, (su - 0.01) / 2, sb, 0.021, su - 0.01, 0.01);

    if (def.type === 'pistol') {
      box(g, steel, 0, 0, len / 2, 0.024, 0.028, len);
      box(g, wood, 0, -0.065, gb + 0.01, 0.027, 0.1, 0.042, 0.2);
      box(mag, steel, 0, -0.07, gb + 0.01, 0.018, 0.105, 0.03, 0.2);
      box(bolt, steel, 0, 0.012, len - 0.03, 0.026, 0.012, 0.05);
      mark(g, 'grip', 0, -0.06, gb + 0.01); mark(g, 'foregrip', -0.012, -0.075, fb + 0.005);
    } else if (def.type === 'rifle') {
      tube(g, steel, 0, 0, sb / 2, 0.01, sb, 0.0085);
      box(g, wood, 0, -0.018, (0.12 + gb) / 2, 0.042, 0.042, gb - 0.12);
      box(g, steel, 0, 0.004, gb - 0.12, 0.034, 0.034, 0.2);
      box(g, wood, 0, -0.045, gb + (len - gb) / 2, 0.04, 0.085, len - gb + 0.05, 0.12);
      tube(bolt, steel, 0, 0.014, gb - 0.09, 0.009, 0.13);
      box(bolt, steel, 0.032, 0.004, gb - 0.03, 0.045, 0.008, 0.008);
      const kn = new THREE.Mesh(new THREE.SphereGeometry(0.011, 10, 8), steel); kn.position.set(0.056, 0, gb - 0.03); bolt.add(kn);
      mark(g, 'grip', 0, -0.05, gb + 0.02); mark(g, 'foregrip', 0, -0.045, fb);
      if (def.scope) { tube(g, steel, 0, 0.06, gb - 0.08, 0.014, 0.26); g.getObjectByName('sight').position.set(0, 0.06, gb + 0.05); }
    } else if (def.type === 'smg') {
      const recv = def.id === 'mors';
      tube(g, steel, 0, 0, 0.13, 0.009, 0.26);
      tube(g, steel, 0, 0, (0.25 + gb) / 2, 0.02, gb - 0.2);
      if (recv) { box(g, wood, 0, -0.05, gb + (len - gb) / 2, 0.04, 0.09, len - gb, 0.12); box(g, wood, 0, -0.05, fb, 0.025, 0.1, 0.035); box(g, wood, 0, -0.03, (fb + gb) / 2, 0.036, 0.035, gb - fb); }
      else { box(g, steel, 0, -0.025, (fb + gb) / 2, 0.034, 0.035, gb - fb); for (const s of [-1, 1]) box(g, steel, s * 0.014, -0.03, gb + (len - gb) / 2, 0.006, 0.012, len - gb); box(g, steel, 0, -0.07, len - 0.005, 0.03, 0.11, 0.01); }
      box(g, recv ? wood : steel, 0, -0.075, gb + 0.01, 0.028, 0.09, 0.036, 0.25);
      box(mag, steel, 0, -0.13, fb + 0.07, 0.022, 0.2, 0.034);
      box(bolt, steel, -0.03, 0.008, gb - 0.12, 0.03, 0.009, 0.01);
      mark(g, 'grip', 0, -0.07, gb + 0.01); mark(g, 'foregrip', 0, recv ? -0.07 : -0.1, recv ? fb : fb + 0.07);
    } else {
      const mg34 = def.id === 'mg34';
      tube(g, steel, 0, 0, fb / 2, mg34 ? 0.02 : 0.011, fb);
      box(g, steel, 0, -0.012, (fb + gb) / 2, 0.05, 0.07, gb - fb + 0.05);
      if (!mg34) box(g, wood, 0, -0.018, fb - 0.07, 0.055, 0.055, 0.2);
      box(g, wood, 0, -0.035, gb + (len - gb) / 2, 0.042, 0.09, len - gb, 0.08);
      box(g, wood, 0, -0.085, gb + 0.01, 0.03, 0.1, 0.038, 0.25);
      if (mg34) { const d = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 0.09, 20).rotateX(Math.PI / 2), olive); d.position.set(-0.09, -0.03, sb - 0.06); mag.add(d); }
      else box(mag, steel, 0, -0.12, sb - 0.05, 0.025, 0.17, 0.07);
      box(bolt, steel, mg34 ? 0.035 : -0.035, 0.005, gb - 0.12, 0.03, 0.01, 0.012);
      mark(g, 'grip', 0, -0.08, gb + 0.01); mark(g, 'foregrip', 0, -0.05, fb - 0.05);
      for (const s of [-1, 1]) { const l = box(g, steel, s * 0.05, -0.02, 0.2, 0.008, 0.008, 0.24); l.rotation.y = s * 0.2; }
    }
    g.add(mag, bolt);
    return g;
  };
}
