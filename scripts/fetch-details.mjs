// Adds description, date and exact length for each video to data/details.json (public watch pages, no key). Cached.
import { readFileSync, writeFileSync, existsSync } from 'node:fs';
const list = JSON.parse(readFileSync('data/channel.json', 'utf8'));
const out = existsSync('data/details.json') ? JSON.parse(readFileSync('data/details.json', 'utf8')) : {};
let miss = 0;
for (const id of new Set(Object.values(list).flat().map((v) => v.id))) {
  if (out[id]) continue;
  const h = await fetch(`https://www.youtube.com/watch?v=${id}&hl=iw`, { headers: { 'accept-language': 'he', 'user-agent': 'Mozilla/5.0' } }).then((r) => r.text());
  const str = (k) => { const m = h.match(new RegExp(`"${k}":("(?:[^"\\\\]|\\\\.)*")`)); return m ? JSON.parse(m[1]) : ''; };
  const d = { desc: str('shortDescription'), date: (h.match(/itemprop="(?:datePublished|uploadDate)" content="([^"]+)/) || [])[1] || str('publishDate'), sec: Number(str('lengthSeconds')) || 0 };
  if (d.date || d.sec) out[id] = d; else miss++;
  await new Promise((r) => setTimeout(r, 400));
}
writeFileSync('data/details.json', JSON.stringify(out, null, 1));
console.log(Object.keys(out).length, 'ok', miss, 'missing');
