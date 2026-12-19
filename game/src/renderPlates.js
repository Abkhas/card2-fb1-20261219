// Screen-space plates and overlays: near-miss plate, forecast plate, headline BANK vs CARRY
// line, caught/recovery panel and the round-cleared win panel.

import { LAYOUT, PALETTE, BANK, FONT } from './config.js';
import { formatTime } from './objectives.js';
import { medalById, medalText } from './medals.js';
import {
  text, fitText, fillRoundRect, strokeRoundRect, drawPanel, drawPill, drawStar, drawMedalIcon,
  hexToRgba,
} from './art.js';

export function drawNearMissPlate(ctx, state) {
  const nm = state.nearMiss;
  if (!nm) return;
  const x = 18;
  const y = 46;
  const w = 330;
  const h = 54;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  fillRoundRect(ctx, x, y, w, h, 8, 'rgba(72, 18, 24, 0.96)', '#ffb020', 2.4);
  ctx.restore();
  ctx.fillStyle = 'rgba(255, 176, 32, 0.22)';
  ctx.fillRect(x + 2, y + 2, 6, h - 4);
  text(ctx, `NEAR MISS · ${nm.name} ${nm.pct}%`, x + 16, y + 23, 16.5, '#ffffff');
  text(ctx, `cools to ${nm.coolsTo}% in ${nm.seconds.toFixed(1)}s — stay hidden`, x + 16, y + 44, 14, '#ffe2a6');
}

export function drawForecastPlate(ctx, state) {
  const f = state.forecastPlate;
  if (!f) return;
  if (state.showForecastPlate === false) return;
  if (!(state.showForecastPlate || !state.nearMiss)) return;
  const x = 18;
  const y = 46;
  const w = 330;
  const h = 54;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.5)';
  ctx.shadowBlur = 10;
  ctx.shadowOffsetY = 3;
  fillRoundRect(ctx, x, y, w, h, 8, 'rgba(14, 36, 52, 0.96)', '#7fe7ff', 2.4);
  ctx.restore();
  ctx.fillStyle = 'rgba(127, 231, 255, 0.22)';
  ctx.fillRect(x + 2, y + 2, 6, h - 4);
  text(ctx, f.line1, x + 16, y + 23, 15.5, '#ffffff');
  text(ctx, f.line2, x + 16, y + 44, 14, '#c9f4ff');
}

export function drawHeadlineDecision(ctx, state) {
  if (!state.price) return;
  const x = 356;
  const y = 46;
  const w = 516;
  const h = 32;
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.45)';
  ctx.shadowBlur = 8;
  ctx.shadowOffsetY = 2;
  fillRoundRect(ctx, x, y, w, h, 7, 'rgba(28, 20, 16, 0.96)', '#ffd77a', 2);
  ctx.restore();
  fitText(ctx, state.price.headline, x + 12, y + 21, 14.5, '#fff3d6', w - 24, { weight: 'bold' });
}

export function drawMessageToast(ctx, state) {
  if (!state.ui.message || state.ui.messageTimer <= 0) return;
  drawPill(ctx, state.ui.message, 512, 92, {
    size: 16, align: 'center', fill: 'rgba(122, 16, 26, 0.96)', stroke: '#ffb020', color: '#ffffff', h: 30, padX: 14,
  });
}

export function drawCaughtOverlay(ctx, state) {
  const info = state.caughtInfo;
  if (!info) return;
  ctx.fillStyle = 'rgba(18, 8, 16, 0.78)';
  ctx.fillRect(0, 0, 1024, 640);
  const w = 680;
  const h = 330;
  const x = (1024 - w) / 2;
  const y = 150;
  drawPanel(ctx, x, y, w, h, { fill: 'rgba(54, 14, 22, 0.98)', border: '#ff5a4f', borderWidth: 3, radius: 12 });
  text(ctx, `CAUGHT BY ${info.wardenName}`, 512, y + 56, 38, '#ffffff', { align: 'center', stroke: '#5a0c14', strokeWidth: 6 });
  text(ctx, `LOST CARRIED $${info.lostCarried}`, 512, y + 104, 30, '#ffb020', { align: 'center' });
  text(ctx, `BANKED $${info.bankedKept} KEPT`, 512, y + 138, 22, '#7dffb8', { align: 'center' });
  const terms = info.terms;
  fillRoundRect(ctx, x + 36, y + 158, w - 72, 54, 8, 'rgba(20, 10, 18, 0.7)', '#ff8a7a', 1.6);
  fitText(ctx, terms.text, 512, y + 181, 17, '#fff3d6', w - 100, { align: 'center', weight: 'bold' });
  text(ctx, `Recovery keeps banked loot and returns you to the entry; carried loot is gone.`, 512, y + 200, 13, '#ffd9c9', { align: 'center' });
  const recoverRect = { x: x + 36, y: y + 232, w: w - 72, h: 36 };
  const restartRect = { x: x + 36, y: y + 276, w: w - 72, h: 34 };
  fillRoundRect(ctx, recoverRect.x, recoverRect.y, recoverRect.w, recoverRect.h, 7, terms.canRecover ? 'rgba(14, 74, 54, 0.95)' : 'rgba(50, 40, 60, 0.8)', terms.canRecover ? '#38e08b' : 'rgba(255,255,255,0.25)', 2);
  fitText(ctx, terms.canRecover ? `[SPACE] PAY $${terms.cost} CUT & RECOVER` : `NEED $${terms.cost} BANKED TO CUT FREE`, 512, recoverRect.y + 24, 17, terms.canRecover ? '#ffffff' : 'rgba(255,255,255,0.5)', recoverRect.w - 20, { align: 'center', weight: 'bold' });
  fillRoundRect(ctx, restartRect.x, restartRect.y, restartRect.w, restartRect.h, 7, 'rgba(40, 26, 52, 0.95)', '#ffd77a', 1.8);
  text(ctx, '[R] RESTART ROUND', 512, restartRect.y + 23, 16, '#fff3d6', { align: 'center' });
  state.ui.hitRects.push({ ...recoverRect, action: 'recover', arg: null });
  state.ui.hitRects.push({ ...restartRect, action: 'restart', arg: null });
}

export function drawWonOverlay(ctx, state) {
  const res = state.result;
  if (!res) return;
  ctx.fillStyle = 'rgba(8, 22, 20, 0.72)';
  ctx.fillRect(0, 0, 1024, 640);
  // Win flourish stars.
  for (let i = 0; i < 18; i++) {
    const a = (i / 18) * Math.PI * 2 + state.time * 0.6;
    const rr = 250 + (i % 3) * 26;
    drawStar(ctx, 512 + Math.cos(a) * rr * 1.25, 320 + Math.sin(a) * rr * 0.62, 9, 4, 5, i % 2 ? '#ffd24a' : '#38e08b');
  }
  const w = 700;
  const h = 360;
  const x = (1024 - w) / 2;
  const y = 132;
  drawPanel(ctx, x, y, w, h, { fill: 'rgba(12, 46, 38, 0.98)', border: '#ffd24a', borderWidth: 3, radius: 12 });
  text(ctx, 'ROUND CLEARED', 512, y + 56, 42, '#ffd24a', { align: 'center', stroke: '#073326', strokeWidth: 6 });
  const medal = medalById(res.medal);
  if (medal) {
    drawMedalIcon(ctx, res.medal, 512 - 190, y + 96, 18);
    text(ctx, res.medalLine, 512 + 10, y + 103, 20, medal.color, { align: 'center' });
  } else {
    text(ctx, res.medalLine, 512, y + 103, 20, '#fff3d6', { align: 'center' });
  }
  res.lines.forEach((line, i) => {
    text(ctx, line, 512, y + 146 + i * 30, 18, i === 0 ? '#ffffff' : '#eafff5', { align: 'center' });
  });
  const nextRect = { x: x + 50, y: y + 262, w: w - 100, h: 38 };
  const replayRect = { x: x + 50, y: y + 308, w: w - 100, h: 34 };
  fillRoundRect(ctx, nextRect.x, nextRect.y, nextRect.w, nextRect.h, 7, 'rgba(20, 92, 68, 0.98)', '#38e08b', 2);
  const nextLabel = state.roundIndex + 1 < 4 ? '[ENTER] NEXT ROUND' : '[ENTER] CAMPAIGN SUMMARY';
  text(ctx, nextLabel, 512, nextRect.y + 25, 18, '#ffffff', { align: 'center' });
  fillRoundRect(ctx, replayRect.x, replayRect.y, replayRect.w, replayRect.h, 7, 'rgba(36, 28, 54, 0.95)', '#ffd77a', 1.8);
  text(ctx, '[R] REPLAY ROUND', 512, replayRect.y + 23, 16, '#fff3d6', { align: 'center' });
  state.ui.hitRects.push({ ...nextRect, action: 'next', arg: null });
  state.ui.hitRects.push({ ...replayRect, action: 'restart', arg: null });
}

export function drawPlates(ctx, state) {
  if (state.screen === 'play' || state.screen === 'caught') {
    drawNearMissPlate(ctx, state);
    drawForecastPlate(ctx, state);
    drawHeadlineDecision(ctx, state);
    drawMessageToast(ctx, state);
  }
  if (state.screen === 'caught') drawCaughtOverlay(ctx, state);
  if (state.screen === 'won') drawWonOverlay(ctx, state);
}
