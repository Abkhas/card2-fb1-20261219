// Real browser playtest with trusted keyboard/mouse input: title click, move/sneak, tools, rail and
// NEXT MOVE clicks, hold-F bank, caught + paid recovery, then a keyboard-driven win on Round 2.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
import { PLAYER, SCREEN } from '../game/src/config.js';
import { titleStartRect, railToolRect, nextMoveCardRect } from '../game/src/layout.js';
import { findGridPath } from '../game/src/navigation.js';
import { isSpotSafe, isSpotSightSafe, advancePath, nearestWardenDist } from '../game/src/bot.js';
import { escapeCandidates } from '../game/src/botPath.js';
import { playerHiddenInCurtain } from '../game/src/vision.js';

const root = resolve('game');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, normalize(path)));
  if (!file.startsWith(root)) { res.writeHead(403).end(); return; }
  try {
    const data = await readFile(file);
    res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' });
    res.end(data);
  } catch { res.writeHead(404).end(); }
});
await new Promise((done, fail) => { server.once('error', fail); server.listen(0, '127.0.0.1', done); });
const port = server.address().port;

let failures = 0;
function check(label, ok, detail = '') {
  if (!ok) failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'} ${label}${detail ? ' · ' + detail : ''}`);
}

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });

const getState = () => page.evaluate(() => {
  const s = window.__freight.getState();
  return {
    screen: s.screen, roundIndex: s.roundIndex, time: s.time, luresLeft: s.luresLeft, smokesLeft: s.smokesLeft,
    lures: s.lures, smokes: s.smokes, banked: s.player.banked, carryValue: s.player.carryValue,
    carryCount: s.player.carryCount, x: s.player.x, y: s.player.y, sneaking: s.player.sneaking,
    noise: s.player.noiseInfo, caughtInfo: s.caughtInfo, result: s.result, alarm: s.alarm,
    stats: s.stats, nextMoves: s.nextMoves,
  };
});

await page.goto(`http://127.0.0.1:${port}/`, { waitUntil: 'load' });
await page.waitForFunction('window.__freight && window.__freight.getState().screen === "title"');
await page.waitForFunction('window.__freight.getState().ui.hitRects.length > 0');
await page.waitForTimeout(120);

// 1. Real mouse click on the title start button.
const sr = titleStartRect();
await page.mouse.click(sr.x + sr.w / 2, sr.y + sr.h / 2);
await page.waitForFunction('window.__freight.getState().screen === "play"');
let st = await getState();
check('title click starts round 1', st.screen === 'play' && st.roundIndex === 0, `round ${st.roundIndex + 1}`);

// 2. Real keyboard movement and sneak.
const x0 = st.x;
await page.keyboard.down('d');
await page.waitForTimeout(420);
await page.keyboard.up('d');
st = await getState();
check('D key moves right', st.x > x0 + 20, `x ${x0.toFixed(1)} -> ${st.x.toFixed(1)}`);
await page.keyboard.down('Space');
await page.keyboard.down('d');
await page.waitForTimeout(220);
st = await getState();
const sneakHeld = st.sneaking === true;
const sneakNoise = st.noise && st.noise.mode === 'sneak' ? st.noise.radius : 999;
await page.keyboard.up('d');
await page.keyboard.up('Space');
check('Space+D sneaks quieter', sneakHeld && sneakNoise < 30, `sneaking ${sneakHeld}, noise ${sneakNoise}px`);

// 3. Keyboard tools Q/E.
await page.keyboard.press('q');
await page.waitForTimeout(120);
st = await getState();
check('Q throws lure $60', st.luresLeft === 2 && st.lures.length === 1, `left ${st.luresLeft}`);
await page.waitForTimeout(450);
st = await getState();
check('lure lands and ticks', st.lures.length === 1 && st.lures[0].landed === true, `life ${st.lures[0] ? st.lures[0].life.toFixed(1) : 0}s`);
await page.keyboard.press('e');
await page.waitForTimeout(500);
st = await getState();
check('E throws smoke $90', st.smokesLeft === 1 && st.smokes.length === 1 && st.smokes[0].landed === true, `left ${st.smokesLeft}`);

// 4. Real mouse clicks on rail tool button and NEXT MOVE card 2.
await page.waitForFunction('window.__freight.getState().ui.hitRects.some(r => r.action === "tool" && r.arg === "lure")');
const lr = railToolRect('lure');
await page.mouse.click(lr.x + lr.w / 2, lr.y + lr.h / 2);
await page.waitForTimeout(150);
st = await getState();
check('rail lure click throws', st.luresLeft === 1, `left ${st.luresLeft}`);
await page.waitForFunction('window.__freight.getState().ui.hitRects.some(r => r.action === "nextMove" && r.arg === 2)');
const card2 = nextMoveCardRect(2);
await page.mouse.click(card2.x + card2.w / 2, card2.y + card2.h / 2);
await page.waitForTimeout(150);
st = await getState();
check('NEXT MOVE card 2 click throws lure', st.luresLeft === 0, `left ${st.luresLeft}`);

// 5. R restarts the round.
await page.keyboard.press('r');
await page.waitForTimeout(150);
st = await getState();
check('R restarts round', st.screen === 'play' && st.luresLeft === 3 && st.smokesLeft === 2 && st.time < 1, `t ${st.time.toFixed(2)}s`);

// 6. Hold-F bank: stage thief in bank ring carrying the $420 jewel, wardens parked far away.
await page.evaluate(() => {
  const s = window.__freight.getState();
  const b = s.level.bank;
  s.player.x = b.x;
  s.player.y = b.y + 20;
  s.player.carry = [{ id: 'l1-jewel', kind: 'jewel', name: 'JEWEL CASE', value: 420, noise: 14, slow: 0.06 }];
  s.player.carryCount = 1;
  s.player.carryValue = 420;
  const l = s.loot.find((x) => x.id === 'l1-jewel');
  if (l) { l.taken = true; l.banked = false; }
  s.wardens.forEach((w, i) => {
    w.x = 60 + i * 30; w.y = 340; w.facing = Math.PI; w.state = 'PATROL';
    w.suspicion = 0; w.coolingFrom = 0; w.canSee = false; w.pauseTimer = 0.5;
  });
  window.__freight.refreshDerived(s, true);
});
await page.keyboard.down('f');
await page.waitForTimeout(2300);
await page.keyboard.up('f');
st = await getState();
check('hold F banks 80% safely', st.banked === 336 && st.carryValue === 0 && st.stats.bankFees === 84, `banked $${st.banked}, fee $${st.stats.bankFees}`);

// 7. Caught and paid recovery via real Space key.
await page.evaluate(() => {
  const s = window.__freight.getState();
  s.player.x = 100; s.player.y = 200; s.player.facing = 0;
  s.player.carry = [{ id: 'l1-jewel', kind: 'jewel', name: 'JEWEL CASE', value: 420, noise: 14, slow: 0.06 }];
  s.player.carryCount = 1; s.player.carryValue = 420;
  const l = s.loot.find((x) => x.id === 'l1-jewel');
  if (l) { l.taken = true; l.banked = false; }
  const w = s.wardens[0];
  w.x = 135; w.y = 200; w.facing = Math.PI; w.state = 'HUNT'; w.suspicion = 100;
  w.huntTimer = 3.0; w.catchHold = 0; w.canSee = true; w.lastSeen = { x: 100, y: 200 };
  w.path = null; w.pathTarget = null;
  window.__freight.refreshDerived(s, true);
});
await page.waitForFunction('window.__freight.getState().screen === "caught"', null, { timeout: 6000 });
st = await getState();
check('HUNT catches thief and drops carried loot', st.screen === 'caught' && st.caughtInfo.lostCarried === 420 && st.caughtInfo.bankedKept === 336, `lost $${st.caughtInfo.lostCarried}, kept $${st.caughtInfo.bankedKept}`);
await page.keyboard.press('Space');
await page.waitForFunction('window.__freight.getState().screen === "play"', null, { timeout: 4000 });
st = await getState();
check('Space pays $120 recovery and keeps banked', st.screen === 'play' && st.banked === 216 && st.carryValue === 0 && st.stats.recoveries === 1 && st.alarm.level === 1, `banked $${st.banked}, alarm ${st.alarm.level}`);

// 8. Keyboard-driven win on Round 2 (Dining Car) using live state + trusted key events.
await page.evaluate(() => {
  window.__freight.setState(window.__freight.createRound(1));
});
await page.waitForTimeout(120);
const order = ['l2-flask', 'l2-jewel', 'l2-bonds'];
const held = new Set();
async function setKeys(desired) {
  for (const k of [...held]) {
    if (!desired.has(k)) { await page.keyboard.up(k); held.delete(k); }
  }
  for (const k of desired) {
    if (!held.has(k)) { await page.keyboard.down(k); held.add(k); }
  }
}
function carrySlow(player) {
  return Math.max(0.7, 1 - player.carry.reduce((sum, item) => sum + (item.slow || 0), 0));
}
const snapState = () => page.evaluate(() => {
  const s = window.__freight.getState();
  return JSON.parse(JSON.stringify({
    screen: s.screen, time: s.time, level: s.level, loot: s.loot, wardens: s.wardens, player: s.player,
    smokes: s.smokes, lures: s.lures, alarm: s.alarm, stats: s.stats, result: s.result,
  }));
});
let path = [];
let pathTarget = null;
let pathAt = 0;
let escapePath = [];
let winSeen = false;
const started = Date.now();
let lastSnap = null;
while (Date.now() - started < 120000) {
  const snap = await snapState();
  lastSnap = snap;
  if (snap.screen === SCREEN.WON) { winSeen = true; break; }
  if (snap.screen !== SCREEN.PLAY) break;
  const p = snap.player;
  let target = null;
  let targetId = null;
  for (const id of order) {
    const l = snap.loot.find((x) => x.id === id && !x.taken);
    if (l) { target = { x: l.x, y: l.y }; targetId = id; break; }
  }
  if (!target) {
    const z = snap.level.exit.zone;
    target = { x: z.x + z.w / 2, y: z.y + z.h / 2 };
    targetId = 'exit';
  }
  if (targetId !== pathTarget || path.length === 0 || snap.time - pathAt > 0.5) {
    path = findGridPath(snap.level, p.x, p.y, target.x, target.y);
    if (path.length === 0) path = [{ x: target.x, y: target.y }];
    pathTarget = targetId;
    pathAt = snap.time;
  }
  advancePath(snap, path, p);
  const nearW = nearestWardenDist(snap, p.x, p.y);
  const curSusp = snap.wardens.reduce((m, w) => Math.max(m, w.state === 'HUNT' ? 100 : w.suspicion), 0);
  const hidden = playerHiddenInCurtain(snap.level, p);
  const sneak = nearW < 110 || curSusp > 0;
  const curSightSafe = hidden || isSpotSightSafe(snap, p.x, p.y, 1.2, true);
  let intent = { moveX: 0, moveY: 0, sneak: true };
  if (!curSightSafe) {
    if (escapePath.length === 0) {
      const cands = escapeCandidates(snap.level, p.x, p.y, 6);
      for (const c of cands) {
        if (isSpotSafe(snap, c.x, c.y, 1.2, true, 'sneak')) {
          escapePath = findGridPath(snap.level, p.x, p.y, c.x, c.y);
          if (escapePath.length === 0) escapePath = [{ x: c.x, y: c.y }];
          break;
        }
      }
    }
    if (escapePath.length > 0) {
      advancePath(snap, escapePath, p);
      path = [];
      if (escapePath.length > 0) {
        const tp = escapePath[0];
        const dx = tp.x - p.x;
        const dy = tp.y - p.y;
        const d = Math.hypot(dx, dy);
        if (d > 1e-6) intent = { moveX: dx / d, moveY: dy / d, sneak: nearW < 85 };
      }
    }
  } else {
    escapePath = [];
    if (path.length > 0) {
      const tp = path[0];
      const dx = tp.x - p.x;
      const dy = tp.y - p.y;
      const d = Math.hypot(dx, dy);
      if (d > 1e-6) {
        const speed = (sneak ? PLAYER.speedSneak : PLAYER.speedWalk) * carrySlow(p);
        const step = Math.min(d, speed * 0.05);
        const cand = { x: p.x + (dx / d) * step, y: p.y + (dy / d) * step };
        if (isSpotSafe(snap, cand.x, cand.y, 0.9, sneak, sneak ? 'sneak' : 'walk')) {
          intent = { moveX: dx / d, moveY: dy / d, sneak };
        }
      }
    }
  }
  const desired = new Set();
  if (intent.moveX > 0.15) desired.add('d');
  if (intent.moveX < -0.15) desired.add('a');
  if (intent.moveY > 0.15) desired.add('s');
  if (intent.moveY < -0.15) desired.add('w');
  if (intent.sneak) desired.add('Space');
  await setKeys(desired);
  await page.waitForTimeout(35);
}
await setKeys(new Set());
if (!winSeen) {
  const s = lastSnap;
  console.log('INFO controller ended screen', s && s.screen, 'time', s && s.time && s.time.toFixed(1), 'loot', s && s.loot && s.loot.map((l) => `${l.id}:${l.taken ? 'T' : '-'}`).join(' '));
}
st = await getState();
check('keyboard-driven Round 2 win', st.screen === 'won' && st.result && st.result.payout === 860, st.result ? `payout $${st.result.payout}, time ${st.result.time.toFixed(1)}s, medal ${st.result.medal}, hunts ${st.result.hunts}, peak ${Math.round(st.result.peak)}%` : 'no result');
check('Round 2 win unseen gold', st.screen === 'won' && st.result && st.result.hunts === 0 && st.result.medal === 'gold', st.result ? `hunts ${st.result.hunts}, medal ${st.result.medal}` : 'no result');
if (st.screen === 'won') {
  await page.keyboard.press('Enter');
  await page.waitForTimeout(200);
  st = await getState();
  check('Enter advances to round 3', st.screen === 'play' && st.roundIndex === 2, `round ${st.roundIndex + 1}`);
}

check('no page errors', errors.length === 0, errors.join(' | '));
await browser.close();
server.close();
console.log(`PLAYTEST ${failures === 0 ? 'PASS' : 'FAIL'} · failures ${failures}`);
process.exitCode = failures === 0 ? 0 : 1;
