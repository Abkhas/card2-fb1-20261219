// Fixed 1024x640 layout and world-to-screen mapping for the board.

import { LAYOUT, BOARD_W, BOARD_H } from './config.js';

export function boardView() {
  const r = LAYOUT.board;
  return { x: r.x, y: r.y, w: r.w, h: r.h, sx: r.w / BOARD_W, sy: r.h / BOARD_H };
}

export function toScreen(wx, wy) {
  const v = boardView();
  return { x: v.x + wx * v.sx, y: v.y + wy * v.sy };
}

export function toWorld(sx, sy) {
  const v = boardView();
  return { x: (sx - v.x) / v.sx, y: (sy - v.y) / v.sy };
}

export function insideBoard(sx, sy) {
  const r = LAYOUT.board;
  return sx >= r.x && sx <= r.x + r.w && sy >= r.y && sy <= r.y + r.h;
}

export function scaleRect(r) {
  const v = boardView();
  return { x: v.x + r.x * v.sx, y: v.y + r.y * v.sy, w: r.w * v.sx, h: r.h * v.sy };
}

export function nextMoveCardRect(index) {
  const r = LAYOUT.nextMove;
  const col = (index - 1) % 2;
  const row = Math.floor((index - 1) / 2);
  return { x: r.x + 8 + col * 434, y: r.y + 24 + row * 45, w: 426, h: 41 };
}

export function railToolRect(which) {
  const r = LAYOUT.rail;
  if (which === 'lure') return { x: r.x + 8, y: r.y + 208, w: r.w - 16, h: 30 };
  return { x: r.x + 8, y: r.y + 242, w: r.w - 16, h: 30 };
}

export function titleStartRect() {
  return { x: 64, y: 538, w: 300, h: 46 };
}
