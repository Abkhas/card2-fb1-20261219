// Take the four 1024x640 screenshots from the live game: node tools/shoot.mjs [port]
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile, writeFile, mkdir, stat } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';

const root = resolve('game');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.mjs': 'text/javascript', '.css': 'text/css', '.json': 'application/json' };
const port = Number(process.argv[2] || 0);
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
await new Promise((done, fail) => { server.once('error', fail); server.listen(port, '127.0.0.1', done); });
const bound = server.address().port;

await mkdir('screenshots', { recursive: true });
const browser = await chromium.launch({ channel: 'chrome' });
const page = await browser.newPage({ viewport: { width: 1024, height: 640 }, deviceScaleFactor: 1 });
const errors = [];
page.on('pageerror', (err) => errors.push(String(err)));
page.on('console', (msg) => { if (msg.type() === 'error') errors.push(msg.text()); });

const shots = [
  ['1-cover.jpg', 'cover'],
  ['2-search.jpg', 'search'],
  ['3-alarm.jpg', 'alarm'],
  ['4-title.jpg', 'title'],
];
for (const [name, shot] of shots) {
  await page.goto(`http://127.0.0.1:${bound}/?shot=${shot}&seed=3`, { waitUntil: 'load' });
  await page.waitForFunction('window.__shotReady === true', null, { timeout: 20000 });
  await page.waitForTimeout(180);
  let quality = 90;
  let buf = null;
  for (const q of [90, 86, 82, 78, 74, 70]) {
    buf = await page.screenshot({ type: 'jpeg', quality: q });
    quality = q;
    if (buf.length <= 262144) break;
  }
  await writeFile(`screenshots/${name}`, buf);
  const st = await stat(`screenshots/${name}`);
  console.log('shot', name, 'quality', quality, 'bytes', st.size, buf.length <= 262144 ? 'OK' : 'OVER-CAP');
}
if (errors.length) {
  console.log('PAGE ERRORS:\n' + errors.join('\n'));
  process.exitCode = 1;
} else {
  console.log('no page errors');
}
await browser.close();
server.close();
