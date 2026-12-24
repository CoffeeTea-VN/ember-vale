// Ember Vale input: keyboard state, mouse, wheel zoom and click-to-move.
// The game logic reads this; it never touches the DOM events directly.
export const keys = new Set();
export const mouse = { x: 0, y: 0, down: false, clicked: null, wheel: 0 };

export function initInput(canvas, onKey) {
  window.addEventListener('keydown', e => {
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space', 'Tab'].includes(e.code)) e.preventDefault();
    if (!e.repeat) onKey(e.code);
    keys.add(e.code);
  });
  window.addEventListener('keyup', e => keys.delete(e.code));
  window.addEventListener('blur', () => keys.clear());
  canvas.addEventListener('mousemove', e => { mouse.x = e.offsetX; mouse.y = e.offsetY; });
  canvas.addEventListener('mousedown', e => {
    mouse.down = true; mouse.x = e.offsetX; mouse.y = e.offsetY;
    mouse.clicked = { x: e.offsetX, y: e.offsetY };
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('wheel', e => { e.preventDefault(); mouse.wheel += Math.sign(e.deltaY); }, { passive: false });
  // Touch: drag to move toward the finger, tap to interact.
  let touchStart = null;
  canvas.addEventListener('touchstart', e => {
    const t = e.touches[0]; touchStart = { x: t.clientX, y: t.clientY, at: performance.now() };
    mouse.x = t.clientX; mouse.y = t.clientY;
  }, { passive: true });
  canvas.addEventListener('touchmove', e => {
    const t = e.touches[0]; mouse.x = t.clientX; mouse.y = t.clientY; mouse.down = true;
  }, { passive: true });
  canvas.addEventListener('touchend', () => {
    if (touchStart && performance.now() - touchStart.at < 260) mouse.clicked = { x: mouse.x, y: mouse.y };
    mouse.down = false; touchStart = null;
  });
}

export function moveVector() {
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y -= 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y += 1;
  const len = Math.hypot(x, y);
  return len ? { x: x / len, y: y / len } : { x: 0, y: 0 };
}
export const sprinting = () => keys.has('ShiftLeft') || keys.has('ShiftRight');
