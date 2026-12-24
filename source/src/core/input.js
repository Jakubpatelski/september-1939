// Keyboard, mouse and pointer lock. Ctrl is deliberately not bound: Ctrl+W would close the tab.
const KEYS = {
  KeyW: 'forward', ArrowUp: 'forward', KeyS: 'back', ArrowDown: 'back',
  KeyA: 'left', KeyD: 'right', ArrowLeft: 'turnLeft', ArrowRight: 'turnRight',
  ShiftLeft: 'sprint', ShiftRight: 'sprint', Space: 'jump', KeyC: 'crouch', KeyX: 'prone',
  KeyR: 'reload', Digit1: 'slot1', Digit2: 'slot2', KeyG: 'grenade',
  KeyE: 'use', KeyV: 'melee', KeyT: 'squad', KeyF: 'fire', KeyQ: 'aimToggle', KeyP: 'pause', Escape: 'pause',
};
const MOUSE = { 0: 'fire', 2: 'aim' };

export function createInput(ctx, canvas, { noLock = false } = {}) {
  const down = new Set();
  const pressed = new Set();
  const look = { x: 0, y: 0 };
  let locked = false;
  let free = noLock; // steer without pointer lock, for embeds that forbid it
  let failures = 0;
  let never = noLock; // this window will never allow a lock, so stop asking
  let turnDir = 0, turnHeld = 0;
  let outside = 0; // seconds the pointer has been out of the window
  let edgeX = 0, edgeY = 0; // without a lock the pointer stops at the window edge, so keep turning there
  const playing = () => ctx.state === 'playing';
  const active = () => playing() && (locked || free);

  let zoomed = false; // Q keeps the aim on without holding a button, for touchpads
  function press(action) {
    if (action === 'aimToggle') zoomed = !zoomed;
    if (action === 'aim' || action === 'sprint') zoomed = false;
    if (!down.has(action)) pressed.add(action);
    down.add(action);
  }

  addEventListener('keydown', (e) => {
    const action = KEYS[e.code];
    if (!action || !playing()) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    e.preventDefault();
    if (!e.repeat) press(action);
  });
  addEventListener('keyup', (e) => { const a = KEYS[e.code]; if (a) down.delete(a); });
  addEventListener('blur', () => {
    down.clear(); edgeX = edgeY = 0;
    // With a captured mouse, losing the capture pauses. Without one, pause once the window has really lost the focus.
    setTimeout(() => { if (free && !locked && playing() && !document.hasFocus()) ctx.events.emit('game:pause'); }, 200);
  });

  addEventListener('mousedown', (e) => {
    if (!playing()) return;
    if (!locked && !free) { if (e.target === canvas) lock(); return; }
    if (free && !never && !locked) lock();
    const a = MOUSE[e.button];
    if (a) { press(a); e.preventDefault(); }
  });
  addEventListener('mouseup', (e) => { const a = MOUSE[e.button]; if (a) down.delete(a); });
  addEventListener('contextmenu', (e) => { if (playing()) e.preventDefault(); });
  let lastWheel = 0, wheelSum = 0, wheelUsed = false;
  addEventListener('wheel', (e) => {
    if (!active() || !e.deltaY) return;
    // A touchpad sends a long stream of small steps. Count one deliberate scroll as one switch.
    const quiet = e.timeStamp - lastWheel > 250;
    lastWheel = e.timeStamp;
    if (quiet) { wheelSum = 0; wheelUsed = false; }
    wheelSum += e.deltaY * (e.deltaMode === 1 ? 33 : 1);
    if (wheelUsed || Math.abs(wheelSum) < 90) return;
    wheelUsed = true;
    pressed.add(wheelSum > 0 ? 'slot2' : 'slot1');
  }, { passive: true });
  addEventListener('mousemove', (e) => {
    if (!active()) return;
    // Some browsers report one huge delta right after locking.
    if (Math.abs(e.movementX) > 400 || Math.abs(e.movementY) > 400) return;
    look.x += e.movementX;
    look.y += e.movementY;
    outside = 0;
    edgeX = locked ? 0 : past(e.clientX, innerWidth);
    edgeY = locked ? 0 : past(e.clientY, innerHeight) * 0.4;
  });
  // How far into the outer band of the window the pointer is, from -1 to 1.
  function past(v, size) {
    const band = 0.2, t = Math.min(1, Math.max(0, v / size));
    const k = t < band ? t / band - 1 : t > 1 - band ? (t - 1) / band + 1 : 0;
    return k * Math.abs(k);
  }
  // Leaving sideways keeps turning, long enough for more than a full circle.
  document.addEventListener('mouseleave', (e) => {
    if (locked) return;
    outside = 1e-6;
    edgeX = e.clientX <= 2 ? -1 : e.clientX >= innerWidth - 2 ? 1 : 0;
    edgeY = 0;
  });

  async function lock() {
    if (never || locked) return;
    if (!canvas.requestPointerLock) { free = never = true; return; }
    try {
      await canvas.requestPointerLock();
    } catch (err) {
      refused(err);
    }
  }
  // Chrome refuses for about a second after Esc, and a later click retries.
  // Embedded previews refuse always: play on without a lock there.
  function refused(err) {
    failures++;
    if (/sandbox|not supported|permission/i.test(err?.message || '')) never = true;
    if (never || failures >= 2) free = true;
  }
  document.addEventListener('pointerlockerror', () => { if (self !== top) free = never = true; });
  document.addEventListener('pointerlockchange', () => {
    const was = locked;
    locked = document.pointerLockElement === canvas;
    if (locked) { failures = 0; free = noLock; edgeX = edgeY = 0; }
    if (was && !locked) {
      down.clear();
      if (playing()) ctx.events.emit('game:pause');
    }
  });

  ctx.events.on('player:respawn', () => { zoomed = false; look.x = look.y = 0; }); // the mouse may have moved while dead

  return {
    isDown: (a) => playing() && (down.has(a) || (a === 'aim' && zoomed)),
    wasPressed: (a) => playing() && pressed.has(a),
    lock,
    unlock() { if (document.pointerLockElement) document.exitPointerLock(); },
    get locked() { return locked || free; },
    get captured() { return locked; },
    get turning() { return free && !locked ? edgeX : 0; },
    takeLook(dt = 0) {
      const v = { x: look.x, y: look.y };
      const keys = (down.has('turnRight') ? 1 : 0) - (down.has('turnLeft') ? 1 : 0);
      // Start slowly, so a tap is a fine correction and holding is a fast turn.
      if (keys !== turnDir) { turnDir = keys; turnHeld = 0; }
      v.x += keys * 1150 * dt * Math.min(1, 0.2 + 0.8 * (turnHeld / 0.4));
      if (keys) turnHeld += dt;
      if (free && !locked) {
        if (outside && (outside += dt) > 3) edgeX = 0;
        v.x += edgeX * 1500 * dt;
        v.y += edgeY * 1500 * dt;
      }
      look.x = look.y = 0;
      return v;
    },
    endFrame() { pressed.clear(); },
    clear() { zoomed = false; down.clear(); pressed.clear(); look.x = look.y = edgeX = edgeY = 0; },
    // For automated play-throughs.
    simulate(action, on) { if (on) press(action); else down.delete(action); },
    simulateLook(x, y) { look.x += x; look.y += y; },
  };
}
