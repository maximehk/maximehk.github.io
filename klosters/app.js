{
'use strict';
const TZ = 'Europe/Zurich';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').toLowerCase().replace(/[–—]/g, '-');

/* ---------- language: EN / DE / FR, remembered in this browser ---------- */
const LANGS = ['en', 'de', 'fr'];
let lang = (() => {
  try { const q = new URLSearchParams(location.search).get('lang'); if (LANGS.includes(q)) return q; const s = localStorage.getItem('lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  const n = (navigator.language || 'en').slice(0, 2).toLowerCase(); return LANGS.includes(n) ? n : 'en';
})();
const LOC = () => ({en:'en-GB', de:'de-CH', fr:'fr-CH'})[lang];
function t(k, v = {}) { const d = window.I18N && window.I18N[lang]; const str = (lang !== 'en' && d && d[k]) || k; return str.replace(/\{(\w+)\}/g, (m, x) => v[x] != null ? v[x] : m); }
const COMPASS = {en:['N','NE','E','SE','S','SW','W','NW'], de:['N','NO','O','SO','S','SW','W','NW'], fr:['N','NE','E','SE','S','SO','O','NO']};
const compass = deg => deg == null || isNaN(deg) ? '' : COMPASS[lang][Math.round(((+deg % 360) + 360) % 360 / 45) % 8];

// Optional Google browser key (restrict to referrers maximehk.github.io/* and madrisa.maxhk.ch/*,
// APIs "Places API (New)" + "Routes API" only). Empty = Coop shows regular hours, car = map on tap only.
const GOOGLE_KEY = '';

function zurichNow() {
  const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', weekday:'short', hourCycle:'h23'})
    .formatToParts(new Date()).map(x => [x.type, x.value]));
  return {min: (+p.hour) * 60 + (+p.minute), wd: p.weekday, date: `${p.year}-${p.month}-${p.day}`};
}
const zDate = d => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(d));
const toMin = hm => { const m = /(\d{1,2}):(\d{2})/.exec(hm || ''); return m ? (+m[1]) * 60 + (+m[2]) : null; };
const fmtDur = m => m >= 60 ? `${Math.floor(m / 60)} h ${String(m % 60).padStart(2, '0')}` : `${m} min`;
const hhmm = d => new Date(d).toLocaleTimeString('de-CH', {hour:'2-digit', minute:'2-digit', timeZone: TZ});
const stamp = () => hhmm(Date.now());
const dayWord = d => { const z = zDate(d); if (z === zurichNow().date) return t('today'); return z === zDate(Date.now() + 86400000) ? t('tomorrow') : new Date(d).toLocaleDateString(LOC(), {weekday:'short', timeZone: TZ}); };
const store = {
  get(k, maxMs) { try { const c = JSON.parse(localStorage.getItem(k) || 'null'); return c && (maxMs == null || Date.now() - c.t < maxMs) ? c : null; } catch (e) { return null; } },
  set(k, d) { try { localStorage.setItem(k, JSON.stringify({t: Date.now(), d})); } catch (e) {} },
};
function clean(t) {
  let s = String(t || ''), extra = '';
  const km = /\|\s*([\d.,]+\s*km)/i.exec(s); if (km) extra = km[1];
  s = s.split('|')[0].replace(/\((valley )?descent\)/ig, '').replace(/\s+I\s+\d(st|nd|rd|th) section.*$/i, '').replace(/\s{2,}/g, ' ').trim();
  return {name: s, extra};
}

/* ---------- authoritative sources ---------- */
const DKM = 'https://www.davosklostersmountains.ch/en/mountains/winter/live-info/current-operating-infos';
const DKM_DE = 'https://www.davosklostersmountains.ch/de/mountains/winter/live-info/aktuelle-betriebsinfos';
const SRCS = {
  en: {base: DKM, cams: 'https://www.davosklostersmountains.ch/en/mountains/winter/live-info/webcams',
       report: 'https://www.davos.ch/en/discover/mountains-in-davos-klosters/winter-sports-report/lifts-and-piste-report',
       slf: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/', meteo: 'https://www.meteoswiss.admin.ch/local-forecasts/klosters/7250.html'},
  de: {base: DKM_DE, cams: 'https://www.davosklostersmountains.ch/de/mountains/winter/live-info/webcams',
       report: 'https://www.davos.ch/entdecken/berge-in-davos-klosters/wintersportbericht/anlagen-und-pistenbericht',
       slf: 'https://www.slf.ch/de/lawinenbulletin-und-schneesituation/', meteo: 'https://www.meteoschweiz.admin.ch/lokalprognose/klosters/7250.html'},
  fr: {slf: 'https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/', meteo: 'https://www.meteosuisse.admin.ch/previsions-locales/klosters/7250.html'},
};
const SRC = {mapNord: 'https://www.siscontrol.ch/d001/sismap/davos-nord/2', mapSued: 'https://www.siscontrol.ch/d001/sismap/davos-sued/2',
  wfj: 'https://www.meteoswiss.admin.ch/services-and-publications/applications/measurement-values-and-measuring-networks.html#param=messnetz-automatisch&station=WFJ'};
const srcOf = k => (SRCS[lang] && SRCS[lang][k]) || SRCS.en[k];
['hours','lifts','slopes','map'].forEach((k, i) => Object.defineProperty(SRC, k, {get: () => srcOf('base') + ['?active=operationTimes','?active=facilities','?active=slopes','?active=maps'][i]}));
['report','slf','meteo','cams'].forEach(k => Object.defineProperty(SRC, k, {get: () => srcOf(k)}));
Object.defineProperty(SRC, 'events', {get: () => lang === 'de' ? 'https://www.davos.ch/erleben/events' : 'https://www.davos.ch/en/experience/events'});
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

/* ---------- freshness: each source records when it last succeeded ---------- */
const fresh = {};
const mark = k => { fresh[k] = Date.now(); $('#updated').textContent = stamp(); };
const STALE = 15 * 60000;

/* ---------- header chips (each jumps to its tab) ---------- */
const CHIPS = {};
const CHIP_ORDER = ['aval', 'wind', 'snow', 'train', 'coop', 'events'];
const CHIP_GO = {aval:'mountain/snow', wind:'weather/meteo', snow:'weather/forecast', train:'travel', coop:'village', events:'events'};
const CHIP_SRC = {aval:'report', wind:'meteo', snow:'weather', train:'chipTrain', coop:'', events:''};
function chip(key, text, tone = '') { CHIPS[key] = text ? {text, tone} : null; renderChips(); }
function renderChips() {
  $('#chips').innerHTML = CHIP_ORDER.filter(k => CHIPS[k]).map(k => {
    const c = CHIPS[k], src = CHIP_SRC[k], old = src && fresh[src] && Date.now() - fresh[src] > (src === 'weather' ? 3 * STALE : STALE);
    return `<button type="button" class="${esc(c.tone)}${old ? ' stale' : ''}" data-go="${CHIP_GO[k]}">${esc(c.text)}${old ? ' ' + esc(t('· old')) : ''}</button>`;
  }).join('');
}
$('#chips').addEventListener('click', e => { const b = e.target.closest('[data-go]'); if (b) { const [t, sec] = b.dataset.go.split('/'); setTab(t, sec); } });

/* =========================================================
   1. Live lift, slope, snow & avalanche report (api.davos.ch)
   ========================================================= */
const REPORT = 'https://api.davos.ch/en/discover/mountains-in-davos-klosters/winter-sports-report/lifts-and-piste-report';
const MAIN = [
  {name:'Gotschnabahn', grp:'Parsenn Klosters', home:true, short:'Gotschna',
   m:t => t.includes('klosters') && t.includes('gotschnaboden') && !t.includes('gotschnagrat'), s2:t => t.includes('gotschnagrat'),
   down:'16:22', downFrom:'Gotschnagrat', down2:['16:30','Gotschnaboden'],
   valley:{groups:['Parsenn Klosters','Parsenn Davos'], re:/klosters|serneus|küblis/i}},
  {name:'Madrisabahn', grp:'Madrisa', home:true, short:'Madrisa',
   m:t => t.includes('saaseralp'), down:'17:00', downFrom:'Saaseralp',
   valley:{groups:['Madrisa'], re:/klosters|saas|schlappin|valley/i}},
  {name:'Parsennbahn', grp:'Parsenn Davos', m:t => t.includes('höhenweg') && t.includes('davos'), s2:t => t.includes('höhenweg') && t.includes('weissfluhjoch'), down:'16:50', downFrom:'Weissfluhjoch'},
  {name:'Jakobshorn', grp:'Jakobshorn', map:'https://www.siscontrol.ch/d001/sismap/davos-sued/2', m:t => t.includes('ischalp') && t.includes('davos'), s2:t => t.includes('jschalp') && t.includes('jakobshorn'), down:'16:37', downFrom:'the summit'},
  {name:'Rinerhorn', grp:'Rinerhorn', map:'https://www.siscontrol.ch/d001/sismap/davos-sued/2', m:t => t.includes('jatzmeder'), down:'16:45', downFrom:'the top'},
  {name:'Pischa', grp:'Pischa', map:'https://www.siscontrol.ch/d001/sismap/davos-sued/2', m:t => t.includes('pischa'), down:'16:30', downFrom:'the top'},
];

const inTxt = m => m < 60 ? `${m} min` : fmtDur(m);

const SOON = 360; // beyond 6 h, show a day and time instead of a countdown
const fmm = m => `${String(Math.floor(m / 60) % 24).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
const atTime = m => { const d = Date.now() + m * 60000; return `${dayWord(d)} ${hhmm(d)}`; };
const inSfx = m => m <= SOON ? ' · ' + t('in {d}', {d:inTxt(m)}) : '';
const inShort = m => m > SOON ? dayWord(Date.now() + m * 60000) : inTxt(m);
function liftNow(item, upper, now, L) {
  if (!item) return {cls:'off', pill:t('No data'), msg:t('Not in today’s report'), open:false};
  if (item.status !== 'OPEN') return {cls:'off', pill:t('Closed'), msg: clean(item.remarks || item.additionalStatusName || '').name || t('Closed today'), open:false};
  const [a, b] = String(item.operatingHours || '').split('-').map(toMin);
  const partial = upper && upper.status !== 'OPEN';
  if (a == null || b == null) return {cls:'run', pill: partial ? t('Lower section only') : t('Open'), msg:'', open:true, partial};
  const first = item.operatingHours.split('-')[0].trim(), down = toMin(L && L.down);
  if (now.min < a) return {cls:'soon', pill:t('Opens {t}', {t:first}), msg:(a - now.min > SOON ? t('First ride up at {t}', {t:fmm(a)}) : t('First ride up in {d}', {d:inTxt(a - now.min)})), open:true, partial};
  if (now.min < b) return {cls: partial ? 'down' : 'run', pill: partial ? t('Lower section only') : t('Running'), msg:(b - now.min > SOON ? t('Last ride up at {t}', {t:fmm(b)}) : t('Last ride up in {d}', {d:inTxt(b - now.min)})), open:true, partial, running:true, closingSoon: b - now.min <= 90, left: inTxt(b - now.min)};
  if (down != null && now.min < down) return {cls:'down', pill:t('Uphill over'), msg:(t('Last ride down {t}', {t:L.down}) + inSfx(down - now.min)), open:true, partial};
  return {cls:'down', pill:t('Closed for today'), msg:(t("Opens tomorrow at {t} (today's hours)", {t:first}) + inSfx(1440 - now.min + a)), open:true, partial, shut:true, wait: inTxt(1440 - now.min + a)};
}
const dot = st => `<i class="dot ${st === 'OPEN' ? 'on' : ''}"></i>`;
const stLabel = st => st === 'OPEN' ? t('open') : t('closed');
const downNote = L => t('from {p}', {p:t(L.downFrom)}) + (L.down2 ? ` · ${L.down2[0]} ${t('from {p}', {p:L.down2[1]})}` : '');

function cardBody({L, s, li, sl, item, upper, first, lastUp, valley}) {
  const open = items => items.filter(i => i.status === 'OPEN').length;
  return `${s.msg ? `<p class="msg">${esc(s.msg)}</p>` : ''}
    ${s.open ? `
    <div class="times">
      <div>${esc(t('First up'))}<strong>${esc(first || '–')}</strong></div>
      <div>${esc(t('Last up'))}<strong>${esc(lastUp || '–')}</strong></div>
      <div>${esc(t('Last down'))}<strong>${esc(L.down)}<sup>*</sup></strong></div>
    </div>
    <p class="tt">* ${esc(downNote(L))}, ${esc(t('published timetable'))} ${fixedChip()} · ${srcLink(SRC.hours, t('Official hours'))}</p>
    ${upper ? `<p class="secs"><span>${dot(item.status)}${esc(t('Lower section {s}', {s:stLabel(item.status)}))}</span><span>${dot(upper.status)}${esc(t('Upper section {s}', {s:stLabel(upper.status)}))}${upper.operatingHours ? ' · ' + esc(upper.operatingHours) : ''}</span></p>` : ''}
    ${L.home ? `<div class="counts"><span><b>${open(li)}</b>/${li.length} ${esc(t('lifts'))}</span>${sl.length ? `<span><b>${open(sl)}</b>/${sl.length} ${esc(t('runs open'))}</span>` : ''}</div>` : ''}
    ${valley.length ? `<p class="vh">${esc(t('Runs down to the valley · {n} of {m} open', {n:open(valley), m:valley.length}))} ${srcLink(L.map || SRC.mapNord, t('Live ski map'))}</p><ul class="valley">${valley.map(v => { const c = clean(v.title); return `<li>${dot(v.status)}<span>${esc(c.name)}</span><small>${esc(c.extra)} ${stLabel(v.status)}</small></li>`; }).join('')}</ul>` : ''}
    ` : ''}
    ${li.length ? `<details><summary>${esc(sl.length ? t('All lifts and runs') : t('All lifts'))}</summary><p class="tt">${srcLink(SRC.lifts, t('Lifts'))} ${srcLink(SRC.slopes, t('Slopes'))} ${srcLink(L.map || SRC.mapNord, t('Live ski map'))}</p>
      <ul class="all">${li.map(i => `<li>${dot(i.status)}<span>${esc(clean(i.title).name)}</span><small>${esc(i.operatingHours || stLabel(i.status))}</small></li>`).join('')}</ul>
      ${sl.length ? `<ul class="all">${sl.map(i => { const c = clean(i.title); return `<li>${dot(i.status)}<span>${esc(c.name)}</span><small>${esc([i.colorName, c.extra].filter(Boolean).join(' · '))}</small></li>`; }).join('')}</ul>` : ''}
    </details>` : ''}`;
}

let lastRep = null;
function renderReport(rep) {
  // keep whatever the viewer has expanded across the per-minute re-render
  const openIdx = sel => [...document.querySelectorAll(sel + ' details')].map((d, i) => d.open ? i : -1).filter(i => i >= 0);
  const keep = {list: openIdx('#liftList'), others: openIdx('#liftOthers')};
  renderReportInner(rep);
  const restore = (sel, idx) => { const ds = document.querySelectorAll(sel + ' details'); idx.forEach(i => { if (ds[i]) ds[i].open = true; }); };
  if (lastRep) { restore('#liftList', keep.list); restore('#liftOthers', keep.others); }
  lastRep = rep;
}
/* Madrisa board: the three lifts that decide the day there, each with its last ride up and a countdown */
const MADRISA_BOARD = [
  {m: n => n.includes('saaseralp'), name: 'Madrisabahn gondola', sub: 'Klosters Dorf → Saaseralp', L: {down: '17:00'}},
  {m: n => n.includes('schaffürggli'), name: 'Schaffürggli', sub: '6-seater chairlift'},
  {m: n => n.includes('zügenhüttli'), name: 'Zügenhüttli', sub: '2-seater chairlift'},
];
function renderMadrisaBoard(items, now) {
  const box = $('#madrisaBoard'); if (!box) return;
  const rows = MADRISA_BOARD.map(B => ({B, item: items.find(i => B.m(norm(i.title)))})).filter(r => r.item);
  if (!rows.length) { box.innerHTML = ''; return; }
  box.innerHTML = `<h3>${esc(t('Madrisa: last rides up'))}</h3><ul class="mboard">${rows.map(({B, item}) => {
    const s = liftNow(item, null, now, B.L || {});
    const [first, last] = String(item.operatingHours || '').split('-').map(x => x.trim());
    return `<li class="${s.cls}"><span class="mbn">${dot(item.status)}<b>${esc(B.name)}</b><small>${esc(t(B.sub))}</small></span>
      <span class="mbt"><small>${esc(t('Last up'))}</small><strong>${esc(last || '–')}</strong></span>
      <span class="mbs"><span class="pill ${s.cls}">${esc(s.pill)}</span><small>${esc(s.running ? t('in {d}', {d: s.left}) : s.cls === 'soon' ? t('from {t}', {t: first}) : s.msg)}</small></span></li>`;
  }).join('')}</ul><p class="tt">${srcLink(SRC.hours, t('Official hours'))}</p>`;
}
function renderReportInner(rep) {
  const tab = k => (rep.tabs.find(t => t.key === k) || {}).content;
  const lifts = tab('lifts') || [], slopes = tab('slopes') || [];
  const now = zurichNow();
  const grp = (list, name) => (list.find(g => g.title === name) || {items: []}).items;
  const open = items => items.filter(i => i.status === 'OPEN').length;

  const cards = MAIN.map(L => {
    const li = grp(lifts, L.grp), sl = grp(slopes, L.grp);
    const item = li.find(i => L.m(norm(i.title)));
    const upper = L.s2 ? li.find(i => L.s2(norm(i.title)) && i !== item) : null;
    const s = liftNow(item, upper, now, L);
    const [first, lastUp] = String(item?.operatingHours || '').split('-').map(x => x.trim());
    const valley = L.valley ? L.valley.groups.flatMap(g => grp(slopes, g)).filter(i => L.valley.re.test(i.title) && i.type !== 'SLEDDING_TRAIL') : [];
    return {L, s, li, sl, item, upper, first, lastUp, valley};
  });
  const openRows = (() => { try { return JSON.parse(localStorage.getItem('openLifts') || '[]'); } catch (e) { return []; } })();

  $('#liftList').innerHTML = cards.filter(c => c.L.home).map(c => `
    <article class="lift home${c.s.open ? '' : ' closed'}">
      <div class="hd"><h3>${esc(c.L.name)}</h3><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span></div>
      ${cardBody(c)}
    </article>`).join('');
  $('#liftOthers').innerHTML = cards.filter(c => !c.L.home).map(c => `
    <details class="lrow${c.s.open ? '' : ' closed'}" data-lift="${esc(c.L.name)}"${openRows.includes(c.L.name) ? ' open' : ''}>
      <summary><span class="ln">${esc(c.L.name)}</span><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span><span class="lt">${c.s.open && c.first ? esc(`${c.first}–${c.lastUp}`) : ''}</span></summary>
      <div class="lbody">${cardBody(c)}</div>
    </details>`).join('');

  renderMadrisaBoard(grp(lifts, 'Madrisa'), now);
  const openM = cards.filter(c => c.s.open);
  $('#liftsTitle').textContent = t('{n} of {m} mountains open today', {n:openM.length, m:cards.length});
  const home = cards.filter(c => c.L.home);
  const homeRun = home.filter(c => c.s.running), homeSoon = home.filter(c => c.s.cls === 'soon');
  let sum;
  const names2 = list => list.map(c => c.L.short).join(t(' and '));
  if (homeRun.length === home.length) sum = t('{a} are running (last up {t}).', {a:names2(home), t:home.map(c => c.lastUp).join(' / ')});
  else sum = home.map(c => `${c.L.short}: ${c.s.pill.toLowerCase()}${c.s.open && c.lastUp && c.s.cls !== 'down' ? ' ' + t('(last up {t})', {t:c.lastUp}) : ''}`).join(' · ') + '.';
  if (homeSoon.length && !homeRun.length) sum = t('{a} open at {t}.', {a:names2(homeSoon), t:homeSoon[0].first}) + ' ' + sum;
  const shut = home.filter(c => c.s.shut);
  if (shut.length === home.length) sum = t('{a} are closed for today. First ride up tomorrow {t}.', {a:names2(home), t:shut[0].first});
  const late = home.find(c => c.s.closingSoon);
  if (late) sum += ' ' + t('{a}: last ride up in {d}.', {a:late.L.short, d:late.s.left});
  $('#summary').textContent = sum;

  // avalanche, merged
  const av = tab('avalanche');
  const want = ['Northern Prättigau', 'Southern Prättigau', 'Davos'];
  const groups = [];
  for (const b of (av?.bulletins || []).filter(b => want.includes(b.regionName))) {
    const pr = (b.problems || [])[0];
    const key = [b.danger?.level, b.danger?.sign, pr?.type, pr?.elevation?.label, (pr?.aspects || []).join(), b.validTo].join('|');
    const g = groups.find(x => x.key === key);
    if (g) g.regions.push(b.regionName); else groups.push({key, b, pr, regions: [b.regionName]});
  }
  const names = r => r.includes('Northern Prättigau') && r.includes('Southern Prättigau') ? ['Prättigau', ...r.filter(x => !/Prättigau/.test(x))] : r;
  const LEVEL = ['', 'Low', 'Moderate', 'Considerable', 'High', 'Very high'];
  const PROB = {persistent_weak_layers:'Persistent weak layers', wind_slab:'Wind slab', new_snow:'New snow', wet_snow:'Wet snow', gliding_snow:'Gliding snow'};
  const elev = e => !e ? '' : e.key === 'above' && e.lower ? t('above {m} m', {m:e.lower}) : e.key === 'below' && e.upper ? t('below {m} m', {m:e.upper}) : (e.label || '');
  $('#aval').innerHTML = groups.length ? groups.map(({b, pr, regions}) => {
    const d = b.danger || {};
    return `<div class="av lv${+d.level || 0}"><div class="lvl">${esc(d.level)}${esc(d.sign || '')}</div>
      <div><strong>${esc(LEVEL[+d.level] ? t(LEVEL[+d.level]) : (d.label || ''))} · ${esc(names(regions).join(', '))}</strong>
      <small>${pr ? esc(`${PROB[pr.type] ? t(PROB[pr.type]) : pr.typeLabel}, ${elev(pr.elevation)}${pr.aspects?.length ? t(', facing {a}', {a:pr.aspects.map(x => ({en:x, de:x.replace(/E/g, 'O'), fr:x.replace(/W/g, 'O')})[lang]).join(' ')}) : ''}`) : esc(t('No particular problem listed'))}<br>${esc(t('valid until {d} {t}', {d:dayWord(b.validTo), t:hhmm(b.validTo)}))}</small></div></div>`;
  }).join('') + `<p class="tt">${srcLink(SRC.slf, t('SLF avalanche bulletin'))}</p>` : `<p class="muted">${esc(t('No avalanche bulletin in the feed right now.'))}</p>`;
  if (groups.length) { const d = groups[0].b.danger; chip('aval', t('Avalanche {l}', {l:`${d.level}${d.sign || ''}`}), 'lv' + d.level); }

  // snow stations
  const st = (tab('stations')?.stations || []).slice();
  const main = ['Klosters', 'Madrisa', 'Weissfluhjoch'];
  const val = (s, k) => s.values.find(x => x.key === k);
  const stCard = s => {
    const dep = val(s, 'snowDepth'), n24 = val(s, 'freshSnow24h'), n7 = val(s, 'freshSnow7d'), air = val(s, 'airTemperature'), wm = val(s, 'windMean'), wg = val(s, 'windGust'), wd = val(s, 'windDirection');
    const facts = [n24 || n7 ? t('new {a} (24 h) · {b} (7 days)', {a:n24 ? n24.display : '–', b:n7 ? n7.display : '–'}) : '', air ? air.display : '',
      wm ? t('wind {v} km/h {d}', {v:`${wm.value}${wg ? '/' + wg.value : ''}`, d: wd ? compass(wd.value) : ''}) : ''].filter(Boolean);
    return `<div class="stn"><div class="sh"><strong>${esc(s.title)}</strong><small>${esc(s.elevationLabel)} · ${esc(s.measuredAtLabel ? s.measuredAtLabel.split(' ')[1] : '')}${s.isOutdated ? ' ' + esc(t('(old)')) : ''}</small></div>
      <div class="sd">${esc(dep ? dep.display : '–')}</div><div class="sf${wg && wg.value >= 50 ? ' gust' : ''}">${facts.map(esc).join('<br>')}</div></div>`;
  };
  const m1 = main.map(n => st.find(s => s.title === n)).filter(Boolean), m2 = st.filter(s => !main.includes(s.title));
  $('#stations').innerHTML = m1.map(stCard).join('') || `<p class="muted">${esc(t('No station data.'))}</p>`;
  $('#stations2').innerHTML = m2.map(stCard).join('');
  $('#moreStations').hidden = !m2.length;
  const wf = st.find(s => s.title === 'Weissfluhjoch');
  if (wf && !meteoObsNow) { const a = val(wf, 'airTemperature'), g = val(wf, 'windGust'); chip('wind', t('Weissfluhjoch {t}, gusts {g}', {t: a ? a.display.replace(' °C', '°') : '', g: g ? g.value : '–'}), g && g.value >= 50 ? 'warn' : ''); }

  // sledging, cross-country
  const tob = grp(tab('tobogganing') || [], 'Klosters'), xc = grp(tab('crossCountry') || [], 'Klosters');
  $('#extras').innerHTML = `
    <div class="card"><h3>${esc(t('Sledge runs, Klosters · {n} of {m} open', {n:open(tob), m:tob.length}))}</h3><p class="tt">${srcLink(SRC.report, t('Davos Klosters report'))}</p><ul class="all">${tob.map(i => { const c = clean(i.title); return `<li>${dot(i.status)}<span>${esc(c.name)}</span><small>${esc(c.extra)} ${stLabel(i.status)}</small></li>`; }).join('') || `<li>${esc(t('No data'))}</li>`}</ul>
    <p class="muted xc">${esc(t('Cross-country, Klosters: {n} of {m} trails open.', {n:open(xc), m:xc.length}))}</p></div>`;
  $('#srcMountain').textContent = t('Lifts, runs, sledging and snow stations: Davos Klosters lift & piste report, checked {t}. Avalanche: SLF. Forecast: Open-Meteo and MeteoSwiss. Last rides down: published timetable.', {t:hhmm(fresh.report || Date.now())});
}
$('#liftOthers').addEventListener('toggle', () => {
  try { localStorage.setItem('openLifts', JSON.stringify($$('#liftOthers details.lrow[open]').map(d => d.dataset.lift))); } catch (e) {}
}, true);

function slimReport(c) { // drop the heavy snow-depth history before caching
  try { const s = c.tabs.find(t => t.key === 'stations'); if (s?.content?.stations) s.content.stations.forEach(x => { delete x.week; }); delete s?.content?.map; } catch (e) {}
  return c;
}
async function loadReport(force) {
  const cached = store.get('report', 5 * 60000);
  if (cached && !force) { fresh.report = cached.t; renderReport(cached.d); $('#updated').textContent = hhmm(cached.t); return; }
  try {
    const r = await fetch(REPORT, {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
    const rep = ((await r.json()).content || []).find(x => x.type === 'spotintegrations_reports');
    if (!rep) throw new Error('report block missing');
    const c = slimReport(rep.content); store.set('report', c); mark('report'); renderReport(c);
  } catch (e) {
    const old = store.get('report');
    if (old) { fresh.report = old.t; renderReport(old.d); renderChips(); return; }
    $('#liftList').innerHTML = `<p class="muted">${esc(t("The live lift report didn't load ({e}).", {e:e.message}))} <a href="${esc(SRC.report)}">${esc(t('Open it on davos.ch'))}</a>.</p>`;
    $('#summary').textContent = t('Live lift report unavailable right now.');
  }
}

/* =========================================================
   2. Webcams — only loaded once the Webcams tab is opened
   ========================================================= */
const CAM = 'https://www.davosklostersmountains.ch/';
const FERATEL = id => `https://webtv.feratel.com/webtv/?cam=${id}&t=9&design=v5&c0=0&c2=1&c8=0&c11=0&c34=0&lg=en&s=0&c19=0&c37=0`;
const cam = (dir, id, size = 'img-lightbox-teaser') => `${dir}/${id}/image-thumb__${id}__${size}/image.jpg`;
const CAMS = [
  {g:'Around Klosters'},
  {pan:'Weissfluhjoch', alt:'2662 m · 360°', wide:true, src:cam('webcams/Parsenn%20Panorama', 615, 'img-lightbox-teaser-lg'), live:4002},
  {name:'Gotschna', alt:'seen from Parsenn', src:cam('webcams/Parsenn%20Blick%20Gotschna', 605)},
  {name:'Schifer', alt:'Parsenn, above Klosters', src:cam('webcams/Parsenn%20Blick%20Schifer', 603)},
  {name:'Dorftäli', alt:'Parsenn', src:cam('webcams/Parsenn%20Blick%20Dorft%C3%A4li', 607)},
  {pan:'Madrisa', alt:'Saaseralp · 360°', wide:true, src:cam('webcams/Madrisa%20Panorama', 619, 'img-lightbox-teaser-lg'), live:4007},
  {name:'Madrisaland', alt:'middle, 1892 m', src:cam('webcams/Madrsia%20Madrisaland', 623)},
  {name:'Schaffürggli', alt:'top station, 2390 m', src:cam('webcams/Madrisa%20Schaff%C3%BCrggli', 621)},
  {g:'Peaks around'},
  {pan:'Jakobshorn', alt:'2590 m · 360°', wide:true, src:cam('webcams/Jakobshorn%20Panorama', 31, 'img-lightbox-teaser-lg'), live:4003},
  {name:'Jakobshorn summit', alt:'looking across to Parsenn', src:cam('webcams/Jakobshorn%20Blick%20Gipfel%20Davos', 29)},
  {name:'Jakobshorn', alt:'looking up at the summit', src:cam('Webcams/blick-jakobshorn', 213766)},
  {pan:'Rinerhorn', alt:'2490 m · 360°', wide:true, src:cam('webcams/Rinerhorn%20Panorama', 617, 'img-lightbox-teaser-lg'), live:4310},
  {name:'Jatzmeder', alt:'Rinerhorn top station', src:cam('webcams/Rinerhorn%20Blick%20Jatzmeder', 609)},
  {name:'Juonli', alt:'Rinerhorn', src:cam('webcams/Rinerhorn%20Blick%20Juonli', 613)},
];
const bust = () => 't=' + Math.floor(Date.now() / 300000);
const camName = c => c.pan ? t('{p} panorama', {p:c.pan}) : t(c.name);
const camAlt = c => c.alt.replace(/^(.*?)( · 360°)?$/, (m, a, p) => (/^\d/.test(a) ? a : t(a)) + (p || ''));
const camFig = (c, q) => `<figure class="cam${c.wide ? ' wide' : ''}">
    <div class="frame"><a href="${esc(CAM + c.src.replace(/img-lightbox-teaser(-lg)?/, 'lightbox'))}"><img loading="lazy" alt="${esc(t('{n} webcam', {n:camName(c)}))}" src="${esc(CAM + c.src + '?' + q)}"></a></div>
    <figcaption><span class="cn">${esc(camName(c))} <small>${esc(camAlt(c))}</small></span>${c.live ? `<button class="mini" type="button" data-live="${c.live}">${esc(t('Play 360°'))}</button>` : ''}</figcaption>
  </figure>`;
function renderCams() {
  if ($('.frame[data-live]')) return; // don't kill a running 360° player
  const q = bust(), now = stamp();
  let html = '', row = [];
  const flush = () => { if (row.length) { html += `<div class="camrow">${row.join('')}</div>`; row = []; } };
  for (const c of CAMS) {
    if (c.g) { flush(); html += `<h3 class="group">${esc(t(c.g))} <small>${esc(t('stills loaded {t}', {t:now}))} · ${srcLink(SRC.cams, t('Official webcams'))}</small></h3>`; }
    else if (c.wide) { flush(); html += camFig(c, q); }
    else row.push(camFig(c, q));
  }
  flush();
  $('#camList').innerHTML = html;
  $$('#camList img').forEach(img => img.addEventListener('error', () => {
    const ph = document.createElement('div'); ph.className = 'ph'; ph.textContent = t('Webcam image not available right now.'); img.replaceWith(ph);
  }, {once:true}));
  mark('cams');
}
$('#camList').addEventListener('click', e => {
  const b = e.target.closest('button[data-live]'); if (!b) return;
  const fr = b.closest('figure').querySelector('.frame');
  if (fr.dataset.live) { delete fr.dataset.live; renderCams(); return; }
  fr.dataset.live = '1';
  fr.innerHTML = `<iframe title="360° live webcam" allow="fullscreen" allowfullscreen src="${esc(FERATEL(b.dataset.live))}"></iframe>`;
  b.textContent = t('Back to still');
});
const heroWide = matchMedia('(min-width: 900px)');
function renderHero() { // desktop only; phones skip the image entirely
  if (!heroWide.matches) return;
  $('#heroImg').src = CAM + cam('webcams/Parsenn%20Blick%20Gotschna', 605, 'lightbox') + '?' + bust();
  $('#heroTime').textContent = t('loaded {t}', {t:stamp()});
}
heroWide.addEventListener('change', renderHero);

/* ---------- live ski maps (SISmap, the same live map the operator embeds), loaded on tap ---------- */
$('#skimaps').addEventListener('click', e => {
  const b = e.target.closest('button[data-skimap]'); if (!b) return;
  const box = b.closest('.skimap').querySelector('.smframe');
  if (box.firstChild) { box.innerHTML = ''; b.dataset.en = 'Show live map'; b.textContent = t('Show live map'); return; }
  box.innerHTML = `<iframe title="${esc(b.dataset.title)} live ski map" src="${esc(b.dataset.skimap)}" allow="fullscreen"></iframe>`;
  b.dataset.en = 'Hide map'; b.textContent = t('Hide map');
});

/* =========================================================
   3. Forecast (Open-Meteo)
   ========================================================= */
const SPOTS = [
  {n:'Klosters Platz', lat:46.869, lon:9.882, el:1190},
  {n:'Gotschnagrat', lat:46.858, lon:9.847, el:2285},
  {n:'Weissfluhjoch', lat:46.833, lon:9.806, el:2662},
  {n:'Madrisa Saaseralp', lat:46.904, lon:9.906, el:2200},
  {n:'Jakobshorn', lat:46.773, lon:9.858, el:2590},
  {n:'Rinerhorn', lat:46.746, lon:9.874, el:2490},
];
const WMO = {0:'Clear',1:'Mostly clear',2:'Partly cloudy',3:'Overcast',45:'Fog',48:'Freezing fog',51:'Drizzle',53:'Drizzle',55:'Drizzle',56:'Freezing drizzle',57:'Freezing drizzle',61:'Rain',63:'Rain',65:'Heavy rain',66:'Freezing rain',67:'Freezing rain',71:'Light snow',73:'Snow',75:'Heavy snow',77:'Snow grains',80:'Showers',81:'Showers',82:'Heavy showers',85:'Snow showers',86:'Heavy snow showers',95:'Thunderstorm',96:'Thunderstorm',99:'Thunderstorm'};
const snowTxt = v => v >= 1 ? `<b class="snow">${esc(t('{n} cm snow', {n:Math.round(v)}))}</b>` : esc(v > 0 ? t('a dusting') : t('no snow'));
const wmo = c => WMO[c] ? t(WMO[c]) : '—';
// weather pictograms (inline SVG, no external images)
const ICON_SUN = '<circle cx="32" cy="32" r="11" fill="#f5b301"/><g stroke="#f5b301" stroke-width="4" stroke-linecap="round"><path d="M32 8v7M32 49v7M8 32h7M49 32h7M15 15l5 5M44 44l5 5M49 15l-5 5M20 44l-5 5"/></g>';
const ICON_MOON = '<path d="M38 12a20 20 0 1 0 14 30 16 16 0 0 1-14-30z" fill="#c9b458"/>';
const cloud = (x = 0, y = 0, fill = 'var(--cloud)') => `<path transform="translate(${x} ${y})" d="M18 50h30a11 11 0 0 0 0-22 15 15 0 0 0-28-3 10 10 0 0 0-2 25z" fill="${fill}"/>`;
function icon(code, night, size = 40) {
  const c = +code, k = c <= 1 ? 'clear' : c === 2 ? 'partly' : c === 3 ? 'cloud' : c <= 48 ? 'fog' : (c >= 71 && c <= 77) || c === 85 || c === 86 ? 'snow' : c >= 95 ? 'storm' : 'rain';
  const sky = night ? ICON_MOON : ICON_SUN;
  let g;
  if (isNaN(c)) return '';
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
  const wf = d[2];
  if (wf) { const t1 = wf.daily.snowfall_sum[1]; chip('snow', t1 >= 1 ? t('+{n} cm tomorrow', {n:Math.round(t1)}) : t('No snow tomorrow'), t1 >= 1 ? 'good' : ''); }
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
   3b. MeteoSwiss: Weissfluhjoch measured (10-min, OGD) + ICON-CH1 model for Weissfluhjoch and Klosters
   ========================================================= */
const WFJ_CSV = 'https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/wfj/ogd-smn_wfj_t_now.csv';
const MSPOTS = [{id:'wfj', n:'Weissfluhjoch', el:2691, lat:46.8333, lon:9.8064}, {id:'klo', n:'Klosters', el:1190, lat:46.869, lon:9.882}];
let meteoObsNow = null;
function parseWFJ(text) {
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
    const [obsR, modR] = await Promise.allSettled([fetch(WFJ_CSV).then(r => r.ok ? r.text() : Promise.reject(r.status)), fetch(u).then(r => r.ok ? r.json() : Promise.reject(r.status))]);
    const since = Date.now() - 6.5 * 3600000;
    const obs = obsR.status === 'fulfilled' ? parseWFJ(obsR.value).filter(r => r.t >= since) : [];
    let mod = modR.status === 'fulfilled' ? modR.value : null; if (mod && !Array.isArray(mod)) mod = [mod];
    const model = (mod || []).map(m => m.hourly.time.map((tt, i) => ({t: tt * 1000, temp: m.hourly.temperature_2m[i], wind: m.hourly.wind_speed_10m[i], gust: m.hourly.wind_gusts_10m[i] || null, dir: m.hourly.wind_direction_10m[i], code: m.hourly.weather_code[i]})));
    if (!obs.length && !model.length) throw new Error('no data');
    const d = {obs, model}; store.set('meteo', d); mark('meteo'); renderMeteo(d);
  } catch (e) {
    const old = store.get('meteo'); if (old) { fresh.meteo = old.t; renderMeteo(old.d); return; }
    $('#meteoBox').innerHTML = `<p class="muted">${esc(t('Weather data not reachable right now.'))}</p>`;
  }
}
// small SVG chart: x from now-6h to now+12h; measured solid, model dashed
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
  const cards = MSPOTS.map((sp, i) => {
    const mod = d.model[i] || [], obs = sp.id === 'wfj' ? d.obs : [];
    const futM = mod.filter(p => p.t >= now - 3600000);
    const last = obs[obs.length - 1], cur = last || (mod.length ? nearest(mod) : null);
    if (!cur) return '';
    const past = obs.length ? obs : mod.filter(p => p.t <= now);
    const pmin = Math.round(Math.min(...past.map(p => p.temp))), pmax = Math.round(Math.max(...past.map(p => p.temp)));
    const pg = past.filter(p => p.gust != null).reduce((a, b) => b.gust > (a ? a.gust : -1) ? b : a, null);
    const fmin = futM.length ? Math.round(Math.min(...futM.map(p => p.temp))) : null, fmax = futM.length ? Math.round(Math.max(...futM.map(p => p.temp))) : null;
    const fg = futM.length ? Math.round(Math.max(...futM.map(p => p.gust || 0))) : null;
    const g = cur.gust != null ? Math.round(cur.gust) : null;
    const tempSeries = [{pts: obs.map(p => ({t: p.t, v: p.temp})), cls: 'lt'}, {pts: mod.map(p => ({t: p.t, v: p.temp})), cls: obs.length ? 'lt dash' : 'lt dash'}];
    const windSeries = [{pts: obs.map(p => ({t: p.t, v: p.gust})), cls: 'lg'}, {pts: obs.map(p => ({t: p.t, v: p.wind})), cls: 'lw'},
      {pts: mod.map(p => ({t: p.t, v: p.gust})), cls: 'lg dash'}, {pts: mod.map(p => ({t: p.t, v: p.wind})), cls: 'lw dash'}];
    return `<div class="mcard">
      <div class="mh"><div><h3>${esc(sp.n)}</h3><small>${sp.el} m · ${esc(last ? t('measured {t}', {t:hhmm(last.t)}) : t('model now'))}</small></div>
        <div class="mt">${icon((nearest(mod) || {}).code, isNight(now), 44)}${Math.round(cur.temp * 10) / 10}°</div></div>
      <p class="mw"><span class="${g != null && g >= 50 ? 'gust' : ''}">${esc(t('wind {w} km/h from {d}', {w:Math.round(cur.wind), d:compass(cur.dir)}))} · ${esc(t('gusts {g} km/h', {g: g ?? '–'}))}</span>${last && last.snow != null ? ' · ' + esc(t('snow depth {s} cm', {s:Math.round(last.snow)})) : ''}</p>
      <p class="ms">${esc(t('last 6 h'))}: ${esc(t('min {a}° · max {b}°', {a:pmin, b:pmax}))}${pg ? ' · ' + esc(t('peak gust {g} km/h at {t}', {g:Math.round(pg.gust), t:hhmm(pg.t)})) : ''}<br>
        ${fmin != null ? esc(t('Next 12 h: {a}…{b}°, gusts up to {g} km/h', {a:fmin, b:fmax, g:fg})) : ''}</p>
      <div class="hours12" role="list" aria-label="${esc(t('Next 12 hours'))}">${futM.filter(p => p.t > now).filter((p, k) => k % 2 === 0).slice(0, 6).map(p => `<div role="listitem"><span>${esc(hhmm(p.t))}</span>${icon(p.code, isNight(p.t), 34)}<b>${Math.round(p.temp)}°</b><small class="${(p.gust || 0) >= 50 ? 'gust' : ''}">${Math.round(p.gust || p.wind)} km/h</small></div>`).join('')}</div>
      <p class="clab">${esc(t('Temperature'))}</p>${chartSVG(tempSeries, '°', {label: t('Temperature')})}
      <p class="clab">${esc(t('Wind and gusts'))} <small>km/h</small></p>${chartSVG(windSeries, '', {zero: true, label: t('Wind and gusts')})}
    </div>`;
  }).join('');
  $('#meteoBox').innerHTML = cards;
  const o = d.obs[d.obs.length - 1];
  if (o) { meteoObsNow = o; const gg = o.gust != null ? Math.round(o.gust) : '–'; chip('wind', t('Weissfluhjoch {t}, gusts {g}', {t: Math.round(o.temp) + '°', g: gg}), o.gust >= 50 ? 'warn' : ''); }
}

/* =========================================================
   4. Trains (transport.opendata.ch), train-only by station id, expandable legs
   ========================================================= */
const ST = {dorf:['8509067','Klosters Dorf'], platz:['8509068','Klosters Platz'], davos:['8509072','Davos Dorf']};
const LOCAL = [['dorf','platz'], ['platz','dorf'], ['platz','davos'], ['davos','platz']];
const LONG = [['home','platz']];
// Travel is organised by where you are: Klosters Platz, the Madrisa valley station (= Klosters Dorf station, 100 m apart) or home.
const ORIGINS = {
  platz: {n:'Klosters Platz', lat:46.8690, lon:9.8812, bus:[0], pairs:[['platz','dorf'], ['platz','davos'], ['platz','home']]},
  mad: {n:'Madrisa', lat:46.8844, lon:9.8759, bus:[1], pairs:[['dorf','platz'], ['dorf','davos'], ['dorf','home']]},
  home: {n:'Home', bus:[], pairs:LONG},
};
const durMin = s => { const m = /(\d+)d(\d+):(\d+)/.exec(s || ''); return m ? (+m[1]) * 1440 + (+m[2]) * 60 + (+m[3]) : null; };
const depTime = c => new Date((c.from.prognosis && c.from.prognosis.departure) || c.from.departure);
const lineName = j => { const cat = j.category || '', num = String(j.number || ''); return num && num.length <= 2 ? cat + num : cat; };

// keep a departure on screen until 5 min after it should have left: buses are often a bit late
const GRACE = 5 * 60000;
const zStamp = ms => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit', hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(new Date(ms)).map(x => [x.type, x.value]));
  return {date: `${p.year}-${p.month}-${p.day}`, time: `${p.hour}:${p.minute}`}; };
const whenTxt = m => m > 0 ? t('in {d}', {d: inTxt(m)}) : m >= -1 ? t('now') : t('{n} min ago', {n: -m});
async function connections(from, to, want) {
  const u = new URL('https://transport.opendata.ch/v1/connections');
  const z = zStamp(Date.now() - GRACE);
  const p = new URLSearchParams({from: ST[from][0], to: ST[to][0], limit: String(want + 4), date: z.date, time: z.time});
  p.append('transportations[]', 'train');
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
  const meta = [long ? (c.transfers ? t(c.transfers === 1 ? '{n} change' : '{n} changes', {n:c.transfers}) + (via.length ? ' (' + via.join(', ') + ')' : '') : t('direct')) : ''].filter(Boolean).join(' · ');
  return `<details class="conn" data-dep="${depMs}"><summary>
    <div class="t">${esc(hhmm(dep))}${late > 0 ? `<span class="late">+${late}</span>` : ''}</div>
    <div class="l"><b>${esc(js.map(s => lineName(s.journey)).filter(Boolean).join(' › ') || t('Train'))}</b> <span class="in${inMin < 0 ? ' past' : ''}">${esc(inMin > SOON ? dayWord(depTime(c)) : whenTxt(inMin))}</span><br><small>${c.from.platform ? esc(t('pl. {p}', {p:c.from.platform})) + ' → ' : ''}${esc(t('arr. {t}', {t:hhmm(c.to.arrival)}))}${meta ? ' · ' + esc(meta) : ''}</small></div>
    <div class="d">${d != null ? fmtDur(d) : ''}</div></summary>
    <ol class="legs">${legs(c)}</ol><p class="tt legsrc">${srcLink(timetableUrl(c.from.station.name, c.to.station.name, c.from.departure), t('Full timetable (search.ch)'))}</p></details>`;
}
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
  if (!box.children.length) box.innerHTML = list.map(([f, to]) => `<div class="route"><h3><span class="modes"></span>${esc(ST[f][1])} → ${esc(ST[to][1])}</h3><div class="body muted">${esc(t('Loading…'))}</div></div>`).join('');
  await Promise.all(list.map(async ([f, to], i) => {
    const body = box.children[i].querySelector('.body');
    const openIdx = [...body.querySelectorAll('details.conn')].findIndex(d => d.open);
    try {
      const cs = await connections(f, to, want);
      body.className = 'body';
      body.innerHTML = cs.length ? cs.map(c => connRow(c, long || f === 'home' || to === 'home')).join('') : `<p class="muted">${esc(t('No trains found.'))}</p>`;
      if (openIdx >= 0 && body.querySelectorAll('details.conn')[openIdx]) body.querySelectorAll('details.conn')[openIdx].open = true;
      clip(body);
      setMode(box.children[i], cs);
      if (f === 'dorf' && to === 'platz' && cs[0]) { chip('train', t('Train Dorf→Platz {t} ({d})', {t:hhmm(cs[0].from.departure), d:inShort(Math.max(0, Math.round((depTime(cs[0]) - Date.now()) / 60000)))})); mark('chipTrain'); }
    } catch (e) {
      body.className = 'body muted';
      body.innerHTML = `${esc(t('Timetable not reachable right now.'))} <a href="https://www.sbb.ch/${lang}">${esc(t('Open SBB'))}</a>`;
    }
  }));
  mark('trains');
}
async function loadChipTrain() {
  try { const cs = await connections('dorf', 'platz', 1); if (cs[0]) { chip('train', t('Train Dorf→Platz {t} ({d})', {t:hhmm(cs[0].from.departure), d:inShort(Math.max(0, Math.round((depTime(cs[0]) - Date.now()) / 60000)))})); mark('chipTrain'); } } catch (e) {}
}
/* ---------- bus 235: Klosters Platz ⇄ Madrisa valley station (stationboard, so only line 235 shows) ---------- */
const BUS235 = [{from:'8594551', fromN:'Klosters Platz, Bahnhof', to:'8582889', toN:'Klosters, Madrisabahn', label:'Klosters Platz → Madrisa'},
                {from:'8582889', fromN:'Klosters, Madrisabahn', to:'8594551', toN:'Klosters Platz, Bahnhof', label:'Madrisa → Klosters Platz'}];
async function busDeps(b, want) {
  const z = zStamp(Date.now() - GRACE);
  const r = await fetch(`https://transport.opendata.ch/v1/stationboard?id=${b.from}&limit=24&transportations[]=bus&datetime=${encodeURIComponent(z.date + ' ' + z.time)}`); if (!r.ok) throw new Error(r.status);
  return ((await r.json()).stationboard || []).filter(s => String(s.number) === '235' && (s.passList || []).some(p => p.station?.id === b.to))
    .map(s => ({s, dep: new Date(s.stop.prognosis?.departure || s.stop.departure), arr: (s.passList.find(p => p.station?.id === b.to) || {}).arrival}))
    .filter(x => x.dep - Date.now() >= -GRACE).slice(0, want);
}
function busRow(b, x) {
  const s = x.s, late = s.stop.delay || 0, inMin = Math.round((x.dep - Date.now()) / 60000);
  const dur = x.arr ? Math.round((new Date(x.arr) - new Date(s.stop.departure)) / 60000) : null;
  const stops = s.passList.slice(0, s.passList.findIndex(p => p.station?.id === b.to) + 1);
  return `<details class="conn" data-dep="${x.dep.getTime()}"><summary>
    <div class="t">${esc(hhmm(s.stop.departure))}${late > 0 ? `<span class="late">+${late}</span>` : ''}</div>
    <div class="l"><b>${esc(t('Bus {n}', {n: 235}))}</b> <span class="in${inMin < 0 ? ' past' : ''}">${esc(inMin > SOON ? dayWord(x.dep) : whenTxt(inMin))}</span><br><small>${s.stop.platform ? esc(t('pl. {p}', {p: s.stop.platform})) + ' → ' : ''}${x.arr ? esc(t('arr. {t}', {t: hhmm(x.arr)})) : ''}</small></div>
    <div class="d">${dur != null ? dur + ' min' : ''}</div></summary>
    <ol class="legs">${stops.map(p => `<li>${esc(hhmm(p.departure || p.arrival))} ${esc(p.station.name)}</li>`).join('')}</ol>
    <p class="tt legsrc">${srcLink(timetableUrl(b.fromN, b.toN, s.stop.departure), t('Full timetable (search.ch)'))}</p></details>`;
}
async function renderBus(idx) {
  const box = $('#busLines'); if (!box) return;
  const list = idx.map(i => BUS235[i]);
  if (!list.length) { box.innerHTML = ''; return; }
  if (!box.children.length) box.innerHTML = list.map(b => `<div class="route"><h3><span class="modes">${modeBadge('bus')}</span>${esc(t(b.label))} <small>${esc(t('Bus {n}', {n: 235}))}</small></h3><div class="body muted">${esc(t('Loading…'))}</div></div>`).join('');
  await Promise.all(list.map(async (b, i) => {
    const body = box.children[i].querySelector('.body');
    const openIdx = [...body.querySelectorAll('details.conn')].findIndex(d => d.open);
    try {
      const xs = await busDeps(b, 4);
      body.className = 'body';
      body.innerHTML = xs.length ? xs.map(x => busRow(b, x)).join('') : `<p class="muted">${esc(t('No more buses today.'))}</p>`;
      if (openIdx >= 0 && body.querySelectorAll('details.conn')[openIdx]) body.querySelectorAll('details.conn')[openIdx].open = true;
      clip(body);
    } catch (e) { body.className = 'body muted'; body.innerHTML = esc(t('Timetable not reachable right now.')); }
  }));
}
let seg = (() => { try { const o = JSON.parse(localStorage.getItem('fromStop') || 'null'); return o && ORIGINS[o.k] ? o.k : 'platz'; } catch (e) { return 'platz'; } })();
function loadTrains() {
  const O = ORIGINS[seg];
  if (seg === 'home') { if (!home) return; return renderRoutes($('#longTrains'), O.pairs, 3, true); }
  renderBus(O.bus);
  return renderRoutes($('#localTrains'), O.pairs.filter(([f, to]) => ST[f] && ST[to]), 3, false);
}
function setSeg(s, quiet, auto) {
  if (s === 'local') s = seg === 'home' ? 'platz' : seg;
  if (!ORIGINS[s]) s = 'platz';
  const changed = s !== seg; seg = s;
  if (!auto && !quiet) { try { localStorage.setItem('fromStop', JSON.stringify({k: s, t: Date.now()})); } catch (e) {} }
  $$('.seg [data-seg]').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.seg === s)));
  $('#s-local').hidden = s === 'home'; $('#s-home').hidden = s !== 'home';
  if (changed) { $('#localTrains').innerHTML = ''; $('#busLines').innerHTML = ''; }
  if (!quiet) { history.replaceState(null, '', s === 'home' ? '#travel-home' : '#travel'); loadTrains(); if (s === 'home') loadDrive(); }
}
$('.seg').addEventListener('click', e => { const b = e.target.closest('[data-seg]'); if (b) { $('#nearNote').textContent = ''; setSeg(b.dataset.seg); } });

/* ---------- "Nearest": pick the origin closest to the phone's location (asked only when tapped; reused if already allowed) ---------- */
const km = (a, b, c, d) => { const R = 6371, r = x => x * Math.PI / 180, dl = r(c - a), dn = r(d - b);
  return 2 * R * Math.asin(Math.sqrt(Math.sin(dl / 2) ** 2 + Math.cos(r(a)) * Math.cos(r(c)) * Math.sin(dn / 2) ** 2)); };
async function homeCoord() {
  if (!home) return null;
  if (home.lat != null) return [home.lat, home.lon];
  try {
    const st = ((await (await fetch('https://transport.opendata.ch/v1/locations?type=station&query=' + encodeURIComponent(home.name))).json()).stations || []).find(x => x.id === home.id);
    if (st && st.coordinate) { home.lat = st.coordinate.x; home.lon = st.coordinate.y; try { localStorage.setItem('homeStation', JSON.stringify(home)); } catch (e) {} return [home.lat, home.lon]; }
  } catch (e) {}
  return null;
}
function pickNearest(auto) {
  const note = $('#nearNote');
  if (!navigator.geolocation) { if (!auto) note.textContent = t('Location is not available on this device.'); return; }
  if (!auto) note.textContent = t('Finding your location…');
  navigator.geolocation.getCurrentPosition(async p => {
    const {latitude: la, longitude: lo} = p.coords;
    const cand = Object.entries(ORIGINS).filter(([, o]) => o.lat != null).map(([k, o]) => [k, km(la, lo, o.lat, o.lon)]);
    const hc = await homeCoord(); if (hc) cand.push(['home', km(la, lo, hc[0], hc[1])]);
    cand.sort((a, b) => a[1] - b[1]);
    const [k, d] = cand[0], dist = d < 1 ? Math.round(d * 1000) + ' m' : (d < 10 ? d.toFixed(1) : Math.round(d)) + ' km';
    if (k !== 'home' && d > 30) { note.textContent = t('You are {d} from Klosters.', {d: dist}) + (home ? '' : ' ' + t('Set a home station to see trips from there.')); return; }
    note.textContent = t('Nearest stop: {s}, {d} away.', {s: k === 'home' ? home.name : t(ORIGINS[k].n), d: dist});
    setSeg(k, false, auto);
  }, err => { if (!auto) note.textContent = err.code === 1 ? t('Location permission was declined. Pick a stop instead.') : t('Could not get your location.'); },
  {enableHighAccuracy: false, timeout: 10000, maximumAge: 300000});
}
$('#nearBtn').addEventListener('click', () => pickNearest(false));
async function autoNearest() {
  try {
    const o = JSON.parse(localStorage.getItem('fromStop') || 'null');
    if (o && Date.now() - o.t < 3 * 3600000) return;            // a stop chosen by hand in the last 3 h wins
    const pm = navigator.permissions && await navigator.permissions.query({name: 'geolocation'});
    if (pm && pm.state === 'granted') pickNearest(true);        // never prompt on its own
  } catch (e) {}
}

/* ---------- car: Google Maps only on tap; Routes text line only with a key ---------- */
$('#p-travel').addEventListener('click', e => {
  const b = e.target.closest('button[data-map]'); if (!b) return;
  const [o, d] = b.dataset.map.split('|');
  const box = $('#mapBox');
  box.innerHTML = `<figure><div class="mapph">${esc(t('Loading map…'))}</div><iframe title="${esc(t('Driving {o} to {d}', {o, d}))}" referrerpolicy="no-referrer-when-downgrade" src="https://maps.google.com/maps?saddr=${encodeURIComponent(o)}&daddr=${encodeURIComponent(d)}&hl=${lang}&output=embed"></iframe>
    <figcaption><a href="https://www.google.com/maps/dir/?api=1&origin=${encodeURIComponent(o)}&destination=${encodeURIComponent(d)}&travelmode=driving">${esc(t('Open {o} → {d} in Google Maps', {o, d}))}</a></figcaption></figure>`;
  box.querySelector('iframe').addEventListener('load', () => box.querySelector('.mapph')?.remove(), {once:true});
});
async function loadDrive() {
  if (!GOOGLE_KEY) return;
  if (!home) return;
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
let home = (() => { try { const h = JSON.parse(localStorage.getItem('homeStation') || 'null'); return h && h.id && h.name ? h : null; } catch (e) { return null; } })();
function renderHome() {
  $('#seg-home').textContent = home ? home.name : t('Home');
  ST.mad = ST.mad || ['8582889', t('Madrisa')];
  $('#homeForm').hidden = !!home; $('#homeTrips').hidden = !home;
  if (!home) { delete ST.home; return; }
  ST.home = [home.id, home.name];
  $('#homeName').textContent = home.name;
  $('#longTrains').innerHTML = '';
  $('#mapBox').innerHTML = '';
  const pairs = [['Klosters Platz', home.name], [home.name, 'Klosters Platz']];
  $('#driveLines').innerHTML = pairs.map(([o, d]) => `<p class="drive" data-drive="${esc(o)}, Switzerland|${esc(d)}, Switzerland"></p>`).join('');
  $('#carBtns').innerHTML = pairs.map(([o, d]) => `<button class="btn" type="button" data-map="${esc(o)}|${esc(d)}">${esc(t('Show drive time {o} → {d}', {o:o.replace(' Platz', ''), d:d.replace(' Platz', '')}))}</button>`).join('');
}
function setHome(h) {
  home = h;
  try { h ? localStorage.setItem('homeStation', JSON.stringify(h)) : localStorage.removeItem('homeStation'); } catch (e) {}
  renderHome();
  $('#localTrains').innerHTML = '';
  if (current === 'travel') { loadTrains(); if (h && seg === 'home') loadDrive(); }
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
      $('#homeHits').innerHTML = st.length ? st.map(x => `<li><button type="button" data-id="${esc(x.id)}" data-name="${esc(x.name)}" data-lat="${esc(x.coordinate?.x ?? '')}" data-lon="${esc(x.coordinate?.y ?? '')}">${esc(x.name)}</button></li>`).join('') : `<li class="muted">${esc(t('No train station found.'))}</li>`;
    } catch (e) { $('#homeHits').innerHTML = `<li class="muted">${esc(t('Station search not reachable right now.'))}</li>`; }
  }, 300);
});
$('#homeForm').addEventListener('submit', e => { e.preventDefault(); const b = $('#homeHits button'); if (b) b.click(); });
$('#homeHits').addEventListener('click', e => { const b = e.target.closest('button[data-id]'); if (b) setHome({id: b.dataset.id, name: b.dataset.name, ...(b.dataset.lat ? {lat: +b.dataset.lat, lon: +b.dataset.lon} : {})}); });
$('#homeChange').addEventListener('click', () => { const keep = home; setHome(null); $('#homeQ').placeholder = t('Currently {n} · type a new station', {n:keep.name}); });
$('#homeForget').addEventListener('click', () => setHome(null));
renderHome();

/* =========================================================
   5. Shops: Coop and Spar. Regular + holiday hours from the stores' own pages (Dec 2026);
   with GOOGLE_KEY set, live hours from Google Places (cached 6 h).
   ========================================================= */
const WD = ['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const two = n => String(n).padStart(2, '0');
const SHOPS = [
  {id:'coop', name:'Coop', title:'Coop Klosters Platz', addr:'Bahnhofstrasse 10, by the station', url:'https://www.coop.ch/de/standorte/coop-supermarkt-klosters-platz/1128_POS', place:'ChIJoeWq0JyohEcRud8altRZim0', cid:'7893220066506497977',
   week:{Mon:['08:00','19:00'], Tue:['08:00','19:00'], Wed:['08:00','19:00'], Thu:['08:00','19:00'], Fri:['08:00','19:00'], Sat:['08:00','19:00'], Sun:null},
   special:{'2026-12-20':['08:00','18:00'], '2026-12-24':['08:00','17:00'], '2026-12-25':null, '2026-12-26':['08:00','18:00'], '2026-12-31':['08:00','18:00'], '2027-01-01':['08:00','18:00'], '2027-01-02':['08:00','19:00'], '2027-01-06':['08:00','19:00']}},
  {id:'spar', name:'Spar', title:'Spar Klosters', addr:'Doggilochstrasse 96, a few minutes from the station', url:'https://www.spar.ch/standorte/detail/sm-klosters', place:'ChIJy0PbsSOnhEcRdk0PJhDP0Zs', cid:'11227983014276320630',
   week:{Mon:['06:30','18:30'], Tue:['06:30','18:30'], Wed:['06:30','18:30'], Thu:['06:30','18:30'], Fri:['06:30','18:30'], Sat:['06:30','17:00'], Sun:null},
   special:{'2026-12-20':['06:30','17:00'], '2026-12-24':['06:30','17:00'], '2026-12-25':null, '2026-12-26':['06:30','17:00'], '2026-12-27':['06:30','17:00'], '2026-12-31':['06:30','17:00'], '2027-01-01':['06:30','17:00'], '2027-01-02':['06:30','18:30'], '2027-01-03':['06:30','13:00']}},
];
const dateOffset = n => zDate(Date.now() + n * 86400000);
const wdOf = n => new Date(Date.now() + n * 86400000).toLocaleDateString('en-GB', {weekday:'short', timeZone: TZ});
const hoursOn = (sh, n) => { const d = dateOffset(n); return Object.prototype.hasOwnProperty.call(sh.special, d) ? {h: sh.special[d], sp: true} : {h: sh.week[wdOf(n)], sp: false}; };
const fmtH = h => h ? `${h[0]}–${h[1]}` : t('closed');
const wdLabel = n => new Date(Date.now() + n * 86400000).toLocaleDateString(LOC(), {weekday:'short', timeZone: TZ});

function shopState(sh) { // from static data
  const now = zurichNow(), h = hoursOn(sh, 0).h;
  if (h && now.min >= toMin(h[0]) && now.min < toMin(h[1])) return {open:true, close:h[1], left: toMin(h[1]) - now.min};
  if (h && now.min < toMin(h[0])) return {open:false, next:t('opens {t}', {t:h[0]}), wait: toMin(h[0]) - now.min};
  for (let n = 1; n < 8; n++) { const x = hoursOn(sh, n).h; if (x) return {open:false, next: n === 1 ? t('opens tomorrow {t}', {t:x[0]}) : t('opens {w} {t}', {w:wdLabel(n), t:x[0]}), wait: n * 1440 - now.min + toMin(x[0])}; }
  return {open:false, next:''};
}
function shopCard(sh, st, rows, note) {
  return `<div class="card shop"><h3>${esc(sh.title)} ${fixedChip()}</h3>
    <p class="open ${st.open ? 'yes' : 'no'}">${st.open ? esc(t('Open now · closes {t}', {t:st.close}) + inSfx(st.left)) : esc(t('Closed')) + (st.next ? ' · ' + esc(st.next) : '') + (st.wait != null ? esc(inSfx(st.wait)) : '')}</p>
    <p class="addr">${esc(t(sh.addr))}</p>
    <ul class="hours">${rows}</ul>
    <p class="note">${esc(note)} ${srcLink(sh.url, t('Official hours'))} ${srcLink('https://maps.google.com/maps?cid=' + sh.cid + '&hl=' + lang, 'Google Maps')}</p></div>`;
}
function staticRows(sh) { // the next 7 days, with holiday exceptions applied
  return Array.from({length: 7}, (_, n) => {
    const {h, sp} = hoursOn(sh, n);
    const label = n === 0 ? t('Today') : n === 1 ? t('Tomorrow') : wdLabel(n) + ' ' + new Date(Date.now() + n * 86400000).toLocaleDateString(LOC(), {day:'numeric', month:'short', timeZone: TZ});
    return `<li class="${n === 0 ? 'today' : ''}${sp ? ' sp' : ''}"><span>${esc(label)}</span><span>${esc(fmtH(h))}${sp ? ' *' : ''}</span></li>`;
  }).join('');
}
async function googleShop(sh) {
  let d = store.get('hours:' + sh.id, 6 * 3600000)?.d;
  if (!d) {
    const r = await fetch(`https://places.googleapis.com/v1/places/${sh.place}?fields=currentOpeningHours&languageCode=${lang}&key=${encodeURIComponent(GOOGLE_KEY)}`);
    if (!r.ok) throw new Error(r.status); d = await r.json(); store.set('hours:' + sh.id, d);
  }
  const h = d.currentOpeningHours; if (!h) throw new Error('no hours');
  const now = zurichNow(), ti = WD.indexOf(now.wd), m = p => p.hour * 60 + (p.minute || 0);
  const rows = (h.weekdayDescriptions || []).map((line, i) => { const [dd, ...rest] = line.split(': '); return `<li class="${i === ti ? 'today' : ''}"><span>${esc(dd.slice(0, 3))}</span><span>${esc(rest.join(': '))}</span></li>`; }).join('');
  const today = (h.periods || []).filter(p => p.open && p.open.day === (ti + 1) % 7);
  const cur = today.find(p => p.close && now.min >= m(p.open) && now.min < m(p.close)), next = today.find(p => now.min < m(p.open));
  const st = cur ? {open:true, close:`${two(cur.close.hour)}:${two(cur.close.minute || 0)}`, left: m(cur.close) - now.min} : {open:false, next: next ? t('opens {t}', {t:`${two(next.open.hour)}:${two(next.open.minute || 0)}`}) : '', wait: next ? m(next.open) - now.min : null};
  return {st, rows, note:t('Live from Google Maps, holiday hours included.')};
}
async function renderShops() {
  const out = await Promise.all(SHOPS.map(async sh => {
    if (GOOGLE_KEY) { try { return {sh, ...(await googleShop(sh))}; } catch (e) {} }
    return {sh, st: shopState(sh), rows: staticRows(sh), note: t("* holiday hours. From the store's own website, Dec 2026.")};
  }));
  $('#shops').innerHTML = out.map(o => shopCard(o.sh, o.st, o.rows, o.note)).join('');
  const open = out.filter(o => o.st.open);
  const soonest = out.filter(o => !o.st.open && o.st.wait != null).sort((a, b) => a.st.wait - b.st.wait)[0];
  chip('coop', open.length ? open.map(o => (o.st.left > SOON ? t('{s} till {t}', {s:o.sh.name, t:o.st.close}) : t('{s} till {t} ({d})', {s:o.sh.name, t:o.st.close, d:inTxt(o.st.left)}))).join(', ') : soonest ? (soonest.st.wait > SOON ? t('Shops closed · {s} opens {w}', {s:soonest.sh.name, w:atTime(soonest.st.wait)}) : t('Shops closed · {s} opens in {d}', {s:soonest.sh.name, d:inTxt(soonest.st.wait)})) : t('Shops closed'), open.length ? '' : 'warn');
}
const renderCoop = renderShops;

const EV_CFG = {key:'', re:/klosters|serneus|saas|schlap+in|monbiel|selfranga|aeuja/i, mtnRe:/madrisa/i, mtn:['Madrisa'], chip1:'1 event in Klosters today', chipN:'{n} events in Klosters today'};
/* =========================================================
   5b. Events: the Davos Klosters tourism calendar (DE or EN), filtered to this page's villages,
       plus the mountain railways' own events (copied from davosklostersmountains.ch, which browsers can't read directly).
       Tap an event for details, all its dates and the source link.
   ========================================================= */
const EVENTS = {en:'https://api.davos.ch/en/experience/events', de:'https://api.davos.ch/erleben/events'};
const evLang = () => lang === 'de' ? 'de' : 'en';
const DKM_EV = 'https://www.davosklostersmountains.ch/';
// Each: tag, titles, place, dates [start, end, from, to], text, source pages. Checked on davosklostersmountains.ch, Dec 2026.
const MTN_EVENTS = [
  {tag:'Madrisa', t:{en:'Anavon ski test', de:'Anavon Skitest'}, loc:'Madrisa', d:[['2026-12-26','2026-12-26','09:00','15:00'], ['2026-12-27','2026-12-27','09:00','15:00']],
   sum:{en:'Free test of skis made in Graubünden, directly on the mountain.', de:'Testet Euren nachhaltigen Bündner-Traumski gratis auf der Madrisa.'},
   body:{en:'Register on the mountain with your ID. First skis out 09:00, last 15:00, all back by 15:30. 2–3 runs per model; no reservations. Organised by Anavon Ski AG.', de:'Registrierung direkt am Berg mit Personalausweis. Erste Skiausgabe 9:00, letzte 15:00, Rückgabe bis 15:30. 2–3 Abfahrten pro Modell, keine Reservationen. Organisiert durch Anavon Ski AG.'},
   url:{en:'en/mountains/gastro-events/events/Stockli-ski-test_e_2452618', de:'de/mountains/gastro-events/events/Anavon-Skitest_e_2452618'}},
  {tag:'Madrisa', t:{en:'Stöckli ski test', de:'Stöckli Skitest'}, loc:'Madrisa', d:[['2027-01-09','2027-01-09','09:00','15:00'], ['2027-01-10','2027-01-10','09:00','15:00']],
   sum:{en:'Test Stöckli skis for free on Madrisa, with advice from the experts.', de:'Stöckli Ski gratis auf der Madrisa testen, mit Beratung vom Fachpersonal.'},
   body:{en:'Register on the mountain with your ID. First skis out 09:00, last 15:00, all back by 15:30. 2–3 runs per model; no reservations. Organised by Bardill Sport AG.', de:'Registrierung direkt am Berg mit Personalausweis. Erste Skiausgabe 9:00, letzte 15:00, Rückgabe bis 15:30. 2–3 Abfahrten pro Modell, keine Reservationen. Organisiert durch Bardill Sport AG.'},
   url:{en:'en/mountains/gastro-events/events/Stockli-ski-test_e_1276217', de:'de/mountains/gastro-events/events/Stoeckli-Skitest_e_1276217'}},
  {tag:'Madrisa', t:{en:'Fun on the slopes at sunrise', de:'Pistenspass bei Sonnenaufgang'}, loc:'Madrisa valley station', d:['2027-01-29','2027-02-05','2027-02-12','2027-02-19','2027-02-26','2027-03-05','2027-03-12'].map(x => [x, x, '07:00', '10:00']),
   sum:{en:'First tracks on untouched slopes at sunrise, then breakfast at the Madrisa-Alp.', de:'Erste Spuren auf unberührten Pisten bei Sonnenaufgang, danach Frühstück in der Madrisa-Alp.'},
   body:{en:'Meet 07:00 at the Madrisa valley station, ascent 07:15 with the Schaffürggli chairlift, breakfast 08:15–10:00 at the Madrisa-Alp (Albeina Stuba). For confident skiers on red runs; valid lift ticket needed. Adults and youths CHF 27, children 6–12 CHF 17, 4–5 CHF 7, under 4 CHF 5. Book by 12:00 the day before: info@madrisa.ch or +41 81 410 21 70. Minimum 8 people; runs only if weather and avalanche conditions allow.',
     de:'Treffpunkt 7:00 Talstation Madrisa, Bergfahrt 7:15 mit der Sesselbahn Schaffürggli, Frühstück 08:15–10:00 in der Madrisa-Alp (Albeina Stuba). Sicheres Fahren auf roten Pisten, gültiges Bergbahnticket nötig. Erwachsene und Jugendliche CHF 27, Kinder 6–12 CHF 17, 4–5 CHF 7, bis 3 CHF 5. Anmeldung bis 12:00 am Vortag: info@madrisa.ch oder +41 81 410 21 70. Mindestens 8 Personen; findet nur bei geeignetem Wetter und Lawinensituation statt.'},
   url:{en:'en/mountains/gastro-events/events/Fun-on-the-slopes-at-sunrise_e_13306', de:'de/mountains/gastro-events/events/Pistenspass-bei-Sonnenaufgang_e_13306'}},
  {tag:'Madrisa', t:{en:'Hanna & Snowli day', de:'Hanna & Snowli Tag'}, loc:'Madrisa-Land', d:[['2027-02-28','2027-02-28','14:00','16:00']],
   sum:{en:'A day in the snow with Hanna and Snowli for kids: dance, photos and a ski run together.', de:'Mit Hanna und Snowli einen tollen Tag im Schnee erleben: Tanz, Foto und gemeinsame Abfahrt.'},
   body:{en:'14:00 meeting point in Madrisa-Land: Snowli dance and a run down together, with the ski schools Klosters and Saas. Say the code word “Hanna&Snowli” with a children’s menu at the Madrisa-Alp for a small surprise.', de:'14:00 Treffpunkt im Madrisa-Land: Snowli-Tanz und gemeinsame Abfahrt, mit den Skischulen Klosters und Saas. Beim Kauf eines Kindermenüs an der Kasse der Madrisa-Alp das Codewort «Hanna&Snowli» sagen und eine kleine Überraschung erhalten.'},
   url:{en:'en/mountains/gastro-events/events/Hanna-Snowli-day_e_2452581', de:'de/mountains/gastro-events/events/Hanna-Snowli-Tag_e_2452581'}},
].filter(e => EV_CFG.mtn.includes(e.tag));
let evData = null, evDay = 0, evOnly = '';
const mtnItems = () => MTN_EVENTS.map(e => ({t: e.t[evLang()], loc: e.loc, url: DKM_EV + e.url[evLang()], sum: e.sum[evLang()], body: e.body[evLang()], d: e.d, tag: e.tag, src: 'Davos Klosters Mountains'}));
async function loadEvents(force) {
  const k = EV_CFG.key + 'events3:' + evLang();
  const c = store.get(k, 60 * 60000);
  if (c && !force) { evData = c.d.concat(mtnItems()); fresh.events = c.t; renderEvents(); return; }
  let feed = null;
  try {
    const r = await fetch(EVENTS[evLang()]); if (!r.ok) throw new Error(r.status);
    const block = ((await r.json()).content || []).find(x => x.type === 'spotsanity_eventlist');
    feed = (block?.content?.items || []).filter(i => EV_CFG.re.test(i.infoLocation || '') || (EV_CFG.mtnRe && EV_CFG.mtnRe.test(i.title + ' ' + (i.summary || '')))).map(i => ({t: i.title, loc: i.infoLocation, url: 'https://www.davos.ch' + i.slug, api: 'https://api.davos.ch' + i.slug,
      sum: String(i.summary || '').trim(), img: i.images?.[0]?.publicUrl || '', top: i.isTopEvent, src: 'davos.ch',
      tag: EV_CFG.mtnRe && EV_CFG.mtnRe.test(i.title + ' ' + (i.summary || '')) ? (i.title + ' ' + i.summary).match(EV_CFG.mtnRe)[0].replace(/^./, x => x.toUpperCase()) : '',
      d: (i.cleanDates || []).map(x => [x.startDate, x.endDate || x.startDate, x.allDay ? '' : x.startTime || '', x.allDay ? '' : x.endTime || ''])}));
    store.set(k, feed); mark('events');
  } catch (e) { feed = store.get(k)?.d || null; }
  if (!feed && !MTN_EVENTS.length) { $('#evList').innerHTML = `<p class="muted">${esc(t('Events not reachable right now.'))} ${srcLink(SRC.events, t('All events (Davos Klosters)'))}</p>`; return; }
  evData = (feed || []).concat(mtnItems());
  if (!feed) $('#evList').insertAdjacentHTML('beforebegin', `<p class="muted">${esc(t('Events not reachable right now.'))}</p>`);
  renderEvents();
}
function eventsOn(date) {
  const out = [];
  (evData || []).forEach((e, ix) => { if (evOnly && e.tag !== evOnly) return; const hit = e.d.find(([s, en]) => s <= date && date <= en); if (hit) out.push({e, ix, s: hit[0], en: hit[1], st: hit[2], et: hit[3]}); });
  return out.sort((a, b) => (a.st || '99') < (b.st || '99') ? -1 : (a.st || '99') > (b.st || '99') ? 1 : a.e.t.localeCompare(b.e.t));
}
const shortDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString(LOC(), {day:'numeric', month:'short', timeZone:'UTC'});
const longDate = d => new Date(d + 'T12:00:00Z').toLocaleDateString(LOC(), {weekday:'short', day:'numeric', month:'short', year:'numeric', timeZone:'UTC'});
const timeTxt = (st, et) => st ? st + (et && et !== st ? '–' + et : '') : t('All day');
const tagHtml = tg => tg ? `<span class="evtag">${esc(tg)}</span>` : '';
function renderEvents() {
  if (!evData) return;
  const tags = [...new Set(evData.map(e => e.tag).filter(Boolean))];
  $('#evFilter').innerHTML = tags.length ? [['', t('All')], ...tags.map(x => [x, x])].map(([v, l]) => `<button type="button" data-tag="${esc(v)}" aria-pressed="${evOnly === v}">${esc(l)}</button>`).join('') : '';
  const days = Array.from({length: 14}, (_, n) => { const ms = Date.now() + n * 86400000, date = zDate(ms);
    return {n, date, lab: n === 0 ? t('Today') : n === 1 ? t('Tomorrow') : new Date(ms).toLocaleDateString(LOC(), {weekday:'short', day:'numeric', timeZone: TZ}), count: eventsOn(date).length}; });
  $('#evDays').innerHTML = days.map(d => `<button type="button" data-day="${d.n}" aria-pressed="${d.n === evDay}">${esc(d.lab)} <small>${d.count}</small></button>`).join('');
  const list = eventsOn(days[evDay].date);
  let html = list.length ? `<ul class="evl">${list.map(({e, ix, s, en, st, et}) => `<li><button type="button" class="evrow" data-ev="${ix}">
      <span class="evt">${esc(timeTxt(st, et))}${s !== en ? `<small>${esc(t('until {d}', {d: shortDate(en)}))}</small>` : ''}</span>
      <span class="evb"><b>${esc(e.t)}</b> ${tagHtml(e.tag)}${e.src !== 'davos.ch' ? fixedChip() : ''}${e.sum ? `<span class="evs">${esc(e.sum)}</span>` : ''}<small>${esc(e.loc)}</small></span>
      ${e.img ? `<img loading="lazy" alt="" src="${esc(e.img + (e.img.includes('?') ? '&' : '?') + 'w=192&h=144&fit=crop')}">` : '<span class="noimg"></span>'}</button></li>`).join('')}</ul>`
    : `<p class="muted">${esc(t('Nothing listed for this day.'))}</p>`;
  // what's coming further out on the mountain, so it isn't hidden behind the 14-day strip
  const later = evData.filter(e => e.src !== 'davos.ch' && (!evOnly || e.tag === evOnly)).map((e, k) => ({e, ix: evData.indexOf(e), next: e.d.map(x => x[0]).find(x => x > days[13].date)})).filter(x => x.next && !e_in14(x.e, days));
  if (later.length) html += `<h3 class="sub">${esc(t('Later this season'))}</h3><ul class="evl">${later.map(({e, ix, next}) => `<li><button type="button" class="evrow" data-ev="${ix}"><span class="evt">${esc(shortDate(next))}</span><span class="evb"><b>${esc(e.t)}</b> ${tagHtml(e.tag)}${fixedChip()}<small>${esc(e.loc)}</small></span><span class="noimg"></span></button></li>`).join('')}</ul>`;
  $('#evList').innerHTML = html;
  $('#evLangNote').hidden = lang !== 'fr';
  const today = days[0].count;
  chip('events', today ? t(today === 1 ? EV_CFG.chip1 : EV_CFG.chipN, {n: today}) : '', '');
}
const e_in14 = (e, days) => e.d.some(([s, en]) => s <= days[13].date && en >= days[0].date);
$('#evDays').addEventListener('click', e => { const b = e.target.closest('[data-day]'); if (b) { evDay = +b.dataset.day; renderEvents(); } });
$('#evFilter').addEventListener('click', e => { const b = e.target.closest('[data-tag]'); if (b) { evOnly = b.dataset.tag; renderEvents(); } });

// modal: everything we know about the event, all upcoming dates, and the source page
const detCache = {};
async function evDetail(e) {
  if (!e.api) return null;
  if (detCache[e.api]) return detCache[e.api];
  const r = await fetch(e.api); if (!r.ok) throw new Error(r.status);
  const it = (((await r.json()).content || []).find(x => x.type === 'spotsanity_eventlist') || {}).content?.item; if (!it) return null;
  const doc = new DOMParser().parseFromString(it.description || '', 'text/html');
  const paras = [...doc.querySelectorAll('p, li')].map(p => p.textContent.trim()).filter(Boolean);
  const c = it.eventContact || {};
  return detCache[e.api] = {paras: paras.length ? paras : [doc.body.textContent.trim()].filter(Boolean), place: [c.locationText || c.title, c.street, c.fullAddress].filter(Boolean).reduce((o, x) => o.some(y => y.includes(x) || x.includes(y)) ? o : o.concat(x), []).join(', '),
    phone: c.phone || c.mobile || '', email: c.email || '', web: c.website || '', urls: (it.eventUrls || []).map(u => ({href: u.url || u.link || u.href, label: u.title || u.label})).filter(u => u.href),
    files: (it.files || []).map(f => ({href: f.publicUrl, label: f.properties?.title || 'PDF'})).filter(f => f.href)};
}
const safeUrl = u => /^https?:\/\//i.test(u || '') ? u : (u && /^[\w.-]+\.[a-z]{2,}/i.test(u) ? 'https://' + u : '');
async function openEvent(ix) {
  const e = evData[ix]; if (!e) return;
  const dlg = $('#evModal'), body = $('#evBody');
  const today = zDate(Date.now());
  const up = e.d.filter(([s, en]) => en >= today).slice(0, 30);
  const draw = det => {
    body.innerHTML = `${e.img ? `<img class="evhero" alt="" src="${esc(e.img + (e.img.includes('?') ? '&' : '?') + 'w=900&h=500&fit=crop')}">` : ''}
      <h2 id="evTitle">${esc(e.t)} ${tagHtml(e.tag)}${e.src !== 'davos.ch' ? fixedChip() : ''}</h2>
      <p class="muted">${esc(det?.place || e.loc)}</p>
      ${det ? det.paras.map(p => `<p>${esc(p)}</p>`).join('') : e.body ? `<p>${esc(e.sum)}</p><p>${esc(e.body)}</p>` : e.sum ? `<p>${esc(e.sum)}</p>` : ''}
      ${det === undefined && e.api ? `<p class="muted">${esc(t('Loading…'))}</p>` : ''}
      ${det && (det.phone || det.email || det.web) ? `<p>${det.phone ? `<a href="tel:${esc(det.phone.replace(/[^\d+]/g, ''))}">${esc(det.phone)}</a> ` : ''}${det.email ? `<a href="mailto:${esc(det.email)}">${esc(det.email)}</a> ` : ''}${safeUrl(det.web) ? srcLink(safeUrl(det.web), det.web.replace(/^https?:\/\//, '')) : ''}</p>` : ''}
      ${det ? [...det.urls, ...det.files].filter(u => safeUrl(u.href)).map(u => srcLink(safeUrl(u.href), u.label || t('More info'))).join(' ') : ''}
      <h3 class="sub">${esc(up.length > 1 ? t('Upcoming dates') : t('Date'))}</h3>
      <ul class="evdates">${up.map(([s, en, st, et]) => `<li><span>${esc(longDate(s))}${s !== en ? ' – ' + esc(longDate(en)) : ''}</span><span>${esc(timeTxt(st, et))}</span></li>`).join('') || `<li>${esc(t('No upcoming dates.'))}</li>`}</ul>
      <p class="tt">${srcLink(e.url, t('Source: {s}', {s: e.src}))}</p>`;
  };
  draw(undefined);
  if (typeof dlg.showModal === 'function') dlg.showModal(); else dlg.setAttribute('open', '');
  if (e.api) { try { draw(await evDetail(e)); } catch (x) { draw(null); } } else draw(null);
}
$('#evList').addEventListener('click', e => { const b = e.target.closest('[data-ev]'); if (b) openEvent(+b.dataset.ev); });
$('#evModal').addEventListener('click', e => { if (e.target === $('#evModal') || e.target.closest('[data-close]')) { $('#evModal').close ? $('#evModal').close() : $('#evModal').removeAttribute('open'); } });

/* =========================================================
   6. Tabs, hash links, lazy loading, scheduler
   ========================================================= */
const TABS = ['mountain', 'weather', 'webcams', 'travel', 'events', 'village'];
const OLD = {sos:['mountain','sos'], post:['village','posts'], skimaps:['mountain','skimaps'], lifts:['mountain','liftsTitle'], cams:['webcams'], snow:['mountain','snow'], forecast:['weather','forecast'], meteo:['weather','meteo'], trains:['travel'],  coop:['village']};
let current = 'mountain';
const opened = {};
function setTab(name, section, fromHash) {
  let sub = null;
  if (name === 'travel-home') { name = 'travel'; sub = 'home'; }
  if (!TABS.includes(name)) name = 'mountain';
  current = name;
  TABS.forEach(t => {
    const on = t === name;
    $('#t-' + t).setAttribute('aria-selected', String(on)); $('#t-' + t).tabIndex = on ? 0 : -1;
    $('#p-' + t).hidden = !on;
  });
  if (name === 'travel') setSeg(sub || (fromHash ? 'local' : seg), true);
  if (!fromHash) history.replaceState(null, '', '#' + (name === 'travel' && seg === 'home' ? 'travel-home' : name));
  // lazy: first open of a tab loads its data
  if (name === 'webcams' && !opened.webcams) { opened.webcams = 1; renderCams(); }
  if (name === 'travel') { opened.travel = 1; loadTrains(); if (seg === 'home') loadDrive(); if (!sub) autoNearest(); }
  if (name === 'events' && !opened.events) { opened.events = 1; loadEvents(); }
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

// One scheduler: jobs run only while the page is visible, and only when due.
const JOBS = [
  {k:'report', every: 10 * 60000, run: () => loadReport(true)},
  {k:'weather', every: 30 * 60000, run: () => loadWeather(true)},
  {k:'meteo', every: 10 * 60000, run: () => loadMeteo(true)},
  {k:'chipTrain', every: 3 * 60000, run: loadChipTrain, when: () => current !== 'travel' || seg !== 'mad'},
  {k:'trains', every: 60000, run: loadTrains, when: () => current === 'travel'},
  {k:'cams', every: 5 * 60000, run: renderCams, when: () => current === 'webcams'},
  {k:'events', every: 60 * 60000, run: () => loadEvents(true)},
];
function tick() {
  if (document.hidden) return;
  window.EXTRAS && window.EXTRAS.tick();
  renderCoop(); if (lastRep) renderReport(lastRep); renderChips();
  for (const j of JOBS) if ((!j.when || j.when()) && Date.now() - (fresh[j.k] || 0) >= j.every) { fresh[j.k] = Date.now(); j.run(); }
}
setInterval(tick, 30000);
document.addEventListener('visibilitychange', tick);
$('#refresh').addEventListener('click', () => {
  loadReport(true); loadWeather(true); loadMeteo(true); loadChipTrain(); renderCoop();
  if (current === 'travel') loadTrains(); if (current === 'webcams') renderCams(); renderHero();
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
  loadWeather(); loadMeteo(); renderCoop(); renderHero();
  if (opened.webcams) renderCams();
  loadEvents();
  $('#localTrains').innerHTML = ''; $('#longTrains').innerHTML = ''; $('#busLines').innerHTML = '';
  if (current === 'travel') loadTrains(); else loadChipTrain();
  renderChips();
}
$('.langs').addEventListener('click', e => { const b = e.target.closest('[data-lang]'); if (b) setLang(b.dataset.lang); });

applyStatic();
fromHash(); renderCoop(); loadReport(); loadWeather(); loadMeteo(); renderHero();
if (current !== 'travel') loadChipTrain();
if (current !== 'events') setTimeout(() => { if (!evData) loadEvents(); }, 3000); // for the header chip
}
