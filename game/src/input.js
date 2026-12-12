// Keyboard and mouse, normalised into intents the game loop consumes:
// a held direction, one-shot actions, and click targets in screen space.

const KEY_DIRS = {
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
};

export function createInput(canvas, onAction) {
  const held = new Set();
  const input = {
    dirX: 0, dirY: 0,
    click: null,       // {x, y} in canvas pixels, consumed by the loop
    hover: null,
  };

  function refreshDir() {
    let x = 0, y = 0;
    for (const code of held) { x += KEY_DIRS[code][0]; y += KEY_DIRS[code][1]; }
    const len = Math.hypot(x, y) || 1;
    input.dirX = x / len;
    input.dirY = y / len;
    if (!x && !y) { input.dirX = 0; input.dirY = 0; }
  }

  window.addEventListener('keydown', e => {
    if (KEY_DIRS[e.code]) { held.add(e.code); refreshDir(); e.preventDefault(); }
    else if (e.code === 'Space') { onAction('chalk'); e.preventDefault(); }
    else if (e.code === 'Enter') onAction('confirm');
    else if (e.code === 'KeyR') onAction('restart');
    else if (e.code === 'KeyM') onAction('mute');
    else if (e.code === 'KeyP' || e.code === 'Escape') onAction('pause');
    else if (e.code === 'KeyN') onAction('next');
  });
  window.addEventListener('keyup', e => {
    if (KEY_DIRS[e.code]) { held.delete(e.code); refreshDir(); }
  });
  window.addEventListener('blur', () => { held.clear(); refreshDir(); });

  canvas.addEventListener('pointerdown', e => {
    const rect = canvas.getBoundingClientRect();
    input.click = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });
  canvas.addEventListener('pointermove', e => {
    const rect = canvas.getBoundingClientRect();
    input.hover = { x: e.clientX - rect.left, y: e.clientY - rect.top };
  });

  return input;
}
