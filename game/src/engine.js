// Round state, the fixed-step rules loop, win/caught transitions and campaign flow.
// Rendering, input and audio only read this state; the headless bot drives the same stepRound.

import { SCREEN, PLAYER, BANK, ALARM, HUNT_AT, SUSPICIOUS_AT, ALERT_AT, clamp } from './config.js';
import { dist, angleTo, turnToward } from './geometry.js';
import { LEVELS, getLevel } from './levels.js';
import { castVisionCone, visionSeesPlayer } from './vision.js';
import { advancePatrol, navigateWardenTo, huntSpeed, patrolSpeed, countdownForWarden, resetWardenToPatrol } from './patrol.js';
import { updateSuspicion, nearMissInfo, stateLabel, maxPeakSuspicion } from './suspicion.js';
import { updateNoiseRings, playerNoiseRadius } from './noise.js';
import { throwLure, updateLures } from './lure.js';
import { throwSmoke, updateSmokes } from './smoke.js';
import { bankVersusCarryPrice, dropCarriedLoot } from './loot.js';
import { createAlarm, updateAlarm, alarmHeader, exitSealed, alarmConsequence } from './alarm.js';
import { updatePlayerMovement } from './interaction.js';
import { forecastPlateInfo } from './forecast.js';
import { computeNextMoves, executeNextMove, computeRouteToExit } from './nextmove.js';
import { objectiveText, progressText, winBreakdown, recoveryTerms, toolSummary } from './objectives.js';
import { computeScale } from './scale.js';

function cloneWardens(level) {
  return level.wardens.map((w) => ({
    ...w,
    waypoints: w.waypoints.map((p) => ({ ...p })),
    lastSeen: { x: w.x, y: w.y },
    lastHeard: null,
    conePoly: [],
    ghostPoly: [],
    forecast: null,
    countdown: null,
    stateLabel: 'PATROL',
    path: null,
    pathTarget: null,
    beliefPct: 0,
  }));
}

function cloneLoot(level) {
  return level.loot.map((l) => ({ ...l, taken: false, banked: false, lost: false }));
}

export function createRound(roundIndex, options = {}) {
  const level = getLevel(roundIndex);
  const player = {
    x: level.start.x,
    y: level.start.y,
    facing: 0,
    radius: PLAYER.radius,
    sneaking: false,
    rushing: false,
    moving: false,
    carry: [],
    carryCount: 0,
    carryValue: 0,
    banked: 0,
    bankCount: 0,
    bankProgress: 0,
    spent: 0,
    stepTimer: 0,
    noiseRadius: PLAYER.noiseRadius.walk,
    noiseMasked: false,
    noiseLabel: '',
    noiseInfo: null,
    caughtBy: null,
  };
  const state = {
    screen: SCREEN.PLAY,
    roundIndex,
    level,
    loot: cloneLoot(level),
    wardens: cloneWardens(level),
    player,
    time: 0,
    lures: [],
    luresLeft: options.luresLeft ?? 3,
    smokes: [],
    smokesLeft: options.smokesLeft ?? 2,
    noiseRings: [],
    effects: [],
    events: [],
    alarm: createAlarm(),
    stats: {
      peakSuspicion: 0,
      hunts: 0,
      caught: 0,
      bankedTotal: 0,
      bankFees: 0,
      lostTotal: 0,
      toolsSpent: 0,
      luresThrown: 0,
      smokesThrown: 0,
      luredWardens: 0,
      steps: 0,
      maskedSteps: 0,
      recoveryPaid: 0,
      recoveries: 0,
    },
    forecasts: [],
    lastForecastAt: -99,
    lastDerivedAt: -99,
    lastRouteAt: -99,
    lastMovesAt: -99,
    nearMiss: null,
    forecastPlate: null,
    price: null,
    nextMoves: [],
    routeToExit: [],
    caughtInfo: null,
    result: null,
    autoBank: false,
    autoGrab: null,
    autoRushExit: null,
    autoPath: [],
    seed: options.seed ?? 1,
    light: options.light ?? false,
    medals: options.medals ? [...options.medals] : [null, null, null, null],
    campaignDone: false,
    ui: { hitRects: [], hover: null, mouseX: 0, mouseY: 0, mouseWorld: null, message: '', messageTimer: 0 },
    scale: computeScale(),
  };
  refreshDerived(state, true);
  return state;
}

export function createTitleState(medals = null) {
  const scale = computeScale();
  return {
    screen: SCREEN.TITLE,
    roundIndex: 0,
    level: LEVELS[0],
    time: 0,
    events: [],
    effects: [],
    medals: medals ? [...medals] : [null, null, null, null],
    campaignDone: medals ? medals.every((m) => m !== null) : false,
    scale,
    light: false,
    ui: { hitRects: [], hover: null, mouseX: 0, mouseY: 0, mouseWorld: null, message: '', messageTimer: 0 },
  };
}

export function refreshDerived(state, force = false) {
  state.nearMiss = nearMissInfo(state);
  state.price = bankVersusCarryPrice(state);
  state.objective = objectiveText(state);
  state.progress = progressText(state);
  state.headerAlarm = alarmHeader(state);
  state.alarmText = alarmConsequence(state.alarm.level).text;
  state.toolSummary = toolSummary(state);
  state.recoveryTerms = recoveryTerms(state);
  state.scale = state.scale || computeScale();
  if (state.light) return;

  state.forecastPlate = forecastPlateInfo(state);
  if (force || state.time - state.lastRouteAt >= 0.3) {
    state.routeToExit = computeRouteToExit(state);
    state.lastRouteAt = state.time;
  }
  if (force || state.time - state.lastMovesAt >= 0.15) {
    state.nextMoves = computeNextMoves(state);
    state.lastMovesAt = state.time;
  }
  for (const w of state.wardens) {
    w.conePoly = castVisionCone(state.level, w, state.level.covers, state.smokes, { rays: 48 });
    w.countdown = countdownForWarden(w, state);
    w.stateLabel = stateLabel(w);
    w.beliefPct = Math.round(w.belief);
  }
  state.player.noiseInfo = playerNoiseRadius(state);
  state.lastDerivedAt = state.time;
}

function stepWardenMovement(state, w, dt, sight) {
  if (w.state === 'CAUGHT') return;
  const player = state.player;
  if (w.state === 'HUNT') {
    const target = sight.canSee ? player : w.lastSeen;
    const arrived = navigateWardenTo(w, target.x, target.y, huntSpeed(w, state), dt, state);
    if (arrived && !sight.canSee) w.facing = turnToward(w.facing, w.facing + 0.9, 2.2 * dt);
    return;
  }
  if (w.state === 'SEARCHING') {
    const target = sight.canSee ? player : w.lastSeen;
    const arrived = navigateWardenTo(w, target.x, target.y, patrolSpeed(w, state) * 1.12, dt, state);
    if (arrived && !sight.canSee) w.facing = w.facing + dt * 1.35;
    return;
  }
  if (w.state === 'INVESTIGATE') {
    const target = w.investigateTarget;
    if (!target) return;
    const d = dist(w.x, w.y, target.x, target.y);
    if (d > 24) {
      navigateWardenTo(w, target.x, target.y, patrolSpeed(w, state) * 1.08, dt, state);
    } else {
      w.facing = turnToward(w.facing, angleTo(w.x, w.y, target.x, target.y), 4.5 * dt);
    }
    return;
  }
  if (w.state === 'ALERT') {
    const target = sight.canSee ? player : (w.lastSeen || w.lastHeard || player);
    const d = dist(w.x, w.y, target.x, target.y);
    if (d > 30) {
      navigateWardenTo(w, target.x, target.y, patrolSpeed(w, state) * 0.9, dt, state);
    } else {
      w.facing = turnToward(w.facing, angleTo(w.x, w.y, target.x, target.y), 4.2 * dt);
    }
    return;
  }
  if (w.state === 'SUSPICIOUS') {
    const target = sight.canSee ? player : (w.lastHeard || w.lastSeen || player);
    w.facing = turnToward(w.facing, angleTo(w.x, w.y, target.x, target.y), 3.4 * dt);
    return;
  }
  advancePatrol(w, dt, state);
}

export function stepRound(state, dt, intent = {}) {
  if (!state || state.screen !== SCREEN.PLAY) return state;
  dt = clamp(dt, 0, 0.05);
  if (dt <= 0) return state;
  const input = {
    moveX: intent.moveX || 0,
    moveY: intent.moveY || 0,
    sneak: Boolean(intent.sneak),
    rush: Boolean(intent.rush),
    bank: Boolean(intent.bank),
  };
  state.time += dt;
  state.events = [];
  state.ui.messageTimer = Math.max(0, state.ui.messageTimer - dt);
  for (const fx of state.effects) fx.life -= dt;
  state.effects = state.effects.filter((fx) => fx.life > 0);

  updatePlayerMovement(state, dt, input);
  updateLures(state, dt);
  updateSmokes(state, dt);
  updateNoiseRings(state, dt);

  let caughtBy = null;
  for (const w of state.wardens) {
    const sight = visionSeesPlayer(state, w);
    const res = updateSuspicion(state, w, dt, sight);
    if (res.caught) {
      caughtBy = w;
      break;
    }
    stepWardenMovement(state, w, dt, sight);
    if (w.state === 'HUNT' && dist(w.x, w.y, state.player.x, state.player.y) <= 24) {
      w.state = 'CAUGHT';
      caughtBy = w;
      break;
    }
    if (!state.light) {
      w.conePoly = castVisionCone(state.level, w, state.level.covers, state.smokes, { rays: 48 });
    }
    w.countdown = countdownForWarden(w, state);
    w.stateLabel = stateLabel(w);
    w.beliefPct = Math.round(w.belief);
  }

  updateAlarm(state, dt);
  state.stats.peakSuspicion = Math.max(state.stats.peakSuspicion, maxPeakSuspicion(state));

  if (caughtBy) {
    handleCaught(state, caughtBy);
    refreshDerived(state, true);
    return state;
  }

  const zone = state.level.exit.zone;
  const p = state.player;
  if (p.x >= zone.x && p.x <= zone.x + zone.w && p.y >= zone.y && p.y <= zone.y + zone.h) {
    if (exitSealed(state)) {
      state.ui.message = `EXIT SEALED ${state.alarm.sealTimer.toFixed(1)}s`;
      state.ui.messageTimer = 0.25;
    } else {
      winRound(state);
      refreshDerived(state, true);
      return state;
    }
  }

  if (state.time - state.lastDerivedAt >= 0.12) refreshDerived(state, false);
  return state;
}

export function handleCaught(state, warden) {
  state.stats.caught += 1;
  const lost = dropCarriedLoot(state);
  state.caughtInfo = {
    wardenId: warden.id,
    wardenName: warden.name,
    lostCarried: lost,
    bankedKept: state.player.banked,
    terms: recoveryTerms(state),
    time: state.time,
  };
  state.player.caughtBy = warden.id;
  state.screen = SCREEN.CAUGHT;
  state.autoBank = false;
  state.autoGrab = null;
  state.autoRushExit = null;
  state.autoPath = [];
  state.events.push({ type: 'caught', warden: warden.id, loss: lost });
  state.ui.message = 'CAUGHT';
  state.ui.messageTimer = 1.2;
}

export function winRound(state) {
  state.screen = SCREEN.WON;
  const result = winBreakdown(state);
  state.result = result;
  const order = { gold: 3, silver: 2, bronze: 1 };
  const prev = state.medals[state.roundIndex];
  if (result.medal && (!prev || order[result.medal] > order[prev])) state.medals[state.roundIndex] = result.medal;
  state.campaignDone = state.roundIndex === LEVELS.length - 1 || state.medals.every((m) => m !== null);
  state.autoBank = false;
  state.autoGrab = null;
  state.autoRushExit = null;
  state.autoPath = [];
  state.events.push({ type: 'win', payout: result.payout, medal: result.medal });
  state.effects.push({ type: 'win', x: state.player.x, y: state.player.y, life: 1.8, maxLife: 1.8, text: 'CLEARED' });
}

export function recoverFromCaught(state) {
  if (state.screen !== SCREEN.CAUGHT) return false;
  const terms = recoveryTerms(state);
  if (!terms.canRecover) return false;
  const p = state.player;
  p.banked -= BANK.recoverCost;
  state.stats.recoveryPaid += BANK.recoverCost;
  state.stats.recoveries += 1;
  p.x = state.level.start.x;
  p.y = state.level.start.y;
  p.facing = 0;
  p.bankProgress = 0;
  p.carry = [];
  p.carryCount = 0;
  p.carryValue = 0;
  p.stepTimer = 0;
  p.caughtBy = null;
  for (const w of state.wardens) {
    resetWardenToPatrol(w);
    w.suspicion = 0;
    w.peakSuspicion = 0;
    w.coolingFrom = 0;
    w.lastSeen = { x: w.x, y: w.y };
    w.lastHeard = null;
    w.state = 'PATROL';
    w.pauseTimer = w.waypoints[w.patrolIndex].wait;
    w.belief = 0;
  }
  state.alarm.level = 1;
  state.alarm.hunts = Math.max(1, state.alarm.hunts);
  state.alarm.decayTimer = ALARM.decayDelay;
  state.alarm.sealTimer = 0;
  state.alarm.lockdownTimer = 0;
  state.alarm.flash = 0.6;
  state.lures = [];
  state.smokes = [];
  state.noiseRings = [];
  state.screen = SCREEN.PLAY;
  state.caughtInfo = null;
  state.autoBank = false;
  state.autoGrab = null;
  state.autoRushExit = null;
  state.autoPath = [];
  state.events.push({ type: 'recover', cost: BANK.recoverCost });
  refreshDerived(state, true);
  return true;
}

export function restartRound(state) {
  return createRound(state.roundIndex, { medals: state.medals, seed: state.seed, light: state.light });
}

export function nextRound(state) {
  if (state.roundIndex + 1 < LEVELS.length) {
    return createRound(state.roundIndex + 1, { medals: state.medals, seed: state.seed, light: state.light });
  }
  const title = createTitleState(state.medals);
  title.campaignDone = true;
  return title;
}

export function startCampaign(state) {
  const medals = state.medals || [null, null, null, null];
  let idx = medals.findIndex((m) => m === null);
  if (idx < 0) idx = 0;
  return createRound(idx, { medals, seed: state.seed ?? 1 });
}

export function useTool(state, tool, tx, ty) {
  if (!state || state.screen !== SCREEN.PLAY) return null;
  if (tool === 'lure') return throwLure(state, tx, ty);
  if (tool === 'smoke') return throwSmoke(state, tx, ty);
  return null;
}

export function triggerNextMove(state, key) {
  if (!state || state.screen !== SCREEN.PLAY) return false;
  const ok = executeNextMove(state, key);
  if (ok) refreshDerived(state, true);
  return ok;
}

export function handleClick(state, x, y) {
  if (!state || !state.ui || !state.ui.hitRects) return state;
  const rects = state.ui.hitRects;
  for (let i = rects.length - 1; i >= 0; i--) {
    const r = rects[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) {
      const action = r.action;
      const arg = r.arg;
      if (action === 'start') return startCampaign(state);
      if (action === 'nextMove') { triggerNextMove(state, arg); return state; }
      if (action === 'tool') {
        const p = state.player || { x: 0, y: 0, facing: 0 };
        const target = state.ui.mouseWorld && !r.inRail ? state.ui.mouseWorld : { x: p.x + Math.cos(p.facing || 0) * 150, y: p.y + Math.sin(p.facing || 0) * 150 };
        useTool(state, arg, target.x, target.y);
        refreshDerived(state, true);
        return state;
      }
      if (action === 'recover') { recoverFromCaught(state); return state; }
      if (action === 'restart') return restartRound(state);
      if (action === 'next') return nextRound(state);
      if (action === 'title') return createTitleState(state.medals);
    }
  }
  return state;
}
