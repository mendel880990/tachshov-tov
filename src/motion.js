/* ---------- motion: scroll reveal, the road that draws itself, morning and night ---------- */
const root = document.documentElement, calm = matchMedia('(prefers-reduced-motion:reduce)').matches, moving = root.classList.contains('rv-on');

/* Reveal on scroll, every time (up or down). Keep RV in step with the .rv-on rule in style.css. */
const RV = '.say>*,.sh,.mid,.skies a,.grid .card,.pod .card,.short,.title>:not(.hills),.about>*,.bio .intro,.box,.meet,.next,.banner,.jump,.zigs a';
if (moving) {
  window.__rv = true;
  const show = new IntersectionObserver((es) => {
    let i = 0;
    for (const { target: el, isIntersecting } of es) {
      if (!isIntersecting || el.classList.contains('shown')) continue;
      const d = Math.min(i++ * 80, 480); clearTimeout(el._rv); el.classList.remove('rv-done'); el.style.transitionDelay = d + 'ms'; el.classList.add('shown');
      el._rv = setTimeout(() => { el.classList.add('rv-done'); el.style.transitionDelay = ''; }, d + 800);
    }
  }, { rootMargin: '0px 0px -8% 0px', threshold: 0.08 });
  const hide = new IntersectionObserver((es) => { for (const { target: el, isIntersecting } of es) if (!isIntersecting && el.classList.contains('shown')) { clearTimeout(el._rv); el.classList.remove('rv-done', 'shown'); el.style.transitionDelay = ''; } });
  $$(RV).forEach((el) => { show.observe(el); hide.observe(el); });
}

/* The road. The pale road follows the scroll; each part turns gold once its lesson was watched.
   A part that was watched since the last visit to this road is painted in front of the viewer. */
const clamp = (x) => Math.max(0, Math.min(1, x));
const roads = $$('.rd').map((svg) => {
  const host = svg.closest('.rail,.zigs'), kind = svg.classList.contains('map') ? 'map' : svg.classList.contains('zig') ? 'zig' : 'strip';
  const ids = $$('a[data-id]', host).map((a) => a.dataset.id), stops = $$('.stop,.zigs>li', host.parentElement);
  const base = $$('.way', svg), gold = $$('.gold', svg), vb = svg.viewBox.baseVal, box0 = [vb.width, vb.height], raw = base.map((p) => p.getAttribute('d'));
  const nums = $$('.num', host); return { svg, host, kind, ids, stops, base, gold, nums, box0, raw, cur: 0, far: 0, g: ids.map(() => 0), w: 0 };
});
const painted = () => { try { return JSON.parse(localStorage.getItem('tov-road') || '{}'); } catch { return {}; } };
const remember = (r) => { const p = painted(); p[r.kind] = r.ids.filter((id, i) => r.g[i] >= 1); try { localStorage.setItem('tov-road', JSON.stringify(p)); } catch {} };
const phone = matchMedia('(max-width:700px)');
const spot = (el, host) => { let x = el.offsetWidth / 2, y = el.offsetHeight / 2; for (let e = el; e && e !== host; e = e.offsetParent) { x += e.offsetLeft; y += e.offsetTop; } return [x, y]; };
function fit(r) { // real pixels, so a line can be drawn by length
  const b = r.svg.getBoundingClientRect(); r.w = b.width; r.pts = null; if (!b.width || r.kind === 'strip') return;
  r.svg.setAttribute('viewBox', `0 0 ${b.width} ${b.height}`);
  if (phone.matches) { // on a phone the road runs down the page, through the number of every station
    r.pts = r.nums.map((el) => spot(el, r.host));
    r.base.forEach((p, i) => { const [a, c] = [r.pts[i], r.pts[i + 1]], m = (a[1] + c[1]) / 2, d = `M${a}C${a[0]} ${m} ${c[0]} ${m} ${c}`; p.setAttribute('d', d); r.gold[i].setAttribute('d', d); });
    return;
  }
  r.raw.forEach((d, i) => { let n = 0; const s = d.replace(/-?[\d.]+/g, (x) => (x * (n++ % 2 ? b.height / r.box0[1] : b.width / r.box0[0])).toFixed(1)); r.base[i].setAttribute('d', s); r.gold[i].setAttribute('d', s); });
}
function head(r) { // how many stations the road should have reached by now
  const b = r.svg.getBoundingClientRect(), line = innerHeight * 0.8, n = r.ids.length;
  if (r.pts) { const y = innerHeight * 0.72 - b.top, i = r.pts.findIndex((p) => p[1] > y); return i < 0 ? n - 1 : i ? i - 1 + (y - r.pts[i - 1][1]) / (r.pts[i][1] - r.pts[i - 1][1]) : y > r.pts[0][1] - 130 ? 0.01 : 0; }
  if (r.kind === 'map') return clamp((line - b.top - 40) / (b.height - 60)) * (n - 1) + (line > b.top + 40 ? 0.01 : 0);
  if (r.kind === 'zig') return Math.max(0, Math.min(n - 1, (line - b.top) / (b.height / (n + 1)) - 0.6));
  if (b.top > line) return r.far; const t = r.host.parentElement.getBoundingClientRect();
  return r.far = Math.max(r.far, Math.min(n - 1, (b.right - t.left) / 250 - 0.5));
}
let ticking = 0, before = 0;
function tick(now) {
  const dt = Math.min(50, now - (before || now)); before = now; let busy = false; const s = state();
  for (const r of roads) {
    if (!r.w) continue;
    const want = head(r), gap = want - r.cur; if (Math.abs(gap) > 0.004) { r.cur += gap * (1 - Math.exp(-dt / 170)); busy = true; } else r.cur = want;
    let saved = false;
    r.base.forEach((p, i) => {
      const k = clamp(r.cur - i), on = !!s.done[r.ids[i]], g0 = r.g[i];
      if (on && g0 < 1 && k > 0.98) { r.g[i] = Math.min(1, g0 + dt / 1300); busy = true; if (r.g[i] === 1) saved = true; } else if (!on && g0 > 0) { r.g[i] = Math.max(0, g0 - dt / 400); busy = true; if (!r.g[i]) saved = true; }
      const e = 1 - (1 - r.g[i]) ** 2; p.style.strokeDashoffset = 1 - k; r.gold[i].style.strokeDashoffset = 1 - Math.min(k, e); r.gold[i].style.visibility = Math.min(k, e) > 0 ? 'visible' : 'hidden'; p.style.visibility = k > 0 ? 'visible' : 'hidden';
    });
    if (saved) remember(r);
    r.stops.forEach((li, i) => li.classList.toggle('reached', want > 0 && r.cur >= i - 0.4));
  }
  ticking = busy ? requestAnimationFrame(tick) : 0; if (!busy) before = 0;
}
const wake = () => { if (!ticking && moving) ticking = requestAnimationFrame(tick); };
if (!moving) { roads.forEach(fit); addEventListener('resize', () => roads.forEach(fit)); }
if (moving && roads.length) {
  const p = painted(); roads.forEach((r) => { fit(r); const old = new Set(p[r.kind] || []), s = state(); r.g = r.ids.map((id) => old.has(id) && s.done[id] ? 1 : 0); });
  root.classList.add('road-on');
  addEventListener('scroll', wake, { passive: true }); $$('.trail').forEach((t) => t.addEventListener('scroll', wake, { passive: true }));
  new ResizeObserver(() => { roads.forEach(fit); wake(); }).observe(document.body);
  addEventListener('tov-paint', wake); wake();
}

/* Morning and night. The sun or the moon sets behind the hills, and then the other one rises. */
const btn = $('#mode'), modeNow = () => root.dataset.mode, TURN = 3000; let timer = 0;
const label = () => { const n = modeNow() === 'night'; btn.setAttribute('aria-label', n ? 'מעבר לבוקר' : 'מעבר ללילה'); $('span', btn).textContent = n ? 'בוקר' : 'לילה'; $('meta[name=theme-color]').content = n ? '#031b29' : '#3f9fc6'; };
const flip = () => { root.dataset.mode = modeNow() === 'night' ? 'day' : 'night'; try { localStorage.setItem('tov-mode', modeNow()); } catch {} label(); };
const restart = (c) => { root.classList.remove(c); void root.offsetWidth; root.classList.add(c); };
btn.addEventListener('click', () => {
  if (calm) return flip();
  const sky = $('.hero svg.art'), inView = sky && sky.getBoundingClientRect().bottom > innerHeight * 0.55;
  clearTimeout(timer); const end = () => { root.classList.remove('turn'); };
  root.classList.remove('rising'); if (inView) { root.classList.remove('quick'); restart('turn'); flip(); timer = setTimeout(end, TURN); return; }
  // Elsewhere the page stays where it is: the sun crosses the top bar and turns into the moon (or back),
  // while the new colours spread over the page from the button.
  if (!document.startViewTransition) { root.classList.add('quick'); restart('turn'); flip(); timer = setTimeout(() => { end(); root.classList.remove('quick'); }, 1100); return; }
  if (root.classList.contains('wave')) return;
  const b = btn.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2, far = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
  const orb = document.createElement('i'); orb.className = 'orbit'; orb.setAttribute('aria-hidden', 'true'); document.body.append(orb); root.classList.add('wave');
  const vt = document.startViewTransition(flip);
  vt.ready.then(() => {
    const W = document.documentElement.clientWidth, h = $('.top').offsetHeight, arc = Array.from({ length: 21 }, (_, i) => { const t = i / 20; return { transform: `translate(${(W + 10 - t * (W + 60)).toFixed(0)}px,${(h - 26 - Math.sin(Math.PI * t) * (h - 34)).toFixed(0)}px)` }; });
    root.animate({ clipPath: [`circle(0 at ${x}px ${y}px)`, `circle(${far}px at ${x}px ${y}px)`] }, { duration: 950, delay: 150, fill: 'backwards', easing: 'cubic-bezier(.45,.05,.35,1)', pseudoElement: '::view-transition-new(root)' });
    root.animate(arc, { duration: 1150, fill: 'both', easing: 'ease-in-out', pseudoElement: '::view-transition-group(orbit)' });
  }).catch(() => {});
  vt.finished.finally(() => { orb.remove(); root.classList.remove('wave'); });
});
label();

/* Opening the site: the sun (or the moon) rises over the hills. The text does not wait for it. */
if (root.classList.contains('rise')) {
  const go = () => setTimeout(() => requestAnimationFrame(() => { root.classList.add('rising'); root.classList.remove('rise'); setTimeout(() => root.classList.remove('rising'), 3300); }), 350);
  if (document.visibilityState === 'visible') go(); else document.addEventListener('visibilitychange', go, { once: true });
}

/* Topic scenes answer to the pointer. Touch screens have none, so each scene plays once when it comes into view. */
if (moving && matchMedia('(hover:none)').matches) {
  const io = new IntersectionObserver((es) => es.forEach((e) => { if (!e.isIntersecting) return; io.unobserve(e.target); setTimeout(() => { e.target.classList.add('play'); setTimeout(() => e.target.classList.remove('play'), 2200); }, 500); }), { threshold: 0.75 });
  $$('.skies a,.banner').forEach((el) => io.observe(el));
}
