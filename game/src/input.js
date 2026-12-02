// Keyboard + mouse input. Keys are tracked as a set; mouse position is kept
// in arena coordinates (the canvas is a fixed 1280x720 that CSS scales).
// Actions (confirm / pause / mute) are edge-triggered and consumed by the loop.

export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_MUTE = 4;

const MOVE_KEYS = {
  ArrowLeft: [-1, 0], KeyA: [-1, 0],
  ArrowRight: [1, 0], KeyD: [1, 0],
  ArrowUp: [0, -1], KeyW: [0, -1],
  ArrowDown: [0, 1], KeyS: [0, 1],
};

export function createInput(canvas) {
  const keys = new Set();
  let actions = 0;
  let firing = false;
  let mouseX = 640;
  let mouseY = 360;
  let mouseActive = false;
  let lastPointer = 0;

  function toArena(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * 1280,
      y: ((event.clientY - rect.top) / rect.height) * 720,
    };
  }

  window.addEventListener('keydown', (event) => {
    if (event.code === 'Space' || event.code.startsWith('Arrow')) event.preventDefault();
    if (event.repeat) return;
    keys.add(event.code);
    if (event.code === 'Space' || event.code === 'Enter' || event.code === 'KeyR') actions |= ACTION_CONFIRM;
    if (event.code === 'KeyP' || event.code === 'Escape') actions |= ACTION_PAUSE;
    if (event.code === 'KeyM') actions |= ACTION_MUTE;
    if (event.code === 'Space') firing = true;
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') firing = false;
  });
  window.addEventListener('blur', () => {
    keys.clear();
    firing = false;
  });
  canvas.addEventListener('pointermove', (event) => {
    const p = toArena(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseActive = true;
    lastPointer = performance.now();
  });
  canvas.addEventListener('pointerdown', (event) => {
    const p = toArena(event);
    mouseX = p.x;
    mouseY = p.y;
    mouseActive = true;
    lastPointer = performance.now();
    firing = true;
    actions |= ACTION_CONFIRM;
  });
  window.addEventListener('pointerup', () => {
    firing = false;
  });

  return {
    /** Normalized movement vector from held keys (-1..1 each axis). */
    direction() {
      let x = 0;
      let y = 0;
      for (const code of keys) {
        const d = MOVE_KEYS[code];
        if (d) {
          x += d[0];
          y += d[1];
        }
      }
      const len = Math.hypot(x, y);
      return len > 0 ? { x: x / len, y: y / len } : { x: 0, y: 0 };
    },
    /** True while Space or the pointer is held. */
    get firing() {
      return firing || keys.has('Space');
    },
    /** Mouse position in arena coordinates, and whether it moved recently. */
    get mouse() {
      return { x: mouseX, y: mouseY, active: mouseActive && performance.now() - lastPointer < 4000 };
    },
    /** Edge-triggered actions since the last call; clears on read. */
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
