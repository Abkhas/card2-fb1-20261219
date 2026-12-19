// Screenshot audit + contact sheets: verifies JPEG size/dimensions/hashes, measures board/header/rail
// luminance and cone colors in a real browser canvas, and writes 768/384/192px review sheets.
import { chromium } from 'playwright';
import { readFile, writeFile, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { LAYOUT, VIEW_W, VIEW_H, BANK, TOOLS } from '../game/src/config.js';
import { LEVELS } from '../game/src/levels.js';
import { COVER_KIND_LIST } from '../game/src/cover.js';
import { LOOT_KIND_LIST } from '../game/src/loot.js';
import { computeScale } from '../game/src/scale.js';

const files = ['1-cover.jpg', '2-search.jpg', '3-alarm.jpg', '4-title.jpg'];
const shots = ['cover', 'search', 'alarm', 'title'];

function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const marker = buf[i + 1];
    if (marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc) {
      return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    }
    const len = buf.readUInt16BE(i + 2);
    i += 2 + len;
  }
  return null;
}

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' · ' + detail : ''}`);
}

// Static layout and scale checks.
check('header <= 34px', LAYOUT.header.h <= 34, `${LAYOUT.header.h}px`);
check('board width >= 75%', LAYOUT.board.w >= VIEW_W * 0.75, `${LAYOUT.board.w}px = ${(LAYOUT.board.w / VIEW_W * 100).toFixed(1)}%`);
check('board height >= 62%', LAYOUT.board.h >= VIEW_H * 0.62, `${LAYOUT.board.h}px = ${(LAYOUT.board.h / VIEW_H * 100).toFixed(1)}%`);
check('rail width <= 132px', LAYOUT.rail.w <= 132, `${LAYOUT.rail.w}px`);
check('footer <= 40px', LAYOUT.footer.h <= 40, `${LAYOUT.footer.h}px`);
check('bank arithmetic', Math.floor(420 * BANK.safeShare) === 336 && BANK.holdTime === 2 && BANK.ringRadius === 100, `80% of 420 = 336, hold ${BANK.holdTime}s, ring ${BANK.ringRadius}px`);
check('tool prices', TOOLS.lure.price === 60 && TOOLS.smoke.price === 90, `lure $${TOOLS.lure.price} ×${TOOLS.lure.charges}, smoke $${TOOLS.smoke.price} ×${TOOLS.smoke.charges}`);
const scale = computeScale();
check('scale arithmetic', scale.rounds === 4 && scale.totalMedals === 12 && scale.wardens === 8 && scale.coverKinds === 5 && scale.coverObjects === 30 && scale.lootKinds === 3 && scale.lootItems === 12, scale.footer);
const kinds = new Set(LEVELS.flatMap((l) => l.covers.map((c) => c.kind)));
check('five cover kinds on maps', kinds.size === COVER_KIND_LIST.length && kinds.size === 5, [...kinds].join(','));
check('every round has >=5 covers', LEVELS.every((l) => l.covers.length >= 5), LEVELS.map((l) => l.covers.length).join('/'));
check('three loot kinds on maps', new Set(LEVELS.flatMap((l) => l.loot.map((x) => x.kind))).size === LOOT_KIND_LIST.length && LOOT_KIND_LIST.length === 3);
const wardenNames = LEVELS.flatMap((l) => l.wardens.map((w) => w.name));
check('eight named wardens', LEVELS.every((l) => l.wardens.length === 2) && wardenNames.length === 8 && new Set(wardenNames).size === 8 && wardenNames.every((n) => n && n.length >= 3), wardenNames.join(', '));

// Screenshot files, hashes, dimensions, bytes.
const buffers = [];
const hashes = new Set();
for (let i = 0; i < files.length; i++) {
  const p = `screenshots/${files[i]}`;
  let buf;
  try { buf = await readFile(p); } catch { check(`shot ${files[i]} exists`, false); continue; }
  buffers.push(buf);
  const st = await stat(p);
  const dim = jpegSize(buf);
  const hash = createHash('sha256').update(buf).digest('hex');
  hashes.add(hash);
  check(`shot ${files[i]} bytes <= 262144`, st.size <= 262144, `${st.size} bytes`);
  check(`shot ${files[i]} 1024x640`, dim && dim.w === 1024 && dim.h === 640, dim ? `${dim.w}x${dim.h}` : 'no SOF');
  console.log(`INFO ${files[i]} sha256 ${hash.slice(0, 16)}…`);
}
check('four distinct screenshot hashes', hashes.size === 4, `${hashes.size} unique`);

// Pixel analysis in Chrome.
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1100, height: 800 } });
const dataUrls = buffers.map((b) => `data:image/jpeg;base64,${b.toString('base64')}`);
await page.setContent('<canvas id="c" width="1024" height="640"></canvas>');
const stats = [];
for (let i = 0; i < dataUrls.length; i++) {
  const st = await page.evaluate(async ({ url, regions }) => {
    const img = new Image();
    img.src = url;
    await img.decode();
    const c = document.getElementById('c');
    const ctx = c.getContext('2d', { willReadFrequently: true });
    ctx.clearRect(0, 0, 1024, 640);
    ctx.drawImage(img, 0, 0, 1024, 640);
    const data = ctx.getImageData(0, 0, 1024, 640).data;
    const region = (r) => {
      let sum = 0, sum2 = 0, n = 0, red = 0, amber = 0, green = 0, white = 0, dark = 0;
      for (let y = r.y; y < r.y + r.h; y++) {
        for (let x = r.x; x < r.x + r.w; x++) {
          const k = (y * 1024 + x) * 4;
          const R = data[k], G = data[k + 1], B = data[k + 2];
          const lum = 0.2126 * R + 0.7152 * G + 0.0722 * B;
          sum += lum; sum2 += lum * lum; n += 1;
          if (R > 180 && G < 115 && B < 115) red += 1;
          if (R > 195 && G > 110 && G < 205 && B < 105) amber += 1;
          if (G > 140 && R < 110 && B < 160) green += 1;
          if (R > 225 && G > 225 && B > 215) white += 1;
          if (R < 55 && G < 55 && B < 55) dark += 1;
        }
      }
      const mean = sum / n;
      return { mean, std: Math.sqrt(Math.max(0, sum2 / n - mean * mean)), red, amber, green, white, dark, n };
    };
    return {
      board: region(regions.board),
      header: region(regions.header),
      rail: region(regions.rail),
      footer: region(regions.footer),
    };
  }, {
    url: dataUrls[i],
    regions: {
      board: { x: LAYOUT.board.x, y: LAYOUT.board.y, w: LAYOUT.board.w, h: LAYOUT.board.h },
      header: { x: 0, y: 0, w: 1024, h: 34 },
      rail: { x: LAYOUT.rail.x, y: LAYOUT.rail.y, w: LAYOUT.rail.w, h: LAYOUT.rail.h },
      footer: { x: 0, y: LAYOUT.footer.y, w: 1024, h: LAYOUT.footer.h },
    },
  });
  stats.push(st);
  const b = st.board;
  console.log(`INFO ${files[i]} board mean ${b.mean.toFixed(1)} std ${b.std.toFixed(1)} red ${b.red} amber ${b.amber} green ${b.green} white ${b.white} dark ${b.dark}`);
  if (shots[i] !== 'title') {
    check(`shot ${files[i]} bright board`, b.mean > 105 && b.std > 22, `mean ${b.mean.toFixed(1)} std ${b.std.toFixed(1)}`);
    if (shots[i] !== 'alarm') check(`shot ${files[i]} green exit visible`, b.green > 900, `${b.green} green px`);
    check(`shot ${files[i]} amber cones visible`, b.amber > 1200, `${b.amber} amber px`);
  }
}
check('alarm shot has red hunt cone', stats[2].board.red > 5000, `${stats[2].board.red} red px`);
check('cover shot has near-miss red plate', stats[0].header.dark > 0 && stats[0].board.dark > 5000, `${stats[0].board.dark} dark px`);
check('title shot dark night backdrop', stats[3].board.mean < 90, `mean ${stats[3].board.mean.toFixed(1)}`);

// Contact sheets at 768, 384 and 192 pixels wide.
for (const width of [768, 384, 192]) {
  const gap = width >= 700 ? 14 : 8;
  const cellW = Math.floor((width - gap * 3) / 2);
  const cellH = Math.round(cellW * 640 / 1024);
  const labelSize = width >= 700 ? 14 : width >= 380 ? 10 : 7;
  const html = `<!doctype html><html><body style="margin:0;padding:${gap}px;background:#1b1330;font-family:Arial,sans-serif">
    <div style="display:grid;grid-template-columns:${cellW}px ${cellW}px;gap:${gap}px">
      ${dataUrls.map((u, i) => `<div><img src="${u}" style="width:${cellW}px;height:${cellH}px;display:block;border-radius:4px"><div style="color:#ffd77a;font-size:${labelSize}px;font-weight:bold;padding:${Math.max(2, Math.round(gap / 3))}px 2px">${i + 1}. ${shots[i]}</div></div>`).join('')}
    </div></body></html>`;
  await page.setViewportSize({ width, height: 400 });
  await page.setContent(html);
  await page.waitForTimeout(120);
  const out = `tools/sheet-${width}.png`;
  await page.screenshot({ path: out, fullPage: true });
  console.log(`INFO wrote ${out}`);
}
await browser.close();
console.log(`EYECHK ${failures === 0 ? 'PASS' : 'FAIL'} · failures ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
