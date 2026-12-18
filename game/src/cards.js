// The 144-card deck: 125 pair cards (each of the 25 suit pairings five times) and 19 named
// keystones. Every card has two ends, FLOW and EBB, each with its own suit, value and keyword.
// The deck is built once from a fixed formula, so the counts printed on screen are the counts here.

import { SUIT_ORDER } from './suits.js';
import { createRandom, shuffle } from './random.js';

const KEY_CYCLE = ['plain', 'drift', 'beacon', 'toll', 'undertow', 'link'];

/** The named keystones: 19 cards with a hand-set FLOW end and EBB end. */
const KEYSTONES = [
  { name: 'Reeve’s Ledger', flow: ['iron', 8, 'toll'], ebb: ['lantern', 5, 'beacon'] },
  { name: 'Kettle Cove', flow: ['kelp', 6, 'drift'], ebb: ['salt', 7, 'plain'] },
  { name: 'Dawn Ferry', flow: ['lantern', 7, 'plain'], ebb: ['gale', 6, 'drift'] },
  { name: 'Wet Stone', flow: ['salt', 5, 'undertow'], ebb: ['iron', 7, 'plain'] },
  { name: 'Gull Thief', flow: ['gale', 4, 'link'], ebb: ['kelp', 8, 'plain'] },
  { name: 'Sluice Gate', flow: ['iron', 6, 'plain'], ebb: ['salt', 8, 'undertow'] },
  { name: 'Lantern Wick', flow: ['lantern', 8, 'beacon'], ebb: ['gale', 4, 'link'] },
  { name: 'Rope and Salt', flow: ['salt', 6, 'plain'], ebb: ['iron', 5, 'toll'] },
  { name: 'Low Water', flow: ['kelp', 7, 'plain'], ebb: ['lantern', 6, 'drift'] },
  { name: 'Beam Sweep', flow: ['lantern', 6, 'link'], ebb: ['salt', 6, 'beacon'] },
  { name: 'Mooring Post', flow: ['iron', 5, 'undertow'], ebb: ['kelp', 5, 'toll'] },
  { name: 'Tide Mill', flow: ['gale', 8, 'plain'], ebb: ['salt', 4, 'link'] },
  { name: 'Her Lamp', flow: ['lantern', 9, 'beacon'], ebb: ['iron', 4, 'plain'] },
  { name: 'Rotten Plank', flow: ['kelp', 4, 'undertow'], ebb: ['gale', 7, 'plain'] },
  { name: 'Deep Bell', flow: ['salt', 9, 'beacon'], ebb: ['lantern', 4, 'link'] },
  { name: 'Counterweight', flow: ['iron', 7, 'drift'], ebb: ['gale', 5, 'toll'] },
  { name: 'Salt Wind', flow: ['gale', 5, 'drift'], ebb: ['kelp', 6, 'link'] },
  { name: 'Harbour Lamp', flow: ['lantern', 5, 'toll'], ebb: ['salt', 5, 'drift'] },
  { name: 'Ebb Stone', flow: ['iron', 9, 'plain'], ebb: ['kelp', 3, 'beacon'] },
];

function endOf(suitId, value, keyword) {
  return { suit: suitId, value, keyword };
}

function buildDeck() {
  const cards = [];
  let uid = 0;
  for (let f = 0; f < SUIT_ORDER.length; f += 1) {
    for (let e = 0; e < SUIT_ORDER.length; e += 1) {
      for (let k = 0; k < 5; k += 1) {
        const flowSuit = SUIT_ORDER[f];
        const ebbSuit = SUIT_ORDER[e];
        const flowValue = 2 + ((f * 3 + e * 5 + k * 2) % 7);
        const ebbValue = 2 + ((e * 4 + f * 2 + k * 3 + 1) % 7);
        const flowKey = KEY_CYCLE[(f * 5 + e + k) % KEY_CYCLE.length];
        const ebbKey = KEY_CYCLE[(e * 3 + f + k * 2 + 2) % KEY_CYCLE.length];
        cards.push({
          id: `c${uid}`,
          name: `${flowSuit} / ${ebbSuit}`,
          pair: true,
          flow: endOf(flowSuit, flowValue, flowKey),
          ebb: endOf(ebbSuit, ebbValue, ebbKey),
        });
        uid += 1;
      }
    }
  }
  for (const stone of KEYSTONES) {
    cards.push({
      id: `c${uid}`,
      name: stone.name,
      pair: false,
      flow: endOf(stone.flow[0], stone.flow[1], stone.flow[2]),
      ebb: endOf(stone.ebb[0], stone.ebb[1], stone.ebb[2]),
    });
    uid += 1;
  }
  return cards;
}

export const DECK = buildDeck();
export const CARD_BY_ID = Object.fromEntries(DECK.map((card) => [card.id, card]));

export const DECK_COUNT = DECK.length;
export const PAIR_COUNT = DECK.filter((card) => card.pair).length;
export const KEYSTONE_COUNT = DECK.filter((card) => !card.pair).length;

/** An instance is a deck card plus which end is live; uid keeps two copies apart. */
let nextUid = 1;
export function makeInstance(defId, live = 'flow') {
  const inst = { uid: `u${nextUid}`, def: defId, live };
  nextUid += 1;
  return inst;
}

export function endOfCard(inst) {
  return CARD_BY_ID[inst.def][inst.live];
}

export function defOfCard(inst) {
  return CARD_BY_ID[inst.def];
}

/** A full shuffled deck of instances for one match. */
export function dealDeck(seed) {
  const rng = createRandom(seed ^ 0x9e3779b9);
  return shuffle(DECK, rng).map((card, index) => makeInstance(card.id, rng() < 0.5 ? 'flow' : 'ebb'));
}
