// Take the four screenshots from the running game: node tools/shoot.mjs [port]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('game');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const port = Number(process.argv[2] || 8099);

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
  } catch {
    res.writeHead(404).end();
  }
});
await new Promise((done, fail) => {
  server.once('error', fail);
  server.listen(port, '127.0.0.1', done);
});
const bound = server.address().port;

const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

const shots = [
  ['1-cover.jpg', 'cover'],
  ['2-title.jpg', 'title'],
  ['3-victory.jpg', 'victory'],
  ['4-defeat.jpg', 'defeat'],
];
for (const [name, shot] of shots) {
  await page.goto(`http://127.0.0.1:${bound}/?shot=${shot}&seed=3`, { waitUntil: 'load' });
  await page.waitForFunction('window.__shotReady === true', null, { timeout: 20000 });
  await page.waitForTimeout(300);
  await page.screenshot({ path: `screenshots/${name}`, type: 'jpeg', quality: 88 });
  console.log('shot', name);
}
if (errors.length) console.log('PAGE ERRORS:\n' + errors.join('\n'));
else console.log('no page errors');
await browser.close();
server.close();
