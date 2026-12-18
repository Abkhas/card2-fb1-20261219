// The 24 relics: passive rules you keep for the rest of the match. One is drafted after each
// victory, so a run grows more dangerous as the captains get harder.

export const RELICS = [
  { id: 'r1', name: 'Keeper’s Coat', hook: 'tideTurn', n: 1, text: '+1 TIDE EACH TURN' },
  { id: 'r2', name: 'Brass Bell', hook: 'chainStep', n: 1, text: 'CHAIN GIVES +4 A LINK' },
  { id: 'r3', name: 'Glass Lantern', hook: 'beaconPlus', n: 1, text: 'BEACON GIVES +3' },
  { id: 'r4', name: 'Wet Ledger', hook: 'lifeStart', n: 4, text: '+4 LIFE' },
  { id: 'r5', name: 'Long Line', hook: 'handSize', n: 1, text: 'HOLD 7 CARDS' },
  { id: 'r6', name: 'Salt Cellar', hook: 'kelpPlus', n: 1, text: 'KELP GIVES +2' },
  { id: 'r7', name: 'Iron Ring', hook: 'counterPlus', n: 2, text: 'COUNTERS GIVE +4' },
  { id: 'r8', name: 'Pier Key', hook: 'lanePlus', lane: 0, n: 2, text: 'PIER +2' },
  { id: 'r9', name: 'Harbour Key', hook: 'lanePlus', lane: 1, n: 2, text: 'HARBOUR +2' },
  { id: 'r10', name: 'Deep Key', hook: 'lanePlus', lane: 2, n: 2, text: 'DEEP +2' },
  { id: 'r11', name: 'Sweep Bell', hook: 'sweepHeal', n: 2, text: 'HEAL 2 WHEN A LANE BREAKS FOR YOU' },
  { id: 'r12', name: 'Blind Gulls', hook: 'baitProof', n: 1, text: 'MARA CANNOT FLIP HER NEXT' },
  { id: 'r13', name: 'Second Wick', hook: 'tideStart', n: 2, text: '+2 TIDE AT THE START' },
  { id: 'r14', name: 'Chalk Mark', hook: 'drawTurn', n: 1, text: 'DRAW 1 MORE EACH TURN' },
  { id: 'r15', name: 'Anchor Chain', hook: 'ironProof', n: 1, text: 'YOUR IRON IS NEVER COUNTERED' },
  { id: 'r16', name: 'Dawn Glass', hook: 'beaconPlus', n: 2, text: 'BEACON GIVES +4' },
  { id: 'r17', name: 'Tide Table', hook: 'chainCap', n: 3, text: 'CHAIN CAP +12' },
  { id: 'r18', name: 'Copper Nail', hook: 'damagePlus', n: 1, text: '+1 DAMAGE ON EVERY BREAK' },
  { id: 'r19', name: 'Rope Coil', hook: 'orderCheap', n: 1, text: 'ORDERS COST 1 LESS' },
  { id: 'r20', name: 'Gull Feather', hook: 'handSize', n: 1, text: 'HOLD 7 CARDS' },
  { id: 'r21', name: 'Salt Map', hook: 'lanePlus', lane: 2, n: 3, text: 'DEEP +3' },
  { id: 'r22', name: 'Mara’s Coin', hook: 'tideTurn', n: 2, text: '+2 TIDE EACH TURN' },
  { id: 'r23', name: 'Deep Anchor', hook: 'lifeStart', n: 6, text: '+6 LIFE' },
  { id: 'r24', name: 'Reeve’s Seal', hook: 'counterPlus', n: 1, text: 'COUNTERS GIVE +3' },
];

export const RELIC_COUNT = RELICS.length;

export function relicSum(relics, hook) {
  let total = 0;
  for (const relic of relics) if (relic.hook === hook) total += relic.n;
  return total;
}

export function relicLane(relics, hook, lane) {
  let total = 0;
  for (const relic of relics) if (relic.hook === hook && relic.lane === lane) total += relic.n;
  return total;
}

export function hasRelic(relics, hook) {
  return relics.some((relic) => relic.hook === hook);
}
