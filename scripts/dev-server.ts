// Local stand-in for Vercel: serves public-site/, the pool link page and the API.
// Without SUPABASE_URL it stores data in .data/db.json; without ANTHROPIC_API_KEY it uses the offline prediction.
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import path from 'node:path';
import { handle } from '../api/_lib/core';
import { getStore } from '../api/_lib/store';
import { poolPage } from '../api/_lib/meta';
import og from '../api/og';

const PORT = Number(process.env.PORT || 8787);
const DIST = path.join(process.cwd(), 'public-site');
const TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript',
  '.css': 'text/css',
  '.png': 'image/png',
  '.ico': 'image/x-icon',
  '.json': 'application/json',
  '.ttf': 'font/ttf',
};

createServer(async (req, res) => {
  const url = new URL(req.url ?? '/', `http://localhost:${PORT}`);
  const origin = `http://localhost:${PORT}`;
  try {
    if (url.pathname.startsWith('/api/v1/')) {
      let raw = '';
      for await (const chunk of req) raw += chunk;
      const body = raw ? JSON.parse(raw) : undefined;
      const token = req.headers['x-owner-token'];
      const result = await handle(req.method ?? 'GET', url.pathname.slice('/api/v1/'.length), body, Array.isArray(token) ? token[0] : token);
      res.writeHead(result.status, { 'Content-Type': 'application/json' });
      return res.end(JSON.stringify(result.body));
    }
    if (url.pathname === '/api/og') {
      const r = await og(new Request(`${origin}${url.pathname}${url.search}`));
      res.writeHead(r.status, { 'Content-Type': r.headers.get('content-type') ?? 'image/png' });
      return res.end(Buffer.from(await r.arrayBuffer()));
    }
    const m = url.pathname.match(/^\/p\/([A-Za-z0-9]+)$/);
    if (m) {
      const code = m[1].toUpperCase();
      const pool = await getStore().getPool(code);
      res.writeHead(pool ? 200 : 404, { 'Content-Type': TYPES['.html'] });
      return res.end(poolPage(origin, pool, code));
    }
    const clean = path.normalize(url.pathname).replace(/^(\.\.[/\\])+/, '');
    const candidates = [clean, `${clean}.html`, path.join(clean, 'index.html')];
    for (const c of candidates) {
      try {
        const file = path.join(DIST, c);
        const data = await readFile(file);
        res.writeHead(200, { 'Content-Type': TYPES[path.extname(file)] ?? 'application/octet-stream' });
        return res.end(data);
      } catch {}
    }
    res.writeHead(404, { 'Content-Type': 'text/plain' });
    return res.end('Not found');
  } catch (err) {
    console.error(err);
    res.writeHead(500);
    res.end('error');
  }
}).listen(PORT, () => console.log(`Doubters dev server on http://localhost:${PORT}`));
