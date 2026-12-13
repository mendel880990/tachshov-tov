const $ = (s, r = document) => r.querySelector(s), $$ = (s, r = document) => [...r.querySelectorAll(s)];
const byId = Object.fromEntries(V.map((v) => [v.id, v])), vurl = (id) => `${BASE}v/${id}/`, thumb = (id, q) => `https://i.ytimg.com/vi/${id}/${q}.jpg`;

/* Progress is kept in this browser only. */
const store = { get() { try { return JSON.parse(localStorage.getItem('tov') || '{}'); } catch { return {}; } }, set(o) { try { localStorage.setItem('tov', JSON.stringify(o)); } catch {} } };
const state = () => ({ done: {}, at: {}, ...store.get() });
const setDone = (id, on) => { const s = state(); if (on) { s.done[id] = 1; delete s.at[id]; if (LESSONS.includes(id)) s.last = id; } else delete s.done[id]; store.set(s); paint(); };
function paint() {
  const s = state();
  $$('[data-id]').forEach((a) => { const on = !!s.done[a.dataset.id]; a.classList.toggle('seen', on); let m = $('.sr', a); if (on && !m) { m = document.createElement('span'); m.className = 'sr'; m.textContent = ' (נצפה)'; a.append(m); } else if (!on && m) m.remove(); });
  const n = LESSONS.filter((id) => s.done[id]).length, from = Math.max(0, LESSONS.indexOf(s.last)), next = [...LESSONS.slice(from), ...LESSONS.slice(0, from)].find((id) => !s.done[id]), started = !!s.last;
  const prog = $('#prog'); if (prog) { prog.hidden = !n; prog.textContent = n === LESSONS.length ? 'סיימת את כל הסדרה. אשריך!' : `השלמת ${n} מתוך ${LESSONS.length} שיעורים`; }
  if ($('#go')) {
    const id = next || LESSONS[0], num = LESSONS.indexOf(id) + 1, tag = started && next ? 'ממשיכים כאן' : 'מתחילים כאן';
    $('#go').href = vurl(id); $('#go').textContent = started && next ? `להמשיך בשיעור ${num}` : `להתחיל משיעור ${num}`;
    $('.here')?.remove(); $$('.stop a').forEach((a) => { if (a.dataset.id !== id) return a.removeAttribute('aria-current'); a.setAttribute('aria-current', 'true'); const h = document.createElement('span'); h.className = 'here'; h.textContent = tag; a.prepend(h); });
  }
  const b = $('#done'), p = $('[data-play]'); if (b) { const on = !!s.done[p.dataset.play]; b.setAttribute('aria-pressed', on); b.textContent = on ? 'נצפה' : 'סמן כנצפה'; }
  /* The walked part of the road turns gold. */
  $$('.rd').forEach((r) => { const as = $$('a[data-id]', r.closest('.rail,.zigs')); $$('.gold', r).forEach((p) => p.classList.toggle('on', !!s.done[as[p.dataset.s]?.dataset.id])); });
  dispatchEvent(new Event('tov-paint'));
}

/* Player: loads YouTube only on click, resumes, and marks as watched near the end. */
const box = $('[data-play]'), YT = 'https://www.youtube-nocookie.com';
if (box) {
  const id = box.dataset.play; let dur = 0, saved = 0;
  $('button', box).addEventListener('click', () => {
    const at = Math.floor(state().at[id] || 0), f = document.createElement('iframe');
    f.src = `${YT}/embed/${id}?autoplay=1&rel=0&playsinline=1&hl=he&enablejsapi=1&origin=${encodeURIComponent(location.origin)}${at > 20 ? `&start=${at}` : ''}`;
    f.title = $('h1').textContent; f.allow = 'autoplay; encrypted-media; picture-in-picture; fullscreen'; f.allowFullscreen = true; f.referrerPolicy = 'strict-origin-when-cross-origin';
    f.addEventListener('load', () => f.contentWindow.postMessage('{"event":"listening","id":1,"channel":"widget"}', YT));
    box.replaceChildren(f); f.focus();
  });
  addEventListener('message', (e) => {
    if (e.origin !== YT || typeof e.data !== 'string') return;
    let i; try { i = JSON.parse(e.data).info; } catch { return; } if (!i) return;
    if (i.duration) dur = i.duration; const t = i.currentTime; if (!t || !dur) return;
    if (t / dur > 0.92) { if (saved !== -1) { saved = -1; setDone(id, true); } return; }
    if (saved !== -1 && Math.abs(t - saved) > 5) { saved = t; const s = state(); s.at[id] = t; if (LESSONS.includes(id) && t > 20) s.last = id; store.set(s); }
  });
  $('#done').addEventListener('click', () => setDone(id, !state().done[id]));
  $('#wa').href = 'https://wa.me/?text=' + encodeURIComponent(`${$('h1').textContent}\n${location.href}`);
  /* Share: the phone's own share sheet, or copying the link where there is none. */
  const b = $('#share'), said = (t) => { b.classList.toggle('ok', !!t); $('#said').textContent = t; };
  b.addEventListener('click', async () => {
    if (navigator.share) return navigator.share({ title: $('h1').textContent, url: location.href }).catch(() => {});
    try { await navigator.clipboard.writeText(location.href); said('הקישור הועתק'); } catch { said('אפשר להעתיק את הקישור משורת הכתובת'); }
    setTimeout(() => said(''), 2600);
  });
}

/* Search. Ignores nikud, quotes and prefixes, and forgives typing mistakes: wrong, missing or swapped letters,
   letters that sound alike, and Hebrew typed with the keyboard still in English. */
const KEYS = Object.fromEntries([..."ertyuiopasdfghjklzxcvbnm,.;'/"].map((c, i) => [c, [...'קראטוןםפשדגכעיחלךזסבהנמצתץף,.'][i]]));
const norm = (s) => s.toLowerCase().replace(/[\u0591-\u05c7"'׳״’”‘“]/g, '').replace(/[^\u05d0-\u05eaa-z0-9]+/g, ' ').trim();
const ends = { ך: 'כ', ם: 'מ', ן: 'נ', ף: 'פ', ץ: 'צ' }, alike = { ט: 'ת', ק: 'כ', ח: 'כ', ע: 'א', ש: 'ס', צ: 'ס' };
const plain = (w) => w.replace(/[ךםןףץ]/g, (c) => ends[c]), sound = (w) => { const s = plain(w).replace(/[טקחעשצ]/g, (c) => alike[c]); return s[0] + s.slice(1).replace(/[ויאה]/g, ''); };
const stem = (w) => w.length > 3 && /^[הבלמשוכ]/.test(w) ? w.slice(1) : w;
const dist = (a, b) => { // edit distance, where two swapped neighbours count as one mistake
  let p = [], q = Array.from({ length: b.length + 1 }, (_, i) => i);
  for (let i = 1; i <= a.length; i++) { const n = [i]; for (let j = 1; j <= b.length; j++) { const c = a[i - 1] === b[j - 1] ? 0 : 1; n[j] = Math.min(n[j - 1] + 1, q[j] + 1, q[j - 1] + c); if (i > 1 && j > 1 && a[i - 1] === b[j - 2] && a[i - 2] === b[j - 1]) n[j] = Math.min(n[j], p[j - 2] + 1); } p = q; q = n; }
  return q[b.length];
};
const word = (w) => { const f = [...new Set([plain(w), plain(stem(w))])]; return { f, s: f.map(sound) }; };
const split = (s) => [...new Set(norm(s).split(' ').filter((w) => w.length > 1))].map(word);
const idx = V.map((v) => ({ v, a: split(`${v.t} ${v.n}`), b: split(`${v.q} ${v.p}`) }));
/* How well a typed word fits a word of the site, 0 to 1. */
const fit1 = (w, k) => {
  let best = 0;
  for (const [i, x] of w.f.entries()) for (const [j, y] of k.f.entries()) {
    const base = i ? 0.94 : 1; if (x === y) return base; if (x.length > 1 && y.startsWith(x)) { best = Math.max(best, 0.95 * base); continue; } if (x.length > 2 && y.includes(x)) { best = Math.max(best, 0.85 * base); continue; }
    if (x.length < 3) continue;
    if (w.s[i].length > 1 && w.s[i] === k.s[j] && Math.abs(x.length - y.length) < 3) best = Math.max(best, 0.8 * base);
    const room = x.length > 5 ? 2 : 1; for (const z of y.length > x.length + 1 ? [y, y.slice(0, x.length)] : [y]) if (Math.abs(x.length - z.length) <= room) { const d = dist(x, z); if (d <= room) best = Math.max(best, (d === 1 ? 0.74 : 0.6) * base - (z === y ? 0 : 0.08) - (x.length < 4 ? 0.15 : 0)); else if (d === room + 1 && x.length > 4) best = Math.max(best, 0.35); }
  }
  return best;
};
const top1 = (w, list) => { let m = 0; for (const k of list) { m = Math.max(m, fit1(w, k)); if (m === 1) break; } return m; };
const find = (text) => {
  const ws = norm(text).split(' ').filter(Boolean).map(word); if (!ws.length) return { hits: [] };
  const all = idx.map(({ v, a, b }) => { const s = ws.map((w) => { const x = top1(w, a); return x === 1 ? 3 : Math.max(x * 3, top1(w, b) * 1.3); }); return { v, sum: s.reduce((x, y) => x + y, 0), min: Math.min(...s) }; }).sort((x, y) => y.sum - x.sum || (x.v.k === 'lessons' ? -1 : 0));
  const strong = all.filter((x) => x.min >= 1.05); if (strong.length) { const cut = strong[0].sum * (strong[0].min > 2.4 ? 0.36 : 0.6); return { hits: strong.filter((x) => x.sum >= cut).slice(0, 10) }; }
  return { hits: all.filter((x) => x.sum >= 0.75).slice(0, 4), near: true };
};
const q = $('#q'), res = $('#res');
const search = () => {
  let text = q.value; if (/[a-z]/i.test(text) && !/[\u05d0-\u05ea]/.test(text)) text = text.toLowerCase().replace(/[a-z,.;'/]/g, (c) => KEYS[c] ?? '');
  res.hidden = norm(text).length < 2; if (res.hidden) return;
  const { hits, near } = find(text), note = (t) => Object.assign(document.createElement('p'), { textContent: t });
  const links = hits.map(({ v }) => { const a = document.createElement('a'), s = document.createElement('small'); a.href = vurl(v.id); s.textContent = v.n; a.append(s, v.t); return a; });
  res.replaceChildren(...(links.length ? [...(near ? [note('לא נמצאה תוצאה מדויקת. אולי התכוונת לאחד מאלה:')] : []), ...links] : [note('לא נמצאו סרטונים. אפשר לנסות מילה אחרת, למשל פרנסה או שמחה.')]));
};
q.addEventListener('input', search); q.addEventListener('focus', search);
document.addEventListener('click', (e) => { if (!e.target.closest('.find')) res.hidden = true; });
$('.find').addEventListener('keydown', (e) => {
  const as = $$('a', res), i = as.indexOf(document.activeElement);
  if (e.key === 'Escape') { q.focus(); res.hidden = true; } else if (e.key === 'ArrowDown' && as.length) { e.preventDefault(); (as[i + 1] || as[0]).focus(); } else if (e.key === 'ArrowUp' && i >= 0) { e.preventDefault(); (as[i - 1] || q).focus(); } else if (e.key === 'Enter' && e.target === q && as[0]) as[0].click();
});
const here = $('.top nav [aria-current]'); if (here) here.parentElement.scrollLeft += here.getBoundingClientRect().left - here.parentElement.getBoundingClientRect().left - 20;
addEventListener('pageshow', paint); paint();

/* Swipeable road: open it on the current station; arrows for mouse users. */
const tr = $('.trail'), mid = $('.trail [aria-current]');
if (tr && mid && tr.scrollWidth > tr.clientWidth) { const x = mid.getBoundingClientRect(), y = tr.getBoundingClientRect(); tr.scrollLeft += x.left + x.width / 2 - y.left - y.width / 2; }
$$('[data-go]').forEach((b) => b.addEventListener('click', () => tr.scrollBy({ left: -b.dataset.go * 750, behavior: matchMedia('(prefers-reduced-motion:reduce)').matches ? 'auto' : 'smooth' })));
