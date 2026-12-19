// Numbered NEXT MOVE strip: four priced options, each with exact seen percent, cost and loss if refused.
// Options are executable: BANK holds the chute, GRAB walks to loot, LURE/SMOKE throw, RUSH EXIT runs blind.

import { BANK, PLAYER, TOOLS, HUNT_AT, clamp } from './config.js';
import { dist } from './geometry.js';
import { bankVersusCarryPrice, LOOT_KINDS, nearestLoot } from './loot.js';
import { findLureTarget, throwLure } from './lure.js';
import { findSmokeTarget, throwSmoke } from './smoke.js';
import { findGridPath, pathLength } from './navigation.js';
import { projectStationary, projectRushPeak, updateForecasts } from './forecast.js';
import { exitSealed } from './alarm.js';

export function currentMaxSuspicion(state) {
  return Math.round(state.wardens.reduce((m, w) => Math.max(m, w.state === 'HUNT' ? HUNT_AT : w.suspicion), 0));
}

export function computeRouteToExit(state) {
  const zone = state.level.exit.zone;
  const tx = zone.x + zone.w / 2;
  const ty = zone.y + zone.h / 2;
  const path = findGridPath(state.level, state.player.x, state.player.y, tx, ty);
  if (path.length > 0) return path;
  return [{ x: tx, y: ty }];
}

function stationaryPeak(state, seconds) {
  let peak = currentMaxSuspicion(state);
  for (const w of state.wardens) {
    if (w.state === 'HUNT') return 100;
    const proj = projectStationary(state, w, seconds);
    peak = Math.max(peak, proj.peak);
  }
  return Math.round(clamp(peak, 0, 100));
}

function waitSeconds(state) {
  if (state.forecasts && state.forecasts.length > 0) {
    const active = state.forecasts.filter((f) => f.looksAway > 0).map((f) => f.looksAway);
    if (active.length > 0) return Math.max(...active);
  }
  return 2.8;
}

export function computeNextMoves(state) {
  const p = state.player;
  const price = bankVersusCarryPrice(state);
  const maxNow = currentMaxSuspicion(state);
  const wait = waitSeconds(state);
  const options = [];

  // 1. BANK NOW when standing in the chute's ring with cargo; otherwise GRAB the nearest case.
  const nearBank = price.nearBank && price.carry > 0;
  if (nearBank) {
    const seen = stationaryPeak(state, BANK.holdTime);
    options.push({
      key: 1,
      kind: 'bank',
      label: `BANK NOW +$${price.bankNow} SAFE`,
      detail: `SEEN ${seen}% · COST ${BANK.holdTime.toFixed(1)}s + RING ${BANK.ringRadius}px · REFUSE: LOSE $${price.carry} IF CAUGHT`,
      seenPct: seen,
      cost: `${BANK.holdTime.toFixed(1)}s + ring ${BANK.ringRadius}px`,
      loss: `lose $${price.carry} if caught`,
      action: { type: 'bank' },
      tone: 'bank',
      disabled: false,
    });
  } else {
    const loot = nearestLoot(state, 9999);
    if (loot) {
      const kind = LOOT_KINDS[loot.kind];
      const seen = stationaryPeak(state, 0.9);
      const eta = dist(p.x, p.y, loot.x, loot.y) / PLAYER.speedWalk;
      options.push({
        key: 1,
        kind: 'grab',
        label: `GRAB ${kind.short} +$${kind.value}`,
        detail: `SEEN ${seen}% · COST ${eta.toFixed(1)}s · REFUSE: LEAVE $${kind.value} BEHIND`,
        seenPct: seen,
        cost: `${eta.toFixed(1)}s`,
        loss: `leave $${kind.value} behind`,
        action: { type: 'grab', lootId: loot.id },
        tone: 'loot',
        disabled: false,
      });
    } else {
      const seen = stationaryPeak(state, 1.2);
      options.push({
        key: 1,
        kind: 'walk',
        label: 'WALK TO EXIT',
        detail: `SEEN ${seen}% · COST 1.2s · REFUSE: STAY EXPOSED`,
        seenPct: seen,
        cost: '1.2s',
        loss: 'stay exposed',
        action: { type: 'walkExit' },
        tone: 'exit',
        disabled: false,
      });
    }
  }

  // 2. THROW LURE at a floor point that pulls the most suspicious warden away.
  const lureTarget = findLureTarget(state);
  const lureSeen = stationaryPeak(state, TOOLS.lure.flight);
  options.push({
    key: 2,
    kind: 'lure',
    label: state.luresLeft > 0 ? `THROW LURE $${TOOLS.lure.price}` : 'LURE EMPTY',
    detail: state.luresLeft > 0
      ? `SEEN ${lureSeen}% · COST $${TOOLS.lure.price} + ${TOOLS.lure.flight.toFixed(1)}s · REFUSE: WAIT ${wait.toFixed(1)}s`
      : `SEEN ${maxNow}% · COST 0 · REFUSE: WAIT ${wait.toFixed(1)}s`,
    seenPct: lureSeen,
    cost: `$${TOOLS.lure.price} + ${TOOLS.lure.flight.toFixed(1)}s`,
    loss: `wait ${wait.toFixed(1)}s`,
    action: state.luresLeft > 0 ? { type: 'lure', x: lureTarget.x, y: lureTarget.y } : null,
    tone: 'lure',
    disabled: state.luresLeft <= 0,
  });

  // 3. SMOKE GAP: throw a sight-blocking cloud toward the exit side.
  const smokeTarget = findSmokeTarget(state);
  const smokeSeen = stationaryPeak(state, TOOLS.smoke.flight);
  options.push({
    key: 3,
    kind: 'smoke',
    label: state.smokesLeft > 0 ? `SMOKE GAP $${TOOLS.smoke.price}` : 'SMOKE EMPTY',
    detail: state.smokesLeft > 0
      ? `SEEN ${smokeSeen}% · COST $${TOOLS.smoke.price} + ${TOOLS.smoke.life.toFixed(1)}s CLOUD · REFUSE: WAIT ${wait.toFixed(1)}s`
      : `SEEN ${maxNow}% · COST 0 · REFUSE: WAIT ${wait.toFixed(1)}s`,
    seenPct: smokeSeen,
    cost: `$${TOOLS.smoke.price} + ${TOOLS.smoke.life.toFixed(1)}s cloud`,
    loss: `wait ${wait.toFixed(1)}s`,
    action: state.smokesLeft > 0 ? { type: 'smoke', x: smokeTarget.x, y: smokeTarget.y } : null,
    tone: 'smoke',
    disabled: state.smokesLeft <= 0,
  });

  // 4. RUSH EXIT: blind rush along the shortest path, priced by projected peak suspicion.
  const path = computeRouteToExit(state);
  const rushSeen = projectRushPeak(state, path, 2.6);
  const rushTime = pathLength(path) / Math.max(1, PLAYER.speedRush);
  const sealed = exitSealed(state);
  options.push({
    key: 4,
    kind: 'rush',
    label: sealed ? 'RUSH EXIT (SEALED)' : 'RUSH EXIT',
    detail: `SEEN ${rushSeen}% · COST ${rushTime.toFixed(1)}s + NOISE ${PLAYER.noiseRadius.rush}px · REFUSE: LOSE $${price.carry} IF CAUGHT`,
    seenPct: rushSeen,
    cost: `${rushTime.toFixed(1)}s + noise ${PLAYER.noiseRadius.rush}px`,
    loss: `lose $${price.carry} if caught`,
    action: { type: 'rushExit' },
    tone: 'rush',
    disabled: false,
  });

  return options;
}

export function executeNextMove(state, key) {
  const option = (state.nextMoves || []).find((o) => o.key === key);
  if (!option || option.disabled || !option.action) return false;
  const p = state.player;
  const action = option.action;
  if (action.type === 'bank') {
    state.autoBank = true;
    state.autoGrab = null;
    state.autoRushExit = null;
    state.autoPath = [];
  } else if (action.type === 'grab') {
    const loot = state.loot.find((l) => l.id === action.lootId);
    if (!loot) return false;
    state.autoGrab = loot.id;
    state.autoRushExit = null;
    state.autoBank = false;
    state.autoPath = findGridPath(state.level, p.x, p.y, loot.x, loot.y);
    if (state.autoPath.length === 0) state.autoPath = [{ x: loot.x, y: loot.y }];
  } else if (action.type === 'walkExit' || action.type === 'rushExit') {
    state.autoRushExit = action.type === 'rushExit' ? 'rush' : 'walk';
    state.autoGrab = null;
    state.autoBank = false;
    state.autoPath = computeRouteToExit(state);
  } else if (action.type === 'lure') {
    state.events.push({ type: 'plan', key, action: 'lure' });
    return Boolean(throwLure(state, action.x, action.y));
  } else if (action.type === 'smoke') {
    state.events.push({ type: 'plan', key, action: 'smoke' });
    return Boolean(throwSmoke(state, action.x, action.y));
  }
  state.events.push({ type: 'plan', key, action: action.type });
  return true;
}
