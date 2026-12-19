// Staged live states behind ?shot=cover|search|alarm|title. Each shot starts from a real round,
// places the thief, wardens, loot, lure, smoke and alarm at a chosen 30-50% moment, then runs the
// real refreshDerived so every cone, percent, price, ghost and NEXT MOVE is recomputed by the rules.

import { SCREEN, TOOLS } from './config.js';
import { createRound, createTitleState, refreshDerived } from './engine.js';
import { LOOT_KINDS } from './loot.js';

export const SHOT_NAMES = ['cover', 'search', 'alarm', 'title'];

function applyLootPlan(state, plan) {
  const p = state.player;
  p.carry = [];
  p.banked = 0;
  p.bankCount = 0;
  p.spent = plan.spent || 0;
  for (const id of plan.carry || []) {
    const l = state.loot.find((x) => x.id === id);
    if (!l) continue;
    l.taken = true;
    l.banked = false;
    const k = LOOT_KINDS[l.kind];
    p.carry.push({ id: l.id, kind: l.kind, name: k.name, value: k.value, noise: k.noise, slow: k.slow });
  }
  for (const id of plan.banked || []) {
    const l = state.loot.find((x) => x.id === id);
    if (!l) continue;
    l.taken = true;
    l.banked = true;
    p.banked += Math.floor(LOOT_KINDS[l.kind].value * 0.8);
    p.bankCount += 1;
  }
  p.carryCount = p.carry.length;
  p.carryValue = p.carry.reduce((s, it) => s + it.value, 0);
  state.stats.toolsSpent = p.spent;
  state.stats.bankedTotal = p.banked;
  state.stats.luresThrown = plan.luresThrown || 0;
  state.stats.smokesThrown = plan.smokesThrown || 0;
  state.stats.peakSuspicion = plan.peak || 0;
}

function stageCommon(state, plan) {
  state.screen = SCREEN.PLAY;
  state.time = plan.time;
  state.luresLeft = plan.luresLeft ?? 3;
  state.smokesLeft = plan.smokesLeft ?? 2;
  state.lures = plan.lures || [];
  state.smokes = plan.smokes || [];
  state.noiseRings = [];
  state.effects = [];
  state.alarm = { ...state.alarm, ...(plan.alarm || {}) };
  state.stats.hunts = state.alarm.hunts;
  state.showForecastPlate = plan.showForecastPlate ?? false;
  state.focusWardenId = plan.focusWardenId || null;
  state.autoBank = false;
  state.autoGrab = null;
  state.autoRushExit = null;
  state.autoPath = [];
  state.ui.message = '';
  state.ui.messageTimer = 0;
  state.lastDerivedAt = -99;
  state.lastForecastAt = -99;
  state.lastRouteAt = -99;
  state.lastMovesAt = -99;
  state.caughtInfo = null;
  state.result = null;
}

function stageWarden(w, props) {
  Object.assign(w, props);
  w.path = null;
  w.pathTarget = null;
  w.conePoly = [];
  w.ghostPoly = [];
  w.countdown = null;
  w.forecast = null;
}

function coverShot() {
  const state = createRound(1);
  applyLootPlan(state, { carry: ['l2-jewel'], banked: ['l2-bonds'], spent: TOOLS.lure.price, peak: 82 });
  stageCommon(state, {
    time: 36.4,
    luresLeft: 2,
    smokesLeft: 2,
    lures: [{
      id: 'lure-cover', sx: 470, sy: 204, x: 800, y: 200, tx: 800, ty: 200,
      t: 1, flight: TOOLS.lure.flight, landed: true, life: 2.4, maxLife: TOOLS.lure.life,
      hearRadius: TOOLS.lure.hearRadius, cost: TOOLS.lure.price, belief: 82,
    }],
    alarm: { level: 1, hunts: 1, decayTimer: 7.4, sealTimer: 0, lockdownTimer: 0, flash: 0.2, lastHuntAt: 21.0, lastRaisedBy: 'OLLIE' },
    focusWardenId: 'ollie',
    showForecastPlate: false,
  });
  state.stats.luresThrown = 1;
  state.player.x = 470;
  state.player.y = 204;
  state.player.facing = 0;
  state.player.sneaking = false;
  state.player.rushing = false;
  state.player.bankProgress = 0;
  const vey = state.wardens.find((w) => w.id === 'vey');
  stageWarden(vey, {
    x: 680, y: 200, facing: 0, state: 'INVESTIGATE', suspicion: 12, peakSuspicion: 12,
    coolingFrom: 0, investigateTarget: { x: 800, y: 200, lureId: 'lure-cover' },
    investigateTimer: 2.2, belief: 82, canSee: false, lastSeen: { x: 680, y: 200 },
    patrolIndex: 0, pauseTimer: 0,
  });
  const ollie = state.wardens.find((w) => w.id === 'ollie');
  stageWarden(ollie, {
    x: 650, y: 330, facing: Math.PI, state: 'ALERT', suspicion: 78, peakSuspicion: 82,
    coolingFrom: 82, coolDelay: 0.15, canSee: false, lastSeen: { x: 600, y: 300 },
    patrolIndex: 4, pauseTimer: 0, belief: 0,
  });
  refreshDerived(state, true);
  state.focusWardenId = 'ollie';
  return state;
}

function searchShot() {
  const state = createRound(2);
  applyLootPlan(state, { carry: ['l3-jewel'], banked: ['l3-flask'], spent: 0, peak: 100 });
  stageCommon(state, {
    time: 34.2,
    luresLeft: 3,
    smokesLeft: 2,
    smokes: [],
    alarm: { level: 0, hunts: 1, decayTimer: 0, sealTimer: 0, lockdownTimer: 0, flash: 0, lastHuntAt: 12.0, lastRaisedBy: 'CRANE' },
    focusWardenId: 'pike',
    showForecastPlate: true,
  });
  state.player.x = 555;
  state.player.y = 230;
  state.player.facing = 0;
  state.player.sneaking = true;
  state.player.rushing = false;
  state.player.bankProgress = 0;
  const crane = state.wardens.find((w) => w.id === 'crane');
  stageWarden(crane, {
    x: 300, y: 220, facing: Math.PI, state: 'SEARCHING', suspicion: 64, peakSuspicion: 100,
    coolingFrom: 0, searchTimer: 2.6, canSee: false, lastSeen: { x: 420, y: 220 },
    patrolIndex: 0, pauseTimer: 0, belief: 0,
  });
  const pike = state.wardens.find((w) => w.id === 'pike');
  stageWarden(pike, {
    x: 690, y: 220, facing: Math.PI, state: 'PATROL', suspicion: 0, peakSuspicion: 0,
    coolingFrom: 0, canSee: true, lastSeen: { x: 555, y: 230 },
    patrolIndex: 3, pauseTimer: 0.8, belief: 0,
  });
  refreshDerived(state, true);
  state.focusWardenId = 'pike';
  return state;
}

function alarmShot() {
  const state = createRound(3);
  applyLootPlan(state, { carry: ['l4-jewel'], banked: ['l4-flask'], spent: TOOLS.lure.price, peak: 100 });
  stageCommon(state, {
    time: 48.0,
    luresLeft: 2,
    smokesLeft: 2,
    lures: [{
      id: 'lure-alarm', sx: 575, sy: 305, x: 360, y: 200, tx: 360, ty: 200,
      t: 1, flight: TOOLS.lure.flight, landed: true, life: 2.0, maxLife: TOOLS.lure.life,
      hearRadius: TOOLS.lure.hearRadius, cost: TOOLS.lure.price, belief: 66,
    }],
    alarm: { level: 2, hunts: 2, decayTimer: 6.5, sealTimer: 2.8, lockdownTimer: 0, flash: 0.9, lastHuntAt: 47.2, lastRaisedBy: 'LARK' },
    focusWardenId: 'lark',
    showForecastPlate: false,
  });
  state.stats.luresThrown = 1;
  state.player.x = 585;
  state.player.y = 312;
  state.player.facing = 0;
  state.player.sneaking = false;
  state.player.rushing = false;
  state.player.bankProgress = 0;
  const lark = state.wardens.find((w) => w.id === 'lark');
  stageWarden(lark, {
    x: 525, y: 278, facing: Math.atan2(312 - 278, 585 - 525), state: 'HUNT', suspicion: 100, peakSuspicion: 100,
    coolingFrom: 0, huntTimer: 3.2, catchHold: 0.35, canSee: true, lastSeen: { x: 585, y: 312 },
    patrolIndex: 1, pauseTimer: 0, belief: 0,
  });
  const dunn = state.wardens.find((w) => w.id === 'dunn');
  stageWarden(dunn, {
    x: 470, y: 200, facing: Math.PI, state: 'INVESTIGATE', suspicion: 8, peakSuspicion: 20,
    coolingFrom: 0, investigateTarget: { x: 360, y: 200, lureId: 'lure-alarm' },
    investigateTimer: 2.0, belief: 66, canSee: false, lastSeen: { x: 470, y: 200 },
    patrolIndex: 2, pauseTimer: 0,
  });
  refreshDerived(state, true);
  state.focusWardenId = 'lark';
  return state;
}

export function buildShotState(name, seed = 3) {
  if (name === 'title') {
    const s = createTitleState(['gold', 'gold', 'gold', 'gold']);
    s.seed = seed;
    return s;
  }
  if (name === 'cover') return coverShot();
  if (name === 'search') return searchShot();
  if (name === 'alarm') return alarmShot();
  return coverShot();
}
