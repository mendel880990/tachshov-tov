// Sketch-stage data: reads the channel's public playlist pages (no API key) into data/channel.json.
import { writeFileSync } from 'node:fs';
const lists = { lessons: 'PLeFGQ729rzbrRdS8o8w5gqG9-PiryKWHq', podcast: 'PLeFGQ729rzbqxlhtPmMkEvQPqROrcdAyb', rebbe: 'PLeFGQ729rzboe_DXKbyYi67Fr8Pu46v-c', clips: 'PLeFGQ729rzboDqtUirIKdcrAVWlIpMoIO' };
const walk = (o, f) => { if (o && typeof o === 'object') { f(o); for (const k in o) walk(o[k], f); } };
const out = {};
for (const [name, id] of Object.entries(lists)) {
  const h = await fetch(`https://www.youtube.com/playlist?list=${id}&hl=iw`, { headers: { 'accept-language': 'he', 'user-agent': 'Mozilla/5.0' } }).then((r) => r.text());
  const m = h.match(/ytInitialData = (\{.*?\});<\/script>/s);
  const v = new Map();
  if (m) walk(JSON.parse(m[1]), (o) => {
    const p = o.playlistVideoRenderer;
    if (p) v.set(p.videoId, { id: p.videoId, title: p.title?.runs?.map((r) => r.text).join('') || '', len: p.lengthText?.simpleText || '' });
    const l = o.lockupViewModel;
    if (l && /VIDEO/.test(l.contentType || '')) { let len = ''; walk(l, (x) => { const t = x.thumbnailBadgeViewModel?.text; if (/^\d+:/.test(t || '')) len = t; }); v.set(l.contentId, { id: l.contentId, title: l.metadata?.lockupMetadataViewModel?.title?.content || '', len }); }
    const s = o.shortsLockupViewModel;
    if (s) { const vid = s.onTap?.innertubeCommand?.reelWatchEndpoint?.videoId; if (vid) v.set(vid, { id: vid, title: s.overlayMetadata?.primaryText?.content || s.accessibilityText, len: '' }); }
  });
  out[name] = [...v.values()];
  console.log(`\n== ${name}: ${out[name].length}`); for (const x of out[name]) console.log(x.id, x.len, x.title);
}
writeFileSync('data/channel.json', JSON.stringify(out, null, 1));
