// Checks every internal link, anchor and heading in dist/.
import { readFileSync, readdirSync, existsSync } from 'node:fs';
const B = '/tachshov-tov/', files = readdirSync('dist', { recursive: true }).map(String).filter((f) => f.endsWith('.html')); let bad = 0, n = 0;
const say = (...a) => { bad++; console.log(...a); };
for (const f of files) {
  const h = readFileSync('dist/' + f, 'utf8');
  if ((h.match(/<h1/g) || []).length !== 1) say('h1', f);
  if (/undefined|\[object|NaN/.test(h)) say('junk', f);
  for (const [, l] of h.matchAll(/(?:href|src)="(\/[^"]*)"/g)) { n++; const [p, a] = l.split('?')[0].split('#'), t = 'dist/' + p.slice(B.length) + (p.endsWith('/') ? 'index.html' : ''); if (!p.startsWith(B) || !existsSync(t)) say('link', f, l); else if (a && !readFileSync(t, 'utf8').includes(`id="${a}"`)) say('anchor', f, l); }
}
console.log(files.length, 'pages', n, 'links', bad, 'problems'); process.exitCode = bad ? 1 : 0;
