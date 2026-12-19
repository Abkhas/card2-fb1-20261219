// Player movement, auto-actions from NEXT MOVE, bank hold, footstep timing and loot pickup.

import { PLAYER, BANK } from './config.js';
import { dist } from './geometry.js';
import { moveActorWithCollision } from './collision.js';
import { emitFootstepNoise, footstepInterval, playerNoiseRadius } from './noise.js';
import { nearestLoot, pickupLoot, bankCarriedLoot } from './loot.js';

function carrySlow(player) {
  return Math.max(0.7, 1 - player.carry.reduce((sum, item) => sum + (item.slow || 0), 0));
}

function followAutoPath(state, dt, speed) {
  const p = state.player;
  let remaining = speed * dt;
  let moved = 0;
  while (remaining > 0 && state.autoPath.length > 0) {
    const target = state.autoPath[0];
    const dx = target.x - p.x;
    const dy = target.y - p.y;
    const d = Math.hypot(dx, dy);
    if (d <= 1.5) {
      state.autoPath.shift();
      continue;
    }
    const step = Math.min(remaining, d);
    const res = moveActorWithCollision(state.level, p, (dx / d) * step, (dy / d) * step, p.radius);
    const actual = Math.hypot(res.movedX, res.movedY);
    moved += actual;
    remaining -= actual;
    p.facing = Math.atan2(dy, dx);
    if (actual < step * 0.25) {
      // Stuck on a corner: drop the auto-plan rather than grinding the wall.
      state.autoGrab = null;
      state.autoRushExit = null;
      state.autoPath = [];
      break;
    }
    if (d <= step + 1.5) state.autoPath.shift();
  }
  return moved;
}

export function updatePlayerMovement(state, dt, intent) {
  const p = state.player;
  const manualMove = Math.hypot(intent.moveX, intent.moveY) > 0.01;
  if (manualMove) {
    state.autoBank = false;
    state.autoGrab = null;
    state.autoRushExit = null;
    state.autoPath = [];
  }

  let movedDist = 0;
  let autoMode = null;
  let banked = false;

  if (!manualMove && state.autoGrab) {
    const loot = state.loot.find((l) => l.id === state.autoGrab);
    if (!loot || loot.taken) {
      state.autoGrab = null;
      state.autoPath = [];
    } else {
      autoMode = 'grab';
      movedDist += followAutoPath(state, dt, PLAYER.speedWalk * 1.05 * carrySlow(p));
      if (state.autoPath.length === 0) state.autoGrab = null;
    }
  } else if (!manualMove && state.autoRushExit) {
    autoMode = state.autoRushExit;
    const speed = (autoMode === 'rush' ? PLAYER.speedRush : PLAYER.speedWalk) * carrySlow(p);
    movedDist += followAutoPath(state, dt, speed);
    if (state.autoPath.length === 0) state.autoRushExit = null;
  }

  p.sneaking = autoMode ? false : Boolean(intent.sneak && !intent.rush);
  p.rushing = autoMode === 'rush' ? true : autoMode ? false : Boolean(intent.rush && !intent.sneak);

  if (manualMove) {
    const len = Math.hypot(intent.moveX, intent.moveY);
    const mx = intent.moveX / len;
    const my = intent.moveY / len;
    const base = p.sneaking ? PLAYER.speedSneak : p.rushing ? PLAYER.speedRush : PLAYER.speedWalk;
    const speed = base * carrySlow(p);
    const res = moveActorWithCollision(state.level, p, mx * speed * dt, my * speed * dt, p.radius);
    movedDist += Math.hypot(res.movedX, res.movedY);
    p.facing = Math.atan2(my, mx);
  }

  p.moving = movedDist > 0.15;

  const nearBank = dist(p.x, p.y, state.level.bank.x, state.level.bank.y) <= state.level.bank.radius;
  const holdBank = (intent.bank || state.autoBank) && !manualMove && !autoMode;
  if (holdBank && nearBank && p.carry.length > 0) {
    p.bankProgress += dt;
    if (p.bankProgress >= BANK.holdTime) {
      const res = bankCarriedLoot(state);
      banked = Boolean(res);
      state.autoBank = false;
    }
  } else {
    p.bankProgress = Math.max(0, p.bankProgress - dt * 2.6);
    if (state.autoBank && (!nearBank || p.carry.length === 0)) state.autoBank = false;
  }

  if (p.moving) {
    p.stepTimer -= dt;
    if (p.stepTimer <= 0) {
      emitFootstepNoise(state);
      p.stepTimer = footstepInterval(state);
    }
  } else {
    p.stepTimer = Math.min(p.stepTimer, 0.04);
  }

  const loot = nearestLoot(state, 18);
  if (loot) {
    pickupLoot(state, loot);
    if (state.autoGrab === loot.id) {
      state.autoGrab = null;
      state.autoPath = [];
    }
  }

  const noise = playerNoiseRadius(state);
  p.noiseRadius = noise.radius;
  p.noiseMasked = noise.masked;
  p.noiseLabel = noise.label;
  p.noiseInfo = noise;

  return { moved: p.moving, banked, autoMode };
}
