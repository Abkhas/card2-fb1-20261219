// Circle-vs-wall and circle-vs-cover collision with axis-separated sliding.

import { TILE, GRID_W, GRID_H } from './config.js';
import { circleRectOverlap } from './geometry.js';
import { isWallCell } from './levels.js';

export function collidesAt(level, x, y, radius) {
  if (x < radius || y < radius || x > GRID_W * TILE - radius || y > GRID_H * TILE - radius) return true;
  const c0 = Math.floor((x - radius) / TILE);
  const c1 = Math.floor((x + radius) / TILE);
  const r0 = Math.floor((y - radius) / TILE);
  const r1 = Math.floor((y + radius) / TILE);
  for (let r = r0; r <= r1; r++) {
    for (let c = c0; c <= c1; c++) {
      if (isWallCell(level, c, r)) {
        const rect = { x: c * TILE, y: r * TILE, w: TILE, h: TILE };
        if (circleRectOverlap(x, y, radius, rect)) return true;
      }
    }
  }
  for (const cover of level.covers) {
    if (!cover.blocksMove) continue;
    if (circleRectOverlap(x, y, radius, cover)) return true;
  }
  return false;
}

export function moveActorWithCollision(level, actor, dx, dy, radius) {
  let movedX = 0;
  let movedY = 0;
  const steps = Math.max(1, Math.ceil(Math.max(Math.abs(dx), Math.abs(dy)) / 4));
  const sx = dx / steps;
  const sy = dy / steps;
  for (let i = 0; i < steps; i++) {
    if (sx !== 0 && !collidesAt(level, actor.x + sx, actor.y, radius)) {
      actor.x += sx;
      movedX += sx;
    }
    if (sy !== 0 && !collidesAt(level, actor.x, actor.y + sy, radius)) {
      actor.y += sy;
      movedY += sy;
    }
  }
  return { movedX, movedY, blocked: Math.abs(movedX - dx) > 0.01 || Math.abs(movedY - dy) > 0.01 };
}

export function nearestFreePoint(level, x, y, radius = 8) {
  if (!collidesAt(level, x, y, radius)) return { x, y };
  for (let ring = 1; ring <= 20; ring++) {
    for (let a = 0; a < 16; a++) {
      const ang = (a / 16) * Math.PI * 2;
      const nx = x + Math.cos(ang) * ring * 8;
      const ny = y + Math.sin(ang) * ring * 8;
      if (!collidesAt(level, nx, ny, radius)) return { x: nx, y: ny };
    }
  }
  return { x, y };
}
