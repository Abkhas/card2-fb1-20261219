// The rules: two-ended cards, the FLIP that swaps a card's live end, the chain, the lighthouse
// beacon, three lanes with their counter rule, breakers and damage, orders, and the turn order.
// Nothing here draws; the renderer reads this state and nothing else.

import { LANES } from './suits.js';
import { dealDeck, endOfCard } from './cards.js';
import { ORDERS } from './orders.js';
import { relicSum, relicLane, hasRelic } from './relics.js';
import { shuffle } from './random.js';import {
  LIFE, TIDE_START, TIDE_MAX, TIDE_PER_TURN, HAND_SIZE, DAMAGE_CAP, CHAIN_STEP, CHAIN_CAP,
  BEACON_BONUS, COUNTER_BONUS, KELP_BONUS, DRIFT_BONUS, UNDERCUT, BEACON_EVERY,
} from './config.js';

export const LANE_NAMES = LANES.map((lane) => lane.name);

/** A plain-number generator the match carries in its own state, so a clone is a true clone. */
export function rand(state) {
  state.rand = (Math.imul(state.rand, 1664525) + 1013904223) >>> 0;
  return state.rand / 4294967296;
}

function makeSide(name, life, relics) {
  return {
    name,
    life,
    tide: TIDE_START + relicSum(relics, 'tideStart'),
    hand: [],
    discard: [],
    chain: { suit: null, len: 0, card: null, lane: -1 },
    boost: [0, 0, 0],
    shove: [0, 0, 0],
    pendingBoost: 0,
    pendingShove: 0,
    anchorNext: false,
    frozen: 0,
    flipped: false,
    played: false,
    relics,
  };
}

export function createMatch({ seed = 1, rival, relics = [], life = LIFE, keepLog = true }) {
  const deck = dealDeck(seed);
  const state = {
    seed,
    rand: (seed * 7919 + 13) >>> 0,
    turn: 1,
    phase: 'order',
    beacon: seed % 5,
    beaconTurn: 0,
    lanes: LANES.map(() => ({ you: [], her: [] })),
    deck,
    discard: [],
    you: makeSide('YOU', life + relicSum(relics, 'lifeStart'), relics),
    her: makeSide(rival.name, life, []),
    rival,
    orders: [],
    orderUsed: -1,
    intent: null,
    winner: null,
    cause: '',
    log: [],
    keepLog,
    stats: { turns: 0, dealt: 0, taken: 0, chains: 0, flips: 0, breaks: 0, orders: 0, swept: 0 },
    events: [],
    herPlan: null,
    herPlayed: null,
  };
  dealOpening(state);
  return state;
}

function note(state, text) {
  if (state.keepLog) state.log.push(text);
}

function draw(state, sideKey, count) {
  const side = state[sideKey];
  for (let i = 0; i < count; i += 1) {
    if (state.deck.length === 0) {
      if (state.discard.length === 0) break;
      state.deck = shuffle(state.discard, () => rand(state));
      state.discard = [];
      note(state, 'the tide brings the discard back');
    }
    side.hand.push(state.deck.pop());
  }
}

function handSize(sideKey, side) {
  const extra = sideKey === 'you' ? relicSum(side.relics, 'handSize') : 0;
  return HAND_SIZE + extra;
}

function dealOpening(state) {
  draw(state, 'you', handSize('you', state.you));
  draw(state, 'her', HAND_SIZE);
  rollOrders(state);
  planHer(state);
  herPlayCard(state);
  planHer(state);
}

function rollOrders(state) {
  const pool = shuffle(ORDERS, () => rand(state)).slice(0, 3);
  state.orders = pool;
  state.orderUsed = -1;
}

/** Suit of the lighthouse beam this turn. */
export function beaconSuit(state) {
  return ['salt', 'gale', 'lantern', 'kelp', 'iron'][state.beacon];
}

function countSuit(cards, suitId, skipUid) {
  let total = 0;
  for (const card of cards) {
    if (card.uid === skipUid) continue;
    if (endOfCard(card).suit === suitId) total += 1;
  }
  return total;
}

/** The value one card contributes in one lane, with every printed modifier folded in. */
export function cardValue(state, laneIdx, sideKey, card, opts = {}) {
  const lane = state.lanes[laneIdx];
  const mine = lane[sideKey];
  const theirs = lane[sideKey === 'you' ? 'her' : 'you'];
  const side = state[sideKey];
  const end = endOfCard(card);
  const suit = end.suit;
  const relicOf = sideKey === 'you' ? side.relics : [];
  let value = end.value;
  const parts = [{ label: 'base', n: end.value }];

  if (suit === 'kelp') {
    const kelp = KELP_BONUS + (sideKey === 'you' ? relicSum(relicOf, 'kelpPlus') : 0);
    const others = countSuit(mine, 'kelp', card.uid);
    if (others > 0) {
      value += kelp * others;
      parts.push({ label: 'kelp', n: kelp * others });
    }
  }
  if (suit === beaconSuit(state)) {
    const beacon = BEACON_BONUS + (sideKey === 'you' ? relicSum(relicOf, 'beaconPlus') : 0) + (end.keyword === 'beacon' ? 2 : 0);
    value += beacon;
    parts.push({ label: 'beacon', n: beacon });
  }
  if (end.keyword === 'drift') {
    const same = countSuit(mine, suit, card.uid);
    if (same > 0) {
      value += DRIFT_BONUS * same;
      parts.push({ label: 'drift', n: DRIFT_BONUS * same });
    }
  }
  if (end.keyword === 'link' && suit !== 'iron') {
    value += 0;
  }
  if (sideKey === 'you') {
    const laneBonus = relicLane(relicOf, 'lanePlus', laneIdx);
    if (laneBonus) {
      value += laneBonus;
      parts.push({ label: 'relic', n: laneBonus });
    }
  }
  if (side.frozen > 0 && opts.isIntent) {
    value = Math.max(1, value - side.frozen);
    parts.push({ label: 'squall', n: -side.frozen });
  }
  return { value, parts, suit, end, countered: false };
}

/** The counter rule: the lane's counter suit zeroes the countered suit on the other side. */
function applyCounters(state, laneIdx, sideKey) {
  const lane = state.lanes[laneIdx];
  const rule = LANES[laneIdx];
  const mine = lane[sideKey];
  const theirs = lane[sideKey === 'you' ? 'her' : 'you'];
  const side = state[sideKey];
  const hasCounter = mine.some((card) => endOfCard(card).suit === rule.counter) && !(sideKey === 'you' && side.anchorNext);
  const proof = sideKey === 'you' && hasRelic(side.relics, 'ironProof');
  const bonus = COUNTER_BONUS + (sideKey === 'you' ? relicSum(side.relics, 'counterPlus') : 0);
  const hits = new Set();
  if (hasCounter) {
    for (const card of theirs) {
      const end = endOfCard(card);
      if (end.suit === rule.countered && !(proof && end.suit === 'iron')) hits.add(card.uid);
    }
  }
  return { hits, bonus, counterSuit: rule.counter, counteredSuit: rule.countered };
}

/** Everything about one lane for one side: cards with their values, the chain, the total, damage. */
export function evalLane(state, laneIdx, sideKey, extra = null) {
  const lane = state.lanes[laneIdx];
  const side = state[sideKey];
  const rule = LANES[laneIdx];
  const counter = applyCounters(state, laneIdx, sideKey);
  const cards = [];
  const list = lane[sideKey];
  for (const card of list) {
    const scored = cardValue(state, laneIdx, sideKey, card);
    const zeroed = counter.hits.has(card.uid);
    cards.push({
      uid: card.uid,
      card,
      suit: scored.suit,
      base: scored.end.value,
      value: zeroed ? 0 : scored.value,
      parts: scored.parts,
      zeroed,
    });
  }
  if (extra) {
    const scored = cardValue(state, laneIdx, sideKey, extra, { isIntent: sideKey === 'her' });
    const zeroed = counter.hits.has(extra.uid);
    cards.push({
      uid: extra.uid, card: extra, suit: scored.suit, base: scored.end.value,
      value: zeroed ? 0 : scored.value, parts: scored.parts, zeroed, preview: true,
    });
  }
  let sum = 0;
  for (const item of cards) sum += item.value;
  const boost = side.boost[laneIdx] + side.pendingBoost;
  const step = CHAIN_STEP + (sideKey === 'you' ? relicSum(side.relics, 'chainStep') : 0);
  const cap = CHAIN_CAP + (sideKey === 'you' ? relicSum(side.relics, 'chainCap') : 0);
  const chainHere = side.chain.card && cards.some((item) => item.uid === side.chain.card);
  const chain = chainHere ? Math.min(cap, step * Math.max(0, side.chain.len - 1)) : 0;
  const counterBonus = cards.some((item) => item.suit === rule.counter) && counter.hits.size > 0 ? counter.bonus : 0;
  const undercut = state[sideKey === 'you' ? 'her' : 'you'].shove[laneIdx];
  const total = Math.max(0, sum + boost + chain + counterBonus - undercut);
  const cap_ = DAMAGE_CAP + (sideKey === 'you' ? relicSum(side.relics, 'damagePlus') : 0);
  return {
    laneIdx, sideKey, cards, sum, boost, chain, chainLen: side.chain.len, counterBonus, undercut,
    total, breaker: rule.breaker, cap: cap_, damage: 0, rule, hasCounter: counter.hits.size > 0,
    counterSuit: rule.counter, counteredSuit: rule.countered, hasCounterCard: cards.some((item) => item.suit === rule.counter),
  };
}

/** One lane resolved: the higher total past the breaker takes the difference from the other side. */
export function laneResult(state, laneIdx) {
  const mine = evalLane(state, laneIdx, 'you');
  const hers = evalLane(state, laneIdx, 'her');
  let youDamage = 0;
  let herDamage = 0;
  if (mine.total >= mine.breaker || hers.total >= hers.breaker) {
    if (mine.total > hers.total) youDamage = Math.min(mine.cap, mine.total - hers.total);
    else if (hers.total > mine.total) herDamage = Math.min(hers.cap, hers.total - mine.total);
  }
  mine.damage = youDamage;
  hers.damage = herDamage;
  return { you: mine, her: hers, youDamage, herDamage };
}

/** The arithmetic strip: "8 + 3 + 6 + CHAIN +6 = 23". */
export function laneArithmetic(evaled) {
  const segments = evaled.cards.map((item) => String(item.value));
  if (evaled.boost) segments.push(`+${evaled.boost}`);
  if (evaled.chain) segments.push(`CHAIN +${evaled.chain}`);
  if (evaled.counterBonus) segments.push(`COUNTER +${evaled.counterBonus}`);
  if (evaled.undercut) segments.push(`UNDERTOW -${evaled.undercut}`);
  if (segments.length === 0) segments.push('0');
  return { segments, total: evaled.total };
}

function chainAfter(side, card) {
  const end = endOfCard(card);
  const link = end.keyword === 'link';
  if (side.chain.len === 0) return { suit: end.suit, len: 1, card: card.uid };
  if (link || end.suit === side.chain.suit) return { suit: end.suit, len: side.chain.len + 1, card: card.uid };
  return { suit: end.suit, len: 1, card: card.uid };
}

export function canPlay(state) {
  return state.phase === 'play' && !state.you.played && state.winner === null;
}

export function canFlip(state) {
  return state.phase === 'play' && !state.you.flipped && state.winner === null;
}

/** Play a card from hand into a lane. Returns true when it lands. */
export function playCard(state, sideKey, uid, laneIdx) {
  const side = state[sideKey];
  const index = side.hand.findIndex((card) => card.uid === uid);
  if (index < 0 || side.played || state.winner !== null) return false;
  const card = side.hand.splice(index, 1)[0];
  state.lanes[laneIdx][sideKey].push(card);
  const end = endOfCard(card);
  if (end.keyword === 'toll') {
    side.tide = Math.min(TIDE_MAX, side.tide + 1);
    note(state, `${side.name} tolls +1 TIDE`);
  }
  if (end.keyword === 'undertow') {
    side.pendingShove += UNDERCUT;
    note(state, `${side.name} sets an undertow`);
  }
  side.chain = chainAfter(side, card);
  side.chain.lane = laneIdx;
  if (side.chain.len > 1) {
    state.stats.chains += 1;
    note(state, `${side.name} chain ${side.chain.len} (${end.suit})`);
  }
  if (side.pendingBoost) {
    side.boost[laneIdx] += side.pendingBoost;
    side.pendingBoost = 0;
  }
  if (side.pendingShove) {
    side.shove[laneIdx] += side.pendingShove;
    side.pendingShove = 0;
  }
  side.played = true;
  state.events.push({ kind: 'play', side: sideKey, lane: laneIdx, uid: card.uid });
  return true;
}

/** Flip a card: in hand or already on the table. One flip a turn. */
export function flipCard(state, sideKey, uid) {
  const side = state[sideKey];
  if (side.flipped || state.winner !== null) return false;
  let card = side.hand.find((item) => item.uid === uid);
  if (!card) {
    for (const lane of state.lanes) {
      card = lane[sideKey].find((item) => item.uid === uid);
      if (card) break;
    }
  }
  if (!card) return false;
  card.live = card.live === 'flow' ? 'ebb' : 'flow';
  if (side.chain.card === card.uid) side.chain.suit = endOfCard(card).suit;
  side.flipped = true;
  state.stats.flips += 1;
  state.events.push({ kind: 'flip', side: sideKey, uid: card.uid });
  note(state, `${side.name} flips to ${endOfCard(card).suit.toUpperCase()} ${endOfCard(card).value}`);
  return true;
}

export function orderCost(state, order) {
  const cheap = relicSum(state.you.relics, 'orderCheap');
  return Math.max(0, order.cost - cheap);
}

export function takeOrder(state, index) {
  if (state.phase !== 'order' || state.winner !== null) return false;
  const order = state.orders[index];
  if (!order) return false;
  const cost = orderCost(state, order);
  if (state.you.tide < cost) return false;
  state.you.tide -= cost;
  state.orderUsed = index;
  state.stats.orders += 1;
  applyOrderEffect(state, 'you', order);
  state.orders.forEach((other, i) => {
    if (i !== index) applyRefuse(state, other);
  });
  note(state, `YOU take ${order.name}`);
  state.events.push({ kind: 'order', index });
  state.phase = 'play';
  return true;
}

function applyRefuse(state, order) {
  const her = state.her;
  const refuse = order.refuse;
  if (refuse.life) her.life = Math.min(LIFE, her.life + refuse.life);
  if (refuse.boost) her.pendingBoost += refuse.boost;
}

function applyOrderEffect(state, sideKey, order) {
  const side = state[sideKey];
  const effect = order.effect;
  if (effect.kind === 'draw') draw(state, sideKey, effect.n);
  else if (effect.kind === 'tide') side.tide = Math.min(TIDE_MAX, side.tide + effect.n);
  else if (effect.kind === 'heal') side.life = Math.min(LIFE, side.life + effect.n);
  else if (effect.kind === 'boost') side.pendingBoost += effect.n;
  else if (effect.kind === 'shove') side.pendingShove += effect.n;
  else if (effect.kind === 'anchor') side.anchorNext = true;
  else if (effect.kind === 'freeze') side.frozen += effect.n;
  else if (effect.kind === 'baitflip') {
    const card = state.her.hand.find((item) => item.uid === state.intent?.card);
    if (card) {
      card.live = card.live === 'flow' ? 'ebb' : 'flow';
      state.events.push({ kind: 'flip', side: 'her', uid: card.uid });
      note(state, 'her NEXT card is flipped by your order');
    }
  }
}

/** Skip the order phase: Mara takes the refuse of the cheapest order once. */
export function skipOrders(state) {
  if (state.phase !== 'order') return false;
  const cheapest = state.orders.reduce((a, b) => (a.cost <= b.cost ? a : b), state.orders[0]);
  applyRefuse(state, cheapest);
  note(state, 'you take no order');
  state.phase = 'play';
  return true;
}

/** The card Mara has on the table this turn (NEXT), her flip bait, and the card she plays next (THEN). */
export function intentOf(state) {
  const played = state.herPlayed;
  if (!played) return null;
  const card = state.lanes[played.lane].her.find((item) => item.uid === played.uid)
    || state.her.hand.find((item) => item.uid === played.uid);
  if (!card) return null;
  const end = endOfCard(card);
  const evaled = evalLane(state, played.lane, 'her');
  const myTotal = evalLane(state, played.lane, 'you').total;
  const alt = endOfCard({ ...card, live: card.live === 'flow' ? 'ebb' : 'flow' });
  const altTotal = evalLane(state, played.lane, 'her').total - end.value + alt.value;
  const rule = LANES[played.lane];
  const damage = (total, mine) => (total >= rule.breaker && total > mine ? Math.min(DAMAGE_CAP, total - mine) : 0);
  const next = state.herPlan
    ? state.her.hand.find((item) => item.uid === state.herPlan.card)
    : null;
  const nextEnd = next ? endOfCard(next) : null;
  return {
    uid: card.uid,
    card,
    suit: end.suit,
    value: end.value,
    laneIdx: played.lane,
    laneName: rule.name,
    total: evaled.total,
    myTotal,
    damage: damage(evaled.total, myTotal),
    baitDamage: damage(altTotal, myTotal),
    flipSuit: alt.suit,
    flipValue: alt.value,
    willBait: Boolean(state.herPlan && state.herPlan.bait),
    counterSuit: rule.counter,
    counteredSuit: rule.countered,
    countersYou: evaled.hasCounterCard,
    next: next && nextEnd ? {
      suit: nextEnd.suit, value: nextEnd.value, lane: state.herPlan.lane, laneName: LANES[state.herPlan.lane].name,
    } : null,
  };
}

/** Mara picks the card and lane she plays next turn, and whether she will bait a flip. */
export function planHer(state) {
  const her = state.her;
  const played = state.herPlayed;
  const pool = her.hand.filter((item) => !played || item.uid !== played.uid);
  if (pool.length === 0) {
    state.herPlan = null;
    state.intent = intentOf(state);
    return;
  }
  const weights = state.rival.weights;
  let best = null;
  for (const card of pool) {
    for (let laneIdx = 0; laneIdx < 3; laneIdx += 1) {
      const end = endOfCard(card);
      const evaled = evalLane(state, laneIdx, 'her', card);
      const mine = evalLane(state, laneIdx, 'you');
      const rule = LANES[laneIdx];
      let score = evaled.total * 0.9 * weights.break;
      score += Math.min(evaled.total - mine.total, 12) * 2.2 * weights.break;
      if (evaled.hasCounter) score += 5 * weights.counter;
      if (end.suit === rule.countered && mine.hasCounterCard) score -= 4 * weights.counter;
      if (her.chain.suit === end.suit) score += 3.5 * weights.chain;
      if (end.keyword === 'link') score += 1.5 * weights.chain;
      score += (3 - Math.abs(laneIdx - 1)) * weights.spread;
      score += rand(state) * 1.4;
      if (!best || score > best.score) best = { card: card.uid, lane: laneIdx, score };
    }
  }
  state.herPlan = { card: best.card, lane: best.lane, bait: weights.flip > 0.9 };
  state.intent = intentOf(state);
}

/** The bait: at resolution she flips the card already on the table when it helps her. */
export function baitFlip(state) {
  const weights = state.rival.weights;
  const played = state.herPlayed;
  if (!played || weights.flip < 0.5 || hasRelic(state.you.relics, 'baitProof')) return false;
  const card = state.lanes[played.lane].her.find((item) => item.uid === played.uid);
  if (!card) return false;
  const live = endOfCard(card);
  const swapped = { ...card, live: card.live === 'flow' ? 'ebb' : 'flow' };
  const alt = endOfCard(swapped);
  const asIs = evalLane(state, played.lane, 'her');
  const mine = evalLane(state, played.lane, 'you');
  const altTotal = asIs.total - live.value + alt.value;
  const altDamage = altTotal >= asIs.breaker && altTotal > mine.total ? Math.min(DAMAGE_CAP, altTotal - mine.total) : 0;
  const gain = (altTotal - asIs.total) * 0.7 + altDamage * 1.5;
  if (gain <= 0.5) return false;
  card.live = card.live === 'flow' ? 'ebb' : 'flow';
  if (state.her.chain.card === card.uid) state.her.chain.suit = endOfCard(card).suit;
  state.events.push({ kind: 'flip', side: 'her', uid: card.uid });
  note(state, `MARA baits: flips to ${endOfCard(card).suit.toUpperCase()} ${endOfCard(card).value}`);
  return true;
}

/** Mara puts her planned card on the table face-up, at the start of your turn. */
export function herPlayCard(state) {
  if (!state.herPlan) planHer(state);
  const plan = state.herPlan;
  if (!plan) return;
  const her = state.her;
  const card = her.hand.find((item) => item.uid === plan.card);
  if (!card) return;
  const end = endOfCard(card);
  her.hand.splice(her.hand.indexOf(card), 1);
  state.lanes[plan.lane].her.push(card);
  if (end.keyword === 'toll') her.tide = Math.min(TIDE_MAX + 2, her.tide + 1);
  if (end.keyword === 'undertow') her.pendingShove += UNDERCUT;
  her.chain = chainAfter(her, card);
  her.chain.lane = plan.lane;
  if (her.pendingBoost) {
    her.boost[plan.lane] += her.pendingBoost;
    her.pendingBoost = 0;
  }
  her.played = true;
  state.herPlayed = { uid: card.uid, lane: plan.lane };
  state.herPlan = null;
  state.events.push({ kind: 'play', side: 'her', lane: plan.lane, uid: card.uid });
  note(state, `MARA plays ${end.suit.toUpperCase()} ${end.value} into ${LANES[plan.lane].name}`);
}

/** Resolve both sides' lanes, sweep the lanes that break, then start the next turn. */
export function endTurn(state) {
  if (state.phase !== 'play' || state.winner !== null) return null;
  baitFlip(state);
  const report = { you: [], her: [], sweep: [], totals: [] };
  for (let laneIdx = 0; laneIdx < 3; laneIdx += 1) {
    const result = laneResult(state, laneIdx);
    const mine = result.you;
    const hers = result.her;
    report.totals.push({ lane: laneIdx, you: mine.total, her: hers.total, breaker: mine.breaker });
    if (mine.damage > 0) {
      state.her.life -= mine.damage;
      state.stats.dealt += mine.damage;
      state.stats.breaks += 1;
      report.you.push({ lane: laneIdx, damage: mine.damage, total: mine.total });
      if (hasRelic(state.you.relics, 'sweepHeal')) {
        state.you.life = Math.min(99, state.you.life + relicSum(state.you.relics, 'sweepHeal'));
      }
    }
    if (hers.damage > 0) {
      state.you.life -= hers.damage;
      state.stats.taken += hers.damage;
      report.her.push({ lane: laneIdx, damage: hers.damage, total: hers.total });
    }
    if (mine.damage > 0 || hers.damage > 0) {
      const chainLost = [state.you.chain.card, state.her.chain.card];
      const swept = [...state.lanes[laneIdx].you, ...state.lanes[laneIdx].her];
      state.discard.push(...swept);
      state.lanes[laneIdx].you = [];
      state.lanes[laneIdx].her = [];
      state.stats.swept += 1;
      report.sweep.push(laneIdx);
      for (const uid of chainLost) {
        if (swept.some((card) => card.uid === uid)) {
          if (state.you.chain.card === uid) state.you.chain = { suit: null, len: 0, card: null, lane: -1 };
          if (state.her.chain.card === uid) state.her.chain = { suit: null, len: 0, card: null, lane: -1 };
        }
      }
    }
    state.you.boost[laneIdx] = 0;
    state.her.boost[laneIdx] = 0;
    state.you.shove[laneIdx] = 0;
    state.her.shove[laneIdx] = 0;
  }
  state.you.played = false;
  state.you.flipped = false;
  state.her.played = false;
  state.you.anchorNext = false;
  state.her.frozen = 0;
  state.you.frozen = 0;
  state.stats.turns += 1;
  if (state.you.life <= 0 || state.her.life <= 0) {
    state.winner = state.her.life <= 0 && state.you.life <= 0 ? 'you' : state.her.life <= 0 ? 'you' : 'her';
    state.cause = state.winner === 'you' ? 'MARA’S LANES GAVE WAY' : 'THE HARBOUR TOOK YOU';
    state.phase = 'over';
    report.winner = state.winner;
    return report;
  }
  state.turn += 1;
  state.beaconTurn += 1;
  if (state.beaconTurn % BEACON_EVERY === 0) state.beacon = (state.beacon + 1) % 5;
  state.you.tide = Math.min(TIDE_MAX, state.you.tide + TIDE_PER_TURN + relicSum(state.you.relics, 'tideTurn'));
  const want = handSize('you', state.you);
  if (state.you.hand.length < want) draw(state, 'you', want - state.you.hand.length);
  if (state.her.hand.length < HAND_SIZE) draw(state, 'her', HAND_SIZE - state.her.hand.length);
  rollOrders(state);
  state.phase = 'order';
  state.herPlayed = null;
  herPlayCard(state);
  planHer(state);
  return report;
}

/** Cards the rival has on the table, for the intent line. */
export function herLaneCards(state, laneIdx) {
  return state.lanes[laneIdx].her.slice();
}

export function laneFor(state, laneIdx) {
  return state.lanes[laneIdx];
}

export function cloneState(state) {
  return structuredClone(state);
}
