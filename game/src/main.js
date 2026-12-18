// Boot, the screen flow and the one loop: input is read every frame, the table is painted from the
// match state, and the game moves between title, table, victory and defeat.

import { RECTS, CARD, W, H, LIFE } from './config.js';
import {
  createMatch, takeOrder, skipOrders, playCard, flipCard, endTurn, intentOf, evalLane,
  canFlip, laneResult,
} from './engine.js';
import { RIVALS } from './rivals.js';
import { RELICS } from './relics.js';
import { createRenderer, SCREEN } from './render.js';
import { createInput } from './input.js';
import { sfx } from './audio.js';
import { createRandom } from './random.js';

const params = new URLSearchParams(window.location.search);
const shotName = params.get('shot');
const seedParam = Number.parseInt(params.get('seed') ?? '', 10);
const baseSeed = Number.isInteger(seedParam) ? seedParam : 1 + Math.floor(Math.random() * 9000);

const canvas = document.getElementById('game');
const status = document.getElementById('status');
const renderer = createRenderer(canvas);
renderer.resize();
window.addEventListener('resize', () => renderer.resize());

const ui = {
  screen: SCREEN.TITLE,
  time: 0,
  hoverCard: null,
  hoverPos: null,
  hoverLane: null,
  hoverOrder: null,
  hoverFlip: false,
  hoverDraft: null,
  selected: null,
  dragCard: null,
  dragPos: { x: 0, y: 0 },
  focusLane: 0,
  preview: '',
  toast: null,
  handRects: [],
  playRect: null,
  draft: null,
};

const run = { rivalIndex: 0, relics: [], seed: baseSeed };
let state = createMatch({ seed: baseSeed, rival: RIVALS[0], relics: [] });
let draftOffer = [];
let pendingEnd = 0;

const input = createInput(canvas, (x, y) => renderer.toTable(x, y));

function announce(message) {
  if (status) status.textContent = message;
}

function toast(message) {
  ui.toast = { text: message, life: 2.4 };
  announce(message);
}

function startMatch(rivalIndex, relics) {
  run.rivalIndex = rivalIndex;
  run.relics = relics;
  run.seed = baseSeed + rivalIndex * 17;
  state = createMatch({ seed: run.seed, rival: RIVALS[rivalIndex], relics });
  ui.screen = SCREEN.PLAY;
  ui.selected = null;
  ui.dragCard = null;
  ui.focusLane = 0;
  ui.toast = null;
  pendingEnd = 0;
  announce(`${RIVALS[rivalIndex].name}. Your turn: take an order, then play a card.`);
}

function draftOfferFor(owned) {
  const rng = createRandom(baseSeed * 31 + owned.length * 7 + 3);
  const pool = RELICS.filter((relic) => !owned.some((have) => have.id === relic.id));
  const picks = [];
  const copy = pool.slice();
  for (let i = 0; i < 3 && copy.length > 0; i += 1) {
    const index = Math.floor(rng() * copy.length) % copy.length;
    picks.push(copy.splice(index, 1)[0]);
  }
  return picks;
}

function finishMatch() {
  if (state.winner === 'you') {
    ui.screen = SCREEN.VICTORY;
    draftOffer = draftOfferFor(run.relics);
    ui.draft = draftOffer;
    sfx.win();
    announce('Victory.');
  } else {
    ui.screen = SCREEN.DEFEAT;
    sfx.lose();
    announce('Defeat.');
  }
}

function resolveTurn() {
  if (state.winner !== null) return;
  const report = endTurn(state);
  if (!report) return;
  if (report.you.length || report.her.length) {
    sfx.breakTide();
    const bits = [];
    for (const hit of report.you) bits.push(`YOU BREAK ${state.lanes[hit.lane].you.length ? '' : ''}LANE ${hit.lane + 1} FOR ${hit.damage}`);
    for (const hit of report.her) bits.push(`SHE BREAKS LANE ${hit.lane + 1} FOR ${hit.damage}`);
    toast(bits.join(' · '));
    if (report.her.length) sfx.hurt();
  }
  if (state.winner !== null) {
    setTimeout(finishMatch, 650);
  }
}

function handlePlayPhaseClick(x, y) {
  const laneIdx = laneAt(x, y);
  if (laneIdx === null) return;
  if (ui.selected) {
    if (playCard(state, 'you', ui.selected, laneIdx)) {
      ui.focusLane = laneIdx;
      sfx.snap();
      ui.selected = null;
      ui.dragCard = null;
      const chain = state.you.chain.len;
      if (chain > 1) {
        sfx.chain(chain);
        toast(`CHAIN ${chain} — ${state.you.chain.suit.toUpperCase()} +${Math.min(9, 3 * (chain - 1))}`);
      }
    }
  }
}

function laneAt(x, y) {
  for (let i = 0; i < 3; i += 1) {
    const r = RECTS.lanes[i];
    if (x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h) return i;
  }
  return null;
}

function inRect(r, x, y) {
  return r && x >= r.x && x <= r.x + r.w && y >= r.y && y <= r.y + r.h;
}

function cardAt(x, y) {
  for (let i = ui.handRects.length - 1; i >= 0; i -= 1) {
    const r = ui.handRects[i];
    if (inRect(r, x, y)) return state.you.hand[i];
  }
  return null;
}

function updateHover() {
  const { x, y } = input.mouse;
  ui.hoverPos = { x, y };
  const card = cardAt(x, y);
  ui.hoverCard = card ? card.uid : null;
  ui.hoverLane = laneAt(x, y);
  if (ui.hoverLane !== null) ui.focusLane = ui.hoverLane;
  ui.hoverFlip = inRect(RECTS.flipButton, x, y);
  ui.hoverOrder = null;
  if (state.phase === 'order') {
    state.orders.forEach((order, i) => {
      if (inRect(RECTS.orders[i], x, y)) ui.hoverOrder = i;
    });
  }
  if (ui.screen === SCREEN.VICTORY && ui.draft) {
    ui.hoverDraft = null;
    ui.draft.forEach((relic, i) => {
      const w = CARD.draft.w;
      const rx = W / 2 - (w * 3 + 40) / 2 + i * (w + 20);
      if (x >= rx && x <= rx + w && y >= 372 && y <= 372 + CARD.draft.h) ui.hoverDraft = i;
    });
  }
  // will-play preview for the focused lane
  ui.preview = '';
  if (card && ui.hoverLane !== null && state.phase === 'play') {
    const ev = evalLane(state, ui.hoverLane, 'you', card);
    const her = laneResult(state, ui.hoverLane).her;
    ui.preview = `PLAY ${card ? '' : ''}${ev.total} vs ${her.total} → ${ev.total > her.total ? `BREAK ${Math.min(6, ev.total - her.total)}` : 'NO BREAK'}`;
  }
}

function handleClicks() {
  while (input.clicks.length) {
    const click = input.clicks.shift();
    const { x, y } = click;
    if (ui.screen === SCREEN.TITLE) {
      const r = ui.playRect || { x: W / 2 - 140, y: 330, w: 280, h: 76 };
      if (inRect(r, x, y)) {
        sfx.deal();
        startMatch(0, []);
      }
      continue;
    }
    if (ui.screen === SCREEN.VICTORY) {
      if (ui.hoverDraft !== null && ui.draft) {
        const relic = ui.draft[ui.hoverDraft];
        const relics = [...run.relics, relic];
        sfx.order();
        const nextIndex = Math.min(RIVALS.length - 1, run.rivalIndex + 1);
        startMatch(nextIndex, relics);
      }
      continue;
    }
    if (ui.screen === SCREEN.DEFEAT) {
      sfx.deal();
      startMatch(0, []);
      continue;
    }
    if (state.winner !== null) continue;
    if (click.button === 2) {
      if (ui.hoverCard && canFlip(state)) {
        if (flipCard(state, 'you', ui.hoverCard)) sfx.flip();
      }
      continue;
    }
    if (ui.hoverOrder !== null) {
      const order = state.orders[ui.hoverOrder];
      if (takeOrder(state, ui.hoverOrder)) {
        sfx.order();
        toast(`${order.name} — ${order.text}`);
      }
      continue;
    }
    if (inRect(RECTS.flipButton, x, y)) {
      const target = ui.selected || ui.hoverCard;
      if (target && canFlip(state)) {
        if (flipCard(state, 'you', target)) sfx.flip();
      }
      continue;
    }
    if (inRect(RECTS.endTurn, x, y)) {
      endTurnPressed();
      continue;
    }
    if (ui.dragCard && ui.hoverLane !== null) {
      if (playCard(state, 'you', ui.dragCard, ui.hoverLane)) {
        sfx.snap();
        ui.focusLane = ui.hoverLane;
      }
      ui.dragCard = null;
      continue;
    }
    if (ui.hoverLane !== null) {
      handlePlayPhaseClick(x, y);
      continue;
    }
    if (ui.hoverCard) {
      ui.selected = ui.selected === ui.hoverCard ? null : ui.hoverCard;
      sfx.deal();
      continue;
    }
    ui.selected = null;
  }
}

function endTurnPressed() {
  if (state.phase === 'order') {
    skipOrders(state);
    return;
  }
  if (state.phase === 'play') resolveTurn();
}

function handleKeys() {
  while (input.keys.length) {
    const key = input.keys.shift();
    if (ui.screen === SCREEN.TITLE) {
      if (key === ' ' || key === 'enter') startMatch(0, []);
      continue;
    }
    if (ui.screen === SCREEN.VICTORY) {
      if (key >= '1' && key <= '3' && ui.draft) {
        const relic = ui.draft[Number(key) - 1];
        if (relic) {
          sfx.order();
          startMatch(Math.min(RIVALS.length - 1, run.rivalIndex + 1), [...run.relics, relic]);
        }
      }
      continue;
    }
    if (ui.screen === SCREEN.DEFEAT) {
      if (key === ' ' || key === 'enter') startMatch(0, []);
      continue;
    }
    if (state.winner !== null) continue;
    if (key >= '1' && key <= '3') {
      const index = Number(key) - 1;
      if (state.phase === 'order' && takeOrder(state, index)) sfx.order();
    } else if (key === 'a' || key === 's' || key === 'd') {
      const laneIdx = { a: 0, s: 1, d: 2 }[key];
      ui.focusLane = laneIdx;
      if (ui.selected && playCard(state, 'you', ui.selected, laneIdx)) {
        sfx.snap();
        ui.selected = null;
      }
    } else if (key === 'f') {
      const target = ui.selected || ui.hoverCard;
      if (target && canFlip(state)) {
        if (flipCard(state, 'you', target)) sfx.flip();
      }
    } else if (key === ' ' || key === 'enter') {
      endTurnPressed();
    } else if (key === 'escape') {
      ui.selected = null;
    } else if (key === 'm') {
      sfx.mute(!ui.muted);
      ui.muted = !ui.muted;
    }
  }
}

function trackDrag() {
  if (input.down && input.dragStart) {
    const dx = input.mouse.x - input.dragStart.x;
    const dy = input.mouse.y - input.dragStart.y;
    if (Math.hypot(dx, dy) > 8 && ui.screen === SCREEN.PLAY && state.phase === 'play') {
      const card = cardAt(input.dragStart.x, input.dragStart.y);
      if (card && !state.you.played) ui.dragCard = card.uid;
    }
  } else if (!input.down) {
    if (ui.dragCard) ui.dragCard = null;
  }
  ui.dragPos = input.mouse;
}

let last = performance.now();
let frames = 0;

function frame(now) {
  const dt = Math.min(0.05, (now - last) / 1000);
  last = now;
  ui.time += dt;
  if (ui.toast) {
    ui.toast.life -= dt;
    if (ui.toast.life <= 0) ui.toast = null;
  }
  updateHover();
  handleKeys();
  handleClicks();
  trackDrag();
  renderer.draw({ state, ui, screen: ui.screen, time: ui.time, draft: ui.draft });
  frames += 1;
  requestAnimationFrame(frame);
}

window.__tide = {
  get state() { return state; },
  setState(next) { state = next; },
  ui,
  run,
  startMatch,
  RIVALS,
};

if (shotName) {
  import('./shots.js').then(({ stageShot }) => {
    stageShot(shotName, { ui, setState: (next) => { state = next; } });
    let painted = 0;
    const paint = () => {
      renderer.draw({ state: window.__tide.state, ui, screen: ui.screen, time: ui.time, draft: ui.draft });
      painted += 1;
      if (painted < 3) requestAnimationFrame(paint);
      else window.__shotReady = true;
    };
    requestAnimationFrame(paint);
  });
} else {
  announce('The Turning Tide. Press Space or click to play.');
  requestAnimationFrame(frame);
}

export { startMatch, ui, state, renderer };
