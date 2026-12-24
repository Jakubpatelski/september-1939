// Rain, snow and night. A battle asks for them in the MOOD of its layout:
//   weather: { rain: 0..1, snow: 0..1, wind: [x, z], line, falling }
//   night: { flares, until, ...light }   see README.md
// Without these keys nothing here is drawn. Looks are drawn from `state`; what soldiers can see comes from seen(actor).
import { topPicture } from './top.js';
import { createFalling } from './falling.js';
import { createLamps } from './lamps.js';
import { createFlares } from './flares.js';

const MORNING_TAKES = 75; // seconds

export function create(ctx) {
  const { events } = ctx, falling = createFalling(ctx), lamps = createLamps(ctx), flares = createFlares(ctx, lamps);
  const fired = new WeakMap(); // when each soldier last gave himself away with a shot
  const state = { rain: 0, snow: 0, flakes: 0, line: undefined, night: null, dark: 0, time: 0 };
  let map = null, sound = null, listen = 0, roof = 0, told = 0;

  events.on('weapon:fired', ({ shooter }) => { if (state.night) fired.set(shooter, state.time); });
  events.on('game:quit', stop);

  function stop() {
    state.rain = state.snow = state.flakes = state.dark = 0; state.night = null;
    sound?.stop(); sound = null; flares.reset(null); lamps.clear(); falling.set(0, 0);
    ctx.gfx?.setWeather(0, 0, 0); ctx.environment?.setFlare(null);
  }

  function reset() {
    stop();
    const mood = ctx.environment?.mood?.own || {}, { rain = 0, snow = 0, wind = [1.2, 0.5], line, falling: flakes = snow } = mood.weather || {};
    Object.assign(state, { rain, snow, line, flakes, night: mood.night || null, time: 0 });
    ctx.environment?.turn(state.night ? 1 : 0); state.dark = ctx.environment?.night || 0;
    if (state.night) { flares.reset(state.night); told = 16; }
    if (state.rain || state.snow) {
      if (map !== ctx.map && ctx.map?.root) { map = ctx.map; map.top ||= topPicture(ctx.renderer, map.root, map.bounds.max + 12); }
      falling.set(rain, flakes, wind, map?.top);
    }
    if (state.rain) sound = ctx.fx?.loop?.('rain', null, { gain: state.rain });
    ctx.gfx?.setWeather(rain, snow, 0, line);
  }

  // The places taken so far decide when the morning comes. A battle continued from a later place starts in the light it had there.
  function morning(dt) {
    const { until } = state.night; if (until === undefined) return;
    const taken = (ctx.missions?.current?.objectives || []).filter((o) => o.done).length;
    if (taken < until || state.dark <= 0) return;
    state.dark = state.time < 3 ? 0 : Math.max(0, state.dark - dt / MORNING_TAKES);
    ctx.environment.turn(state.dark);
  }

  function update(dt) {
    state.time += dt;
    if (state.night) {
      morning(dt); flares.update(dt, state.dark, ctx.state === 'playing');
      if (told > 0 && (told -= dt) <= 0 && state.dark > 0.5) events.emit('mission:message', { title: 'Darkness hides you', text: 'They see you late at night. A flare overhead or your own shots give you away.', tone: 'info' });
    }
    if (state.rain || state.snow) {
      ctx.gfx?.setWeather(state.rain, state.snow, state.time, state.line); falling.update(state.time, flares.burning);
      if (sound && (listen -= dt) <= 0) { // softer and duller under a roof
        listen = 0.3; const up = ctx.map?.raycast?.(ctx.camera.position, new ctx.THREE.Vector3(0, 1, 0), 14);
        const now = up ? 0.42 : 1; if (now !== roof) sound.setGain?.(state.rain * (roof = now));
      }
    }
    lamps.update();
  }

  /** How far away this person can be made out, as a share of the distance on a clear day. The same on every computer: nothing here depends on what is drawn. */
  function seen(actor) {
    let k = (1 - 0.3 * state.rain) * (1 - 0.4 * state.flakes);
    if (state.dark > 0) {
      let light = flares.on(actor.position);
      if (state.time - (fired.get(actor) ?? -9) < 1.6) light = Math.max(light, 0.75);
      for (const [x, z, size = 1] of state.night.fires || []) if (Math.hypot(actor.position.x - x, actor.position.z - z) < 9 * size) light = Math.max(light, 0.8);
      const min = 0.34; k *= 1 - state.dark * (1 - min) * (1 - light);
    }
    return k;
  }

  return { state, reset, update, seen, flares };
}
