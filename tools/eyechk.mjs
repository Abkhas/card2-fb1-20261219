// The judge's view: a contact sheet at 768 wide, then the same sheet at 384 and 192.
import { chromium } from 'playwright';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { extname, join, normalize, resolve } from 'node:path';
const root = resolve('.');
const mime = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.jpg': 'image/jpeg', '.png': 'image/png' };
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
const shots = ['screenshots/1-cover.jpg', 'screenshots/2-title.jpg', 'screenshots/3-victory.jpg', 'screenshots/4-defeat.jpg'];
for (const [w, name] of [[768, 'sheet-768.png'], [384, 'sheet-384.png'], [192, 'sheet-192.png']]) {
  const smallW = Math.round((w - 16) / 3);
  const smallH = Math.round(smallW * 0.625);
  await page.setViewportSize({ width: w, height: Math.round(w * 0.625) + smallH + 24 });
  await page.setContent(`<body style="margin:0;background:#111"><img src="http://127.0.0.1:${port}/${shots[0]}" style="width:100%;display:block"><div style="display:flex;gap:4px;padding:4px 0">${shots.slice(1).map(s => `<img src="http://127.0.0.1:${port}/${s}" style="width:calc((100% - 8px)/3)">`).join('')}</div></body>`);
  await page.waitForTimeout(400);
  await page.screenshot({ path: `tools/${name}` });
  console.log(name);
}
await browser.close(); server.close();
