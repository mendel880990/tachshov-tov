// Builds the whole site: node scripts/build.mjs -> dist/. BASE is the folder the site lives in.
import { readFileSync, writeFileSync, mkdirSync, readdirSync, copyFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { SITE, LESSONS, PODCAST, TOPICS, TITLES, HIDE, ARTICLES, ARTICLES_WEB } from '../src/config.mjs';
import { SCENES, hills, mapAt, mapRoad, stripRoad, zigRoad, MAP_ROW } from '../src/art.mjs';
const BASE = process.env.SITE_BASE ?? '/tachshov-tov/', ORIGIN = process.env.SITE_ORIGIN ?? '', DAY = 'var(--day)', HB = 'var(--hb)';
const json = (f) => JSON.parse(readFileSync(f, 'utf8'));
const raw = json('data/channel.json'), det = json('data/details.json'), avatar = json('data/avatar.json').url.replace('=s900', '=s160');
const esc = (s) => String(s).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

/* ---------- content ---------- */
const clean = (t) => t.replace(/#.*$/s, '').replace(/\s+/g, ' ').replace(/[\s|]+$/, '').trim();
const brief = (t) => { const q = t.match(/^["״](.{6,60}?)["״](?=[\s!?.\-]|$)/); if (q) return q[1]; const s = t.match(/^.{8,62}?[?!]+(?=\s|$)|^.{8,62}?(?=\.\.| \| )/); return (s ? s[0] : t).trim(); };
const BOILER = /https?:|להצטרפות|ספוטיפיי|אפליקציות הפודק|לחצו כאן|העבירו את הקישור|אל תפספסו|ותזכו להפיץ|מטפל רגשי|^#|^\s*תַּחְשׁוֹב/;
const paras = (t = '') => t.split(/\n\s*\n/).map((p) => p.split('\n').filter((l) => !BOILER.test(l.trim())).join(' ').replace(/#\S+/g, '').replace(/[*`]/g, '').replace(/\s+/g, ' ').trim()).filter((p) => p.length > 12);
const two = (n) => String(n).padStart(2, '0'), mmss = (s) => `${Math.floor(s / 60)}:${two(s % 60)}`;
const V = {};
for (const [k, list] of Object.entries(raw)) for (const v of list) {
  if (HIDE.includes(v.id)) continue;
  const full = clean(v.title), s = k === 'rebbe' || k === 'clips';
  V[v.id] = { id: v.id, k, s, full, t: TITLES[v.id] || (s ? brief(full) : full), len: det[v.id]?.sec ? mmss(det[v.id].sec) : v.len, d: paras(det[v.id]?.desc) };
}
LESSONS.forEach(([id, t], i) => Object.assign(V[id], { t, n: `שיעור ${i + 1}`, i }));
PODCAST.forEach(([id, t], i) => Object.assign(V[id], { t, n: `פרק ${i + 1}`, i }));
for (const v of Object.values(V)) v.n ||= v.k === 'rebbe' ? 'רגע עם הרבי' : 'חיזוק קצר';
const of = (k) => Object.values(V).filter((v) => v.k === k);
const SERIES = {
  lessons: { path: 'shiurim/', name: 'שער הביטחון', sub: '15 שיעורים על הסדר בשער הביטחון שבספר חובת הלבבות', list: LESSONS.map(([id]) => V[id]) },
  podcast: { path: 'podcast/', name: 'ביטחון לחיים', sub: 'הרב לוי נפרסטק והרב נטע גערליצקי משוחחים על ביטחון בה׳ בחיי היום-יום', list: PODCAST.map(([id]) => V[id]) },
  rebbe: { path: 'rebbe/', name: 'רגע עם הרבי', sub: 'קטעי וידאו, סיפורים ויחידויות על ביטחון ושמחה', list: of('rebbe') },
  clips: { path: 'chizuk/', name: 'חיזוק קצר', sub: 'נקודה אחת של ביטחון', list: of('clips') },
};
for (const [slug, , ids] of TOPICS) for (const id of ids) if (!V[id]) throw new Error(`topic ${slug}: unknown video ${id}`);

/* ---------- pieces ---------- */
const u = (p = '') => BASE + p, vu = (v) => u(`v/${v.id}/`), img = (id, q) => `https://i.ytimg.com/vi/${id}/${q}.jpg`;
const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 8);
const tall = (id) => `src="${img(id, 'oar2')}" onload="if(this.naturalWidth<=120)this.src='${img(id, 'hqdefault')}'"`;
const thumb = (v) => `<span class="th"><img loading="lazy" width="640" height="360" src="${img(v.id, v.s ? 'hqdefault' : 'hq720')}" alt=""><i>${v.len}</i></span>`;
const card = (v, h = 'h3') => `<a class="card" href="${vu(v)}" data-id="${v.id}">${thumb(v)}<small>${v.n}</small><${h}>${esc(v.t)}</${h}></a>`;
const short = (v, h = 'h3') => `<a class="short" href="${vu(v)}" data-id="${v.id}"><img loading="lazy" width="270" height="480" ${tall(v.id)} alt=""><${h}><span>${esc(v.t)}</span></${h}></a>`;
const all = (href, t) => `<a class="all" href="${u(href)}">${t}</a>`;
const head = (t, sub, href, label) => `<header class="sh"><div><h2>${t}</h2>${sub ? `<p>${sub}</p>` : ''}</div>${all(href, label)}</header>`;
// The road of stations. strip = one swipeable row; otherwise a full map on wide screens.
const trail = (list, { strip, cur } = {}) => `<div class="trail${strip ? ' strip' : ''}"><div class="rail" style="--mh:${Math.ceil(list.length / 5) * MAP_ROW}px">${strip ? '' : mapRoad(list.length)}${stripRoad(list.length)}<ol>${list.map((v, i) => { const [x, y] = mapAt(i); return `<li class="stop" style="--i:${i + 1};--x:${x}%;--y:${y - 62}px"><a href="${vu(v)}" data-id="${v.id}"${cur === v.id ? ' aria-current="true"' : ''}><b class="num">${i + 1}</b>${thumb(v)}<h3>${esc(v.t)}</h3></a></li>`; }).join('')}</ol></div></div>`;
const arrow = (d, label, path) => `<button type="button" data-go="${d}" aria-label="${label}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg></button>`;
// The menu. On phones podcast and topics fold into the lessons tab, with buttons at the top of those pages (.sub, .subnav).
const NAV = [['home', 'ראשי'], ['lessons', 'שיעורים'], ['podcast', 'פודקאסט'], ['topics', 'לפי נושא'], ['rebbe', 'רגע עם הרבי'], ['clips', 'חיזוק קצר'], ['articles', 'מאמרים'], ['about', 'על הרב']];
const UNDER = { podcast: 'lessons', topics: 'lessons' }, LESSON_TABS = [['lessons', 'שער הביטחון'], ['podcast', 'פודקאסט'], ['topics', 'לפי נושא']];
const ICON = {
  yt: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M23 7.2a3 3 0 0 0-2.1-2.1C19 4.6 12 4.6 12 4.6s-7 0-8.9.5A3 3 0 0 0 1 7.2 31 31 0 0 0 .5 12 31 31 0 0 0 1 16.8a3 3 0 0 0 2.1 2.1c1.9.5 8.9.5 8.9.5s7 0 8.9-.5a3 3 0 0 0 2.1-2.1 31 31 0 0 0 .5-4.8 31 31 0 0 0-.5-4.8zM9.7 15.1V8.9l5.8 3.1-5.8 3.1z"/></svg>',
  wa: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2zm5.3 14.1c-.2.6-1.3 1.2-1.8 1.2-.5.1-1 .2-3.3-.7-2.8-1.1-4.6-4-4.7-4.2-.1-.2-1.1-1.5-1.1-2.9s.7-2 1-2.3c.2-.3.5-.3.7-.3h.5c.2 0 .4 0 .6.5l.9 2.1c.1.2.1.4 0 .5l-.3.5-.4.4c-.1.2-.3.3-.1.6.2.3.8 1.3 1.7 2.1 1.2 1 2.1 1.3 2.4 1.5.3.1.5.1.6-.1l.9-1.1c.2-.3.4-.2.7-.1l2 1c.3.1.5.2.5.3.1.2.1.7-.1 1.3z"/></svg>',
  share: '<svg class="line" viewBox="0 0 24 24" aria-hidden="true"><circle cx="18" cy="5" r="3"/><circle cx="6" cy="12" r="3"/><circle cx="18" cy="19" r="3"/><path d="M8.6 10.6l6.8-4M8.6 13.4l6.8 4"/></svg>',
};
const wa = process.env.SITE_WA ?? SITE.whatsapp, ext = (href, cls, label, inner) => `<a class="${cls}" href="${esc(href)}" target="_blank" rel="noopener"${label ? ` aria-label="${label}"` : ''}>${inner}</a>`, sub1 = SITE.channel + '?sub_confirmation=1';
const social = `<span class="soc">${ext(SITE.channel, 'yt', 'ערוץ היוטיוב', ICON.yt) + (wa ? ext(wa, 'wa', 'קבוצת הוואטסאפ', ICON.wa) : '')}</span>`;
const navHref = (k) => u(k === 'home' ? '' : k === 'topics' ? 'nosim/' : k === 'about' ? 'odot/' : k === 'articles' ? 'maamarim/' : SERIES[k].path);
const chat = (text) => `https://wa.me/${SITE.phone}?text=${encodeURIComponent(text)}`, face = u('assets/face.jpg') + '?' + hash(readFileSync('src/face.jpg', 'latin1'));


const css = readFileSync('src/style.css', 'utf8');
const data = Object.values(V).map((v) => ({ id: v.id, t: v.t, n: v.n, k: v.k, l: v.len, q: v.full, p: v.d.join(' ').slice(0, 400) }));
const js = `const BASE=${JSON.stringify(BASE)},LESSONS=${JSON.stringify(LESSONS.map((x) => x[0]))},V=${JSON.stringify(data)};\n` + readFileSync('src/app.js', 'utf8') + readFileSync('src/motion.js', 'utf8');

// The picture shown when a link to the site is shared (WhatsApp and so on). Video pages show their own picture.
const SHARE = `${ORIGIN}${u('assets/share.jpg')}?${hash(readFileSync('src/share.jpg', 'latin1'))}`;
const pages = [];
const QUIET = new Set(); // pages kept out of search engines and the sitemap until approved
function page(path, { title, desc, nav, body, image, cls = '', foot = DAY, quiet }) {
  if (quiet) QUIET.add(path);
  const full = path ? `${title} | ${SITE.name}` : `${SITE.name} | ${SITE.rabbi}`;
  const out = `<!DOCTYPE html>
<html lang="he" dir="rtl" data-mode="day"><head><meta charset="utf-8"><script>(function(h){var m;try{m=localStorage.getItem('tov-mode')}catch(e){}var t=new Date().getHours();h.dataset.mode=m||(t>=6&&t<18?'day':'night');if('IntersectionObserver'in window&&!matchMedia('(prefers-reduced-motion:reduce)').matches){h.classList.add('rv-on');try{if(location.pathname===${JSON.stringify(BASE)}&&(document.referrer.indexOf(location.origin+${JSON.stringify(BASE)})||performance.getEntriesByType('navigation')[0].type==='reload'))h.classList.add('rise')}catch(e){}setTimeout(function(){if(!window.__rv)h.classList.remove('rv-on','rise')},3000)}})(document.documentElement)</script><meta name="viewport" content="width=device-width,initial-scale=1">
<title>${esc(full)}</title>${quiet ? '<meta name="robots" content="noindex">' : ''}<meta name="description" content="${esc(desc)}"><meta name="theme-color" content="#062f46">
<meta property="og:title" content="${esc(path ? title : SITE.name)}"><meta property="og:description" content="${esc(desc)}"><meta property="og:locale" content="he_IL"><meta property="og:type" content="website"><meta property="og:site_name" content="${esc(SITE.name)}"><meta property="og:image" content="${image || SHARE}">${image ? '' : `<meta property="og:image:type" content="image/jpeg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="${esc(`${SITE.name}, ${SITE.rabbi}`)}">`}<meta name="twitter:card" content="summary_large_image">${ORIGIN ? `<meta property="og:url" content="${ORIGIN + u(path)}">` : ''}${ORIGIN ? `<link rel="canonical" href="${ORIGIN + u(path)}">` : ''}
<link rel="icon" href="${u('assets/icon.svg')}" type="image/svg+xml">
<link rel="preconnect" href="https://fonts.googleapis.com"><link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link href="https://fonts.googleapis.com/css2?family=Amatic+SC:wght@700&family=Fredoka:wght@400;500;600;700&display=swap" rel="stylesheet">
<link rel="stylesheet" href="${u('assets/style.css')}?${hash(css)}"><script defer src="${u('assets/app.js')}?${hash(js)}"></script></head>
<body class="${cls}"><a class="skip" href="#main">דילוג לתוכן</a>
<header class="top"><span class="bh">ב״ה</span><div class="wrap"><a class="who" href="${u()}"${path === '' ? ' aria-current="page"' : ''}><img src="${avatar}" referrerpolicy="no-referrer" width="44" height="44" alt="">${SITE.rabbi}</a>
<nav aria-label="ראשי">${NAV.map(([k, t]) => `<a href="${navHref(k)}"${UNDER[k] ? ' class="sub"' : ''}${UNDER[nav] === k ? ' data-up' : ''}${nav === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>
${social}<button type="button" id="mode" aria-label="מעבר ללילה"><svg class="i-moon" viewBox="0 0 24 24" aria-hidden="true"><path stroke="none" d="M20.5 14.6A8.8 8.8 0 0 1 9.4 3.5a8.8 8.8 0 1 0 11.1 11.1z"/></svg><svg class="i-sun" viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="4.4" stroke="none"/><path d="M12 2.6v2M12 19.4v2M2.6 12h2M19.4 12h2M5.4 5.4l1.4 1.4M17.2 17.2l1.4 1.4M5.4 18.6l1.4-1.4M17.2 6.8l1.4-1.4"/></svg><span>לילה</span></button>
<div class="find" role="search"><input id="q" type="search" placeholder="חיפוש" aria-label="חיפוש סרטון" autocomplete="off"><div id="res" aria-live="polite" hidden></div></div></div></header>
<main id="main">${body}</main>
<div style="background:${foot}">${hills('#062f46', HB).replace('"hills"', '"foot-hills"')}</div>
<footer><div class="wrap"><div class="brand"><b>${SITE.name}</b>${SITE.rabbi}</div>
<nav class="index" aria-label="אינדקס האתר"><div><h2>באתר</h2><ul><li><a href="${u()}">דף הבית</a></li>${NAV.slice(1).map(([k, t]) => `<li><a href="${navHref(k)}">${t}</a></li>`).join('')}</ul></div>
<div><h2>לפי נושא</h2><ul>${TOPICS.map(([s, t]) => `<li><a href="${u('nosim/')}#${s}">${t}</a></li>`).join('')}</ul></div>
<div><h2>על הרב</h2><ul><li><a href="${u('odot/')}">היכרות עם הרב</a></li><li>${ext(chat('שלום הרב, הגעתי מהאתר ואשמח לקבוע פגישה.'), '', '', 'קביעת פגישה')}</li><li>${ext(chat('שלום הרב, הגעתי מהאתר ואשמח לתאם הרצאה.'), '', '', 'תיאום הרצאה')}</li><li>${ext(SITE.karmi, '', '', 'ארגון כרמי שלי')}</li><li>${ext(SITE.karmiGive, '', '', 'תרומה לכרמי שלי')}</li></ul></div>
<div><h2>להישאר בקשר</h2><ul><li>${ext(sub1, '', '', 'הרשמה לערוץ היוטיוב')}</li>${wa ? `<li>${ext(wa, '', '', 'קבוצת הוואטסאפ')}</li>` : ''}</ul></div></nav><small class="credit">${esc(SITE.credit)} <a href="mailto:${SITE.creditEmail}?subject=${encodeURIComponent(SITE.creditSubject)}&amp;body=${encodeURIComponent(SITE.creditBody)}" dir="ltr">${SITE.creditEmail}</a></small></div></footer>
</body></html>`;
  if (path === '404') writeFileSync('dist/404.html', out);
  else { pages.push(path); mkdirSync('dist/' + path, { recursive: true }); writeFileSync(`dist/${path}index.html`, out); }
}

/* ---------- build ---------- */
mkdirSync('dist/assets', { recursive: true });
writeFileSync('dist/assets/style.css', css); writeFileSync('dist/assets/app.js', js); copyFileSync('src/icon.svg', 'dist/assets/icon.svg'); copyFileSync('src/share.jpg', 'dist/assets/share.jpg'); copyFileSync('src/face.jpg', 'dist/assets/face.jpg'); copyFileSync('src/karmi.png', 'dist/assets/karmi.png');
mkdirSync('dist/assets/maamarim', { recursive: true }); for (const f of readdirSync('src/maamarim')) copyFileSync('src/maamarim/' + f, 'dist/assets/maamarim/' + f);
// Drop images/hero.* (and images/hero-mobile.*) to replace the drawn background.
const pics = readdirSync('images'), pic = (n) => pics.find((f) => new RegExp(`^${n}\\.(jpe?g|png|webp|avif)$`, 'i').test(f)), hero = pic('hero'), heroM = pic('hero-mobile');
for (const f of [hero, heroM]) if (f) copyFileSync('images/' + f, 'dist/assets/' + f);
const art = hero ? `<picture>${heroM ? `<source media="(max-width:700px)" srcset="${u('assets/' + heroM)}">` : ''}<img class="art" src="${u('assets/' + hero)}" alt=""></picture>` : readFileSync('src/hero-art.svg', 'utf8');

const L = SERIES.lessons.list, P = SERIES.podcast.list, first = L[0];
const shorts = (k) => `${head(SERIES[k].name, SERIES[k].sub, SERIES[k].path, `לכל ${SERIES[k].list.length} הקטעים`)}<div class="shorts">${SERIES[k].list.slice(0, 6).map((v) => short(v)).join('')}</div>`;
page('', { desc: SITE.lead, cls: 'home', nav: 'home', body: `
<section class="hero">${art}<div class="wrap"><div class="say"><h1>תחשוב טוב <br>יהיה טוב</h1><p>${SITE.lead}</p><a class="go" id="go" href="${vu(first)}">להתחיל משיעור 1</a></div></div></section>
<section class="band dark road-band"><div class="wrap">${head('הדרך לביטחון', SERIES.lessons.sub, 'shiurim/', 'לכל השיעורים')}</div>${trail(L)}${hills(DAY, HB)}</section>
<section class="band"><div class="wrap"><div class="mid"><h2>מה מעסיק אותך היום?</h2></div><div class="skies">${TOPICS.map(([s, t, ids]) => `<a href="${u('nosim/')}#${s}">${SCENES[s]}<div><h3>${t}</h3><span>${ids.length} סרטונים</span></div></a>`).join('')}</div></div>${hills('var(--dawn)')}</section>
<section class="band dawn"><div class="wrap">${head(SERIES.podcast.name, SERIES.podcast.sub, 'podcast/', 'לכל 12 הפרקים')}<div class="pod">${P.slice(0, 5).map((v) => card(v)).join('')}</div></div>${hills('var(--band)', HB)}</section>
<section class="band dark"><div class="wrap">${shorts('rebbe')}</div>${hills(DAY, HB)}</section>
<section class="band last"><div class="wrap">${shorts('clips')}<a class="meet" href="${u('odot/')}"><img loading="lazy" src="${face}" width="96" height="96" alt=""><div><h2>על הרב נטע גערליצקי</h2><p>משפיע, יועץ חינוכי ומטפל רגשי. הרצאות, פגישות וארגון "כרמי שלי".</p></div><span class="all">להכיר את הרב</span></a></div></section>` });

const tabs = (k) => `<nav class="subnav" aria-label="סוגי שיעורים">${LESSON_TABS.map(([x, t]) => `<a href="${navHref(x)}"${x === k ? ' aria-current="page"' : ''}>${t}</a>`).join('')}</nav>`;
const title = (t, sub, more = '', top = '') => `<div class="title">${top}<h1>${t}</h1><p>${sub}</p>${more}${hills(DAY, HB)}</div>`;
page('shiurim/', { title: SERIES.lessons.name, desc: SERIES.lessons.sub, nav: 'lessons', body: `${title(SERIES.lessons.name, SERIES.lessons.sub, '<p class="prog" id="prog" hidden></p>', tabs('lessons'))}<ol class="wrap zigs">${L.map((v, i) => `<li${i % 2 ? ' class="b"' : ''} style="--i:${i + 1}">${i ? '' : zigRoad(L.length)}<a href="${vu(v)}" data-id="${v.id}"><b class="num">${i + 1}</b>${thumb(v)}<h2>${esc(v.t)}</h2><p>${esc(v.d[0] || '')}</p></a></li>`).join('')}</ol>` });
page('podcast/', { title: SERIES.podcast.name, desc: SERIES.podcast.sub, nav: 'podcast', body: `${title(SERIES.podcast.name, SERIES.podcast.sub, '', tabs('podcast'))}<div class="wrap grid">${P.map((v) => card(v, 'h2')).join('')}</div>` });
for (const k of ['rebbe', 'clips']) page(SERIES[k].path, { title: SERIES[k].name, desc: SERIES[k].sub, nav: k, body: `${title(SERIES[k].name, SERIES[k].sub)}<div class="wrap shorts">${SERIES[k].list.map((v) => short(v, 'h2')).join('')}</div>` });
page('nosim/', { title: 'לפי נושא', desc: 'סרטונים על ביטחון בה׳ לפי מה שמעסיק אותך', nav: 'topics', body: `${title('מה מעסיק אותך היום?', 'שיעורים, פרקים וקטעים קצרים לפי נושא', '', tabs('topics'))}<div class="wrap"><nav class="jump" aria-label="נושאים">${TOPICS.map(([s, t]) => `<a href="#${s}">${t}</a>`).join('')}</nav>${TOPICS.map(([s, t, ids]) => `<section class="topic" id="${s}"><div class="banner">${SCENES[s].replace('xMidYMax', 'xMidYMid')}<h2>${t}</h2></div><div class="grid">${ids.map((id) => card(V[id])).join('')}</div></section>`).join('')}</div>` });

for (const v of Object.values(V)) {
  const S = SERIES[v.k], at = S.list.indexOf(v), prev = S.list[at - 1], next = S.list[at + 1];
  const tops = TOPICS.filter(([, , ids]) => ids.includes(v.id)), more = [...S.list.slice(at + 1), ...S.list.slice(0, at)].slice(0, 6);
  const player = `<div class="player" data-play="${v.id}"><button type="button" aria-label="ניגון: ${esc(v.t)}"><img ${v.s ? tall(v.id) : `src="${img(v.id, 'maxresdefault')}"`} alt=""><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M8 5.2v13.6L19 12z"/></svg></button></div>`;
  const about = `<div class="about"><p class="crumb"><a href="${u(S.path)}">${S.name}</a>${v.s ? '' : `, ${v.n} מתוך ${S.list.length}`}</p><h1>${esc(v.t)}</h1>
<div class="acts"><button type="button" id="done" aria-pressed="false">סמן כנצפה</button><a id="wa" href="https://wa.me/" target="_blank" rel="noopener" class="ic wa" aria-label="שליחה בוואטסאפ" title="שליחה בוואטסאפ">${ICON.wa}</a><button type="button" id="share" class="ic" aria-label="שיתוף" title="שיתוף">${ICON.share}</button><span id="said" role="status"></span></div>
${v.d.length ? `<div class="desc">${v.d.map((p) => `<p>${esc(p)}</p>`).join('')}</div>` : ''}${tops.length ? `<p class="tops">עוד בנושא: ${tops.map(([s, t]) => `<a href="${u('nosim/')}#${s}">${t}</a>`).join(', ')}</p>` : ''}${v.s && (prev || next) ? `<nav class="pn" aria-label="מעבר בין קטעים">${prev ? `<a href="${vu(prev)}" rel="prev">לקטע הקודם</a>` : ''}${next ? `<a href="${vu(next)}" rel="next">לקטע הבא</a>` : ''}</nav>` : ''}</div>`;
  const word = v.k === 'lessons' ? 'השיעור' : 'הפרק';
  page(`v/${v.id}/`, { title: v.t, desc: (v.d[0] || `${S.name}, ${SITE.rabbi}`).slice(0, 160), nav: v.k, cls: v.s ? 'vp is-short' : 'vp', foot: v.s ? DAY : 'var(--band)', image: img(v.id, v.s ? 'hqdefault' : 'hq720'), body: v.s
    ? `<div class="stage"><div class="wrap">${player}${about}</div></div><section class="band last"><div class="wrap">${head(`עוד מתוך ${S.name}`, '', S.path, 'לכל הקטעים')}<div class="shorts">${more.map((x) => short(x)).join('')}</div></div></section>`
    : `<div class="stage"><div class="wrap">${player}</div></div><div class="wrap info">${about}<div class="next">${next ? `<h2>${word} הבא</h2>${card(next)}` : `<h2>סיימת את הסדרה</h2>${all(S.path, 'חזרה לתחילת הדרך')}`}${prev ? `<a class="back" href="${vu(prev)}" rel="prev">חזרה ל${v.k === 'lessons' ? 'שיעור' : 'פרק'} ${at}</a>` : ''}</div></div>
<section class="band dark last"><div class="wrap sh"><h2>${v.k === 'lessons' ? 'הדרך לביטחון' : 'כל הפרקים'}</h2><div class="arrows">${arrow(-1, 'לקודמים', 'M9 5l7 7-7 7')}${arrow(1, 'לבאים', 'M15 5l-7 7 7 7')}</div></div>${trail(S.list, { strip: true, cur: v.id })}</section>` });
}
page('odot/', { title: 'על הרב', desc: 'הרב נטע גערליצקי: משפיע, יועץ חינוכי ומטפל רגשי. הרצאות, פגישות טיפול וארגון כרמי שלי.', nav: 'about', body: `${title(SITE.rabbi, 'משפיע, יועץ חינוכי ומטפל רגשי')}
<div class="wrap bio"><div class="intro"><img src="${face}" width="200" height="200" alt="הרב נטע גערליצקי">
<div><p>הרב נטע גערליצקי משמש משפיע בישיבת תומכי תמימים בלוד ומכהן כרב בית הכנסת "גבעת ליובאוויטש" שבעיר. הוא בעל תואר שני בייעוץ חינוכי. כבר קרוב לעשרים שנה הוא מלווה תמימים, הורים ומחנכים.</p>
<p>עיקר עיסוקו הוא בביטחון בה׳, כפי שהוא עולה משיחות הרבי ומאגרותיו. את תורת הביטחון הוא מנחיל בשיעוריו על <a href="${u('shiurim/')}">"שער הביטחון"</a>, בפודקאסט <a href="${u('podcast/')}">"ביטחון לחיים"</a>, במדוריו בעיתונות החב"דית ובקבוצת וואטסאפ שמונה אלפי חברים.</p></div></div>
<div class="boxes"><section class="box"><h2>טיפול רגשי</h2><p>בקליניקה הפרטית שלו הרב מטפל בנערים ובמבוגרים, בין השאר בשיטת TAT, ברוח היהדות והחסידות.</p><div class="btns">${ext(chat('שלום הרב, הגעתי מהאתר ואשמח לקבוע פגישה.'), 'wago', '', ICON.wa + 'לקביעת פגישה בוואטסאפ')}</div></section>
<section class="box"><h2>הרצאות והתוועדויות</h2><p>הרב מרצה ומתוועד ברחבי הארץ בנושאי ביטחון וחינוך, ועל ההתמודדות עם אתגרי החיים.</p><div class="btns">${ext(chat('שלום הרב, הגעתי מהאתר ואשמח לתאם הרצאה.'), 'wago', '', ICON.wa + 'לתיאום הרצאה בוואטסאפ')}</div></section>
<section class="box"><div class="bh2"><h2>ארגון "כרמי שלי"</h2><img class="logo" src="${u('assets/karmi.png')}" width="74" height="60" alt="הלוגו של כרמי שלי"></div><p>הרב נמנה עם מייסדי הארגון ומשמש מנהלו הרוחני. "כרמי שלי" עומד לצד תלמידי ישיבות תומכי תמימים, הוריהם וצוותי הישיבות, ומפעיל בין השאר קו ייעוץ אנונימי לבחורים.</p><div class="btns">${ext(SITE.karmi, 'all', '', 'לאתר הארגון')}${ext(SITE.karmiGive, 'go', '', 'לתרומה')}</div></section></div></div>` });

// Articles: pictures of the printed columns. A click opens the full page in a viewer; without script the link opens the picture itself.
const artf = (f) => u(`assets/maamarim/${f}.jpg`);
page('maamarim/', { title: 'מאמרים', desc: 'מאמרים של הרב נטע גערליצקי על ביטחון בה׳, חינוך והתמודדות עם אתגרי החיים.', nav: 'articles', body: `${title('מאמרים', 'מדורים של הרב בעיתונות החב"דית: ביטחון, חינוך והתמודדות')}
<div class="wrap arts">${ARTICLES.map(([name, by, list]) => `<section class="aser"><header class="sh"><div><h2>${name}</h2><p>${esc(by)}</p></div></header><div class="agrid">${list.map(([f, t]) => `<a class="acard" href="${artf(f)}" data-art><span class="ath"><img loading="lazy" src="${artf(f + '-s')}" width="480" height="400" alt=""></span><h3>${esc(t)}</h3></a>`).join('')}</div></section>`).join('')}
<section class="aser"><header class="sh"><div><h2>באתרים אחרים</h2><p>מאמרים של הרב שהתפרסמו ברשת</p></div></header><ul class="aweb">${ARTICLES_WEB.map(([h, t, site]) => `<li>${ext(h, '', '', `<b>${esc(t)}</b><span>${esc(site)}</span>`)}</li>`).join('')}</ul></section></div>
<dialog id="viewer" aria-label="המאמר"><div class="vbar"><a id="vopen" href="#" target="_blank" rel="noopener">פתיחה בגודל מלא</a><button type="button" id="vclose" aria-label="סגירה">✕</button></div><img id="vimg" alt=""></dialog>
<script>(function(){var d=document.getElementById('viewer'),im=document.getElementById('vimg'),op=document.getElementById('vopen');if(!d.showModal)return;
document.querySelectorAll('[data-art]').forEach(function(a){a.addEventListener('click',function(e){e.preventDefault();im.src=a.href;im.alt=a.textContent;op.href=a.href;d.showModal();d.scrollTop=0})});
document.getElementById('vclose').onclick=function(){d.close()};d.addEventListener('click',function(e){if(e.target===d)d.close()});d.addEventListener('close',function(){im.removeAttribute('src')})})()</script>` });
page('404', { title: 'הדף לא נמצא', desc: 'הדף לא נמצא', body: title('הדף לא נמצא', 'ייתכן שהקישור השתנה. אפשר לחפש למעלה או לעבור לשיעורים.', `<a class="go" href="${u('shiurim/')}">לכל השיעורים</a>`) });
if (ORIGIN) writeFileSync('dist/sitemap.xml', `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${pages.filter((p) => !QUIET.has(p)).map((p) => `<url><loc>${ORIGIN + u(p)}</loc></url>`).join('')}</urlset>`);
console.log(`נבנו ${pages.length} עמודים, ${Object.keys(V).length} סרטונים.`);
