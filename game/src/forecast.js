// Forecast ghost and guard-memory projections: next facing, time until the warden looks away,
// suspicion after that window, plus stationary and rush projections for NEXT MOVE prices.

import { PLAYER, SUSPICION, HUNT_AT, clamp } from './config.js';
import { dist } from './geometry.js';
import { castVisionCone, hasLineOfSight, playerInCone, playerHiddenInCurtain } from './vision.js';
import { advancePatrol, forecastNextFacing } from './patrol.js';
import { suspicionGainPerSecond } from './suspicion.js';
import { wardenKind } from './wardens.js';

function cloneWarden(w) {
  return {
    ...w,
    waypoints: w.waypoints,
    path: null,
    pathTarget: null,
  };
}

export function futureSeesPlayer(state, w, px, py, sneaking) {
  if (playerHiddenInCurtain(state.level, { x: px, y: py })) return false;
  const kind = wardenKind(w);
  const range = kind.visionRange * (sneaking ? PLAYER.sneakVisionFactor : 1);
  const fov = (kind.fovDeg * Math.PI) / 180;
  if (!playerInCone(w, px, py, range, fov)) return false;
  return hasLineOfSight(state.level, w.x, w.y, px, py, state.level.covers, state.smokes);
}

export function forecastWarden(state, warden) {
  const kind = wardenKind(warden);
  const next = forecastNextFacing(warden, state);
  const px = state.player.x;
  const py = state.player.y;
  const dt = 0.1;
  const horizon = 6.0;
  const temp = cloneWarden(warden);
  const hidden = playerHiddenInCurtain(state.level, state.player);
  const seenNow = !hidden && futureSeesPlayer(state, temp, px, py, state.player.sneaking);
  const sightLog = [];
  let firstAway = null;
  for (let t = 0; t < horizon; t += dt) {
    const seen = !hidden && futureSeesPlayer(state, temp, px, py, state.player.sneaking);
    sightLog.push(seen);
    if (seenNow && !seen && firstAway === null) firstAway = t;
    advancePatrol(temp, dt, state);
  }
  let looksAway;
  if (!seenNow) looksAway = 0;
  else if (firstAway !== null) looksAway = firstAway;
  else looksAway = horizon;
  let susp = warden.suspicion;
  const duration = looksAway > 0 ? looksAway : SUSPICION.nearMissWindow;
  const steps = Math.max(1, Math.round(duration / dt));
  for (let i = 0; i < steps; i++) {
    const seen = sightLog[Math.min(sightLog.length - 1, i)] ?? false;
    if (seen) {
      const d = dist(temp.x, temp.y, px, py);
      const range = kind.visionRange * (state.player.sneaking ? PLAYER.sneakVisionFactor : 1);
      const gain = suspicionGainPerSecond(state, warden, d, range);
      susp = Math.min(HUNT_AT, susp + gain * dt);
    } else {
      susp = Math.max(0, susp - kind.coolRate * dt);
    }
  }
  const ghostPoly = castVisionCone(state.level, warden, state.level.covers, state.smokes, {
    facing: next.facing,
    range: kind.visionRange,
    rays: 40,
  });
  return {
    wardenId: warden.id,
    name: warden.name,
    nextDir: next.dirName,
    eta: next.eta,
    looksAway,
    seenAfterPct: Math.round(clamp(susp, 0, 100)),
    ghostPoly,
    ghostOrigin: { x: warden.x, y: warden.y },
    ghostFacing: next.facing,
    nextWaypoint: { x: next.x, y: next.y },
    seenNow,
  };
}

export function updateForecasts(state, force = false) {
  if (!force && state.forecasts && state.time - state.lastForecastAt < 0.12) return state.forecasts;
  const list = state.wardens.map((w) => {
    const f = forecastWarden(state, w);
    w.ghostPoly = f.ghostPoly;
    return f;
  });
  state.forecasts = list;
  state.lastForecastAt = state.time;
  return list;
}

export function projectStationary(state, warden, seconds) {
  const kind = wardenKind(warden);
  const temp = cloneWarden(warden);
  let susp = warden.suspicion;
  let peak = susp;
  const dt = 0.1;
  const steps = Math.max(1, Math.round(seconds / dt));
  for (let i = 0; i < steps; i++) {
    const seen = warden.state !== 'HUNT' && futureSeesPlayer(state, temp, state.player.x, state.player.y, state.player.sneaking);
    if (seen) {
      const d = dist(temp.x, temp.y, state.player.x, state.player.y);
      const range = kind.visionRange * (state.player.sneaking ? PLAYER.sneakVisionFactor : 1);
      susp = Math.min(HUNT_AT, susp + suspicionGainPerSecond(state, warden, d, range) * dt);
    } else {
      susp = Math.max(0, susp - kind.coolRate * dt);
    }
    peak = Math.max(peak, susp);
    advancePatrol(temp, dt, state);
  }
  return { final: Math.round(susp), peak: Math.round(peak) };
}

export function projectRushPeak(state, path, maxSeconds = 2.6) {
  if (!path || path.length === 0) {
    return Math.round(state.wardens.reduce((m, w) => Math.max(m, w.state === 'HUNT' ? HUNT_AT : w.suspicion), 0));
  }
  const dt = 0.05;
  const tempWardens = state.wardens.map((w) => ({ w: cloneWarden(w), susp: w.state === 'HUNT' ? HUNT_AT : w.suspicion }));
  let px = state.player.x;
  let py = state.player.y;
  let seg = 0;
  let segT = 0;
  const speed = PLAYER.speedRush * (1 - state.player.carry.reduce((s, it) => s + (it.slow || 0), 0));
  let peak = tempWardens.reduce((m, t) => Math.max(m, t.susp), 0);
  const steps = Math.round(maxSeconds / dt);
  for (let i = 0; i < steps; i++) {
    let move = speed * dt;
    while (move > 0 && seg < path.length) {
      const target = path[seg];
      const dx = target.x - px;
      const dy = target.y - py;
      const d = Math.hypot(dx, dy);
      if (d <= move) {
        px = target.x;
        py = target.y;
        move -= d;
        seg += 1;
      } else {
        px += (dx / d) * move;
        py += (dy / d) * move;
        move = 0;
      }
    }
    for (const tw of tempWardens) {
      const w = tw.w;
      const kind = wardenKind(w);
      let seen = false;
      if (w.state !== 'HUNT') {
        const range = kind.visionRange;
        const fov = (kind.fovDeg * Math.PI) / 180;
        seen = playerInCone(w, px, py, range, fov) && hasLineOfSight(state.level, w.x, w.y, px, py, state.level.covers, state.smokes);
        if (seen) {
          const d = dist(w.x, w.y, px, py);
          const closeness = 1 - 0.55 * clamp(d / range, 0, 1);
          const gain = 64 * kind.gainMult * closeness * PLAYER.rushGainFactor;
          tw.susp = Math.min(HUNT_AT, tw.susp + gain * dt);
        } else {
          tw.susp = Math.max(0, tw.susp - kind.coolRate * dt);
        }
      } else {
        tw.susp = HUNT_AT;
      }
      peak = Math.max(peak, tw.susp);
      advancePatrol(w, dt, state);
    }
  }
  return Math.round(clamp(peak, 0, 100));
}

export function forecastPlateInfo(state) {
  const forecasts = updateForecasts(state);
  if (!forecasts || forecasts.length === 0) return null;
  const sorted = [...forecasts].sort((a, b) => {
    const wa = state.wardens.find((w) => w.id === a.wardenId);
    const wb = state.wardens.find((w) => w.id === b.wardenId);
    return (wb?.suspicion ?? 0) - (wa?.suspicion ?? 0);
  });
  const focus = state.focusWardenId ? forecasts.find((x) => x.wardenId === state.focusWardenId) : null;
  const f = focus || sorted[0];
  return {
    ...f,
    line1: `FORECAST · ${f.name} NEXT ${f.nextDir} in ${f.eta.toFixed(1)}s`,
    line2: `looks away ${f.looksAway.toFixed(1)}s · seen after ${f.seenAfterPct}%`,
  };
}
