// Headless bot: plays the real stepRound loop, waits for safe windows, sneaks near wardens,
// collects every loot item, reaches the exit unseen and reports the measured peak suspicion.

import { createRound, stepRound } from './engine.js';
import { SCREEN, PLAYER, TILE } from './config.js';
import { dist } from './geometry.js';
import { collidesAt } from './collision.js';
import { noiseRadiusAt } from './noise.js';
import { futureSeesPlayer } from './forecast.js';
import { advancePatrol } from './patrol.js';
import { wardenKind } from './wardens.js';
import { playerHiddenInCurtain } from './vision.js';
import { LEVELS } from './levels.js';
import { findGridPath, pathLength } from './navigation.js';
import { permutations, escapeCandidates } from './botPath.js';
import { allLootSecured, lootTotal } from './loot.js';
import { medalForRun } from './medals.js';

function cloneWardenForSim(w) {
  return { ...w, waypoints: w.waypoints, path: null, pathTarget: null };
}

export function nearestWardenDist(state, x, y) {
  let best = Infinity;
  for (const w of state.wardens) best = Math.min(best, dist(w.x, w.y, x, y));
  return best;
}

export function isSpotSafe(state, x, y, lookahead, sneaking, mode) {
  if (collidesAt(state.level, x, y, PLAYER.radius)) return false;
  const noiseR = noiseRadiusAt(state.level, x, y, mode, state.player.carry.length).radius;
  for (const w of state.wardens) {
    if (w.state === 'HUNT') {
      if (dist(w.x, w.y, x, y) < 320) return false;
      continue;
    }
    if (dist(w.x, w.y, x, y) < noiseR + 6) return false;
    const temp = cloneWardenForSim(w);
    const steps = Math.max(1, Math.round(lookahead / 0.1));
    for (let i = 0; i <= steps; i++) {
      if (futureSeesPlayer(state, temp, x, y, sneaking)) return false;
      if (temp.state === 'PATROL' || temp.state === 'RETURNING') advancePatrol(temp, 0.1, state);
    }
  }
  return true;
}

export function isSpotSightSafe(state, x, y, lookahead, sneaking) {
  if (collidesAt(state.level, x, y, PLAYER.radius)) return false;
  for (const w of state.wardens) {
    if (w.state === 'HUNT' && dist(w.x, w.y, x, y) < 320) return false;
    const temp = cloneWardenForSim(w);
    const steps = Math.max(1, Math.round(lookahead / 0.1));
    for (let i = 0; i <= steps; i++) {
      if (futureSeesPlayer(state, temp, x, y, sneaking)) return false;
      if (temp.state === 'PATROL' || temp.state === 'RETURNING') advancePatrol(temp, 0.1, state);
    }
  }
  return true;
}

function carrySlow(player) {
  return Math.max(0.7, 1 - player.carry.reduce((sum, item) => sum + (item.slow || 0), 0));
}

function lineClear(level, ax, ay, bx, by, radius) {
  const d = Math.hypot(bx - ax, by - ay);
  const steps = Math.max(1, Math.ceil(d / 1.5));
  for (let i = 1; i <= steps; i++) {
    const x = ax + ((bx - ax) * i) / steps;
    const y = ay + ((by - ay) * i) / steps;
    if (collidesAt(level, x, y, radius + 2)) return false;
  }
  return true;
}

export function advancePath(state, path, p) {
  const maxStep = (PLAYER.speedWalk / 30) + 0.8;
  while (path.length > 0) {
    const d = Math.hypot(path[0].x - p.x, path[0].y - p.y);
    if (d < 1.6) { path.shift(); continue; }
    if (d <= maxStep && path.length > 1 && lineClear(state.level, p.x, p.y, path[1].x, path[1].y, PLAYER.radius)) {
      path.shift();
      continue;
    }
    break;
  }
}

function stepToward(state, p, target, sneak, dt, lookahead = 0.65) {
  const dx = target.x - p.x;
  const dy = target.y - p.y;
  const d = Math.hypot(dx, dy);
  if (d < 1e-6) return { moveX: 0, moveY: 0, sneak: true, rush: false, bank: false };
  const speed = (sneak ? PLAYER.speedSneak : PLAYER.speedWalk) * carrySlow(p);
  const step = Math.min(d, speed * dt);
  const cand = { x: p.x + (dx / d) * step, y: p.y + (dy / d) * step };
  const mode = sneak ? 'sneak' : 'walk';
  if (!isSpotSafe(state, cand.x, cand.y, lookahead, sneak, mode)) {
    return { moveX: 0, moveY: 0, sneak: true, rush: false, bank: false, blocked: true };
  }
  return { moveX: dx / d, moveY: dy / d, sneak, rush: false, bank: false };
}

export function runOrder(roundIndex, order, options = {}) {
  const state = createRound(roundIndex, { light: true });
  const dt = 1 / 30;
  const maxTime = options.maxTime ?? 190;
  let orderIdx = 0;
  let path = [];
  let pathTarget = null;
  let pathAge = 0;
  let escapePath = [];
  let waitTime = 0;
  let ticks = 0;
  let peak = 0;
  let maxSusp = 0;

  while (state.screen === SCREEN.PLAY && state.time < maxTime) {
    const p = state.player;
    // Skip already collected loot in this order.
    while (orderIdx < order.length) {
      const l = state.loot.find((x) => x.id === order[orderIdx]);
      if (l && l.taken) orderIdx += 1;
      else break;
    }
    let target;
    let targetId;
    if (orderIdx < order.length) {
      const l = state.loot.find((x) => x.id === order[orderIdx]);
      target = { x: l.x, y: l.y };
      targetId = l.id;
    } else {
      const z = state.level.exit.zone;
      target = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
      targetId = 'exit';
    }
    pathAge += dt;
    const offPath = path.length > 0 && !lineClear(state.level, p.x, p.y, path[0].x, path[0].y, PLAYER.radius);
    if (targetId !== pathTarget || path.length === 0 || pathAge > 2.0 || offPath) {
      path = findGridPath(state.level, p.x, p.y, target.x, target.y);
      if (path.length === 0) path = [{ x: target.x, y: target.y }];
      pathTarget = targetId;
      pathAge = 0;
    }
    advancePath(state, path, p);

    const nearW = nearestWardenDist(state, p.x, p.y);
    const curSusp = state.wardens.reduce((m, w) => Math.max(m, w.state === 'HUNT' ? 100 : w.suspicion), 0);
    const hidden = playerHiddenInCurtain(state.level, p);
    const sneak = nearW < 110 || curSusp > 0;
    const curSightSafe = hidden || isSpotSightSafe(state, p.x, p.y, 1.2, true);

    let intent = { moveX: 0, moveY: 0, sneak: true, rush: false, bank: false };

    if (!curSightSafe) {
      // Back away to the nearest safe tile, even if the objective path says forward.
      if (escapePath.length === 0) {
        const cands = escapeCandidates(state.level, p.x, p.y, 6);
        for (const c of cands) {
          if (isSpotSafe(state, c.x, c.y, 1.2, true, 'sneak')) {
            escapePath = findGridPath(state.level, p.x, p.y, c.x, c.y);
            if (escapePath.length === 0) escapePath = [{ x: c.x, y: c.y }];
            break;
          }
        }
      }
      if (escapePath.length > 0) {
        advancePath(state, escapePath, p);
        path = [];
        pathAge = 0;
        const escapeSneak = nearestWardenDist(state, p.x, p.y) < 85;
        if (escapePath.length > 0) {
          const tp = escapePath[0];
          const dx = tp.x - p.x;
          const dy = tp.y - p.y;
          const d = Math.hypot(dx, dy);
          if (d > 1e-6) intent = { moveX: dx / d, moveY: dy / d, sneak: escapeSneak, rush: false, bank: false };
        }
      }
    } else {
      escapePath = [];
      if (path.length > 0) {
        const targetPoint = path[0];
        intent = stepToward(state, p, targetPoint, sneak, dt, 0.9);
        if (intent.blocked) {
          intent = { moveX: 0, moveY: 0, sneak: true, rush: false, bank: false };
        }
      }
    }

    if (intent.moveX === 0 && intent.moveY === 0) waitTime += dt;
    else waitTime = 0;
    if (options.trace && ticks % (options.traceEvery ?? 15) === 0) {
      options.trace({ tick: ticks, state, targetId, path0: path[0], nearW, sneak, intent, waitTime, escaping: escapePath.length > 0, curSightSafe });
    }

    stepRound(state, dt, intent);
    ticks += 1;
    peak = Math.max(peak, state.stats.peakSuspicion);
    for (const w of state.wardens) maxSusp = Math.max(maxSusp, w.peakSuspicion);
    if (waitTime > 45) break;
  }

  const won = state.screen === SCREEN.WON;
  const run = {
    roundIndex,
    round: state.level.round,
    name: state.level.name,
    order,
    won,
    caught: state.screen === SCREEN.CAUGHT,
    time: Number(state.time.toFixed(2)),
    par: state.level.par,
    hunts: state.alarm.hunts,
    peakSuspicion: Math.round(Math.max(peak, maxSusp)),
    payout: won && state.result ? state.result.payout : 0,
    allSecured: allLootSecured(state),
    lootLost: state.loot.filter((l) => l.lost).length,
    medal: won && state.result ? state.result.medal : null,
    ticks,
    state,
  };
  return run;
}

export function runBest(roundIndex) {
  const base = createRound(roundIndex, { light: true });
  const ids = base.loot.map((l) => l.id);
  const orders = permutations(ids);
  const runs = orders.map((order) => runOrder(roundIndex, order));
  const score = (r) => [
    r.won ? 1 : 0,
    r.hunts === 0 ? 1 : 0,
    r.caught ? 0 : 1,
    r.peakSuspicion,
    -r.payout,
    -r.time,
  ];
  runs.sort((a, b) => {
    const sa = score(a);
    const sb = score(b);
    for (let i = 0; i < sa.length; i++) {
      if (sa[i] !== sb[i]) return sb[i] - sa[i];
    }
    return 0;
  });
  const best = runs[0];
  return { ...best, triedOrders: orders.length };
}

export function runAllLevels() {
  const results = [];
  for (let i = 0; i < LEVELS.length; i++) results.push(runBest(i));
  return results;
}

export function formatBotReport(results) {
  const lines = [];
  let worst = 0;
  for (const r of results) {
    worst = Math.max(worst, r.peakSuspicion);
    lines.push(
      `R${r.round} ${r.name.padEnd(12)} ${r.won ? 'WON ' : 'FAIL'} hunts ${r.hunts} peak ${String(r.peakSuspicion).padStart(3)}% time ${r.time.toFixed(1)}s/${r.par}s payout $${r.payout} medal ${r.medal || '-'} order ${r.order.join('>')}`
    );
  }
  lines.push(`BOT ${results.every((r) => r.won && r.hunts === 0) ? 'PASS' : 'FAIL'} · levels ${results.filter((r) => r.won).length}/${results.length} unseen · worst peak suspicion ${worst}%`);
  return lines.join('\n');
}
