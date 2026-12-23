// Shown only while the window cannot capture the mouse: says how to turn, and lights the edge in use.
export function createMouseHint(ctx) {
  const box = document.createElement('div');
  box.style.cssText = 'position:fixed;inset:0;pointer-events:none;display:none;font:14px/1.4 system-ui,sans-serif;color:#e8e6d8';
  const edge = (side, mark) => {
    const d = document.createElement('div');
    d.textContent = mark;
    d.style.cssText = `position:absolute;top:50%;${side}:14px;transform:translateY(-50%);font-size:44px;opacity:.35;text-shadow:0 1px 4px #000`;
    box.append(d);
    return d;
  };
  const left = edge('left', '\u2039'), right = edge('right', '\u203a');
  const note = document.createElement('div');
  note.id = 'mouse-note'; // subtitles use it to sit above the note
  note.style.cssText = 'position:absolute;left:50%;bottom:24%;transform:translateX(-50%);width:min(400px,46vw);box-sizing:border-box;padding:9px 14px;background:rgba(20,25,22,.86);text-align:center';
  const TURN = 'Turn: move the mouse to the left or right edge, or hold \u2190 \u2192. Aiming is easier with the game open in its own browser tab.';
  const CLICK = 'Click to look around with the mouse.'; // the browser refuses to capture it for a moment after Esc
  box.append(note);
  document.body.append(box);
  let shown = 0, loose = 0;
  ctx.events.on('game:start', () => { shown = 0; });
  return {
    update(dt) {
      loose = ctx.state === 'playing' && !ctx.input.locked ? loose + dt : 0;
      if (loose > 0.6) { box.style.display = note.style.display = 'block'; left.style.opacity = right.style.opacity = 0; note.textContent = CLICK; return; }
      const on = ctx.state === 'playing' && ctx.input.locked && !ctx.input.captured;
      box.style.display = on ? 'block' : 'none';
      if (!on) return;
      shown += dt; note.textContent = TURN;
      note.style.display = shown < 14 ? 'block' : 'none';
      const t = ctx.input.turning;
      left.style.opacity = t < 0 ? 1 : 0.35;
      right.style.opacity = t > 0 ? 1 : 0.35;
    },
  };
}
