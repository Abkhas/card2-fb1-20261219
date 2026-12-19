// Warden renderer: raycast-clipped cones, forecast ghost cones, belief arrows, named bodies
// and attached name/state/percent/timer chips.

import { PALETTE, FONT, HUNT_AT } from './config.js';
import { wardenKind } from './wardens.js';
import { countdownForWarden, forecastNextFacing } from './patrol.js';
import { stateLabel } from './suspicion.js';
import { withBoardTransform } from './renderBoard.js';
import { text, fillRoundRect, drawPill, drawChevron, hexToRgba, shade } from './art.js';

function coneStyle(w) {
  if (w.state === 'HUNT' || (w.canSee && w.suspicion >= 55)) {
    return { fill: 'rgba(255, 59, 48, 0.52)', edge: '#ffffff', outline: 'rgba(74, 8, 18, 0.92)', label: 'SEEN' };
  }
  if (w.state === 'ALERT' || w.state === 'SEARCHING' || w.state === 'INVESTIGATE' || w.suspicion >= 35) {
    return { fill: 'rgba(255, 159, 28, 0.46)', edge: '#fff6dc', outline: 'rgba(72, 34, 8, 0.9)', label: 'SEARCH' };
  }
  return { fill: 'rgba(255, 183, 40, 0.34)', edge: '#fff6dc', outline: 'rgba(66, 38, 8, 0.82)', label: 'PATROL' };
}

function drawPolygon(ctx, poly, fill, edge, outline) {
  if (!poly || poly.length < 3) return;
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.beginPath();
  poly.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
  ctx.lineWidth = 5.5;
  ctx.strokeStyle = outline;
  ctx.stroke();
  ctx.fillStyle = fill;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = edge;
  ctx.stroke();
  ctx.restore();
}

function focusWardenId(state) {
  return state.focusWardenId || state.nearMiss?.wardenId || state.forecasts?.slice().sort((a, b) => b.seenAfterPct - a.seenAfterPct)[0]?.wardenId || state.wardens.slice().sort((a, b) => b.suspicion - a.suspicion)[0]?.id;
}

function drawGhostCone(ctx, w, state, time, focusId) {
  if (w.id !== focusId) return;
  if (!w.ghostPoly || w.ghostPoly.length < 3) return;
  ctx.save();
  ctx.beginPath();
  w.ghostPoly.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
  ctx.closePath();
  ctx.fillStyle = 'rgba(255, 255, 255, 0.09)';
  ctx.fill();
  ctx.setLineDash([6, 5]);
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(255, 245, 214, 0.9)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  const f = state.forecasts?.find((x) => x.wardenId === w.id);
  const kind = wardenKind(w);
  const dir = f ? f.nextDir : '?';
  const eta = f ? f.eta : 0;
  const ang = w.ghostFacing ?? w.facing;
  const lx = w.x + Math.cos(ang) * kind.visionRange * 0.72;
  const ly = w.y + Math.sin(ang) * kind.visionRange * 0.72;
  drawPill(ctx, `NEXT ${dir} · ${eta.toFixed(1)}s`, lx, ly, {
    size: 10.5, align: 'center', fill: 'rgba(28, 22, 46, 0.92)', stroke: '#fff3d6', color: '#fff3d6', h: 19, padX: 6,
  });
}

function drawBeliefArrow(ctx, w, state) {
  if (w.state !== 'INVESTIGATE' || !w.investigateTarget) return;
  const t = w.investigateTarget;
  const dx = t.x - w.x;
  const dy = t.y - w.y;
  const len = Math.hypot(dx, dy);
  if (len < 8) return;
  const ang = Math.atan2(dy, dx);
  ctx.save();
  ctx.strokeStyle = '#ffd24a';
  ctx.lineWidth = 3.2;
  ctx.setLineDash([7, 5]);
  ctx.beginPath();
  ctx.moveTo(w.x + Math.cos(ang) * 14, w.y + Math.sin(ang) * 14);
  ctx.lineTo(t.x - Math.cos(ang) * 14, t.y - Math.sin(ang) * 14);
  ctx.stroke();
  ctx.setLineDash([]);
  drawChevron(ctx, t.x - Math.cos(ang) * 16, t.y - Math.sin(ang) * 16, 11, ang, '#ffd24a', 'rgba(50,34,12,0.9)', 2);
  ctx.restore();
  const mx = w.x + dx * 0.5;
  const my = w.y + dy * 0.5;
  drawPill(ctx, `BELIEF ${Math.round(w.belief)}% · LURE $60`, mx, my + 16, {
    size: 10.5, align: 'center', fill: 'rgba(50, 34, 12, 0.94)', stroke: '#ffd24a', color: '#fff3d6', h: 19, padX: 6,
  });
}

function drawWardenBody(ctx, w, time) {
  const kind = wardenKind(w);
  const x = w.x;
  const y = w.y;
  const fx = Math.cos(w.facing);
  const fy = Math.sin(w.facing);
  const px = -fy;
  const py = fx;
  const hunting = w.state === 'HUNT';
  const pulse = 0.5 + 0.5 * Math.sin(time * 10);

  ctx.save();
  // Ground shadow.
  ctx.beginPath();
  ctx.ellipse(x + 2, y + 11, 13, 6, 0, 0, Math.PI * 2);
  ctx.fillStyle = 'rgba(18, 12, 30, 0.32)';
  ctx.fill();

  if (hunting) {
    ctx.beginPath();
    ctx.arc(x, y, 18 + pulse * 3, 0, Math.PI * 2);
    ctx.strokeStyle = `rgba(255, 59, 48, ${0.55 + pulse * 0.3})`;
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  // Direction wedge on the floor (readable facing).
  ctx.beginPath();
  ctx.moveTo(x + fx * 20, y + fy * 20);
  ctx.lineTo(x + fx * 11 + px * 7, y + fy * 11 + py * 7);
  ctx.lineTo(x + fx * 11 - px * 7, y + fy * 11 - py * 7);
  ctx.closePath();
  ctx.fillStyle = kind.accent;
  ctx.globalAlpha = 0.9;
  ctx.fill();
  ctx.globalAlpha = 1;
  ctx.lineWidth = 2;
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.85)';
  ctx.stroke();

  // Long coat / torso.
  ctx.beginPath();
  ctx.ellipse(x, y + 3, 10.5, 12.5, 0, 0, Math.PI * 2);
  ctx.fillStyle = kind.coat;
  ctx.fill();
  ctx.lineWidth = 3;
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.95)';
  ctx.stroke();
  ctx.lineWidth = 1.2;
  ctx.strokeStyle = 'rgba(255,255,255,0.45)';
  ctx.stroke();

  // Shoulders oriented to facing.
  ctx.beginPath();
  ctx.moveTo(x + px * 10, y + py * 10 + 2);
  ctx.lineTo(x - px * 10, y - py * 10 + 2);
  ctx.lineWidth = 5;
  ctx.strokeStyle = kind.trim;
  ctx.stroke();

  // Head.
  ctx.beginPath();
  ctx.arc(x, y - 8, 6.2, 0, Math.PI * 2);
  ctx.fillStyle = kind.skin;
  ctx.fill();
  ctx.lineWidth = 2.2;
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.95)';
  ctx.stroke();

  // Kind-specific hat and trim.
  if (w.kind === 'conductor') {
    fillRoundRect(ctx, x - 8, y - 17, 16, 6, 2, kind.hat, kind.trim, 1.6);
    fillRoundRect(ctx, x - 5, y - 21, 10, 5, 2, kind.hat, kind.trim, 1.4);
    ctx.fillStyle = kind.trim;
    ctx.beginPath(); ctx.arc(x - 3, y + 2, 1.6, 0, Math.PI * 2); ctx.arc(x + 3, y + 2, 1.6, 0, Math.PI * 2); ctx.fill();
  } else if (w.kind === 'inspector') {
    fillRoundRect(ctx, x - 9, y - 18, 18, 5, 3, kind.hat, kind.trim, 1.6);
    fillRoundRect(ctx, x - 6, y - 22, 12, 6, 3, kind.hat, kind.trim, 1.4);
    ctx.beginPath();
    ctx.arc(x + fx * 2.5, y - 8 + fy * 1.5, 2.2, 0, Math.PI * 2);
    ctx.strokeStyle = '#ffd77a';
    ctx.lineWidth = 1.4;
    ctx.stroke();
  } else if (w.kind === 'steward') {
    fillRoundRect(ctx, x - 6, y - 18, 12, 6, 3, kind.hat, kind.trim, 1.6);
    ctx.fillStyle = kind.trim;
    ctx.beginPath(); ctx.moveTo(x - 3, y - 2); ctx.lineTo(x + 3, y - 2); ctx.lineTo(x, y + 1); ctx.closePath(); ctx.fill();
  } else {
    fillRoundRect(ctx, x - 8, y - 17, 16, 5, 2, kind.hat, kind.accent, 1.6);
    ctx.fillStyle = kind.accent;
    ctx.beginPath(); ctx.arc(x - 9, y + 4, 3.2, 0, Math.PI * 2); ctx.fill();
    ctx.strokeStyle = '#2a1a2e'; ctx.lineWidth = 1.4; ctx.stroke();
  }

  // Eyes / facing dots.
  ctx.fillStyle = '#1a1022';
  ctx.beginPath();
  ctx.arc(x + fx * 2.6 + px * 2.1, y - 8 + fy * 2.6 + py * 2.1, 1.1, 0, Math.PI * 2);
  ctx.arc(x + fx * 2.6 - px * 2.1, y - 8 + fy * 2.6 - py * 2.1, 1.1, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();
}

function drawWardenChips(ctx, w, state) {
  const label = stateLabel(w);
  const pct = Math.round(w.suspicion);
  const cd = w.countdown || countdownForWarden(w, state);
  const kind = wardenKind(w);
  const hunting = w.state === 'HUNT';
  const alert = w.state === 'ALERT' || w.state === 'SEARCHING' || w.state === 'INVESTIGATE';
  const chipFill = hunting ? 'rgba(122, 16, 26, 0.96)' : w.state === 'INVESTIGATE' ? 'rgba(74, 40, 16, 0.95)' : alert ? 'rgba(92, 52, 10, 0.95)' : 'rgba(24, 18, 42, 0.93)';
  const chipStroke = hunting ? '#ffb3aa' : w.state === 'INVESTIGATE' ? '#ffd24a' : alert ? '#ffb020' : kind.accent;
  const nameY = w.y - 54;
  const stateY = w.y - 30;
  drawPill(ctx, `${w.name} ${pct}%`, w.x, nameY, {
    size: 12.5, align: 'center', fill: 'rgba(20, 14, 34, 0.95)', stroke: chipStroke, color: '#fff3d6', h: 22, padX: 8,
  });
  drawPill(ctx, label, w.x - 24, stateY, {
    size: 10.5, align: 'center', fill: chipFill, stroke: chipStroke, color: hunting ? '#ffffff' : '#fff3d6', h: 19, padX: 6,
  });
  drawPill(ctx, cd.text, w.x + 34, stateY, {
    size: 10.5, align: 'center', fill: 'rgba(20, 14, 34, 0.95)', stroke: chipStroke, color: '#fff3d6', h: 19, padX: 6,
  });
}

export function drawWardens(ctx, state, time) {
  const focusId = focusWardenId(state);
  withBoardTransform(ctx, () => {
    for (const w of state.wardens) drawGhostCone(ctx, w, state, time, focusId);
    for (const w of state.wardens) {
      const style = coneStyle(w);
      drawPolygon(ctx, w.conePoly, style.fill, style.edge, style.outline);
    }
    for (const w of state.wardens) drawBeliefArrow(ctx, w, state);
    for (const w of state.wardens) drawWardenBody(ctx, w, time);
    for (const w of state.wardens) drawWardenChips(ctx, w, state);
  });
}
