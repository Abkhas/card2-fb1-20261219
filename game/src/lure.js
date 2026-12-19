// Clockwork canary lure: priced throw, floor-clamped landing, noise pulse and warden belief.

import { TOOLS, clamp } from './config.js';
import { dist, clampToRange } from './geometry.js';
import { isWallAt } from './levels.js';
import { wardenKind } from './wardens.js';
import { emitNoise } from './noise.js';

export function pointBlocked(level, x, y, radius = 8) {
  if (isWallAt(level, x, y)) return true;
  for (const c of level.covers) {
    if (!c.blocksMove) continue;
    const nx = Math.max(c.x, Math.min(x, c.x + c.w));
    const ny = Math.max(c.y, Math.min(y, c.y + c.h));
    if (dist(x, y, nx, ny) < radius) return true;
  }
  return false;
}

export function clampTargetToFloor(level, sx, sy, tx, ty, maxRange) {
  const ranged = clampToRange(sx, sy, tx, ty, maxRange);
  if (!pointBlocked(level, ranged.x, ranged.y)) return ranged;
  const dx = ranged.x - sx;
  const dy = ranged.y - sy;
  const len = Math.hypot(dx, dy);
  if (len < 1e-6) return { x: sx, y: sy };
  for (let d = len; d >= 12; d -= 6) {
    const x = sx + (dx / len) * d;
    const y = sy + (dy / len) * d;
    if (!pointBlocked(level, x, y)) return { x, y };
  }
  return { x: sx, y: sy };
}

export function throwLure(state, tx, ty) {
  if (state.luresLeft <= 0) {
    state.events.push({ type: 'emptyTool', tool: 'lure' });
    return null;
  }
  const target = clampTargetToFloor(state.level, state.player.x, state.player.y, tx, ty, TOOLS.lure.range);
  state.luresLeft -= 1;
  state.player.spent += TOOLS.lure.price;
  state.stats.toolsSpent += TOOLS.lure.price;
  state.stats.luresThrown += 1;
  const lure = {
    id: `lure-${state.stats.luresThrown}`,
    sx: state.player.x,
    sy: state.player.y,
    x: state.player.x,
    y: state.player.y,
    tx: target.x,
    ty: target.y,
    t: 0,
    flight: TOOLS.lure.flight,
    landed: false,
    life: 0,
    maxLife: TOOLS.lure.life,
    hearRadius: TOOLS.lure.hearRadius,
    cost: TOOLS.lure.price,
    belief: 0,
  };
  state.lures.push(lure);
  state.events.push({ type: 'lureThrow', x: target.x, y: target.y });
  return lure;
}

export function updateLures(state, dt) {
  for (const lure of state.lures) {
    if (!lure.landed) {
      lure.t += dt;
      const k = clamp(lure.t / lure.flight, 0, 1);
      lure.x = lure.sx + (lure.tx - lure.sx) * k;
      lure.y = lure.sy + (lure.ty - lure.sy) * k - Math.sin(k * Math.PI) * 16;
      if (lure.t >= lure.flight) {
        lure.landed = true;
        lure.x = lure.tx;
        lure.y = lure.ty;
        lure.life = lure.maxLife;
        emitNoise(state, lure.x, lure.y, 170, 'lure', 0.3, { label: 'LURE LAND' });
        state.effects.push({ type: 'lureLand', x: lure.x, y: lure.y, life: 0.9, maxLife: 0.9, text: 'LURE LAND' });
        state.events.push({ type: 'lureLand', x: lure.x, y: lure.y });
        drawWardensToLure(state, lure);
      }
    } else {
      lure.life -= dt;
    }
  }
  state.lures = state.lures.filter((l) => !l.landed || l.life > 0);
}

function drawWardensToLure(state, lure) {
  for (const w of state.wardens) {
    if (w.state === 'HUNT' || w.state === 'CAUGHT') continue;
    const kind = wardenKind(w);
    if (dist(w.x, w.y, lure.x, lure.y) > kind.lureHear) continue;
    const already = w.state === 'INVESTIGATE' && w.investigateTarget && dist(w.investigateTarget.x, w.investigateTarget.y, lure.x, lure.y) < 12;
    if (already) continue;
    w.state = 'INVESTIGATE';
    w.investigateTarget = { x: lure.x, y: lure.y, lureId: lure.id };
    w.investigateTimer = TOOLS.lure.life;
    w.belief = kind.lureBelief;
    w.path = null;
    w.pathTarget = null;
    w.pauseTimer = 0;
    w.catchHold = 0;
    lure.belief = Math.max(lure.belief, kind.lureBelief);
    state.stats.luredWardens += 1;
    state.events.push({ type: 'lured', warden: w.id, belief: w.belief });
  }
}

export function activeLureFor(state, warden) {
  if (warden.state !== 'INVESTIGATE' || !warden.investigateTarget) return null;
  return state.lures.find((l) => l.landed && dist(l.x, l.y, warden.investigateTarget.x, warden.investigateTarget.y) < 12) || null;
}

export function lureBeliefPercent(state, warden) {
  if (warden.state !== 'INVESTIGATE') return 0;
  return Math.round(warden.belief);
}

export function findLureTarget(state) {
  const p = state.player;
  const candidates = state.wardens
    .filter((w) => w.state !== 'HUNT' && w.state !== 'CAUGHT')
    .sort((a, b) => b.suspicion - a.suspicion || dist(p.x, p.y, a.x, a.y) - dist(p.x, p.y, b.x, b.y));
  const w = candidates[0] || state.wardens[0];
  if (!w) return { x: p.x + 80, y: p.y, wardenId: null };
  const awayX = w.x - p.x;
  const awayY = w.y - p.y;
  const len = Math.hypot(awayX, awayY) || 1;
  const dirs = [
    [awayX / len, awayY / len],
    [-awayY / len, awayX / len],
    [awayY / len, -awayX / len],
    [1, 0], [0, 1], [-1, 0], [0, -1],
  ];
  for (const d of dirs) {
    for (const reach of [150, 120, 90, 60]) {
      const tx = p.x + d[0] * reach;
      const ty = p.y + d[1] * reach;
      const target = clampTargetToFloor(state.level, p.x, p.y, tx, ty, TOOLS.lure.range);
      if (!pointBlocked(state.level, target.x, target.y) && dist(target.x, target.y, p.x, p.y) > 40) {
        return { x: target.x, y: target.y, wardenId: w.id };
      }
    }
  }
  const fallback = clampTargetToFloor(state.level, p.x, p.y, w.x, w.y, TOOLS.lure.range);
  return { x: fallback.x, y: fallback.y, wardenId: w.id };
}

export function lureCallout(state) {
  const landed = state.lures.find((l) => l.landed);
  const inv = state.wardens.find((w) => w.state === 'INVESTIGATE');
  if (landed && inv) {
    return { x: landed.x, y: landed.y, text: `CANARY LURE $${TOOLS.lure.price} · BELIEF ${Math.round(inv.belief)}%` };
  }
  if (inv) {
    return { x: inv.investigateTarget.x, y: inv.investigateTarget.y, text: `CANARY LURE $${TOOLS.lure.price} · BELIEF ${Math.round(inv.belief)}%` };
  }
  return null;
}
