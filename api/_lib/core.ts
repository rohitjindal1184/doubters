// Request handling shared by the Vercel function (api/index.ts) and the local dev server.
import { createHash, randomBytes, timingSafeEqual } from 'node:crypto';
import { getStore, type PoolRow } from './store';
import { predict } from './predict';

export type ApiResult = { status: number; body: unknown };

const YEAR = Number(process.env.DOUBTERS_YEAR || 2027);
export const NEVER_DATE = `${YEAR}-12-31`;
const MAX_PICKS_PER_POOL = 300;

// Pool codes are typed by friends into the app, so: uppercase, no look-alike characters (0/O, 1/I/L).
const ALPHABET = 'ABCDEFGHJKMNPQRSTUVWXYZ23456789';
function shortId(len = 6): string {
  const bytes = randomBytes(len);
  let s = '';
  for (let i = 0; i < len; i++) s += ALPHABET[bytes[i] % ALPHABET.length];
  return s;
}
function sha256(s: string): string {
  return createHash('sha256').update(s).digest('hex');
}
function tokenMatches(token: string | undefined, hash: string): boolean {
  if (!token) return false;
  const a = Buffer.from(sha256(token), 'hex');
  const b = Buffer.from(hash, 'hex');
  return a.length === b.length && timingSafeEqual(a, b);
}

function clean(s: unknown, max: number): string {
  return typeof s === 'string' ? s.replace(/\s+/g, ' ').trim().slice(0, max) : '';
}
function isDate(s: unknown): s is string {
  return typeof s === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
}
function utcDay(offsetDays = 0): string {
  return new Date(Date.now() + offsetDays * 86_400_000).toISOString().slice(0, 10);
}

const bad = (status: number, error: string): ApiResult => ({ status, body: { error } });

async function publicPool(pool: PoolRow) {
  const store = getStore();
  const [picks, checkins] = await Promise.all([store.listPicks(pool.id), store.listCheckins(pool.id)]);
  return {
    id: pool.id,
    owner_name: pool.owner_name,
    resolutions: pool.resolutions,
    survival_pct: pool.survival_pct,
    predicted_quit: pool.predicted_quit,
    roast: pool.roast,
    tip: pool.tip,
    created_at: pool.created_at,
    picks: picks.map((p) => ({ id: p.id, name: p.name, pick_date: p.pick_date })),
    checkins,
  };
}

export async function handle(
  method: string,
  route: string,
  body: Record<string, unknown> | undefined,
  ownerToken: string | undefined,
): Promise<ApiResult> {
  const store = getStore();
  const parts = route.split('/').filter(Boolean); // e.g. ['pools', 'abc', 'picks']
  try {
    // POST /pools  -> create a pool
    if (parts.length === 1 && parts[0] === 'pools' && method === 'POST') {
      const name = clean(body?.name, 24);
      const raw = Array.isArray(body?.resolutions) ? (body!.resolutions as unknown[]) : [];
      const resolutions = raw.map((r) => clean(r, 120)).filter((r) => r.length >= 2).slice(0, 3);
      if (!name) return bad(400, 'Add your first name.');
      if (resolutions.length === 0) return bad(400, 'Add at least one resolution.');
      const prediction = await predict(name, resolutions);
      const token = randomBytes(24).toString('base64url');
      const row: PoolRow = {
        id: shortId(),
        owner_token_hash: sha256(token),
        owner_name: name,
        resolutions,
        survival_pct: prediction.survival_pct,
        predicted_quit: prediction.predicted_quit,
        roast: prediction.roast,
        tip: prediction.tip,
        ai: prediction.ai,
        created_at: new Date().toISOString(),
      };
      await store.createPool(row);
      await store.logEvent(row.id, 'pool_created');
      return { status: 201, body: { pool: await publicPool(row), ownerToken: token } };
    }

    if (parts[0] !== 'pools' || !parts[1]) return bad(404, 'Not found');
    const pool = await store.getPool(parts[1].toUpperCase());
    if (!pool) return bad(404, 'This pool does not exist.');

    // GET /pools/:id
    if (parts.length === 2 && method === 'GET') {
      return { status: 200, body: { pool: await publicPool(pool), isOwner: tokenMatches(ownerToken, pool.owner_token_hash) } };
    }

    // POST /pools/:id/picks  -> a friend picks a date
    if (parts.length === 3 && parts[2] === 'picks' && method === 'POST') {
      const name = clean(body?.name, 24);
      const pickDate = body?.pick_date === 'never' ? NEVER_DATE : body?.pick_date;
      if (!name) return bad(400, 'Add your first name.');
      if (!isDate(pickDate)) return bad(400, 'Pick a date.');
      if (pickDate < utcDay(-1) || pickDate > NEVER_DATE) return bad(400, `Pick a date between today and Dec 31, ${YEAR}.`);
      if ((await store.countPicks(pool.id)) >= MAX_PICKS_PER_POOL) return bad(429, 'This pool is full.');
      const pick = await store.addPick({ pool_id: pool.id, name, pick_date: pickDate });
      await store.logEvent(pool.id, 'pick_added');
      return { status: 201, body: { pick: { id: pick.id, name: pick.name, pick_date: pick.pick_date } } };
    }

    // DELETE /pools/:id/picks/:pickId  -> owner removes a pick
    if (parts.length === 4 && parts[2] === 'picks' && method === 'DELETE') {
      if (!tokenMatches(ownerToken, pool.owner_token_hash)) return bad(403, 'Only the pool owner can remove picks.');
      const ok = await store.hidePick(pool.id, parts[3]);
      return ok ? { status: 200, body: { ok: true } } : bad(404, 'Pick not found');
    }

    // POST /pools/:id/picks/:pickId/report  -> anyone reports a pick
    if (parts.length === 5 && parts[2] === 'picks' && parts[4] === 'report' && method === 'POST') {
      const ok = await store.reportPick(pool.id, parts[3]);
      if (ok) await store.logEvent(pool.id, 'pick_reported');
      return ok ? { status: 200, body: { ok: true } } : bad(404, 'Pick not found');
    }

    // POST /pools/:id/checkin  -> owner checks in for a day (their local date)
    if (parts.length === 3 && parts[2] === 'checkin' && method === 'POST') {
      if (!tokenMatches(ownerToken, pool.owner_token_hash)) return bad(403, 'Only the pool owner can check in.');
      const day = body?.day;
      if (!isDate(day) || day < utcDay(-1) || day > utcDay(1)) return bad(400, 'Check-ins are for today only.');
      await store.addCheckin(pool.id, day);
      await store.logEvent(pool.id, 'checkin');
      return { status: 200, body: { checkins: await store.listCheckins(pool.id) } };
    }

    return bad(404, 'Not found');
  } catch (err) {
    console.error('api error', err);
    return bad(500, 'Something went wrong. Try again.');
  }
}
