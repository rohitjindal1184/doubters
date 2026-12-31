// Share image for a pool. /api/og?id=<poolId>[&size=story]
// Link previews use the default 1200x630; size=story gives a 1080x1920 image for Stories and TikTok.
import { ImageResponse } from '@vercel/og';
import { createElement as h, type ReactNode } from 'react';

export const config = { runtime: 'edge' };

type Pool = {
  owner_name: string;
  resolutions: string[];
  survival_pct: number;
  predicted_quit: string;
  picks: { name: string; pick_date: string }[];
};

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmt(d: string) {
  const [, m, day] = d.split('-').map(Number);
  return `${MONTHS[m - 1]} ${day}`;
}

const BG = '#0B0B0F';
const ACCENT = '#FF4D2E';
const TEXT = '#F5F3EE';
const MUTED = '#9A968E';

function div(style: Record<string, unknown>, ...children: ReactNode[]) {
  return h('div', { style: { display: 'flex', ...style } }, ...children);
}

export default async function handler(req: Request) {
  const url = new URL(req.url);
  const id = url.searchParams.get('id') ?? '';
  const story = url.searchParams.get('size') === 'story';
  const width = story ? 1080 : 1200;
  const height = story ? 1920 : 630;

  let pool: Pool | null = null;
  if (/^[A-Za-z0-9]{4,12}$/.test(id)) {
    const r = await fetch(`${url.origin}/api/v1/pools/${id}`);
    if (r.ok) pool = ((await r.json()) as { pool: Pool }).pool;
  }

  if (!pool) {
    return new ImageResponse(
      div(
        { width: '100%', height: '100%', background: BG, color: TEXT, alignItems: 'center', justifyContent: 'center', flexDirection: 'column' },
        div({ fontSize: 96, fontWeight: 800, color: ACCENT }, 'DOUBTERS'),
        div({ fontSize: 40, marginTop: 24 }, 'Your friends think you’ll quit by February.'),
      ),
      { width, height },
    );
  }

  const resolution = pool.resolutions[0] ?? 'my resolution';
  const pickCount = pool.picks.length;
  const big = story ? 1.5 : 1;

  return new ImageResponse(
    div(
      { width: '100%', height: '100%', background: BG, color: TEXT },
     div(
      {
        position: 'absolute',
        top: story ? 140 : 44,
        bottom: story ? 140 : 44,
        left: story ? 90 : 64,
        right: story ? 90 : 64,
        flexDirection: 'column',
        justifyContent: 'space-between',
      },
      div({ fontSize: 34 * big, fontWeight: 800, letterSpacing: 6, color: ACCENT }, 'DOUBTERS'),
      div(
        { flexDirection: 'column' },
        div({ fontSize: 36 * big, color: MUTED }, `${pool.owner_name}’s resolution`),
        div({ fontSize: (resolution.length > 40 ? 46 : 58) * (story ? 1.6 : 1), fontWeight: 800, lineHeight: 1.1, marginTop: 8 }, `“${resolution}”`),
      ),
      div(
        { flexDirection: story ? 'column' : 'row', gap: story ? 40 : 64 },
        div(
          { flexDirection: 'column' },
          div({ fontSize: 30 * big, color: MUTED }, 'AI survival odds'),
          div({ fontSize: story ? 150 : 80, fontWeight: 800, color: ACCENT }, `${pool.survival_pct}%`),
        ),
        div(
          { flexDirection: 'column' },
          div({ fontSize: 30 * big, color: MUTED }, 'AI says they quit on'),
          div({ fontSize: story ? 150 : 80, fontWeight: 800 }, fmt(pool.predicted_quit)),
        ),
      ),
      div(
        { fontSize: story ? 48 : 28, fontWeight: 700, background: ACCENT, color: BG, padding: story ? '28px 40px' : '14px 26px', borderRadius: 18, alignSelf: 'flex-start', maxWidth: '100%' },
        pickCount > 0 ? `${pickCount} doubter${pickCount === 1 ? '' : 's'} picked a date. When will they quit?` : 'When will they quit? Pick your date →',
      ),
     ),
    ),
    { width, height, headers: { 'Cache-Control': 'public, max-age=300' } },
  );
}
