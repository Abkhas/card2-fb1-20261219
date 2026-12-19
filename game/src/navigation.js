// Grid navigation shared by wardens, the bot and NEXT MOVE auto-actions.
// Walkable cells avoid walls and solid cover; curtains stay walkable because they hide, not block.

import { GRID_W, GRID_H, TILE } from './config.js';
import { isWallCell } from './levels.js';

function solidCovers(level) {
  return level.covers.filter((c) => c.blocksMove);
}

export function cellWalkable(level, col, row) {
  if (col < 0 || row < 0 || col >= GRID_W || row >= GRID_H) return false;
  if (isWallCell(level, col, row)) return false;
  const x = col * TILE + TILE / 2;
  const y = row * TILE + TILE / 2;
  for (const c of solidCovers(level)) {
    if (x >= c.x - 11 && x <= c.x + c.w + 11 && y >= c.y - 11 && y <= c.y + c.h + 11) return false;
  }
  return true;
}

export function nearestWalkableCell(level, col, row, maxRadius = 6) {
  if (cellWalkable(level, col, row)) return { col, row };
  for (let r = 1; r <= maxRadius; r++) {
    let best = null;
    let bestD = Infinity;
    for (let dr = -r; dr <= r; dr++) {
      for (let dc = -r; dc <= r; dc++) {
        if (Math.max(Math.abs(dr), Math.abs(dc)) !== r) continue;
        const nc = col + dc;
        const nr = row + dr;
        if (!cellWalkable(level, nc, nr)) continue;
        const d = dc * dc + dr * dr;
        if (d < bestD) { bestD = d; best = { col: nc, row: nr }; }
      }
    }
    if (best) return best;
  }
  return null;
}

export function findGridPath(level, sx, sy, tx, ty) {
  const sc = Math.floor(sx / TILE);
  const sr = Math.floor(sy / TILE);
  const tc = Math.floor(tx / TILE);
  const tr = Math.floor(ty / TILE);
  const start = nearestWalkableCell(level, sc, sr);
  const goal = nearestWalkableCell(level, tc, tr);
  if (!start || !goal) return [];
  const key = (c, r) => r * GRID_W + c;
  const startKey = key(start.col, start.row);
  const goalKey = key(goal.col, goal.row);
  if (startKey === goalKey) return [{ x: tx, y: ty, col: goal.col, row: goal.row }];
  const open = [{ c: start.col, r: start.row, g: 0, f: 0 }];
  const gScore = new Map([[startKey, 0]]);
  const came = new Map();
  const closed = new Set();
  const h = (c, r) => Math.abs(c - goal.col) + Math.abs(r - goal.row);
  open[0].f = h(start.col, start.row);
  while (open.length > 0) {
    let bestIdx = 0;
    for (let i = 1; i < open.length; i++) if (open[i].f < open[bestIdx].f) bestIdx = i;
    const cur = open.splice(bestIdx, 1)[0];
    const curKey = key(cur.c, cur.r);
    if (closed.has(curKey)) continue;
    closed.add(curKey);
    if (curKey === goalKey) {
      const path = [];
      let k = curKey;
      while (k !== startKey) {
        const c = k % GRID_W;
        const r = Math.floor(k / GRID_W);
        path.push({ x: c * TILE + TILE / 2, y: r * TILE + TILE / 2, col: c, row: r });
        k = came.get(k);
      }
      path.reverse();
      if (path.length > 0) {
        path[path.length - 1] = { x: tx, y: ty, col: goal.col, row: goal.row };
      }
      return path;
    }
    const neighbors = [[1, 0], [-1, 0], [0, 1], [0, -1]];
    for (const [dc, dr] of neighbors) {
      const nc = cur.c + dc;
      const nr = cur.r + dr;
      if (!cellWalkable(level, nc, nr)) continue;
      const nk = key(nc, nr);
      if (closed.has(nk)) continue;
      const tentative = cur.g + 1;
      if (tentative >= (gScore.get(nk) ?? Infinity)) continue;
      gScore.set(nk, tentative);
      came.set(nk, curKey);
      open.push({ c: nc, r: nr, g: tentative, f: tentative + h(nc, nr) });
    }
  }
  return [];
}

export function pathLength(points) {
  let total = 0;
  for (let i = 1; i < points.length; i++) total += Math.hypot(points[i].x - points[i - 1].x, points[i].y - points[i - 1].y);
  return total;
}

export function followPath(actor, path, speed, dt, stopDistance = 2) {
  if (!path || path.length === 0) return { moved: 0, arrived: true };
  let remaining = speed * dt;
  let moved = 0;
  while (remaining > 0 && path.length > 0) {
    const target = path[0];
    const dx = target.x - actor.x;
    const dy = target.y - actor.y;
    const d = Math.hypot(dx, dy);
    if (d <= Math.max(stopDistance, remaining)) {
      actor.x = target.x;
      actor.y = target.y;
      moved += d;
      remaining -= d;
      path.shift();
    } else {
      const k = remaining / d;
      actor.x += dx * k;
      actor.y += dy * k;
      actor.facing = Math.atan2(dy, dx);
      moved += remaining;
      remaining = 0;
    }
  }
  return { moved, arrived: path.length === 0 };
}
