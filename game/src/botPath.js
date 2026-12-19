// Route helpers for the headless bot: objective ordering, grid paths, escape candidates and permutations.

import { findGridPath, pathLength, cellWalkable, nearestWalkableCell } from './navigation.js';
import { GRID_W, GRID_H, TILE } from './config.js';

export function pathToPoint(level, fromX, fromY, toX, toY) {
  return findGridPath(level, fromX, fromY, toX, toY);
}

export function pathToLoot(level, player, loot) {
  return findGridPath(level, player.x, player.y, loot.x, loot.y);
}

export function pathToExit(level, player) {
  const zone = level.exit.zone;
  return findGridPath(level, player.x, player.y, zone.x + zone.w / 2, zone.y + zone.h / 2);
}

export function pathDistance(level, fromX, fromY, toX, toY) {
  return pathLength(findGridPath(level, fromX, fromY, toX, toY));
}

export function permutations(items) {
  if (items.length <= 1) return [items.slice()];
  const out = [];
  for (let i = 0; i < items.length; i++) {
    const rest = items.slice(0, i).concat(items.slice(i + 1));
    for (const p of permutations(rest)) out.push([items[i], ...p]);
  }
  return out;
}

export function escapeCandidates(level, x, y, radius = 5) {
  const start = nearestWalkableCell(level, Math.floor(x / TILE), Math.floor(y / TILE), 4);
  const out = [];
  if (!start) return out;
  for (let dr = -radius; dr <= radius; dr++) {
    for (let dc = -radius; dc <= radius; dc++) {
      const c = start.col + dc;
      const r = start.row + dr;
      if (c < 0 || r < 0 || c >= GRID_W || r >= GRID_H) continue;
      if (!cellWalkable(level, c, r)) continue;
      const px = c * TILE + TILE / 2;
      const py = r * TILE + TILE / 2;
      out.push({ x: px, y: py, d: Math.hypot(px - x, py - y) });
    }
  }
  out.sort((a, b) => a.d - b.d);
  return out;
}

export function routeForOrder(level, loot, order) {
  const remaining = order.slice();
  return remaining;
}
