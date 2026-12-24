import * as S from './synth.js';

const MAX_VOICES = 44, SPEED_OF_SOUND = 343;

// vol: loudness at the source. ref: metres at which it has dropped to half. n: variants, so repeats don't sound stamped out.
const def = (make, vol, ref, n = 1, extra = {}) => ({ make, vol, ref, n, jitter: 0.05, reverb: 0.2, ...extra });
const gun = (o, vol = 1, ref = 26) => def((i) => S.gunshot({ ...o, seed: o.seed + i * 97 }), vol, ref, 3, { reverb: 0.4, jitter: 0.04, far: o.far });

const RIFLE = { crack: 1.1, body: 1, boom: 1, bodyTau: 0.055, bright: 7600, boomHz: 58, tail: 0.6, length: 1.3, far: 'far_rifle' };
const SMG = { crack: 0.45, body: 1, boom: 0.8, bodyTau: 0.032, bright: 4300, boomHz: 88, tail: 0.32, length: 0.7, far: 'far_light' };
const MG = { crack: 1, body: 1, boom: 0.95, bodyTau: 0.04, bright: 7000, boomHz: 70, tail: 0.42, length: 0.85, far: 'far_rifle' };
const PISTOL = { crack: 0.7, body: 1, boom: 0.6, bodyTau: 0.028, bright: 6000, boomHz: 105, tail: 0.34, length: 0.75, far: 'far_light' };

export const SOUNDS = {
  kar98k: gun({ ...RIFLE, seed: 101 }),
  wz29: gun({ ...RIFLE, seed: 202, boomHz: 63, bright: 8200, bodyTau: 0.05 }),
  kar98k_scope: gun({ ...RIFLE, seed: 111, crack: 1.25, boom: 1.25, boomHz: 52, bodyTau: 0.064, tail: 0.75 }, 1.05, 28),
  wz29_scope: gun({ ...RIFLE, seed: 212, crack: 1.3, boom: 1.2, boomHz: 56, bright: 8400, bodyTau: 0.06, tail: 0.75 }, 1.05, 28),
  mp38: gun({ ...SMG, seed: 303 }, 0.78, 18),
  mors: gun({ ...SMG, seed: 404, boomHz: 80, bright: 4800, bodyTau: 0.036 }, 0.8, 18),
  mg34: gun({ ...MG, seed: 505, bright: 7800, bodyTau: 0.034 }, 0.92, 28),
  wz28: gun({ ...MG, seed: 606, boomHz: 62, bodyTau: 0.05 }, 0.95, 28),
  p08: gun({ ...PISTOL, seed: 707, boomHz: 115, bright: 7000 }, 0.72, 16),
  vis35: gun({ ...PISTOL, seed: 808 }, 0.74, 16),
  cannon: def((i) => S.explosion({ seed: 900 + i, size: 0.7, length: 2.4 }), 1, 50, 2, { far: 'far_explosion', reverb: 0.5 }),
  far_rifle: def((i) => S.distantShot({ seed: 40 + i, low: 950 }), 0.9, 40, 4, { reverb: 0.5 }),
  far_light: def((i) => S.distantShot({ seed: 60 + i, low: 640, length: 0.9 }), 0.7, 30, 3, { reverb: 0.5 }),
  explosion: def((i) => S.explosion({ seed: 10 + i }), 1.15, 42, 3, { far: 'far_explosion', reverb: 0.5 }),
  far_explosion: def((i) => S.distantExplosion({ seed: 20 + i }), 1, 90, 3, { reverb: 0.4 }),
  bolt: def((i) => S.bolt(30 + i), 0.42, 4, 2),
  empty: def((i) => S.dryClick(33 + i), 0.4, 3, 1),
  reload_start: def((i) => S.reloadStart(35 + i), 0.38, 4, 2),
  mag_out: def((i) => S.magOut(37 + i), 0.42, 4, 2),
  mag_in: def((i) => S.magIn(39 + i), 0.45, 4, 2),
  round_in: def((i) => S.roundIn(41 + i), 0.36, 4, 4, { jitter: 0.08 }),
  belt_in: def((i) => S.beltIn(43 + i), 0.45, 5, 1),
  charge: def((i) => S.charge(45 + i), 0.45, 4, 2),
  ammo_pickup: def((i) => S.ammoPickup(80 + i), 0.55, 4, 3),
  gun_pickup: def((i) => S.gunPickup(84 + i), 0.6, 4, 2),
  pin: def((i) => S.pin(47 + i), 0.4, 4, 1),
  bounce: def((i) => S.bounce(48 + i), 0.45, 5, 3, { jitter: 0.12 }),
  casing: def((i) => S.casing(43 + i), 0.14, 2, 3, { jitter: 0.12 }),
  ricochet: def((i) => S.ricochet(46 + i), 0.4, 9, 4, { jitter: 0.12, reverb: 0.4 }),
  whizz: def((i) => S.whizz(50 + i), 0.75, 4, 4, { jitter: 0.12, reverb: 0.05 }),
  throw: def((i) => S.throwWhoosh(55 + i), 0.4, 4, 2),
  body_fall: def((i) => S.bodyFall(57 + i), 0.5, 5, 3),
  hurt: def((i) => S.impact('flesh', 160 + i), 0.8, 5, 2),
  heartbeat: def(() => S.heartbeat(), 0.6, 1, 1, { jitter: 0, reverb: 0 }),
  ear_ring: def(() => S.earRing(), 0.22, 1, 1, { jitter: 0, reverb: 0, bus: 'ui' }),
  ui_click: def((i) => S.uiClick(70 + i), 0.5, 1, 1, { bus: 'ui', reverb: 0 }),
  hit_tick: def((i) => S.hitTick(90 + i), 0.34, 1, 2, { bus: 'ui', reverb: 0, jitter: 0.06 }),
  hit_head: def((i) => S.headTick(93 + i), 0.36, 1, 2, { bus: 'ui', reverb: 0, jitter: 0.04 }),
  hit_kill: def((i) => S.killThud(96 + i), 0.5, 1, 2, { bus: 'ui', reverb: 0, jitter: 0.05 }),
  objective: def(() => S.objective(), 0.6, 1, 1, { bus: 'ui', jitter: 0 }),
  wind: def(() => S.windLoop(), 0.5, 1, 1, { reverb: 0, jitter: 0 }),
  rain: def(() => S.rainLoop(), 0.62, 1, 1, { reverb: 0, jitter: 0 }),
  flare: def(() => S.flarePop(), 0.8, 60, 1, { reverb: 0.5 }),
  front: def(() => S.frontLoop(), 0.8, 1, 1, { reverb: 0, jitter: 0 }),
  fire: def(() => S.fireLoop(), 0.6, 5, 1, { reverb: 0.05 }),
  engine: def(() => S.engineLoop(), 1, 12, 1, { reverb: 0.15 }),
  plane: def(() => S.planeLoop(), 0.7, 130, 1, { reverb: 0.3 }),
};
for (const s of S.STEP_SURFACES) SOUNDS['step_' + s] = def((i) => S.footstep(s, 500 + i * 7 + s.length), 0.3, 4, 4, { jitter: 0.09, reverb: 0.06 });
for (const s of ['dirt', 'stone', 'wood', 'metal', 'glass', 'flesh', 'water']) SOUNDS['impact_' + s] = def((i) => S.impact(s, 130 + i * 11 + s.length), 0.55, 7, 3, { jitter: 0.1 });

// Recorded, not synthesised: see shouts.js.
const SHOUT = { vol: 1.1, ref: 12, n: 1, jitter: 0, reverb: 0.35 };

const ALIASES = {
  gunshot: 'kar98k', shot: 'kar98k', rifle: 'kar98k', smg: 'mp38', mg: 'mg34', pistol: 'p08', grenade: 'explosion',
  reload: 'charge', dry: 'empty', dryfire: 'empty', footstep: 'step_dirt', step: 'step_dirt', impact: 'impact_dirt', hit: 'impact_flesh',
  click: 'ui_click', ui: 'ui_click', hover: 'ui_click', select: 'ui_click', capture: 'objective', victory: 'objective', tank: 'engine', death: 'body_fall', whoosh: 'throw',
};
export const soundName = (n) => (SOUNDS[n] ? n : ALIASES[n]);

// ctx gives the camera (the listener). Nothing throws if the browser has no Web Audio.
export function createAudio(ctx) {
  const AC = globalThis.AudioContext || globalThis.webkitAudioContext;
  const buffers = new Map(), voices = new Set(), loops = new Set();
  const ear = new ctx.THREE.Vector3(), fwd = new ctx.THREE.Vector3(), up = new ctx.THREE.Vector3(), tmp = new ctx.THREE.Vector3();
  let broken = false, ac = null, master, world, ui, muffle, send, volume = 0.8, ducked = 1, muffled = 0;

  function init() {
    if (ac || !AC || broken) return;
    ac = new AC({ latencyHint: 'interactive' });
    master = ac.createGain(); master.gain.value = volume;
    const comp = ac.createDynamicsCompressor();
    comp.threshold.value = -14; comp.ratio.value = 5; comp.attack.value = 0.002; comp.release.value = 0.16; comp.knee.value = 10;
    comp.connect(master).connect(ac.destination);
    ui = ac.createGain(); ui.connect(comp);
    world = ac.createGain(); world.gain.value = ducked;
    muffle = ac.createBiquadFilter(); muffle.type = 'lowpass'; muffle.frequency.value = 20000;
    world.connect(muffle).connect(comp);
    send = ac.createConvolver();
    send.buffer = toBuffer(echo().map((c) => atRate(c, ac.sampleRate)), ac.sampleRate); send.connect(world);
    // Browsers load their 3D hearing data on first use; ask for it now, or the first nearby shots have no direction.
    const warm = ac.createPanner(); warm.panningModel = 'HRTF'; warm.connect(world);
  }

  function toBuffer(channels, sampleRate = S.SAMPLE_RATE) {
    const b = new AudioBuffer({ length: channels[0].length, numberOfChannels: channels.length, sampleRate });
    channels.forEach((c, i) => b.copyToChannel(c, i));
    return b;
  }
  let echoBuffer = null;
  const echo = () => (echoBuffer ??= [3, 4].map((seed) => S.impulseResponse(1.9, seed)));

  // Sources resample on playback, but a convolver only accepts a buffer at the device's own rate (often 48000).
  function atRate(samples, rate) {
    if (rate === S.SAMPLE_RATE) return samples;
    const k = S.SAMPLE_RATE / rate, out = new Float32Array(Math.floor(samples.length / k));
    for (let i = 0; i < out.length; i++) { const x = i * k, j = Math.floor(x), f = x - j; out[i] = samples[j] * (1 - f) + (samples[j + 1] ?? 0) * f; }
    return out;
  }

  function buffer(name, variant) {
    const key = name + variant;
    let b = buffers.get(key);
    if (!b) {
      b = toBuffer([SOUNDS[name].make(variant)]);
      buffers.set(key, b);
    }
    return b;
  }

  // Runs behind the loading screen: a gunshot takes several milliseconds to build, too long to do mid-fight.
  // Needs no AudioContext, so it doesn't wait for the first click. Pauses now and then so the page can paint.
  async function prepare() {
    if (!AC) return;
    echo();
    let t = performance.now();
    for (const name of Object.keys(SOUNDS)) for (let i = 0; i < SOUNDS[name].n; i++) {
      buffer(name, i);
      if (performance.now() - t > 50) { await new Promise((done) => setTimeout(done)); t = performance.now(); }
    }
  }

  // Sound is never worth stopping the game for: on any error, log it once and play on in silence.
  const safe = (fn) => (...args) => {
    if (broken) return undefined;
    try { return fn(...args); } catch (err) { return fail(err); }
  };
  function fail(err) {
    if (broken) return;
    broken = true;
    console.warn('[fx] sound is off:', err);
    const old = ac;
    ac = null; voices.clear(); loops.clear();
    try { old?.close?.()?.catch?.(() => {}); } catch { /* already gone */ }
  }

  const unlock = safe(() => {
    init();
    if (ac?.state === 'suspended') ac.resume().catch(() => {});
  });
  // Browsers keep audio off until the person clicks or presses a key.
  for (const e of ['pointerdown', 'keydown', 'touchend']) globalThis.addEventListener?.(e, unlock, { capture: true, passive: true });

  const place = (p, v) => {
    if (p.positionX) { p.positionX.value = v.x; p.positionY.value = v.y; p.positionZ.value = v.z; } else p.setPosition(v.x, v.y, v.z);
  };
  const falloff = (d, ref) => ref / (ref + Math.max(0, d - 1));

  function voice(name, position, { gain = 1, rate = 1, delay = 0, loop = false, recording = null } = {}) {
    const s = recording ? SHOUT : SOUNDS[name], d = position ? ear.distanceTo(position) : 0;
    const g = s.vol * gain * (position ? falloff(d, s.ref) : 1);
    if (!loop && g < 0.006) return null;
    if (!loop && voices.size >= MAX_VOICES) {
      let quiet = null;
      for (const v of voices) if (v.s !== SHOUT && (!quiet || v.g < quiet.g)) quiet = v; // words are never cut off by noise
      if (!quiet || quiet.g >= g && !recording) return null;
      voices.delete(quiet); quiet.src.stop();
    }
    const src = ac.createBufferSource();
    src.buffer = recording || buffer(name, Math.floor(Math.random() * s.n)); src.loop = loop;
    src.playbackRate.value = rate * (1 + (Math.random() * 2 - 1) * s.jitter);
    const out = ac.createGain(); out.gain.value = g;
    const v = { src, out, g, s, gain };
    let tail = src;
    if (position) {
      v.air = ac.createBiquadFilter(); v.air.type = 'lowpass'; v.air.frequency.value = airCutoff(d);
      v.pan = ac.createPanner(); v.pan.rolloffFactor = 0; v.pan.panningModel = d < 35 ? 'HRTF' : 'equalpower';
      place(v.pan, position);
      src.connect(v.air); tail = v.air;
      tail.connect(out).connect(v.pan).connect(s.bus === 'ui' ? ui : world);
    } else tail.connect(out).connect(s.bus === 'ui' ? ui : world);
    if (s.reverb) { v.wet = ac.createGain(); v.wet.gain.value = s.reverb * (0.5 + Math.min(1, d / 80)); out.connect(v.wet).connect(send); }
    src.onended = () => { voices.delete(v); for (const n of [src, v.air, out, v.pan, v.wet]) n?.disconnect(); };
    if (!loop) voices.add(v);
    src.start(ac.currentTime + delay + (position && !loop ? d / SPEED_OF_SOUND : 0));
    return v;
  }
  const airCutoff = (d) => Math.max(700, 19000 * Math.exp(-d / 75));

  return {
    unlock,
    prepare: () => prepare().catch(fail),
    get context() { return ac; },
    get voiceCount() { return voices.size; },
    get listener() { return ear; },

    play: safe((name, position, opts = {}) => {
      name = soundName(name);
      if (!name || !ac || ac.state !== 'running') return;
      const s = SOUNDS[name], gain = opts.gain ?? 1;
      if (!s.far || !position) return void voice(name, position, opts);
      // Far away you hear the field answer more than the gun itself.
      const k = Math.min(1, Math.max(0, (ear.distanceTo(position) - 35) / 90)), m = k * k * (3 - 2 * k);
      if (m < 0.98) voice(name, position, { ...opts, gain: gain * Math.sqrt(1 - m) });
      if (m > 0.02) voice(s.far, position, { ...opts, gain: gain * Math.sqrt(m) });
    }),

    shout: safe((recording, position, { rate = 1, gain = 1 } = {}) => {
      if (!ac || ac.state !== 'running') return null;
      const v = voice(null, position, { recording, rate, gain });
      return v && { stop(fade = 0.1) { if (ac) { v.out.gain.setTargetAtTime(0, ac.currentTime, fade / 3); v.src.stop(ac.currentTime + fade * 2); } } };
    }),

    // Unpacks { name: base64 mp3 } into functions that cut out a piece: (start, seconds) -> AudioBuffer.
    async decode(files) {
      const Offline = globalThis.OfflineAudioContext || globalThis.webkitOfflineAudioContext, out = {};
      if (!Offline) throw new Error('no Web Audio');
      const reader = new Offline(1, 1, S.SAMPLE_RATE); // works before the first click
      for (const [name, text] of Object.entries(files)) {
        const bytes = Uint8Array.from(atob(text), (c) => c.charCodeAt(0));
        const whole = await new Promise((done, failed) => { reader.decodeAudioData(bytes.buffer, done, failed)?.catch?.(failed); });
        const data = whole.getChannelData(0), rate = whole.sampleRate;
        out[name] = (start, seconds) => toBuffer([data.slice(Math.floor(start * rate), Math.ceil((start + seconds) * rate))], rate);
      }
      return out;
    },

    // Follows `target` (Object3D, Vector3, or null for a sound without a place) until stop().
    loop(name, target, opts = {}) {
      const h = { name: soundName(name), target, opts, voice: null, dead: false, stop(fade = 0.4) {
        h.dead = true; loops.delete(h);
        if (h.voice && ac) { h.voice.out.gain.setTargetAtTime(0, ac.currentTime, fade / 3); h.voice.src.stop(ac.currentTime + fade * 2); }
      }, setGain(g) { opts.gain = g; if (ac && h.voice && !h.target) h.voice.out.gain.setTargetAtTime(h.voice.s.vol * g, ac.currentTime, 0.25); // loops without a place
      }, setRate(r) { opts.rate = r; if (ac) h.voice?.src.playbackRate.setTargetAtTime(r, ac.currentTime, 0.15); } };
      if (h.name) loops.add(h);
      return h;
    },

    duck: safe((level) => { ducked = level; if (ac) world.gain.setTargetAtTime(level, ac.currentTime, 0.08); }),
    muffle(amount) { muffled = Math.max(muffled, amount); },
    setVolume: safe((v) => { volume = Math.min(1, Math.max(0, v)); if (ac) master.gain.setTargetAtTime(volume, ac.currentTime, 0.03); }),

    update: safe((dt) => {
      ctx.camera.updateWorldMatrix(true, false);
      ear.setFromMatrixPosition(ctx.camera.matrixWorld);
      if (!ac) return;
      const e = ctx.camera.matrixWorld.elements, l = ac.listener;
      fwd.set(-e[8], -e[9], -e[10]).normalize(); up.set(e[4], e[5], e[6]).normalize();
      if (l.positionX) {
        l.positionX.value = ear.x; l.positionY.value = ear.y; l.positionZ.value = ear.z;
        l.forwardX.value = fwd.x; l.forwardY.value = fwd.y; l.forwardZ.value = fwd.z;
        l.upX.value = up.x; l.upY.value = up.y; l.upZ.value = up.z;
      } else { l.setPosition(ear.x, ear.y, ear.z); l.setOrientation(fwd.x, fwd.y, fwd.z, up.x, up.y, up.z); }
      muffled = Math.max(0, muffled - dt / 3.5);
      muffle.frequency.setTargetAtTime(20000 * Math.pow(0.02, muffled), ac.currentTime, 0.05);
      if (ac.state !== 'running') return;
      for (const h of loops) {
        const at = h.target ? (h.target.isObject3D ? h.target.getWorldPosition(tmp) : tmp.copy(h.target)) : null;
        h.voice ??= voice(h.name, at, { ...h.opts, loop: true });
        if (!at || !h.voice) continue;
        const d = ear.distanceTo(at);
        place(h.voice.pan, at);
        h.voice.air.frequency.value = airCutoff(d);
        h.voice.out.gain.setTargetAtTime(h.voice.s.vol * (h.opts.gain ?? 1) * falloff(d, h.voice.s.ref), ac.currentTime, 0.05);
      }
    }),

    reset: safe(() => {
      for (const h of [...loops]) h.stop(0.1);
      for (const v of voices) v.src.stop();
      voices.clear(); muffled = 0;
    }),
  };
}
