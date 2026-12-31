// Serves the web app for /p/<id> with link-preview tags for that pool, so a pool link
// shows the owner's resolution and share image in iMessage, WhatsApp, X and others.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { getStore } from './_lib/store';
import { injectMeta } from './_lib/meta';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const id = String(req.query.id ?? '');
  const host = req.headers['x-forwarded-host'] ?? req.headers.host;
  const origin = `https://${Array.isArray(host) ? host[0] : host}`;
  const htmlRes = await fetch(`${origin}/index.html`);
  let html = await htmlRes.text();
  try {
    const pool = /^[A-Za-z0-9]{4,12}$/.test(id) ? await getStore().getPool(id) : null;
    if (pool) html = injectMeta(html, origin, pool);
  } catch (err) {
    console.error('page meta failed', err);
  }
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Cache-Control', 'public, max-age=60');
  res.status(200).send(html);
}
