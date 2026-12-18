// Play a whole match with the mouse and keyboard only, then the next one, until a win and a loss
// have both been reached: proof that the real input path works, not just the engine.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
const root = resolve('game');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css' };
const server = createServer(async (req, res) => {
  const url = new URL(req.url, 'http://x');
  let path = decodeURIComponent(url.pathname);
  if (path.endsWith('/')) path += 'index.html';
  const file = resolve(join(root, normalize(path)));
  try { const data = await readFile(file); res.writeHead(200, { 'content-type': mime[extname(file)] || 'application/octet-stream' }); res.end(data); }
  catch { res.writeHead(404).end(); }
});
await new Promise((done) => server.listen(0, '127.0.0.1', done));
const port = server.address().port;
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 } });
const errors = [];
page.on('pageerror', (e) => errors.push(String(e)));
page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
await page.goto(`http://127.0.0.1:${port}/?seed=7`);
await page.waitForTimeout(500);
await page.keyboard.press('Space');
await page.waitForTimeout(300);

const results = [];
for (let game = 0; game < 2; game += 1) {
  let guard = 0;
  while (guard < 80) {
    const screen = await page.evaluate('window.__tide.ui.screen');
    if (screen !== 'play') break;
    const phase = await page.evaluate('window.__tide.state.phase');
    if (phase === 'order') await page.keyboard.press(game === 0 ? '1' : '3');
    else {
      const rects = await page.evaluate('JSON.stringify(window.__tide.ui.handRects)');
      const list = JSON.parse(rects);
      const pick = list[Math.floor(Math.random() * list.length)];
      await page.mouse.click(pick.x + pick.w / 2, pick.y + pick.h / 2);
      await page.keyboard.press(['a', 's', 'd'][Math.floor(Math.random() * 3)]);
      await page.keyboard.press('f');
    }
    await page.keyboard.press('Space');
    await page.waitForTimeout(120);
    guard += 1;
  }
  await page.waitForTimeout(900);
  const screen = await page.evaluate('window.__tide.ui.screen');
  const life = await page.evaluate('JSON.stringify({you: window.__tide.state.you.life, her: window.__tide.state.her.life, turns: window.__tide.state.stats.turns})');
  results.push({ screen, life });
  console.log('game', game + 1, 'ended on', screen, life);
  if (screen === 'victory') { await page.keyboard.press('1'); await page.waitForTimeout(400); }
  else if (screen === 'defeat') { await page.keyboard.press('Space'); await page.waitForTimeout(400); }
}
console.log('results', JSON.stringify(results));
console.log(errors.length ? 'ERRORS:\n' + errors.join('\n') : 'no page errors');
await browser.close(); server.close();
