// Alarm ladder: each hunt raises the house alarm, speeds patrols, seals the exit at level 2
// and turns every warden into a searcher at level 3. Calm returns after a quiet delay.

import { ALARM } from './config.js';

export function createAlarm() {
  return {
    level: 0,
    hunts: 0,
    decayTimer: 0,
    sealTimer: 0,
    lockdownTimer: 0,
    flash: 0,
    lastHuntAt: -99,
    lastRaisedBy: null,
  };
}

export function alarmSpeedMultiplier(state) {
  return 1 + state.alarm.level * ALARM.speedPerLevel;
}

export function raiseAlarm(state, warden) {
  const alarm = state.alarm;
  alarm.level = Math.min(ALARM.maxLevel, alarm.level + 1);
  alarm.hunts += 1;
  alarm.decayTimer = ALARM.decayDelay;
  alarm.flash = 1;
  alarm.lastHuntAt = state.time;
  alarm.lastRaisedBy = warden ? warden.name : null;
  if (alarm.level >= ALARM.sealAtLevel) alarm.sealTimer = ALARM.sealTime;
  if (alarm.level >= ALARM.lockdownAtLevel) {
    alarm.lockdownTimer = ALARM.lockdownTime;
    applyLockdown(state, warden);
  }
  state.events.push({ type: 'alarm', level: alarm.level, warden: warden ? warden.id : null });
  return alarm.level;
}

function applyLockdown(state, source) {
  const target = { x: state.player.x, y: state.player.y };
  for (const w of state.wardens) {
    if (w === source || w.state === 'HUNT' || w.state === 'CAUGHT') continue;
    w.lastSeen = { x: target.x, y: target.y };
    w.state = 'SEARCHING';
    w.searchTimer = Math.max(w.searchTimer, ALARM.lockdownTime);
    w.suspicion = Math.max(w.suspicion, 82);
    w.peakSuspicion = Math.max(w.peakSuspicion, w.suspicion);
    w.path = null;
  }
}

export function updateAlarm(state, dt) {
  const alarm = state.alarm;
  alarm.flash = Math.max(0, alarm.flash - dt * 2.2);
  alarm.sealTimer = Math.max(0, alarm.sealTimer - dt);
  alarm.lockdownTimer = Math.max(0, alarm.lockdownTimer - dt);
  const anyHunt = state.wardens.some((w) => w.state === 'HUNT');
  if (alarm.decayTimer > 0) {
    alarm.decayTimer = Math.max(0, alarm.decayTimer - dt);
    if (alarm.decayTimer === 0 && !anyHunt && alarm.level > 0) {
      alarm.level -= 1;
      alarm.decayTimer = ALARM.decayDelay * 0.7;
      if (alarm.level < ALARM.sealAtLevel) alarm.sealTimer = 0;
      if (alarm.level < ALARM.lockdownAtLevel) alarm.lockdownTimer = 0;
      state.events.push({ type: 'alarmCool', level: alarm.level });
    }
  }
}

export function alarmConsequence(level) {
  const speed = Math.round(level * ALARM.speedPerLevel * 100);
  if (level <= 0) return { level, speedMult: 1, seal: 0, lockdown: 0, text: 'CLEAR · patrol ×1.00' };
  if (level === 1) return { level, speedMult: 1 + ALARM.speedPerLevel, seal: 0, lockdown: 0, text: 'ALARM 1/3 · patrol +15%' };
  if (level === 2) return { level, speedMult: 1 + ALARM.speedPerLevel * 2, seal: ALARM.sealTime, lockdown: 0, text: 'ALARM 2/3 · patrol +30% · exit seal 4s' };
  return { level, speedMult: 1 + ALARM.speedPerLevel * 3, seal: ALARM.sealTime, lockdown: ALARM.lockdownTime, text: 'ALARM 3/3 · LOCKDOWN · all search 6s' };
}

export function exitSealed(state) {
  return state.alarm.sealTimer > 0;
}

export function alarmHeader(state) {
  const hunt = state.wardens.find((w) => w.state === 'HUNT');
  const lvl = state.alarm.level;
  if (hunt) return `ALARM ${lvl}/3 · HUNT ${hunt.huntTimer.toFixed(1)}s`;
  if (state.alarm.sealTimer > 0) return `ALARM ${lvl}/3 · EXIT SEAL ${state.alarm.sealTimer.toFixed(1)}s`;
  if (lvl > 0) return `ALARM ${lvl}/3 · COOLING ${state.alarm.decayTimer.toFixed(1)}s`;
  return 'ALARM 0/3 · CLEAR';
}
