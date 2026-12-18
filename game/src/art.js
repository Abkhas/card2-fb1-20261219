// The painting: the harbour at dawn behind the table, the staircase lock at the left, the rival
// captains, and the lighthouse whose beam lights one suit. All of it is drawn with canvas calls,
// so every pixel is the game's own work.

import { PALETTE } from './config.js';
import { SUITS, suit } from './suits.js';

function rounded(ctx, x, y, w, h, r) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

/** A soft vertical wash. */
function wash(ctx, x, y, w, h, stops) {
  const grad = ctx.createLinearGradient(x, y, x, y + h);
  for (const [at, colour] of stops) grad.addColorStop(at, colour);
  ctx.fillStyle = grad;
  ctx.fillRect(x, y, w, h);
}

function gull(ctx, x, y, size, flap) {
  ctx.strokeStyle = 'rgba(255,252,246,0.92)';
  ctx.lineWidth = Math.max(1, size * 0.16);
  ctx.lineCap = 'round';
  ctx.beginPath();
  ctx.moveTo(x - size, y - size * 0.15 + flap);
  ctx.quadraticCurveTo(x - size * 0.4, y - size * 0.6, x, y);
  ctx.quadraticCurveTo(x + size * 0.4, y - size * 0.6, x + size, y - size * 0.15 + flap);
  ctx.stroke();
}

/** The staircase of lock gates on the far left: three stepped basins climbing to the town. */
function lockStair(ctx, w, h, time) {
  ctx.save();
  const baseY = h * 0.62;
  ctx.globalAlpha = 0.55;
  for (let step = 0; step < 4; step += 1) {
    const x = 8 + step * 46;
    const y = baseY - step * 26;
    ctx.fillStyle = step % 2 === 0 ? 'rgba(96,86,78,0.55)' : 'rgba(120,108,96,0.5)';
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + 120, y);
    ctx.lineTo(x + 104, y + 16);
    ctx.lineTo(x + 8, y + 16);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = 'rgba(150,178,186,0.55)';
    ctx.fillRect(x + 6, y + 14, 104, 6);
    ctx.strokeStyle = 'rgba(58,50,44,0.6)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(x + 10, y + 14);
    ctx.lineTo(x + 10, y + 46);
    ctx.stroke();
    const gleam = 0.25 + 0.2 * Math.sin(time * 0.8 + step);
    ctx.fillStyle = `rgba(255,240,214,${gleam})`;
    ctx.fillRect(x + 12, y + 22, 2, 18);
  }
  ctx.restore();
}

/** Town rooftops behind the lock. */
function rooftops(ctx, w, h) {
  ctx.save();
  ctx.globalAlpha = 0.42;
  ctx.fillStyle = '#8a6f66';
  let x = 150;
  let seed = 7;
  while (x < w * 0.72) {
    seed = (seed * 1103515245 + 12345) & 0x7fffffff;
    const width = 26 + (seed % 22);
    const height = 26 + (seed % 40);
    const top = h * 0.58 - height;
    ctx.beginPath();
    ctx.moveTo(x, top + 12);
    ctx.lineTo(x + width / 2, top);
    ctx.lineTo(x + width, top + 12);
    ctx.lineTo(x + width, h * 0.62);
    ctx.lineTo(x, h * 0.62);
    ctx.closePath();
    ctx.fill();
    x += width + 6 + (seed % 9);
  }
  ctx.restore();
}

/** The far headland with the lighthouse tower. */
function headland(ctx, w, h, time) {
  ctx.save();
  ctx.fillStyle = 'rgba(96,88,84,0.75)';
  ctx.beginPath();
  ctx.moveTo(w * 0.66, h * 0.62);
  ctx.quadraticCurveTo(w * 0.8, h * 0.48, w, h * 0.5);
  ctx.lineTo(w, h * 0.62);
  ctx.closePath();
  ctx.fill();
  const lx = w * 0.86;
  const ly = h * 0.5;
  ctx.fillStyle = '#e6d8c6';
  ctx.beginPath();
  ctx.moveTo(lx - 13, ly);
  ctx.lineTo(lx + 13, ly);
  ctx.lineTo(lx + 8, ly - 96);
  ctx.lineTo(lx - 8, ly - 96);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b5544a';
  ctx.fillRect(lx - 11, ly - 40, 22, 12);
  ctx.fillStyle = '#3b3a42';
  ctx.beginPath();
  ctx.moveTo(lx - 12, ly - 96);
  ctx.lineTo(lx + 12, ly - 96);
  ctx.lineTo(lx + 8, ly - 112);
  ctx.lineTo(lx - 8, ly - 112);
  ctx.closePath();
  ctx.fill();
  const glow = ctx.createRadialGradient(lx, ly - 100, 2, lx, ly - 100, 70);
  glow.addColorStop(0, `rgba(255,238,190,${0.75 + 0.15 * Math.sin(time * 1.6)})`);
  glow.addColorStop(1, 'rgba(255,220,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(lx - 80, ly - 180, 160, 160);
  ctx.fillStyle = '#ffe7a8';
  ctx.fillRect(lx - 5, ly - 104, 10, 10);
  ctx.restore();
}

function water(ctx, w, h, time) {
  wash(ctx, 0, h * 0.5, w, h * 0.3, [
    [0, 'rgba(150,214,220,0.95)'],
    [0.4, 'rgba(74,150,168,0.95)'],
    [1, 'rgba(44,104,124,0.96)'],
  ]);
  ctx.save();
  for (let i = 0; i < 26; i += 1) {
    const y = h * 0.62 + i * 4.2;
    const drift = Math.sin(time * 0.7 + i) * 8;
    ctx.fillStyle = i % 2 ? 'rgba(255,226,186,0.16)' : 'rgba(255,255,255,0.07)';
    ctx.fillRect((i * 97 + drift) % w, y, 40 + (i % 5) * 22, 1.4);
  }
  ctx.restore();
}

/** Wet quay stones with puddles that hold the dawn. */
function quay(ctx, w, h) {
  wash(ctx, 0, h * 0.76, w, h * 0.24, [
    [0, 'rgba(246,222,190,0.97)'],
    [1, 'rgba(214,184,150,0.98)'],
  ]);
  ctx.save();
  for (let row = 0; row < 3; row += 1) {
    for (let col = -1; col < 9; col += 1) {
      const x = col * 130 + (row % 2) * 46;
      const y = h * 0.78 + row * 16;
      ctx.fillStyle = `rgba(${240 - row * 12},${216 - row * 12},${188 - row * 12},0.7)`;
      ctx.fillRect(x + 2, y + 2, 122, 12);
      ctx.fillStyle = 'rgba(120,96,74,0.16)';
      ctx.fillRect(x + 2, y + 13, 122, 2);
    }
  }
  for (let i = 0; i < 5; i += 1) {
    const px = 60 + i * 220;
    const py = h * 0.88 + (i % 2) * 16;
    const grad = ctx.createRadialGradient(px, py, 2, px, py, 62);
    grad.addColorStop(0, 'rgba(255,240,208,0.85)');
    grad.addColorStop(1, 'rgba(255,240,208,0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(px, py, 66, 16, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The whole harbour, painted once per frame into a cache by the renderer. */
export function paintHarbour(ctx, w, h, time) {
  wash(ctx, 0, 0, w, h * 0.55, [
    [0, '#8fd2e6'],
    [0.3, '#ffe0b0'],
    [0.65, '#ffc78c'],
    [1, '#ffab63'],
  ]);
  const sunX = w * 0.2;
  const sunY = h * 0.34;
  const glow = ctx.createRadialGradient(sunX, sunY, 4, sunX, sunY, h * 0.5);
  glow.addColorStop(0, 'rgba(255,246,220,0.95)');
  glow.addColorStop(0.25, 'rgba(255,226,170,0.55)');
  glow.addColorStop(1, 'rgba(255,206,150,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, w, h);
  ctx.save();
  for (let i = 0; i < 4; i += 1) {
    const y = h * 0.08 + i * 22 + Math.sin(time * 0.25 + i) * 3;
    ctx.fillStyle = `rgba(255,248,236,${0.16 - i * 0.02})`;
    ctx.beginPath();
    ctx.ellipse(w * (0.3 + i * 0.16), y, 120 - i * 12, 12, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
  water(ctx, w, h, time);
  rooftops(ctx, w, h);
  lockStair(ctx, w, h, time);
  headland(ctx, w, h, time);
  quay(ctx, w, h);
  for (let i = 0; i < 7; i += 1) {
    const t = time * 0.5 + i * 1.7;
    const gx = ((t * 26 + i * 143) % (w + 120)) - 60;
    const gy = h * 0.16 + Math.sin(t * 0.9) * 16 + (i % 3) * 22;
    gull(ctx, gx, gy, 7 + (i % 3) * 2, Math.sin(t * 2.4) * 3);
  }
}

/** A captain, painted from a palette: shoulders, coat, head, hair and a hat. */
export function drawPortrait(ctx, x, y, w, h, rival, time = 0) {
  const p = rival.palette;
  ctx.save();
  rounded(ctx, x, y, w, h, 14);
  ctx.clip();
  const bg = ctx.createLinearGradient(x, y, x, y + h);
  bg.addColorStop(0, 'rgba(255,226,192,0.95)');
  bg.addColorStop(0.6, 'rgba(226,178,146,0.95)');
  bg.addColorStop(1, 'rgba(120,96,88,0.95)');
  ctx.fillStyle = bg;
  ctx.fillRect(x, y, w, h);
  // harbour glow behind her
  ctx.fillStyle = 'rgba(255,244,214,0.55)';
  ctx.beginPath();
  ctx.arc(x + w * 0.72, y + h * 0.24, w * 0.3, 0, Math.PI * 2);
  ctx.fill();
  ctx.fillStyle = 'rgba(58,84,96,0.35)';
  ctx.fillRect(x, y + h * 0.66, w, h * 0.34);
  const cx = x + w * 0.5;
  const headR = w * 0.21;
  const headY = y + h * 0.36;
  // coat
  ctx.fillStyle = p.coat;
  ctx.beginPath();
  ctx.moveTo(x - 4, y + h);
  ctx.quadraticCurveTo(cx - w * 0.46, y + h * 0.62, cx - w * 0.2, y + h * 0.56);
  ctx.lineTo(cx + w * 0.2, y + h * 0.56);
  ctx.quadraticCurveTo(cx + w * 0.46, y + h * 0.62, x + w + 4, y + h);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = p.trim;
  ctx.beginPath();
  ctx.moveTo(cx - w * 0.08, y + h * 0.57);
  ctx.lineTo(cx + w * 0.08, y + h * 0.57);
  ctx.lineTo(cx + w * 0.02, y + h);
  ctx.lineTo(cx - w * 0.02, y + h);
  ctx.closePath();
  ctx.fill();
  // neck and head
  ctx.fillStyle = p.skin;
  ctx.fillRect(cx - w * 0.07, y + h * 0.46, w * 0.14, h * 0.14);
  ctx.beginPath();
  ctx.ellipse(cx, headY, headR, headR * 1.16, 0, 0, Math.PI * 2);
  ctx.fill();
  // hair
  ctx.fillStyle = p.hair;
  ctx.beginPath();
  ctx.ellipse(cx, headY - headR * 0.42, headR * 1.06, headR * 0.8, 0, Math.PI, 0);
  ctx.fill();
  if (rival.palette.hat === 'kerchief' || rival.palette.hat === 'hood' || rival.palette.hat === 'veil') {
    ctx.beginPath();
    ctx.ellipse(cx, headY + headR * 0.55, headR * 1.05, headR * 0.95, 0, 0, Math.PI);
    ctx.fill();
  }
  // eyes
  const blink = Math.sin(time * 1.2) > 0.985 ? 0.25 : 1;
  ctx.fillStyle = '#2b1d18';
  ctx.beginPath();
  ctx.ellipse(cx - headR * 0.4, headY, headR * 0.11, headR * 0.16 * blink, 0, 0, Math.PI * 2);
  ctx.ellipse(cx + headR * 0.4, headY, headR * 0.11, headR * 0.16 * blink, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = 'rgba(60,36,30,0.7)';
  ctx.lineWidth = 1.6;
  ctx.beginPath();
  ctx.moveTo(cx - headR * 0.56, headY - headR * 0.26);
  ctx.lineTo(cx - headR * 0.22, headY - headR * 0.34);
  ctx.moveTo(cx + headR * 0.22, headY - headR * 0.34);
  ctx.lineTo(cx + headR * 0.56, headY - headR * 0.26);
  ctx.stroke();
  ctx.strokeStyle = 'rgba(122,64,52,0.85)';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(cx - headR * 0.2, headY + headR * 0.62);
  ctx.quadraticCurveTo(cx, headY + headR * 0.72, cx + headR * 0.2, headY + headR * 0.62);
  ctx.stroke();
  drawHat(ctx, cx, headY, headR, rival.palette.hat, p);
  // rim light
  ctx.strokeStyle = 'rgba(255,236,200,0.5)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.ellipse(cx + headR * 0.25, headY, headR * 0.95, headR * 1.12, 0, -Math.PI * 0.4, Math.PI * 0.25);
  ctx.stroke();
  ctx.restore();
  ctx.save();
  rounded(ctx, x, y, w, h, 14);
  ctx.strokeStyle = 'rgba(255,244,224,0.75)';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();
}

function drawHat(ctx, cx, headY, headR, hat, p) {
  ctx.save();
  if (hat === 'tricorn') {
    ctx.fillStyle = '#241a1c';
    ctx.beginPath();
    ctx.moveTo(cx - headR * 1.5, headY - headR * 0.7);
    ctx.quadraticCurveTo(cx, headY - headR * 2.0, cx + headR * 1.5, headY - headR * 0.7);
    ctx.quadraticCurveTo(cx, headY - headR * 1.15, cx - headR * 1.5, headY - headR * 0.7);
    ctx.fill();
    ctx.fillStyle = p.trim;
    ctx.fillRect(cx - headR * 0.9, headY - headR * 1.2, headR * 1.8, 3);
  } else if (hat === 'cap') {
    ctx.fillStyle = '#1f2b34';
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.75, headR * 1.1, headR * 0.62, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - headR * 1.2, headY - headR * 0.8, headR * 2.4, headR * 0.18);
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.arc(cx, headY - headR * 0.95, headR * 0.16, 0, Math.PI * 2);
    ctx.fill();
  } else if (hat === 'flatcap') {
    ctx.fillStyle = '#3c3a30';
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.68, headR * 1.15, headR * 0.52, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - headR * 1.15, headY - headR * 0.72, headR * 2.3, headR * 0.16);
  } else if (hat === 'kerchief') {
    ctx.fillStyle = p.trim;
    ctx.beginPath();
    ctx.moveTo(cx - headR * 1.15, headY - headR * 0.35);
    ctx.quadraticCurveTo(cx, headY - headR * 1.7, cx + headR * 1.15, headY - headR * 0.35);
    ctx.quadraticCurveTo(cx, headY - headR * 0.85, cx - headR * 1.15, headY - headR * 0.35);
    ctx.fill();
  } else if (hat === 'hood') {
    ctx.fillStyle = p.coat;
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.1, headR * 1.35, headR * 1.5, 0, Math.PI * 0.95, Math.PI * 2.05);
    ctx.fill();
    ctx.fillStyle = 'rgba(10,14,18,0.35)';
    ctx.beginPath();
    ctx.ellipse(cx, headY, headR * 1.0, headR * 1.1, 0, Math.PI * 0.9, Math.PI * 2.1);
    ctx.fill();
  } else if (hat === 'veil') {
    ctx.fillStyle = 'rgba(24,16,26,0.8)';
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.35, headR * 1.25, headR * 1.25, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - headR * 1.25, headY - headR * 0.35, headR * 2.5, headR * 1.0);
    ctx.clearRect(cx - headR * 0.95, headY - headR * 0.1, headR * 1.9, headR * 0.8);
  } else if (hat === 'helm') {
    ctx.fillStyle = '#6d747c';
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.2, headR * 1.15, headR * 1.2, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillRect(cx - headR * 1.15, headY - headR * 0.3, headR * 2.3, headR * 0.28);
    ctx.fillStyle = '#3c4249';
    ctx.fillRect(cx - headR * 0.1, headY - headR * 1.15, headR * 0.2, headR * 1.0);
  } else if (hat === 'lantern') {
    ctx.fillStyle = '#4a331c';
    ctx.beginPath();
    ctx.ellipse(cx, headY - headR * 0.8, headR * 1.05, headR * 0.55, 0, Math.PI, 0);
    ctx.fill();
    ctx.fillStyle = '#ffd98a';
    ctx.beginPath();
    ctx.arc(cx + headR * 0.85, headY - headR * 0.9, headR * 0.2, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

/** The lighthouse on the table: a brass model whose lamp holds the beacon suit. */
export function drawLighthouse(ctx, x, y, w, h, litSuit, time, powered) {
  const cx = x + w / 2;
  const baseY = y + h;
  ctx.save();
  // shadow
  ctx.fillStyle = 'rgba(40,32,26,0.3)';
  ctx.beginPath();
  ctx.ellipse(cx, baseY, w * 0.36, 10, 0, 0, Math.PI * 2);
  ctx.fill();
  // tower
  const towerTop = y + h * 0.28;
  const grad = ctx.createLinearGradient(cx - 30, 0, cx + 30, 0);
  grad.addColorStop(0, '#f3e6d2');
  grad.addColorStop(0.5, '#fffaf0');
  grad.addColorStop(1, '#d8c4ab');
  ctx.fillStyle = grad;
  ctx.beginPath();
  ctx.moveTo(cx - 34, baseY);
  ctx.lineTo(cx - 20, towerTop);
  ctx.lineTo(cx + 20, towerTop);
  ctx.lineTo(cx + 34, baseY);
  ctx.closePath();
  ctx.fill();
  ctx.fillStyle = '#b5544a';
  ctx.beginPath();
  ctx.moveTo(cx - 30, baseY - 22);
  ctx.lineTo(cx - 22, baseY - 44);
  ctx.lineTo(cx + 22, baseY - 44);
  ctx.lineTo(cx + 30, baseY - 22);
  ctx.closePath();
  ctx.fill();
  // gallery
  ctx.fillStyle = '#4a5a68';
  ctx.fillRect(cx - 26, towerTop - 6, 52, 8);
  // lamp room
  const lampY = towerTop - 26;
  ctx.fillStyle = 'rgba(255,247,220,0.95)';
  ctx.fillRect(cx - 16, lampY, 32, 22);
  ctx.strokeStyle = '#4a5a68';
  ctx.lineWidth = 2;
  ctx.strokeRect(cx - 16, lampY, 32, 22);
  ctx.fillStyle = '#4a5a68';
  ctx.beginPath();
  ctx.moveTo(cx - 20, lampY);
  ctx.lineTo(cx, lampY - 16);
  ctx.lineTo(cx + 20, lampY);
  ctx.closePath();
  ctx.fill();
  const colour = suit(litSuit).colour;
  const pulse = 0.55 + 0.35 * Math.sin(time * 2);
  const glow = ctx.createRadialGradient(cx, lampY + 11, 2, cx, lampY + 11, 60);
  glow.addColorStop(0, colour);
  glow.addColorStop(0.35, `${colour}66`);
  glow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.globalAlpha = pulse;
  ctx.fillStyle = glow;
  ctx.beginPath();
  ctx.arc(cx, lampY + 11, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.globalAlpha = 1;
  // the suit held in the lamp
  drawSuitIcon(ctx, litSuit, cx, lampY + 11, 11, '#fff8e6', colour);
  // the beam
  const angle = powered ? time * 0.55 : 0.6;
  const reach = 380;
  const spread = 0.13;
  for (const dir of [0, Math.PI]) {
    const a = angle + dir;
    const beam = ctx.createLinearGradient(cx, lampY + 11, cx + Math.cos(a) * reach, lampY + 11 + Math.sin(a) * reach);
    beam.addColorStop(0, `${colour}55`);
    beam.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = beam;
    ctx.beginPath();
    ctx.moveTo(cx, lampY + 11);
    ctx.lineTo(cx + Math.cos(a - spread) * reach, lampY + 11 + Math.sin(a - spread) * reach);
    ctx.lineTo(cx + Math.cos(a + spread) * reach, lampY + 11 + Math.sin(a + spread) * reach);
    ctx.closePath();
    ctx.fill();
  }
  ctx.restore();
  ctx.restore();
}

/** The five suit shapes, drawn by colour AND shape so neither alone has to carry it. */
export function drawSuitIcon(ctx, suitId, x, y, r, colour, back) {
  const s = suit(suitId);
  const fill = colour || s.colour;
  ctx.save();
  ctx.translate(x, y);
  if (back) {
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fillStyle = back;
    ctx.fill();
  }
  ctx.fillStyle = fill;
  ctx.strokeStyle = 'rgba(255,255,255,0.9)';
  ctx.lineWidth = Math.max(1, r * 0.16);
  if (s.shape === 'drop') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r * 0.95, -r * 0.15, 0, r * 0.95);
    ctx.quadraticCurveTo(-r * 0.95, -r * 0.15, 0, -r);
    ctx.fill();
    ctx.stroke();
  } else if (s.shape === 'tri') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.lineTo(r, r * 0.8);
    ctx.lineTo(-r, r * 0.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (s.shape === 'star') {
    ctx.beginPath();
    for (let i = 0; i < 10; i += 1) {
      const a = (Math.PI * 2 * i) / 10 - Math.PI / 2;
      const rad = i % 2 === 0 ? r : r * 0.45;
      ctx.lineTo(Math.cos(a) * rad, Math.sin(a) * rad);
    }
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  } else if (s.shape === 'leaf') {
    ctx.beginPath();
    ctx.moveTo(0, -r);
    ctx.quadraticCurveTo(r, 0, 0, r);
    ctx.quadraticCurveTo(-r, 0, 0, -r);
    ctx.fill();
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, -r * 0.7);
    ctx.lineTo(0, r * 0.7);
    ctx.stroke();
  } else {
    ctx.beginPath();
    ctx.rect(-r * 0.78, -r * 0.78, r * 1.56, r * 1.56);
    ctx.fill();
    ctx.stroke();
  }
  ctx.restore();
}

export { rounded };
