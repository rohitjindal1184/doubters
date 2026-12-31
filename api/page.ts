// /p/<code>: the page a pool link opens. Link previews show the pool; the page shows the code and app buttons.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getStore } from './_lib/store';
import { poolPage } from './_lib/meta';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const code = String(req.query.id ?? '').toUpperCase().replace(/[^A-Z0-9]/g, '').slice(0, 12);
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  const origin = `https://${Array.isArray(host) ? host[0] : host}`;
  let pool = null;
  try {
    pool = code.length >= 4 ? await getStore().getPool(code) : null;
  } catch (err) {
    console.error('pool page lookup failed', err);
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(pool ? 200 : 404).send(poolPage(origin, pool, code));
}
