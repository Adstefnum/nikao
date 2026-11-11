// Render assets/icon.svg into the app and Play Store images (headless Chrome over CDP).
//   CHROME=/path/to/chrome node scripts/icons.mjs
import { spawn } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const svg = readFileSync(join(root, 'assets/icon.svg'), 'utf8');
const chrome = process.env.CHROME ?? `${process.env.HOME}/.cache/puppeteer/chrome/mac-146.0.7680.31/chrome-mac-x64/Google Chrome for Testing.app/Contents/MacOS/Google Chrome for Testing`;
const page = (w, h, css) => `<html><body style="margin:0;overflow:hidden"><style>svg{display:block;width:${w}px;height:${h}px}${css}</style>${svg}</body></html>`;
const OUT = {
  'icon.png': [1024, 1024, page(1024, 1024, '')],
  'play-icon.png': [512, 512, page(512, 512, '')],
  // Browser extension (extension/manifest.json)
  ...Object.fromEntries([16, 32, 48, 128].map((n) => [`../extension/icons/icon${n}.png`, [n, n, page(n, n, '')]])),
  // Android adaptive foreground: art inside the 66% safe zone.
  'adaptive-icon.png': [1024, 1024, page(1024, 1024, '#bg{display:none} #art{transform:translate(174px,174px) scale(.66)}')],
  'feature-graphic.png': [1024, 500, `<html><body style="margin:0;width:1024px;height:500px;overflow:hidden;background:#1A1A1B;display:flex;align-items:center;gap:40px;font-family:-apple-system,Helvetica">
    <div style="width:420px;height:500px;overflow:hidden">${svg.replace('<svg ', '<svg style="width:500px;height:500px;margin-left:-40px" ')}</div>
    <div><div style="color:#4CC38A;font-size:84px;font-weight:700;letter-spacing:-3px">Nikao</div><div style="color:#B9C9C0;font-size:30px;margin-top:8px">Easy to block. Hard to unblock.</div></div></body></html>`],
};

const tmp = mkdtempSync(join(tmpdir(), 'nikao-icons-'));
const c = spawn(chrome, [`--user-data-dir=${tmp}`, '--remote-debugging-port=9337', '--headless=new', '--hide-scrollbars', 'about:blank'], { stdio: 'ignore' });
const wait = (ms) => new Promise((r) => setTimeout(r, ms));
try {
  const J = 'http://127.0.0.1:9337/json';
  for (let i = 0; i < 30; i++) { try { await fetch(J); break; } catch { await wait(500); } }
  const t = (await (await fetch(J)).json()).find((x) => x.type === 'page');
  const ws = new WebSocket(t.webSocketDebuggerUrl);
  await new Promise((r) => (ws.onopen = r));
  let n = 0;
  const cmd = (method, params = {}) => new Promise((ok) => { const id = ++n; const h = (m) => { const x = JSON.parse(m.data); if (x.id === id) { ws.removeEventListener('message', h); ok(x.result); } }; ws.addEventListener('message', h); ws.send(JSON.stringify({ id, method, params })); });
  await cmd('Emulation.setDefaultBackgroundColorOverride', { color: { r: 0, g: 0, b: 0, a: 0 } });
  for (const [file, [w, h, html]] of Object.entries(OUT)) {
    const f = join(tmp, `${w}x${h}.html`);
    writeFileSync(f, html);
    await cmd('Emulation.setDeviceMetricsOverride', { width: w, height: h, deviceScaleFactor: 1, mobile: false });
    await cmd('Page.navigate', { url: `file://${f}` });
    await wait(500);
    const { data } = await cmd('Page.captureScreenshot', { format: 'png' });
    writeFileSync(join(root, 'assets', file), Buffer.from(data, 'base64'));
    console.log(join('assets', file));
  }
  ws.close();
} finally {
  c.kill();
  await wait(300);
  rmSync(tmp, { recursive: true, force: true });
}
