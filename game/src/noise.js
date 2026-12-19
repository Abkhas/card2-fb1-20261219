// Footfall noise, clatter-zone masking, nearby soft-cover damping and expanding sound rings.

import { PLAYER, clamp } from './config.js';
import { dist } from './geometry.js';
import { inClatterZone } from './levels.js';
import { wardenHearsNoise } from './suspicion.js';

function pointRectDistance(px, py, r) {
  const nx = Math.max(r.x, Math.min(px, r.x + r.w));
  const ny = Math.max(r.y, Math.min(py, r.y + r.h));
  return dist(px, py, nx, ny);
}

export function footfallMaskedByClatter(level, x, y) {
  return inClatterZone(level, x, y);
}

export function nearbyCoverDamp(level, x, y, reach = 28) {
  let best = null;
  for (const c of level.covers) {
    if (c.noiseDamp <= 0) continue;
    const d = pointRectDistance(x, y, c);
    if (d <= reach && (!best || c.noiseDamp > best.damp)) best = { cover: c, damp: c.noiseDamp, dist: d };
  }
  return best;
}

export function noiseRadiusAt(level, x, y, mode, carryCount = 0) {
  const base = PLAYER.noiseRadius[mode] + PLAYER.lootNoise * carryCount;
  const clatter = footfallMaskedByClatter(level, x, y);
  const damp = nearbyCoverDamp(level, x, y);
  let radius = base;
  let maskLabel = '';
  if (clatter) {
    radius *= 0.6;
    maskLabel = 'CLATTER −40%';
  }
  if (damp) {
    radius *= 1 - damp.damp;
    maskLabel = maskLabel ? `${maskLabel} · ${damp.cover.kind.toUpperCase()} −${Math.round(damp.damp * 100)}%` : `${damp.cover.kind.toUpperCase()} −${Math.round(damp.damp * 100)}%`;
  }
  return {
    radius: Math.round(radius),
    base: Math.round(base),
    mode,
    clatter: Boolean(clatter),
    coverDamp: damp ? damp.damp : 0,
    masked: Boolean(clatter || damp),
    label: maskLabel,
  };
}

export function playerNoiseRadius(state) {
  const p = state.player;
  const mode = p.sneaking ? 'sneak' : p.rushing ? 'rush' : 'walk';
  return noiseRadiusAt(state.level, p.x, p.y, mode, p.carry.length);
}

export function footstepInterval(state) {
  const p = state.player;
  if (p.sneaking) return PLAYER.stepInterval.sneak;
  if (p.rushing) return PLAYER.stepInterval.rush;
  return PLAYER.stepInterval.walk;
}

export function emitNoise(state, x, y, radius, kind = 'foot', strength = 1, extra = {}) {
  if (radius <= 0) return null;
  const ring = {
    x, y, r: 4, maxR: radius, life: 0.55, maxLife: 0.55, kind,
    masked: Boolean(extra.masked), label: extra.label || '',
  };
  state.noiseRings.push(ring);
  for (const w of state.wardens) wardenHearsNoise(state, w, x, y, radius, strength);
  state.events.push({ type: 'noise', kind, x, y, radius });
  return ring;
}

export function emitFootstepNoise(state) {
  const info = playerNoiseRadius(state);
  const ring = emitNoise(state, state.player.x, state.player.y, info.radius, 'foot', 1, {
    masked: info.masked, label: info.label,
  });
  state.stats.steps += 1;
  if (info.masked) state.stats.maskedSteps += 1;
  state.events.push({ type: 'footstep', masked: info.masked, radius: info.radius });
  return ring;
}

export function updateNoiseRings(state, dt) {
  for (const ring of state.noiseRings) {
    ring.life -= dt;
    const t = clamp(1 - ring.life / ring.maxLife, 0, 1);
    ring.r = 4 + (ring.maxR - 4) * Math.min(1, t * 1.75);
  }
  state.noiseRings = state.noiseRings.filter((r) => r.life > 0);
}

export function noiseStatus(state) {
  const info = playerNoiseRadius(state);
  return {
    ...info,
    text: info.masked ? `NOISE ${info.radius}px · ${info.label}` : `NOISE ${info.radius}px`,
  };
}
