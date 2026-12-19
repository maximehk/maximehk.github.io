// Shared by the Klosters, Tiefencastel and Trin pages: emergency numbers + Swiss Post opening hours (live).
// Config: <script src="extras.js" data-post="POI id,POI id"></script>; the page calls window.EXTRAS.render(lang) on load and on language change.
(() => {
'use strict';
const me = document.currentScript;
const POST_IDS = (me && me.dataset.post || '').split(',').map(s => s.trim()).filter(Boolean);
const TZ = 'Europe/Zurich';
const API = 'https://places.post.ch/StandortSuche/StaoCacheServiceV2/api/v1/Poi?lang=en&id=';
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const LOC = {en:'en-GB', de:'de-CH', fr:'fr-CH', pl:'pl-PL', ro:'ro-RO'};
const T = {
  de: {'Post': 'Post', 'Emergency': 'Notfall', 'Someone hurt on the slopes?': 'Jemand auf der Piste verletzt?', 'Ambulance and medical emergencies, also accidents on the slopes: they alert the ski patrol.': 'Sanität und medizinische Notfälle, auch Unfälle auf der Piste: sie alarmieren den Pistenrettungsdienst.',
    'Rega air rescue. The Rega app sends your exact position.': 'Rega Luftrettung. Die Rega-App übermittelt den genauen Standort.', 'European emergency number, works from any phone.': 'Europäische Notrufnummer, funktioniert mit jedem Telefon.',
    'Police': 'Polizei', 'Fire': 'Feuerwehr', 'Poisoning (Tox Info Suisse)': 'Vergiftung (Tox Info Suisse)',
    'Say where you are: piste number or name, nearest lift or mountain restaurant. Stay with the injured person, keep them warm, and mark the spot uphill with crossed skis. Staff at any lift station can also call the ski patrol.': 'Sagen Sie, wo Sie sind: Pistennummer oder -name, nächste Bahn oder nächstes Bergrestaurant. Bleiben Sie bei der verletzten Person, halten Sie sie warm und markieren Sie die Stelle oberhalb mit gekreuzten Ski. Auch das Personal jeder Bahnstation kann die Pistenrettung alarmieren.',
    'Post offices': 'Poststellen', 'Open now · closes {t}': 'Jetzt offen · schliesst {t}', 'Closed · opens {w} {t}': 'Geschlossen · öffnet {w} {t}', 'Closed': 'Geschlossen', 'closed': 'geschlossen', 'Today': 'Heute', 'Tomorrow': 'Morgen', 'today': 'heute', 'tomorrow': 'morgen',
    'in {s}': 'im {s}', 'Live from Swiss Post, holidays included.': 'Live von der Post, inklusive Feiertage.', 'Opening hours not reachable right now.': 'Öffnungszeiten gerade nicht erreichbar.', 'Swiss Post locations': 'Post-Standorte', 'Rega app': 'Rega-App', 'Tap to call': 'Antippen zum Anrufen'},
  fr: {'Post': 'La Poste', 'Emergency': 'Urgence', 'Someone hurt on the slopes?': 'Quelqu’un blessé sur les pistes ?', 'Ambulance and medical emergencies, also accidents on the slopes: they alert the ski patrol.': 'Ambulance et urgences médicales, aussi les accidents sur les pistes : ils alertent le service des pistes.',
    'Rega air rescue. The Rega app sends your exact position.': 'Rega, sauvetage aérien. L’app Rega transmet votre position exacte.', 'European emergency number, works from any phone.': 'Numéro d’urgence européen, depuis n’importe quel téléphone.',
    'Police': 'Police', 'Fire': 'Pompiers', 'Poisoning (Tox Info Suisse)': 'Intoxication (Tox Info Suisse)',
    'Say where you are: piste number or name, nearest lift or mountain restaurant. Stay with the injured person, keep them warm, and mark the spot uphill with crossed skis. Staff at any lift station can also call the ski patrol.': 'Dites où vous êtes : numéro ou nom de la piste, remontée ou restaurant d’altitude le plus proche. Restez avec la personne blessée, gardez-la au chaud et signalez l’endroit en amont avec des skis croisés. Le personnel de toute station de remontée peut aussi alerter le service des pistes.',
    'Post offices': 'Offices de poste', 'Open now · closes {t}': 'Ouvert · ferme à {t}', 'Closed · opens {w} {t}': 'Fermé · ouvre {w} {t}', 'Closed': 'Fermé', 'closed': 'fermé', 'Today': 'Aujourd’hui', 'Tomorrow': 'Demain', 'today': 'aujourd’hui', 'tomorrow': 'demain',
    'in {s}': 'dans le {s}', 'Live from Swiss Post, holidays included.': 'En direct de la Poste, jours fériés compris.', 'Opening hours not reachable right now.': 'Horaires indisponibles pour le moment.', 'Swiss Post locations': 'Sites de la Poste', 'Rega app': 'App Rega', 'Tap to call': 'Touchez pour appeler'},
  pl: {'Post': 'Poczta', 'Emergency': 'Nagły wypadek', 'Someone hurt on the slopes?': 'Ktoś ranny na stoku?', 'Ambulance and medical emergencies, also accidents on the slopes: they alert the ski patrol.': 'Pogotowie i nagłe wypadki medyczne, także wypadki na stoku: powiadamiają ratowników narciarskich.',
    'Rega air rescue. The Rega app sends your exact position.': 'Rega, ratownictwo lotnicze. Aplikacja Rega wysyła dokładną pozycję.', 'European emergency number, works from any phone.': 'Europejski numer alarmowy, działa z każdego telefonu.',
    'Police': 'Policja', 'Fire': 'Straż pożarna', 'Poisoning (Tox Info Suisse)': 'Zatrucia (Tox Info Suisse)',
    'Say where you are: piste number or name, nearest lift or mountain restaurant. Stay with the injured person, keep them warm, and mark the spot uphill with crossed skis. Staff at any lift station can also call the ski patrol.': 'Powiedz, gdzie jesteś: numer lub nazwa trasy, najbliższy wyciąg lub schronisko. Zostań przy rannym, okryj go i oznacz miejsce powyżej skrzyżowanymi nartami. Obsługa każdej stacji wyciągu też może wezwać ratowników.',
    'Post offices': 'Poczta', 'Open now · closes {t}': 'Otwarte · zamknięcie {t}', 'Closed · opens {w} {t}': 'Zamknięte · otwarcie {w} {t}', 'Closed': 'Zamknięte', 'closed': 'zamknięte', 'Today': 'Dziś', 'Tomorrow': 'Jutro', 'today': 'dziś', 'tomorrow': 'jutro',
    'in {s}': 'w {s}', 'Live from Swiss Post, holidays included.': 'Na żywo z Poczty Szwajcarskiej, ze świętami.', 'Opening hours not reachable right now.': 'Godziny otwarcia są teraz niedostępne.', 'Swiss Post locations': 'Placówki Poczty', 'Rega app': 'Aplikacja Rega', 'Tap to call': 'Dotknij, aby zadzwonić'},
  ro: {'Post': 'Poșta', 'Emergency': 'Urgență', 'Someone hurt on the slopes?': 'Cineva rănit pe pârtie?', 'Ambulance and medical emergencies, also accidents on the slopes: they alert the ski patrol.': 'Ambulanță și urgențe medicale, inclusiv accidente pe pârtie: ei anunță salvamontul pârtiei.',
    'Rega air rescue. The Rega app sends your exact position.': 'Rega, salvare aeriană. Aplicația Rega trimite poziția exactă.', 'European emergency number, works from any phone.': 'Numărul european de urgență, merge de pe orice telefon.',
    'Police': 'Poliție', 'Fire': 'Pompieri', 'Poisoning (Tox Info Suisse)': 'Intoxicații (Tox Info Suisse)',
    'Say where you are: piste number or name, nearest lift or mountain restaurant. Stay with the injured person, keep them warm, and mark the spot uphill with crossed skis. Staff at any lift station can also call the ski patrol.': 'Spune unde ești: numărul sau numele pârtiei, cel mai apropiat teleschi sau restaurant de munte. Rămâi lângă persoana rănită, ține-o la cald și marchează locul mai sus cu schiurile încrucișate. Personalul oricărei stații de teleschi poate chema și el salvamontul.',
    'Post offices': 'Oficii poștale', 'Open now · closes {t}': 'Deschis · se închide la {t}', 'Closed · opens {w} {t}': 'Închis · se deschide {w} {t}', 'Closed': 'Închis', 'closed': 'închis', 'Today': 'Azi', 'Tomorrow': 'Mâine', 'today': 'azi', 'tomorrow': 'mâine',
    'in {s}': 'în {s}', 'Live from Swiss Post, holidays included.': 'Live de la Poșta Elvețiană, cu sărbători.', 'Opening hours not reachable right now.': 'Programul nu e disponibil acum.', 'Swiss Post locations': 'Locațiile Poștei', 'Rega app': 'Aplicația Rega', 'Tap to call': 'Atinge pentru a suna'},
};
let lang = 'en';
const t = (k, v = {}) => ((lang !== 'en' && T[lang] && T[lang][k]) || k).replace(/\{(\w+)\}/g, (m, x) => v[x] != null ? v[x] : m);

/* ---------- emergency ---------- */
const NUMS = [
  {n:'144', big:true, d:'Ambulance and medical emergencies, also accidents on the slopes: they alert the ski patrol.'},
  {n:'1414', big:true, d:'Rega air rescue. The Rega app sends your exact position.', app:'https://www.rega.ch/en/apps'},
  {n:'112', d:'European emergency number, works from any phone.'},
  {n:'117', d:'Police'}, {n:'118', d:'Fire'}, {n:'145', d:'Poisoning (Tox Info Suisse)'},
];
function renderSOS() {
  const box = document.getElementById('sos'); if (!box) return;
  box.innerHTML = `<h2>${esc(t('Someone hurt on the slopes?'))}</h2>
    <ul class="sosn">${NUMS.map(x => `<li class="${x.big ? 'big' : ''}"><a href="tel:${x.n}" aria-label="${esc(t('Tap to call'))} ${x.n}"><b>${x.n}</b></a><span>${esc(t(x.d))}${x.app ? ` <a class="srcl" href="${x.app}" target="_blank" rel="noopener">${esc(t('Rega app'))} ↗</a>` : ''}</span></li>`).join('')}</ul>
    <p class="note">${esc(t('Say where you are: piste number or name, nearest lift or mountain restaurant. Stay with the injured person, keep them warm, and mark the spot uphill with crossed skis. Staff at any lift station can also call the ski patrol.'))}</p>`;
}

/* ---------- Swiss Post ---------- */
const zDate = d => new Intl.DateTimeFormat('en-CA', {timeZone: TZ, year:'numeric', month:'2-digit', day:'2-digit'}).format(new Date(d));
const nowMin = () => { const p = Object.fromEntries(new Intl.DateTimeFormat('en-GB', {timeZone: TZ, hour:'2-digit', minute:'2-digit', hourCycle:'h23'}).formatToParts(new Date()).map(x => [x.type, x.value])); return +p.hour * 60 + +p.minute; };
const hm = s => s.slice(0, 5), toMin = s => +s.slice(0, 2) * 60 + +s.slice(3, 5);
let posts = null, postErr = false;
function parsePoi(xml) {
  const d = new DOMParser().parseFromString(xml, 'application/xml');
  const q = (sel, root = d) => root.querySelector(sel);
  const txt = (sel, root = d) => (q(sel, root) || {}).textContent || '';
  const desc = [...d.querySelectorAll('POI > Description')].find(e => e.getAttribute('lang') === 'en')?.textContent || '';
  const add = [...d.querySelectorAll('POI > AdditionalDescription')].find(e => e.getAttribute('lang') === 'en')?.textContent || '';
  const counter = [...d.querySelectorAll('Counter')].find(c => c.getAttribute('CounterTypeId') === '0011') || d.querySelector('Counter');
  const days = {};
  if (counter) counter.querySelectorAll('CalculatedOpeningHours').forEach(c => { days[txt('Date', c)] = [...c.querySelectorAll('TimeSlice')].map(s => [hm(txt('TimeFrom', s)), hm(txt('TimeUntil', s))]); });
  const holidays = {};
  if (counter) counter.querySelectorAll('Holiday').forEach(h => { holidays[txt('Date', h)] = [...h.querySelectorAll('Name')].reduce((o, n) => (o[n.getAttribute('lang')] = n.textContent, o), {}); });
  return {name: desc.replace(/^Post Branch \d{4}\s*/, ''), partner: add, street: txt('Address > Street'), zip: txt('Address > Zip'), city: txt('Address > City'), days, holidays,
    lat: txt('GeoLocation > CoordinateLat'), lng: txt('GeoLocation > CoordinateLng')};
}
async function loadPosts() {
  if (!POST_IDS.length) return;
  try { const c = JSON.parse(localStorage.getItem('post:' + POST_IDS.join()) || 'null'); if (c && Date.now() - c.t < 6 * 3600000) { posts = c.d; renderPosts(); return; } } catch (e) {}
  try {
    posts = await Promise.all(POST_IDS.map(async id => { const r = await fetch(API + encodeURIComponent(id)); if (!r.ok) throw new Error(r.status); return {id, ...parsePoi(await r.text())}; }));
    try { localStorage.setItem('post:' + POST_IDS.join(), JSON.stringify({t: Date.now(), d: posts})); } catch (e) {}
  } catch (e) { postErr = true; }
  renderPosts();
}
const dayLabel = n => { const d = Date.now() + n * 86400000; return n === 0 ? t('Today') : n === 1 ? t('Tomorrow') : new Date(d).toLocaleDateString(LOC[lang], {weekday:'short', day:'numeric', month:'short', timeZone: TZ}); };
const whenWord = n => n === 0 ? t('today') : n === 1 ? t('tomorrow') : new Date(Date.now() + n * 86400000).toLocaleDateString(LOC[lang], {weekday:'short', timeZone: TZ});
function postState(p) {
  const m = nowMin();
  for (let n = 0; n < 15; n++) {
    const sl = p.days[zDate(Date.now() + n * 86400000)] || [];
    for (const [a, b] of sl) {
      if (n === 0 && m >= toMin(a) && m < toMin(b)) return {open: true, txt: t('Open now · closes {t}', {t: b})};
      if (n > 0 || m < toMin(a)) return {open: false, txt: t('Closed · opens {w} {t}', {w: whenWord(n), t: a})};
    }
  }
  return {open: false, txt: t('Closed')};
}
function renderPosts() {
  const box = document.getElementById('post'); if (!box || !POST_IDS.length) return;
  if (!posts) { box.innerHTML = postErr ? `<p class="muted">${esc(t('Opening hours not reachable right now.'))}</p>` : ''; return; }
  box.innerHTML = posts.map(p => {
    const st = postState(p);
    const rows = Array.from({length: 7}, (_, n) => { const d = zDate(Date.now() + n * 86400000), sl = p.days[d] || [], hol = p.holidays[d];
      return `<li class="${n === 0 ? 'today' : ''}${hol ? ' sp' : ''}"><span>${esc(dayLabel(n))}${hol ? ' · ' + esc(hol[lang] || hol.en || '') : ''}</span><span>${esc(sl.length ? sl.map(x => x.join('–')).join(', ') : t('closed'))}</span></li>`; }).join('');
    return `<div class="card shop"><h3>${esc(t('Post'))} ${esc(p.name)}</h3>
      <p class="open ${st.open ? 'yes' : 'no'}">${esc(st.txt)}</p>
      <p class="addr">${esc(p.street)}, ${esc(p.zip)} ${esc(p.city)}${p.partner ? ' · ' + esc(t('in {s}', {s: p.partner})) : ''}</p>
      <ul class="hours">${rows}</ul>
      <p class="note">${esc(t('Live from Swiss Post, holidays included.'))} <a class="srcl" href="https://places.post.ch/${lang === 'pl' || lang === 'ro' ? 'en' : lang}" target="_blank" rel="noopener">${esc(t('Swiss Post locations'))} ↗</a> <a class="srcl" href="https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(p.lat + ',' + p.lng)}" target="_blank" rel="noopener">Google Maps ↗</a></p></div>`;
  }).join('');
}

window.EXTRAS = {render(l) { lang = l || 'en'; renderSOS(); if (posts || postErr) renderPosts(); else loadPosts(); }, tick() { renderPosts(); }};
})();
