// The small page behind a pool link: shows the pool, the code to enter in the app,
// and buttons to open or download Doubters. Friends pick their date in the app.
import type { PoolRow } from './store';

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
function fmt(d: string) {
  const [, m, day] = d.split('-').map(Number);
  return `${MONTHS[m - 1]} ${day}`;
}
function esc(s: string) {
  return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

type PagePool = Pick<PoolRow, 'id' | 'owner_name' | 'resolutions' | 'predicted_quit' | 'survival_pct'>;

export function poolPage(origin: string, pool: PagePool | null, code: string): string {
  const appStore = process.env.APP_STORE_URL || '';
  const playStore = process.env.PLAY_STORE_URL || '';
  const title = pool ? `When will ${pool.owner_name} quit “${pool.resolutions[0]}”?` : 'Doubters';
  const desc = pool
    ? `AI says ${fmt(pool.predicted_quit)}. Get Doubters and enter code ${pool.id} to pick your date.`
    : 'Your friends think you’ll quit by February. Prove them wrong.';
  const image = pool ? `${origin}/api/og?id=${pool.id}` : `${origin}/api/og`;
  const deepLink = `doubters://p/${encodeURIComponent(pool?.id ?? code)}`;
  const storeButtons = [
    appStore ? `<a class="btn" href="${esc(appStore)}">Download on the App Store</a>` : '',
    playStore ? `<a class="btn" href="${esc(playStore)}">Get it on Google Play</a>` : '',
  ].join('') || '<p class="muted">Doubters is coming to the App Store and Google Play.</p>';

  const body = pool
    ? `<p class="muted">${esc(pool.owner_name)}’s resolution</p>
       <h1>“${esc(pool.resolutions[0])}”</h1>
       <div class="stats"><div><span class="muted">AI survival odds</span><b class="accent">${pool.survival_pct}%</b></div>
       <div><span class="muted">AI says they quit</span><b>${fmt(pool.predicted_quit)}</b></div></div>
       <div class="code"><span class="muted">Enter this code in the app to pick your date</span><b>${esc(pool.id)}</b></div>
       <a class="btn primary" href="${esc(deepLink)}">I have the app: open the pool</a>
       ${storeButtons}`
    : `<h1>That pool wasn’t found.</h1><p class="muted">Check the code with your friend.</p>${storeButtons}`;

  return `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>${esc(title)}</title>
<meta name="description" content="${esc(desc)}">
<meta property="og:title" content="${esc(title)}"><meta property="og:description" content="${esc(desc)}">
<meta property="og:image" content="${esc(image)}"><meta property="og:url" content="${esc(`${origin}/p/${pool?.id ?? code}`)}">
<meta property="og:type" content="website"><meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${esc(title)}"><meta name="twitter:description" content="${esc(desc)}"><meta name="twitter:image" content="${esc(image)}">
<link rel="stylesheet" href="/site.css"></head>
<body><main><div class="brand">DOUBTERS</div>${body}
<footer><a href="/privacy">Privacy</a> · <a href="/support">Support</a></footer></main></body></html>`;
}
