{
'use strict';
const TZ = 'Europe/Zurich';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

/* ---------- language: EN / DE / FR, remembered in this browser (shared with the Klosters page) ---------- */
const LANGS = ['en', 'de', 'fr', 'pl', 'ro'];
let lang = (() => {
  try { const q = new URLSearchParams(location.search).get('lang'); if (LANGS.includes(q)) return q; const s = localStorage.getItem('lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  const n = (navigator.language || 'en').slice(0, 2).toLowerCase(); return LANGS.includes(n) ? n : 'en';
})();
const LOC = () => ({en:'en-GB', de:'de-CH', fr:'fr-CH', pl:'pl-PL', ro:'ro-RO'})[lang];
function t(k, v = {}) { const d = window.I18N && window.I18N[lang]; const str = (lang !== 'en' && d && d[k]) || k; return str.replace(/\{(\w+)\}/g, (m, x) => v[x] != null ? v[x] : m); }
const COMPASS = {en:['N','NE','E','SE','S','SW','W','NW'], de:['N','NO','O','SO','S','SW','W','NW'], fr:['N','NE','E','SE','S','SO','O','NO'], pl:['N','NE','E','SE','S','SW','W','NW'], ro:['N','NE','E','SE','S','SV','V','NV']};
const compass = deg => deg == null || isNaN(deg) ? '' : COMPASS[lang][Math.round(((+deg % 360) + 360) % 360 / 45) % 8];

// Optional Google browser key (Routes API only). Empty = car map on tap only.
const GOOGLE_KEY = '';

function zurichNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', weekday:'short', hourCycle:'h23'})
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return {min: (+p.hour) * 60 + (+p.minute), wd: p.weekday, date: `${p.year}-${p.month}-${p.day}`};
}
const zDate = d => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(d));
const toMin = hm => { const m = /(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
const inTxt = m => m < 60 ? `${m} min` : fmtDur(m);

const SOON = 360; // beyond 6 h, show a day and time instead of a countdown
const fmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const atTime = m => { const d = Date.now() + m * 60000; return `${dayWord(d)} ${hhmm(d)}`; };
const inSfx = m => m <= SOON ? ' · ' + t('in {d}', {d:inTxt(m)}) : '';
const inShort = m => m > SOON ? dayWord(Date.now() + m * 60000) : inTxt(m);
const hhmm = d => new Date(d).toLocaleTimeString('de-CH', {hour:'2-digit', minute:'2-digit', timeZone: TZ});
const stamp = () => hhmm(Date.now());
const dayWord = d => { const z = zDate(d); if (z === zurichNow().date) return t('today'); return z === zDate(Date.now() + 86400000) ? t('tomorrow') : new Date(d).toLocaleDateString(LOC(), {weekday:'short', timeZone: TZ}); };
// this page shares its origin (and so localStorage) with /klosters/: prefix every cache key
const P = 'trin:';
const store = {
  get(k, maxMs) { try { const c = JSON.parse(localStorage.getItem(P + k) || 'null'); return c && (maxMs == null || Date.now() - c.t < maxMs) ? c : null; } catch (e) { return null; } },
  set(k, d) { try { localStorage.setItem(P + k, JSON.stringify({t: Date.now(), d})); } catch (e) {} },
};

/* ---------- authoritative sources ---------- */
const XP = 'https://www.xplores.ch/api/public/resorts/laax/'; // the live data behind laax.com (LAAX Live, LAAX Map, webcams)
const SLF_API = 'https://aws.slf.ch/api/bulletin/caaml/en/json';
const LX = p => `https://www.laax.com/${lang === 'de' ? 'de' : 'en'}/${p}`;
const SRCS = {
  en: {slf: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/', meteo: 'https://www.meteoswiss.admin.ch/local-forecasts/trin/7014.html'},
  de: {slf: 'https://www.slf.ch/de/lawinenbulletin-und-schneesituation/', meteo: 'https://www.meteoschweiz.admin.ch/lokalprognose/trin/7014.html'},
  fr: {slf: 'https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/', meteo: 'https://www.meteosuisse.admin.ch/previsions-locales/trin/7014.html'},
};
const SRC = {
  meas: st => `https://www.meteoswiss.admin.ch/services-and-publications/applications/measurement-values-and-measuring-networks.html#param=messnetz-automatisch&station=${st}`,
};
const srcOf = k => (SRCS[lang] && SRCS[lang][k]) || SRCS.en[k];
['slf', 'meteo'].forEach(k => Object.defineProperty(SRC, k, {get: () => srcOf(k)}));
Object.defineProperty(SRC, 'cma', {get: () => SRC.meas('CMA')});
[['hours', 'opening-hours'], ['map', 'map'], ['cams', 'webcams'], ['snow', 'weather']].forEach(([k, p]) => Object.defineProperty(SRC, k, {get: () => LX(p)}));
// marks data typed into the page by hand (not fetched live), with when it was last checked
// tap a "Not live" chip to see what it means (title tooltips don't show on phones)
document.addEventListener('click', e => {
  const c = e.target.closest('.fixed'); if (!c) return;
  e.preventDefault(); e.stopPropagation();
  const next = c.nextElementSibling;
  if (next && next.classList.contains('fixedtip')) next.remove();
  else c.insertAdjacentHTML('afterend', `<small class="fixedtip">${esc(c.title)}</small>`);
}, true);
const fixedChip = (when = 'Dec 2026') => `<span class="fixed" title="${esc(t('Entered by hand, not live. Last checked {d}.', {d: when}))}">${esc(t('Not live'))}</span>`;
const srcLink = (url, label = 'Source') => `<a class="srcl" href="${esc(url)}" target="_blank" rel="noopener">${esc(label)} ↗</a>`;
const timetableUrl = (from, to, d) => { const p = new Intl.DateTimeFormat('de-CH', {timeZone: TZ, day:'2-digit', month:'2-digit', year:'numeric', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(new Date(d)).reduce((o, x) => (o[x.type] = x.value, o), {});
  return `https://search.ch/fahrplan/?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&date=${p.day}.${p.month}.${p.year}&time=${p.hour}:${p.minute}`; };
const L10 = o => !o ? '' : (o[lang] || o.en || o.de || '');

/* ---------- freshness ---------- */
const fresh = {};
const mark = k => { fresh[k] = Date.now(); $('#updated').textContent = stamp(); };
const STALE = 15 * 60000;

/* ---------- header chips (each jumps to its tab) ---------- */
const CHIPS = {};
const CHIP_ORDER = ['aval', 'wind', 'snow', 'train', 'coop'];
const CHIP_GO = {aval:'mountain/snow', wind:'weather/meteo', snow:'weather/forecast', train:'travel', coop:'village'};
const CHIP_SRC = {aval:'report', wind:'meteo', snow:'weather', train:'chipTrain', coop:''};
function chip(key, text, tone = '') { CHIPS[key] = text ? {text, tone} : null; renderChips(); }
function renderChips() {
  $('#chips').innerHTML = CHIP_ORDER.filter(k => CHIPS[k]).map(k => {
    const c = CHIPS[k], src = CHIP_SRC[k], old = src && fresh[src] && Date.now() - fresh[src] > (src === 'weather' ? 3 * STALE : STALE);
    return `<button type="button" class="${esc(c.tone)}${old ? ' stale' : ''}" data-go="${CHIP_GO[k]}">${esc(c.text)}${old ? ' ' + esc(t('· old')) : ''}</button>`;
  }).join('');
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { const [tb, sec] = b.dataset.go.split('/'); setTab(tb, sec); } });

/* =========================================================
   1. Lifts, snow (LAAX's own live data via xplores) + avalanches (SLF)
   ========================================================= */
// Bases closest to Trin first: Flims (FlemX, Arena Express), then Laax Murschetg, then Falera; everything else is "up the mountain".
const BASES = [
  {name:'Flims', short:'Flims', home:true, main:'flemx flims - foppa', groups:['FlemX', 'Arena Express'], note:'FlemX and Arena Express valley station, about 10 min by bus 81 from Trin'},
  {name:'Laax', short:'Laax', home:true, main:'lsb 1 laax murschetg - crap sogn gion', groups:['Aerial cableway LAAX', '12-seater gondola lift Laax - Curnius'], note:'Murschetg valley station, via Flims on bus 81'},
  {name:'Falera', short:'Falera', main:'sb 4 falera - curnius', groups:['Chairlift Falera']},
  {name:'Up the mountain', short:'Mountain', main:'gb 8 fuorcla - vorab', rest:true},
];
async function fetchLifts() {
  const r = await fetch(XP + 'opening-hours?season=winter', {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  const lifts = (d.lifts || []).filter(l => (l.seasons || []).includes('winter')).map(l => ({id: l.id, title: l.name, status: l.status, msg: l.message, reason: l.closureReason,
    start: l.today?.start || '', lastUp: l.today?.lastUp || '', lastDown: l.today?.lastDown || '', end: l.today?.end || '', next: l.nextOpening?.time || ''}));
  const groups = (d.liftGroups || []).map(g => ({name: g.name?.en || '', ids: g.liftIds || []}));
  return {lifts, groups, next: d.nextOpening};
}
async function fetchWx() {
  const r = await fetch(XP + 'weather?locale=en', {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  return {summary: d.summary || {}, stations: (d.weather?.stations || []).map(s => ({label: s.label, el: s.elevationMeters || s.snow?.place?.elevationMeters, temp: s.temperature, wind: s.wind, snow: s.snow}))};
}
const SLF_REG = {'CH-5124':'Flims', 'CH-5121':'Calanda', 'CH-5211':'Northern Tujetsch'};
const LV = {low:1, moderate:2, considerable:3, high:4, very_high:5};
async function fetchSlf() {
  const r = await fetch(SLF_API, {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
  return ((await r.json()).bulletins || []).map(b => {
    const regs = (b.regions || []).map(x => x.regionID).filter(id => SLF_REG[id]); if (!regs.length) return null;
    const dr = (b.dangerRatings || []).slice().sort((a, c) => (LV[c.mainValue] || 0) - (LV[a.mainValue] || 0))[0] || {};
    const sub = dr.customData?.CH?.subdivision, pr = (b.avalancheProblems || [])[0];
    return {regs, level: LV[dr.mainValue] || 0, sign: sub === 'plus' ? '+' : sub === 'minus' ? '-' : '', validTo: b.validTime?.endTime,
      pr: pr ? {type: pr.problemType, lower: pr.elevation?.lowerBound, upper: pr.elevation?.upperBound, aspects: pr.aspects || []} : null};
  }).filter(Boolean);
}

// Times come from the operator's plan for today; the countdown is ours, the open/closed decision is theirs.
function liftNow(item, now) {
  if (!item) return {cls:'off', pill:t('No data'), msg:t('Not in today’s report'), open:false};
  const a = toMin(item.start), b = toMin(item.lastUp || item.end), down = toMin(item.lastDown || item.end);
  if (item.status === 'closed' || a == null) return {cls:'off', pill:t('Closed'), msg: L10(item.msg) || t('Closed today'), open:false};
  if (now.min < a) return {cls:'soon', pill:t('Opens {t}', {t:item.start}), msg:(a - now.min > SOON ? t('First ride up at {t}', {t:fmm(a)}) : t('First ride up in {d}', {d:inTxt(a - now.min)})), open:true};
  if (now.min < b) return {cls:'run', pill: item.status === 'open' ? t('Running') : t('Planned'), msg:(b - now.min > SOON ? t('Last ride up at {t}', {t:fmm(b)}) : t('Last ride up in {d}', {d:inTxt(b - now.min)})), open:true, running: item.status === 'open', closingSoon: b - now.min <= 90, left: inTxt(b - now.min)};
  if (down != null && now.min < down) return {cls:'down', pill:t('Uphill over'), msg:(t('Last ride down {t}', {t:fm(down)}) + inSfx(down - now.min)), open:true};
  const nx = toMin(item.next) ?? a;
  return {cls:'down', pill:t('Closed for today'), msg:(t('Opens tomorrow at {t}', {t:fm(nx)}) + inSfx(1440 - now.min + nx)), open:true, shut:true, wait: inTxt(1440 - now.min + nx), first: fm(nx)};
}
const fm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const dot = st => `<i class="dot ${st === 'open' ? 'on' : ''}"></i>`;
const liftState = i => i.status === 'open' ? t('open') : i.status === 'closed' ? (L10(i.msg) || t('closed')) : (i.start ? `${i.start}–${i.lastUp || i.end}` : t('closed'));

function cardBody({B, s, li, item}) {
  const open = li.filter(i => i.status === 'open').length;
  return `${B.note ? `<p class="tt">${esc(t(B.note))}</p>` : ''}${s.msg ? `<p class="msg">${esc(s.msg)}</p>` : ''}
    ${item && item.start && item.status !== 'closed' ? `
    <div class="times">
      <div>${esc(t('First up'))}<strong>${esc(item.start)}</strong></div>
      <div>${esc(t('Last up'))}<strong>${esc(item.lastUp || item.end || '–')}</strong></div>
      <div>${esc(t('Last down'))}<strong>${esc(item.lastDown || item.end || '–')}</strong></div>
    </div>` : ''}
    <p class="tt">${srcLink(SRC.hours, t('Official hours'))} ${srcLink(SRC.map, t('LAAX Map'))}</p>
    <div class="counts"><span><b>${open}</b>/${li.length} ${esc(t('lifts running now'))}</span></div>
    <ul class="all lifts">${li.map(i => `<li>${dot(i.status)}<span>${esc(L10(i.title))}</span><small>${esc(liftState(i))}</small></li>`).join('')}</ul>`;
}

let lastRep = null;
function renderReport(rep) {
  const openIdx = sel => [...document.querySelectorAll(sel + ' details')].map((d, i) => d.open ? i : -1).filter(i => i >= 0);
  const keep = {list: openIdx('#liftList'), others: openIdx('#liftOthers')};
  renderReportInner(rep);
  const restore = (sel, idx) => { const ds = document.querySelectorAll(sel + ' details'); idx.forEach(i => { if (ds[i]) ds[i].open = true; }); };
  if (lastRep) { restore('#liftList', keep.list); restore('#liftOthers', keep.others); }
  lastRep = rep;
}
function renderReportInner(rep) {
  const now = zurichNow();
  if (rep.lifts) {
    const L = rep.lifts, byName = n => L.lifts.find(i => norm(i.title?.en) === n);
    const used = new Set();
    const cards = BASES.map(B => {
      let li;
      if (B.rest) li = L.lifts.filter(i => !used.has(i.id));
      else { const ids = L.groups.filter(g => B.groups.includes(g.name)).flatMap(g => g.ids); li = ids.map(id => L.lifts.find(x => x.id === id)).filter(Boolean); }
      li.forEach(i => used.add(i.id));
      const item = byName(B.main);
      return {B, li, item, s: liftNow(item, now)};
    });
    // "Up the mountain" is computed last but shown last too; keep the order of BASES
    let openRows = []; try { openRows = JSON.parse(localStorage.getItem(P + 'openLifts') || '[]'); } catch (e) {}
    $('#liftList').innerHTML = cards.filter(c => c.B.home).map(c => `
      <article class="lift home${c.s.open ? '' : ' closed'}">
        <div class="hd"><h3>${esc(t(c.B.name))}</h3><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span></div>
        ${cardBody(c)}
      </article>`).join('');
    $('#liftOthers').innerHTML = cards.filter(c => !c.B.home).map(c => `
      <details class="lrow${c.s.open ? '' : ' closed'}" data-lift="${esc(c.B.name)}"${openRows.includes(c.B.name) ? ' open' : ''}>
        <summary><span class="ln">${esc(t(c.B.name))}</span><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span><span class="lt">${c.item && c.item.start && c.s.open ? esc(`${c.item.start}–${c.item.lastUp || c.item.end}`) : ''}</span></summary>
        <div class="lbody">${cardBody(c)}</div>
      </details>`).join('');
    const sm = rep.wx?.summary || {};
    const planned = L.lifts.filter(i => i.status !== 'closed' && i.start).length;
    $('#liftsTitle').textContent = sm.lifts ? t('{n} of {m} lifts running now · {p} scheduled', {n:sm.lifts.open, m:sm.lifts.total, p:planned}) : t('Lifts');
    const home = cards.filter(c => c.B.home);
    let sum = home.map(c => `${t(c.B.short)}: ${c.s.pill.toLowerCase()}${c.s.running || c.s.cls === 'soon' ? ' ' + t('(last up {t})', {t:c.item.lastUp || c.item.end}) : ''}`).join(' · ') + '.';
    const f = home[0];
    if (f.s.shut) sum += ' ' + t('First FlemX up from Flims tomorrow at {t}.', {t:f.s.first});
    const late = home.find(c => c.s.closingSoon);
    if (late) sum += ' ' + t('{a}: last ride up in {d}.', {a:t(late.B.short), d:late.s.left});
    if (sm.slopesOpen) sum += ' ' + t('{n} of {m} runs open.', {n:sm.slopesOpen.open, m:sm.slopesOpen.total});
    $('#summary').textContent = sum;
  }

  // snow: LAAX's own stations (measured where they say so, otherwise their estimate)
  const st = rep.wx?.stations || [];
  $('#stations').innerHTML = st.length ? st.map(s => {
    const sn = s.snow || {}, est = sn.kind === 'estimated';
    const depth = est && sn.range ? `${sn.range.from}–${sn.range.to} cm` : sn.height != null ? `${sn.height} cm` : '–';
    const where = sn.place?.label && sn.place.label !== s.label ? t('at {p}', {p:sn.place.label}) + ' · ' : '';
    const g = s.wind?.gust;
    return `<div class="stn"><div class="sh"><strong>${esc(s.label)}</strong><small>${s.el ? s.el + ' m' : ''}</small></div>
      <div class="sd">${esc(depth)}</div><div class="sf${g >= 50 ? ' gust' : ''}">${esc(where)}${esc(est ? t('estimate') : t('measured {t}', {t:sn.updatedAt ? hhmm(sn.updatedAt) : ''}))}<br>
      ${sn.new24h != null ? esc(t('new {a} (24 h)', {a:sn.new24h + ' cm'})) + '<br>' : ''}${s.temp != null ? esc(s.temp + ' °C') + ' · ' : ''}${s.wind ? esc(t('wind {v} km/h {d}', {v:Math.round(s.wind.max) + (g ? '/' + Math.round(g) : ''), d:s.wind.direction || ''})) : ''}</div></div>`;
  }).join('') : `<p class="muted">${esc(t('No station data.'))}</p>`;
  const sm = rep.wx?.summary;
  if (sm?.snowHeight) $('#snowNote').textContent = t('Snow depth {h} cm at La Fuorcla (2325 m), +{n} cm in 24 h.', {h:sm.snowHeight.height, n:sm.snowHeight.new24h ?? 0});

  // avalanche
  const LEVEL = ['', 'Low', 'Moderate', 'Considerable', 'High', 'Very high'];
  const PROB = {persistent_weak_layers:'Persistent weak layers', wind_slab:'Wind slab', new_snow:'New snow', wet_snow:'Wet snow', gliding_snow:'Gliding snow', favourable_situation:'No distinct avalanche problem', no_distinct_avalanche_problem:'No distinct avalanche problem'};
  const groups = [];
  for (const b of rep.slf || []) {
    const key = [b.level, b.sign, b.pr?.type, b.pr?.lower, b.pr?.upper, (b.pr?.aspects || []).join(), b.validTo].join('|');
    const g = groups.find(x => x.key === key);
    if (g) g.regs.push(...b.regs); else groups.push({key, b, regs: [...b.regs]});
  }
  groups.sort((a, c) => c.b.level - a.b.level);
  const order = Object.keys(SLF_REG);
  const elev = p => p.lower ? t('above {m} m', {m:p.lower}) : p.upper ? t('below {m} m', {m:p.upper}) : t('all elevations');
  const asp = a => a.length === 8 ? t('all aspects') : t('facing {a}', {a:a.map(x => ({en:x, pl:x, de:x.replace(/E/g, 'O'), fr:x.replace(/W/g, 'O'), ro:x.replace(/W/g, 'V')})[lang]).join(' ')});
  $('#aval').innerHTML = groups.length ? groups.map(({b, regs}) => `<div class="av lv${b.level}"><div class="lvl">${esc(b.level)}${esc(b.sign)}</div>
      <div><strong>${esc(t(LEVEL[b.level] || ''))} · ${esc(regs.sort((x, y) => order.indexOf(x) - order.indexOf(y)).map(r => t(SLF_REG[r])).join(', '))}</strong>
      <small>${b.pr ? esc(`${t(PROB[b.pr.type] || b.pr.type)}, ${elev(b.pr)}, ${asp(b.pr.aspects)}`) : esc(t('No particular problem listed'))}<br>${b.validTo ? esc(t('valid until {d} {t}', {d:dayWord(b.validTo), t:hhmm(b.validTo)})) : ''}</small></div></div>`).join('') + `<p class="tt">${srcLink(SRC.slf, t('SLF avalanche bulletin'))}</p>`
    : `<p class="muted">${esc(t('No avalanche bulletin in the feed right now.'))} ${srcLink(SRC.slf, t('SLF avalanche bulletin'))}</p>`;
  const fl = groups.find(g => g.regs.includes('CH-5124')) || groups[0];
  if (fl) chip('aval', t('Avalanche {l}', {l:`${fl.b.level}${fl.b.sign}`}), 'lv' + fl.b.level);
  $('#srcMountain').textContent = t('Lifts, times and snow: LAAX’s own live data (the same feed as laax.com and the LAAX Map). Avalanches: SLF. Checked {t}.', {t:hhmm(fresh.report || Date.now())});
}
$('#liftOthers').addEventListener('toggle', () => {
  try { localStorage.setItem(P + 'openLifts', JSON.stringify($$('#liftOthers details.lrow[open]').map(d => d.dataset.lift))); } catch (e) {}
}, true);

async function loadReport(force) {
  const cached = store.get('report', 5 * 60000);
  if (cached && !force) { fresh.report = cached.t; renderReport(cached.d); $('#updated').textContent = hhmm(cached.t); return; }
  const old = store.get('report')?.d || {};
  const [lf, wx, sf] = await Promise.allSettled([fetchLifts(), fetchWx(), fetchSlf()]);
  const rep = {lifts: lf.status === 'fulfilled' ? lf.value : old.lifts, wx: wx.status === 'fulfilled' ? wx.value : old.wx, slf: sf.status === 'fulfilled' ? sf.value : old.slf};
  if (!rep.lifts) {
    $('#liftList').innerHTML = `<p class="muted">${esc(t("The live lift report didn't load."))} ${srcLink(SRC.hours, 'laax.com')}</p>`;
    $('#summary').textContent = t('Live lift report unavailable right now.');
  }
  if (lf.status === 'fulfilled') { store.set('report', rep); mark('report'); }
  renderReport(rep);
}

/* =========================================================
   2. Webcams — the list and current frames come from LAAX's webcam feed; Trin's own cam first
   ========================================================= */
let camData = null;
async function loadCams() {
  try {
    const r = await fetch(XP + 'webcams?season=default&includeFrames=1', {cache: 'no-store'}); if (!r.ok) throw new Error(r.status);
    camData = ((await r.json()).webcams || []).filter(c => c.frame?.card?.src);
  } catch (e) { if (!camData) { $('#camList').innerHTML = `<p class="muted">${esc(t('Webcam image not available right now.'))} ${srcLink(SRC.cams, t('Official webcams'))}</p>`; return; } }
  renderCams();
}
const camOrder = c => c.name?.en === 'Trin' ? -1 : (c.displayOrder?.winter ?? 999);
function camFig(c) {
  const wide = c.frame.full && c.frame.full.width / c.frame.full.height > 2.2;
  const src = (c.frame.card.srcSet || '').split(',').map(s => s.trim().split(' ')[0]).filter(Boolean).pop() || c.frame.card.src;
  const when = c.frame.capturedAt ? hhmm(c.frame.capturedAt) : '';
  const old = c.frame.capturedAt && Date.now() - new Date(c.frame.capturedAt) > 3 * 3600000;
  return `<figure class="cam${wide ? ' wide pano' : ''}">
    <div class="frame"><a href="${esc(c.frame.full?.src || src)}" target="_blank" rel="noopener"><img loading="lazy" alt="${esc(t('{n} webcam', {n:L10(c.name)}))}" src="${esc(src)}"></a></div>
    <figcaption><span class="cn">${esc(L10(c.name))} <small>${c.altitudeMeters ? c.altitudeMeters + ' m · ' : ''}${esc(when)}${old ? ' ' + esc(t('(old)')) : ''}${c.type === 'roundshot' ? ' · 360°' : ''}</small></span><a class="mini" href="${esc(LX('webcams/' + c.id))}" target="_blank" rel="noopener">${esc(c.type === 'roundshot' ? t('Play 360°') : t('Open'))} ↗</a></figcaption>
  </figure>`;
}
function renderCams() {
  if (!camData) return;
  const list = camData.slice().sort((a, b) => camOrder(a) - camOrder(b));
  const valley = list.filter(c => (c.groups || c.locations || []).includes('valley')), mtn = list.filter(c => !valley.includes(c));
  const sec = (title, cs) => { let html = `<h3 class="group">${esc(t(title))} <small>${esc(t('stills loaded {t}', {t:stamp()}))} · ${srcLink(SRC.cams, t('Official webcams'))}</small></h3>`, row = [];
    const flush = () => { if (row.length) { html += `<div class="camrow">${row.join('')}</div>`; row = []; } };
    cs.forEach(c => { const f = camFig(c); if (f.includes(' pano')) { flush(); html += f; } else row.push(f); }); flush(); return html; };
  $('#camList').innerHTML = sec('Villages & valley', valley) + sec('On the mountain', mtn);
  $$('#camList img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = t('Webcam image not available right now.'); img.replaceWith(ph);
  }, {once:true}));
  mark('cams');
}
const heroWide = matchMedia('(min-width: 900px)');
async function renderHero() {
  if (!heroWide.matches) return;
  if (!camData) { try { const r = await fetch(XP + 'webcams?season=default&includeFrames=1'); camData = ((await r.json()).webcams || []).filter(c => c.frame?.card?.src); } catch (e) { return; } }
  const c = camData.find(x => x.name?.en === 'Trin') || camData[0]; if (!c) return;
  $('#heroImg').src = c.frame.card.src;
  $('#heroTime').textContent = t('photo {t}', {t:hhmm(c.frame.capturedAt)});
}
heroWide.addEventListener('change', renderHero);

/* =========================================================
   3. Forecast (Open-Meteo)
   ========================================================= */
const SPOTS = [
  {n:'Trin', lat:46.8282, lon:9.3615, el:880},
  {n:'Flims', lat:46.8350, lon:9.2840, el:1080},
  {n:'Laax Murschetg', lat:46.8200, lon:9.2630, el:1100},
  {n:'Crap Sogn Gion', lat:46.8410, lon:9.2190, el:2228},
  {n:'Crap Masegn', lat:46.8423, lon:9.1800, el:2468},
  {n:'Vorab glacier', lat:46.8770, lon:9.1690, el:3018},
];
const WMO = {0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',51:'Drizzle',53:'Drizzle',55:'Drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm',99:'Thunderstorm'};
const snowTxt = v => v >= 1 ? `<b class="snow">${esc(t('{n} cm snow', {n:Math.round(v)}))}</b>` : esc(v > 0 ? t('a dusting') : t('no snow'));
const wmo = c => WMO[c] ? t(WMO[c]) : '—';
const ICON_SUN = '<circle cx="32" cy="32" r="11" fill="#f5b301"/><g stroke="#f5b301" stroke-width="4" stroke-linecap="round"><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/></g>';
const ICON_MOON = '<path d="M38 12a20 20 0 1 0 14 30 16 16 0 0 1-14-30z" fill="#c9b458"/>';
const cloud = (x = 0, y = 0, fill = 'var(--cloud)') => `<path transform="translate(${x} ${y})" d="M18 50h30a11 11 0 0 0 0-22 15 15 0 0 0-28-3 10 10 0 0 0-2 25z" fill="${fill}"/>`;
function icon(code, night, size = 40) {
  const c = +code, k = c <= 1 ? 'clear' : c === 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : 'rain';
  const sky = night ? ICON_MOON : ICON_SUN;
  let g;
  if (code == null || isNaN(c)) return '';
  if (k === 'clear') g = sky;
  else if (k === 'partly') g = `<g transform="translate(-8 -8) scale(.8)">${sky}</g>${cloud(4, 6)}`;
  else if (k === 'cloud') g = cloud(-2, -6, 'var(--cloud2)') + cloud(4, 2);
  else if (k === 'fog') g = cloud(0, -8) + '<g stroke="var(--muted)" stroke-width="4" stroke-linecap="round"><path d="M12 50h40M18 58h30"/></g>';
  else if (k === 'rain') g = cloud(0, -8) + '<g stroke="#2f80ed" stroke-width="4" stroke-linecap="round"><path d="M22 48l-3 8M33 48l-3 8M44 48l-3 8"/></g>';
  else if (k === 'snow') g = cloud(0, -8) + '<g fill="#5aa9e6"><circle cx="21" cy="52" r="3.5"/><circle cx="32" cy="57" r="3.5"/><circle cx="43" cy="52" r="3.5"/></g>';
  else g = cloud(0, -8) + '<path d="M34 42l-9 12h7l-4 10 12-14h-7l4-8z" fill="#f5b301"/>';
  return `<svg class="ico" width="${size}" height="${size}" viewBox="0 0 64 64" aria-hidden="true">${g}</svg>`;
}
const isNight = ms => { const hh = +new Intl.DateTimeFormat('en-GB', {timeZone: TZ, hour:'2-digit', hourCycle:'h23'}).format(new Date(ms)); return hh < 7 || hh >= 17; };
function renderWeather(d) {
  $('#wx').innerHTML = d.map((w, i) => {
    const s = SPOTS[i], c = w.current, y = w.daily, gust = Math.round(c.wind_gusts_10m);
    return `<div class="stn"><div class="sh"><strong>${esc(s.n)}</strong><small>${s.el} m</small></div>
      <div class="sd">${icon(c.weather_code, isNight(Date.now()), 36)}${Math.round(c.temperature_2m)}°</div>
      <div class="sf">${esc(t('Now:'))} ${esc(wmo(c.weather_code))}, ${esc(t('wind'))} ${Math.round(c.wind_speed_10m)}/<span class="${gust >= 50 ? 'gust' : ''}">${gust}</span> km/h<br>
        ${esc(t('Today:'))} ${Math.round(y.temperature_2m_min[0])}…${Math.round(y.temperature_2m_max[0])}°, ${snowTxt(y.snowfall_sum[0])}, ${esc(t('{h} h sun', {h:Math.round(y.sunshine_duration[0] / 3600)}))}<br>
        ${icon(y.weather_code[1], false, 22)} ${esc(t('Tomorrow:'))} ${esc(wmo(y.weather_code[1]))}, ${Math.round(y.temperature_2m_min[1])}…${Math.round(y.temperature_2m_max[1])}°, ${snowTxt(y.snowfall_sum[1])}</div></div>`;
  }).join('');
  const rh = d[3];
  if (rh) { const t1 = rh.daily.snowfall_sum[1]; chip('snow', t1 >= 1 ? t('+{n} cm tomorrow', {n:Math.round(t1)}) : t('No snow tomorrow'), t1 >= 1 ? 'good' : ''); }
}
async function loadWeather(force) {
  const cached = store.get('weather', 30 * 60000);
  if (cached && !force) { fresh.weather = cached.t; renderWeather(cached.d); return; }
  const u = new URL('https://api.open-meteo.com/v1/forecast');
  u.search = new URLSearchParams({
    latitude: SPOTS.map(s => s.lat).join(','), longitude: SPOTS.map(s => s.lon).join(','), elevation: SPOTS.map(s => s.el).join(','),
    current: 'temperature_2m,weather_code,wind_speed_10m,wind_gusts_10m',
    daily: 'temperature_2m_max,temperature_2m_min,snowfall_sum,sunshine_duration,weather_code',
    timezone: TZ, forecast_days: '2', wind_speed_unit: 'kmh',
  });
  try {
    const r = await fetch(u); if (!r.ok) throw new Error(r.status);
    let d = await r.json(); if (!Array.isArray(d)) d = [d];
    store.set('weather', d); mark('weather'); renderWeather(d);
  } catch (e) { $('#wx').innerHTML = `<p class="muted">${esc(t('Forecast not reachable right now.'))}</p>`; }
}

/* =========================================================
   3b. MeteoSwiss: Piz Martegnas + Valbella measured (10-min, OGD) + ICON-CH1 model, incl. Trin
   ========================================================= */
const OGD = id => `https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/${id}/ogd-smn_${id}_t_now.csv`;
const MSPOTS = [
  {id:'cma', obs:true, n:'Crap Masegn', sub:'LAAX ski area', el:2468, lat:46.8423, lon:9.1800},
  {id:'trin', n:'Trin', sub:'village', el:880, lat:46.8282, lon:9.3615},
  {id:'flims', n:'Flims', sub:'village', el:1080, lat:46.8350, lon:9.2840},
];
let meteoObsNow = null;
function parseOGD(text) {
  const lines = text.trim().split(/\r?\n/), h = lines[0].split(';'), ix = k => h.indexOf(k);
  const num = v => v === '' || v == null ? null : +v;
  return lines.slice(1).map(l => l.split(';')).map(c => {
    const m = /(\d+)\.(\d+)\.(\d+) (\d+):(\d+)/.exec(c[ix('reference_timestamp')] || ''); if (!m) return null;
    return {t: Date.UTC(+m[3], +m[2] - 1, +m[1], +m[4], +m[5]), temp: num(c[ix('tre200s0')]), wind: num(c[ix('fu3010z0')]), gust: num(c[ix('fu3010z1')]), dir: num(c[ix('dkl010z0')]), snow: num(c[ix('htoauts0')])};
  }).filter(r => r && r.temp != null);
}
async function loadMeteo(force) {
  const cached = store.get('meteo', 10 * 60000);
  if (cached && !force) { fresh.meteo = cached.t; renderMeteo(cached.d); return; }
  try {
    const u = new URL('https://api.open-meteo.com/v1/forecast');
    u.search = new URLSearchParams({latitude: MSPOTS.map(s => s.lat).join(','), longitude: MSPOTS.map(s => s.lon).join(','), elevation: MSPOTS.map(s => s.el).join(','),
      hourly: 'temperature_2m,wind_speed_10m,wind_gusts_10m,wind_direction_10m,weather_code', models: 'meteoswiss_icon_ch1', past_hours: '6', forecast_hours: '13', timeformat: 'unixtime', wind_speed_unit: 'kmh'});
    const since = Date.now() - 6.5 * 3600000;
    const res = await Promise.allSettled([fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status)),
      ...MSPOTS.map(s => s.obs ? fetch(OGD(s.id)).then(r => r.ok ? r.text() : Promise.reject(r.status)) : Promise.resolve(''))]);
    let mod = res[0].status === 'fulfilled' ? res[0].value : null; if (mod && !Array.isArray(mod)) mod = [mod];
    const model = (mod || []).map(m => m.hourly.time.map((tt, i) => ({t: tt * 1000, temp: m.hourly.temperature_2m[i], wind: m.hourly.wind_speed_10m[i], gust: m.hourly.wind_gusts_10m[i] || null, dir: m.hourly.wind_direction_10m[i], code: m.hourly.weather_code[i]})));
    const obs = MSPOTS.map((s, i) => res[i + 1].status === 'fulfilled' && res[i + 1].value ? parseOGD(res[i + 1].value).filter(r => r.t >= since) : []);
    if (!obs.some(o => o.length) && !model.length) throw new Error('no data');
    const d = {obs, model}; store.set('meteo', d); mark('meteo'); renderMeteo(d);
  } catch (e) {
    const old = store.get('meteo'); if (old) { fresh.meteo = old.t; renderMeteo(old.d); return; }
    $('#meteoBox').innerHTML = `<p class="muted">${esc(t('Weather data not reachable right now.'))}</p>`;
  }
}
function chartSVG(series, unit, opts = {}) {
  const W = 600, H = 150, L = 46, R = 10, T = 14, B = 26, now = Date.now(), x0 = now - 6 * 3600000, x1 = now + 12 * 3600000;
  const pts = series.flatMap(s => s.pts.filter(p => p.v != null && p.t >= x0 && p.t <= x1));
  if (!pts.length) return '';
  let lo = Math.min(...pts.map(p => p.v)), hi = Math.max(...pts.map(p => p.v));
  if (opts.zero) lo = Math.min(lo, 0);
  if (hi - lo < 4) { const m = (hi + lo) / 2; lo = m - 2; hi = m + 2; }
  const pad = (hi - lo) * 0.12; lo -= opts.zero ? 0 : pad; hi += pad;
  const X = tt => L + (tt - x0) / (x1 - x0) * (W - L - R), Y = v => T + (hi - v) / (hi - lo) * (H - T - B);
  const path = ps => ps.filter(p => p.v != null && p.t >= x0 && p.t <= x1).map((p, i) => `${i ? 'L' : 'M'}${X(p.t).toFixed(1)},${Y(p.v).toFixed(1)}`).join('');
  const ticks = [lo + pad * (opts.zero ? 0 : 1), (lo + hi) / 2, hi - pad].map(v => Math.round(v));
  const zero = !opts.zero && lo < 0 && hi > 0 ? `<line x1="${L}" x2="${W - R}" y1="${Y(0)}" y2="${Y(0)}" class="c0"/>` : '';
  const xt = [[-6, '-6 h'], [0, t('now')], [6, '+6 h'], [12, '+12 h']].map(([h, lab]) => `<text x="${X(now + h * 3600000)}" y="${H - 6}" text-anchor="${h === 12 ? 'end' : h === -6 ? 'start' : 'middle'}">${esc(lab)}</text>`).join('');
  return `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="${esc(opts.label || '')}">
    ${ticks.map(v => `<line x1="${L}" x2="${W - R}" y1="${Y(v)}" y2="${Y(v)}" class="cg"/><text x="${L - 6}" y="${Y(v) + 6}" text-anchor="end">${v}${esc(unit)}</text>`).join('')}
    ${zero}<line x1="${X(now)}" x2="${X(now)}" y1="${T}" y2="${H - B}" class="cn"/>
    ${series.map(s => `<path d="${path(s.pts)}" class="${s.cls}"/>`).join('')}${xt}</svg>`;
}
function renderMeteo(d) {
  const now = Date.now();
  const nearest = arr => arr.reduce((a, b) => Math.abs(b.t - now) < Math.abs(a.t - now) ? b : a, arr[0]);
  $('#meteoBox').innerHTML = MSPOTS.map((sp, i) => {
    const mod = d.model[i] || [], obs = (d.obs && d.obs[i]) || [];
    const futM = mod.filter(p => p.t >= now - 3600000);
    const last = obs[obs.length - 1], cur = last || (mod.length ? nearest(mod) : null);
    if (!cur) return '';
    const past = obs.length ? obs : mod.filter(p => p.t <= now);
    const pmin = Math.round(Math.min(...past.map(p => p.temp))), pmax = Math.round(Math.max(...past.map(p => p.temp)));
    const pg = past.filter(p => p.gust != null).reduce((a, b) => b.gust > (a ? a.gust : -1) ? b : a, null);
    const fmin = futM.length ? Math.round(Math.min(...futM.map(p => p.temp))) : null, fmax = futM.length ? Math.round(Math.max(...futM.map(p => p.temp))) : null;
    const fg = futM.length ? Math.round(Math.max(...futM.map(p => p.gust || 0))) : null;
    const g = cur.gust != null ? Math.round(cur.gust) : null;
    const tempSeries = [{pts: obs.map(p => ({t: p.t, v: p.temp})), cls: 'lt'}, {pts: mod.map(p => ({t: p.t, v: p.temp})), cls: 'lt dash'}];
    const windSeries = [{pts: obs.map(p => ({t: p.t, v: p.gust})), cls: 'lg'}, {pts: obs.map(p => ({t: p.t, v: p.wind})), cls: 'lw'},
      {pts: mod.map(p => ({t: p.t, v: p.gust})), cls: 'lg dash'}, {pts: mod.map(p => ({t: p.t, v: p.wind})), cls: 'lw dash'}];
    return `<div class="mcard">
      <div class="mh"><div><h3>${esc(sp.n)}</h3><small>${esc(t(sp.sub))} · ${sp.el} m · ${esc(last ? t('measured {t}', {t:hhmm(last.t)}) : t('model now'))}</small></div>
        <div class="mt">${icon((nearest(mod) || {}).code, isNight(now), 44)}${Math.round(cur.temp * 10) / 10}°</div></div>
      <p class="mw"><span class="${g != null && g >= 50 ? 'gust' : ''}">${esc(t('wind {w} km/h from {d}', {w:Math.round(cur.wind), d:compass(cur.dir)}))} · ${esc(t('gusts {g} km/h', {g: g ?? '–'}))}</span>${last && last.snow != null ? ' · ' + esc(t('snow depth {s} cm', {s:Math.round(last.snow)})) : ''}</p>
      <p class="ms">${esc(t('last 6 h'))}: ${esc(t('min {a}° · max {b}°', {a:pmin, b:pmax}))}${pg ? ' · ' + esc(t('peak gust {g} km/h at {t}', {g:Math.round(pg.gust), t:hhmm(pg.t)})) : ''}<br>
        ${fmin != null ? esc(t('Next 12 h: {a}…{b}°, gusts up to {g} km/h', {a:fmin, b:fmax, g:fg})) : ''}</p>
      <div class="hours12" role="list" aria-label="${esc(t('Next 12 hours'))}">${futM.filter(p => p.t > now).filter((p, k) => k % 2 === 0).slice(0, 6).map(p => `<div role="listitem"><span>${esc(hhmm(p.t))}</span>${icon(p.code, isNight(p.t), 34)}<b>${Math.round(p.temp)}°</b><small class="${(p.gust || 0) >= 50 ? 'gust' : ''}">${Math.round(p.gust || p.wind)} km/h</small></div>`).join('')}</div>
      <p class="clab">${esc(t('Temperature'))}</p>${chartSVG(tempSeries, '°', {label: t('Temperature')})}
      <p class="clab">${esc(t('Wind and gusts'))} <small>km/h</small></p>${chartSVG(windSeries, '', {zero: true, label: t('Wind and gusts')})}
    </div>`;
  }).join('');
  const o = d.obs && d.obs[0] && d.obs[0][d.obs[0].length - 1];
  if (o) { meteoObsNow = o; const gg = o.gust != null ? Math.round(o.gust) : '–'; chip('wind', t('Crap Masegn {t}, gusts {g}', {t: Math.round(o.temp) + '°', g: gg}), o.gust >= 50 ? 'warn' : ''); }
}

/* =========================================================
   4. Trains and PostAuto buses (transport.opendata.ch), expandable legs
   ========================================================= */
const ST = {trin:['8509895','Trin, Dorf'], flims:['8574680','Flims Dorf, Bergbahnen'], laax:['8509983','Laax GR, Bergbahnen'], chur:['8509000','Chur']};
const SHORT = {trin:'Trin', flims:'Flims (FlemX)', laax:'Laax Murschetg', chur:'Chur'};
const LOCAL = [['trin','flims',''], ['flims','trin',''], ['trin','laax',''], ['laax','trin',''], ['trin','chur',''], ['chur','trin','']];
const LONG = [['trin','home'], ['home','trin']];
const durMin = s => { const m = /(\d+)d(\d+):(\d+)/.exec(s || ''); return m ? (+m[1]) * 1440 + (+m[2]) * 60 + (+m[3]) : null; };
const depTime = c => new Date((c.from.prognosis && c.from.prognosis.departure) || c.from.departure);
const lineName = j => { const cat = j.category || '', num = String(j.number || ''); return num && num.length <= 3 ? cat + num : cat; };

// keep a departure on screen until 5 min after it should have left: buses are often a bit late
const GRACE = 5 * 60000;
const zStamp = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`}; };
const whenTxt = m => m > 0 ? t('in {d}', {d: inTxt(m)}) : m >= -1 ? t('now') : t('{n} min ago', {n: -m});
async function connections(from, to, want, mode) {
  const u = new URL('https://transport.opendata.ch/v1/connections');
  const z = zStamp(Date.now() - GRACE);
  const p = new URLSearchParams({from: ST[from][0], to: ST[to][0], limit: String(want + 4), date: z.date, time: z.time});
  if (mode) p.append('transportations[]', mode);
  u.search = p;
  const r = await fetch(u); if (!r.ok) throw new Error(r.status);
  return ((await r.json()).connections || []).filter(c => depTime(c) - Date.now() >= -GRACE).slice(0, want);
}
function legs(c) {
  return (c.sections || []).map(s => {
    if (s.walk || !s.journey) { const w = s.walk && s.walk.duration ? Math.round(s.walk.duration / 60) : null; return `<li class="walk">${esc(t('Walk'))}${w ? ' ' + w + ' min' : ''}${s.arrival?.station?.name ? ' ' + esc(t('to {x}', {x:s.arrival.station.name})) : ''}</li>`; }
    const d = s.departure, a = s.arrival, late = d.delay ? `<span class="late">+${d.delay}</span>` : '';
    return `<li><b>${esc(lineName(s.journey))}</b> ${esc(t('towards {x}', {x:s.journey.to || ''}))}<br>
      ${esc(hhmm(d.departure))}${late} ${esc(d.station.name)}${d.platform ? ', <b>' + esc(t('platform {p}', {p:d.platform})) + '</b>' : ''}<br>
      ${esc(hhmm(a.arrival))} ${esc(a.station.name)}${a.platform ? ', ' + esc(t('platform {p}', {p:a.platform})) : ''}</li>`;
  }).join('');
}
function connRow(c, long) {
  const dep = c.from.departure, prog = c.from.prognosis && c.from.prognosis.departure;
  const late = prog ? Math.round((new Date(prog) - new Date(dep)) / 60000) : 0;
  const js = (c.sections || []).filter(s => s.journey);
  const via = js.slice(1).map(s => s.departure?.station?.name).filter(Boolean);
  const inMin = Math.round((depTime(c) - Date.now()) / 60000);
  const d = durMin(c.duration), depMs = depTime(c).getTime();
  const meta = c.transfers ? t(c.transfers === 1 ? '{n} change' : '{n} changes', {n:c.transfers}) + (via.length ? ' (' + via.join(', ') + ')' : '') : (long ? t('direct') : '');
  return `<details class="conn" data-dep="${depMs}"><summary>
    <div class="t">${esc(hhmm(dep))}${late > 0 ? `<span class="late">+${late}</span>` : ''}</div>
    <div class="l"><b>${esc(js.map(s => lineName(s.journey)).filter(Boolean).join(' › ') || t('Train'))}</b> <span class="in${inMin < 0 ? ' past' : ''}">${esc(inMin > SOON ? dayWord(depTime(c)) : whenTxt(inMin))}</span><br><small>${c.from.platform ? esc(t('pl. {p}', {p:c.from.platform})) + ' → ' : ''}${esc(t('arr. {t}', {t:hhmm(c.to.arrival)}))}${meta ? ' · ' + esc(meta) : ''}</small></div>
    <div class="d">${d != null ? fmtDur(d) : ''}</div></summary>
    <ol class="legs">${legs(c)}</ol><p class="tt legsrc">${srcLink(timetableUrl(c.from.station.name, c.to.station.name, c.from.departure), t('Full timetable (search.ch)'))}</p></details>`;
}
const routeName = k => k === 'home' ? ST.home[1] : SHORT[k];
/* show departures in the next 45 min per route; the rest behind a "more" button that stays open across refreshes */
const MORE_OPEN = new Set();
function clip(body) {
  const rows = [...body.querySelectorAll(':scope > details.conn')], key = body.parentElement?.querySelector('h3')?.textContent || '';
  // show everything leaving within 45 min (always at least the next one); the rest behind the button
  const keep = Math.max(1, rows.filter(r => +r.dataset.dep - Date.now() <= 45 * 60000).length);
  if (rows.length <= keep) return;
  const open = MORE_OPEN.has(key);
  rows.slice(keep).forEach(r => { r.hidden = !open; });
  const b = document.createElement('button'); b.type = 'button'; b.className = 'morebtn';
  b.textContent = open ? t('Show fewer') : t('Show {n} more', {n: rows.length - keep});
  b.addEventListener('click', () => { open ? MORE_OPEN.delete(key) : MORE_OPEN.add(key); body.querySelector('.morebtn')?.remove(); rows.slice(keep).forEach(r => { r.hidden = open; }); clip(body); });
  body.appendChild(b);
}
const MODE_SVG = {
  train: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="5" y="3" width="14" height="14" rx="3"/><path d="M5 10h14M8.5 21 10 17M15.5 21 14 17"/><circle cx="9" cy="13.5" r=".9"/><circle cx="15" cy="13.5" r=".9"/></svg>',
  bus: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="3" width="16" height="15" rx="2.5"/><path d="M4 10h16M8 18v2.5M16 18v2.5M8 6.5h8"/><circle cx="8" cy="14" r=".9"/><circle cx="16" cy="14" r=".9"/></svg>',
};
const modeBadge = m => `<span class="mode ${m}" title="${esc(t(m === 'bus' ? 'Bus' : 'Train'))}">${MODE_SVG[m]}</span>`;
function setMode(route, cs) {
  const cats = cs.flatMap(c => (c.sections || []).filter(x => x.journey).map(x => /^(B|NFB|BUS|KB)$/i.test(x.journey.category || '') ? 'bus' : 'train'));
  const ms = [...new Set(cats)];
  const el = route.querySelector('.modes'); if (el && ms.length) el.innerHTML = ms.sort().reverse().map(modeBadge).join('');
}
async function renderRoutes(box, list, want, long) {
  if (!box.children.length) box.innerHTML = list.map(([f, to, mode]) => `<div class="route"><h3><span class="modes"></span>${esc(routeName(f))} → ${esc(routeName(to))} </h3><div class="body muted">${esc(t('Loading…'))}</div></div>`).join('');
  await Promise.all(list.map(async ([f, to, mode], i) => {
    const body = box.children[i].querySelector('.body');
    const openIdx = [...body.querySelectorAll('details.conn')].findIndex(d => d.open);
    try {
      const cs = await connections(f, to, want, mode);
      body.className = 'body';
      body.innerHTML = cs.length ? cs.map(c => connRow(c, long)).join('') : `<p class="muted">${esc(t('No connections found.'))}</p>`;
      if (openIdx >= 0 && body.querySelectorAll('details.conn')[openIdx]) body.querySelectorAll('details.conn')[openIdx].open = true;
      clip(body);
      setMode(box.children[i], cs);
      if (f === 'trin' && to === 'flims' && cs[0]) chipBus(cs[0]);
    } catch (e) {
      body.className = 'body muted';
      body.innerHTML = `${esc(t('Timetable not reachable right now.'))} <a href="https://www.sbb.ch/${lang}">${esc(t('Open SBB'))}</a>`;
    }
  }));
  mark('trains');
}
function chipBus(c) { chip('train', t('Bus to Flims lifts {t} ({d})', {t:hhmm(c.from.departure), d:inShort(Math.max(0, Math.round((depTime(c) - Date.now()) / 60000)))})); mark('chipTrain'); }
async function loadChipTrain() { try { const cs = await connections('trin', 'flims', 1, ''); if (cs[0]) chipBus(cs[0]); } catch (e) {} }
let seg = 'local';
function loadTrains() {
  if (seg === 'local') return renderRoutes($('#localTrains'), LOCAL, 3, false);
  if (!home) return;
  return renderRoutes($('#longTrains'), LONG, 3, true);
}
function setSeg(s, quiet) {
  seg = s;
  $$('.seg button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.seg === s)));
  $('#s-local').hidden = s !== 'local'; $('#s-home').hidden = s !== 'home';
  if (!quiet) { history.replaceState(null, '', s === 'home' ? '#travel-home' : '#travel'); loadTrains(); if (s === 'home') loadDrive(); }
}
$('.seg').addEventListener('click', e => { const b = e.target.closest('[data-seg]'); if (b) setSeg(b.dataset.seg); });

/* ---------- car: Google Maps only on tap ---------- */
$('#p-travel').addEventListener('click', e => {
  const b = e.target.closest('button[data-map]'); if (!b) return;
  const [o, d] = b.dataset.map.split('|');
  const box = $('#mapBox');
  box.innerHTML = `<figure><div class="mapph">${esc(t('Loading map…'))}</div><iframe title="${esc(t('Driving {o} to {d}', {o, d}))}" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?saddr=${encodeURIComponent(o)}&daddr=${encodeURIComponent(d)}&hl=${lang}&output=embed"></iframe>
    <figcaption><a href="https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(o)}&destination=${encodeURIComponent(d)}&travelmode=driving">${esc(t('Open {o} → {d} in Google Maps', {o, d}))}</a></figcaption></figure>`;
  box.querySelector('iframe').addEventListener('load', () => box.querySelector('.mapph')?.remove(), {once:true});
});
async function loadDrive() {
  if (!GOOGLE_KEY || !home) return;
  for (const el of $$('[data-drive]')) {
    const [o, d] = el.dataset.drive.split('|');
    try {
      let r = store.get('drive:' + o, 10 * 60000)?.d;
      if (!r) {
        const res = await fetch('https://routes.googleapis.com/directions/v2:computeRoutes', {method:'POST', headers:{'Content-Type':'application/json', 'X-Goog-Api-Key':GOOGLE_KEY, 'X-Goog-FieldMask':'routes.duration,routes.distanceMeters,routes.staticDuration'},
          body: JSON.stringify({origin:{address:o}, destination:{address:d}, travelMode:'DRIVE', routingPreference:'TRAFFIC_AWARE'})});
        if (!res.ok) throw new Error(res.status);
        r = (await res.json()).routes[0]; store.set('drive:' + o, r);
      }
      const m = Math.round(parseInt(r.duration) / 60), base = Math.round(parseInt(r.staticDuration) / 60);
      el.innerHTML = `${esc(t('{o} → {d} by car now:', {o:o.split(',')[0], d:d.split(',')[0]}))} <b>${fmtDur(m)}</b> · ${Math.round(r.distanceMeters / 1000)} km${m - base >= 5 ? ` <span class="late">${esc(t('+{n} min traffic', {n:m - base}))}</span>` : ''}`;
    } catch (e) { el.textContent = ''; }
  }
}

/* ---------- home station: chosen by the viewer, stored only in this browser ---------- */
const HOME_KEY = P + 'homeStation';
let home = (() => { try { const h = JSON.parse(localStorage.getItem(HOME_KEY) || 'null'); return h && h.id && h.name ? h : null; } catch (e) { return null; } })();
function renderHome() {
  $('#seg-home').textContent = home ? home.name : t('Home');
  $('#homeForm').hidden = !!home; $('#homeTrips').hidden = !home;
  if (!home) { delete ST.home; return; }
  ST.home = [home.id, home.name];
  $('#homeName').textContent = home.name;
  $('#longTrains').innerHTML = '';
  $('#mapBox').innerHTML = '';
  const pairs = [['Trin', home.name], [home.name, 'Trin']];
  $('#driveLines').innerHTML = pairs.map(([o, d]) => `<p class="drive" data-drive="${esc(o)}, Switzerland|${esc(d)}, Switzerland"></p>`).join('');
  $('#carBtns').innerHTML = pairs.map(([o, d]) => `<button class="btn" type="button" data-map="${esc(o)}|${esc(d)}">${esc(t('Show drive time {o} → {d}', {o, d}))}</button>`).join('');
}
function setHome(h) {
  home = h;
  try { h ? localStorage.setItem(HOME_KEY, JSON.stringify(h)) : localStorage.removeItem(HOME_KEY); } catch (e) {}
  renderHome();
  if (h && current === 'travel' && seg === 'home') { loadTrains(); loadDrive(); }
  if (!h) { $('#homeQ').value = ''; $('#homeHits').innerHTML = ''; $('#homeQ').focus(); }
}
let homeTimer = 0;
$('#homeQ').addEventListener('input', () => {
  clearTimeout(homeTimer);
  const q = $('#homeQ').value.trim();
  if (q.length < 2) { $('#homeHits').innerHTML = ''; return; }
  homeTimer = setTimeout(async () => {
    try {
      const r = await fetch('https://transport.opendata.ch/v1/locations?type=station&query=' + encodeURIComponent(q));
      const st = ((await r.json()).stations || []).filter(x => x.id && x.name && (x.icon === 'train' || !x.icon)).slice(0, 6);
      $('#homeHits').innerHTML = st.length ? st.map(x => `<li><button type="button" data-id="${esc(x.id)}" data-name="${esc(x.name)}">${esc(x.name)}</button></li>`).join('') : `<li class="muted">${esc(t('No train station found.'))}</li>`;
    } catch (e) { $('#homeHits').innerHTML = `<li class="muted">${esc(t('Station search not reachable right now.'))}</li>`; }
  }, 300);
});
$('#homeForm').addEventListener('submit', e => { e.preventDefault(); const b = $('#homeHits button'); if (b) b.click(); });
$('#homeHits').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) setHome({id: b.dataset.id, name: b.dataset.name}); });
$('#homeChange').addEventListener('click', () => { const keep = home; setHome(null); $('#homeQ').placeholder = t('Currently {n} · type a new station', {n:keep.name}); });
$('#homeForget').addEventListener('click', () => setHome(null));
renderHome();

/* =========================================================
   5. Shops: regular hours from consum alvra-surses' own branch page (they run these shops).
      Each day is a list of [open, close] intervals, so lunch breaks work.
   ========================================================= */
const WD = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const wk = (mf, sat, sun) => ({Mon:mf, Tue:mf, Wed:mf, Thu:mf, Fri:mf, Sat:sat, Sun:sun});
const SHOPS = [
  {id:'trin', name:'Volg Trin', title:'Volg Trin', addr:'Visut 1, in the village', tel:'+41 81 635 11 07', maps:'https://maps.google.com/maps?cid=15937710462410496639',
   week:wk([['06:00','19:00']], [['07:00','17:00']], null),
   special:{'2026-12-24':[['06:00','16:00']], '2026-12-25':null, '2026-12-26':null, '2026-12-31':[['06:00','17:00']], '2027-01-01':null, '2027-01-02':[['07:00','17:00']]}, src:'google'},
  {id:'mulin', name:'Volg Trin Mulin', title:'Volg Trin Mulin', addr:'Via Resgia 6, Trin Mulin · on the road to Flims', tel:'+41 81 635 14 88', maps:'https://maps.google.com/maps?cid=2891105341210346648',
   week:wk([['07:00','19:00']], [['07:00','17:00']], null),
   special:{'2026-12-24':[['07:00','16:00']], '2026-12-25':null, '2026-12-26':null, '2026-12-31':[['07:00','17:00']], '2027-01-01':null, '2027-01-02':[['07:00','17:00']]}, src:'google'},
  {id:'coop', name:'Coop Flims', title:'Coop Flims Stenna', addr:'Via Nova 80, Flims · next to the FlemX valley station', tel:'+41 81 920 90 80', maps:'https://maps.google.com/maps?cid=18094504634130992340',
   url:'https://www.coop.ch/de/standorte/coop-supermarkt-flims-stenna/4582_POS',
   week:{Mon:[['08:00','20:00']], Tue:[['08:00','20:00']], Wed:[['08:00','20:00']], Thu:[['08:00','20:00']], Fri:[['08:00','20:00']], Sat:[['08:00','19:00']], Sun:[['08:00','18:00']]},
   special:{'2026-12-20':[['08:00','18:00']], '2026-12-23':[['08:00','20:00']], '2026-12-24':[['08:00','17:00']], '2026-12-25':null, '2026-12-26':[['08:00','18:00']], '2026-12-31':[['08:00','18:00']], '2027-01-01':[['08:00','18:00']], '2027-01-02':[['08:00','19:00']], '2027-01-06':[['08:00','20:00']]}, src:'coop'},
];
const wdOf = n => new Date(Date.now() + n * 86400000).toLocaleDateString('en-GB', {weekday:'short', timeZone: TZ});
const dateOffset = n => zDate(Date.now() + n * 86400000);
const hoursOn = (sh, n) => { const d = dateOffset(n); return sh.special && Object.prototype.hasOwnProperty.call(sh.special, d) ? sh.special[d] : (sh.week[wdOf(n)] || null); };
const isSpecial = (sh, n) => !!sh.special && Object.prototype.hasOwnProperty.call(sh.special, dateOffset(n));
const fmtH = h => h ? h.map(x => `${x[0]}–${x[1]}`).join(', ') : t('closed');
const wdLabel = n => new Date(Date.now() + n * 86400000).toLocaleDateString(LOC(), {weekday:'short', timeZone: TZ});
function shopState(sh) {
  const now = zurichNow(), h = hoursOn(sh, 0) || [];
  const cur = h.find(x => now.min >= toMin(x[0]) && now.min < toMin(x[1]));
  if (cur) return {open:true, close:cur[1], left: toMin(cur[1]) - now.min};
  const later = h.find(x => now.min < toMin(x[0]));
  if (later) return {open:false, next:t('opens {t}', {t:later[0]}), wait: toMin(later[0]) - now.min};
  for (let n = 1; n < 8; n++) { const x = hoursOn(sh, n); if (x) return {open:false, next: n === 1 ? t('opens tomorrow {t}', {t:x[0][0]}) : t('opens {w} {t}', {w:wdLabel(n), t:x[0][0]}), wait: n * 1440 - now.min + toMin(x[0][0])}; }
  return {open:false, next:''};
}
function staticRows(sh) {
  return Array.from({length: 7}, (_, n) => {
    const label = n === 0 ? t('Today') : n === 1 ? t('Tomorrow') : wdLabel(n) + ' ' + new Date(Date.now() + n * 86400000).toLocaleDateString(LOC(), {day:'numeric', month:'short', timeZone: TZ});
    return `<li class="${n === 0 ? 'today' : ''}"><span>${esc(label)}</span><span>${esc(fmtH(hoursOn(sh, n)))}${isSpecial(sh, n) ? ' *' : ''}</span></li>`;
  }).join('');
}
function renderShops() {
  const out = SHOPS.map(sh => ({sh, st: shopState(sh)}));
  $('#shops').innerHTML = out.map(({sh, st}) => `<div class="card shop"><h3>${esc(sh.title)} ${fixedChip()}</h3>
    <p class="open ${st.open ? 'yes' : 'no'}">${st.open ? esc(t('Open now · closes {t}', {t:st.close}) + inSfx(st.left)) : esc(t('Closed')) + (st.next ? ' · ' + esc(st.next) : '') + (st.wait != null ? esc(inSfx(st.wait)) : '')}</p>
    <p class="addr">${esc(t(sh.addr))} · ${esc(sh.tel)}</p>
    <ul class="hours">${staticRows(sh)}</ul>
    <p class="note">${esc(sh.src === 'coop' ? t('* holiday hours, from coop.ch. Regular hours from Google Maps, Dec 2026.') : t('* holiday hours. From Google Maps, Dec 2026.'))} ${sh.url ? srcLink(sh.url, t('Official hours')) : ''} ${srcLink(sh.maps + '&hl=' + lang, 'Google Maps')}</p></div>`).join('');
  const open = out.filter(o => o.st.open);
  const soonest = out.filter(o => !o.st.open && o.st.wait != null).sort((a, b) => a.st.wait - b.st.wait)[0];
  chip('coop', open.length ? (open[0].st.left > SOON ? t('{s} till {t}', {s:open[0].sh.name, t:open[0].st.close}) : t('{s} till {t} ({d})', {s:open[0].sh.name, t:open[0].st.close, d:inTxt(open[0].st.left)})) : soonest ? (soonest.st.wait > SOON ? t('Shops closed · {s} opens {w}', {s:soonest.sh.name, w:atTime(soonest.st.wait)}) : t('Shops closed · {s} opens in {d}', {s:soonest.sh.name, d:inTxt(soonest.st.wait)})) : t('Shops closed'), open.length ? '' : 'warn');
}

/* =========================================================
   6. Tabs, hash links, lazy loading, scheduler
   ========================================================= */
const TABS = ['mountain', 'weather', 'webcams', 'travel', 'village'];
const OLD = {sos:['mountain','sos'], post:['village','posts'], skimaps:['mountain','skimaps'], lifts:['mountain','liftsTitle'], cams:['webcams'], snow:['mountain','snow'], forecast:['weather','forecast'], meteo:['weather','meteo'], trains:['travel'], shops:['village']};
let current = 'mountain';
const opened = {};
function setTab(name, section, fromHash) {
  let sub = null;
  if (name === 'travel-home') { name = 'travel'; sub = 'home'; }
  if (!TABS.includes(name)) name = 'mountain';
  current = name;
  TABS.forEach(x => {
    const on = x === name;
    $('#t-' + x).setAttribute('aria-selected', String(on)); $('#t-' + x).tabIndex = on ? 0 : -1;
    $('#p-' + x).hidden = !on;
  });
  if (name === 'travel') setSeg(sub || (fromHash ? 'local' : seg), true);
  if (!fromHash) history.replaceState(null, '', '#' + (name === 'travel' && seg === 'home' ? 'travel-home' : name));
  if (name === 'webcams' && !opened.webcams) { opened.webcams = 1; loadCams(); }
  if (name === 'travel') { opened.travel = 1; loadTrains(); if (seg === 'home') loadDrive(); }
  if (section) requestAnimationFrame(() => document.getElementById(section)?.scrollIntoView({block:'start'}));
  else if (!fromHash || location.hash) { const top = $('.top').offsetHeight; if (window.scrollY > top) window.scrollTo({top}); }
}
$('.tabrow').addEventListener('click', e => { const b = e.target.closest('[data-tab]'); if (b) setTab(b.dataset.tab); });
$('.tabrow').addEventListener('keydown', e => {
  if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
  const i = (TABS.indexOf(current) + (e.key === 'ArrowRight' ? 1 : TABS.length - 1)) % TABS.length;
  setTab(TABS[i]); $('#t-' + TABS[i]).focus();
});
function fromHash() {
  const h = location.hash.slice(1);
  if (OLD[h]) setTab(OLD[h][0], OLD[h][1], true);
  else setTab(h || 'mountain', null, true);
}
window.addEventListener('hashchange', fromHash);

const JOBS = [
  {k:'report', every: 10 * 60000, run: () => loadReport(true)},
  {k:'weather', every: 30 * 60000, run: () => loadWeather(true)},
  {k:'meteo', every: 10 * 60000, run: () => loadMeteo(true)},
  {k:'chipTrain', every: 3 * 60000, run: loadChipTrain, when: () => current !== 'travel' || seg !== 'local'},
  {k:'trains', every: 60000, run: loadTrains, when: () => current === 'travel'},
  {k:'cams', every: 5 * 60000, run: loadCams, when: () => current === 'webcams'},
];
function tick() {
  if (document.hidden) return;
  window.EXTRAS && window.EXTRAS.tick();
  renderShops(); if (lastRep) renderReport(lastRep); renderChips();
  for (const j of JOBS) if ((!j.when || j.when()) && Date.now() - (fresh[j.k] || 0) >= j.every) { fresh[j.k] = Date.now(); j.run(); }
}
setInterval(tick, 30000);
document.addEventListener('visibilitychange', tick);
$('#refresh').addEventListener('click', () => {
  loadReport(true); loadWeather(true); loadMeteo(true); loadChipTrain(); renderShops();
  if (current === 'travel') loadTrains(); if (current === 'webcams') loadCams(); renderHero();
});

/* ---------- static text + language switch ---------- */
function applyStatic() {
  document.documentElement.lang = lang;
  $$('[data-i18n]').forEach(el => { if (!el.dataset.en) el.dataset.en = el.textContent.trim(); el.textContent = t(el.dataset.en); });
  $$('[data-i18n-attr]').forEach(el => el.dataset.i18nAttr.split(',').forEach(a => { const k = 'en' + a.replace(/[^a-z]/gi, ''); if (!el.dataset[k]) el.dataset[k] = el.getAttribute(a) || ''; el.setAttribute(a, t(el.dataset[k])); }));
  $$('[data-src]').forEach(el => { el.href = SRC[el.dataset.src]; });
  $$('.langs button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === lang)));
  $('#today').textContent = new Date().toLocaleDateString(LOC(), {weekday:'short', day:'numeric', month:'short', timeZone: TZ});
  window.EXTRAS && window.EXTRAS.render(lang);
}
function setLang(l) {
  if (!LANGS.includes(l) || l === lang) return;
  lang = l; try { localStorage.setItem('lang', l); } catch (e) {}
  applyStatic(); renderHome();
  if (lastRep) renderReport(lastRep);
  loadWeather(); loadMeteo(); renderShops(); renderHero();
  if (opened.webcams) renderCams();
  $('#localTrains').innerHTML = ''; $('#longTrains').innerHTML = '';
  if (current === 'travel') loadTrains(); else loadChipTrain();
  renderChips();
}
$('.langs').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });

applyStatic();
fromHash(); renderShops(); loadReport(); loadWeather(); loadMeteo(); renderHero();
if (current !== 'travel') loadChipTrain();
}
