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
await page.goto(`http://127.0.0.1:${port}/?seed=11`);
await page.waitForTimeout(600);
await page.screenshot({ path: 'tools/_warm.png' });
await page.keyboard.press('Space');
await page.waitForFunction("window.__tide.ui.screen === 'play'", null, { timeout: 8000 });
let guard = 0;
while (guard < 90) {
  const screen = await page.evaluate('window.__tide.ui.screen');
  if (screen !== 'play') break;
  const phase = await page.evaluate('window.__tide.state.phase');
  if (phase === 'play') {
    const rects = JSON.parse(await page.evaluate('JSON.stringify(window.__tide.ui.handRects)'));
    const pick = rects[rects.length - 1];
    await page.mouse.click(pick.x + pick.w / 2, pick.y + pick.h / 2);
    await page.waitForTimeout(70);
    await page.keyboard.press("a");
  }
  await page.keyboard.press('Space');
  await page.waitForTimeout(90);
  guard += 1;
  if (guard % 10 === 0) console.log(guard, await page.evaluate("JSON.stringify({p:window.__tide.state.phase,l:window.__tide.state.lanes.map(x=>[x.you.length,x.her.length]),sel:window.__tide.ui.selected,t:window.__tide.state.turn})"));
}
await page.waitForTimeout(900);
const screen = await page.evaluate('window.__tide.ui.screen');
const info = await page.evaluate('JSON.stringify({you: window.__tide.state.you.life, her: window.__tide.state.her.life, cause: window.__tide.state.cause})');
console.log('ended on', screen, info, errors.length ? errors.join('|') : 'no page errors');
await browser.close(); server.close();
