// The five suits, each told apart by colour AND shape, and the three lanes with the counter rule
// printed on each. Nothing here knows about the rules; it is the vocabulary the rest uses.

export const SUITS = {
  salt: { id: 'salt', name: 'SALT', colour: '#2f6fd0', light: '#7ba7f2', deep: '#1d4a96', shape: 'drop' },
  gale: { id: 'gale', name: 'GALE', colour: '#1f9e8f', light: '#5fd2c0', deep: '#127263', shape: 'tri' },
  lantern: { id: 'lantern', name: 'LANTERN', colour: '#e08a12', light: '#ffc46b', deep: '#a55d05', shape: 'star' },
  kelp: { id: 'kelp', name: 'KELP', colour: '#3f8f3a', light: '#83cf6d', deep: '#286b25', shape: 'leaf' },
  iron: { id: 'iron', name: 'IRON', colour: '#7b4fbf', light: '#b18ceb', deep: '#54308a', shape: 'square' },
};

export const SUIT_ORDER = ['salt', 'gale', 'lantern', 'kelp', 'iron'];

export const LANES = [
  {
    id: 'pier',
    name: 'PIER',
    breaker: 10,
    counter: 'gale',
    countered: 'salt',
    blurb: 'GALE COUNTERS SALT',
  },
  {
    id: 'harbour',
    name: 'HARBOUR',
    breaker: 12,
    counter: 'lantern',
    countered: 'gale',
    blurb: 'LANTERN COUNTERS GALE',
  },
  {
    id: 'deep',
    name: 'DEEP',
    breaker: 14,
    counter: 'salt',
    countered: 'lantern',
    blurb: 'SALT COUNTERS LANTERN',
  },
];

export const KEYWORDS = {
  plain: { id: 'plain', name: '', text: '' },
  drift: { id: 'drift', name: 'DRIFT', text: '+1 for each card of this suit in the lane' },
  beacon: { id: 'beacon', name: 'BEACON', text: '+2 more while the beam lights this suit' },
  toll: { id: 'toll', name: 'TOLL', text: '+1 TIDE when played' },
  undertow: { id: 'undertow', name: 'UNDERTOW', text: 'lower the rival card here by 2' },
  link: { id: 'link', name: 'LINK', text: 'links a chain of any suit' },
};

export const RULING = {
  kelp: { id: 'kelp', name: 'KELP GROWS', text: '+1 for each KELP in the same lane' },
  iron: { id: 'iron', name: 'IRON HOLDS', text: 'never countered, never flipped by the rival' },
};

export function suit(id) {
  return SUITS[id] || SUITS.salt;
}
