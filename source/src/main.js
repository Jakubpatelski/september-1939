import * as THREE from 'three';
import { createEvents } from './core/events.js';
import { createInput } from './core/input.js';
import { createPhysics } from './core/physics.js';
import { createPlayer } from './core/player.js';
import { createEnvironment } from './core/environment.js';
import { createMouseHint } from './core/mousehint.js';
import { stubMap, stubUI } from './core/stubs.js';

// Creation order matters: see CONTRACT.md. The paths stay literal so the bundler can follow them.
const PARTS = {
  fx: () => import('./fx/index.js'),
  models: () => import('./models/index.js'),
  map: () => import('./map/index.js'),
  weather: () => import('./weather/index.js'),
  weapons: () => import('./weapons/index.js'),
  ai: () => import('./ai/index.js'),
  civilians: () => import('./civilians/index.js'),
  missions: () => import('./missions/index.js'),
  ui: () => import('./ui/index.js'),
  endings: () => import('./endings/index.js'),
  intro: () => import('./intro/index.js'),
};
const UPDATE_ORDER = ['map', 'weather', 'weapons', 'ai', 'civilians', 'missions', 'endings', 'models', 'fx'];

const query = new URLSearchParams(location.search);
const bootText = document.getElementById('boot-text');

async function boot() {
  const canvas = document.getElementById('view');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(75, innerWidth / innerHeight, 0.05, 600);
  scene.add(camera);

  const ctx = {
    THREE, scene, camera, renderer, events: createEvents(),
    side: 'poland', state: 'menu', difficulty: 'normal',
    settings: { sensitivity: 1, volume: 0.8, invertY: false, quality: 'high' },
  };
  window.game = ctx;
  ctx.input = createInput(ctx, canvas, { noLock: query.has('nolock') });
  ctx.physics = createPhysics(ctx);
  ctx.player = createPlayer(ctx);
  // The photo-scanned look. ?gfx=old turns it off; if it cannot load, the game uses the painted look.
  if (query.get('gfx') !== 'old') {
    try { ctx.gfx = await (await import('./gfx/index.js')).loadGraphics(ctx); } catch (err) { console.error('[gfx] not loaded:', err); }
  }
  const env = createEnvironment(ctx);
  const post = ctx.gfx?.createPost(env);
  const draw = post ? post.render : () => renderer.render(scene, camera);
  ctx.environment = env;
  const mouseHint = createMouseHint(ctx);

  const guard = (label, fn) => {
    try { return fn(); } catch (err) { report(label, err); }
  };
  const reported = new Map();
  function report(label, err) {
    const n = (reported.get(label) || 0) + 1;
    reported.set(label, n);
    if (n <= 3) console.error(`[${label}]`, err);
  }

  wireFlow(ctx, guard);

  const only = query.get('only')?.split(',');
  for (const [name, load] of Object.entries(PARTS)) {
    if (!only || only.includes(name)) {
      try {
        const mod = await load();
        ctx[name] = await mod.create(ctx);
      } catch (err) {
        console.error(`[part ${name}] not loaded:`, err);
      }
    }
    if (name === 'map') { ctx.map ||= stubMap(ctx); ctx.physics.refresh(); }
    if (name === 'ui') ctx.ui ||= stubUI(ctx);
  }

  let last = performance.now();
  let menuTime = 0;
  function step(dt) {
    const running = ctx.state === 'playing' || ctx.state === 'ended';
    if (running) {
      if (ctx.input.wasPressed('pause')) ctx.events.emit('game:pause');
      const held = (name) => ctx.endings?.holds?.(name); // the scene after a battle moves the camera and the cast itself
      if (!held('player')) guard('player', () => ctx.player.update(dt));
      for (const name of UPDATE_ORDER) if (ctx[name]?.update && !held(name)) guard(name, () => ctx[name].update(dt));
    } else if (ctx.state === 'menu' && ctx.intro?.active) {
      guard('intro', () => ctx.intro.update(dt)); // the film moves the camera itself
    } else if (ctx.state === 'menu') {
      menuTime += dt;
      const a = menuTime * 0.025 + 0.6;
      camera.position.set(Math.sin(a) * 62, 17 + Math.sin(a * 2) * 3, Math.cos(a) * 62);
      camera.lookAt(0, 3, 0);
    }
    if (ctx.ui?.update) guard('ui', () => ctx.ui.update(dt));
    env.update(dt);
    mouseHint.update(dt);
    canvas.style.cursor = ctx.state === 'playing' ? 'none' : '';
    ctx.input.endFrame();
  }
  function frame(now) {
    const real = (now - last) / 1000;
    last = now;
    step(Math.min(0.05, Math.max(0, real)));
    env.watch(real);
    draw();
  }
  // Tests stop the loop and step the clock themselves.
  ctx.step = (dt = 1 / 60, count = 1) => { for (let i = 0; i < count; i++) step(dt); };
  ctx.render = draw;
  ctx.setLoop = (on) => { last = performance.now(); renderer.setAnimationLoop(on ? frame : null); };

  step(0);
  // Build one soldier of each side now, so the first spawn does not cause a hitch.
  const warm = [];
  guard('models', () => { for (const side of ['poland', 'germany']) { const m = ctx.models?.soldier?.(side)?.object3D; if (m) warm.push(m); } });
  for (const m of warm) { m.position.set(0, -50, 0); scene.add(m); }
  renderer.compile(scene, camera);
  for (const m of warm) m.removeFromParent();
  if (!query.has('manual')) ctx.setLoop(true);
  if (!['auto', 'only', 'nointro'].some((k) => query.has(k))) guard('intro', () => ctx.intro?.open());
  document.getElementById('boot').classList.add('done');
  ctx.ready = true;

  const auto = query.get('auto');
  if (auto === 'poland' || auto === 'germany') {
    ctx.events.emit('game:start', { side: auto, difficulty: query.get('difficulty') || 'normal', battle: query.get('battle') || 'mokra' });
  }
}

function wireFlow(ctx, guard) {
  const { events, input, player } = ctx;
  const parts = Object.keys(PARTS);
  const resetAll = () => { for (const n of parts) if (ctx[n]?.reset) guard(n, () => ctx[n].reset()); };

  events.on('game:start', ({ side = 'poland', difficulty = 'normal', battle = 'mokra' }) => {
    ctx.battle = battle;
    if (ctx.map?.use && ctx.map.id !== battle) guard('map', () => ctx.map.use(battle));
    guard('models', () => ctx.models?.setLook?.(ctx.map?.look));
    guard('light', () => ctx.environment?.setMood(ctx.map?.mood));
    side = ctx.missions?.prepare?.(battle, side) || side;
    ctx.side = player.side = side;
    ctx.difficulty = difficulty;
    input.clear();
    resetAll();
    ctx.physics.refresh();
    ctx.state = 'playing';
    player.spawn();
    if (ctx.missions?.start) guard('missions', () => ctx.missions.start(side, difficulty));
    guard('civilians', () => ctx.civilians?.begin());
    input.lock();
  });
  events.on('game:pause', () => {
    if (ctx.state !== 'playing') return;
    ctx.state = 'paused';
    input.clear();
    input.unlock();
  });
  events.on('game:resume', () => {
    if (ctx.state !== 'paused') return;
    ctx.state = 'playing';
    input.clear();
    input.lock();
  });
  events.on('game:restart', () => events.emit('game:start', { side: ctx.side, difficulty: ctx.difficulty, battle: ctx.battle }));
  events.on('game:end', () => {
    ctx.state = 'ended';
    input.clear();
    input.unlock();
  });
  events.on('game:quit', () => {
    ctx.state = 'menu';
    input.clear();
    input.unlock();
    resetAll();
    player.showViewModel(false);
  });
}

boot().catch((err) => {
  console.error(err);
  bootText.textContent = 'The game could not start. It needs a desktop browser with WebGL 2 turned on.';
});
