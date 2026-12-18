// The table: everything the player sees, drawn from the match state and the ui state (hover,
// drag, focus, animation). Nothing here changes the rules; it only reads them.

import {
  RECTS, W, H, PALETTE, FONT, FONT_UI, CARD, MIN_TEXT, GAME_TITLE, GAME_SUBTITLE,
  TIDE_MAX, LIFE,
} from './config.js';
import { LANES, SUITS, suit } from './suits.js';
import { CARD_BY_ID, endOfCard } from './cards.js';
import { evalLane, laneArithmetic, laneResult, intentOf, beaconSuit, orderCost, canFlip } from './engine.js';
import { drawCard, drawIntentCard } from './cardart.js';
import { paintHarbour, drawPortrait, drawLighthouse, drawSuitIcon, rounded } from './art.js';

export const SCREEN = { TITLE: 'title', PLAY: 'play', VICTORY: 'victory', DEFEAT: 'defeat' };

const INK = '#1e2a36';
const INK_SOFT = 'rgba(30,42,54,0.68)';
const CREAM = '#fffaf0';

function text(ctx, str, x, y, size, colour = INK, opts = {}) {
  ctx.save();
  ctx.font = `${opts.weight ?? 600} ${Math.max(MIN_TEXT - 3, size)}px ${opts.font || FONT_UI}`;
  ctx.fillStyle = colour;
  ctx.textAlign = opts.align || 'left';
  ctx.textBaseline = opts.baseline || 'middle';
  if (opts.max) ctx.fillText(str, x, y, opts.max);
  else ctx.fillText(str, x, y);
  ctx.restore();
}

function panel(ctx, r, opts = {}) {
  ctx.save();
  ctx.shadowColor = 'rgba(38,28,20,0.18)';
  ctx.shadowBlur = 14;
  ctx.shadowOffsetY = 4;
  rounded(ctx, r.x, r.y, r.w, r.h, opts.radius ?? 10);
  ctx.fillStyle = opts.fill || 'rgba(255,250,240,0.82)';
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.lineWidth = 2;
  ctx.strokeStyle = opts.stroke || 'rgba(120,86,54,0.35)';
  ctx.stroke();
  ctx.restore();
}

function button(ctx, r, opts = {}) {
  const active = opts.active;
  const enabled = opts.enabled !== false;
  ctx.save();
  ctx.shadowColor = 'rgba(30,22,16,0.25)';
  ctx.shadowBlur = active ? 16 : 8;
  ctx.shadowOffsetY = 3;
  rounded(ctx, r.x, r.y, r.w, r.h, 10);
  const grad = ctx.createLinearGradient(r.x, r.y, r.x, r.y + r.h);
  if (!enabled) {
    grad.addColorStop(0, 'rgba(196,184,166,0.7)');
    grad.addColorStop(1, 'rgba(168,156,138,0.7)');
  } else if (active) {
    grad.addColorStop(0, '#ffd98a');
    grad.addColorStop(1, '#e8a53a');
  } else {
    grad.addColorStop(0, 'rgba(255,252,244,0.95)');
    grad.addColorStop(1, 'rgba(238,222,198,0.95)');
  }
  ctx.fillStyle = grad;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.strokeStyle = active ? '#a5661a' : 'rgba(120,96,68,0.6)';
  ctx.lineWidth = active ? 2.5 : 1.5;
  ctx.stroke();
  ctx.restore();
}

function chip(ctx, str, x, y, size, colour, bg) {
  ctx.save();
  ctx.font = `700 ${size}px ${FONT_UI}`;
  const w = ctx.measureText(str).width + size * 1.1;
  rounded(ctx, x, y - size * 0.85, w, size * 1.7, size * 0.85);
  ctx.fillStyle = bg || 'rgba(30,42,54,0.85)';
  ctx.fill();
  ctx.fillStyle = colour || '#fff6e2';
  ctx.textAlign = 'left';
  ctx.textBaseline = 'middle';
  ctx.fillText(str, x + size * 0.55, y + 1);
  ctx.restore();
  return w;
}

export function createRenderer(canvas) {
  const ctx = canvas.getContext('2d');
  const backdrop = document.createElement('canvas');
  backdrop.width = W;
  backdrop.height = H;
  const bctx = backdrop.getContext('2d');

  const view = { scale: 1, ox: 0, oy: 0 };

  function resize() {
    const dpr = Math.min(2, window.devicePixelRatio || 1);
    const cssW = window.innerWidth;
    const cssH = window.innerHeight;
    canvas.width = Math.floor(cssW * dpr);
    canvas.height = Math.floor(cssH * dpr);
    canvas.style.width = `${cssW}px`;
    canvas.style.height = `${cssH}px`;
    const scale = Math.min(cssW / W, cssH / H);
    view.scale = scale * dpr;
    view.ox = (canvas.width - W * view.scale) / 2;
    view.oy = (canvas.height - H * view.scale) / 2;
  }

  /** Table coordinates from a mouse event. */
  function toTable(clientX, clientY) {
    const rect = canvas.getBoundingClientRect();
    const x = (clientX - rect.left) * (canvas.width / rect.width);
    const y = (clientY - rect.top) * (canvas.height / rect.height);
    return { x: (x - view.ox) / view.scale, y: (y - view.oy) / view.scale };
  }

  function handPositions(count, extraLift = 0) {
    const hand = RECTS.hand;
    const w = CARD.hand.w;
    const spacing = Math.min(w * 0.86, (hand.w - w) / Math.max(1, count - 1));
    const total = w + spacing * Math.max(0, count - 1);
    const startX = hand.x + (hand.w - total) / 2;
    const list = [];
    for (let i = 0; i < count; i += 1) {
      const mid = (count - 1) / 2;
      const lift = Math.abs(i - mid) * 5;
      list.push({
        x: startX + i * spacing,
        y: hand.y + lift - extraLift,
        w,
        h: CARD.hand.h,
      });
    }
    return list;
  }

  function laneCardPositions(count, lane) {
    const list = [];
    const spacing = 64;
    for (let i = 0; i < count; i += 1) {
      list.push({ x: lane.x + 10 + i * spacing, y: 0, w: 62, h: 86 });
    }
    return list;
  }

  function drawBackdrop(time) {
    bctx.clearRect(0, 0, W, H);
    paintHarbour(bctx, W, H, time);
    // the table itself: warm stone, with the harbour showing at the edges
    const grad = bctx.createLinearGradient(0, 0, 0, H);
    grad.addColorStop(0, 'rgba(255,232,200,0.02)');
    grad.addColorStop(0.42, 'rgba(255,214,168,0.08)');
    grad.addColorStop(1, 'rgba(120,80,54,0.28)');
    bctx.fillStyle = grad;
    bctx.fillRect(0, 0, W, H);
    const warm = bctx.createRadialGradient(W * 0.42, H * 0.38, 40, W * 0.42, H * 0.38, W * 0.7);
    warm.addColorStop(0, 'rgba(255,214,160,0.36)');
    warm.addColorStop(1, 'rgba(255,214,160,0)');
    bctx.fillStyle = warm;
    bctx.fillRect(0, 0, W, H);
    // the near edge of the quay, kept dark so the cards sit on it
    const edge = bctx.createLinearGradient(0, H * 0.78, 0, H);
    edge.addColorStop(0, 'rgba(28,20,16,0)');
    edge.addColorStop(1, 'rgba(22,16,12,0.42)');
    bctx.fillStyle = edge;
    bctx.fillRect(0, H * 0.78, W, H * 0.22);
  }

  function drawTopBar(state, ui) {
    const r = RECTS.topbar;
    ctx.save();
    ctx.fillStyle = 'rgba(24,32,42,0.62)';
    ctx.fillRect(0, 0, W, r.h);
    ctx.restore();
    const rival = state.rival;
    ctx.save();
    rounded(ctx, 10, 7, 30, 30, 15);
    ctx.fillStyle = rival.palette.coat;
    ctx.fill();
    ctx.restore();
    text(ctx, rival.name, 46, 15, 17, '#fff6e2', { weight: 700 });
    text(ctx, rival.title, 46, 32, 14, 'rgba(255,240,214,0.75)');
    const line = headline(state, ui);
    text(ctx, line, W / 2, 22, 22, '#fff3d6', { align: 'center', weight: 700, font: FONT, max: 520 });
    text(ctx, `DECK ${state.deck.length}  ·  DISCARD ${state.discard.length}`, W - 18, 22, 16,
      'rgba(255,240,214,0.85)', { align: 'right' });
  }

  /** The one-line decision the cover must carry: verb, number, what it costs. */
  function headline(state, ui) {
    const it = intentOf(state);
    if (!it) return 'THE HARBOUR WAITS';
    const lane = LANES[it.laneIdx];
    const who = state.rival.name.split(' ')[0];
    if (it.willBait && it.damage > 0) {
      return `${who} BAITS: FLIP TO ${it.flipSuit.toUpperCase()} ${it.flipValue} HALVES YOUR BLOW, THEN HITS ${it.damage}`;
    }
    if (it.damage > 0) {
      return `${lane.name} BREAKS FOR ${it.damage} — COUNTER WITH ${lane.counter.toUpperCase()} OR LOSE ${it.damage}`;
    }
    const best = ui.focusLane !== null ? evalLane(state, ui.focusLane, 'you') : null;
    if (best && best.damage > 0) return `${lane.name} BREAKS FOR ${best.damage} — PLAY IT NOW`;
    return 'FLIP A CARD TO SWAP ITS END — OR LET HER NEXT BAIT TAKE THE LANE';
  }

  function drawRivalZone(state, time, ui) {
    const it = intentOf(state);
    drawPortrait(ctx, RECTS.rivalPortrait.x, RECTS.rivalPortrait.y, RECTS.rivalPortrait.w, RECTS.rivalPortrait.h, state.rival, time);
    text(ctx, `${state.rival.name.split(' ')[0]}`, RECTS.rivalPortrait.x + 6, RECTS.rivalPortrait.y + RECTS.rivalPortrait.h - 12, 15,
      'rgba(255,248,232,0.9)');
    // NEXT = the card she has on the table, THEN = the card she plays next turn
    const nextRect = RECTS.rivalNext;
    const thenRect = RECTS.rivalThen;
    if (it) {
      drawIntentCard(ctx, it.card, nextRect.x, nextRect.y, nextRect.w, nextRect.h, 'NEXT', { glow: '#ffd98a' });
      const thenCard = state.herPlan ? state.her.hand.find((item) => item.uid === state.herPlan.card) : null;
      if (thenCard) {
        drawIntentCard(ctx, thenCard, thenRect.x, thenRect.y, thenRect.w, thenRect.h, 'THEN', { dim: true, tag: 'rgba(70,44,32,0.85)' });
      }
      // intent banner
      const b = RECTS.rivalIntent;
      panel(ctx, b, { fill: 'rgba(38,30,26,0.78)', stroke: 'rgba(255,220,160,0.5)' });
      text(ctx, `NEXT ${it.suit.toUpperCase()} ${it.value} INTO ${it.laneName}`, b.x + 12, b.y + 16, 17, '#ffe9b8', { weight: 700 });
      text(ctx, `COUNTER: ${it.counterSuit.toUpperCase()} ZEROES ${it.counteredSuit.toUpperCase()}`, b.x + 12, b.y + 36, 15, '#ffd0a8');
      text(ctx, it.willBait ? `BAIT: FLIPS TO ${it.flipSuit.toUpperCase()} ${it.flipValue} — ${it.baitDamage} DMG` : `THEN: ${it.next ? it.next.suit.toUpperCase() + ' ' + it.next.value + ' INTO ' + it.next.laneName : 'NONE'}`,
        b.x + 12, b.y + 56, 15, it.willBait ? '#ffb3a0' : 'rgba(255,240,214,0.8)', { max: b.w - 20 });
    }
    // relics row
    const rel = RECTS.captains;
    panel(ctx, rel);
    text(ctx, 'RELICS', rel.x + 10, rel.y + 12, 13, INK_SOFT, { weight: 700 });
    const relics = state.you.relics.slice(0, 3);
    if (relics.length === 0) text(ctx, 'NONE YET — WIN A DUEL TO DRAFT ONE', rel.x + 10, rel.y + 36, 14, INK_SOFT, { max: rel.w - 20 });
    relics.forEach((relic, i) => {
      const y = rel.y + 26 + i * 15;
      text(ctx, `${relic.name} · ${relic.text}`, rel.x + 10, y, 13, INK, { max: rel.w - 20 });
    });
    // life
    const life = RECTS.rivalLife;
    panel(ctx, life, { fill: 'rgba(60,28,28,0.72)', stroke: 'rgba(255,200,170,0.45)' });
    text(ctx, 'HER LIFE', life.x + life.w / 2, life.y + 20, 16, '#ffd9c2', { align: 'center', weight: 700 });
    text(ctx, String(Math.max(0, state.her.life)), life.x + life.w / 2, life.y + 76, 66, '#fff3e4', { align: 'center', weight: 700, font: FONT });
    text(ctx, `CHAIN ${state.her.chain.len}`, life.x + life.w / 2, life.y + 122, 15, '#ffd9c2', { align: 'center' });
    // incoming
    const inc = RECTS.incoming;
    const dmg = it ? it.damage : 0;
    panel(ctx, inc, { fill: dmg > 0 ? 'rgba(120,34,28,0.82)' : 'rgba(40,52,44,0.7)', stroke: 'rgba(255,200,170,0.4)' });
    text(ctx, 'INCOMING', inc.x + inc.w / 2, inc.y + 20, 16, '#ffe2cc', { align: 'center', weight: 700 });
    text(ctx, dmg > 0 ? `-${dmg}` : '0', inc.x + inc.w / 2, inc.y + 72, 54, dmg > 0 ? '#ffd2c4' : '#c8e8cf', { align: 'center', weight: 700, font: FONT });
    text(ctx, it ? it.laneName : '-', inc.x + inc.w / 2, inc.y + 116, 17, '#ffe2cc', { align: 'center', weight: 700 });
  }

  function drawLanes(state, ui) {
    for (let i = 0; i < 3; i += 1) {
      const r = RECTS.lanes[i];
      const rule = LANES[i];
      const mine = evalLane(state, i, 'you');
      const hers = evalLane(state, i, 'her');
      const res = laneResult(state, i);
      const focused = ui.focusLane === i;
      panel(ctx, r, {
        fill: focused ? 'rgba(255,244,222,0.95)' : 'rgba(255,250,240,0.86)',
        stroke: focused ? '#e8a53a' : 'rgba(255,255,255,0.65)',
      });
      text(ctx, rule.name, r.x + 12, r.y + 15, 18, INK, { weight: 700 });
      text(ctx, `BREAK ${rule.breaker}`, r.x + 12, r.y + 32, 13, INK_SOFT);
      text(ctx, `${mine.total}`, r.x + r.w - 104, r.y + 15, 22, '#2458a0', { weight: 700, font: FONT });
      text(ctx, `vs ${hers.total}`, r.x + r.w - 74, r.y + 16, 18, '#9a2f3a', { weight: 700, font: FONT });
      drawSuitIcon(ctx, rule.counter, r.x + r.w - 62, r.y + 34, 10, suit(rule.counter).colour, '#fffdf6');
      ctx.save();
      ctx.strokeStyle = INK; ctx.lineWidth = 2;
      ctx.beginPath(); ctx.moveTo(r.x + r.w - 48, r.y + 34); ctx.lineTo(r.x + r.w - 34, r.y + 34); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(r.x + r.w - 39, r.y + 29); ctx.lineTo(r.x + r.w - 33, r.y + 34); ctx.lineTo(r.x + r.w - 39, r.y + 39); ctx.stroke();
      ctx.restore();
      drawSuitIcon(ctx, rule.countered, r.x + r.w - 22, r.y + 34, 10, suit(rule.countered).colour, '#fffdf6');
      const herCards = laneCardPositions(state.lanes[i].her.length, r);
      state.lanes[i].her.forEach((card, k) => {
        const pos = herCards[k];
        const ev = hers.cards.find((item) => item.uid === card.uid);
        drawCard(ctx, card, pos.x, r.y + 40, pos.w, pos.h, {
          dim: ev?.zeroed,
          border: card.uid === state.herPlayed?.uid ? '#e8a53a' : undefined,
          borderWidth: card.uid === state.herPlayed?.uid ? 2.5 : undefined,
        });
        if (ev?.zeroed) text(ctx, '0', pos.x + pos.w / 2, r.y + 40 + pos.h / 2, 22, '#9a2f3a', { align: 'center', weight: 700 });
      });
      const myCards = laneCardPositions(state.lanes[i].you.length, r);
      state.lanes[i].you.forEach((card, k) => {
        const pos = myCards[k];
        const ev = mine.cards.find((item) => item.uid === card.uid);
        drawCard(ctx, card, pos.x, r.y + 128, pos.w, pos.h, { dim: ev?.zeroed });
        if (ev?.zeroed) text(ctx, '0', pos.x + pos.w / 2, r.y + 128 + pos.h / 2, 22, '#9a2f3a', { align: 'center', weight: 700 });
      });
      if (res.youDamage > 0 || res.herDamage > 0) {
        chip(ctx, res.youDamage > 0 ? `YOU BREAK ${res.youDamage}` : `SHE BREAKS ${res.herDamage}`,
          r.x + r.w / 2 - 58, r.y + r.h - 12, 13, '#fff6e2', res.youDamage > 0 ? '#2f6f4a' : '#9a2f3a');
      } else if (focused && ui.preview) {
        chip(ctx, ui.preview, r.x + r.w / 2 - 70, r.y + r.h - 12, 12, '#fff6e2', 'rgba(122,75,31,0.9)');
      }
      // an empty lane still explains itself
      if (state.lanes[i].you.length === 0 && state.lanes[i].her.length === 0) {
        ctx.save();
        ctx.globalAlpha = 0.22;
        drawSuitIcon(ctx, rule.counter, r.x + r.w / 2 - 26, r.y + r.h * 0.55, 22, suit(rule.counter).colour, null);
        drawSuitIcon(ctx, rule.countered, r.x + r.w / 2 + 26, r.y + r.h * 0.55, 22, suit(rule.countered).colour, null);
        ctx.restore();
        text(ctx, rule.blurb, r.x + r.w / 2, r.y + r.h * 0.72, 13, 'rgba(60,48,36,0.45)', { align: 'center', weight: 700 });
      }
      if (res.youDamage > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(47,111,74,0.12)';
        rounded(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fill();
        ctx.restore();
      } else if (res.herDamage > 0) {
        ctx.save();
        ctx.fillStyle = 'rgba(154,47,58,0.12)';
        rounded(ctx, r.x, r.y, r.w, r.h, 10);
        ctx.fill();
        ctx.restore();
      }
    }
  }

  function drawChainStrip(state, ui) {
    const r = RECTS.chain;
    const laneIdx = ui.focusLane ?? 0;
    const ev = evalLane(state, laneIdx, 'you');
    const arith = laneArithmetic(ev);
    ctx.save();
    ctx.fillStyle = 'rgba(26,34,44,0.72)';
    rounded(ctx, r.x, r.y, r.w, r.h, 8);
    ctx.fill();
    ctx.restore();
    const her = evalLane(state, laneIdx, 'her');
    const line = `${LANES[laneIdx].name}: ${arith.segments.join(' + ')} = ${arith.total}  vs  HER ${her.total}`;
    text(ctx, line, r.x + 12, r.y + r.h / 2, 21, '#ffe9b8', { weight: 700, font: FONT, max: r.w - 190 });
    text(ctx, ev.damage > 0 ? `BREAKS FOR ${ev.damage}` : `${ev.breaker - ev.total} SHORT`,
      r.x + r.w - 12, r.y + r.h / 2, 15, ev.damage > 0 ? '#9ef2b4' : 'rgba(255,240,214,0.8)', { align: 'right' });
  }

  function drawOrders(state, ui) {
    state.orders.forEach((order, i) => {
      const r = RECTS.orders[i];
      const cost = orderCost(state, order);
      const afford = state.you.tide >= cost;
      const active = ui.hoverOrder === i && state.phase === 'order' && afford;
      button(ctx, r, { active, enabled: state.phase === 'order' && afford });
      text(ctx, `${i + 1}`, r.x + 16, r.y + r.h / 2, 20, active ? '#5b3a06' : INK, { weight: 700, font: FONT });
      text(ctx, order.name.toUpperCase(), r.x + 36, r.y + 17, 15, active ? '#5b3a06' : INK, { weight: 700, max: r.w - 150 });
      text(ctx, `${order.text} · ${cost} TIDE`, r.x + 36, r.y + 37, 14, active ? '#6b4710' : INK_SOFT, { max: r.w - 132 });
      chip(ctx, `REFUSE ${order.refuseText}`, r.x + r.w - 96, r.y + r.h / 2, 12, '#fff6e2', 'rgba(122,54,42,0.9)');
    });
  }

  function drawHand(state, ui) {
    const positions = handPositions(state.you.hand.length);
    ui.handRects = positions;
    state.you.hand.forEach((card, i) => {
      const pos = positions[i];
      const hovered = ui.hoverCard === card.uid;
      const selected = ui.selected === card.uid;
      const isDragging = ui.dragCard === card.uid;
      if (isDragging) return;
      drawCard(ctx, card, pos.x, pos.y, pos.w, pos.h, {
        dim: ui.selected && !selected ? false : undefined,
        glow: selected ? '#e8a53a' : hovered ? 'rgba(232,165,58,0.7)' : undefined,
        border: selected ? '#a5661a' : undefined,
        borderWidth: selected ? 3 : undefined,
      });
      if (state.you.chain.card === card.uid) chip(ctx, 'CHAIN', pos.x + 6, pos.y + pos.h - 12, 11, '#fff6e2', '#2f6f4a');
    });
    // hover: lift it, and draw the snap ghost where it would land
    const hovered = state.you.hand.find((card) => card.uid === ui.hoverCard);
    if (hovered && !ui.dragCard) {
      const lift = { x: ui.hoverPos ? ui.hoverPos.x - CARD.hover.w / 2 : 512, y: 300 };
      drawCard(ctx, hovered, lift.x, lift.y, CARD.hover.w, CARD.hover.h, { glow: '#ffd98a', border: '#e8a53a', borderWidth: 3 });
      if (ui.focusLane !== null) {
        const lane = RECTS.lanes[ui.focusLane];
        ctx.save();
        ctx.setLineDash([6, 5]);
        ctx.strokeStyle = 'rgba(255,240,200,0.9)';
        ctx.lineWidth = 2;
        ctx.strokeRect(lane.x + 6, lane.y + 6, lane.w - 12, lane.h - 12);
        ctx.restore();
      }
    }
    // the drag: a card under the cursor with a dashed snap ghost in the lane
    if (ui.dragCard) {
      const card = state.you.hand.find((item) => item.uid === ui.dragCard);
      if (card) {
        const laneIdx = ui.focusLane;
        if (laneIdx !== null) {
          const lane = RECTS.lanes[laneIdx];
          ctx.save();
          ctx.setLineDash([8, 6]);
          ctx.strokeStyle = '#ffd98a';
          ctx.lineWidth = 3;
          rounded(ctx, lane.x + 4, lane.y + 4, lane.w - 8, lane.h - 8, 10);
          ctx.stroke();
          ctx.restore();
        }
        drawCard(ctx, card, ui.dragPos.x - CARD.hand.w * 0.41, ui.dragPos.y - CARD.hand.h * 0.41, CARD.hand.w * 0.82, CARD.hand.h * 0.82,
          { glow: '#ffe0a0', border: '#e8a53a', borderWidth: 3 });
      }
    }
  }

  function drawCounters(state, time, ui) {
    const life = RECTS.youLife;
    panel(ctx, life, { fill: 'rgba(34,58,74,0.78)', stroke: 'rgba(200,230,255,0.45)' });
    text(ctx, 'YOUR LIFE', life.x + life.w / 2, life.y + 16, 14, '#d6ecff', { align: 'center', weight: 700 });
    text(ctx, String(Math.max(0, state.you.life)), life.x + life.w / 2, life.y + 52, 58, '#ffffff', { align: 'center', weight: 700, font: FONT });
    const tide = RECTS.youTide;
    panel(ctx, tide, { fill: 'rgba(30,44,58,0.78)', stroke: 'rgba(200,230,255,0.4)' });
    text(ctx, 'TIDE', tide.x + 10, tide.y + 16, 14, '#d6ecff', { weight: 700 });
    text(ctx, `${state.you.tide}/${TIDE_MAX}`, tide.x + 10, tide.y + 40, 26, '#9ef2b4', { weight: 700, font: FONT });
    // tide pips
    for (let i = 0; i < TIDE_MAX; i += 1) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(tide.x + 12 + i * 12, tide.y + 52, 4, 0, Math.PI * 2);
      ctx.fillStyle = i < state.you.tide ? '#7fe0d0' : 'rgba(255,255,255,0.18)';
      ctx.fill();
      ctx.restore();
    }
    const flip = RECTS.flipButton;
    button(ctx, flip, { active: ui.hoverFlip, enabled: canFlip(state) });
    text(ctx, 'FLIP CARD', flip.x + flip.w / 2, flip.y + 20, 17, INK, { align: 'center', weight: 700 });
    text(ctx, canFlip(state) ? 'F · SWAPS ITS LIVE END' : 'ALREADY FLIPPED THIS TURN', flip.x + flip.w / 2, flip.y + 40, 13, INK_SOFT, { align: 'center', max: flip.w - 12 });
    const end = RECTS.endTurn;
    button(ctx, end, { active: ui_endActive(state) });
    text(ctx, state.phase === 'order' ? 'END TURN →' : 'RESOLVE TIDE →', end.x + end.w / 2, end.y + end.h / 2 - 8, 18, INK, { align: 'center', weight: 700 });
    text(ctx, state.phase === 'order' ? 'SPACE · TAKE NO ORDER' : 'SPACE · RESOLVE', end.x + end.w / 2, end.y + end.h / 2 + 14, 13, INK_SOFT, { align: 'center' });
  }

  function ui_endActive(state) {
    return state.phase === 'play';
  }

  function drawBeacon(state, time) {
    const r = RECTS.beacon;
    drawLighthouse(ctx, r.x, r.y, r.w, r.h, beaconSuit(state), time, state.winner === null);
    panel(ctx, { x: r.x + 8, y: r.y + r.h - 34, w: r.w - 16, h: 30 }, { fill: 'rgba(26,34,44,0.8)', stroke: 'rgba(255,220,160,0.5)', radius: 8 });
    text(ctx, `BEAM: ${beaconSuit(state).toUpperCase()} +2`, r.x + r.w / 2, r.y + r.h - 19, 14, '#ffe9b8', { align: 'center', weight: 700 });
  }

  function drawIncomingLine(state) {
    const it = intentOf(state);
    if (!it || it.damage <= 0) return;
    const from = RECTS.incoming;
    const lane = RECTS.lanes[it.laneIdx];
    ctx.save();
    ctx.setLineDash([7, 6]);
    ctx.strokeStyle = 'rgba(255,150,130,0.9)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(from.x + from.w / 2, from.y + from.h);
    ctx.quadraticCurveTo(from.x + from.w / 2 - 60, lane.y - 30, lane.x + lane.w - 40, lane.y + 10);
    ctx.stroke();
    ctx.restore();
  }

  function drawPlay(state, ui, time) {
    drawTopBar(state, ui);
    drawRivalZone(state, time, ui);
    drawLanes(state, ui);
    drawBeacon(state, time);
    drawChainStrip(state, ui);
    drawOrders(state, ui);
    drawIncomingLine(state);
    drawHand(state, ui);
    drawCounters(state, time, ui);
    if (ui.toast) {
      const a = Math.min(1, ui.toast.life * 2);
      ctx.save();
      ctx.globalAlpha = a;
      ctx.fillStyle = 'rgba(24,32,42,0.85)';
      const w = Math.min(760, 40 + ui.toast.text.length * 10);
      rounded(ctx, W / 2 - w / 2, 400, w, 44, 22);
      ctx.fill();
      text(ctx, ui.toast.text, W / 2, 422, 20, '#ffe9b8', { align: 'center', weight: 700, max: w - 24 });
      ctx.restore();
    }
  }

  function drawTitle(time, ui) {
    ctx.save();
    ctx.fillStyle = 'rgba(28,20,16,0.28)';
    ctx.fillRect(0, 0, W, H);
    const veil = ctx.createRadialGradient(W / 2, 250, 120, W / 2, 250, 620);
    veil.addColorStop(0, 'rgba(28,18,12,0.42)');
    veil.addColorStop(1, 'rgba(28,18,12,0)');
    ctx.fillStyle = veil;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    drawPortrait(ctx, 36, 458, 152, 152, TITLE_RIVAL, time);
    drawPortrait(ctx, W - 188, 458, 152, 152, TITLE_HERO, time + 1.7);
    const grad = ctx.createLinearGradient(0, 40, 0, 230);
    grad.addColorStop(0, '#fff8e8');
    grad.addColorStop(1, '#f0c98a');
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `700 84px ${FONT}`;
    ctx.fillStyle = grad;
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 20;
    ctx.fillText('THE TURNING', W / 2, 96);
    ctx.font = `700 104px ${FONT}`;
    ctx.fillText('TIDE', W / 2, 190);
    ctx.restore();
    text(ctx, GAME_SUBTITLE, W / 2, 232, 20, 'rgba(255,240,214,0.92)', { align: 'center' });
    text(ctx, 'EVERY CARD HAS TWO ENDS. FLIP IT AND THE FLOW BECOMES THE EBB.', W / 2, 272, 24, '#ffe9b8',
      { align: 'center', weight: 700, max: 780 });
    const play = { x: W / 2 - 140, y: 306, w: 280, h: 76 };
    button(ctx, play, { active: true });
    text(ctx, 'PLAY', W / 2, play.y + 30, 34, '#4a2c06', { align: 'center', weight: 700, font: FONT });
    text(ctx, 'SPACE OR CLICK', W / 2, play.y + 58, 14, '#6b4710', { align: 'center' });
    text(ctx, '144 CARDS · 12 CAPTAINS · 36 ORDERS · 24 RELICS · 3 TIDE LANES', W / 2, 412, 18, '#fff0d0',
      { align: 'center', weight: 700 });
    text(ctx, 'READ HER NEXT CARD. PLAY A COUNTER SUIT. BREAK A LANE PAST ITS BREAKER.', W / 2, 444, 17,
      'rgba(255,240,214,0.9)', { align: 'center', max: 820 });
    ui.playRect = play;
  }

  function drawEnd(state, screen, time, ui, draft) {
    const win = screen === SCREEN.VICTORY;
    ctx.save();
    ctx.fillStyle = win ? 'rgba(24,40,32,0.5)' : 'rgba(40,18,18,0.55)';
    ctx.fillRect(0, 0, W, H);
    ctx.restore();
    drawPortrait(ctx, win ? 40 : W - 200, 120, 150, 150, win ? state.rival : state.rival, time);
    drawPortrait(ctx, win ? W - 190 : 40, 120, 150, 150, TITLE_HERO, time);
    ctx.save();
    ctx.textAlign = 'center';
    ctx.font = `700 ${win ? 96 : 104}px ${FONT}`;
    ctx.fillStyle = win ? '#ffe9a8' : '#ffb3a0';
    ctx.shadowColor = 'rgba(0,0,0,0.6)';
    ctx.shadowBlur = 20;
    ctx.fillText(win ? 'VICTORY' : 'DEFEAT', W / 2, win ? 180 : 190);
    ctx.restore();
    text(ctx, win ? `${state.rival.name}’S HARBOUR FALLS TO YOUR TIDE` : `${state.rival.name} HOLDS THE HARBOUR`,
      W / 2, win ? 236 : 246, 24, '#fff0d0', { align: 'center', weight: 700, max: 760 });
    const s = state.stats;
    const stats = [
      `TURNS ${s.turns}`, `BREAKS ${s.breaks}`, `CHAIN LINKS ${s.chains}`, `FLIPS ${s.flips}`, `ORDERS ${s.orders}`,
      `DAMAGE DEALT ${s.dealt}`, `DAMAGE TAKEN ${s.taken}`,
    ];
    stats.forEach((stat, i) => {
      const col = i % 4;
      const row = Math.floor(i / 4);
      text(ctx, stat, W / 2 - 330 + col * 220, 282 + row * 26, 17, 'rgba(255,240,214,0.92)', { align: 'center' });
    });
    if (!win) {
      const cause = state.cause || 'THE HARBOUR TOOK YOU';
      text(ctx, cause, W / 2, 352, 22, '#ffd2c4', { align: 'center', weight: 700 });
      text(ctx, `HER LIFE ${Math.max(0, state.her.life)} — YOURS ${Math.max(0, state.you.life)}`, W / 2, 392, 64,
        '#fff3e4', { align: 'center', weight: 700, font: FONT });
      const again = { x: W / 2 - 130, y: 470, w: 260, h: 64 };
      button(ctx, again, { active: true });
      text(ctx, 'TRY AGAIN', W / 2, again.y + 32, 26, '#4a2c06', { align: 'center', weight: 700, font: FONT });
      ui.playRect = again;
      return;
    }
    text(ctx, 'DRAFT ONE RELIC FOR THE NEXT CAPTAIN', W / 2, 352, 22, '#ffe9b8', { align: 'center', weight: 700 });
    (draft || []).forEach((relic, i) => {
      const w = CARD.draft.w;
      const h = CARD.draft.h;
      const x = W / 2 - (w * 3 + 40) / 2 + i * (w + 20);
      const y = 372;
      const hovered = ui.hoverDraft === i;
      panel(ctx, { x, y, w, h }, { fill: hovered ? 'rgba(255,238,200,0.98)' : 'rgba(255,250,240,0.92)', stroke: hovered ? '#e8a53a' : 'rgba(255,255,255,0.7)', radius: 12 });
      text(ctx, `${i + 1}`, x + 12, y + 18, 18, '#a5661a', { weight: 700 });
      text(ctx, relic.name.toUpperCase(), x + 12, y + 48, 17, INK, { weight: 700, max: w - 24 });
      text(ctx, relic.text, x + 12, y + 82, 15, INK_SOFT, { max: w - 24 });
      text(ctx, `DRAFT ${i + 1}`, x + 12, y + h - 22, 14, '#2f6f4a', { weight: 700 });
      if (i === 0) chip(ctx, 'BEST', x + w - 52, y + 18, 12, '#fff6e2', '#2f6f4a');
    });
  }

  // The title and end screens need two portraits that are not the live rival.
  const TITLE_RIVAL = { palette: { coat: '#8c2f39', trim: '#e8c46a', skin: '#e8b48c', hair: '#2a1c18', hat: 'tricorn' } };
  const TITLE_HERO = { palette: { coat: '#2f5d7c', trim: '#cfe4f2', skin: '#f0c9a8', hair: '#5a3a1e', hat: 'cap' } };

  function draw(view_) {
    const { state, ui, screen, time, draft } = view_;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.setTransform(view.scale, 0, 0, view.scale, view.ox, view.oy);
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, W, H);
    ctx.clip();
    drawBackdrop(time);
    ctx.drawImage(backdrop, 0, 0);
    if (screen === SCREEN.TITLE) {
      drawTitle(time, ui);
    } else if (screen === SCREEN.PLAY) {
      drawPlay(state, ui, time);
    } else {
      drawEnd(state, screen, time, ui, draft);
    }
    ctx.restore();
  }

  return { draw, resize, toTable, handPositions, view };
}
