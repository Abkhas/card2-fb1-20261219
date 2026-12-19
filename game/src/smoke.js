// Smoke bomb: priced sight-blocking cloud with a short throw and a timed lifetime.

import { TOOLS, clamp } from './config.js';
import { dist } from './geometry.js';
import { clampTargetToFloor, pointBlocked } from './lure.js';

export function throwSmoke(state, tx, ty) {
  if (state.smokesLeft <= 0) {
    state.events.push({ type: 'emptyTool', tool: 'smoke' });
    return null;
  }
  const target = clampTargetToFloor(state.level, state.player.x, state.player.y, tx, ty, TOOLS.smoke.range);
  state.smokesLeft -= 1;
  state.player.spent += TOOLS.smoke.price;
  state.stats.toolsSpent += TOOLS.smoke.price;
  state.stats.smokesThrown += 1;
  const smoke = {
    id: `smoke-${state.stats.smokesThrown}`,
    sx: state.player.x,
    sy: state.player.y,
    x: state.player.x,
    y: state.player.y,
    tx: target.x,
    ty: target.y,
    t: 0,
    flight: TOOLS.smoke.flight,
    landed: false,
    life: 0,
    maxLife: TOOLS.smoke.life,
    radius: TOOLS.smoke.radius,
    cost: TOOLS.smoke.price,
  };
  state.smokes.push(smoke);
  state.events.push({ type: 'smokeThrow', x: target.x, y: target.y });
  return smoke;
}

export function updateSmokes(state, dt) {
  for (const s of state.smokes) {
    if (!s.landed) {
      s.t += dt;
      const k = clamp(s.t / s.flight, 0, 1);
      s.x = s.sx + (s.tx - s.sx) * k;
      s.y = s.sy + (s.ty - s.sy) * k - Math.sin(k * Math.PI) * 18;
      if (s.t >= s.flight) {
        s.landed = true;
        s.x = s.tx;
        s.y = s.ty;
        s.life = s.maxLife;
        state.effects.push({ type: 'smokeLand', x: s.x, y: s.y, life: 0.8, maxLife: 0.8, text: 'SMOKE 62px' });
        state.events.push({ type: 'smokeLand', x: s.x, y: s.y });
      }
    } else {
      s.life -= dt;
    }
  }
  state.smokes = state.smokes.filter((s) => !s.landed || s.life > 0);
}

export function findSmokeTarget(state) {
  const p = state.player;
  const exit = state.level.exit.zone;
  const ex = exit.x + exit.w / 2;
  const ey = exit.y + exit.h / 2;
  const dx = ex - p.x;
  const dy = ey - p.y;
  const len = Math.hypot(dx, dy) || 1;
  const dirs = [
    [dx / len, dy / len],
    [-dy / len, dx / len],
    [dy / len, -dx / len],
    [1, 0], [-1, 0], [0, 1], [0, -1],
  ];
  for (const d of dirs) {
    for (const reach of [95, 70, 50]) {
      const target = clampTargetToFloor(state.level, p.x, p.y, p.x + d[0] * reach, p.y + d[1] * reach, TOOLS.smoke.range);
      if (!pointBlocked(state.level, target.x, target.y) && dist(target.x, target.y, p.x, p.y) > 24) {
        return { x: target.x, y: target.y };
      }
    }
  }
  const fallback = clampTargetToFloor(state.level, p.x, p.y, p.x + 60, p.y, TOOLS.smoke.range);
  return { x: fallback.x, y: fallback.y };
}
