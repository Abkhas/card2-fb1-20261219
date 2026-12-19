// Objective strings, win breakdown, caught recovery terms and time formatting.

import { BANK, TOOLS } from './config.js';
import { lootTotal, lootLostValue, allLootSecured, payoutAtExit } from './loot.js';
import { medalForRun, medalText } from './medals.js';

export function formatTime(seconds) {
  const s = Math.max(0, Math.floor(seconds));
  const m = Math.floor(s / 60);
  return `${String(m).padStart(2, '0')}:${String(s % 60).padStart(2, '0')}`;
}

export function objectiveText(state) {
  const remaining = state.loot.filter((l) => !l.taken).length;
  if (remaining > 0) return `TAKE ${remaining} MORE LOOT · REACH EXIT UNSEEN`;
  return 'ALL LOOT TAKEN · REACH EXIT UNSEEN';
}

export function progressText(state) {
  const taken = state.loot.filter((l) => l.taken && !l.lost).length;
  return `LOOT ${taken}/${state.loot.length} · BANK $${state.player.banked} · CARRY $${state.player.carryValue}`;
}

export function winBreakdown(state) {
  const p = state.player;
  const carried = p.carryValue;
  const banked = p.banked;
  const spent = p.spent;
  const payout = payoutAtExit(state);
  const allSecured = allLootSecured(state);
  const lost = lootLostValue(state);
  const run = {
    won: true,
    hunts: state.alarm.hunts,
    lootLost: state.loot.filter((l) => l.lost).length,
    allSecured,
    time: state.time,
    par: state.level.par,
  };
  const medal = medalForRun(run);
  const lines = [
    `CARRY +$${carried} · BANK +$${banked} · TOOLS −$${spent}`,
    `PAYOUT $${payout} · TIME ${formatTime(state.time)} / PAR ${formatTime(state.level.par)}`,
    `PEAK SUSPICION ${Math.round(state.stats.peakSuspicion)}% · HUNTS ${state.alarm.hunts} · LOST $${lost}`,
  ];
  return {
    carried, banked, spent, payout, allSecured, lost,
    time: state.time, par: state.level.par,
    peak: state.stats.peakSuspicion,
    hunts: state.alarm.hunts,
    medal,
    medalLine: medalText(medal),
    lines,
  };
}

export function recoveryTerms(state) {
  const banked = state.player.banked;
  const cost = BANK.recoverCost;
  const canRecover = banked >= cost;
  return {
    cost,
    canRecover,
    bankedBefore: banked,
    bankedAfter: canRecover ? banked - cost : 0,
    carriedLost: state.player.carryValue,
    text: canRecover
      ? `SPACE: PAY $${cost} CUT → KEEP $${banked - cost} BANKED · LOSE $${state.player.carryValue} CARRIED`
      : `NEED $${cost} BANKED TO CUT FREE · R: RESTART ROUND`,
  };
}

export function toolSummary(state) {
  return `LURE $${TOOLS.lure.price} ×${state.luresLeft} · SMOKE $${TOOLS.smoke.price} ×${state.smokesLeft}`;
}

export function totalLootValue(state) {
  return lootTotal(state.level);
}
