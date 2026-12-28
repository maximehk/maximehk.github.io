{
'use strict';
const TZ = 'Europe/Zurich';
const $ = s => document.querySelector(s);
const $$ = s => [...document.querySelectorAll(s)];
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const norm = s => String(s || '').toLowerCase().replace(/[–—]/g, '-').replace(/\s+/g, ' ').trim();

/* ---------- language: EN / DE / FR, remembered in this browser (shared with the Klosters page) ---------- */
const LANGS = ['en', 'de', 'fr'];
let lang = (() => {
  try { const q = new URLSearchParams(location.search).get('lang'); if (LANGS.includes(q)) return q; const s = localStorage.getItem('lang'); if (LANGS.includes(s)) return s; } catch (e) {}
  const n = (navigator.language || 'en').slice(0, 2).toLowerCase(); return LANGS.includes(n) ? n : 'en';
})();
const LOC = () => ({en:'en-GB', de:'de-CH', fr:'fr-CH'})[lang];
function t(k, v = {}) { const d = window.I18N && window.I18N[lang]; const str = (lang !== 'en' && d && d[k]) || k; return str.replace(/\{(\w+)\}/g, (m, x) => v[x] != null ? v[x] : m); }
const COMPASS = {en:['N','NE','E','SE','S','SW','W','NW'], de:['N','NO','O','SO','S','SW','W','NW'], fr:['N','NE','E','SE','S','SO','O','NO']};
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
const P = 'tf:';
const store = {
  get(k, maxMs) { try { const c = JSON.parse(localStorage.getItem(P + k) || 'null'); return c && (maxMs == null || Date.now() - c.t < maxMs) ? c : null; } catch (e) { return null; } },
  set(k, d) { try { localStorage.setItem(P + k, JSON.stringify({t: Date.now(), d})); } catch (e) {} },
};

/* ---------- authoritative sources ---------- */
const AL_REPORT = 'https://arosalenzerheide.swiss/de/Lenzerheide/Aktuell/Wintersportbericht';
const SAV_DATA = 'https://winter.intermaps.com/savognin_bivio_albula/data?lang=de';
const SLF_API = 'https://aws.slf.ch/api/bulletin/caaml/en/json';
const SRCS = {
  en: {slf: 'https://www.slf.ch/en/avalanche-bulletin-and-snow-situation/', meteo: 'https://www.meteoswiss.admin.ch/local-forecasts/tiefencastel/7450.html', valsurses: 'https://www.valsurses.ch/en/webcams'},
  de: {slf: 'https://www.slf.ch/de/lawinenbulletin-und-schneesituation/', meteo: 'https://www.meteoschweiz.admin.ch/lokalprognose/tiefencastel/7450.html', valsurses: 'https://www.valsurses.ch/de/webcams'},
  fr: {slf: 'https://www.slf.ch/fr/bulletin-davalanches-et-situation-nivologique/', meteo: 'https://www.meteosuisse.admin.ch/previsions-locales/tiefencastel/7450.html'},
};
const SRC = {
  lenz: AL_REPORT,
  lenzHours: AL_REPORT,
  lenzMap: 'https://arosalenzerheide.swiss/de/Skigebiet/Skifahren-Snowboarden/Pistenplan',
  lenzCams: 'https://arosalenzerheide.swiss/de/Lenzerheide/Aktuell/Webcams',
  savMap: 'https://winter.intermaps.com/savognin_bivio_albula?lang=de',
  savReport: 'https://sdds4.intermaps.com/savognin/snowreport_savognin_bivio_albula.aspx?lang=de',
  savHours: 'https://www.valsurses.ch/en/season-dates-and-operating-hours',
  consum: 'https://www.consum-as.ch/filialen/index.html',
  meas: st => `https://www.meteoswiss.admin.ch/services-and-publications/applications/measurement-values-and-measuring-networks.html#param=messnetz-automatisch&station=${st}`,
};
const srcOf = k => (SRCS[lang] && SRCS[lang][k]) || SRCS.en[k];
['slf', 'meteo', 'valsurses'].forEach(k => Object.defineProperty(SRC, k, {get: () => srcOf(k)}));
Object.defineProperty(SRC, 'pma', {get: () => SRC.meas('PMA')});
Object.defineProperty(SRC, 'vab', {get: () => SRC.meas('VAB')});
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
   1. Lifts: Arosa Lenzerheide (operator's own report page) + Savognin/Bivio (Intermaps live data)
      Avalanches: SLF bulletin API
   ========================================================= */
const ARO = new Set(['weisshorn 1. sektion', 'weisshorn 2. sektion', 'hörnli-express', 'hörnli', 'plattenhorn', 'carmenna', 'kulm', 'tschuggen ost', 'tschuggen west', 'brüggerhorn', 'tomeli', 'ried', 'prätschli']);
// Lenzerheide's two sides, split by where each lift sits (OpenStreetMap): west of the valley = Stätzerhorn/Piz Scalottas/Churwalden, east = Rothorn
const WEST = new Set(['crestas', 'tgantieni', 'scalottas', 'fadail 1', 'fadail 2', 'pedra grossa', 'lavoz', 'cumascheals', 'valbella', 'proschieri', 'stätzerhorn', 'stätzertäli', 'gertrud', 'windegga', 'panoramabahn heidbüel', 'pradafenz', 'pradaschier']);
const BIVIO = new Set(['camon', 'tua', 'al cant', 'zauberteppich']);
const NOTE = {'Nur für Fussgänger geöffnet.': 'Pedestrians only'};
const noteTxt = n => t(NOTE[n] || n);

async function fetchLenz() {
  const r = await fetch(AL_REPORT, {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = new DOMParser().parseFromString(await r.text(), 'text/html');
  const own = e => !e.closest('[id*=slopesforlift]');
  const stOf = e => ((e.querySelector('[class*=anlagen-status--]') || {}).className || '').match(/anlagen-status--(\w+)/)?.[1] || '';
  const lifts = [...d.querySelectorAll('#lifts-2 .facilities-arrange')].filter(own).map(e => {
    const st = stOf(e), times = [...e.querySelectorAll('.facilities__opening-times')].map(x => x.textContent.trim());
    const hrs = times.map(s => /Betriebszeiten:\s*(\d{1,2}:\d{2})\s*-\s*(\d{1,2}:\d{2})/.exec(s)).find(Boolean);
    const dn = times.map(s => /Letzte Talfahrt:?\s*(\d{1,2}:\d{2})/.exec(s)).find(Boolean);
    const notes = times.filter(s => !/Betriebszeiten|Letzte Talfahrt/.test(s));
    return {title: (e.querySelector('.facilities__name') || {}).textContent?.trim() || '', status: st === 'open' ? 'OPEN' : 'CLOSED',
      prep: st === 'vorbereitung', operatingHours: hrs ? `${hrs[1]}-${hrs[2]}` : '', down: dn ? dn[1] : '', note: notes.map(n => NOTE[n] || n).join(' ')};
  }).filter(x => x.title);
  const slopes = [...d.querySelectorAll('#slopes-2 .arrange')].filter(own).map(e => ({
    title: (e.querySelector('.slopes span') || {}).textContent?.trim().replace(/\s+/g, ' ') || '', status: stOf(e) === 'open' ? 'OPEN' : 'CLOSED',
    colorName: (e.querySelector('[class*=difficulty__circle]') || {getAttribute: () => ''}).getAttribute('aria-label') || ''})).filter(x => x.title);
  if (!lifts.length) throw new Error('no lifts on the page');
  return {lifts, slopes};
}
const IM_ST = {open:'OPEN'};
const IM_NOTE = {closed_atmos:'Closed due to weather', in_preparation:'In preparation'};
const DIFF = {easy:'easy', medium:'intermediate', difficult:'difficult', freeride:'freeride'};
async function fetchSav() {
  const r = await fetch(SAV_DATA, {cache: 'no-store'}); if (!r.ok) throw new Error('HTTP ' + r.status);
  const d = await r.json();
  const it = x => ({title: x.popup?.title || '', status: IM_ST[x.status] || 'CLOSED', note: IM_NOTE[x.status] || '', kind: x.popup?.subtitle || ''});
  return {
    lifts: (d.lifts || []).map(it),
    slopes: (d.slopes || []).map(x => ({...it(x), colorName: DIFF[x.popup?.difficulty] || '', km: x.popup?.['additional-info']?.length})),
    routes: (d.routes || []).map(it),
    updated: d.lastUpdate || ''};
}
const SLF_REG = {'CH-5221':'Lenzerheide', 'CH-5231':'Albula valley', 'CH-5232':'Savognin', 'CH-5234':'Bivio'};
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

const MAIN = [
  {name:'Lenzerheide east · Rothorn', short:'Rothorn', area:'lenz', home:true, slopes:true, m:n => n === 'rothorn 1. sektion', s2:n => n === 'rothorn 2. sektion', scope:n => !ARO.has(n) && !WEST.has(n) && n !== 'lantsch lenz'},
  {name:'Lenzerheide west · Stätzerhorn, Scalottas, Churwalden', short:'Lenzerheide west', area:'lenz', home:true, agg:true, scope:n => WEST.has(n)},
  {name:'Savognin', short:'Savognin', area:'sav', home:true, slopes:true, m:n => n.includes('savognin - tigignas'), s2:n => n.includes('tigignas - somtgant'), scope:n => !BIVIO.has(n)},
  {name:'Bivio', short:'Bivio', area:'sav', home:true, agg:true, scope:n => BIVIO.has(n)},
  {name:'Lantsch/Lenz ski lift', area:'lenz', m:n => n === 'lantsch lenz'},
  {name:'Arosa · Weisshorn', area:'lenz', m:n => n === 'weisshorn 1. sektion', s2:n => n === 'weisshorn 2. sektion', scope:n => ARO.has(n)},
];
const fm = m => `${String(Math.floor(m / 60)).padStart(2, '0')}:${String(m % 60).padStart(2, '0')}`;
function aggItem(li) { // one status for a whole side: open if any lift is, earliest first ride to latest last ride
  const op = li.filter(i => i.status === 'OPEN');
  if (!op.length) return {title:'', status:'CLOSED', prep: li.some(i => i.prep), note: ''};
  const hs = op.map(i => String(i.operatingHours || '').split('-').map(toMin)).filter(x => x[0] != null && x[1] != null);
  const downs = op.map(i => toMin(i.down)).filter(x => x != null);
  return {title:'', status:'OPEN', operatingHours: hs.length ? `${fm(Math.min(...hs.map(x => x[0])))}-${fm(Math.max(...hs.map(x => x[1])))}` : '', down: downs.length ? fm(Math.max(...downs)) : ''};
}
const AREA = {lenz:{hours:() => SRC.lenzHours, status:() => SRC.lenz, map:() => SRC.lenzMap, label:'Arosa Lenzerheide report'},
              sav:{hours:() => SRC.savHours, status:() => SRC.savReport, map:() => SRC.savMap, label:'Savognin Bivio report'}};

function liftNow(item, upper, now) {
  if (!item) return {cls:'off', pill:t('No data'), msg:t('Not in today’s report'), open:false};
  if (item.status !== 'OPEN') return {cls:'off', pill: item.prep ? t('In preparation') : t('Closed'), msg: item.note ? noteTxt(item.note) : t('Closed today'), open:false};
  const [a, b] = String(item.operatingHours || '').split('-').map(toMin);
  const partial = upper && upper.status !== 'OPEN';
  if (a == null || b == null) return {cls:'run', pill: partial ? t('Lower section only') : t('Open today'), msg: t('Reported open today; daily hours are on the official page.'), open:true, partial, noHours:true};
  const first = item.operatingHours.split('-')[0].trim(), down = toMin(item.down);
  if (now.min < a) return {cls:'soon', pill:t('Opens {t}', {t:first}), msg:(a - now.min > SOON ? t('First ride up at {t}', {t:fmm(a)}) : t('First ride up in {d}', {d:inTxt(a - now.min)})), open:true, partial};
  if (now.min < b) return {cls: partial ? 'down' : 'run', pill: partial ? t('Lower section only') : t('Running'), msg:(b - now.min > SOON ? t('Last ride up at {t}', {t:fmm(b)}) : t('Last ride up in {d}', {d:inTxt(b - now.min)})), open:true, partial, running:true, closingSoon: b - now.min <= 90, left: inTxt(b - now.min)};
  if (down != null && now.min < down) return {cls:'down', pill:t('Uphill over'), msg:(t('Last ride down {t}', {t:item.down}) + inSfx(down - now.min)), open:true, partial};
  return {cls:'down', pill:t('Closed for today'), msg:(t("Opens tomorrow at {t} (today's hours)", {t:first}) + inSfx(1440 - now.min + a)), open:true, partial, shut:true, wait: inTxt(1440 - now.min + a)};
}
const dot = st => `<i class="dot ${st === 'OPEN' ? 'on' : ''}"></i>`;
const stLabel = st => st === 'OPEN' ? t('open') : t('closed');

function cardBody({L, s, li, sl, item, upper, first, lastUp, extra}) {
  const open = items => items.filter(i => i.status === 'OPEN').length;
  const A = AREA[L.area];
  const rows = items => items.map(i => `<li>${dot(i.status)}<span>${esc(i.title)}</span><small>${esc(i.status === 'OPEN' ? (i.operatingHours || stLabel(i.status)) : (i.prep ? t('In preparation') : i.note ? noteTxt(i.note) : stLabel(i.status)))}</small></li>`).join('');
  return `${s.msg ? `<p class="msg">${esc(s.msg)}</p>` : ''}
    ${s.open && !s.noHours ? `
    <div class="times">
      <div>${esc(t('First up'))}<strong>${esc(first || '–')}</strong></div>
      <div>${esc(t('Last up'))}<strong>${esc(lastUp || '–')}</strong></div>
      <div>${esc(t('Last down'))}<strong>${esc(item.down || '–')}</strong></div>
    </div>` : ''}
    <p class="tt">${A.hours() !== A.status() ? srcLink(A.hours(), t('Official hours')) + ' ' : ''}${srcLink(A.status(), t(A.label))}</p>
    ${upper ? `<p class="secs"><span>${dot(item.status)}${esc(t('Lower section {s}', {s:stLabel(item.status)}))}</span><span>${dot(upper.status)}${esc(t('Upper section {s}', {s:stLabel(upper.status)}))}${upper.operatingHours ? ' · ' + esc(upper.operatingHours) : ''}${upper.note ? ' · ' + esc(noteTxt(upper.note)) : ''}</span></p>` : ''}
    ${li.length > 1 ? `<div class="counts"><span><b>${open(li)}</b>/${li.length} ${esc(t('lifts'))}</span>${sl.length ? `<span><b>${open(sl)}</b>/${sl.length} ${esc(t(L.area === 'lenz' ? 'runs open, all of Arosa Lenzerheide' : 'runs open'))}</span>` : ''}</div>
      <ul class="all lifts">${rows(li)}</ul>
      <p class="tt">${srcLink(A.status(), t('Lifts'))} ${srcLink(A.map(), t(L.area === 'sav' ? 'Live ski map' : 'Piste map'))}</p>` : ''}
    ${extra || ''}
    ${sl.length ? `<details><summary>${esc(t('All runs'))}</summary>
      <ul class="all">${sl.map(i => `<li>${dot(i.status)}<span>${esc(i.title)}</span><small>${esc([i.colorName ? t(i.colorName) : '', i.km ? (i.km / 1000).toFixed(1) + ' km' : ''].filter(Boolean).join(' · '))}</small></li>`).join('')}</ul>
    </details>` : ''}`;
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
  const cards = MAIN.map(L => {
    const area = rep[L.area];
    if (!area) return {L, s:{cls:'off', pill:t('No data'), msg:t('This report did not load.'), open:false}, li:[], sl:[]};
    const li = L.scope ? area.lifts.filter(i => L.scope(norm(i.title))) : [];
    const item = L.agg ? aggItem(li) : area.lifts.find(i => L.m(norm(i.title)));
    const upper = L.s2 ? area.lifts.find(i => L.s2(norm(i.title)) && i !== item) : null;
    const s = liftNow(item, upper, now);
    const [first, lastUp] = String(item?.operatingHours || '').split('-').map(x => x.trim());
    const sl = L.slopes ? (area.slopes || []) : [];
    return {L, s, li, sl, item, upper, first, lastUp};
  });
  let openRows = []; try { openRows = JSON.parse(localStorage.getItem(P + 'openLifts') || '[]'); } catch (e) {}

  $('#liftList').innerHTML = cards.filter(c => c.L.home).map(c => `
    <article class="lift home${c.s.open ? '' : ' closed'}">
      <div class="hd"><h3>${esc(t(c.L.name))}</h3><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span></div>
      ${cardBody(c)}
    </article>`).join('');
  $('#liftOthers').innerHTML = cards.filter(c => !c.L.home).map(c => `
    <details class="lrow${c.s.open ? '' : ' closed'}" data-lift="${esc(c.L.name)}"${openRows.includes(c.L.name) ? ' open' : ''}>
      <summary><span class="ln">${esc(t(c.L.name))}</span><span class="pill ${c.s.cls}">${esc(c.s.pill)}</span><span class="lt">${c.s.open && c.first ? esc(`${c.first}–${c.lastUp}`) : ''}</span></summary>
      <div class="lbody">${cardBody(c)}</div>
    </details>`).join('');

  const openM = cards.filter(c => c.s.open);
  $('#liftsTitle').textContent = t('{n} of {m} lift areas open today', {n:openM.length, m:cards.length});
  const home = cards.filter(c => c.L.home);
  let sum = home.map(c => `${t(c.L.short)}: ${c.s.pill.toLowerCase()}${c.s.open && c.lastUp && (c.s.running || c.s.cls === 'soon') ? ' ' + t('(last up {t})', {t:c.lastUp}) : ''}`).join(' · ') + '.';
  const rt = home[0];
  if (rt.s.shut) sum += ' ' + t('Rothorn opens tomorrow at {t}.', {t:rt.first});
  const late = home.find(c => c.s.closingSoon);
  if (late) sum += ' ' + t('{a}: last ride up in {d}.', {a:late.L.short, d:late.s.left});
  $('#summary').textContent = sum;

  // avalanche, merged across the four regions around Tiefencastel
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
  const asp = a => a.length === 8 ? t('all aspects') : t('facing {a}', {a:a.map(x => ({en:x, de:x.replace(/E/g, 'O'), fr:x.replace(/W/g, 'O')})[lang]).join(' ')});
  $('#aval').innerHTML = groups.length ? groups.map(({b, regs}) => `<div class="av lv${b.level}"><div class="lvl">${esc(b.level)}${esc(b.sign)}</div>
      <div><strong>${esc(t(LEVEL[b.level] || ''))} · ${esc(regs.sort((x, y) => order.indexOf(x) - order.indexOf(y)).map(r => t(SLF_REG[r])).join(', '))}</strong>
      <small>${b.pr ? esc(`${t(PROB[b.pr.type] || b.pr.type)}, ${elev(b.pr)}, ${asp(b.pr.aspects)}`) : esc(t('No particular problem listed'))}<br>${b.validTo ? esc(t('valid until {d} {t}', {d:dayWord(b.validTo), t:hhmm(b.validTo)})) : ''}</small></div></div>`).join('') + `<p class="tt">${srcLink(SRC.slf, t('SLF avalanche bulletin'))}</p>`
    : `<p class="muted">${esc(t('No avalanche bulletin in the feed right now.'))} ${srcLink(SRC.slf, t('SLF avalanche bulletin'))}</p>`;
  const lz = groups.find(g => g.regs.includes('CH-5221')) || groups[0];
  if (lz) chip('aval', t('Avalanche {l}', {l:`${lz.b.level}${lz.b.sign}`}), 'lv' + lz.b.level);

  // sledging + winter walks (Savognin, from the same live map data)
  const routes = rep.sav?.routes || [];
  const sled = routes.filter(r => /rodel/i.test(r.kind)), walk = routes.filter(r => /wander/i.test(r.kind));
  const open = items => items.filter(i => i.status === 'OPEN').length;
  const list = items => items.map(i => `<li>${dot(i.status)}<span>${esc(i.title)}</span><small>${esc(stLabel(i.status))}</small></li>`).join('') || `<li>${esc(t('No data'))}</li>`;
  $('#extras').innerHTML = `
    <div class="card"><h3>${esc(t('Sledge runs, Savognin · {n} of {m} open', {n:open(sled), m:sled.length}))}</h3><p class="tt">${srcLink(SRC.savMap, t('Live ski map'))}</p><ul class="all">${list(sled)}</ul></div>
    <div class="card"><h3>${esc(t('Winter walks, Val Surses · {n} of {m} open', {n:open(walk), m:walk.length}))}</h3><p class="tt">${srcLink(SRC.savMap, t('Live ski map'))}</p><ul class="all">${list(walk)}</ul></div>`;
  $('#srcMountain').textContent = t('Lenzerheide and Arosa: the operator’s winter sports report page. Savognin and Bivio: the live piste map data (Intermaps). Avalanches: SLF. Checked {t}.', {t:hhmm(fresh.report || Date.now())});
}
$('#liftOthers').addEventListener('toggle', () => {
  try { localStorage.setItem(P + 'openLifts', JSON.stringify($$('#liftOthers details.lrow[open]').map(d => d.dataset.lift))); } catch (e) {}
}, true);

async function loadReport(force) {
  const ok = c => c && c.d && (c.d.lenz || c.d.sav);
  const cached = store.get('report', 5 * 60000);
  if (ok(cached) && !force) { fresh.report = cached.t; renderReport(cached.d); $('#updated').textContent = hhmm(cached.t); return; }
  const prev = store.get('report'), old = ok(prev) ? prev.d : {};
  const [lz, sv, sf] = await Promise.allSettled([fetchLenz(), fetchSav(), fetchSlf()]);
  const rep = {lenz: lz.status === 'fulfilled' ? lz.value : old.lenz, sav: sv.status === 'fulfilled' ? sv.value : old.sav, slf: sf.status === 'fulfilled' ? sf.value : old.slf};
  if (!rep.lenz && !rep.sav) {
    $('#liftList').innerHTML = `<p class="muted">${esc(t("The live lift reports didn't load."))} ${srcLink(SRC.lenz, 'Lenzerheide')} ${srcLink(SRC.savReport, 'Savognin')}</p>`;
    $('#summary').textContent = t('Live lift report unavailable right now.');
    return;
  }
  if (lz.status === 'fulfilled' || sv.status === 'fulfilled') { store.set('report', rep); mark('report'); }
  renderReport(rep);
}

/* =========================================================
   2. Webcams — only loaded once the Webcams tab is opened
   ========================================================= */
const AL = (id, v = 'thumb-wide') => `https://arosalenzerheide.swiss/var/webcams/${id}-${v}.jpg`;
const RS = p => `https://${p}.roundshot.com/`;
const FERATEL = id => `https://webtv.feratel.com/webtv/?cam=${id}&t=9&design=v5&c0=0&c2=1&c8=0&c11=0&c34=0&lg=${lang}&s=0&c19=0&c37=0`;
const CAMS = [
  {g:'Lenzerheide', src:() => SRC.lenzCams, by:'Arosa Lenzerheide'},
  {name:'Parpaner Rothorn', alt:'2861 m · 360°', pano:true, src:AL(23), live:RS('lenzerheide') + 'rothorn/'},
  {name:'Rothorn valley station', alt:'Lenzerheide · 360°', pano:true, src:AL(25, 'thumb-overview'), live:RS('lenzerheide') + 'talstation/'},
  {name:'Piz Scalottas', alt:'2323 m · 360°', pano:true, src:AL(24), live:RS('lenzerheide') + 'pizscalottas/'},
  {name:'Urdenfürggli', alt:'2546 m · 360°', pano:true, src:AL(15), live:RS('lenzerheide') + 'urdenfuerggli/'},
  {name:'Heimberg Parpan', alt:'1868 m · 360°', pano:true, src:AL(26), live:RS('lenzerheide') + 'parpan/'},
  {name:'Alp Stätz', alt:'1830 m · 360°', pano:true, src:AL(14), live:RS('lenzerheide') + 'alpstaetz/'},
  {name:'Heidsee', alt:'Lenzerheide village · 360°', pano:true, src:AL(16), live:RS('lenzerheide') + 'bargias/'},
  {name:'Skilift Lantsch/Lenz', alt:'closest lift to Tiefencastel · 360°', pano:true, src:AL(28), live:RS('lantsch-lenz')},
  {name:'Heidbüel', alt:'Churwalden · 360°', pano:true, src:AL(5861477), live:RS('churwalden')},
  {name:'Alp Pradaschier', alt:'Churwalden, 1817 m', src:'https://webcam.pradaschier.ch:4433/record/current.jpg'},
  {g:'Savognin & Bivio', src:() => SRC.valsurses, by:'Val Surses'},
  {name:'Piz Martegnas', alt:'2670 m, top of Savognin', src:'https://wtvpict.feratel.com/picture/37/4091.jpeg', feratel:4091},
  {name:'Somtgant', alt:'2112 m, Savognin', src:'https://wtvpict.feratel.com/picture/37/4090.jpeg', feratel:4090},
  {name:'Radons', alt:'Berghuus Radons, 1865 m', src:'https://www.berghuus.ch/images/webcam1.jpg'},
  {name:'Radons slopes', alt:'Berghuus Radons', src:'https://www.berghuus.ch/images/webcam2.jpg'},
  {name:'Savognin village', alt:'Lai Barnagn, 1180 m', src:'https://webcams.valsurses.ch/webcam/lai-barnagn.jpg'},
  {name:'Bivio', alt:'village, 1769 m', pano:true, src:'https://sadswebcams.blob.core.windows.net/tvs/84ebb46c-9966-404c-b0e4-73d7cd44c6a5.jpg'},
  {g:'Arosa', src:() => 'https://arosalenzerheide.swiss/de/Arosa/Aktuell/Webcams', by:'Arosa Lenzerheide'},
  {name:'Weisshorn', alt:'2653 m · 360°', pano:true, src:AL(21), live:RS('weisshorn')},
];
const bust = () => 't=' + Math.floor(Date.now() / 300000);
const camFig = (c, q) => `<figure class="cam${c.pano ? ' wide pano' : ''}">
    <div class="frame"><a href="${esc(c.live || c.src)}" target="_blank" rel="noopener"><img loading="lazy" alt="${esc(t('{n} webcam', {n:t(c.name)}))}" src="${esc(c.src + '?' + q)}"></a></div>
    <figcaption><span class="cn">${esc(t(c.name))} <small>${esc(c.alt.split(' · ').map(x => /^\d/.test(x) ? x.replace(/^(\d+ m)(, )(.*)$/, (m, a, s, r) => a + s + t(r)) : t(x)).join(' · '))}</small></span>${c.feratel ? `<button class="mini" type="button" data-live="${esc(FERATEL(c.feratel))}">${esc(t('Play live'))}</button>` : c.live ? `<button class="mini" type="button" data-live="${esc(c.live)}">${esc(t('Play 360°'))}</button>` : ''}</figcaption>
  </figure>`;
function renderCams() {
  if ($('.frame[data-live]')) return; // don't kill a running 360° player
  const q = bust(), now = stamp();
  let html = '', row = [];
  const flush = () => { if (row.length) { html += `<div class="camrow">${row.join('')}</div>`; row = []; } };
  for (const c of CAMS) {
    if (c.g) { flush(); html += `<h3 class="group">${esc(t(c.g))} <small>${esc(t('stills loaded {t}', {t:now}))} · ${srcLink(c.src(), t('Official webcams'))}</small></h3>`; }
    else if (c.pano) { flush(); html += camFig(c, q); }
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
  fr.innerHTML = `<iframe title="${esc(t('Live webcam'))}" allow="fullscreen" allowfullscreen src="${esc(b.dataset.live)}"></iframe>`;
  b.textContent = t('Back to still');
});
const heroWide = matchMedia('(min-width: 900px)');
function renderHero() {
  if (!heroWide.matches) return;
  $('#heroImg').src = 'https://wtvpict.feratel.com/picture/37/4091.jpeg?' + bust();
  $('#heroTime').textContent = t('loaded {t}', {t:stamp()});
}
heroWide.addEventListener('change', renderHero);

/* ---------- live ski map (Savognin), loaded on tap ---------- */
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
  {n:'Tiefencastel', lat:46.6606, lon:9.5745, el:884},
  {n:'Lenzerheide', lat:46.7275, lon:9.5585, el:1475},
  {n:'Parpaner Rothorn', lat:46.7385, lon:9.6155, el:2861},
  {n:'Savognin', lat:46.5965, lon:9.5975, el:1210},
  {n:'Piz Martegnas', lat:46.5772, lon:9.5295, el:2668},
  {n:'Bivio', lat:46.4685, lon:9.6510, el:1769},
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
  const rh = d[2];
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
   3b. MeteoSwiss: Piz Martegnas + Valbella measured (10-min, OGD) + ICON-CH1 model, incl. Tiefencastel
   ========================================================= */
const OGD = id => `https://data.geo.admin.ch/ch.meteoschweiz.ogd-smn/${id}/ogd-smn_${id}_t_now.csv`;
const MSPOTS = [
  {id:'pma', obs:true, n:'Piz Martegnas', sub:'above Savognin', el:2668, lat:46.5772, lon:9.5295},
  {id:'vab', obs:true, n:'Valbella', sub:'Lenzerheide', el:1568, lat:46.7550, lon:9.5544},
  {id:'tie', n:'Tiefencastel', sub:'village', el:884, lat:46.6606, lon:9.5745},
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
  if (o) { meteoObsNow = o; const gg = o.gust != null ? Math.round(o.gust) : '–'; chip('wind', t('Piz Martegnas {t}, gusts {g}', {t: Math.round(o.temp) + '°', g: gg}), o.gust >= 50 ? 'warn' : ''); }
}

/* =========================================================
   4. Trains and PostAuto buses (transport.opendata.ch), expandable legs
   ========================================================= */
const ST = {tie:['8509192','Tiefencastel'], lenz:['8509790','Lenzerheide/Lai, Post'], sav:['8509874','Savognin, posta'], chur:['8509000','Chur']};
const SHORT = {tie:'Tiefencastel', lenz:'Lenzerheide', sav:'Savognin', chur:'Chur'};
const LOCAL = [['tie','lenz','bus'], ['lenz','tie','bus'], ['tie','sav','bus'], ['sav','tie','bus'], ['tie','chur','train'], ['chur','tie','train']];
const LONG = [['tie','home'], ['home','tie']];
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
  if (!box.children.length) box.innerHTML = list.map(([f, to, mode]) => `<div class="route"><h3><span class="modes"></span>${esc(routeName(f))} → ${esc(routeName(to))} <small>${esc(mode === 'bus' ? t('PostAuto bus') : mode === 'train' ? t('train') : '')}</small></h3><div class="body muted">${esc(t('Loading…'))}</div></div>`).join('');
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
      if (f === 'tie' && to === 'lenz' && cs[0]) chipBus(cs[0]);
    } catch (e) {
      body.className = 'body muted';
      body.innerHTML = `${esc(t('Timetable not reachable right now.'))} <a href="https://www.sbb.ch/${lang}">${esc(t('Open SBB'))}</a>`;
    }
  }));
  mark('trains');
}
function chipBus(c) { chip('train', t('Bus to Lenzerheide {t} ({d})', {t:hhmm(c.from.departure), d:inShort(Math.max(0, Math.round((depTime(c) - Date.now()) / 60000)))})); mark('chipTrain'); }
async function loadChipTrain() { try { const cs = await connections('tie', 'lenz', 1, 'bus'); if (cs[0]) chipBus(cs[0]); } catch (e) {} }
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
  const pairs = [['Tiefencastel', home.name], [home.name, 'Tiefencastel']];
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
  {id:'agrola', name:'TopShop', title:'Agrola TopShop Tiefencastel', addr:'Julierstrasse, at the petrol station · the shop in Tiefencastel, open every day', tel:'+41 81 637 02 59',
   maps:'Agrola TopShop Tiefencastel', week:wk([['06:00','21:00']], [['06:00','21:00']], [['07:00','21:00']])},
  {id:'lantsch', name:'Volg Lantsch', title:'Volg Lantsch/Lenz', addr:'Voia Principala 59, Lantsch/Lenz · on the road up to Lenzerheide', tel:'+41 81 681 11 60',
   maps:'Volg Lantsch/Lenz', week:wk([['07:00','19:00']], [['07:00','18:00']], null), sunNote:'Sundays: open in high season, hours not published'},
  {id:'alvaneu', name:'Volg Alvaneu', title:'Volg Alvaneu-Dorf', addr:'Voia Principala 64, Alvaneu-Dorf · with post office counter', tel:'+41 81 404 11 64',
   maps:'Volg Alvaneu-Dorf', week:wk([['07:15','12:15'], ['14:00','18:30']], [['07:15','12:15'], ['14:00','17:00']], null)},
];
const wdOf = n => new Date(Date.now() + n * 86400000).toLocaleDateString('en-GB', {weekday:'short', timeZone: TZ});
const hoursOn = (sh, n) => sh.week[wdOf(n)] || null;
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
    return `<li class="${n === 0 ? 'today' : ''}"><span>${esc(label)}</span><span>${esc(fmtH(hoursOn(sh, n)))}</span></li>`;
  }).join('');
}
function renderShops() {
  const out = SHOPS.map(sh => ({sh, st: shopState(sh)}));
  $('#shops').innerHTML = out.map(({sh, st}) => `<div class="card shop"><h3>${esc(sh.title)} ${fixedChip()}</h3>
    <p class="open ${st.open ? 'yes' : 'no'}">${st.open ? esc(t('Open now · closes {t}', {t:st.close}) + inSfx(st.left)) : esc(t('Closed')) + (st.next ? ' · ' + esc(st.next) : '') + (st.wait != null ? esc(inSfx(st.wait)) : '')}</p>
    <p class="addr">${esc(t(sh.addr))} · ${esc(sh.tel)}</p>
    <ul class="hours">${staticRows(sh)}</ul>
    <p class="note">${sh.sunNote ? esc(t(sh.sunNote)) + '. ' : ''}${esc(t('Regular hours from consum alvra-surses, the shops’ operator. Holiday hours are not published there; check Google Maps around Christmas and New Year.'))} ${srcLink(SRC.consum, t('Official hours'))} ${srcLink('https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(sh.maps), 'Google Maps')}</p></div>`).join('');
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
  if (name === 'webcams' && !opened.webcams) { opened.webcams = 1; renderCams(); }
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
  {k:'cams', every: 5 * 60000, run: renderCams, when: () => current === 'webcams'},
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
