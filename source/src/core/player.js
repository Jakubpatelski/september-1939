const STAND = { height: 1.8, eye: 1.66 };
const CROUCH = { height: 1.2, eye: 1.02 };
const PRONE = { height: 0.6, eye: 0.42, step: 0.3 }; // a lying man also counts as crouching, for code that only knows that
const SPEED = { walk: 4.3, sprint: 6.8, crouch: 2.2, aim: 2.4, crawl: 1.0 };
const BASE_FOV = 75;
const DAMAGE_SCALE = { easy: 0.45, normal: 0.75, hard: 1.1 };
const damp = (a, b, k, dt) => a + (b - a) * (1 - Math.exp(-k * dt));

export function createPlayer(ctx) {
  const { THREE, camera, events } = ctx;
  const object3D = new THREE.Object3D();
  object3D.name = 'player';
  ctx.scene.add(object3D);

  const recoil = { pitch: 0, yaw: 0 };
  const euler = new THREE.Euler(0, 0, 0, 'YXZ');
  const dir = new THREE.Vector3();
  let eyeHeight = STAND.eye, smoothY = 0, bob = 0, bobAmount = 0, lean = 0;
  let shake = 0, sinceHit = 99, protect = 0, deadFor = 0, landDip = 0, time = 0;

  const player = {
    id: 'player', isPlayer: true, side: 'poland',
    position: new THREE.Vector3(), velocity: new THREE.Vector3(), eye: new THREE.Vector3(),
    health: 100, alive: true, crouching: false, prone: false, sprinting: false, onGround: true, moving: false,
    yaw: 0, pitch: 0, height: STAND.height, radius: 0.35, object3D,

    addRecoil(p = 0, y = 0) { recoil.pitch += p; recoil.yaw += y; },
    shake(amount = 0.3) { shake = Math.min(1, shake + amount); },
    getAim() {
      camera.updateMatrixWorld();
      return { origin: camera.getWorldPosition(new THREE.Vector3()), dir: camera.getWorldDirection(new THREE.Vector3()) };
    },
    takeDamage(amount, info = {}) {
      if (!player.alive || player.vehicle || ctx.state !== 'playing' || protect > 0 || !(amount > 0)) return; // in a tank, the tank takes it
      const dealt = amount * (DAMAGE_SCALE[ctx.difficulty] ?? 0.75);
      player.health = Math.max(0, player.health - dealt);
      sinceHit = 0;
      player.shake(Math.min(0.5, dealt / 80));
      events.emit('actor:damaged', { actor: player, amount: dealt, from: info.from, point: info.point, at: info.at });
      if (player.health <= 0) {
        player.alive = false;
        deadFor = 0;
        showViewModel(false);
        events.emit('actor:killed', { actor: player, by: info.from, headshot: !!info.headshot, weaponId: info.weaponId });
      }
    },

    spawn(at) {
      player.vehicle = null; player.board = false;
      const point = at || pickSpawn();
      player.position.copy(point);
      player.position.y = ctx.physics.supportAt(point.x, point.y + 0.5, point.z, player.radius, 0.5);
      smoothY = player.position.y;
      player.velocity.set(0, 0, 0);
      player.health = 100;
      player.alive = true;
      player.crouching = player.prone = false;
      player.height = STAND.height;
      eyeHeight = STAND.eye;
      recoil.pitch = recoil.yaw = 0;
      shake = 0; sinceHit = 99; protect = 2.5; deadFor = 0; bobAmount = 0; landDip = 0;
      // Face the enemy side.
      const foe = average(ctx.map?.spawns?.[player.side === 'poland' ? 'germany' : 'poland']);
      const dx = (foe?.x ?? 0) - point.x, dz = (foe?.z ?? (player.side === (ctx.attacker || 'germany') ? -80 : 80)) - point.z;
      player.yaw = Math.atan2(-dx, -dz);
      player.pitch = 0;
      camera.fov = BASE_FOV;
      showViewModel(true);
      placeCamera(0);
    },

    update(dt) {
      time += dt;
      shake = Math.max(0, shake - dt * 1.6);
      if (!player.alive) {
        deadFor += dt;
        eyeHeight = damp(eyeHeight, 0.28, 5, dt);
        camera.fov = damp(camera.fov, BASE_FOV, 14, dt); // dying while zoomed in must not leave the view zoomed
        placeCamera(dt);
        if (deadFor > 4 && ctx.state === 'playing') {
          player.spawn();
          events.emit('player:respawn', { actor: player });
        }
        return;
      }
      if (ctx.state === 'playing') control(dt);
      placeCamera(dt);
    },
  };

  function showViewModel(on) { for (const c of camera.children) c.visible = on; }
  player.showViewModel = showViewModel;

  function average(list) {
    if (!list?.length) return null;
    const v = new THREE.Vector3();
    for (const p of list) v.add(p);
    return v.divideScalar(list.length);
  }

  function pickSpawn() {
    // Move up with the front once a mission is running.
    const zones = ctx.missions?.current?.zones;
    const front = zones?.find((z) => z.owner !== (ctx.attacker || 'germany')) || zones?.at(-1);
    const near = front && ctx.map?.spawnsFor?.(front.id)?.[player.side];
    const list = near?.length ? near : ctx.map?.spawns?.[player.side];
    if (!list?.length) return new THREE.Vector3(0, 0, player.side === (ctx.attacker || 'germany') ? 70 : -70);
    const foes = (ctx.ai?.actors || []).filter((a) => a.alive && a.side !== player.side);
    let best = list[0], bestScore = -Infinity;
    for (const p of list) {
      let d = 60;
      for (const f of foes) d = Math.min(d, f.position.distanceTo(p));
      const score = d + Math.random() * 12;
      if (score > bestScore) { bestScore = score; best = p; }
    }
    return best;
  }

  function control(dt) {
    const { input } = ctx;
    const aiming = player.vehicle ? input.isDown('aim') : !!ctx.weapons?.playerState?.aiming;

    const look = input.takeLook(dt);
    const s = 0.0021 * (ctx.settings.sensitivity || 1) * (camera.fov / BASE_FOV) * (ctx.weapons?.playerState?.lookScale ?? 1);
    player.yaw -= look.x * s;
    player.pitch -= look.y * s * (ctx.settings.invertY ? -1 : 1);

    // Recoil arrives fast; the muzzle climb is the player's to pull back down.
    const take = 1 - Math.exp(-22 * dt);
    player.pitch += recoil.pitch * take;
    player.yaw += recoil.yaw * take;
    recoil.pitch *= 1 - take;
    recoil.yaw *= 1 - take;
    player.pitch = Math.max(-1.5, Math.min(1.5, player.pitch));

    if (player.vehicle) { // see missions/captured.js
      player.vehicle.drive(dt);
      sinceHit += dt; if (sinceHit > 6) player.health = Math.min(100, player.health + 18 * dt);
      camera.fov = damp(camera.fov, player.vehicle && aiming ? 38 : BASE_FOV, 14, dt); bobAmount = lean = 0; smoothY = player.position.y;
      return;
    }

    if (input.wasPressed('prone')) {
      if (player.prone) player.prone = player.crouching = false;
      else if (player.onGround) player.prone = player.crouching = true;
    } else if (input.wasPressed('crouch')) {
      if (player.prone) player.prone = false; else player.crouching = !player.crouching;
    }
    if (player.prone && input.wasPressed('melee')) player.prone = false; // up on one knee for the blow
    const rising = player.crouching && input.wasPressed('jump'); // the first press only stands up
    if (rising || (player.crouching && input.wasPressed('sprint'))) player.crouching = player.prone = false;
    const { x, y, z } = player.position, low = (h) => player.height < h && ctx.physics.blocked(x, y, z, player.radius, h, 0.45);
    if (!player.crouching && low(STAND.height)) player.crouching = true; // no room to stand up here
    if (!player.prone && low(CROUCH.height)) player.prone = player.crouching = true;
    const pose = player.prone ? PRONE : player.crouching ? CROUCH : STAND;
    player.height = pose.height;

    let f = (input.isDown('forward') ? 1 : 0) - (input.isDown('back') ? 1 : 0);
    let r = (input.isDown('right') ? 1 : 0) - (input.isDown('left') ? 1 : 0);
    const len = Math.hypot(f, r);
    if (len) { f /= len; r /= len; }
    player.moving = len > 0;
    player.sprinting = input.isDown('sprint') && f > 0.5 && !player.crouching && !aiming && !input.isDown('fire');
    const speed = player.sprinting ? SPEED.sprint : player.prone ? SPEED.crawl : player.crouching ? SPEED.crouch : aiming ? SPEED.aim : SPEED.walk;
    const sin = Math.sin(player.yaw), cos = Math.cos(player.yaw);
    const tx = (-sin * f + cos * r) * speed, tz = (-cos * f - sin * r) * speed;
    const grip = player.onGround ? 12 : 2;
    player.velocity.x = damp(player.velocity.x, tx, grip, dt);
    player.velocity.z = damp(player.velocity.z, tz, grip, dt);
    if (player.onGround && !rising && input.wasPressed('jump')) { player.velocity.y = 5.6; player.onGround = false; }

    const fall = player.velocity.y;
    const wasAir = !player.onGround;
    const res = ctx.physics.moveBody(player.position, player.velocity, dt, { radius: player.radius, height: player.height, step: pose.step ?? 0.45 });
    player.onGround = res.onGround;
    if (wasAir && res.onGround) {
      landDip = Math.min(0.22, -fall * 0.02);
      if (fall < -11) player.takeDamage((-fall - 11) * 9, { from: null });
    }
    const edge = ctx.map?.bounds?.max ?? 99;
    player.position.x = Math.max(-edge, Math.min(edge, player.position.x));
    player.position.z = Math.max(-edge, Math.min(edge, player.position.z));

    const ground = Math.hypot(player.velocity.x, player.velocity.z);
    bob += player.prone ? dt * 3.2 * Math.min(1, ground) : dt * (player.sprinting ? 11 : 8) * Math.min(1, ground / 3); // crawling: one pull after the other
    bobAmount = damp(bobAmount, player.onGround ? Math.min(1, player.prone ? ground * 1.1 : ground / 5) * (aiming ? 0.2 : 1) : 0, 8, dt);
    lean = damp(lean, -r * 0.012, 6, dt);

    sinceHit += dt;
    protect = Math.max(0, protect - dt);
    if (sinceHit > 6 && player.health < 100) player.health = Math.min(100, player.health + 18 * dt);

    const fov = aiming ? ctx.weapons.playerState.aimFov || 50 : player.sprinting ? BASE_FOV + 5 : BASE_FOV;
    camera.fov = damp(camera.fov, fov, 14, dt);
    eyeHeight = damp(eyeHeight, pose.eye, pose === PRONE || eyeHeight < CROUCH.eye - 0.1 ? 7 : 12, dt); // down and up from the ground takes longer
  }

  function placeCamera(dt) {
    const p = player.position;
    // Steps are taken at once by the body and eased by the camera.
    smoothY = Math.abs(smoothY - p.y) > 1 || !player.onGround ? p.y : damp(smoothY, p.y, 16, dt);
    landDip = damp(landDip, 0, 9, dt);
    const by = Math.sin(bob * 2) * 0.028 * bobAmount;
    const bx = Math.cos(bob) * 0.022 * bobAmount;
    const k = shake * shake;
    const n = (f, o) => Math.sin(time * f + o) * Math.sin(time * f * 0.63 + o * 2.1);
    camera.position.set(p.x + Math.cos(player.yaw) * bx, smoothY + eyeHeight + by - landDip, p.z - Math.sin(player.yaw) * bx);
    if (player.vehicle) player.vehicle.camera(camera.position);
    euler.set(player.pitch + n(41, 0) * k * 0.05, player.yaw + n(37, 2) * k * 0.05,
      lean + n(33, 4) * k * 0.06 + (player.alive ? 0 : Math.min(1, deadFor * 2) * 0.9));
    camera.quaternion.setFromEuler(euler);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    if (player.vehicle) player.eye.copy(camera.position); else player.eye.set(p.x, p.y + (player.alive ? eyeHeight : 0.3), p.z);
    object3D.position.copy(p);
    object3D.rotation.y = player.yaw;
  }

  return player;
}
