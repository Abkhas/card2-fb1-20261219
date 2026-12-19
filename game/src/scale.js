// Scale counts recomputed from real data files. The title, footer and bot report print these
// numbers, so no count on the sheet can drift from the levels, wardens, cover or loot data.

import { LEVELS } from './levels.js';
import { MEDALS } from './medals.js';
import { WARDEN_KIND_LIST } from './wardens.js';
import { COVER_KIND_LIST } from './cover.js';
import { LOOT_KIND_LIST } from './loot.js';

export function computeScale() {
  const rounds = LEVELS.length;
  const medalsPerRound = MEDALS.length;
  const totalMedals = rounds * medalsPerRound;
  const wardens = LEVELS.reduce((n, l) => n + l.wardens.length, 0);
  const wardenKinds = WARDEN_KIND_LIST.length;
  const byKind = {};
  for (const l of LEVELS) for (const w of l.wardens) byKind[w.kind] = (byKind[w.kind] || 0) + 1;
  const coverKinds = COVER_KIND_LIST.length;
  const coverObjects = LEVELS.reduce((n, l) => n + l.covers.length, 0);
  const lootKinds = LOOT_KIND_LIST.length;
  const lootItems = LEVELS.reduce((n, l) => n + l.loot.length, 0);
  const parTotal = LEVELS.reduce((n, l) => n + l.par, 0);
  const lootValuePerRound = LEVELS.map((l) => l.loot.reduce((n, it) => n + LOOT_KIND_LIST.find((k) => k.id === it.kind).value, 0));
  const arithmetic = {
    rounds,
    medalsPerRound,
    totalMedals,
    wardens,
    wardenKinds,
    byKind,
    coverKinds,
    coverObjects,
    lootKinds,
    lootItems,
    parTotal,
    lootValuePerRound,
  };
  const footer = `${rounds} ROUNDS × ${medalsPerRound} MEDALS = ${totalMedals} · ${wardens} WARDENS (${wardenKinds} KINDS × ${wardens / wardenKinds}) · ${coverKinds} COVER KINDS (${coverObjects} OBJECTS) · ${lootKinds} LOOT KINDS (${lootItems} ITEMS)`;
  const compact = `${rounds}×${medalsPerRound}=${totalMedals} MEDALS · ${wardens} WARDENS · ${coverKinds} COVER KINDS · ${lootKinds} LOOT KINDS`;
  return { ...arithmetic, footer, compact };
}

export function scaleLine() {
  return computeScale().footer;
}
