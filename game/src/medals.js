// Three earnable medals per round: Gold (unseen, all loot, under par), Silver (no loss, at most one hunt),
// Bronze (escape with any haul). Every round exposes all three labels on the title panel.

export const MEDALS = [
  { id: 'gold', name: 'GOLD', label: 'GOLD', criteria: 'unseen + all loot + par', short: 'unseen+all+par', color: '#ffd24a' },
  { id: 'silver', name: 'SILVER', label: 'SILVER', criteria: 'no loot lost + at most 1 hunt', short: 'no loss', color: '#d7e1ec' },
  { id: 'bronze', name: 'BRONZE', label: 'BRONZE', criteria: 'escape with any haul', short: 'escape', color: '#d58b52' },
];

export function medalById(id) {
  return MEDALS.find((m) => m.id === id) || null;
}

export function medalForRun(run) {
  if (!run.won) return null;
  if (run.hunts === 0 && run.lootLost === 0 && run.allSecured && run.time <= run.par) return 'gold';
  if (run.hunts <= 1 && run.lootLost === 0) return 'silver';
  return 'bronze';
}

export function medalText(id) {
  if (id === 'gold') return 'GOLD · unseen + all loot + under par';
  if (id === 'silver') return 'SILVER · no loot lost + at most 1 hunt';
  if (id === 'bronze') return 'BRONZE · escaped';
  return 'NO MEDAL';
}

export function emptyMedalBoard() {
  return [null, null, null, null];
}
