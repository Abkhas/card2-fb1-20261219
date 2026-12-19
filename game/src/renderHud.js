// Screen-space HUD: 34px header, 132px rail, 116px NEXT MOVE strip and 40px footer.
// Also registers clickable hit rectangles for the rail tools and NEXT MOVE cards.

import { LAYOUT, PALETTE, FONT, TOOLS, BANK, PLAYER } from './config.js';
import { nextMoveCardRect, railToolRect } from './layout.js';
import { formatTime } from './objectives.js';
import { COVER_KIND_LIST } from './cover.js';
import { MEDALS } from './medals.js';
import {
  text, fitText, fillRoundRect, strokeRoundRect, drawPanel, drawPill, drawToolIcon, drawCoverIcon,
  drawMedalIcon, hexToRgba,
} from './art.js';

function headerColors(level) {
  if (level >= 3) return { fill: 'rgba(122, 16, 26, 0.96)', stroke: '#ff8a7a', color: '#ffffff' };
  if (level === 2) return { fill: 'rgba(122, 48, 12, 0.96)', stroke: '#ffb020', color: '#fff3d6' };
  if (level === 1) return { fill: 'rgba(92, 62, 10, 0.96)', stroke: '#ffd24a', color: '#fff3d6' };
  return { fill: 'rgba(14, 74, 54, 0.96)', stroke: '#38e08b', color: '#eafff5' };
}

export function drawHeader(ctx, state) {
  const h = LAYOUT.header;
  ctx.fillStyle = '#1b1330';
  ctx.fillRect(h.x, h.y, h.w, h.h);
  ctx.fillStyle = 'rgba(242, 191, 94, 0.85)';
  ctx.fillRect(h.x, h.h - 2, h.w, 2);
  const level = state.level;
  const left = `R${level.round} ${level.shortName} · ${state.objective}`;
  fitText(ctx, left, 12, 23, 15, '#fff3d6', 470, { weight: 'bold' });
  const ac = headerColors(state.alarm.level);
  drawPill(ctx, state.headerAlarm, 512, 17, {
    size: 14.5, align: 'center', alignY: 'middle', fill: ac.fill, stroke: ac.stroke, color: ac.color, h: 26, padX: 12,
  });
  const right = `${formatTime(state.time)} / PAR ${formatTime(level.par)} · BANK $${state.player.banked} · CARRY $${state.player.carryValue}`;
  fitText(ctx, right, 1012, 23, 14.5, '#fff3d6', 420, { align: 'right', weight: 'bold' });
}

function drawDivider(ctx, x, y, w) {
  ctx.fillStyle = 'rgba(242, 191, 94, 0.25)';
  ctx.fillRect(x, y, w, 1);
}

export function drawRail(ctx, state) {
  const r = LAYOUT.rail;
  drawPanel(ctx, r.x, r.y, r.w, r.h, { fill: 'rgba(27, 19, 48, 0.97)', border: PALETTE.gold, radius: 8, inner: false });
  const x = r.x + 8;
  const w = r.w - 16;
  const level = state.level;
  text(ctx, `ROUND ${level.round}`, x, r.y + 18, 11.5, PALETTE.gold);
  fitText(ctx, level.name, x, r.y + 36, 16, '#fff3d6', w, { weight: 'bold' });
  text(ctx, `PAR ${formatTime(level.par)}`, x, r.y + 54, 13.5, '#ffd77a');
  text(ctx, 'OBJECTIVE', x, r.y + 70, 10.5, PALETTE.muted);
  const objParts = state.objective.split(' · ');
  fitText(ctx, objParts[0] || state.objective, x, r.y + 84, 11.5, '#fff3d6', w, { weight: 'bold' });
  if (objParts[1]) fitText(ctx, objParts[1], x, r.y + 97, 11.5, '#fff3d6', w, { weight: 'bold' });
  drawDivider(ctx, x, r.y + 104, w);

  text(ctx, 'MEDALS', x, r.y + 120, 11.5, PALETTE.gold);
  MEDALS.forEach((m, i) => {
    const y = r.y + 136 + i * 18;
    drawMedalIcon(ctx, m.id, x + 7, y - 4, 7);
    fitText(ctx, `${m.label} ${m.short}`, x + 18, y, 10.5, m.color, w - 18, { weight: 'bold' });
  });
  drawDivider(ctx, x, r.y + 186, w);

  text(ctx, 'TOOLS', x, r.y + 202, 11.5, PALETTE.gold);
  const lureR = railToolRect('lure');
  const smokeR = railToolRect('smoke');
  const hover = state.ui.hover;
  const drawToolButton = (rect, tool, label, hoverId) => {
    const disabled = (tool === 'lure' ? state.luresLeft : state.smokesLeft) <= 0;
    const hov = hover === hoverId;
    fillRoundRect(ctx, rect.x, rect.y, rect.w, rect.h, 6, disabled ? 'rgba(40,32,58,0.7)' : hov ? 'rgba(92, 68, 30, 0.95)' : 'rgba(54, 38, 24, 0.92)', disabled ? 'rgba(255,255,255,0.18)' : hov ? '#fff3d6' : '#ffd77a', 1.6);
    drawToolIcon(ctx, tool, rect.x + 16, rect.y + rect.h / 2, 15);
    fitText(ctx, label, rect.x + 29, rect.y + 20, 11.5, disabled ? 'rgba(255,255,255,0.4)' : '#fff3d6', rect.w - 32, { weight: 'bold' });
  };
  drawToolButton(lureR, 'lure', `[Q] LURE $${TOOLS.lure.price} ×${state.luresLeft}`, 'tool-lure');
  drawToolButton(smokeR, 'smoke', `[E] SMOKE $${TOOLS.smoke.price} ×${state.smokesLeft}`, 'tool-smoke');
  text(ctx, `[F] BANK hold ${BANK.holdTime.toFixed(1)}s`, x, r.y + 286, 11, '#fff3d6');
  text(ctx, `${Math.round(BANK.safeShare * 100)}% safe · ring ${BANK.ringRadius}px`, x, r.y + 301, 10.5, PALETTE.muted);
  drawDivider(ctx, x, r.y + 312, w);

  text(ctx, 'COVER', x, r.y + 328, 11.5, PALETTE.gold);
  COVER_KIND_LIST.forEach((c, i) => {
    const y = r.y + 344 + i * 20;
    drawCoverIcon(ctx, c.id, x + 8, y - 4, 14);
    const short = c.id === 'curtain' ? 'CURTAIN hide' : c.noiseDamp > 0 ? `${c.short} −${Math.round(c.noiseDamp * 100)}%` : `${c.short} solid`;
    fitText(ctx, short, x + 20, y + 1, 11, '#fff3d6', w - 20, { weight: 'bold' });
  });
  drawDivider(ctx, x, r.y + 440, w);

  text(ctx, 'ALARM', x, r.y + 456, 11.5, PALETTE.gold);
  const ladder = [
    '1 +15% speed',
    '2 +30% · seal 4s',
    '3 lockdown 6s',
    'decay 9s after hunt',
  ];
  ladder.forEach((line, i) => {
    const active = i === 0 && state.alarm.level >= 1 || i === 1 && state.alarm.level >= 2 || i === 2 && state.alarm.level >= 3;
    text(ctx, line, x, r.y + 472 + i * 15, 10.5, active ? '#ffd77a' : '#fff3d6');
  });
  // Store hit rectangles for input.
  state.ui.hitRects.push({ ...lureR, action: 'tool', arg: 'lure', inRail: true, hud: true });
  state.ui.hitRects.push({ ...smokeR, action: 'tool', arg: 'smoke', inRail: true, hud: true });
}

function toneColors(tone) {
  if (tone === 'bank') return { fill: 'rgba(14, 70, 52, 0.92)', border: '#38e08b', badge: '#38e08b' };
  if (tone === 'lure') return { fill: 'rgba(72, 50, 14, 0.92)', border: '#ffd24a', badge: '#ffd24a' };
  if (tone === 'smoke') return { fill: 'rgba(28, 48, 66, 0.92)', border: '#9fd8ff', badge: '#9fd8ff' };
  if (tone === 'rush') return { fill: 'rgba(82, 24, 32, 0.92)', border: '#ff8a7a', badge: '#ff8a7a' };
  return { fill: 'rgba(24, 54, 62, 0.92)', border: '#7fe7ff', badge: '#7fe7ff' };
}

export function drawNextMoves(ctx, state) {
  const r = LAYOUT.nextMove;
  drawPanel(ctx, r.x, r.y, r.w, r.h, { fill: 'rgba(24, 17, 42, 0.97)', border: PALETTE.gold, radius: 8, inner: false });
  text(ctx, 'NEXT MOVE', r.x + 12, r.y + 18, 14.5, PALETTE.gold);
  text(ctx, 'press 1–4 or click a priced option', r.x + r.w - 12, r.y + 18, 11.5, PALETTE.muted, { align: 'right' });
  const moves = state.nextMoves || [];
  for (const opt of moves) {
    const cr = nextMoveCardRect(opt.key);
    const tc = toneColors(opt.tone);
    const hov = state.ui.hover === `next-${opt.key}`;
    const disabled = opt.disabled;
    fillRoundRect(ctx, cr.x, cr.y, cr.w, cr.h, 6, disabled ? 'rgba(40,32,58,0.65)' : tc.fill, disabled ? 'rgba(255,255,255,0.2)' : hov ? '#ffffff' : tc.border, hov ? 2.4 : 1.6);
    ctx.beginPath();
    ctx.arc(cr.x + 20, cr.y + cr.h / 2, 12, 0, Math.PI * 2);
    ctx.fillStyle = disabled ? 'rgba(255,255,255,0.2)' : tc.badge;
    ctx.fill();
    text(ctx, String(opt.key), cr.x + 20, cr.y + cr.h / 2 + 1, 14.5, '#1a1022', { align: 'center', baseline: 'middle' });
    fitText(ctx, opt.label, cr.x + 38, cr.y + 17, 14.5, disabled ? 'rgba(255,255,255,0.45)' : '#fff3d6', cr.w - 46, { weight: 'bold' });
    fitText(ctx, opt.detail, cr.x + 38, cr.y + 34, 11.8, disabled ? 'rgba(255,255,255,0.4)' : '#f4ead2', cr.w - 46, { weight: 'bold' });
    if (!disabled) state.ui.hitRects.push({ ...cr, action: 'nextMove', arg: opt.key, hud: true });
  }
}

export function drawFooter(ctx, state) {
  const f = LAYOUT.footer;
  ctx.fillStyle = '#140f24';
  ctx.fillRect(f.x, f.y, f.w, f.h);
  ctx.fillStyle = 'rgba(242, 191, 94, 0.8)';
  ctx.fillRect(f.x, f.y, f.w, 2);
  const controls = `WASD MOVE · SHIFT CROWD · SPACE SNEAK · F BANK · Q LURE $${TOOLS.lure.price} · E SMOKE $${TOOLS.smoke.price} · 1–4 NEXT MOVE · R RESTART`;
  fitText(ctx, controls, 12, f.y + 17, 12.5, '#fff3d6', 1000, { weight: 'bold' });
  const scale = state.scale ? state.scale.footer : '';
  fitText(ctx, scale, 512, f.y + 35, 12.5, '#ffd77a', 1000, { align: 'center', weight: 'bold' });
}
