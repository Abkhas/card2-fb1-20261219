// Raycast-clipped vision cones, line of sight and per-warden sight tests.
// Walls use a grid DDA; cover rects and smoke circles clip the ray after the wall hit.

import { TILE, PLAYER } from './config.js';
import { angleDiff, angleTo, dist, rayRectHit, rayCircleHit, pointInRect } from './geometry.js';
import { isWallCell } from './levels.js';
import { wardenKind } from './wardens.js';

export function castGridRay(level, ox, oy, dx, dy, maxDist) {
  let col = Math.floor(ox / TILE);
  let row = Math.floor(oy / TILE);
  if (isWallCell(level, col, row)) return 0;
  const stepX = dx > 0 ? 1 : dx < 0 ? -1 : 0;
  const stepY = dy > 0 ? 1 : dy < 0 ? -1 : 0;
  const tDeltaX = stepX === 0 ? Infinity : TILE / Math.abs(dx);
  const tDeltaY = stepY === 0 ? Infinity : TILE / Math.abs(dy);
  let tMaxX = stepX === 0 ? Infinity : stepX > 0 ? ((col + 1) * TILE - ox) / dx : (col * TILE - ox) / dx;
  let tMaxY = stepY === 0 ? Infinity : stepY > 0 ? ((row + 1) * TILE - oy) / dy : (row * TILE - oy) / dy;
  let best = maxDist;
  for (let guard = 0; guard < 256; guard++) {
    let t;
    if (tMaxX < tMaxY) {
      t = tMaxX;
      if (t > best) break;
      col += stepX;
      tMaxX += tDeltaX;
    } else {
      t = tMaxY;
      if (t > best) break;
      row += stepY;
      tMaxY += tDeltaY;
    }
    if (isWallCell(level, col, row)) {
      best = Math.min(best, t);
      break;
    }
  }
  return Math.max(0, best);
}

// Nearest sight-blocking hit along a ray: wall, cover rect, or smoke circle.
export function castSightRay(level, ox, oy, dx, dy, maxDist, covers, smokes = []) {
  let best = castGridRay(level, ox, oy, dx, dy, maxDist);
  let hit = 'wall';
  for (const c of covers) {
    if (!c.blocksSight) continue;
    const t = rayRectHit(ox, oy, dx, dy, c, best);
    if (t !== null && t < best) {
      best = t;
      hit = c.kind;
    }
  }
  for (const s of smokes) {
    if (s.life <= 0) continue;
    const t = rayCircleHit(ox, oy, dx, dy, s.x, s.y, s.radius, best);
    if (t !== null && t < best) {
      best = t;
      hit = 'smoke';
    }
  }
  return { dist: Math.max(0, best), x: ox + dx * best, y: oy + dy * best, hit };
}

export function castVisionCone(level, warden, covers, smokes, options = {}) {
  const kind = wardenKind(warden);
  const ox = options.x ?? warden.x;
  const oy = options.y ?? warden.y;
  const facing = options.facing ?? warden.facing;
  const range = options.range ?? kind.visionRange;
  const fov = (kind.fovDeg * Math.PI) / 180;
  const rays = options.rays ?? 54;
  const points = [{ x: ox, y: oy }];
  for (let i = 0; i <= rays; i++) {
    const a = facing - fov / 2 + (fov * i) / rays;
    const dx = Math.cos(a);
    const dy = Math.sin(a);
    const hit = castSightRay(level, ox, oy, dx, dy, range, covers, smokes);
    points.push({ x: hit.x, y: hit.y });
  }
  return points;
}

export function hasLineOfSight(level, ax, ay, bx, by, covers, smokes = []) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return true;
  const ux = dx / length;
  const uy = dy / length;
  const hit = castSightRay(level, ax, ay, ux, uy, length, covers, smokes);
  return hit.dist >= length - 0.75;
}

export function playerInCone(warden, px, py, range, fovRad) {
  const d = dist(warden.x, warden.y, px, py);
  if (d > range) return false;
  const a = angleTo(warden.x, warden.y, px, py);
  return Math.abs(angleDiff(a, warden.facing)) <= fovRad / 2;
}

export function playerHiddenInCurtain(level, player) {
  for (const c of level.covers) {
    if (c.hides && pointInRect(player.x, player.y, c)) return c;
  }
  return null;
}

// Full sight test for one warden against the player, including crouch range and curtain hiding.
export function visionSeesPlayer(state, warden) {
  const level = state.level;
  const player = state.player;
  const kind = wardenKind(warden);
  const hiddenCover = playerHiddenInCurtain(level, player);
  if (hiddenCover) {
    return { canSee: false, inCone: false, hidden: true, blockedBy: 'curtain', dist: dist(warden.x, warden.y, player.x, player.y) };
  }
  const range = kind.visionRange * (player.sneaking ? PLAYER.sneakVisionFactor : 1);
  const fovRad = (kind.fovDeg * Math.PI) / 180;
  const d = dist(warden.x, warden.y, player.x, player.y);
  const inCone = playerInCone(warden, player.x, player.y, range, fovRad);
  if (!inCone) return { canSee: false, inCone: false, hidden: false, blockedBy: 'outside', dist: d };
  const covers = state.level.covers;
  const los = hasLineOfSight(level, warden.x, warden.y, player.x, player.y, covers, state.smokes);
  if (!los) return { canSee: false, inCone: true, hidden: false, blockedBy: 'cover', dist: d };
  return { canSee: true, inCone: true, hidden: false, blockedBy: null, dist: d, range };
}

export function raycastVisiblePoint(level, ax, ay, bx, by, covers, smokes = []) {
  const dx = bx - ax;
  const dy = by - ay;
  const length = Math.hypot(dx, dy);
  if (length < 1e-6) return { x: ax, y: ay, hit: 'self' };
  const hit = castSightRay(level, ax, ay, dx / length, dy / length, length, covers, smokes);
  return { x: hit.x, y: hit.y, hit: hit.hit };
}
