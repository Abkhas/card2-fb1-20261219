// Board renderer: bright floor, walls, doors, clatter zones, patrol routes, bank, exit gate,
// five cover silhouettes, loot, lure, smoke, noise rings, effects and the fat route arrow.

import { TILE, GRID_W, GRID_H, BOARD_W, BOARD_H, PALETTE, FONT, BANK, PLAYER } from './config.js';
import { boardView } from './layout.js';
import { COVER_KINDS } from './cover.js';
import { wardenKind } from './wardens.js';
import { LOOT_KINDS } from './loot.js';
import { TOOLS } from './config.js';
import {
  text, fillRoundRect, strokeRoundRect, roundRectPath, drawPanel, drawPill, drawChevron,
  drawLootIcon, drawCoverIcon, drawToolIcon, drawStar, hexToRgba, shade,
} from './art.js';

export function withBoardTransform(ctx, fn) {
  const v = boardView();
  ctx.save();
  ctx.beginPath();
  ctx.rect(v.x, v.y, v.w, v.h);
  ctx.clip();
  ctx.translate(v.x, v.y);
  ctx.scale(v.sx, v.sy);
  fn(v);
  ctx.restore();
}

function drawFloor(ctx, state) {
  const level = state.level;
  const pal = level.palette;
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      const cell = level.grid[r][c];
      if (cell === '#') continue;
      const x = c * TILE;
      const y = r * TILE;
      const alt = (c + r) % 2 === 0;
      ctx.fillStyle = alt ? pal.floor : pal.floorAlt;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.strokeStyle = 'rgba(70, 45, 30, 0.08)';
      ctx.lineWidth = 1;
      ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      if (cell === 'D') {
        ctx.fillStyle = hexToRgba(pal.trim, 0.28);
        ctx.fillRect(x, y, TILE, TILE);
        ctx.fillStyle = pal.trim;
        ctx.fillRect(x, y, TILE, 3);
        ctx.fillRect(x, y + TILE - 3, TILE, 3);
        ctx.fillStyle = hexToRgba('#2a1a2e', 0.55);
        ctx.fillRect(x + 2, y + 2, 3, 5);
        ctx.fillRect(x + TILE - 5, y + 2, 3, 5);
        ctx.fillRect(x + 2, y + TILE - 7, 3, 5);
        ctx.fillRect(x + TILE - 5, y + TILE - 7, 3, 5);
      }
    }
  }
}

function drawClatterZones(ctx, state) {
  const level = state.level;
  const pal = level.palette;
  for (const z of level.clatterZones) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(z.x, z.y, z.w, z.h);
    ctx.clip();
    for (let r = 0; r < GRID_H; r++) {
      for (let c = 0; c < GRID_W; c++) {
        if (level.grid[r][c] === '#') continue;
        const x = c * TILE;
        const y = r * TILE;
        if (x + TILE <= z.x || x >= z.x + z.w || y + TILE <= z.y || y >= z.y + z.h) continue;
        ctx.fillStyle = hexToRgba(pal.clatter, 0.82);
        ctx.fillRect(x, y, TILE, TILE);
        ctx.strokeStyle = 'rgba(30, 50, 72, 0.22)';
        ctx.lineWidth = 1.2;
        for (let d = -TILE; d < TILE * 2; d += 7) {
          ctx.beginPath();
          ctx.moveTo(x + d, y);
          ctx.lineTo(x + d + TILE, y + TILE);
          ctx.stroke();
        }
        ctx.strokeStyle = 'rgba(255,255,255,0.22)';
        ctx.strokeRect(x + 0.5, y + 0.5, TILE - 1, TILE - 1);
      }
    }
    ctx.restore();
  }
}

function drawClatterLabels(ctx, state) {
  for (const z of state.level.clatterZones) {
    if (!z.label) continue;
    drawPill(ctx, z.label, z.labelX ?? z.x + 8, z.labelY ?? z.y + 5, {
      size: 10.5, fill: 'rgba(22, 34, 52, 0.88)', stroke: '#9fd8ff', color: '#e8f7ff', h: 19, padX: 7,
    });
  }
}

function drawWalls(ctx, state) {
  const level = state.level;
  const pal = level.palette;
  for (let r = 0; r < GRID_H; r++) {
    for (let c = 0; c < GRID_W; c++) {
      if (level.grid[r][c] !== '#') continue;
      const x = c * TILE;
      const y = r * TILE;
      ctx.fillStyle = 'rgba(10, 8, 20, 0.28)';
      ctx.fillRect(x + 2, y + 3, TILE, TILE);
      ctx.fillStyle = pal.wall;
      ctx.fillRect(x, y, TILE, TILE);
      ctx.fillStyle = pal.wallTop;
      ctx.fillRect(x, y, TILE, 5);
      ctx.fillStyle = 'rgba(0,0,0,0.22)';
      ctx.fillRect(x, y + TILE - 3, TILE, 3);
      ctx.fillStyle = hexToRgba(pal.trim, 0.55);
      ctx.beginPath();
      ctx.arc(x + TILE / 2, y + TILE / 2 + 1, 1.6, 0, Math.PI * 2);
      ctx.fill();
    }
  }
}

function drawSafeShadows(ctx, state) {
  const pal = state.level.palette;
  for (const c of state.level.covers) {
    if (!c.blocksSight) continue;
    ctx.save();
    ctx.fillStyle = pal.shadow;
    roundRectPath(ctx, c.x + 7, c.y + 9, c.w, c.h, 6);
    ctx.fill();
    ctx.strokeStyle = 'rgba(43, 217, 208, 0.28)';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([4, 4]);
    ctx.stroke();
    ctx.restore();
  }
}

function drawPatrolRoutes(ctx, state) {
  for (const w of state.wardens) {
    const kind = wardenKind(w);
    const pts = w.waypoints;
    if (!pts || pts.length < 2) continue;
    ctx.save();
    ctx.lineCap = 'round';
    ctx.lineJoin = 'round';
    ctx.setLineDash([2, 6]);
    ctx.lineWidth = 4.6;
    ctx.strokeStyle = 'rgba(20, 14, 34, 0.35)';
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath();
    ctx.stroke();
    ctx.lineWidth = 2.4;
    ctx.strokeStyle = hexToRgba(kind.accent, 0.85);
    ctx.beginPath();
    pts.forEach((p, i) => { if (i === 0) ctx.moveTo(p.x, p.y); else ctx.lineTo(p.x, p.y); });
    ctx.closePath();
    ctx.stroke();
    ctx.setLineDash([]);
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i];
      const b = pts[(i + 1) % pts.length];
      const mx = (a.x + b.x) / 2;
      const my = (a.y + b.y) / 2;
      const ang = Math.atan2(b.y - a.y, b.x - a.x);
      drawChevron(ctx, mx, my, 7, ang, kind.accent, 'rgba(20, 14, 34, 0.8)', 1.5);
      ctx.beginPath();
      ctx.arc(a.x, a.y, 4, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(255,255,255,0.92)';
      ctx.fill();
      ctx.lineWidth = 2;
      ctx.strokeStyle = kind.accent;
      ctx.stroke();
    }
    ctx.restore();
  }
}

function drawBank(ctx, state) {
  const b = state.level.bank;
  const p = state.player;
  const near = Math.hypot(p.x - b.x, p.y - b.y) <= b.radius;
  ctx.save();
  ctx.beginPath();
  ctx.arc(b.x, b.y + 6, b.radius, 0, Math.PI * 2);
  ctx.fillStyle = near ? 'rgba(242,191,94,0.18)' : 'rgba(242,191,94,0.08)';
  ctx.fill();
  ctx.setLineDash([7, 5]);
  ctx.lineWidth = near ? 3 : 2;
  ctx.strokeStyle = near ? '#ffd77a' : 'rgba(242,191,94,0.75)';
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.restore();
  fillRoundRect(ctx, b.x - 19, b.y - 12, 38, 24, 5, '#7a4d1f', '#ffd77a', 2.5);
  fillRoundRect(ctx, b.x - 13, b.y - 7, 26, 7, 2, '#2a1a2e', '#f2bf5e', 1.2);
  ctx.fillStyle = '#ffd77a';
  ctx.beginPath();
  ctx.arc(b.x - 12, b.y + 5, 2, 0, Math.PI * 2);
  ctx.arc(b.x + 12, b.y + 5, 2, 0, Math.PI * 2);
  ctx.fill();
  drawPill(ctx, `BANK ${Math.round(BANK.safeShare * 100)}%`, b.x - 25, b.y - 2, {
    size: 10.5, align: 'right', fill: 'rgba(38, 26, 16, 0.92)', stroke: '#ffd77a', color: '#fff3d6', h: 19, padX: 7,
  });
  if (p.bankProgress > 0) {
    const w = 62;
    fillRoundRect(ctx, b.x - w / 2, b.y + 16, w, 8, 4, 'rgba(20,14,34,0.85)', '#ffd77a', 1.2);
    fillRoundRect(ctx, b.x - w / 2 + 2, b.y + 18, (w - 4) * Math.min(1, p.bankProgress / BANK.holdTime), 4, 2, '#38e08b');
  }
}

function drawExitGate(ctx, state) {
  const e = state.level.exit;
  const sealed = state.alarm.sealTimer > 0;
  const pulse = 0.5 + 0.5 * Math.sin(state.time * 4.5);
  ctx.save();
  ctx.shadowColor = sealed ? '#ff3b30' : '#38e08b';
  ctx.shadowBlur = 18 + pulse * 8;
  fillRoundRect(ctx, e.x, e.y, e.w, e.h, 10, sealed ? '#5a1e28' : '#0f6b4a', sealed ? '#ff8a7a' : '#b8ffd9', 4);
  ctx.restore();
  fillRoundRect(ctx, e.x + 6, e.y + 8, e.w - 12, e.h - 16, 6, sealed ? '#321018' : '#0a3f31', sealed ? '#ffb020' : '#38e08b', 2);
  for (let i = 0; i < 5; i++) {
    const bx = e.x + 10 + i * 9.5;
    ctx.fillStyle = sealed ? 'rgba(255,138,122,0.55)' : 'rgba(184,255,217,0.65)';
    ctx.fillRect(bx, e.y + 14, 4, e.h - 28);
  }
  for (let i = 0; i < 3; i++) {
    drawChevron(ctx, e.x + 18 + i * 13, e.y + e.h / 2, 13, 0, sealed ? '#ffb020' : '#b8ffd9', 'rgba(10,40,30,0.8)', 1.5);
  }
  drawPill(ctx, 'EXIT', e.x + e.w / 2, e.y + 28, {
    size: 21, align: 'center', fill: sealed ? '#7a1e28' : '#0b5e44', stroke: '#fff3d6', color: '#ffffff', h: 32, padX: 8, radius: 6,
  });
  if (sealed) {
    drawPill(ctx, `SEAL ${state.alarm.sealTimer.toFixed(1)}s`, e.x + e.w / 2, e.y + e.h - 38, {
      size: 11, align: 'center', fill: '#7a1e28', stroke: '#ffb020', color: '#fff3d6', h: 20, padX: 5,
    });
  } else {
    drawPill(ctx, 'UNSEEN', e.x + e.w / 2, e.y + e.h - 38, {
      size: 10.5, align: 'center', fill: '#0b5e44', stroke: '#b8ffd9', color: '#eafff5', h: 19, padX: 5,
    });
  }
}

function drawCover(ctx, c, time) {
  const def = COVER_KINDS[c.kind];
  ctx.save();
  if (c.kind === 'trunk') {
    fillRoundRect(ctx, c.x, c.y, c.w, c.h, 6, '#8b4a22', '#f2bf5e', 2.5);
    fillRoundRect(ctx, c.x + 3, c.y + 3, c.w - 6, c.h * 0.42, 4, '#a96535', 'rgba(255,215,122,0.55)', 1.2);
    ctx.fillStyle = '#f2bf5e';
    ctx.fillRect(c.x + 9, c.y + 2, 6, c.h - 4);
    ctx.fillRect(c.x + c.w - 15, c.y + 2, 6, c.h - 4);
    fillRoundRect(ctx, c.x + c.w / 2 - 7, c.y + c.h * 0.42, 14, 8, 2, '#4a2a14', '#ffd77a', 1.5);
    ctx.fillStyle = '#ffd77a';
    ctx.beginPath(); ctx.arc(c.x + 7, c.y + 7, 2, 0, Math.PI * 2); ctx.arc(c.x + c.w - 7, c.y + c.h - 7, 2, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'hamper') {
    fillRoundRect(ctx, c.x, c.y, c.w, c.h, 9, '#e6d2a2', '#b07a3a', 2.5);
    ctx.save();
    roundRectPath(ctx, c.x + 2, c.y + 2, c.w - 4, c.h - 4, 8);
    ctx.clip();
    ctx.strokeStyle = 'rgba(150, 100, 45, 0.55)';
    ctx.lineWidth = 1.4;
    for (let d = -c.h; d < c.w + c.h; d += 7) {
      ctx.beginPath(); ctx.moveTo(c.x + d, c.y); ctx.lineTo(c.x + d + c.h, c.y + c.h); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(c.x + d + c.h, c.y); ctx.lineTo(c.x + d, c.y + c.h); ctx.stroke();
    }
    ctx.restore();
    fillRoundRect(ctx, c.x + 3, c.y + 3, c.w - 6, 8, 4, '#f5e7c2', '#b07a3a', 1.5);
    ctx.strokeStyle = '#b07a3a';
    ctx.lineWidth = 2.5;
    ctx.beginPath(); ctx.arc(c.x + c.w / 2, c.y + 4, 7, Math.PI, 0); ctx.stroke();
  } else if (c.kind === 'curtain') {
    const sway = Math.sin(time * 2 + c.x) * 1.5;
    ctx.beginPath();
    ctx.moveTo(c.x + 2, c.y);
    ctx.lineTo(c.x + c.w - 2, c.y);
    ctx.quadraticCurveTo(c.x + c.w + 3, c.y + c.h / 2, c.x + c.w - 3 + sway, c.y + c.h);
    ctx.lineTo(c.x + 3 + sway, c.y + c.h);
    ctx.quadraticCurveTo(c.x - 3, c.y + c.h / 2, c.x + 2, c.y);
    ctx.closePath();
    ctx.fillStyle = '#b52d63';
    ctx.fill();
    ctx.lineWidth = 2.5;
    ctx.strokeStyle = '#ffd77a';
    ctx.stroke();
    ctx.strokeStyle = 'rgba(255, 215, 122, 0.55)';
    ctx.lineWidth = 1.5;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath();
      ctx.moveTo(c.x + (c.w * i) / 3, c.y + 4);
      ctx.quadraticCurveTo(c.x + (c.w * i) / 3 + sway, c.y + c.h / 2, c.x + (c.w * i) / 3, c.y + c.h - 4);
      ctx.stroke();
    }
    ctx.fillStyle = '#ffd77a';
    ctx.fillRect(c.x - 2, c.y - 2, c.w + 4, 4);
    ctx.beginPath(); ctx.arc(c.x + 4, c.y + c.h - 4, 3, 0, Math.PI * 2); ctx.arc(c.x + c.w - 4, c.y + c.h - 4, 3, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'cage') {
    fillRoundRect(ctx, c.x, c.y, c.w, c.h, 4, '#3f5a74', '#d7e6f2', 2.5);
    fillRoundRect(ctx, c.x + 4, c.y + 4, c.w - 8, c.h - 8, 2, '#587896', 'rgba(215,230,242,0.6)', 1.2);
    ctx.strokeStyle = '#e8f2fa';
    ctx.lineWidth = 2.2;
    for (let i = 1; i <= 2; i++) {
      ctx.beginPath(); ctx.moveTo(c.x + (c.w * i) / 3, c.y + 4); ctx.lineTo(c.x + (c.w * i) / 3, c.y + c.h - 4); ctx.stroke();
    }
    ctx.beginPath(); ctx.moveTo(c.x + 5, c.y + 5); ctx.lineTo(c.x + c.w - 5, c.y + c.h - 5); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(c.x + c.w - 5, c.y + 5); ctx.lineTo(c.x + 5, c.y + c.h - 5); ctx.stroke();
    ctx.fillStyle = '#f2bf5e';
    ctx.beginPath(); ctx.arc(c.x + 6, c.y + 6, 2.2, 0, Math.PI * 2); ctx.arc(c.x + c.w - 6, c.y + 6, 2.2, 0, Math.PI * 2); ctx.fill();
  } else if (c.kind === 'pile') {
    fillRoundRect(ctx, c.x + 2, c.y + c.h * 0.42, c.w * 0.62, c.h * 0.56, 5, '#2f9a8f', '#ffd77a', 2.2);
    fillRoundRect(ctx, c.x + c.w * 0.34, c.y + 1, c.w * 0.62, c.h * 0.55, 5, '#c96a21', '#fff3d6', 2.2);
    fillRoundRect(ctx, c.x + c.w * 0.16, c.y + c.h * 0.22, c.w * 0.5, c.h * 0.46, 5, '#7a4fa8', '#ffd77a', 2);
    ctx.fillStyle = '#ffd77a';
    ctx.fillRect(c.x + c.w * 0.4, c.y + 3, 4, c.h * 0.48);
    ctx.fillRect(c.x + c.w * 0.58, c.y + c.h * 0.46, 4, c.h * 0.48);
    ctx.strokeStyle = '#2a1a2e';
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.arc(c.x + c.w * 0.64, c.y + 4, 5, Math.PI, 0); ctx.stroke();
  }
  ctx.restore();
}

function drawLoot(ctx, state, time) {
  for (const l of state.loot) {
    if (l.taken) continue;
    const kind = LOOT_KINDS[l.kind];
    const pulse = 0.5 + 0.5 * Math.sin(time * 4 + l.x);
    ctx.save();
    ctx.beginPath();
    ctx.arc(l.x, l.y, 22 + pulse * 3, 0, Math.PI * 2);
    ctx.fillStyle = hexToRgba(kind.color, 0.22);
    ctx.fill();
    ctx.lineWidth = 2;
    ctx.strokeStyle = hexToRgba(kind.color, 0.85);
    ctx.stroke();
    ctx.restore();
    drawLootIcon(ctx, l.kind, l.x, l.y, 22);
    drawPill(ctx, `$${kind.value}`, l.x, l.y + 17, {
      size: 11, align: 'center', fill: 'rgba(20,14,34,0.92)', stroke: kind.color, color: '#fff3d6', h: 19, padX: 6,
    });
  }
}

function drawLures(ctx, state, time) {
  for (const l of state.lures) {
    if (!l.landed) {
      ctx.save();
      ctx.translate(l.x, l.y);
      ctx.rotate(time * 9);
      ctx.fillStyle = '#ffd24a';
      ctx.beginPath(); ctx.arc(0, 0, 6, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = '#8a5a00'; ctx.lineWidth = 2; ctx.stroke();
      ctx.restore();
      continue;
    }
    const pulse = 0.5 + 0.5 * Math.sin(time * 6);
    ctx.save();
    ctx.beginPath();
    ctx.arc(l.x, l.y, 44 + pulse * 4, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255, 210, 74, 0.10)';
    ctx.fill();
    ctx.setLineDash([6, 4]);
    ctx.lineWidth = 2.2;
    ctx.strokeStyle = '#ffd24a';
    ctx.stroke();
    ctx.restore();
    drawToolIcon(ctx, 'lure', l.x, l.y, 24);
    drawPill(ctx, `LURE ${Math.max(0, l.life).toFixed(1)}s`, l.x, l.y - 27, {
      size: 11, align: 'center', fill: 'rgba(50, 34, 12, 0.94)', stroke: '#ffd24a', color: '#fff3d6', h: 20, padX: 7,
    });
  }
}

function drawSmokes(ctx, state) {
  for (const s of state.smokes) {
    if (!s.landed) {
      ctx.beginPath();
      ctx.arc(s.x, s.y, 7, 0, Math.PI * 2);
      ctx.fillStyle = '#cfd8e3';
      ctx.fill();
      continue;
    }
    const alpha = Math.min(1, s.life / 0.8) * 0.72;
    ctx.save();
    ctx.globalAlpha = alpha;
    const blobs = [[0, 0, 1], [-0.45, -0.2, 0.72], [0.45, 0.15, 0.7], [-0.2, 0.45, 0.66], [0.25, -0.45, 0.62]];
    for (const [ox, oy, k] of blobs) {
      ctx.beginPath();
      ctx.arc(s.x + ox * s.radius, s.y + oy * s.radius, s.radius * k, 0, Math.PI * 2);
      ctx.fillStyle = '#b8c6cf';
      ctx.fill();
    }
    ctx.globalAlpha = alpha * 0.7;
    ctx.strokeStyle = '#eef5f7';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.arc(s.x, s.y, s.radius * 0.72, 0.2, 2.4);
    ctx.stroke();
    ctx.restore();
    drawPill(ctx, `SMOKE ${s.radius}px`, s.x, s.y - s.radius - 10, {
      size: 10.5, align: 'center', fill: 'rgba(24, 34, 42, 0.92)', stroke: '#cfd8e3', color: '#eef5f7', h: 19, padX: 6,
    });
  }
}

function drawNoiseRings(ctx, state) {
  for (const ring of state.noiseRings) {
    const k = Math.max(0, ring.life / ring.maxLife);
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.4);
    ctx.beginPath();
    ctx.arc(ring.x, ring.y, ring.r, 0, Math.PI * 2);
    ctx.lineWidth = ring.kind === 'foot' ? 2.6 : 3.4;
    ctx.strokeStyle = ring.kind === 'bank' ? '#ffd24a' : ring.kind === 'lure' ? '#ff9ec4' : ring.masked ? '#7fe7ff' : '#ffffff';
    ctx.setLineDash(ring.masked ? [5, 4] : []);
    ctx.stroke();
    ctx.restore();
  }
}

function drawEffects(ctx, state) {
  for (const fx of state.effects) {
    const k = fx.life / fx.maxLife;
    const rise = (1 - k) * 20;
    ctx.save();
    ctx.globalAlpha = Math.min(1, k * 1.6);
    if (fx.type === 'win') {
      for (let i = 0; i < 10; i++) {
        const a = (i / 10) * Math.PI * 2 + state.time;
        drawStar(ctx, fx.x + Math.cos(a) * 42, fx.y + Math.sin(a) * 42, 7, 3, 5, i % 2 ? '#ffd24a' : '#38e08b');
      }
    }
    text(ctx, fx.text, fx.x, fx.y - 24 - rise, 14, fx.type === 'bank' ? '#ffd24a' : fx.type === 'win' ? '#b8ffd9' : '#fff3d6', {
      align: 'center', stroke: 'rgba(20,14,34,0.92)', strokeWidth: 4,
    });
    ctx.restore();
  }
}

function drawRouteArrow(ctx, state) {
  const p = state.player;
  const path = state.routeToExit;
  if (!path || path.length === 0) return;
  const pts = [{ x: p.x, y: p.y }, ...path];
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.lineCap = 'round';
  ctx.beginPath();
  pts.forEach((q, i) => { if (i === 0) ctx.moveTo(q.x, q.y); else ctx.lineTo(q.x, q.y); });
  ctx.strokeStyle = 'rgba(20, 14, 34, 0.55)';
  ctx.lineWidth = 11;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(255, 243, 214, 0.92)';
  ctx.lineWidth = 6.5;
  ctx.stroke();
  ctx.strokeStyle = 'rgba(242, 191, 94, 0.95)';
  ctx.lineWidth = 2.2;
  ctx.setLineDash([9, 9]);
  ctx.stroke();
  ctx.setLineDash([]);
  let carry = 16;
  for (let i = 1; i < pts.length; i++) {
    const a = pts[i - 1];
    const b = pts[i];
    const dx = b.x - a.x;
    const dy = b.y - a.y;
    const len = Math.hypot(dx, dy);
    if (len < 1e-3) continue;
    const ang = Math.atan2(dy, dx);
    let d = carry;
    while (d < len) {
      const x = a.x + (dx / len) * d;
      const y = a.y + (dy / len) * d;
      drawChevron(ctx, x, y, 10, ang, '#ffd24a', 'rgba(20,14,34,0.85)', 2);
      d += 34;
    }
    carry = Math.max(0, d - len);
  }
  ctx.restore();
}

export function drawBoard(ctx, state, time) {
  const level = state.level;
  const pal = level.palette;
  // Outer frame and textured surround.
  const v = boardView();
  ctx.save();
  ctx.shadowColor = 'rgba(0,0,0,0.55)';
  ctx.shadowBlur = 16;
  ctx.shadowOffsetY = 4;
  fillRoundRect(ctx, v.x - 3, v.y - 3, v.w + 6, v.h + 6, 6, pal.wall);
  ctx.restore();
  strokeRoundRect(ctx, v.x - 3, v.y - 3, v.w + 6, v.h + 6, 6, pal.trim, 2.5);

  withBoardTransform(ctx, () => {
    drawFloor(ctx, state);
    drawClatterZones(ctx, state);
    drawSafeShadows(ctx, state);
    drawPatrolRoutes(ctx, state);
    drawBank(ctx, state);
    drawWalls(ctx, state);
    drawExitGate(ctx, state);
    for (const c of level.covers) drawCover(ctx, c, time);
    drawClatterLabels(ctx, state);
    drawLoot(ctx, state, time);
    drawLures(ctx, state, time);
    drawSmokes(ctx, state);
    drawNoiseRings(ctx, state);
    drawRouteArrow(ctx, state);
    drawEffects(ctx, state);
  });
}
