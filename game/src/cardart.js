// One card, two ends. The live end is painted in its suit colour with a big value; the other end
// sits upside down, faded to parchment, so a glance says which way the card is turned and what a
// flip would buy.

import { CARD_BY_ID } from './cards.js';
import { suit, KEYWORDS } from './suits.js';
import { drawSuitIcon, rounded } from './art.js';

const PAPER = '#fdf6e7';
const DEAD = '#e7d9c1';
const INK = '#22303c';

function half(ctx, end, x, y, w, h, live) {
  const s = suit(end.suit);
  ctx.save();
  if (live) {
    const band = ctx.createLinearGradient(x, y, x, y + h);
    band.addColorStop(0, s.light);
    band.addColorStop(0.62, '#fffdf5');
    band.addColorStop(1, '#fffdf5');
    ctx.fillStyle = band;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = s.colour;
    ctx.fillRect(x, y, w, Math.max(3, h * 0.055));
    // suit badge in a white ring
    drawSuitIcon(ctx, end.suit, x + w * 0.17, y + h * 0.3, Math.max(5, w * 0.115), s.colour, '#fffdf6');
    const font = Math.max(12, h * 0.56);
    ctx.font = `700 ${font}px ${'"Palatino Linotype", Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = s.deep;
    ctx.fillText(String(end.value), x + w * 0.63, y + h * 0.46);
    ctx.strokeStyle = 'rgba(255,255,255,0.9)';
    ctx.lineWidth = Math.max(1, font * 0.07);
    ctx.strokeText(String(end.value), x + w * 0.63, y + h * 0.46);
    const keyword = KEYWORDS[end.keyword];
    if (keyword && keyword.name && h > 46) {
      const fs = Math.max(6, Math.min(11, w * 0.12));
      ctx.font = `700 ${fs}px ${'"Segoe UI", Arial, sans-serif'}`;
      ctx.fillStyle = s.deep;
      ctx.fillText(keyword.name, x + w * 0.34, y + h * 0.82);
    }
  } else {
    ctx.fillStyle = DEAD;
    ctx.fillRect(x, y, w, h);
    ctx.fillStyle = 'rgba(120,104,82,0.22)';
    ctx.fillRect(x, y, w, Math.max(2, h * 0.04));
    const font = Math.max(9, h * 0.34);
    ctx.font = `700 ${font}px ${'"Palatino Linotype", Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(90,74,56,0.5)';
    ctx.fillText(String(end.value), x + w * 0.63, y + h * 0.48);
    drawSuitIcon(ctx, end.suit, x + w * 0.17, y + h * 0.32, Math.max(4, w * 0.075), 'rgba(90,74,56,0.55)', null);
    // the flip mark: two small arrows on the seam side
    ctx.strokeStyle = 'rgba(90,74,56,0.4)';
    ctx.lineWidth = Math.max(1, w * 0.014);
    const ay = y + h * 0.86;
    ctx.beginPath();
    ctx.moveTo(x + w * 0.3, ay);
    ctx.lineTo(x + w * 0.7, ay);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(x + w * 0.66, ay - h * 0.05);
    ctx.lineTo(x + w * 0.72, ay);
    ctx.lineTo(x + w * 0.66, ay + h * 0.05);
    ctx.stroke();
  }
  ctx.restore();
}

/**
 * Draw a card at x,y,w,h. `opts.live` overrides which end is up; `opts.flip` (0..1) squashes it for
 * a flip animation; `opts.dim` fades it; `opts.glow` adds a halo; `opts.border` outlines it.
 */
export function drawCard(ctx, card, x, y, w, h, opts = {}) {
  const def = CARD_BY_ID[card.def] || CARD_BY_ID.c0;
  const live = opts.live || card.live;
  const dead = live === 'flow' ? 'ebb' : 'flow';
  const flip = opts.flip ?? 0;
  const squash = flip > 0 && flip < 1 ? Math.abs(Math.cos(flip * Math.PI)) : 1;
  const drawLive = flip > 0 && flip < 0.5 ? dead : live;
  const drawDead = flip > 0 && flip < 0.5 ? live : dead;
  const radius = Math.max(4, w * 0.075);

  ctx.save();
  if (squash < 1) {
    ctx.translate(x + w / 2, y + h / 2);
    ctx.scale(Math.max(0.06, squash), 1);
    ctx.translate(-(x + w / 2), -(y + h / 2));
  }
  if (opts.glow) {
    ctx.shadowColor = opts.glow;
    ctx.shadowBlur = Math.max(10, w * 0.3);
  } else {
    ctx.shadowColor = 'rgba(28,20,14,0.35)';
    ctx.shadowBlur = Math.max(5, w * 0.12);
    ctx.shadowOffsetY = Math.max(2, h * 0.025);
  }
  ctx.globalAlpha = opts.dim ? 0.5 : 1;
  rounded(ctx, x, y, w, h, radius);
  ctx.fillStyle = PAPER;
  ctx.fill();
  ctx.shadowColor = 'transparent';
  ctx.shadowBlur = 0;
  ctx.shadowOffsetY = 0;
  ctx.save();
  rounded(ctx, x, y, w, h, radius);
  ctx.clip();
  half(ctx, def[drawLive], x, y, w, h / 2, true);
  ctx.save();
  ctx.translate(x + w, y + h);
  ctx.rotate(Math.PI);
  half(ctx, def[drawDead], 0, 0, w, h / 2, false);
  ctx.restore();
  // the seam: the line the flip turns on
  ctx.fillStyle = 'rgba(70,56,40,0.55)';
  ctx.fillRect(x, y + h / 2 - 1, w, 2);
  ctx.fillStyle = 'rgba(255,255,255,0.85)';
  ctx.fillRect(x, y + h / 2 + 1, w, 1);
  if (!def.pair && h > 70) {
    const fs = Math.max(6, Math.min(12, w * 0.115));
    ctx.font = `italic 700 ${fs}px ${'"Palatino Linotype", Georgia, serif'}`;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = 'rgba(255,253,245,0.96)';
    const label = def.name.toUpperCase();
    ctx.fillText(label, x + w / 2, y + h * 0.5, w * 0.94);
  }
  ctx.restore();
  ctx.strokeStyle = opts.border || 'rgba(64,50,38,0.6)';
  ctx.lineWidth = opts.borderWidth || Math.max(1, w * 0.016);
  rounded(ctx, x, y, w, h, radius);
  ctx.stroke();
  ctx.restore();
}

/** A card with a NEXT / THEN tag above it, for the rival zone. */
export function drawIntentCard(ctx, card, x, y, w, h, label, opts = {}) {
  drawCard(ctx, card, x, y, w, h, opts);
  ctx.save();
  const size = Math.max(11, w * 0.16);
  ctx.font = `700 ${size}px ${'"Segoe UI", Arial, sans-serif'}`;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  const ly = y - size * 0.95;
  ctx.fillStyle = opts.tag || 'rgba(28,38,50,0.9)';
  rounded(ctx, x + w * 0.14, ly - size * 0.72, w * 0.72, size * 1.44, size * 0.72);
  ctx.fill();
  ctx.fillStyle = '#fff6e2';
  ctx.fillText(label, x + w / 2, ly);
  ctx.restore();
}
