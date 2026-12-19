// Per-warden suspicion: gain while seen, cooling when sight breaks, hunt/search recovery,
// near-miss arithmetic and noise reactions. This is the detection memory of the game.

import { PLAYER, SUSPICION, ALERT_AT, SUSPICIOUS_AT, HUNT_AT, CATCH_DISTANCE, CATCH_HOLD, clamp } from './config.js';
import { dist } from './geometry.js';
import { wardenKind } from './wardens.js';
import { raiseAlarm } from './alarm.js';
import { hasLineOfSight } from './vision.js';

export function suspicionGainPerSecond(state, warden, d, range) {
  const kind = wardenKind(warden);
  const player = state.player;
  const closeness = 1 - 0.55 * clamp(d / Math.max(1, range), 0, 1);
  let gain = 64 * kind.gainMult * closeness;
  if (player.sneaking) gain *= PLAYER.sneakGainFactor;
  if (player.rushing) gain *= PLAYER.rushGainFactor;
  return gain;
}

export function coolsToPercent(warden, seconds = SUSPICION.nearMissWindow) {
  const kind = wardenKind(warden);
  return Math.max(0, Math.round(warden.suspicion - kind.coolRate * seconds));
}

export function nearMissInfo(state) {
  let best = null;
  for (const w of state.wardens) {
    if (w.state === 'HUNT' || w.state === 'CAUGHT') continue;
    if (w.coolingFrom < SUSPICION.nearMissMinPeak) continue;
    if (w.suspicion >= w.coolingFrom) continue;
    if (!best || w.coolingFrom > best.coolingFrom) best = w;
  }
  if (!best) return null;
  return {
    wardenId: best.id,
    name: best.name,
    pct: Math.round(best.suspicion),
    peak: Math.round(best.coolingFrom),
    coolsTo: coolsToPercent(best, SUSPICION.nearMissWindow),
    seconds: SUSPICION.nearMissWindow,
    coolRate: wardenKind(best).coolRate,
  };
}

export function enterHunt(state, warden) {
  const kind = wardenKind(warden);
  warden.state = 'HUNT';
  warden.huntTimer = kind.huntTime;
  warden.catchHold = 0;
  warden.lastSeen = { x: state.player.x, y: state.player.y };
  warden.path = null;
  warden.pathTarget = null;
  warden.coolingFrom = 0;
  warden.coolDelay = 0;
  warden.suspicion = HUNT_AT;
  warden.peakSuspicion = Math.max(warden.peakSuspicion, HUNT_AT);
  raiseAlarm(state, warden);
  state.events.push({ type: 'hunt', warden: warden.id });
}

export function updateSuspicion(state, warden, dt, sight) {
  const kind = wardenKind(warden);
  const player = state.player;
  warden.canSee = sight.canSee;
  warden.seenNow = sight.canSee;
  if (warden.state === 'HUNT') return updateHunt(state, warden, dt, sight);
  if (warden.state === 'SEARCHING') return updateSearch(state, warden, dt, sight);
  if (warden.state === 'INVESTIGATE') return updateInvestigate(state, warden, dt, sight);

  if (sight.canSee) {
    const gain = suspicionGainPerSecond(state, warden, sight.dist, sight.range || kind.visionRange);
    warden.suspicion = Math.min(HUNT_AT, warden.suspicion + gain * dt);
    warden.peakSuspicion = Math.max(warden.peakSuspicion, warden.suspicion);
    warden.lastSeen = { x: player.x, y: player.y };
    warden.coolDelay = SUSPICION.coolDelay;
    warden.coolingFrom = 0;
    if (warden.suspicion >= HUNT_AT) {
      enterHunt(state, warden);
      return { hunted: true };
    }
  } else {
    warden.coolDelay = Math.max(0, warden.coolDelay - dt);
    if (warden.coolDelay <= 0 && warden.suspicion > 0) {
      const before = warden.suspicion;
      warden.suspicion = Math.max(0, warden.suspicion - kind.coolRate * dt);
      if (before > warden.suspicion) warden.coolingFrom = Math.max(warden.coolingFrom, before);
      if (warden.suspicion <= 0) warden.coolingFrom = 0;
    }
  }

  if (warden.state === 'RETURNING') {
    if (warden.suspicion >= SUSPICIOUS_AT) warden.state = 'SUSPICIOUS';
    return { hunted: false };
  }
  if (warden.suspicion >= ALERT_AT) {
    if (warden.state !== 'ALERT') state.events.push({ type: 'alert', warden: warden.id });
    warden.state = 'ALERT';
  } else if (warden.suspicion >= SUSPICIOUS_AT) {
    warden.state = 'SUSPICIOUS';
  } else if (warden.suspicion <= 10) {
    if (warden.state === 'PATROL') {
      warden.state = 'PATROL';
    } else {
      warden.state = 'RETURNING';
      warden.path = null;
      warden.pathTarget = null;
    }
  } else if (warden.state === 'ALERT' && warden.suspicion < 55) {
    warden.state = 'SUSPICIOUS';
  }
  return { hunted: false };
}

function updateHunt(state, warden, dt, sight) {
  const player = state.player;
  warden.huntTimer -= dt;
  if (sight.canSee) {
    warden.lastSeen = { x: player.x, y: player.y };
    warden.catchHold += dt;
  } else {
    warden.catchHold = Math.max(0, warden.catchHold - dt * 0.5);
  }
  const d = dist(warden.x, warden.y, player.x, player.y);
  if (d <= CATCH_DISTANCE || warden.catchHold >= CATCH_HOLD) {
    warden.state = 'CAUGHT';
    warden.catchHold = 0;
    return { caught: true, hunted: true };
  }
  if (warden.huntTimer <= 0) {
    warden.state = 'SEARCHING';
    warden.searchTimer = wardenKind(warden).searchTime;
    warden.huntTimer = 0;
    warden.catchHold = 0;
    warden.path = null;
    warden.pathTarget = null;
    warden.coolingFrom = HUNT_AT;
    warden.suspicion = Math.min(warden.suspicion, 96);
    state.events.push({ type: 'search', warden: warden.id });
    return { recovered: true };
  }
  return { hunting: true };
}

function updateSearch(state, warden, dt, sight) {
  const kind = wardenKind(warden);
  warden.searchTimer -= dt;
  if (sight.canSee) {
    const gain = suspicionGainPerSecond(state, warden, sight.dist, sight.range || kind.visionRange);
    warden.suspicion = Math.min(HUNT_AT, warden.suspicion + gain * dt);
    warden.lastSeen = { x: state.player.x, y: state.player.y };
    warden.coolingFrom = 0;
    if (warden.suspicion >= HUNT_AT) {
      enterHunt(state, warden);
      return { hunted: true };
    }
  } else {
    const before = warden.suspicion;
    warden.suspicion = Math.max(0, warden.suspicion - kind.coolRate * 1.15 * dt);
    if (before > warden.suspicion) warden.coolingFrom = Math.max(warden.coolingFrom, before);
  }
  if (warden.searchTimer <= 0) {
    warden.state = 'RETURNING';
    warden.searchTimer = 0;
    warden.path = null;
    warden.pathTarget = null;
    warden.suspicion = Math.min(warden.suspicion, 42);
    warden.coolingFrom = Math.max(warden.coolingFrom, warden.suspicion);
    state.events.push({ type: 'searchEnd', warden: warden.id });
  }
  return { searching: true };
}

function updateInvestigate(state, warden, dt, sight) {
  const kind = wardenKind(warden);
  warden.investigateTimer -= dt;
  if (sight.canSee) {
    const gain = suspicionGainPerSecond(state, warden, sight.dist, sight.range || kind.visionRange);
    warden.suspicion = Math.min(HUNT_AT, warden.suspicion + gain * dt);
    warden.lastSeen = { x: state.player.x, y: state.player.y };
    warden.coolingFrom = 0;
    if (warden.suspicion >= HUNT_AT) {
      enterHunt(state, warden);
      return { hunted: true };
    }
    if (warden.suspicion >= ALERT_AT) {
      warden.state = 'ALERT';
      warden.investigateTarget = null;
      warden.belief = 0;
      return { distracted: false };
    }
  } else {
    const before = warden.suspicion;
    warden.suspicion = Math.max(0, warden.suspicion - kind.coolRate * 0.8 * dt);
    if (before > warden.suspicion) warden.coolingFrom = Math.max(warden.coolingFrom, before);
  }
  if (warden.investigateTimer <= 0) {
    warden.state = 'RETURNING';
    warden.investigateTarget = null;
    warden.belief = 0;
    warden.path = null;
    warden.pathTarget = null;
    state.events.push({ type: 'lureEnd', warden: warden.id });
  }
  return { investigating: true };
}

export function wardenHearsNoise(state, warden, x, y, radius, strength = 1) {
  if (warden.state === 'HUNT' || warden.state === 'CAUGHT') return false;
  const d = dist(warden.x, warden.y, x, y);
  // Walls muffle footsteps: a closed wall between warden and source shrinks the audible radius.
  const openPath = hasLineOfSight(state.level, warden.x, warden.y, x, y, [], []);
  const effective = openPath ? radius : radius * 0.55;
  if (d > effective) return false;
  const kind = wardenKind(warden);
  const falloff = 1 - 0.6 * clamp(d / Math.max(1, radius), 0, 1);
  const add = Math.min(SUSPICION.noiseSuspicionMax, SUSPICION.noiseSuspicion * falloff * strength);
  if (warden.state === 'INVESTIGATE') return false;
  const cap = 96;
  const before = warden.suspicion;
  warden.suspicion = Math.min(cap, warden.suspicion + add * kind.gainMult);
  warden.peakSuspicion = Math.max(warden.peakSuspicion, warden.suspicion);
  if (warden.suspicion > before) {
    warden.coolingFrom = 0;
    warden.coolDelay = SUSPICION.coolDelay;
  }
  warden.lastHeard = { x, y, at: state.time };
  if (warden.state === 'PATROL' && warden.suspicion >= SUSPICIOUS_AT) {
    warden.state = 'SUSPICIOUS';
    warden.pauseTimer = Math.max(warden.pauseTimer, 0.45);
  } else if (warden.state === 'SUSPICIOUS' && warden.suspicion >= ALERT_AT) {
    warden.state = 'ALERT';
  }
  return true;
}

export function stateLabel(warden) {
  if (warden.state === 'HUNT') return 'HUNT';
  if (warden.state === 'SEARCHING') return 'SEARCH';
  if (warden.state === 'INVESTIGATE') return `LURED ${Math.round(warden.belief)}%`;
  if (warden.state === 'RETURNING') return 'RETURN';
  if (warden.state === 'ALERT') return 'ALERT';
  if (warden.state === 'SUSPICIOUS') return 'SUSPICIOUS';
  return 'PATROL';
}

export function maxPeakSuspicion(state) {
  return state.wardens.reduce((m, w) => Math.max(m, w.peakSuspicion), 0);
}
