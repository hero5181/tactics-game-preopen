// Mouse and keyboard input: tiles, buttons and hotkeys.

import { VIEW, BUTTONS } from './render.js';
import { W, H } from './terrain.js';

export function tileFromEvent(canvas, event) {
  const rect = canvas.getBoundingClientRect();
  const x = (event.clientX - rect.left) * (VIEW.w / rect.width);
  const y = (event.clientY - rect.top) * (VIEW.h / rect.height);
  const tx = Math.floor((x - VIEW.boardX) / VIEW.tile);
  const ty = Math.floor((y - VIEW.boardY) / VIEW.tile);
  return { px: x, py: y, tile: tx >= 0 && ty >= 0 && tx < W && ty < H ? { x: tx, y: ty } : null };
}

export function buttonFromPoint(px, py) {
  return BUTTONS.find((b) => px >= b.x && px <= b.x + b.w && py >= b.y && py <= b.y + b.h) || null;
}

export function bindInput(canvas, handlers) {
  canvas.addEventListener('mousemove', (e) => handlers.hover(tileFromEvent(canvas, e)));
  canvas.addEventListener('click', (e) => handlers.click(tileFromEvent(canvas, e)));
  window.addEventListener('keydown', (e) => handlers.key(e.key));
}
