// Three loot kinds, carried value, the 20% bank fee and the exact BANK versus CARRY price line.

import { BANK } from './config.js';
import { emitNoise } from './noise.js';

export const LOOT_KINDS = {
  jewel: {
    id: 'jewel',
    name: 'JEWEL CASE',
    short: 'JEWEL',
    value: 420,
    noise: 14,
    slow: 0.06,
    color: '#39d7ff',
    trim: '#fff3d6',
    shape: 'case',
  },
  bonds: {
    id: 'bonds',
    name: 'BOND FOLDER',
    short: 'BONDS',
    value: 260,
    noise: 8,
    slow: 0.04,
    color: '#f2bf5e',
    trim: '#7a2e2e',
    shape: 'folder',
  },
  flask: {
    id: 'flask',
    name: 'SILVER FLASK',
    short: 'FLASK',
    value: 180,
    noise: 6,
    slow: 0.03,
    color: '#d7e1ec',
    trim: '#4f6f8f',
    shape: 'flask',
  },
};

export const LOOT_KIND_LIST = Object.values(LOOT_KINDS);

export function lootKind(loot) {
  return LOOT_KINDS[loot.kind];
}

export function lootValue(loot) {
  return lootKind(loot).value;
}

export function carriedValue(player) {
  return player.carry.reduce((sum, item) => sum + (item.value ?? 0), 0);
}

export function lootTotal(level) {
  return level.loot.reduce((sum, l) => sum + LOOT_KINDS[l.kind].value, 0);
}

export function allLootSecured(state) {
  return state.loot.every((l) => l.taken && !l.lost);
}

export function lootLostValue(state) {
  return state.loot.filter((l) => l.lost).reduce((sum, l) => sum + LOOT_KINDS[l.kind].value, 0);
}

export function pickupLoot(state, loot) {
  if (loot.taken) return false;
  loot.taken = true;
  const kind = LOOT_KINDS[loot.kind];
  const item = {
    id: loot.id,
    kind: loot.kind,
    name: kind.name,
    value: kind.value,
    noise: kind.noise,
    slow: kind.slow,
  };
  state.player.carry.push(item);
  state.player.carryCount = state.player.carry.length;
  state.player.carryValue = carriedValue(state.player);
  state.events.push({ type: 'pickup', loot: loot.id, value: kind.value });
  state.effects.push({ type: 'pickup', x: loot.x, y: loot.y, life: 0.6, maxLife: 0.6, text: `+$${kind.value}` });
  return true;
}

export function bankVersusCarryPrice(state) {
  const carry = state.player.carryValue;
  const bankNow = Math.floor(carry * BANK.safeShare);
  const fee = carry - bankNow;
  const nearBank = Math.hypot(state.player.x - state.level.bank.x, state.player.y - state.level.bank.y) <= state.level.bank.radius;
  const headline = carry > 0
    ? `CARRY $${carry}: exit +$${carry} · CAUGHT −$${carry} | BANK NOW +$${bankNow} SAFE · ${BANK.holdTime.toFixed(1)}s · RING ${BANK.ringRadius}px`
    : `NO CARGO: grab a case first | BANK pays ${Math.round(BANK.safeShare * 100)}% safe, exit pays 100%`;
  return {
    carry,
    bankNow,
    fee,
    bankTime: BANK.holdTime,
    bankRing: BANK.ringRadius,
    lossIfCaught: carry,
    nearBank,
    headline,
  };
}

export function bankCarriedLoot(state) {
  const p = state.player;
  if (p.carry.length === 0) return null;
  const carry = p.carryValue;
  const amount = Math.floor(carry * BANK.safeShare);
  const fee = carry - amount;
  for (const item of p.carry) {
    const l = state.loot.find((x) => x.id === item.id);
    if (l) { l.taken = true; l.banked = true; }
  }
  p.banked += amount;
  p.bankCount += p.carry.length;
  p.carry = [];
  p.carryCount = 0;
  p.carryValue = 0;
  p.bankProgress = 0;
  state.stats.bankedTotal += amount;
  state.stats.bankFees += fee;
  state.effects.push({ type: 'bank', x: state.level.bank.x, y: state.level.bank.y, life: 1.1, maxLife: 1.1, text: `BANK SEAL +$${amount}` });
  emitNoise(state, p.x, p.y, BANK.ringRadius, 'bank', 1.15, { label: 'BANK RING 100px' });
  state.events.push({ type: 'bank', amount, fee });
  return { amount, fee, count: p.bankCount };
}

export function dropCarriedLoot(state) {
  const p = state.player;
  const lost = p.carryValue;
  for (const item of p.carry) {
    const l = state.loot.find((x) => x.id === item.id);
    if (l) { l.lost = true; l.taken = true; l.banked = false; }
  }
  p.carry = [];
  p.carryCount = 0;
  p.carryValue = 0;
  p.bankProgress = 0;
  state.stats.lostTotal += lost;
  return lost;
}

export function nearestLoot(state, maxDist = 24) {
  let best = null;
  let bestD = maxDist;
  for (const l of state.loot) {
    if (l.taken) continue;
    const d = Math.hypot(l.x - state.player.x, l.y - state.player.y);
    if (d < bestD) { bestD = d; best = l; }
  }
  return best;
}

export function payoutAtExit(state) {
  const p = state.player;
  return Math.max(0, p.banked + p.carryValue - p.spent);
}
