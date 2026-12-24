// Small life in a face: eyes that blink and wander, a jaw that drops with effort, pain and shouting.
// bones: jaw, lids, brows, left eye, right eye. All of them hang on the head bone.
const rnd = (a, b) => a + Math.random() * (b - a), ease = (from, to, k) => from + (to - from) * k;

export function createFace([jaw, lids, brows, eyeL, eyeR], seed = 0) {
  const browY = brows.position.y, last = Math.random(); // how he will look once he is dead
  let t = seed * 0.37, blinkAt = t + rnd(0.5, 4), lookAt = 0, yaw = 0, pitch = 0, toYaw = 0, toPitch = 0, open = 0, shut = 0, down = 0, shout = 0, hurt = 0;
  return {
    shout(seconds = 0.8) { shout = seconds; }, hurt(seconds = 0.7) { hurt = seconds; },
    // state: { dead, aim, moving, fire }
    update(dt, state) {
      t += dt; shout = Math.max(0, shout - dt); hurt = Math.max(0, hurt - dt);
      let lid = 0;
      if (state.dead) { lid = last < 0.55 ? 0.95 : 0.35; toYaw = last - 0.5; toPitch = 0.12; }
      else {
        const b = t - blinkAt; if (b > 0) lid = b < 0.07 ? b / 0.07 : b < 0.19 ? 1 - (b - 0.07) / 0.12 : 0;
        if (b > 0.19) blinkAt = t + (Math.random() < 0.15 ? 0.12 : rnd(1.6, 5.5));
        if (t > lookAt) { lookAt = t + rnd(0.5, 2.6); const far = Math.random() < 0.3 ? 0.42 : 0.14; toYaw = state.aim ? 0 : rnd(-far, far); toPitch = state.aim ? 0 : rnd(-0.08, 0.10); }
        if (state.aim) lid = Math.max(lid, 0.24); if (state.fire) lid = Math.max(lid, 0.55); if (hurt) lid = Math.max(lid, 0.75);
      }
      const quick = 1 - Math.exp(-dt * 32), slow = 1 - Math.exp(-dt * 7);
      yaw = ease(yaw, toYaw, quick); pitch = ease(pitch, toPitch, quick);
      const mouth = state.dead ? 0.16 + last * 0.12 : hurt ? 0.24 : shout ? 0.13 + 0.12 * Math.abs(Math.sin(t * 13)) : state.aim ? 0.022 * last : state.moving ? 0.075 + 0.03 * Math.sin(t * 7) : 0.004;
      open = ease(open, mouth, hurt || shout ? 1 - Math.exp(-dt * 20) : slow); down = ease(down, state.dead ? 0 : hurt ? 0.0032 : state.aim ? 0.0034 : state.moving ? 0.0018 : 0, slow);
      shut = ease(shut, lid, 1 - Math.exp(-dt * 60));
      jaw.rotation.x = -open; lids.rotation.x = -shut * 0.54 + pitch * 0.35; brows.position.y = browY - down;
      eyeL.rotation.set(pitch, yaw, 0); eyeR.rotation.set(pitch, yaw, 0);
    },
  };
}
