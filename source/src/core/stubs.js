// Stand-ins used only while a real part is missing, so the rest can be tested.
export function stubMap(ctx) {
  const { THREE, scene } = ctx;
  const group = new THREE.Group();
  const mat = new THREE.MeshStandardMaterial({ color: 0x8c8878, roughness: 0.95 });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(200, 200), new THREE.MeshStandardMaterial({ color: 0x5c6040, roughness: 1 }));
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  group.add(ground);
  const colliders = [];
  const box = (x, z, w, h, d, y = 0) => {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat);
    m.position.set(x, y + h / 2, z);
    m.castShadow = m.receiveShadow = true;
    group.add(m);
    colliders.push(new THREE.Box3().setFromObject(m));
  };
  for (let i = 0; i < 36; i++) box(((i * 37) % 150) - 75, ((i * 61) % 120) - 60, 2 + (i % 4), 0.9 + (i % 3), 2 + (i % 3));
  for (let i = 0; i < 6; i++) box(-5 + i * 0.8, -66, 0.8, 0.35 * (i + 1), 3);
  scene.add(group);
  const ray = new THREE.Raycaster();
  const v = (x, z) => new THREE.Vector3(x, 0, z);
  const row = (z) => [-20, -10, 0, 10, 20].map((x) => v(x, z));
  return {
    colliders, groundHeight: () => 0, coverPoints: [],
    spawns: { poland: row(-75), germany: row(75) },
    objectives: [{ id: 'a', name: 'Crossroads', position: v(0, 0), radius: 10 }],
    raycast(origin, dir, maxDist = 300) {
      ray.set(origin, dir);
      ray.far = maxDist;
      const h = ray.intersectObject(group, true)[0];
      return h ? { point: h.point, normal: h.face.normal.clone().transformDirection(h.object.matrixWorld), distance: h.distance, material: 'dirt' } : null;
    },
    findPath: (from, to) => [to.clone()],
  };
}

export function stubUI(ctx) {
  const el = document.createElement('div');
  el.style.cssText = 'position:absolute;inset:0;display:grid;place-content:center;gap:12px;pointer-events:auto;background:#14130fb0;text-align:center';
  const button = (text, fn) => {
    const b = document.createElement('button');
    b.textContent = text;
    b.style.cssText = 'font:18px Georgia,serif;padding:12px 28px;cursor:pointer';
    b.onclick = fn;
    el.append(b);
  };
  const start = (side) => () => ctx.events.emit('game:start', { side, difficulty: 'normal' });
  button('Defend Poland', start('poland'));
  button('Attack as Germany', start('germany'));
  button('Resume', () => ctx.events.emit('game:resume'));
  document.getElementById('ui').append(el);
  return { update() { el.style.display = ctx.state === 'playing' ? 'none' : 'grid'; } };
}
