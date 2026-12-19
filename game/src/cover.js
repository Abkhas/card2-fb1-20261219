// Five cover kinds. Each kind has its own silhouette, collision/sight behaviour and noise damping.

import { pointInRect } from './geometry.js';

export const COVER_KINDS = {
  trunk: {
    id: 'trunk',
    name: 'STEAMER TRUNK',
    short: 'TRUNK',
    blocksMove: true,
    blocksSight: true,
    hides: false,
    noiseDamp: 0,
    w: 46,
    h: 28,
    color: '#9b5a2e',
    trim: '#f2bf5e',
    behaviour: 'solid cover',
  },
  hamper: {
    id: 'hamper',
    name: 'LINEN HAMPER',
    short: 'HAMPER',
    blocksMove: true,
    blocksSight: true,
    hides: false,
    noiseDamp: 0.25,
    w: 40,
    h: 34,
    color: '#e9d8ae',
    trim: '#b07a3a',
    behaviour: 'damps noise 25%',
  },
  curtain: {
    id: 'curtain',
    name: 'VELVET CURTAIN',
    short: 'CURTAIN',
    blocksMove: false,
    blocksSight: true,
    hides: true,
    noiseDamp: 0.15,
    w: 22,
    h: 58,
    color: '#b52d63',
    trim: '#ffd77a',
    behaviour: 'walk-through hide',
  },
  cage: {
    id: 'cage',
    name: 'MAIL CAGE',
    short: 'CAGE',
    blocksMove: true,
    blocksSight: true,
    hides: false,
    noiseDamp: 0,
    w: 38,
    h: 38,
    color: '#4e6b86',
    trim: '#d7e6f2',
    behaviour: 'tall solid cover',
  },
  pile: {
    id: 'pile',
    name: 'LUGGAGE PILE',
    short: 'PILE',
    blocksMove: true,
    blocksSight: true,
    hides: false,
    noiseDamp: 0.15,
    w: 54,
    h: 36,
    color: '#2f9a8f',
    trim: '#ffb020',
    behaviour: 'damps noise 15%',
  },
};

export const COVER_KIND_LIST = Object.values(COVER_KINDS);

// Build a cover object centred on (cx, cy). Optional width/height override the kind's default.
export function makeCover(id, kind, cx, cy, w, h) {
  const def = COVER_KINDS[kind];
  if (!def) throw new Error(`unknown cover kind: ${kind}`);
  const width = w ?? def.w;
  const height = h ?? def.h;
  return {
    id,
    kind,
    x: Math.round(cx - width / 2),
    y: Math.round(cy - height / 2),
    w: width,
    h: height,
    blocksMove: def.blocksMove,
    blocksSight: def.blocksSight,
    hides: def.hides,
    noiseDamp: def.noiseDamp,
  };
}

export function coverAt(level, x, y) {
  for (const c of level.covers) {
    if (pointInRect(x, y, c)) return c;
  }
  return null;
}

export function playerHiddenByCover(level, player) {
  for (const c of level.covers) {
    if (!c.hides) continue;
    if (pointInRect(player.x, player.y, c)) return c;
  }
  return null;
}

export function sightBlockingCovers(level) {
  return level.covers.filter((c) => c.blocksSight);
}

export function solidCovers(level) {
  return level.covers.filter((c) => c.blocksMove);
}

export function coverKindCounts(level) {
  const counts = {};
  for (const c of level.covers) counts[c.kind] = (counts[c.kind] || 0) + 1;
  return counts;
}
