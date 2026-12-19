// Static audit of the Velvet Freight entry: modules/lines, maps, scale arithmetic, layout caps,
// screenshots, README badges, owner claim, license, entrypoint and no network references in game/.
import { readFile, readdir, stat } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { join, resolve } from 'node:path';
import { LAYOUT, VIEW_W, VIEW_H, BANK, TOOLS, SCREEN } from '../game/src/config.js';
import { LEVELS } from '../game/src/levels.js';
import { COVER_KIND_LIST } from '../game/src/cover.js';
import { LOOT_KIND_LIST } from '../game/src/loot.js';
import { WARDEN_KIND_LIST } from '../game/src/wardens.js';
import { MEDALS } from '../game/src/medals.js';
import { computeScale } from '../game/src/scale.js';
import { findGridPath } from '../game/src/navigation.js';
import { collidesAt } from '../game/src/collision.js';
import { PLAYER } from '../game/src/config.js';

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' · ' + detail : ''}`);
}

// Source size.
const srcDir = resolve('game/src');
const srcFiles = (await readdir(srcDir)).filter((f) => f.endsWith('.js')).sort();
let totalLines = 0;
const lineCounts = [];
for (const f of srcFiles) {
  const txt = await readFile(join(srcDir, f), 'utf8');
  const n = txt.split(/\r?\n/).length - (txt.endsWith('\n') ? 1 : 0);
  totalLines += n;
  lineCounts.push([f, n]);
}
check('30+ purpose-named modules', srcFiles.length >= 30, `${srcFiles.length} modules`);
check('3,000+ source lines', totalLines >= 3000, `${totalLines} lines`);
console.log('INFO modules ' + srcFiles.join(', '));
console.log('INFO largest ' + lineCounts.sort((a, b) => b[1] - a[1]).slice(0, 5).map(([f, n]) => `${f}:${n}`).join(', '));

// Maps.
check('four rounds', LEVELS.length === 4, LEVELS.map((l) => l.name).join(' / '));
let mapOk = true;
for (const l of LEVELS) {
  if (l.grid.length !== 22 || l.grid.some((row) => row.length !== 44)) mapOk = false;
  if (!l.start || !l.exit || !l.bank || l.loot.length !== 3 || l.wardens.length !== 2) mapOk = false;
  const floorAt = (x, y) => {
    const c = Math.floor(x / 20);
    const r = Math.floor(y / 20);
    return r >= 0 && r < 22 && c >= 0 && c < 44 && l.grid[r][c] !== '#';
  };
  if (!floorAt(l.start.x, l.start.y) || !floorAt(l.bank.x, l.bank.y)) mapOk = false;
  for (const lt of l.loot) if (!floorAt(lt.x, lt.y) || findGridPath(l, l.start.x, l.start.y, lt.x, lt.y).length === 0) mapOk = false;
  if (findGridPath(l, l.start.x, l.start.y, l.bank.x, l.bank.y).length === 0) mapOk = false;
  const z = l.exit.zone;
  if (findGridPath(l, l.start.x, l.start.y, z.x + z.w / 2, z.y + z.h / 2).length === 0) mapOk = false;
  for (const c of l.covers) if (!floorAt(c.x + c.w / 2, c.y + c.h / 2)) mapOk = false;
  for (const w of l.wardens) {
    for (let i = 0; i < w.waypoints.length; i++) {
      const a = w.waypoints[i];
      const b = w.waypoints[(i + 1) % w.waypoints.length];
      if (!floorAt(a.x, a.y)) mapOk = false;
      if (findGridPath(l, a.x, a.y, b.x, b.y).length === 0) mapOk = false;
    }
  }
}
check('maps valid: 44x22, reachable loot/bank/exit, covers and patrols on floor', mapOk);
check('warden kinds = 4', WARDEN_KIND_LIST.length === 4, WARDEN_KIND_LIST.map((k) => k.id).join(','));
check('cover kinds = 5', COVER_KIND_LIST.length === 5, COVER_KIND_LIST.map((k) => k.id).join(','));
check('loot kinds = 3', LOOT_KIND_LIST.length === 3, LOOT_KIND_LIST.map((k) => k.id).join(','));
check('medals = 3', MEDALS.length === 3, MEDALS.map((m) => m.id).join(','));
const scale = computeScale();
check('scale arithmetic', scale.rounds === 4 && scale.totalMedals === 12 && scale.wardens === 8 && scale.coverKinds === 5 && scale.coverObjects === 30 && scale.lootKinds === 3 && scale.lootItems === 12 && scale.parTotal === 380, scale.footer);

// Layout.
check('header <= 34px', LAYOUT.header.h <= 34, `${LAYOUT.header.h}px`);
check('board >= 75% width and >= 62% height', LAYOUT.board.w >= VIEW_W * 0.75 && LAYOUT.board.h >= VIEW_H * 0.62, `${LAYOUT.board.w}x${LAYOUT.board.h} = ${(LAYOUT.board.w / VIEW_W * 100).toFixed(1)}% x ${(LAYOUT.board.h / VIEW_H * 100).toFixed(1)}%`);
check('rail <= 132px', LAYOUT.rail.w <= 132, `${LAYOUT.rail.w}px`);
check('footer <= 40px', LAYOUT.footer.h <= 40, `${LAYOUT.footer.h}px`);
check('panels inside 1024x640', LAYOUT.rail.x + LAYOUT.rail.w <= VIEW_W && LAYOUT.footer.y + LAYOUT.footer.h <= VIEW_H && LAYOUT.nextMove.y + LAYOUT.nextMove.h <= LAYOUT.footer.y, `rail ends ${LAYOUT.rail.x + LAYOUT.rail.w}, footer ends ${LAYOUT.footer.y + LAYOUT.footer.h}`);
check('prices and bank arithmetic', Math.floor(420 * BANK.safeShare) === 336 && BANK.holdTime === 2 && BANK.ringRadius === 100 && TOOLS.lure.price === 60 && TOOLS.smoke.price === 90 && BANK.recoverCost === 120, `bank 80% of 420 = 336, hold 2.0s, ring 100px, lure 60x3, smoke 90x2, recover 120`);

// Screenshots.
const shotNames = ['1-cover.jpg', '2-search.jpg', '3-alarm.jpg', '4-title.jpg'];
const hashes = new Set();
let shotsOk = true;
function jpegSize(buf) {
  let i = 2;
  while (i < buf.length - 9) {
    if (buf[i] !== 0xff) { i += 1; continue; }
    const m = buf[i + 1];
    if (m >= 0xc0 && m <= 0xcf && m !== 0xc4 && m !== 0xc8 && m !== 0xcc) return { h: buf.readUInt16BE(i + 5), w: buf.readUInt16BE(i + 7) };
    i += 2 + buf.readUInt16BE(i + 2);
  }
  return null;
}
for (const name of shotNames) {
  try {
    const buf = await readFile(join('screenshots', name));
    const st = await stat(join('screenshots', name));
    const dim = jpegSize(buf);
    hashes.add(createHash('sha256').update(buf).digest('hex'));
    if (st.size > 262144 || !dim || dim.w !== 1024 || dim.h !== 640) shotsOk = false;
    console.log(`INFO ${name} ${st.size} bytes ${dim ? dim.w + 'x' + dim.h : '?'} ${createHash('sha256').update(buf).digest('hex').slice(0, 16)}…`);
  } catch {
    shotsOk = false;
  }
}
check('four 1024x640 JPEGs <= 262144 bytes', shotsOk);
check('four distinct screenshot hashes', hashes.size === 4, `${hashes.size} unique`);

// Repo files.
const readme = await readFile('README.md', 'utf8');
const badgeBase = 'https://make.fun/badge/best-stealth-game-20261216-1200';
const repoPath = 'Abkhas/card2-fb1-20261219';
check('README badge 1', readme.includes(`![make.fun best stealth game](${badgeBase}.svg)`), `${badgeBase}.svg`);
check('README badge 2', readme.includes(`![rank](${badgeBase}/${repoPath}/rank.svg)`), `rank.svg`);
check('README badge 3', readme.includes(`![reward](${badgeBase}/${repoPath}/reward.svg)`), `reward.svg`);
check('README links to make.fun', readme.includes('https://make.fun/bounty/best-stealth-game-20261216-1200') || readme.includes('https://make.fun/competitions/best-stealth-game-20261216-1200'));
const owner = JSON.parse(await readFile('.makefun/owner.json', 'utf8'));
check('owner claim file', owner.wallet === '44gd2f3CHvX3oAF9cqpGUojb8HMZi9eGncfm2t8sC6P3', owner.wallet);
const lic = await readFile('LICENSE', 'utf8');
check('MIT license', lic.startsWith('SPDX-License-Identifier: MIT') && lic.includes('MIT License'));
const mainTs = await readFile('main.ts', 'utf8');
check('main.ts entrypoint', mainTs.includes('buildDossier') && mainTs.includes("cpSync(join(here, 'game')") && mainTs.includes("MAKEFUN_OUTPUT_DIR"), `${mainTs.split(/\r?\n/).length} lines`);
const shotsJson = JSON.parse(await readFile('shots.json', 'utf8'));
check('shots.json lists four shots', Array.isArray(shotsJson) && shotsJson.length === 4 && shotsJson.every((s, i) => s.name === shotNames[i] && s.query.includes('shot=')), shotsJson.map((s) => s.name).join(','));
const pkg = JSON.parse(await readFile('package.json', 'utf8'));
check('package scripts', ['check', 'shoot', 'eyechk', 'playtest', 'audit'].every((k) => pkg.scripts && pkg.scripts[k]), Object.keys(pkg.scripts || {}).join(','));
const tools = (await readdir('tools')).sort();
check('final tools present', ['botcheck.mjs', 'shoot.mjs', 'eyechk.mjs', 'playtest.mjs', 'audit.mjs'].every((t) => tools.includes(t)), tools.filter((t) => t.endsWith('.mjs')).join(','));
check('no temporary tools left', !tools.some((t) => t.startsWith('_') && t.endsWith('.mjs')), tools.filter((t) => t.startsWith('_')).join(',') || 'none');

// No network references in game/.
const html = await readFile('game/index.html', 'utf8');
check('index.html has no network reference', !/https?:\/\//i.test(html) && !/<link[^>]+href="(?!data:)/i.test(html), 'data: only');
let netRefs = [];
for (const f of srcFiles) {
  const txt = await readFile(join(srcDir, f), 'utf8');
  const lines = txt.split(/\r?\n/);
  lines.forEach((line, i) => {
    if (/https?:\/\//i.test(line) && !line.trim().startsWith('//')) netRefs.push(`${f}:${i + 1}`);
  });
}
check('game modules have no network URL', netRefs.length === 0, netRefs.slice(0, 5).join(', ') || 'none');
const gameFiles = [];
async function walk(dir, rel = '') {
  for (const e of await readdir(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    const r = rel ? `${rel}/${e.name}` : e.name;
    if (e.isDirectory()) await walk(p, r);
    else gameFiles.push(r);
  }
}
await walk(resolve('game'));
let gameBytes = 0;
for (const f of gameFiles) gameBytes += (await stat(join('game', f))).size;
check('game/ within dossier caps', gameFiles.length <= 993 && gameBytes <= 50331648 && gameFiles.includes('index.html'), `${gameFiles.length} files, ${gameBytes} bytes`);

console.log(`AUDIT ${failures === 0 ? 'PASS' : 'FAIL'} · failures ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
