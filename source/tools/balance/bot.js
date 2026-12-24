// Runs in the page. Plays one whole mission with a bot player and returns the result.
window.playOne = ({battle = 'mokra', side, difficulty, react, err, cap = 1500}) => {
  const att = () => window.game.attacker || 'germany';
  const g = window.game, T = g.THREE, P = g.player, dt = 1/30;
  let res = null; const ev = []; let deaths = 0, kills = 0, peak = 0, t = 0;
  const own = {n:0};
  window.H ??= (() => { const h = {}; g.events.on('game:end', d => h.end?.(d)); g.events.on('mission:message', d => h.msg?.(d)); g.events.on('actor:killed', d => h.kill?.(d)); return h; })();
  H.end = d => res = d; H.msg = d => ev.push(Math.round(t) + ' ' + d.title);
  H.kill = ({actor, by}) => { if (actor === P) deaths++; else if (by === P) kills++; if (actor.side === side) own.n++; };
  g.events.emit('game:start', {side, difficulty, battle});
  const gauss = () => Math.sqrt(-2*Math.log(1-Math.random()))*Math.cos(6.283*Math.random());
  let target = null, seen = 0, ex = 0, ey = 0, path = null, pathT = 0, look = 0, goalKey = '', goal = null, shotT = 0;
  const o = new T.Vector3(), d = new T.Vector3();
  const sees = a => { o.copy(P.eye); d.set(a.position.x, a.position.y + (a.prone ? .3 : a.crouching ? .9 : 1.35), a.position.z).sub(o); const l = d.length(); if (l > 90) return false; d.divideScalar(l); const h = g.map.raycast(o, d, l); return !h || h.distance > l - .3; };
  const I = g.input, set = (k, on) => { if (I.isDown(k) !== on) I.simulate(k, on); };
  const start = performance.now(); let steps = 0;
  while (!res && t < cap) {
    const c = g.missions.current;
    if (P.alive) {
      if ((look -= dt) <= 0) { look = .2;
        const en = g.ai.actors.filter(a => a.alive && a.side !== side && sees(a)).sort((a,b) => a.position.distanceTo(P.position) - b.position.distanceTo(P.position));
        if (!en.includes(target)) { target = en[0] || null; seen = 0; }
      }
      const all = c.zones.every(z => z.owner === att()); let zi = c.zones.findIndex(z => z.owner !== att()); if (all) zi = c.zones.length - 1;
      if ((c.phase === 'counterattack' && !all) || c.phase === 'retake' || (side !== att() && c.phase === 'lull')) zi = Math.max(0, zi - 1);
      const errand = c.objectives.find(o => o.active && ['supply', 'phone', 'wounded'].includes(o.kind)); // does the small orders too
      const key = errand ? errand.id : zi + c.phase;
      const Z = c.zones[zi];
      if (key !== goalKey) { goalKey = key; const a = Math.random()*6.28; goal = new T.Vector3(Z.position.x + Math.cos(a)*5, Z.position.y, Z.position.z + Math.sin(a)*5); if (errand) goal.copy(errand.position); path = null; }
      let dist = Math.hypot(goal.x - P.position.x, goal.z - P.position.z), move = false;
      if (target) { seen += dt;
        const dx = target.position.x - P.eye.x, dy = target.position.y + (target.prone ? .25 : target.crouching ? .75 : 1.15) - P.eye.y, dz = target.position.z - P.eye.z;
        const yaw = Math.atan2(-dx, -dz) + ex, pit = Math.atan2(dy, Math.hypot(dx, dz)) + ey;
        let dy2 = Math.atan2(Math.sin(yaw - P.yaw), Math.cos(yaw - P.yaw)); const m = 3.5*dt;
        P.yaw += Math.max(-m, Math.min(m, dy2)); P.pitch += Math.max(-m, Math.min(m, pit - P.pitch));
        set('aim', true); const w = g.weapons.playerState;
        shotT -= dt; let fire = false;
        if (seen > react && Math.abs(dy2) < .02 && shotT <= 0 && w.ammo > 0 && !w.reloading) { fire = true; shotT = .35 + react*.5; const e = err*Math.PI/180; ex = gauss()*e; ey = gauss()*e; }
        set('fire', fire);
      } else {
        set('fire', false); set('aim', false);
        const w = g.weapons.playerState; if (w.ammo < w.magSize && !w.reloading && w.reserve > 0) { I.simulate('reload', false); I.simulate('reload', true); }
        move = dist > 1.5;
      }
      // Do not stand and shoot from far away for ever: attackers keep moving between shots.
      if (target && dist > 12 && (steps % 120) < 50) move = true;
      if (move) { if (!path || (pathT -= dt) <= 0) { path = g.map.findPath(P.position, goal) || [goal.clone()]; pathT = 3; }
        while (path.length > 1 && Math.hypot(path[0].x - P.position.x, path[0].z - P.position.z) < 1) path.shift();
        const w = path[0]; const want = Math.atan2(-(w.x - P.position.x), -(w.z - P.position.z));
        const rel = Math.atan2(Math.sin(want - P.yaw), Math.cos(want - P.yaw));
        if (!target) { const m = 5*dt; P.yaw += Math.max(-m, Math.min(m, rel)); P.pitch *= .9; }
        set('forward', Math.abs(rel) < 1.2); set('back', Math.abs(rel) > 2); set('left', rel > .4 && rel < 2.7); set('right', rel < -.4 && rel > -2.7); set('sprint', !target && dist > 15);
      } else for (const k of ['forward','back','left','right','sprint']) set(k, false);
      if (P.crouching !== (!move && !!target)) { I.simulate('crouch', false); I.simulate('crouch', true); }
    } else { path = null; target = null; for (const k of ['fire','aim','forward']) set(k, false); }
    g.step(dt); t += dt; steps++;
    if (steps % 30 === 0) peak = Math.max(peak, g.ai.actors.filter(a => a.alive).length);
  }
  const c = g.missions.current;
  return { battle, side, difficulty, won: res?.won ?? null, reason: res?.reason, t: Math.round(t), kills, deaths, lost: own.n, tickets: c?.tickets, front: c?.zones.filter(z => z.owner === att()).length, peak, ev, wall: Math.round((performance.now() - start)/1000) };
};
