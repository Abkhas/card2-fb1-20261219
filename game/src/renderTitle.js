// Title and campaign screen: giant title, decision/loss tagline, four-round panel with par and
// medal labels, controls panel, scale arithmetic strip and the start button.

import { GAME_TITLE, GAME_SUBTITLE, GAME_TAGLINE, FONT, PALETTE, TOOLS, BANK } from './config.js';
import { LEVELS } from './levels.js';
import { MEDALS, medalById } from './medals.js';
import { computeScale } from './scale.js';
import { titleStartRect } from './layout.js';
import {
  text, fitText, fillRoundRect, strokeRoundRect, drawPanel, drawPill, drawMedalIcon, drawStar,
  drawToolIcon, drawLootIcon, hexToRgba, shade,
} from './art.js';

function drawNightBackdrop(ctx, time) {
  const g = ctx.createLinearGradient(0, 0, 1024, 640);
  g.addColorStop(0, '#1b1236');
  g.addColorStop(0.55, '#171a38');
  g.addColorStop(1, '#0e1c2a');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 1024, 640);
  // Rain streaks.
  ctx.save();
  ctx.strokeStyle = 'rgba(190, 225, 255, 0.10)';
  ctx.lineWidth = 1.2;
  for (let i = 0; i < 70; i++) {
    const x = (i * 97 + 31) % 1100 - 40;
    const y = (i * 53 + 17) % 660 - 20;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x - 10, y + 26);
    ctx.stroke();
  }
  ctx.restore();
  // Moon.
  ctx.save();
  ctx.shadowColor = 'rgba(255, 236, 180, 0.7)';
  ctx.shadowBlur = 36;
  ctx.beginPath();
  ctx.arc(944, 72, 34, 0, Math.PI * 2);
  ctx.fillStyle = '#ffe9b0';
  ctx.fill();
  ctx.restore();
  ctx.beginPath();
  ctx.arc(957, 63, 28, 0, Math.PI * 2);
  ctx.fillStyle = '#171a38';
  ctx.fill();
  // Distant train silhouette with lit windows on the right.
  ctx.save();
  fillRoundRect(ctx, 840, 132, 184, 74, 12, 'rgba(16, 12, 32, 0.9)', 'rgba(242,191,94,0.5)', 2);
  fillRoundRect(ctx, 782, 152, 68, 54, 8, 'rgba(16, 12, 32, 0.9)', 'rgba(242,191,94,0.4)', 2);
  ctx.fillStyle = '#ffd77a';
  for (let i = 0; i < 4; i++) {
    fillRoundRect(ctx, 856 + i * 40, 148, 26, 20, 3, 'rgba(255, 215, 122, 0.88)', 'rgba(255, 243, 214, 0.8)', 1.2);
  }
  ctx.beginPath();
  ctx.arc(790, 184, 9, 0, Math.PI * 2);
  ctx.fillStyle = '#fff3d6';
  ctx.fill();
  ctx.restore();
  // Steam curls.
  ctx.save();
  ctx.globalAlpha = 0.16;
  for (let i = 0; i < 5; i++) {
    ctx.beginPath();
    ctx.arc(764 - i * 22, 140 - i * 12 + Math.sin(time * 1.2 + i) * 4, 19 + i * 4, 0, Math.PI * 2);
    ctx.fillStyle = '#e8f2fa';
    ctx.fill();
  }
  ctx.restore();
  // Rail track along the bottom.
  ctx.save();
  ctx.strokeStyle = 'rgba(242,191,94,0.35)';
  ctx.lineWidth = 4;
  ctx.beginPath(); ctx.moveTo(0, 626); ctx.lineTo(1024, 626); ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.16)';
  ctx.lineWidth = 3;
  for (let x = 12; x < 1024; x += 26) {
    ctx.beginPath(); ctx.moveTo(x, 616); ctx.lineTo(x, 638); ctx.stroke();
  }
  ctx.restore();
}

function drawRoundRow(ctx, level, index, earned, x, y, w) {
  const h = 54;
  fillRoundRect(ctx, x, y, w, h, 7, 'rgba(20, 14, 38, 0.86)', 'rgba(242, 191, 94, 0.35)', 1.2);
  ctx.beginPath();
  ctx.arc(x + 24, y + 27, 16, 0, Math.PI * 2);
  ctx.fillStyle = '#f2bf5e';
  ctx.fill();
  text(ctx, String(level.round), x + 24, y + 33, 19, '#1a1022', { align: 'center' });
  text(ctx, level.name, x + 50, y + 23, 17, '#fff3d6');
  text(ctx, `PAR ${Math.floor(level.par / 60)}:${String(level.par % 60).padStart(2, '0')} · ${level.wardens.length} WARDENS · ${level.loot.length} LOOT`, x + 50, y + 42, 12.5, '#ffd77a');
  // Medal labels on the right: three names on top, criteria below, earned badge at far right.
  const medalX = x + 300;
  const offsets = [0, 60, 120];
  MEDALS.forEach((m, i) => {
    const mx = medalX + offsets[i];
    drawMedalIcon(ctx, m.id, mx + 6, y + 17, 6.5);
    text(ctx, m.label, mx + 16, y + 21, 11.5, m.color);
  });
  text(ctx, 'unseen+all+par · no loss · escape', medalX, y + 39, 10.5, '#d8cbe8');
  if (earned) {
    const em = medalById(earned);
    drawMedalIcon(ctx, earned, x + w - 62, y + 17, 8);
    text(ctx, earned.toUpperCase(), x + w - 48, y + 21, 11.5, em ? em.color : '#fff3d6');
    text(ctx, 'EARNED', x + w - 14, y + 39, 10.5, '#eafff5', { align: 'right' });
  }
}

export function drawTitle(ctx, state, time) {
  drawNightBackdrop(ctx, time);
  // Giant title.
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.65)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 5;
  text(ctx, GAME_TITLE, 52, 112, 66, '#ffd77a', { family: FONT.display, weight: 'bold', stroke: '#2a1430', strokeWidth: 8 });
  ctx.restore();
  text(ctx, GAME_SUBTITLE, 58, 150, 24, '#fff3d6', { weight: 'bold' });
  // Tagline with decision and loss.
  fillRoundRect(ctx, 52, 170, 720, 36, 8, 'rgba(54, 22, 24, 0.92)', '#ffb020', 2);
  fitText(ctx, GAME_TAGLINE, 68, 195, 20, '#fff3d6', 690, { weight: 'bold' });

  // Rounds panel.
  const rx = 52;
  const ry = 220;
  const rw = 594;
  const rh = 264;
  drawPanel(ctx, rx, ry, rw, rh, { fill: 'rgba(22, 16, 40, 0.93)', border: PALETTE.gold, radius: 10 });
  text(ctx, 'THE FOUR ROUNDS', rx + 16, ry + 26, 16, '#ffd77a');
  text(ctx, '4 × 3 = 12 MEDALS', rx + rw - 16, ry + 26, 14, '#fff3d6', { align: 'right' });
  LEVELS.forEach((level, i) => {
    drawRoundRow(ctx, level, i, state.medals ? state.medals[i] : null, rx + 14, ry + 38 + i * 56, rw - 28);
  });

  // Controls panel.
  const cx = 660;
  const cy = 220;
  const cw = 312;
  const ch = 264;
  drawPanel(ctx, cx, cy, cw, ch, { fill: 'rgba(22, 16, 40, 0.93)', border: PALETTE.gold, radius: 10 });
  text(ctx, 'CONTROLS & PRICES', cx + 16, cy + 26, 16, '#ffd77a');
  const lines = [
    ['WASD / ARROWS', 'move'],
    ['SHIFT', 'crowd — fast, loud'],
    ['SPACE', 'sneak — quiet, small'],
    ['F (hold)', `BANK ${Math.round(BANK.safeShare * 100)}% safe · ${BANK.holdTime.toFixed(1)}s`],
    ['Q', `LURE $${TOOLS.lure.price} ×3 · belief 70%`],
    ['E', `SMOKE $${TOOLS.smoke.price} ×2 · blocks sight`],
    ['1–4 / CLICK', 'priced NEXT MOVE'],
    ['R', 'restart round'],
    ['EXIT', 'carry pays 100%; caught loses it'],
  ];
  lines.forEach(([key, desc], i) => {
    const y = cy + 50 + i * 23;
    fillRoundRect(ctx, cx + 14, y - 14, 92, 19, 4, 'rgba(242, 191, 94, 0.18)', 'rgba(242, 191, 94, 0.5)', 1);
    text(ctx, key, cx + 60, y, 11.5, '#ffd77a', { align: 'center' });
    fitText(ctx, desc, cx + 112, y, 12.5, '#fff3d6', cw - 122, { weight: 'bold' });
  });

  // Scale strip with arithmetic recomputed from data.
  const scale = computeScale();
  const sx = 52;
  const sy = 488;
  const sw = 920;
  drawPanel(ctx, sx, sy, sw, 38, { fill: 'rgba(20, 14, 36, 0.95)', border: '#ffd77a', radius: 8, inner: false });
  fitText(ctx, scale.footer, 512, sy + 25, 15.5, '#ffd77a', sw - 28, { align: 'center', weight: 'bold' });

  // Start button.
  const sr = titleStartRect();
  const pulse = 0.5 + 0.5 * Math.sin(time * 4);
  ctx.save();
  ctx.shadowColor = 'rgba(56, 224, 139, 0.55)';
  ctx.shadowBlur = 14 + pulse * 8;
  fillRoundRect(ctx, sr.x, sr.y, sr.w, sr.h, 10, '#0f6b4a', '#b8ffd9', 3);
  ctx.restore();
  const label = state.campaignDone ? '[ENTER] PLAY AGAIN · CAMPAIGN COMPLETE' : state.medals && state.medals.some((m) => m) ? '[ENTER] CONTINUE CAMPAIGN' : '[ENTER] BOARD THE TRAIN';
  fitText(ctx, label, sr.x + sr.w / 2, sr.y + 31, 19, '#ffffff', sr.w - 24, { align: 'center', weight: 'bold' });
  if (state.campaignDone) {
    drawPill(ctx, 'CAMPAIGN COMPLETE · 12/12 MEDALS', 620, 540, {
      size: 15.5, align: 'center', fill: 'rgba(14, 74, 54, 0.96)', stroke: '#ffd24a', color: '#fff3d6', h: 28, padX: 14,
    });
  }
  // Small original-art mark and live decision reminder on the right of the start button.
  text(ctx, 'BANK keeps 80% if caught · CARRY pays 100% at EXIT · blind rush loses carried loot', 380, 598, 14, '#eafff5');
  state.ui.hitRects.push({ ...sr, action: 'start', arg: null });
}
