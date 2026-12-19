// Canvas drawing primitives, icons, panels and texture helpers used by every renderer.

import { FONT, PALETTE } from './config.js';

export function setFont(ctx, size, weight = 'bold', family = FONT.ui) {
  ctx.font = `${weight} ${size}px ${family}`;
}

export function text(ctx, str, x, y, size, color, opts = {}) {
  ctx.save();
  setFont(ctx, size, opts.weight ?? 'bold', opts.family ?? FONT.ui);
  ctx.textAlign = opts.align ?? 'left';
  ctx.textBaseline = opts.baseline ?? 'alphabetic';
  if (opts.alpha !== undefined) ctx.globalAlpha = opts.alpha;
  if (opts.stroke) {
    ctx.lineWidth = opts.strokeWidth ?? 3;
    ctx.strokeStyle = opts.stroke;
    ctx.lineJoin = 'round';
    ctx.strokeText(String(str), x, y);
  }
  ctx.fillStyle = color;
  ctx.fillText(String(str), x, y);
  ctx.restore();
}

export function fitText(ctx, str, x, y, size, color, maxWidth, opts = {}) {
  let s = size;
  setFont(ctx, s, opts.weight ?? 'bold', opts.family ?? FONT.ui);
  while (s > 8 && ctx.measureText(String(str)).width > maxWidth) {
    s -= 0.5;
    setFont(ctx, s, opts.weight ?? 'bold', opts.family ?? FONT.ui);
  }
  text(ctx, str, x, y, s, color, opts);
  return s;
}

export function roundRectPath(ctx, x, y, w, h, r) {
  const rr = Math.max(0, Math.min(r, Math.abs(w) / 2, Math.abs(h) / 2));
  ctx.beginPath();
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
  ctx.lineTo(x + rr, y + h);
  ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
  ctx.lineTo(x, y + rr);
  ctx.quadraticCurveTo(x, y, x + rr, y);
  ctx.closePath();
}

export function fillRoundRect(ctx, x, y, w, h, r, fill, stroke = null, lineWidth = 1.5) {
  roundRectPath(ctx, x, y, w, h, r);
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.stroke(); }
}

export function strokeRoundRect(ctx, x, y, w, h, r, stroke, lineWidth = 1.5) {
  roundRectPath(ctx, x, y, w, h, r);
  ctx.lineWidth = lineWidth;
  ctx.strokeStyle = stroke;
  ctx.stroke();
}

export function drawPanel(ctx, x, y, w, h, opts = {}) {
  const r = opts.radius ?? 8;
  if (opts.shadow !== false) {
    ctx.save();
    ctx.shadowColor = 'rgba(0,0,0,0.45)';
    ctx.shadowBlur = opts.shadowBlur ?? 10;
    ctx.shadowOffsetY = opts.shadowY ?? 3;
    fillRoundRect(ctx, x, y, w, h, r, opts.fill ?? PALETTE.panel);
    ctx.restore();
  } else {
    fillRoundRect(ctx, x, y, w, h, r, opts.fill ?? PALETTE.panel);
  }
  strokeRoundRect(ctx, x + 0.75, y + 0.75, w - 1.5, h - 1.5, r, opts.border ?? PALETTE.gold, opts.borderWidth ?? 1.5);
  if (opts.inner !== false) {
    strokeRoundRect(ctx, x + 4, y + 4, w - 8, h - 8, Math.max(0, r - 3), opts.innerBorder ?? 'rgba(255,255,255,0.08)', 1);
  }
}

export function drawPill(ctx, label, x, y, opts = {}) {
  const size = opts.size ?? 12;
  setFont(ctx, size, opts.weight ?? 'bold', opts.family ?? FONT.ui);
  const padX = opts.padX ?? 7;
  const h = opts.h ?? size + 8;
  const w = opts.w ?? Math.ceil(ctx.measureText(String(label)).width + padX * 2);
  const rx = opts.align === 'center' ? x - w / 2 : opts.align === 'right' ? x - w : x;
  const ry = opts.alignY === 'middle' ? y - h / 2 : opts.alignY === 'bottom' ? y - h : y;
  fillRoundRect(ctx, rx, ry, w, h, opts.radius ?? h / 2, opts.fill ?? 'rgba(20,14,34,0.92)', opts.stroke ?? null, opts.strokeWidth ?? 1.5);
  text(ctx, label, rx + w / 2, ry + h / 2 + 0.5, size, opts.color ?? PALETTE.cream, {
    align: 'center', baseline: 'middle', weight: opts.weight ?? 'bold', family: opts.family ?? FONT.ui,
  });
  return { x: rx, y: ry, w, h };
}

export function hexToRgba(hex, alpha = 1) {
  if (!hex || hex[0] !== '#') return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  const r = (n >> 16) & 255;
  const g = (n >> 8) & 255;
  const b = n & 255;
  return `rgba(${r}, ${g}, ${b}, ${alpha})`;
}

export function shade(hex, amt) {
  if (!hex || hex[0] !== '#') return hex;
  let h = hex.slice(1);
  if (h.length === 3) h = h.split('').map((c) => c + c).join('');
  const n = parseInt(h, 16);
  let r = (n >> 16) & 255;
  let g = (n >> 8) & 255;
  let b = n & 255;
  if (amt >= 0) {
    r = Math.round(r + (255 - r) * amt);
    g = Math.round(g + (255 - g) * amt);
    b = Math.round(b + (255 - b) * amt);
  } else {
    r = Math.round(r * (1 + amt));
    g = Math.round(g * (1 + amt));
    b = Math.round(b * (1 + amt));
  }
  return `rgb(${r}, ${g}, ${b})`;
}

export function drawStar(ctx, cx, cy, outer, inner, points, fill, stroke = null) {
  ctx.beginPath();
  for (let i = 0; i < points * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = -Math.PI / 2 + (i * Math.PI) / points;
    const x = cx + Math.cos(a) * r;
    const y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y);
    else ctx.lineTo(x, y);
  }
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = 1.5; ctx.strokeStyle = stroke; ctx.stroke(); }
}

export function drawChevron(ctx, x, y, size, angle, fill, stroke = null, lineWidth = 2) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angle);
  ctx.beginPath();
  ctx.moveTo(-size * 0.55, -size * 0.7);
  ctx.lineTo(size * 0.55, 0);
  ctx.lineTo(-size * 0.55, size * 0.7);
  ctx.lineTo(-size * 0.18, 0);
  ctx.closePath();
  if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  if (stroke) { ctx.lineWidth = lineWidth; ctx.strokeStyle = stroke; ctx.lineJoin = 'round'; ctx.stroke(); }
  ctx.restore();
}

export function drawLootIcon(ctx, kind, x, y, size = 18, opts = {}) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'jewel') {
    fillRoundRect(ctx, -size * 0.62, -size * 0.38, size * 1.24, size * 0.86, 4, '#6e3d2a', '#ffd77a', 2);
    fillRoundRect(ctx, -size * 0.48, -size * 0.26, size * 0.96, size * 0.6, 2, '#2a1a2e');
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.2);
    ctx.lineTo(size * 0.26, 0);
    ctx.lineTo(0, size * 0.24);
    ctx.lineTo(-size * 0.26, 0);
    ctx.closePath();
    ctx.fillStyle = '#39d7ff';
    ctx.fill();
    ctx.lineWidth = 1.5;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-size * 0.12, -size * 0.06, size * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)';
    ctx.fill();
  } else if (kind === 'bonds') {
    fillRoundRect(ctx, -size * 0.58, -size * 0.42, size * 1.16, size * 0.84, 3, '#f2bf5e', '#7a2e2e', 2);
    ctx.beginPath();
    ctx.moveTo(-size * 0.58, -size * 0.42);
    ctx.lineTo(0, size * 0.06);
    ctx.lineTo(size * 0.58, -size * 0.42);
    ctx.strokeStyle = '#7a2e2e';
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(0, size * 0.08, size * 0.16, 0, Math.PI * 2);
    ctx.fillStyle = '#b52d63';
    ctx.fill();
    ctx.lineWidth = 1.2;
    ctx.strokeStyle = '#fff3d6';
    ctx.stroke();
  } else {
    fillRoundRect(ctx, -size * 0.3, -size * 0.46, size * 0.6, size * 0.92, size * 0.22, '#d7e1ec', '#4f6f8f', 2);
    fillRoundRect(ctx, -size * 0.18, -size * 0.62, size * 0.36, size * 0.22, 2, '#f2bf5e', '#4f6f8f', 1.5);
    ctx.beginPath();
    ctx.arc(0, -size * 0.05, size * 0.16, 0, Math.PI * 2);
    ctx.strokeStyle = '#4f6f8f';
    ctx.lineWidth = 1.5;
    ctx.stroke();
  }
  ctx.restore();
}

export function drawCoverIcon(ctx, kind, x, y, size = 18) {
  ctx.save();
  ctx.translate(x, y);
  if (kind === 'trunk') {
    fillRoundRect(ctx, -size * 0.7, -size * 0.42, size * 1.4, size * 0.84, 3, '#9b5a2e', '#f2bf5e', 2);
    ctx.fillStyle = '#f2bf5e';
    ctx.fillRect(-size * 0.5, -size * 0.42, size * 0.16, size * 0.84);
    ctx.fillRect(size * 0.34, -size * 0.42, size * 0.16, size * 0.84);
  } else if (kind === 'hamper') {
    fillRoundRect(ctx, -size * 0.58, -size * 0.55, size * 1.16, size * 1.1, 5, '#e9d8ae', '#b07a3a', 2);
    ctx.strokeStyle = '#b07a3a';
    ctx.lineWidth = 1.2;
    for (let i = -1; i <= 1; i++) {
      ctx.beginPath();
      ctx.moveTo(i * size * 0.3, -size * 0.45);
      ctx.lineTo(i * size * 0.3 + size * 0.12, size * 0.45);
      ctx.stroke();
    }
  } else if (kind === 'curtain') {
    ctx.beginPath();
    ctx.moveTo(-size * 0.45, -size * 0.65);
    ctx.lineTo(size * 0.45, -size * 0.65);
    ctx.quadraticCurveTo(size * 0.62, 0, size * 0.38, size * 0.65);
    ctx.lineTo(-size * 0.38, size * 0.65);
    ctx.quadraticCurveTo(-size * 0.62, 0, -size * 0.45, -size * 0.65);
    ctx.closePath();
    ctx.fillStyle = '#b52d63';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd77a';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -size * 0.6);
    ctx.lineTo(0, size * 0.6);
    ctx.strokeStyle = 'rgba(255,215,122,0.55)';
    ctx.lineWidth = 1.2;
    ctx.stroke();
  } else if (kind === 'cage') {
    fillRoundRect(ctx, -size * 0.6, -size * 0.6, size * 1.2, size * 1.2, 3, '#4e6b86', '#d7e6f2', 2);
    ctx.strokeStyle = '#d7e6f2';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(-size * 0.45, -size * 0.45); ctx.lineTo(size * 0.45, size * 0.45);
    ctx.moveTo(size * 0.45, -size * 0.45); ctx.lineTo(-size * 0.45, size * 0.45);
    ctx.stroke();
  } else {
    fillRoundRect(ctx, -size * 0.65, -size * 0.1, size * 0.9, size * 0.55, 3, '#2f9a8f', '#ffb020', 2);
    fillRoundRect(ctx, -size * 0.3, -size * 0.5, size * 0.85, size * 0.5, 3, '#c96a21', '#fff3d6', 2);
    fillRoundRect(ctx, -size * 0.55, -size * 0.38, size * 0.65, size * 0.4, 3, '#7a4fa8', '#ffd77a', 1.5);
  }
  ctx.restore();
}

export function drawMedalIcon(ctx, id, x, y, r = 9) {
  const fill = id === 'gold' ? '#ffd24a' : id === 'silver' ? '#d7e1ec' : id === 'bronze' ? '#d58b52' : 'rgba(255,255,255,0.16)';
  const stroke = id === 'gold' ? '#8a5a00' : id === 'silver' ? '#5d6f82' : id === 'bronze' ? '#6e3a18' : 'rgba(255,255,255,0.25)';
  drawStar(ctx, x, y, r, r * 0.48, 5, fill, stroke);
}

export function drawToolIcon(ctx, tool, x, y, size = 16) {
  ctx.save();
  ctx.translate(x, y);
  if (tool === 'lure') {
    ctx.beginPath();
    ctx.arc(0, 0, size * 0.45, 0, Math.PI * 2);
    ctx.fillStyle = '#ffd24a';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#8a5a00';
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(size * 0.35, -size * 0.3);
    ctx.lineTo(size * 0.7, -size * 0.55);
    ctx.lineTo(size * 0.6, -size * 0.12);
    ctx.closePath();
    ctx.fillStyle = '#ffb020';
    ctx.fill();
    ctx.beginPath();
    ctx.arc(-size * 0.12, -size * 0.08, size * 0.08, 0, Math.PI * 2);
    ctx.fillStyle = '#2a1a2e';
    ctx.fill();
  } else {
    ctx.beginPath();
    ctx.arc(0, size * 0.1, size * 0.52, 0, Math.PI * 2);
    ctx.fillStyle = '#b8c6cf';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#4b5a66';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(-size * 0.15, -size * 0.05, size * 0.2, 0, Math.PI * 2);
    ctx.arc(size * 0.2, size * 0.1, size * 0.18, 0, Math.PI * 2);
    ctx.fillStyle = '#eef5f7';
    ctx.fill();
    ctx.beginPath();
    ctx.moveTo(size * 0.2, -size * 0.35);
    ctx.lineTo(size * 0.34, -size * 0.62);
    ctx.lineWidth = 3;
    ctx.strokeStyle = '#f2bf5e';
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRivets(ctx, x, y, w, h, step, color) {
  ctx.save();
  ctx.fillStyle = color;
  for (let px = x + step / 2; px < x + w; px += step) {
    ctx.beginPath();
    ctx.arc(px, y, 1.8, 0, Math.PI * 2);
    ctx.fill();
    ctx.beginPath();
    ctx.arc(px, y + h, 1.8, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

export function drawOutsideTexture(ctx, x, y, w, h, palette) {
  const g = ctx.createLinearGradient(x, y, x + w, y + h);
  g.addColorStop(0, shade(palette.outside, 0.06));
  g.addColorStop(0.55, palette.outside);
  g.addColorStop(1, shade(palette.outside, -0.18));
  ctx.fillStyle = g;
  ctx.fillRect(x, y, w, h);
  ctx.save();
  ctx.beginPath();
  ctx.rect(x, y, w, h);
  ctx.clip();
  ctx.strokeStyle = 'rgba(255,255,255,0.035)';
  ctx.lineWidth = 1;
  for (let d = -h; d < w; d += 26) {
    ctx.beginPath();
    ctx.moveTo(x + d, y);
    ctx.lineTo(x + d + h, y + h);
    ctx.stroke();
  }
  ctx.strokeStyle = 'rgba(242,191,94,0.06)';
  for (let d = -h; d < w; d += 78) {
    ctx.beginPath();
    ctx.moveTo(x + d + h, y);
    ctx.lineTo(x + d, y + h);
    ctx.stroke();
  }
  ctx.restore();
}

export function drawRailTrack(ctx, x, y, w, h) {
  ctx.save();
  ctx.strokeStyle = 'rgba(242,191,94,0.25)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(x, y + h / 2); ctx.lineTo(x + w, y + h / 2);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255,255,255,0.12)';
  ctx.lineWidth = 2;
  for (let px = x; px < x + w; px += 18) {
    ctx.beginPath();
    ctx.moveTo(px, y + h / 2 - 7);
    ctx.lineTo(px, y + h / 2 + 7);
    ctx.stroke();
  }
  ctx.restore();
}
