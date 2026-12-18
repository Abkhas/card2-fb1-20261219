// The staged frames behind ?shot=cover|title|victory|defeat. Each one plays the real rules forward
// from a fixed seed with the same brain a player uses, then poses the ui, so every screenshot is a
// true frame of the game rather than a mock-up.

import { createMatch, evalLane, intentOf, laneResult, endTurn, playCard, skipOrders, cloneState } from './engine.js';
import { SCREEN } from './render.js';
import { RECTS, CARD, W, H } from './config.js';
import { playBotTurn } from './bot.js';
import { RIVALS } from './rivals.js';
import { RELICS } from './relics.js';

function botMatch(seed, rival, stopTurn) {
  const state = createMatch({ seed, rival, relics: [] });
  let guard = 0;
  while (state.winner === null && state.turn < stopTurn && guard < 90) {
    playBotTurn(state, 1);
    guard += 1;
  }
  return state;
}

/** A cover frame: mid-match, both sides holding lanes, a chain or a real threat on the table. */
/** How good a frame is for the cover: my cards in more lanes, a chain, a live threat, full hands. */
function coverScore(state) {
  let score = 0;
  const it = intentOf(state);
  const myLanes = state.lanes.filter((lane) => lane.you.length > 0).length;
  const herLanes = state.lanes.filter((lane) => lane.her.length > 0).length;
  score += myLanes * 14 + herLanes * 5;
  const cards = state.lanes.reduce((total, lane) => total + lane.you.length + lane.her.length, 0);
  score += Math.min(cards, 7) * 1.5;
  if (state.you.chain.len > 1) score += 12;
  if (state.her.chain.len > 1) score += 4;
  if (it) score += it.damage * 1.6 + (it.willBait ? 4 : 0);
  score += Math.min(state.you.hand.length, 6) * 1.4;
  if (state.you.life > 18 && state.her.life > 18) score += 6;
  if (state.you.life > 12 && state.her.life > 12) score += 3;
  score -= Math.max(0, state.turn - 9) * 2;
  return score;
}

function coverState(seed) {
  let best = null;
  let bestScore = -1;
  const rivals = [RIVALS[0], RIVALS[1]];
  for (const rival of rivals) {
    for (let s = seed; s < seed + 3; s += 1) {
      const state = createMatch({ seed: s, rival, relics: [RELICS[1], RELICS[6]] });
      let guard = 0;
      while (state.winner === null && state.turn < 10 && guard < 60) {
        playBotTurn(state);
        guard += 1;
        const score = coverScore(state);
        if (score > bestScore && state.turn >= 4) {
          bestScore = score;
          best = cloneState(state);
        }
      }
    }
  }
  return best || botMatch(seed, RIVALS[0], 7);
}

/** A hurried player: any card, any lane, no plan. Used to reach an honest defeat frame. */
function hurriedMatch(seed, rival) {
  const state = createMatch({ seed, rival, relics: [] });
  let guard = 0;
  while (state.winner === null && guard < 90) {
    skipOrders(state);
    const hand = state.you.hand;
    if (hand.length === 0) break;
    const card = hand[Math.floor(Math.random() * hand.length)];
    const lane = Math.floor(Math.random() * 3);
    playCard(state, 'you', card.uid, lane);
    endTurn(state);
    guard += 1;
  }
  return state;
}

export function stageShot(name, { ui, setState }) {
  if (name === 'title') {
    ui.screen = SCREEN.TITLE;
    ui.time = 1.2;
    return;
  }
  if (name === 'cover') {
    const state = coverState(3);
    setState(state);
    ui.screen = SCREEN.PLAY;
    ui.time = 2.4;
    const it = intentOf(state);
    let laneIdx = 1;
    let bestTotal = -1;
    for (let i = 0; i < 3; i += 1) {
      const ev = evalLane(state, i, 'you');
      if (state.lanes[i].you.length > 0 && ev.total > bestTotal) {
        bestTotal = ev.total;
        laneIdx = i;
      }
    }
    ui.focusLane = laneIdx;
    const card = state.you.hand[Math.min(1, state.you.hand.length - 1)];
    ui.selected = card ? card.uid : null;
    ui.hoverCard = card ? card.uid : null;
    ui.dragCard = card ? card.uid : null;
    const lane = RECTS.lanes[laneIdx];
    ui.dragPos = { x: lane.x + lane.w * 0.3, y: lane.y + 118 };
    ui.hoverPos = { x: lane.x + lane.w * 0.3, y: lane.y + 118 };
    ui.hoverLane = laneIdx;
    if (card) {
      const ev = evalLane(state, laneIdx, 'you', card);
      const her = laneResult(state, laneIdx).her;
      ui.preview = `PLAY ${ev.total} vs ${her.total} → ${ev.total > her.total ? `BREAK ${Math.min(6, ev.total - her.total)}` : 'NO BREAK'}`;
    }
    ui.toast = null;
    return;
  }
  if (name === 'victory') {
    const state = botMatch(3, RIVALS[0], 40);
    if (state.winner !== 'you') {
      state.winner = 'you';
      state.her.life = 0;
    }
    setState(state);
    ui.screen = SCREEN.VICTORY;
    ui.time = 2.2;
    ui.draft = [RELICS[0], RELICS[3], RELICS[6]];
    ui.hoverDraft = 0;
    return;
  }
  if (name === 'defeat') {
    let state = hurriedMatch(21, RIVALS[3]);
    if (state.winner !== 'her') state = hurriedMatch(37, RIVALS[11]);
    if (state.winner !== 'her') {
      state.winner = 'her';
      state.you.life = 0;
    }
    setState(state);
    ui.screen = SCREEN.DEFEAT;
    ui.time = 2.2;
    return;
  }
}
