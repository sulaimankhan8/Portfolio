// node render-gu.js <scene> --draft   fast preview while designing (1000 px, half-size textures)
// node render-gu.js <scene> [size]    → out/<scene>.png (default 2400 px, supersampled; finish.py shrinks it)
const { chromium } = require('playwright'); const http = require('http'), fs = require('fs'), path = require('path');
const T = { '.html': 'text/html', '.js': 'text/javascript' };
const draft = process.argv.includes('--draft');
const [scene, size = draft ? 1000 : 2400] = process.argv.slice(2).filter((a) => a !== '--draft');
const srv = http.createServer((q, r) => { const f = path.join(__dirname, decodeURIComponent(q.url.split('?')[0])); if (!f.startsWith(__dirname) || !fs.existsSync(f)) { if (!q.url.includes('favicon')) console.log('404', q.url); return r.writeHead(404).end(); } r.writeHead(200, { 'Content-Type': T[path.extname(f)] || 'application/octet-stream' }); fs.createReadStream(f).pipe(r); });
srv.listen(0, '127.0.0.1', async () => {
  const t0 = Date.now(), b = await chromium.launch({ channel: 'chromium', args: ['--use-angle=d3d11', '--ignore-gpu-blocklist', '--enable-gpu'] }); let bad = 0;
  try {
    const p = await b.newPage({ viewport: { width: 800, height: 800 } });
    p.on('console', (m) => { if (['error', 'warning'].includes(m.type()) && !m.text().includes('404')) console.log(m.type(), m.text().slice(0, 600)); }); p.on('pageerror', (e) => { bad = 1; console.log('PAGEERR', e.stack); });
    await p.goto(`http://127.0.0.1:${srv.address().port}/gu.html?scene=${scene}&size=${size}${draft ? '&draft=1' : ''}`);
    const until = Date.now() + 300000; while (!bad && Date.now() < until && !(await p.evaluate(() => window.__done))) await new Promise((r) => setTimeout(r, 250));
    const d = bad ? null : await p.evaluate(() => window.__png); if (!d) throw new Error('no image produced');
    fs.mkdirSync(path.join(__dirname, 'out'), { recursive: true }); fs.writeFileSync(path.join(__dirname, 'out', scene + '.png'), Buffer.from(d.split(',')[1], 'base64')); console.log('ok', scene, ((Date.now() - t0) / 1000).toFixed(1) + 's');
  } catch (e) { bad = 1; console.log('FAILED', e.message); }
  await b.close(); srv.close(); process.exit(bad);
});
