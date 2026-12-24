(()=>{'use strict';
// Pure time functions. No DOM here, so they can be tested in Node.
const _fmt = {};
function zoneParts(ms, tz) {
  const f = _fmt[tz] || (_fmt[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hourCycle: 'h23', year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const o = {};
  for (const p of f.formatToParts(ms)) if (p.type !== 'literal') o[p.type] = +p.value;
  return o;
}
function offsetMin(ms, tz) {
  const p = zoneParts(ms, tz);
  return Math.round((Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second) - Math.floor(ms / 1000) * 1000) / 60000);
}
// Wall-clock time in a zone -> instant. A time skipped by a clock change moves forward by the gap.
function wallToInstant(y, mo, d, h, mi, tz) {
  const wall = Date.UTC(y, mo - 1, d, h, mi);
  const a = wall - offsetMin(wall - 864e5, tz) * 60000;
  const b = wall - offsetMin(wall + 864e5, tz) * 60000;
  const ok = [a, b].filter(t => t + offsetMin(t, tz) * 60000 === wall);
  return ok.length ? Math.min(...ok) : Math.max(a, b);
}
function dayDiff(ms, tzA, tzB) {
  const d = tz => { const p = zoneParts(ms, tz); return Date.UTC(p.year, p.month - 1, p.day) / 864e5; };
  return d(tzB) - d(tzA);
}
function split(ms) {
  const s = Math.max(0, Math.floor(ms / 1000));
  return { d: Math.floor(s / 86400), h: Math.floor(s / 3600) % 24, m: Math.floor(s / 60) % 60, s: s % 60 };
}
const pad = n => String(n).padStart(2, '0');
function clock(ms) {
  const t = Math.max(0, Math.ceil(ms / 1000)), h = Math.floor(t / 3600);
  return (h ? h + ':' + pad(Math.floor(t / 60) % 60) : pad(Math.floor(t / 60))) + ':' + pad(t % 60);
}
function dayKey(ms) { const d = new Date(ms); return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
function streak(days, today) {
  let n = 0; const d = new Date(today);
  if (!days[dayKey(d)]) d.setDate(d.getDate() - 1);
  while (days[dayKey(d)]) { n++; d.setDate(d.getDate() - 1); }
  return n;
}
function icsStamp(ms) { return new Date(ms).toISOString().replace(/[-:]|\.\d{3}/g, ''); }
function ics(title, start, mins, stamp) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//mind-egypt.com//time//EN', 'BEGIN:VEVENT', 'UID:' + start + '-' + stamp + '@mind-egypt.com', 'DTSTAMP:' + icsStamp(stamp), 'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(start + mins * 60000), 'SUMMARY:' + esc(title), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
function readLink(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), t = Number(q.get('t'));
  if (!q.get('t') || !Number.isFinite(t) || Math.abs(t) > 253402300799) return null;
  return { t: t * 1000, n: (q.get('n') || '').slice(0, 60) };
}
function makeLink(ms, name) { const q = new URLSearchParams({ t: Math.round(ms / 1000) }); if (name) q.set('n', name.slice(0, 60)); return '#' + q; }
// zone|English|Arabic|country EN|country AR
const CITIES = `Africa/Cairo|Cairo|القاهرة|Egypt|مصر
Africa/Cairo|Alexandria|الإسكندرية|Egypt|مصر
Asia/Riyadh|Riyadh|الرياض|Saudi Arabia|السعودية
Asia/Riyadh|Jeddah|جدة|Saudi Arabia|السعودية
Asia/Riyadh|Dammam|الدمام|Saudi Arabia|السعودية
Asia/Dubai|Dubai|دبي|UAE|الإمارات
Asia/Dubai|Abu Dhabi|أبوظبي|UAE|الإمارات
Asia/Kuwait|Kuwait City|الكويت|Kuwait|الكويت
Asia/Qatar|Doha|الدوحة|Qatar|قطر
Asia/Bahrain|Manama|المنامة|Bahrain|البحرين
Asia/Muscat|Muscat|مسقط|Oman|عُمان
Asia/Aden|Sanaa|صنعاء|Yemen|اليمن
Asia/Baghdad|Baghdad|بغداد|Iraq|العراق
Asia/Amman|Amman|عمّان|Jordan|الأردن
Asia/Beirut|Beirut|بيروت|Lebanon|لبنان
Asia/Damascus|Damascus|دمشق|Syria|سوريا
Asia/Hebron|Ramallah|رام الله|Palestine|فلسطين
Asia/Gaza|Gaza|غزة|Palestine|فلسطين
Asia/Jerusalem|Jerusalem|القدس||
Africa/Khartoum|Khartoum|الخرطوم|Sudan|السودان
Africa/Tripoli|Tripoli|طرابلس|Libya|ليبيا
Africa/Tunis|Tunis|تونس|Tunisia|تونس
Africa/Algiers|Algiers|الجزائر|Algeria|الجزائر
Africa/Casablanca|Casablanca|الدار البيضاء|Morocco|المغرب
Africa/Casablanca|Rabat|الرباط|Morocco|المغرب
Africa/Nouakchott|Nouakchott|نواكشوط|Mauritania|موريتانيا
Africa/Mogadishu|Mogadishu|مقديشو|Somalia|الصومال
Europe/London|London|لندن|United Kingdom|بريطانيا
Europe/London|Manchester|مانشستر|United Kingdom|بريطانيا
Europe/Dublin|Dublin|دبلن|Ireland|أيرلندا
Europe/Paris|Paris|باريس|France|فرنسا
Europe/Berlin|Berlin|برلين|Germany|ألمانيا
Europe/Berlin|Munich|ميونخ|Germany|ألمانيا
Europe/Berlin|Frankfurt|فرانكفورت|Germany|ألمانيا
Europe/Amsterdam|Amsterdam|أمستردام|Netherlands|هولندا
Europe/Brussels|Brussels|بروكسل|Belgium|بلجيكا
Europe/Zurich|Zurich|زيورخ|Switzerland|سويسرا
Europe/Vienna|Vienna|فيينا|Austria|النمسا
Europe/Rome|Rome|روما|Italy|إيطاليا
Europe/Rome|Milan|ميلانو|Italy|إيطاليا
Europe/Madrid|Madrid|مدريد|Spain|إسبانيا
Europe/Madrid|Barcelona|برشلونة|Spain|إسبانيا
Europe/Lisbon|Lisbon|لشبونة|Portugal|البرتغال
Europe/Athens|Athens|أثينا|Greece|اليونان
Europe/Istanbul|Istanbul|إسطنبول|Turkey|تركيا
Europe/Stockholm|Stockholm|ستوكهولم|Sweden|السويد
Europe/Oslo|Oslo|أوسلو|Norway|النرويج
Europe/Copenhagen|Copenhagen|كوبنهاغن|Denmark|الدنمارك
Europe/Helsinki|Helsinki|هلسنكي|Finland|فنلندا
Europe/Warsaw|Warsaw|وارسو|Poland|بولندا
Europe/Prague|Prague|براغ|Czechia|التشيك
Europe/Budapest|Budapest|بودابست|Hungary|المجر
Europe/Bucharest|Bucharest|بوخارست|Romania|رومانيا
Europe/Kyiv|Kyiv|كييف|Ukraine|أوكرانيا
Europe/Moscow|Moscow|موسكو|Russia|روسيا
America/New_York|New York|نيويورك|United States|أمريكا
America/New_York|Washington DC|واشنطن|United States|أمريكا
America/New_York|Boston|بوسطن|United States|أمريكا
America/New_York|Miami|ميامي|United States|أمريكا
America/Detroit|Detroit|ديترويت|United States|أمريكا
America/Chicago|Chicago|شيكاغو|United States|أمريكا
America/Chicago|Houston|هيوستن|United States|أمريكا
America/Chicago|Dallas|دالاس|United States|أمريكا
America/Denver|Denver|دنفر|United States|أمريكا
America/Phoenix|Phoenix|فينيكس|United States|أمريكا
America/Los_Angeles|Los Angeles|لوس أنجلوس|United States|أمريكا
America/Los_Angeles|San Francisco|سان فرانسيسكو|United States|أمريكا
America/Los_Angeles|Seattle|سياتل|United States|أمريكا
America/Anchorage|Anchorage|أنكوراج|United States|أمريكا
Pacific/Honolulu|Honolulu|هونولولو|United States|أمريكا
America/Toronto|Toronto|تورونتو|Canada|كندا
America/Toronto|Ottawa|أوتاوا|Canada|كندا
America/Toronto|Montreal|مونتريال|Canada|كندا
America/Edmonton|Calgary|كالغاري|Canada|كندا
America/Vancouver|Vancouver|فانكوفر|Canada|كندا
America/Halifax|Halifax|هاليفاكس|Canada|كندا
America/St_Johns|St. John's|سانت جونز|Canada|كندا
America/Mexico_City|Mexico City|مكسيكو سيتي|Mexico|المكسيك
America/Bogota|Bogota|بوغوتا|Colombia|كولومبيا
America/Lima|Lima|ليما|Peru|بيرو
America/Santiago|Santiago|سانتياغو|Chile|تشيلي
America/Sao_Paulo|Sao Paulo|ساو باولو|Brazil|البرازيل
America/Argentina/Buenos_Aires|Buenos Aires|بوينس آيرس|Argentina|الأرجنتين
Africa/Lagos|Lagos|لاغوس|Nigeria|نيجيريا
Africa/Accra|Accra|أكرا|Ghana|غانا
Africa/Dakar|Dakar|داكار|Senegal|السنغال
Africa/Nairobi|Nairobi|نيروبي|Kenya|كينيا
Africa/Addis_Ababa|Addis Ababa|أديس أبابا|Ethiopia|إثيوبيا
Africa/Johannesburg|Johannesburg|جوهانسبرغ|South Africa|جنوب أفريقيا
Africa/Johannesburg|Cape Town|كيب تاون|South Africa|جنوب أفريقيا
Asia/Tehran|Tehran|طهران|Iran|إيران
Asia/Kabul|Kabul|كابول|Afghanistan|أفغانستان
Asia/Karachi|Karachi|كراتشي|Pakistan|باكستان
Asia/Karachi|Islamabad|إسلام آباد|Pakistan|باكستان
Asia/Kolkata|New Delhi|نيودلهي|India|الهند
Asia/Kolkata|Mumbai|مومباي|India|الهند
Asia/Kolkata|Bengaluru|بنغالور|India|الهند
Asia/Kathmandu|Kathmandu|كاتماندو|Nepal|نيبال
Asia/Colombo|Colombo|كولومبو|Sri Lanka|سريلانكا
Asia/Dhaka|Dhaka|دكا|Bangladesh|بنغلاديش
Asia/Tashkent|Tashkent|طشقند|Uzbekistan|أوزبكستان
Asia/Bangkok|Bangkok|بانكوك|Thailand|تايلاند
Asia/Ho_Chi_Minh|Ho Chi Minh City|هو تشي منه|Vietnam|فيتنام
Asia/Jakarta|Jakarta|جاكرتا|Indonesia|إندونيسيا
Asia/Kuala_Lumpur|Kuala Lumpur|كوالالمبور|Malaysia|ماليزيا
Asia/Singapore|Singapore|سنغافورة|Singapore|سنغافورة
Asia/Manila|Manila|مانيلا|Philippines|الفلبين
Asia/Hong_Kong|Hong Kong|هونغ كونغ||
Asia/Shanghai|Beijing|بكين|China|الصين
Asia/Shanghai|Shanghai|شنغهاي|China|الصين
Asia/Shanghai|Guangzhou|غوانزو|China|الصين
Asia/Taipei|Taipei|تايبيه||
Asia/Seoul|Seoul|سيول|South Korea|كوريا الجنوبية
Asia/Tokyo|Tokyo|طوكيو|Japan|اليابان
Australia/Perth|Perth|بيرث|Australia|أستراليا
Australia/Adelaide|Adelaide|أديلايد|Australia|أستراليا
Australia/Brisbane|Brisbane|بريسبان|Australia|أستراليا
Australia/Sydney|Sydney|سيدني|Australia|أستراليا
Australia/Melbourne|Melbourne|ملبورن|Australia|أستراليا
Pacific/Auckland|Auckland|أوكلاند|New Zealand|نيوزيلندا
Etc/UTC|UTC|التوقيت العالمي||`.split('\n').map(l => { const [z, en, ar, cen, car] = l.split('|'); return { z, en, ar, cen, car }; });
const AR = document.documentElement.lang === 'ar';
const T = (ar, en) => AR ? ar : en;
const LOC = AR ? 'ar-EG-u-nu-latn-ca-gregory' : 'en-GB';
const $ = (s, r = document) => r.querySelector(s);
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('time.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('time.' + k, JSON.stringify(v)); } catch {} }
};
const fdate = (ms, tz, o) => new Intl.DateTimeFormat(LOC, { timeZone: tz, ...(o || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }).format(ms);
const ftime = (ms, tz) => new Intl.DateTimeFormat(LOC, { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: true }).format(ms);
const cityName = c => AR ? c.ar : c.en;
const country = c => (AR ? c.car : c.cen) || '';
const hereName = () => { const c = CITIES.find(c => c.z === HERE); return c ? cityName(c) : HERE.split('/').pop().replace(/_/g, ' '); };

function num(node, text) {
  if (node.dataset.v === text) return;
  node.dataset.v = text;
  node.replaceChildren(...[...text].map(ch => el('i', { textContent: ch, className: /\d/.test(ch) ? '' : 'c' })));
}
const numEl = (text, cls = '') => { const n = el('span', { className: 'num ' + cls }); num(n, text); return n; };

const SKY = [[5, '#0b1533', '#1f3166'], [7, '#2b2f6b', '#a84d66'], [10, '#1d5f9e', '#3377a8'], [16, '#1565ac', '#2776b6'], [18, '#1f5a94', '#9a5a35'], [20, '#3a2a66', '#a84a45'], [24, '#101a3e', '#27356f']];
const skyAt = h => SKY.find(s => h < s[0]);
const skyCss = h => { const s = skyAt(h); return `linear-gradient(${s[1]},${s[2]})`; };
function paintSky() {
  const d = new Date(), h = d.getHours(), stage = $('.stage'), day = $('.day');
  if (stage) stage.style.setProperty('--sky', skyCss(h));
  if (day) { day.classList.toggle('night', h < 6 || h >= 18); day.firstElementChild.style.left = (h * 60 + d.getMinutes()) / 14.4 + '%'; }
}

let toastT;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = el('div', { className: 'toast' }); t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(T('اتنسخ اللينك', 'Link copied')); }
  catch { prompt(T('انسخ اللينك:', 'Copy the link:'), text); }
}
async function share(title, url) {
  if (navigator.share) { try { await navigator.share({ title, url }); return; } catch (e) { if (e.name === 'AbortError') return; } }
  copy(url);
}

// A worker keeps ticking on time when the tab is in the background.
function ticker(fn, ms) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = fn; w.onerror = () => setInterval(fn, ms);
  } catch { setInterval(fn, ms); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); });
  fn();
}

let ac, ringT, ringStop = 0;
function unlock() { try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); } catch {} }
function beep(n = 3) {
  if (!ac) return;
  for (let i = 0; i < n; i++) {
    const o = ac.createOscillator(), g = ac.createGain(), t = ac.currentTime + i * .22;
    o.frequency.value = 880; o.type = 'triangle';
    g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(.5, t + .01); g.gain.exponentialRampToValueAtTime(.001, t + .18);
    o.connect(g).connect(ac.destination); o.start(t); o.stop(t + .2);
  }
}
function ring() { if (ringT) return; ringStop = Date.now() + 60000; const go = () => { if (Date.now() > ringStop) return hush(); beep(); try { navigator.vibrate?.([200, 100, 200]); } catch {} }; go(); ringT = setInterval(go, 1200); }
function hush() { clearInterval(ringT); ringT = 0; }

let lock;
async function wake(on) {
  try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!on && lock) await lock.release(); } catch {}
}
function fullscreen(stage, btn) {
  const on = () => stage.classList.contains('full');
  const set = v => { stage.classList.toggle('full', v); btn.textContent = v ? T('تصغير', 'Exit full screen') : T('ملء الشاشة', 'Full screen'); };
  btn.onclick = async () => {
    if (on()) { set(false); if (document.fullscreenElement) document.exitFullscreen(); return; }
    set(true); try { await document.documentElement.requestFullscreen?.(); } catch {}
  };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && on()) set(false); });
}

function cityPicker(input, box, onPick) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0652]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const show = () => {
    const q = norm(input.value.trim()); box.replaceChildren(); box.hidden = !q; if (!q) return;
    const score = c => [c.en, c.ar].some(s => norm(s).startsWith(q)) ? 0 : [c.en, c.ar, c.cen, c.car].some(s => s && norm(s).includes(q)) ? 1 : 9;
    const hits = CITIES.map((c, i) => [score(c), i, c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 6);
    if (!hits.length) box.append(el('p', { className: 'note', style: 'margin:0;padding:10px 14px', textContent: T('مالقيناش المدينة دي. جرّب أكبر مدينة قريبة منها.', 'No match. Try the nearest big city.') }));
    for (const [, , c] of hits) box.append(el('button', { type: 'button', textContent: cityName(c) + (country(c) ? T('، ', ', ') + country(c) : ''), onclick: () => { input.value = ''; box.hidden = true; onPick(c); } }));
  };
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('button', box)?.click(); } });
}
function diffText(ms, tz) {
  const m = offsetMin(ms, tz) - offsetMin(ms, HERE);
  if (!m) return T('نفس توقيتك', 'same time as you');
  const a = Math.abs(m), h = Math.floor(a / 60), r = a % 60, n = h + (r ? ':' + pad(r) : '');
  const u = r ? n + ' ساعة' : h === 1 ? 'ساعة' : h === 2 ? 'ساعتين' : n + (h <= 10 ? ' ساعات' : ' ساعة');
  return AR ? (m > 0 ? 'متقدمة عنك ' : 'متأخرة عنك ') + u : n + (n === '1' ? ' hour ' : ' hours ') + (m > 0 ? 'ahead' : 'behind');
}
function dayText(ms, tz) { const d = dayDiff(ms, HERE, tz); return d > 0 ? T('بكرة', 'tomorrow') : d < 0 ? T('امبارح', 'yesterday') : T('النهارده', 'today'); }
function cityRow(c, ms, extra, onRemove) {
  const p = zoneParts(ms, c.z);
  const li = el('li', { className: 'city' }, el('div', {}, el('b', { textContent: cityName(c) }), el('small', { textContent: extra })), numEl(pad(p.hour) + ':' + pad(p.minute)));
  li.style.setProperty('--sky', skyCss(p.hour));
  if (onRemove) { const b = el('button', { className: 'x', type: 'button', textContent: '×', onclick: onRemove }); b.setAttribute('aria-label', T('شيل ', 'Remove ') + cityName(c)); li.append(b); }
  return li;
}
const inputsToMs = (d, t, tz) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number); return y && dd && Number.isFinite(h) ? wallToInstant(y, m, dd, h, mi, tz) : NaN; };

const PAGES = {
  home() {
    const n = $('#clock');
    ticker(() => { const d = new Date(); num(n, pad(d.getHours()) + ':' + pad(d.getMinutes())); $('#date').textContent = fdate(+d, HERE); }, 1000);
    $('#where').textContent = T('بتوقيت ', 'Time zone: ') + (AR ? hereName() : HERE.replace(/_/g, ' '));
  },

  timer() {
    const stage = $('.stage'), big = $('#big'), main = $('#main'), list = $('#more');
    const fresh = (dur, name = '') => ({ id: Date.now() + Math.random(), dur, left: dur, end: 0, rang: false, name });
    let ts = store.get('timers', null);
    if (!Array.isArray(ts) || !ts.length) ts = [fresh(300000)];
    const q = Number(new URLSearchParams(location.hash.slice(1)).get('m'));
    if (q > 0 && q < 1440) { if (!ts[0].end) ts[0] = fresh(q * 60000); else ts.push(fresh(q * 60000)); history.replaceState(null, '', location.pathname); }
    const save = () => store.set('timers', ts);
    const left = t => t.end ? t.end - Date.now() : t.left;
    const label = t => t.rang ? T('وقّف الصوت', 'Stop') : t.end ? T('إيقاف مؤقت', 'Pause') : t.left < t.dur ? T('كمّل', 'Resume') : T('ابدأ', 'Start');
    const quiet = () => { if (!ts.some(t => t.rang)) hush(); };
    function toggle(t) {
      unlock();
      if (t.rang) { t.rang = false; t.left = t.dur; t.end = 0; quiet(); }
      else if (t.end) { t.left = Math.max(0, left(t)); t.end = 0; }
      else if (t.left > 0) t.end = Date.now() + t.left;
      save(); draw();
    }
    function reset(t) { t.rang = false; t.end = 0; t.left = t.dur; quiet(); save(); draw(); }
    function draw() {
      const m = ts[0], txt = clock(left(m));
      num(big, txt); big.classList.toggle('long', txt.length > 5); big.classList.toggle('ringing', m.rang);
      $('#go').textContent = label(m); $('#reset').disabled = !m.end && !m.rang && m.left === m.dur;
      main.textContent = m.rang ? T('الوقت خلص', 'Time is up') : m.name || '';
      const key = ts.slice(1).map(t => t.id + label(t)).join();
      if (list.dataset.k !== key) {
        list.dataset.k = key;
        list.replaceChildren(...ts.slice(1).map(t => {
          const x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { ts = ts.filter(o => o !== t); quiet(); save(); draw(); } }); x.setAttribute('aria-label', T('امسح التايمر', 'Remove timer'));
          return el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: t.name || T('تايمر ', 'Timer ') + clock(t.dur) }), numEl(clock(left(t)))), el('button', { className: 'btn ghost', type: 'button', textContent: label(t), onclick: () => toggle(t) }), x);
        }));
      } else ts.slice(1).forEach((t, i) => { const n = $('.num', list.children[i]); num(n, clock(left(t))); n.classList.toggle('ringing', t.rang); });
      const run = ts.filter(t => t.end || t.rang).sort((a, b) => left(a) - left(b))[0];
      document.title = run ? (run.rang ? T('الوقت خلص', 'Time is up') : clock(left(run))) + ' · ' + T('تايمر', 'Timer') : TITLE;
      wake(!!run);
    }
    const TITLE = document.title;
    $('#go').onclick = () => toggle(ts[0]); $('#reset').onclick = () => reset(ts[0]);
    const read = () => ['#h', '#m', '#s'].reduce((a, k, i) => a + Math.max(0, Math.floor(+$(k).value || 0)) * [3600, 60, 1][i], 0) * 1000;
    const fail = m => { $('#err').textContent = m || ''; $('#err').hidden = !m; };
    const valid = ms => { if (ms < 1000 || ms > 359999000) { fail(T('اكتب مدة من ثانية لحد 99 ساعة.', 'Enter a length from 1 second to 99 hours.')); return false; } fail(); return true; };
    document.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { ts[0] = fresh(b.dataset.min * 60000, ''); quiet(); save(); toggle(ts[0]); stage.scrollIntoView({ block: 'start' }); });
    $('#set').onsubmit = e => {
      e.preventDefault(); const ms = read(); if (!valid(ms)) return;
      const t = fresh(ms, $('#name').value.trim());
      if (e.submitter?.id === 'add') { if (ts.length > 9) return fail(T('عندك 10 تايمرات بالفعل. امسح واحد الأول.', 'You already have 10 timers. Remove one first.')); ts.push(t); } else { ts[0] = t; stage.scrollIntoView({ block: 'start' }); }
      quiet(); save(); toggle(t); $('#name').value = '';
    };
    fullscreen(stage, $('#full'));
    document.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|BUTTON|A|SUMMARY/.test(e.target.tagName)) { e.preventDefault(); toggle(ts[0]); } });
    ticker(() => { let hit = false; for (const t of ts) if (t.end && t.end <= Date.now()) { t.end = 0; t.left = 0; t.rang = true; hit = true; } if (hit) { save(); ring(); } draw(); }, 200);
    // stopwatch
    let sw = store.get('sw', { start: 0, acc: 0, laps: [] });
    const el2 = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
    const f = ms => { const x = Math.floor(ms / 1000); return (x >= 3600 ? Math.floor(x / 3600) + ':' : '') + pad(Math.floor(x / 60) % 60) + ':' + pad(x % 60) + '.' + Math.floor(ms % 1000 / 100); };
    const sdraw = () => { num($('#sw'), f(el2())); $('#sgo').textContent = sw.start ? T('إيقاف', 'Stop') : el2() ? T('كمّل', 'Resume') : T('ابدأ', 'Start'); $('#slap').textContent = sw.start ? T('لفة', 'Lap') : T('من الأول', 'Reset'); $('#slap').disabled = !el2(); };
    const laps = () => $('#laps').replaceChildren(...sw.laps.map((l, i) => el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: T('لفة ', 'Lap ') + (i + 1) })), numEl(f(l - (sw.laps[i - 1] || 0))))).reverse());
    $('#sgo').onclick = () => { if (sw.start) { sw.acc = el2(); sw.start = 0; } else sw.start = Date.now(); store.set('sw', sw); sdraw(); };
    $('#slap').onclick = () => { if (sw.start) sw.laps.push(el2()); else sw = { start: 0, acc: 0, laps: [] }; store.set('sw', sw); laps(); sdraw(); };
    laps(); setInterval(() => { if (sw.start) sdraw(); }, 100); sdraw();
  },

  focus() {
    const def = { f: 25, b: 5, l: 15 };
    let cfg = { ...def, ...store.get('focusCfg', {}) }, st = store.get('focus', null), days = store.get('focusDays', {});
    const len = k => cfg[k] * 60000;
    if (!st || !'fbl'.includes(st.k)) st = { k: 'f', left: len('f'), dur: len('f'), end: 0, n: 0 };
    const names = { f: T('تركيز', 'Focus'), b: T('راحة قصيرة', 'Short break'), l: T('راحة طويلة', 'Long break') };
    const TITLE = document.title, save = () => store.set('focus', st), left = () => st.end ? st.end - Date.now() : st.left;
    const phase = k => { st.k = k; st.dur = st.left = len(k); st.end = 0; };
    let ringing = false;
    function finish(at) {
      if (st.k === 'f') { const k = dayKey(at); days[k] = (days[k] || 0) + Math.round(st.dur / 60000); store.set('focusDays', days); st.n++; phase(st.n % 4 ? 'b' : 'l'); } else phase('f');
      save(); hist();
    }
    function hist() {
      const now = Date.now(), week = [...Array(7)].map((_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return d; }), v = week.map(d => days[dayKey(d)] || 0), max = Math.max(...v, 1);
      $('#today').textContent = v[6]; $('#streak').textContent = streak(days, now); $('#week').textContent = v.reduce((a, b) => a + b, 0);
      $('#bars').replaceChildren(...week.map((d, i) => { const bar = el('i'); bar.style.height = v[i] / max * 70 + '%'; return el('div', {}, String(v[i] || ''), bar, fdate(+d, HERE, { weekday: 'short' })); }));
      $('#bars').setAttribute('aria-label', week.map((d, i) => fdate(+d, HERE, { weekday: 'long' }) + ': ' + v[i]).join(T('، ', ', ')));
    }
    function draw() {
      num($('#big'), clock(left())); $('#big').classList.toggle('long', clock(left()).length > 5); $('#phase').textContent = ringing ? T('خلصت! الجاي: ', 'Done! Next: ') + names[st.k] : names[st.k];
      $('#go').textContent = st.end ? T('إيقاف مؤقت', 'Pause') : st.left < st.dur ? T('كمّل', 'Resume') : T('ابدأ', 'Start');
      [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < (st.k === 'l' ? 4 : st.n % 4)));
      document.title = st.end ? clock(left()) + ' · ' + names[st.k] : TITLE; wake(!!st.end);
    }
    $('#go').onclick = () => { unlock(); hush(); ringing = false; if (st.end) { st.left = Math.max(0, left()); st.end = 0; } else st.end = Date.now() + st.left; save(); draw(); };
    $('#skip').onclick = () => { hush(); ringing = false; phase(st.k === 'f' ? 'b' : 'f'); save(); draw(); };
    for (const k of 'fbl') { const i = $('#c' + k); i.value = cfg[k]; i.onchange = () => { const v = Math.round(+i.value); if (!(v >= 1 && v <= 180)) { i.value = cfg[k]; return toast(T('اكتب رقم من 1 لـ180 دقيقة.', 'Enter 1 to 180 minutes.')); } cfg[k] = v; i.value = v; store.set('focusCfg', cfg); if (st.k === k && !st.end && st.left === st.dur) phase(k); save(); draw(); }; }
    $('#wipe').onclick = () => { if (confirm(T('تمسح كل سجل المذاكرة من الجهاز ده؟', 'Delete all focus history on this device?'))) { days = {}; store.set('focusDays', days); hist(); } };
    fullscreen($('.stage'), $('#full')); hist();
    ticker(() => { if (st.end && st.end <= Date.now()) { finish(st.end); ringing = true; ring(); } draw(); }, 200);
  },

  world() {
    const byName = n => CITIES.find(c => c.en === n);
    let names = store.get('cities', null);
    if (!Array.isArray(names)) names = ['Cairo', 'Riyadh', 'Dubai', 'London', 'New York'];
    let shift = 0;
    const s = $('#shift');
    const draw = () => {
      const now = Date.now() + shift * 60000, p = zoneParts(now, HERE);
      num($('#clock'), pad(p.hour) + ':' + pad(p.minute)); $('#date').textContent = fdate(now, HERE);
      $('#shiftText').textContent = shift ? (shift > 0 ? T('بعد ', 'In ') : T('قبل ', '')) + clock(Math.abs(shift) * 60000).slice(0, -3).replace(/^(\d+)$/, '0:$1') + T(' ساعة من دلوقتي', shift > 0 ? ' hours' : ' hours ago') : T('دلوقتي', 'Now');
      $('#now').hidden = !shift;
      $('#cities').replaceChildren(...names.map(byName).filter(Boolean).map(c => cityRow(c, now, dayText(now, c.z) + T('، ', ', ') + diffText(now, c.z), () => { names = names.filter(n => n !== c.en); store.set('cities', names); draw(); })));
      $('#none').hidden = names.length > 0;
    };
    s.oninput = () => { shift = +s.value; draw(); }; $('#now').onclick = () => { s.value = shift = 0; draw(); };
    cityPicker($('#find'), $('#hits'), c => { if (!names.includes(c.en)) names.push(c.en); store.set('cities', names); draw(); });
    $('#where').textContent = T('توقيتك في ', 'Your time, ') + hereName();
    let last = ''; ticker(() => { const k = new Date().toISOString().slice(0, 16); if (k !== last) { last = k; draw(); } }, 1000);
  },

  countdown() {
    const form = $('#make'), view = $('#view');
    let cur;
    const d0 = new Date(); d0.setDate(d0.getDate() + 30); $('#d').value = dayKey(d0);
    form.onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value || '00:00', HERE); if (!Number.isFinite(ms)) return toast(T('اختار التاريخ الأول.', 'Choose a date first.')); location.hash = makeLink(ms, $('#n').value.trim()); view.scrollIntoView({ block: 'start' }); };
    const tick = () => {
      if (!cur) return; const diff = cur.t - Date.now(), p = split(Math.abs(diff) + (diff > 0 ? 999 : 0));
      num($('#dd'), String(p.d)); num($('#hh'), pad(p.h)); num($('#mm'), pad(p.m)); num($('#ss'), pad(p.s));
      $('#when').textContent = (diff > 0 ? '' : T('فات عليه كل ده. كان ', 'This much time has passed since ')) + fdate(cur.t, HERE) + T('، ', ', ') + ftime(cur.t, HERE);
    };
    const load = () => {
      cur = readLink(location.hash); $('#acts').hidden = $('#units').hidden = !cur;
      $('#name').textContent = cur ? cur.n || T('العد التنازلي', 'Countdown') : T('فاضل كام يوم؟', 'How long until…?');
      if (!cur) $('#when').textContent = T('اكتب المناسبة وميعادها، وابعت اللينك لأي حد.', 'Name the event, set its date, and send the link to anyone.');
      $('#mk').textContent = cur ? T('اعمل واحد جديد', 'Make a new countdown') : T('اعمل العد التنازلي بتاعك', 'Make your countdown'); tick();
    };
    $('#share').onclick = () => share(cur.n || T('عد تنازلي', 'Countdown'), location.href);
    $('#img').onclick = async () => {
      const c = el('canvas', { width: 1080, height: 1080 }), x = c.getContext('2d'), s = skyAt(new Date(cur.t).getHours()), g = x.createLinearGradient(0, 0, 0, 1080);
      await Promise.all([document.fonts.load('600 80px Readex', 'م'), document.fonts.load('600 80px Readex', '1')]).catch(() => {});
      g.addColorStop(0, s[1]); g.addColorStop(1, s[2]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
      x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = AR ? 'rtl' : 'ltr';
      const font = (w, z) => x.font = `${w} ${z}px Readex, Tahoma, sans-serif`;
      font(600, 74); const lines = ['']; for (const w of (cur.n || T('العد التنازلي', 'Countdown')).split(/\s+/)) { const t = (lines.at(-1) + ' ' + w).trim(); if (x.measureText(t).width > 920 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = t; }
      const past = cur.t < Date.now(), p = split(Math.abs(cur.t - Date.now())), days = p.d > 0;
      lines.slice(0, 3).forEach((l, i) => x.fillText(l, 540, 210 + i * 100, 960));
      font(500, 300); x.fillText(String(days ? p.d : p.h), 540, 740);
      font(500, 54); x.fillText((days ? T(p.d > 2 && p.d < 11 ? 'أيام' : 'يوم', p.d === 1 ? 'day' : 'days') : T(p.h > 2 && p.h < 11 ? 'ساعات' : 'ساعة', p.h === 1 ? 'hour' : 'hours')) + (past ? T(' عدّوا', ' ago') : T(' فاضلين', ' to go')), 540, 840);
      font(400, 40); x.fillText(fdate(cur.t, HERE), 540, 930); font(400, 32); x.fillText('mind-egypt.com', 540, 1010);
      c.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: 'countdown.png' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(T('الصورة اتحفظت', 'Image saved')); });
    };
    addEventListener('hashchange', load); load(); ticker(tick, 1000);
  },

  meeting() {
    let zone = CITIES.find(c => c.z === HERE) || { z: HERE, en: hereName(), ar: hereName() }, cur, show = store.get('meet', ['Cairo', 'Riyadh', 'London', 'New York']);
    const d0 = new Date(Date.now() + 864e5); $('#d').value = dayKey(d0);
    const zdraw = () => $('#zone').textContent = cityName(zone); zdraw();
    cityPicker($('#zfind'), $('#zhits'), c => { zone = c; zdraw(); });
    $('#make').onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value, zone.z); if (!Number.isFinite(ms)) return toast(T('اختار التاريخ والساعة الأول.', 'Choose a date and time first.')); location.hash = makeLink(ms, $('#n').value.trim()); $('#view').scrollIntoView({ block: 'start' }); };
    const rows = () => { if (cur) $('#cities').replaceChildren(...show.map(n => CITIES.find(c => c.en === n)).filter(Boolean).map(c => { const h = zoneParts(cur.t, c.z).hour; return cityRow(c, cur.t, fdate(cur.t, c.z, { weekday: 'long', day: 'numeric', month: 'long' }) + (h < 7 || h >= 22 ? T('، وقت نوم', ', night-time') : ''), () => { show = show.filter(n => n !== c.en); store.set('meet', show); rows(); }); })); };
    cityPicker($('#find'), $('#hits'), c => { if (!show.includes(c.en)) show.push(c.en); store.set('meet', show); rows(); });
    const load = () => {
      cur = readLink(location.hash); for (const i of ['#acts', '#table', '#big']) $(i).hidden = !cur;
      $('#name').textContent = cur ? cur.n || T('ميعادنا', 'Our meeting') : T('ميعادنا الساعة كام عندك؟', 'What time is it for you?');
      if (cur) { const p = zoneParts(cur.t, HERE); num($('#big'), pad(p.hour) + ':' + pad(p.minute)); $('#when').textContent = fdate(cur.t, HERE) + T('، بتوقيت ', ', time in ') + hereName(); rows(); }
      else $('#when').textContent = T('حدد الميعاد مرة واحدة، وكل واحد يفتح اللينك يشوفه بتوقيت بلده.', 'Set the time once. Everyone who opens the link sees it in their own time zone.');
      $('#mk').textContent = cur ? T('اعمل ميعاد جديد', 'Set a new meeting') : T('حدد الميعاد', 'Set the time');
    };
    $('#share').onclick = () => share(cur.n || T('ميعادنا', 'Our meeting'), location.href);
    $('#cal').onclick = () => { const a = el('a', { href: URL.createObjectURL(new Blob([ics(cur.n || T('ميعادنا', 'Our meeting'), cur.t, 60, Date.now())], { type: 'text/calendar' })), download: 'meeting.ics' }); a.click(); };
    addEventListener('hashchange', load); load();
  }
};

document.querySelectorAll('a.lang').forEach(a => a.addEventListener('click', () => a.href = a.href.split('#')[0] + location.hash));
paintSky(); setInterval(paintSky, 60000);
PAGES[document.body.dataset.page]?.();
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').catch(() => {});
})();
