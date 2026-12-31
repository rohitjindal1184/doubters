// Single Vercel function for the JSON API. vercel.json rewrites /api/v1/<route> here as ?route=<route>.
import type { VercelRequest, VercelResponse } from '@vercel/node';
import { handle } from './_lib/core';

export default async function handler(req: VercelRequest, res: VercelResponse) {
  const route = Array.isArray(req.query.route) ? req.query.route.join('/') : String(req.query.route ?? '');
  const token = req.headers['x-owner-token'];
  const body = req.body && typeof req.body === 'object' ? (req.body as Record<string, unknown>) : undefined;
  const result = await handle(req.method ?? 'GET', route, body, Array.isArray(token) ? token[0] : token);
  res.setHeader('Cache-Control', 'no-store');
  res.status(result.status).json(result.body);
}
