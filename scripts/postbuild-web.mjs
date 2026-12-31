// Adds default link-preview tags to the exported web app's index.html.
// Pool pages (/p/<id>) get pool-specific tags at request time from api/page.ts.
import { readFileSync, writeFileSync } from 'node:fs';

const file = new URL('../dist/index.html', import.meta.url);
let html = readFileSync(file, 'utf8');
const title = 'Doubters: your friends think you’ll quit by February';
const desc = 'Post your New Year resolution. AI predicts the day you’ll quit. Your friends pick their own date. Prove them wrong.';
const tags = [
  `<meta name="description" content="${desc}">`,
  `<meta property="og:title" content="${title}">`,
  `<meta property="og:description" content="${desc}">`,
  `<meta property="og:image" content="${(process.env.EXPO_PUBLIC_SITE_URL || "").replace(/\/$/, "")}/api/og">`,
  `<meta property="og:type" content="website">`,
  `<meta name="twitter:card" content="summary_large_image">`,
].join('');
html = html.replace(/<title>[^<]*<\/title>/, `<title>${title}</title>`);
if (!html.includes('og:title')) html = html.replace('</head>', `${tags}</head>`);
writeFileSync(file, html);
console.log('postbuild: link-preview tags added');
