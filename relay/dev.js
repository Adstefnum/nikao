// Local stand-in for Vercel: serves api/**.js on :3000 with Vercel's req.body / res.status().json().
// Usage: npm run dev (loads .env.local). Not deployed.
import { createServer } from 'node:http';
import { existsSync } from 'node:fs';

process.loadEnvFile?.(new URL('.env.local', import.meta.url).pathname);
const PORT = Number(process.env.PORT ?? 3000);
const RAW_BODY = new Set(['/api/whatsapp']); // reads the stream itself to verify the HMAC

createServer(async (req, res) => {
  const path = new URL(req.url, 'http://x').pathname.replace(/\/$/, '');
  const file = new URL(`.${path}.js`, import.meta.url);
  if (!path.startsWith('/api/') || path.includes('/_') || !existsSync(file)) {
    res.writeHead(404).end();
    return;
  }
  if (!RAW_BODY.has(path)) {
    let raw = '';
    for await (const chunk of req) raw += chunk;
    try { req.body = raw ? JSON.parse(raw) : {}; } catch { req.body = {}; }
  }
  res.status = (code) => ((res.statusCode = code), res);
  res.json = (obj) => (res.setHeader('Content-Type', 'application/json'), res.end(JSON.stringify(obj)));
  const { default: handler } = await import(file.href);
  try {
    await handler(req, res);
  } catch (e) {
    console.error(e);
    if (!res.headersSent) res.status(500).json({ error: 'dev server error' });
  }
  console.log(req.method, path, res.statusCode);
}).listen(PORT, () => console.log(`nikao relay (local) on http://localhost:${PORT}`));
