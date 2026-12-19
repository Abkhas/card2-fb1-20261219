// Player renderer: large outlined thief, facing wedge, carried loot icons, footfall radius ring
// with masking label, sneak/rush cues and curtain-hide translucency.

import { PALETTE, PLAYER } from './config.js';
import { withBoardTransform } from './renderBoard.js';
import { drawPill, drawLootIcon, fillRoundRect, hexToRgba } from './art.js';
import { pointInRect } from './geometry.js';

function drawCarriedIcons(ctx, p) {
  if (p.carry.length === 0) return;
  const n = p.carry.length;
  for (let i = 0; i < n; i++) {
    const item = p.carry[i];
    const ox = -18 - i * 13;
    const oy = -4 + (i % 2) * 8;
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x + ox, p.y + oy, 9, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(20, 14, 34, 0.9)';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd77a';
    ctx.stroke();
    ctx.restore();
    drawLootIcon(ctx, item.kind, p.x + ox, p.y + oy, 12);
  }
}

export function drawPlayer(ctx, state, time) {
  const p = state.player;
  const hidden = state.level.covers.some((c) => c.hides && pointInRect(p.x, p.y, c));
  const noise = p.noiseInfo || { radius: p.noiseRadius || 54, masked: false, label: '' };
  withBoardTransform(ctx, () => {
    // Footfall noise radius.
    ctx.save();
    ctx.beginPath();
    ctx.arc(p.x, p.y, Math.max(8, noise.radius), 0, Math.PI * 2);
    ctx.fillStyle = noise.masked ? 'rgba(127, 231, 255, 0.07)' : 'rgba(255, 255, 255, 0.05)';
    ctx.fill();
    ctx.setLineDash(noise.masked ? [6, 4] : [3, 5]);
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = noise.masked ? '#7fe7ff' : 'rgba(255,255,255,0.75)';
    ctx.stroke();
    ctx.restore();
    const labelY = Math.min(424, p.y + Math.max(30, noise.radius) + 15);
    drawPill(ctx, noise.masked ? `NOISE ${noise.radius}px · ${noise.label}` : `NOISE ${noise.radius}px`, p.x, labelY, {
      size: 10.5, align: 'center', fill: noise.masked ? 'rgba(16, 44, 58, 0.94)' : 'rgba(20, 14, 34, 0.92)',
      stroke: noise.masked ? '#7fe7ff' : 'rgba(255,255,255,0.75)', color: '#eefcff', h: 19, padX: 6,
    });

    const fx = Math.cos(p.facing);
    const fy = Math.sin(p.facing);
    const px = -fy;
    const py = fx;
    ctx.save();
    if (hidden) ctx.globalAlpha = 0.78;

    // Ground halo: white outer + gold accent.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 11, 16, 8, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(18, 12, 30, 0.34)';
    ctx.fill();
    ctx.lineWidth = 4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffd77a';
    ctx.stroke();

    if (p.rushing) {
      ctx.strokeStyle = 'rgba(255,255,255,0.75)';
      ctx.lineWidth = 2;
      for (let i = -1; i <= 1; i++) {
        ctx.beginPath();
        ctx.moveTo(p.x - fx * 20 + px * i * 7, p.y - fy * 20 + py * i * 7);
        ctx.lineTo(p.x - fx * 34 + px * i * 7, p.y - fy * 34 + py * i * 7);
        ctx.stroke();
      }
    }

    // Facing wedge (bright, outside body).
    ctx.beginPath();
    ctx.moveTo(p.x + fx * 25, p.y + fy * 25);
    ctx.lineTo(p.x + fx * 15 + px * 8, p.y + fy * 15 + py * 8);
    ctx.lineTo(p.x + fx * 15 - px * 8, p.y + fy * 15 - py * 8);
    ctx.closePath();
    ctx.fillStyle = '#ffd77a';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Coat.
    const crouch = p.sneaking ? 3 : 0;
    ctx.beginPath();
    ctx.ellipse(p.x, p.y + 4 + crouch, 11.5, 13 - crouch * 0.5, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#243a6b';
    ctx.fill();
    ctx.lineWidth = 3.4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.lineWidth = 1.4;
    ctx.strokeStyle = '#ffd77a';
    ctx.stroke();

    // Scarf tail (opposite facing).
    ctx.beginPath();
    ctx.moveTo(p.x - fx * 6 + px * 5, p.y - fy * 6 + py * 5 - 3);
    ctx.lineTo(p.x - fx * 20 + px * 9, p.y - fy * 20 + py * 9 - 2);
    ctx.lineTo(p.x - fx * 17 + px * 2, p.y - fy * 17 + py * 2 + 2);
    ctx.closePath();
    ctx.fillStyle = '#ff3b30';
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();

    // Head and mask.
    ctx.beginPath();
    ctx.arc(p.x, p.y - 9 + crouch, 7, 0, Math.PI * 2);
    ctx.fillStyle = '#f2c6a0';
    ctx.fill();
    ctx.lineWidth = 2.8;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    ctx.beginPath();
    ctx.arc(p.x + fx * 2, p.y - 9 + crouch + fy * 1.5, 4.2, 0, Math.PI * 2);
    ctx.fillStyle = '#1c1428';
    ctx.fill();
    ctx.fillStyle = '#ffffff';
    ctx.beginPath();
    ctx.arc(p.x + fx * 3 + px * 1.6, p.y - 9 + crouch + fy * 2 + py * 1.6, 1.1, 0, Math.PI * 2);
    ctx.arc(p.x + fx * 3 - px * 1.6, p.y - 9 + crouch + fy * 2 - py * 1.6, 1.1, 0, Math.PI * 2);
    ctx.fill();

    // Wide-brim hat with gold band and white rim.
    ctx.beginPath();
    ctx.ellipse(p.x, p.y - 16 + crouch, 13, 4.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = '#6b1f4a';
    ctx.fill();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = '#ffffff';
    ctx.stroke();
    fillRoundRect(ctx, p.x - 7.5, p.y - 24 + crouch, 15, 8, 3, '#6b1f4a', '#ffffff', 2.2);
    ctx.fillStyle = '#ffd77a';
    ctx.fillRect(p.x - 7, p.y - 18.5 + crouch, 14, 2.4);

    // Belt and satchel.
    ctx.fillStyle = '#ffd77a';
    ctx.fillRect(p.x - 9, p.y + 3 + crouch, 18, 2.4);
    fillRoundRect(ctx, p.x - 15, p.y + 1 + crouch, 8, 9, 2, '#7a4d1f', '#ffd77a', 1.4);

    if (p.sneaking) {
      ctx.setLineDash([4, 4]);
      ctx.lineWidth = 2;
      ctx.strokeStyle = '#7fe7ff';
      ctx.beginPath();
      ctx.arc(p.x, p.y, 20, 0, Math.PI * 2);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    ctx.restore();
    drawCarriedIcons(ctx, p);
  });
}
