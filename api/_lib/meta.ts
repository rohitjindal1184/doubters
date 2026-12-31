import type { PoolRow } from './store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmt(d: string) {
  const [, m, day] = d.split('-').map(Number);
  return `${MONTHS[m - 1]} ${day}`;
}
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function injectMeta(html: string, origin: string, pool: Pick<PoolRow, 'id' | 'owner_name' | 'resolutions' | 'predicted_quit'>) {
  const title = `When will ${pool.owner_name} quit “${pool.resolutions[0]}”?`;
  const desc = `AI says ${fmt(pool.predicted_quit)}. Pick your date on Doubters.`;
  const image = `${origin}/api/og?id=${pool.id}`;
  const url = `${origin}/p/${pool.id}`;
  const tags = [
    `<meta property="og:title" content="${esc(title)}">`,
    `<meta property="og:description" content="${esc(desc)}">`,
    `<meta property="og:image" content="${esc(image)}">`,
    `<meta property="og:url" content="${esc(url)}">`,
    `<meta property="og:type" content="website">`,
    `<meta name="twitter:card" content="summary_large_image">`,
    `<meta name="twitter:title" content="${esc(title)}">`,
    `<meta name="twitter:description" content="${esc(desc)}">`,
    `<meta name="twitter:image" content="${esc(image)}">`,
  ].join('');
  // Drop the site-wide preview tags so crawlers only see this pool's.
  const stripped = html.replace(/<meta (?:property="og:[^"]*"|name="twitter:[^"]*"|name="description")[^>]*>/g, '');
  const withTitle = stripped.replace(/<title>[^<]*<\/title>/, `<title>${esc(title)}</title>`);
  return withTitle.replace('</head>', `${tags}</head>`);
}
