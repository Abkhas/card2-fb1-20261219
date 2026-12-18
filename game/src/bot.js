// The player's brain, also used by the headless test and by the staged screenshots. It looks one
// turn ahead: every card, every lane, both flip states, then Mara's answer and the lane resolution,
// and keeps the turn that leaves the best life difference.

import {
  cloneState, endTurn, evalLane, flipCard, orderCost, playCard, skipOrders, takeOrder,
} from './engine.js';

const WIN = 10000;

/** How close each side was to a break this turn, before the lanes were swept. */
function buildUp(report) {
  if (!report) return 0;
  let best = -99;
  for (const lane of report.totals) {
    const gap = (lane.you - lane.her) / Math.max(1, lane.breaker);
    best = Math.max(best, gap);
  }
  return best * 12;
}

function scoreAfter(state, report) {
  if (state.winner === 'you') return WIN - state.stats.turns;
  if (state.winner === 'her') return -WIN + state.stats.turns;
  const life = state.you.life - state.her.life;
  const build = buildUp(report);
  let dealt = 0;
  let taken = 0;
  if (report) {
    for (const hit of report.you) dealt += hit.damage;
    for (const hit of report.her) taken += hit.damage;
  }
  const hand = state.you.hand.length - state.her.hand.length;
  return life * 8 + build + dealt * 2 - taken * 1.5 + hand * 0.4 + state.you.tide * 0.5;
}

/** Every play the player could make right now, each scored by the state it leaves behind. */
export function rankMoves(state, depth = 2) {
  const moves = [];
  const hand = state.you.hand;
  for (const card of hand) {
    for (let laneIdx = 0; laneIdx < 3; laneIdx += 1) {
      for (const doFlip of [false, true]) {
        const trial = cloneState(state);
        const uid = card.uid;
        if (doFlip) flipCard(trial, 'you', uid);
        if (!playCard(trial, 'you', uid, laneIdx)) continue;
        const report = endTurn(trial);
        const mine = report ? report.you.find((item) => item.lane === laneIdx) : null;
        const hers = report ? report.her.find((item) => item.lane === laneIdx) : null;
        moves.push({
          uid,
          lane: laneIdx,
          flip: doFlip,
          score: scoreAfter(trial, report),
          damage: mine ? mine.damage : 0,
          taken: hers ? hers.damage : 0,
        });
      }
    }
  }
  moves.sort((a, b) => b.score - a.score);
  if (depth > 1) {
    for (let i = 0; i < Math.min(4, moves.length); i += 1) {
      const move = moves[i];
      const trial = cloneState(state);
      if (move.flip) flipCard(trial, 'you', move.uid);
      playCard(trial, 'you', move.uid, move.lane);
      const report = endTurn(trial);
      if (trial.winner !== null) {
        move.score = scoreAfter(trial, report);
        continue;
      }
      const next = rankMoves(trial, 1)[0];
      if (!next) continue;
      if (next.flip) flipCard(trial, 'you', next.uid);
      playCard(trial, 'you', next.uid, next.lane);
      const second = endTurn(trial);
      move.score = move.score * 0.45 + scoreAfter(trial, second) * 0.55;
    }
    moves.sort((a, b) => b.score - a.score);
  }
  return moves;
}

/** Take one order, skip the rest, or skip them all; the best of the four. */
export function chooseOrder(state, depth = 2) {
  const options = [];
  const base = cloneState(state);
  skipOrders(base);
  const skipped = rankMoves(base, depth)[0];
  options.push({ index: -1, score: skipped ? skipped.score : -WIN, move: skipped });
  for (let i = 0; i < state.orders.length; i += 1) {
    const order = state.orders[i];
    if (orderCost(state, order) > state.you.tide) continue;
    const trial = cloneState(state);
    if (!takeOrder(trial, i)) continue;
    const best = rankMoves(trial, depth)[0];
    options.push({ index: i, score: best ? best.score : -WIN, move: best });
  }
  options.sort((a, b) => b.score - a.score);
  return options[0];
}

/** Play the whole turn for the player and return the move that was made. */
export function playBotTurn(state, depth = 2) {
  let move = null;
  if (state.phase === 'order') {
    const choice = chooseOrder(state, depth);
    if (choice.index >= 0) takeOrder(state, choice.index);
    else skipOrders(state);
    move = choice.move;
  } else {
    move = rankMoves(state, depth)[0] ?? null;
  }
  if (!move) {
    endTurn(state);
    return null;
  }
  if (move.flip) flipCard(state, 'you', move.uid);
  playCard(state, 'you', move.uid, move.lane);
  endTurn(state);
  return move;
}

/** A full match, player brain against the rival, for the headless test. */
export function playMatch({ seed, rival, relics = [] }) {
  const state = createMatchForBot(seed, rival, relics);
  let guard = 0;
  while (state.winner === null && guard < 200) {
    playBotTurn(state);
    guard += 1;
  }
  return state;
}

import { createMatch } from './engine.js';

function createMatchForBot(seed, rival, relics) {
  return createMatch({ seed, rival, relics, keepLog: false });
}
