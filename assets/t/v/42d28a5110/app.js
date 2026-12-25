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
function ics(title, start, mins, stamp, alarm) {
  const esc = s => s.replace(/\\/g, '\\\\').replace(/\r?\n/g, '\\n').replace(/([,;])/g, '\\$1');
  return ['BEGIN:VCALENDAR', 'VERSION:2.0', 'PRODID:-//Mind//EN', 'BEGIN:VEVENT', 'UID:' + start + '-' + stamp + '@time-tools', 'DTSTAMP:' + icsStamp(stamp), 'DTSTART:' + icsStamp(start), 'DTEND:' + icsStamp(start + mins * 60000), 'SUMMARY:' + esc(title), ...(alarm ? ['BEGIN:VALARM', 'ACTION:DISPLAY', 'DESCRIPTION:' + esc(title), 'TRIGGER:PT0S', 'END:VALARM'] : []), 'END:VEVENT', 'END:VCALENDAR', ''].join('\r\n');
}
function readLink(hash) {
  const q = new URLSearchParams(hash.replace(/^#/, '')), t = Number(q.get('t'));
  if (!q.get('t') || !Number.isFinite(t) || Math.abs(t) > 253402300799) return null;
  return { t: t * 1000, n: (q.get('n') || '').slice(0, 60) };
}
function makeLink(ms, name) { const q = new URLSearchParams({ t: Math.round(ms / 1000) }); if (name) q.set('n', name.slice(0, 60)); return '#' + q; }
// Calendar maths on plain dates (UTC day numbers, so clock changes never matter).
const toDay = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).getUTCDate() === +m[3] ? t / 864e5 : NaN; };
const fromDay = n => new Date(n * 864e5).toISOString().slice(0, 10);
function addMonths(day, k) {
  const d = new Date(day * 864e5), y = d.getUTCFullYear(), m = d.getUTCMonth() + k, last = new Date(Date.UTC(y, m + 1, 0)).getUTCDate();
  return Date.UTC(y, m, Math.min(d.getUTCDate(), last)) / 864e5;
}
function ymd(a, b) {
  let k = 0; const A = new Date(a * 864e5), B = new Date(b * 864e5);
  k = (B.getUTCFullYear() - A.getUTCFullYear()) * 12 + B.getUTCMonth() - A.getUTCMonth();
  if (addMonths(a, k) > b) k--;
  return { y: Math.floor(k / 12), m: k % 12, d: b - addMonths(a, k) };
}
function workdays(a, b, off) { // counts days in [a, b)
  const n = b - a, full = Math.floor(n / 7); let c = full * (7 - off.length);
  for (let i = a + full * 7; i < b; i++) if (!off.includes(new Date(i * 864e5).getUTCDay())) c++;
  return c;
}
function nextBirthday(birth, today) { const y0 = new Date(today * 864e5).getUTCFullYear() - new Date(birth * 864e5).getUTCFullYear(); const t = addMonths(birth, y0 * 12); return t >= today ? t : addMonths(birth, (y0 + 1) * 12); }
function nextAt(h, m, now) { const d = new Date(now); d.setHours(h, m, 0, 0); if (+d <= now) { d.setDate(d.getDate() + 1); d.setHours(h, m, 0, 0); } return +d; }
function planSteps(w, r, n) { const s = [['ready', 10, 1]]; for (let i = 1; i <= n; i++) { s.push(['work', w, i]); if (r && i < n) s.push(['rest', r, i]); } return s; }
const dow = n => new Date(n * 864e5).getUTCDay();
function isoWeek(day) { const th = day - (dow(day) + 6) % 7 + 3, y = new Date(th * 864e5).getUTCFullYear(); return Math.floor((th - Date.UTC(y, 0, 1) / 864e5) / 7) + 1; }
const dayOfYear = n => n - Date.UTC(new Date(n * 864e5).getUTCFullYear(), 0, 1) / 864e5 + 1;
// Rows of 7 day numbers covering a month, starting on weekday `first`.
function monthRows(y, m, first) { const a = Date.UTC(y, m, 1) / 864e5, z = Date.UTC(y, m + 1, 0) / 864e5, rows = []; for (let d = a - (dow(a) - first + 7) % 7; d <= z; d += 7) rows.push([0, 1, 2, 3, 4, 5, 6].map(i => d + i)); return rows; }
// Fair pick: every index 0..n-1 is equally likely (values that would skew the result are thrown away).
function fairIndex(n, rand32) { const lim = Math.floor(4294967296 / n) * n; let v; do v = rand32(); while (v >= lim); return v % n; }
// Day plan: lays items end to end from `at`. Finished items end when they really ended; the running one stretches to now if it is late, so everything after it moves by itself.
function flow(items, at, now) {
  let cur = at, live = -1;
  const out = items.map((it, i) => {
    if (it.done) { const e = Math.max(it.done, 0), s = Math.min(cur, e); cur = e; return { s, e }; }
    if (live < 0) { live = i; const s = cur, due = s + it.min * 60000, e = now >= s ? Math.max(due, now) : due; cur = e; return { s, e, due }; }
    const s = cur, e = s + it.min * 60000; cur = e; return { s, e };
  });
  return { rows: out, live, end: cur };
}

// Plan of a locked-screen track: which clip goes in which 36 ms frame. events: [{ at: ms from now, clip, times }]. Returns [[clip, frames], ...] with 'none' for silence.
const FRAME = 36;
function trackPlan(events, size) {
  const ev = events.filter(e => e.at >= 0).sort((a, b) => a.at - b.at), out = []; let pos = 0;
  ev.forEach((e, i) => {
    const s = Math.max(pos, Math.round(e.at / FRAME)), nx = ev[i + 1] ? Math.round(ev[i + 1].at / FRAME) : Infinity;
    if (s >= nx) return; if (s > pos) out.push(['none', s - pos]); pos = s;
    for (let k = 0; k < e.times && pos < nx; k++) { const n = Math.min(size[e.clip], nx - pos); out.push([e.clip, n]); pos += n; }
  });
  out.push(['none', 28]); return out;
}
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
// The living sky. h is the hour (0-24, may be fractional). Timers pass their own hour, so a timer is one whole day: it starts at sunrise and ends at sunset.
const SKYKEYS = [[0, '0a1230', '1d2c5e', '060b1c'], [4.5, '10193f', '35376f', '0a1026'], [6, '2a3270', 'a5546a', '1a1a3c'], [7.5, '235a98', '9c6054', '16304f'], [10, '1a5fa4', '3478ad', '123a5c'], [14, '155c9f', '2f75ad', '10385a'], [16.5, '1f5a94', '8a5f58', '182f4d'], [18, '33316f', 'ab5145', '1b1a3a'], [19.5, '1d2356', '633f69', '10122c'], [21, '0f1840', '26346c', '080e22'], [24, '0a1230', '1d2c5e', '060b1c']];
const hex = s => [0, 2, 4].map(i => parseInt(s.substr(i, 2), 16));
function skyColors(h) {
  h = Math.min(24, Math.max(0, h)); let i = 0; while (h > SKYKEYS[i + 1][0]) i++;
  const a = SKYKEYS[i], b = SKYKEYS[i + 1], f = (h - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(k => { const p = hex(a[k]), q = hex(b[k]); return `rgb(${p.map((v, j) => Math.round(v + (q[j] - v) * f))})`; });
}
const skyCss = h => { const c = skyColors(h); return `linear-gradient(${c[0]},${c[1]})`; };
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
const STARS = (() => { const r = rnd(77); return [...Array(90)].map(() => [r(), r() ** 1.4, .5 + r() * 1.1, r() * 6.3]); })();
const RIDGES = [[.62, 5, 3], [.4, 9, 11]].map(([h, n, s]) => { const r = rnd(s * 991); return [h, [...Array(n + 1)].map(() => .45 + r() * .55)]; });
function drawSky(cv, h, moving) {
  const w = cv.clientWidth, H = cv.clientHeight; if (!w || !H) return;
  const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(w * d); cv.height = Math.round(H * d); }
  const x = cv.getContext('2d'), c = skyColors(h), land = 74; x.setTransform(d, 0, 0, d, 0, 0);
  const g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, 0, w, H);
  const night = Math.max(0, Math.min(1, h < 12 ? (6.6 - h) / 1.6 : (h - 18) / 1.6));
  if (night) for (const [a, b, r, ph] of STARS) { x.globalAlpha = night * (.35 + .3 * (moving ? Math.sin(Date.now() / 900 + ph) : 0) + .15); x.fillStyle = '#fff'; x.beginPath(); x.arc(a * w, b * (H - land), r, 0, 7); x.fill(); }
  x.globalAlpha = 1;
  // sun from 6 to 18, moon through the night; both rise on the left and set on the right
  const sun = h >= 6 && h <= 18, p = sun ? (h - 6) / 12 : ((h + 6) % 24) / 12, sx = w * (.06 + .88 * p), sy = H - 26 - Math.sin(Math.PI * p) * 62, R = sun ? 13 : 10;
  const glow = x.createRadialGradient(sx, sy, 0, sx, sy, sun ? 120 : 60); glow.addColorStop(0, sun ? 'rgba(255,214,140,.55)' : 'rgba(210,222,255,.35)'); glow.addColorStop(1, 'rgba(255,214,140,0)');
  x.fillStyle = glow; x.fillRect(0, 0, w, H); x.fillStyle = sun ? '#ffe2a0' : '#eef2ff'; x.beginPath();
  if (sun) x.arc(sx, sy, R, 0, 7); else { x.arc(sx, sy, R + 1, 1.05, -1.05); x.arc(sx + 7, sy, 9.6, -1.72, 1.72, true); }
  x.fill();
  RIDGES.forEach(([rh, pts], i) => {
    x.globalAlpha = i ? 1 : .55; x.fillStyle = c[2]; x.beginPath(); x.moveTo(0, H);
    const at = k => [k / (pts.length - 1) * w, H - land * rh * pts[k]]; x.lineTo(...at(0));
    for (let k = 1; k < pts.length; k++) { const [ax, ay] = at(k - 1), [bx, by] = at(k), m = (ax + bx) / 2; x.bezierCurveTo(m, ay, m, by, bx, by); }
    x.lineTo(w, H); x.fill();
  });
  x.globalAlpha = 1;
}
const S = window.STR, LANG = document.documentElement.lang, AR = LANG === 'ar';
const t = (k, x) => S[k].replace('{x}', x);
const LOC = { ar: 'ar-EG-u-nu-latn-ca-gregory', en: 'en-GB', pt: 'pt-BR' }[LANG] || LANG;
const unit = (n, u) => new Intl.NumberFormat(LOC, { style: 'unit', unit: u, unitDisplay: 'long' }).format(n);
const fnum = n => new Intl.NumberFormat(LOC).format(n);
const SEP = AR ? '، ' : ', ';
const $ = (s, r = document) => r.querySelector(s);
const say = (n, v) => { if (n.textContent !== v) n.textContent = v; }; // touching a button's text mid-tap can cancel the tap
const need = i => { i.focus(); toast(S.typeFirst); };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// A phone with an unusual language setting must never stop the page.
const userLoc = (() => { try { return Intl.getCanonicalLocales(navigator.language)[0]; } catch { return LOC; } })();
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('time.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('time.' + k, JSON.stringify(v)); } catch {} }
};
const fdate = (ms, tz, o) => new Intl.DateTimeFormat(LOC, { timeZone: tz, ...(o || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }).format(ms);
const opt = { sound: 's1', vol: 70, h12: new Intl.DateTimeFormat(userLoc, { hour: 'numeric' }).resolvedOptions().hour12 !== false, ...store.get('opt', {}) };
const setOpt = (k, v) => { opt[k] = v; store.set('opt', opt); };
const ftime = (ms, tz) => new Intl.DateTimeFormat(LOC, { timeZone: tz, hour: 'numeric', minute: '2-digit', hourCycle: opt.h12 ? 'h12' : 'h23' }).format(ms);
const cityName = c => AR ? c.ar : (window.NAMES || {})[c.en] || c.en;
const CC = { Egypt: 'EG', 'Saudi Arabia': 'SA', UAE: 'AE', Kuwait: 'KW', Qatar: 'QA', Bahrain: 'BH', Oman: 'OM', Yemen: 'YE', Iraq: 'IQ', Jordan: 'JO', Lebanon: 'LB', Syria: 'SY', Palestine: 'PS', Sudan: 'SD', Libya: 'LY', Tunisia: 'TN', Algeria: 'DZ', Morocco: 'MA', Mauritania: 'MR', Somalia: 'SO', 'United Kingdom': 'GB', Ireland: 'IE', France: 'FR', Germany: 'DE', Netherlands: 'NL', Belgium: 'BE', Switzerland: 'CH', Austria: 'AT', Italy: 'IT', Spain: 'ES', Portugal: 'PT', Greece: 'GR', Turkey: 'TR', Sweden: 'SE', Norway: 'NO', Denmark: 'DK', Finland: 'FI', Poland: 'PL', Czechia: 'CZ', Hungary: 'HU', Romania: 'RO', Ukraine: 'UA', Russia: 'RU', 'United States': 'US', Canada: 'CA', Mexico: 'MX', Colombia: 'CO', Peru: 'PE', Chile: 'CL', Brazil: 'BR', Argentina: 'AR', Nigeria: 'NG', Ghana: 'GH', Senegal: 'SN', Kenya: 'KE', Ethiopia: 'ET', 'South Africa': 'ZA', Iran: 'IR', Afghanistan: 'AF', Pakistan: 'PK', India: 'IN', Nepal: 'NP', 'Sri Lanka': 'LK', Bangladesh: 'BD', Uzbekistan: 'UZ', Thailand: 'TH', Vietnam: 'VN', Indonesia: 'ID', Malaysia: 'MY', Singapore: 'SG', Philippines: 'PH', China: 'CN', 'South Korea': 'KR', Japan: 'JP', Australia: 'AU', 'New Zealand': 'NZ' };
const regions = LANG === 'en' || AR ? null : new Intl.DisplayNames(LOC, { type: 'region' });
const country = c => AR ? c.car : !c.cen ? '' : regions && CC[c.cen] ? regions.of(CC[c.cen]) : c.cen;
const hereName = () => { const c = CITIES.find(c => c.z === HERE); return c ? cityName(c) : HERE.split('/').pop().replace(/_/g, ' '); };

function num(node, text) {
  if (node.dataset.v === text) return;
  node.dataset.v = text;
  const old = [...node.children].map(n => n.textContent), chars = [...text], roll = node.closest('.stage') && !calm && old.length === chars.length;
  node.replaceChildren(...chars.map((ch, i) => { const n = el('i', { textContent: ch, className: /[\d/]/.test(ch) ? '' : 'c' }); if (roll && old[i] !== ch) n.animate([{ transform: 'translateY(-.16em)', opacity: .25 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); return n; }));
}
// Time of day, in the visitor's 12- or 24-hour choice.
function clockOn(node, h, m) {
  const txt = (opt.h12 ? String(h % 12 || 12) : pad(h)) + ':' + pad(m), ap = opt.h12 ? new Intl.DateTimeFormat(LOC, { hour: 'numeric', hourCycle: 'h12', timeZone: 'UTC' }).formatToParts(Date.UTC(2020, 0, 1, h)).find(p => p.type === 'dayPeriod')?.value || (h < 12 ? 'AM' : 'PM') : '';
  if (node.dataset.v === txt + ap) return;
  num(node, txt); node.dataset.v = txt + ap; if (ap) node.append(el('small', { textContent: ap }));
}
const clockEl = (h, m) => { const n = el('span', { className: 'num' }); clockOn(n, h, m); return n; };
const numEl = (text, cls = '') => { const n = el('span', { className: 'num ' + cls }); num(n, text); return n; };

// skyHour is set by timers; otherwise the sky follows the visitor's own clock.
let skyHour = null; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const realHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
function paintSky() { const cv = $('.stage>canvas'); if (cv && !document.hidden) drawSky(cv, skyHour ?? realHour(), !calm); }
const dayOf = part => 6 + 12 * Math.min(1, Math.max(0, part));

let toastT;
function toast(msg) {
  let t = $('.toast'); if (!t) { t = el('div', { className: 'toast' }); t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, 3500);
}
async function copy(text) {
  try { await navigator.clipboard.writeText(text); toast(S.copied); }
  catch { prompt(S.copyIt, text); }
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
const SOUNDS = { s1: ['triangle', [880, 880, 880], .22, .18, 1], s2: ['sine', [1319, 1047], .45, .9, 1.4], s3: ['sine', [523, 659, 784], .28, .4, .7], s4: ['square', [988, 1319, 988, 1319], .14, .12, 1] };
function beep(count) {
  if (!ac) return;
  const [type, notes, gap, len, gain] = SOUNDS[opt.sound] || SOUNDS.s1, v = opt.vol / 100 * .5 * gain;
  if (v <= 0) return;
  notes.slice(0, count).forEach((f, i) => {
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + i * gap;
    o.frequency.value = f; o.type = type;
    g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + .01); g.gain.exponentialRampToValueAtTime(.001, at + len);
    o.connect(g).connect(ac.destination); o.start(at); o.stop(at + len + .02);
  });
}
const buzz = p => { if (navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(p); } catch {} };
function ring() { if (ringT) return; ringStop = Date.now() + 60000; const go = () => { if (Date.now() > ringStop) return hush(); if (!Track.playing) beep(); buzz([200, 100, 200]); }; go(); ringT = setInterval(go, 1500); }
function hush() { clearInterval(ringT); ringT = 0; }

let lock;
async function wake(on) {
  try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!on && lock) await lock.release(); } catch {}
}
function fullscreen(stage, btn) {
  const on = () => stage.classList.contains('full');
  const set = v => { stage.classList.toggle('full', v); btn.textContent = v ? S.unfull : S.full; };
  btn.onclick = async () => {
    if (on()) { set(false); if (document.fullscreenElement) document.exitFullscreen(); return; }
    set(true); try { await document.documentElement.requestFullscreen?.(); } catch {}
  };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && on()) set(false); });
}

function cityPicker(input, box, onPick) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const show = () => {
    const q = norm(input.value.trim()); box.replaceChildren(); box.hidden = !q; if (!q) return;
    const score = c => [c.en, c.ar, cityName(c)].some(s => norm(s).startsWith(q)) ? 0 : [c.en, c.ar, c.cen, c.car, cityName(c), country(c)].some(s => s && norm(s).includes(q)) ? 1 : 9;
    const hits = CITIES.map((c, i) => [score(c), i, c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 6);
    if (!hits.length) box.append(el('p', { className: 'note', style: 'margin:0;padding:10px 14px', textContent: S.noMatch }));
    for (const [, , c] of hits) box.append(el('button', { type: 'button', textContent: cityName(c) + (country(c) ? SEP + country(c) : ''), onclick: () => { input.value = ''; box.hidden = true; onPick(c); } }));
  };
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('button', box)?.click(); } });
}
function diffText(ms, tz) {
  const m = offsetMin(ms, tz) - offsetMin(ms, HERE);
  if (!m) return S.same;
  const h = Math.floor(Math.abs(m) / 60), r = Math.abs(m) % 60;
  return t(m > 0 ? 'ahead' : 'behind', [h && unit(h, 'hour'), r && unit(r, 'minute')].filter(Boolean).join(' '));
}
const dayText = (ms, tz) => new Intl.RelativeTimeFormat(LOC, { numeric: 'auto' }).format(dayDiff(ms, HERE, tz), 'day');
function cityRow(c, ms, extra, onRemove) {
  const p = zoneParts(ms, c.z);
  const li = el('li', { className: 'city' }, el('div', {}, el('b', { textContent: cityName(c) }), el('small', { textContent: extra })), clockEl(p.hour, p.minute));
  li.style.setProperty('--sky', skyCss(p.hour));
  if (onRemove) { const b = el('button', { className: 'x', type: 'button', textContent: '×', onclick: onRemove }); b.setAttribute('aria-label', t('remove', cityName(c))); li.append(b); }
  return li;
}
const inputsToMs = (d, t, tz) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number); return y && dd && Number.isFinite(h) ? wallToInstant(y, m, dd, h, mi, tz) : NaN; };


// Phones freeze a page's code when the screen locks, but they keep playing audio. So a running timer is turned into one audio
// track, made on the phone without a network: silence up to the moment, then the alarm. The phone's own player does the waiting.
const lockKey = document.body.dataset.page, canLock = () => opt['lock_' + lockKey] !== false && !!$('#lock');
const Track = (() => {
  const clips = {}, size = {}; let a, base = 0, url = '', want = null, blocked = false, minute;
  const ready = Promise.all(['s1', 's2', 's3', 's4', 'tick', 'none'].map(async k => { const b = await (await fetch('/assets/t/snd/' + k + '.mp3')).arrayBuffer(); clips[k] = b; size[k] = b.byteLength / 72; })).then(() => { const one = new Uint8Array(clips.none), m = new Uint8Array(72 * 1000); for (let i = 0; i < 1000; i++) m.set(one, i * 72); minute = new Blob([m]); });
  ready.then(() => want && play(), () => {});
  const silence = n => [...Array(Math.floor(n / 1000)).fill(minute), minute.slice(0, n % 1000 * 72)];
  function state() { const n = $('#lockState'); if (!n) return; const on = !!want; n.hidden = !on; say(n, blocked ? S.lockTap : S.lockOn); }
  function play() {
    if (!minute || !want) return; const now = Date.now(), ev = want.events.map(e => ({ ...e, at: e.at - now })).filter(e => e.at > -200 && e.at < 432e5).map(e => ({ ...e, at: Math.max(0, e.at) })); if (!ev.length) return stop();
    const parts = trackPlan(ev, size).flatMap(([k, n]) => k === 'none' ? silence(n) : [n === size[k] ? clips[k] : clips[k].slice(0, n * 72)]);
    if (!a) { a = new Audio(); a.preload = 'auto'; a.onended = () => { want = null; state(); }; a.onplaying = () => { blocked = false; sync(); state(); }; }
    const old = url; url = URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' })); a.src = url; a.volume = opt.vol / 100; base = now; if (old) URL.revokeObjectURL(old);
    a.play().then(() => { blocked = false; media(); state(); }, e => { if (e.name !== 'AbortError') { blocked = true; state(); } });
  }
  // The clock is the truth: after a call or a pause, move the track to where it should be.
  function sync() { const at = (Date.now() - base) / 1000; if (a && want && Math.abs(a.currentTime - at) > .35 && at < (a.duration || 1e9)) a.currentTime = at; }
  function media() { const m = navigator.mediaSession; if (!m || !want) return; try { m.metadata = new MediaMetadata({ title: want.title, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, want.onPause || null); m.setActionHandler('play', want.onPlay || (() => { a.play(); })); } catch {} }
  function stop() { want = null; blocked = false; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } if (url) URL.revokeObjectURL(url); url = ''; state(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && want && a) { sync(); if (a.paused && !a.ended) a.play().catch(() => {}); } });
  addEventListener('click', () => { if (blocked) play(); });
  return {
    get playing() { return !!want && !!a && !a.paused && !blocked; },
    arm(events, title, onPause, onPlay) { if (!canLock() || opt.vol <= 0 || !events.length) return stop(); want = { events, title, onPause, onPlay }; play(); state(); },
    stop
  };
})();
const RING = 40; // the alarm repeats for about a minute
const rangLocked = end => canLock() && Date.now() - end > 65000; // it already rang while the screen was locked
const KEYS = ['opt', 'timers', 'sw', 'focus', 'focusCfg', 'focusDays', 'focusTask', 'alarms', 'workout', 'cities', 'meet', 'weekend', 'habits', 'tasks', 'wheel', 'mix', 'week1', 'lang', 'plan', 'notes', 'draft'];
const arr = (k, ok) => { const v = store.get(k, []); return Array.isArray(v) ? v.filter(ok) : []; };
const getHabits = () => arr('habits', h => h && typeof h.n === 'string' && h.d && typeof h.d === 'object');
const getTasks = () => arr('tasks', x => x && typeof x.n === 'string');
function backupUI() {
  const b = $('#bk'); if (!b) return; const f = $('#rsFile');
  b.onclick = () => {
    const data = {}; for (const k of KEYS) { const v = store.get(k, null); if (v !== null) data[k] = v; }
    const a = el('a', { href: URL.createObjectURL(new Blob([JSON.stringify({ app: 'time-tools', v: 1, data })], { type: 'application/json' })), download: 'time-tools-' + dayKey(Date.now()) + '.json' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000);
  };
  $('#rs').onclick = () => f.click();
  f.onchange = async () => {
    const file = f.files[0]; f.value = ''; if (!file) return; let j;
    try { if (file.size > 2e6) throw 0; j = JSON.parse(await file.text()); if (j.app !== 'time-tools' || !j.data || typeof j.data !== 'object') throw 0; } catch { return toast(S.badFile); }
    if (!confirm(S.restoreQ)) return;
    const list = ['timers', 'alarms', 'cities', 'meet', 'habits', 'tasks', 'wheel', 'notes'];
    for (const k of KEYS) if (Object.hasOwn(j.data, k) && list.includes(k) === Array.isArray(j.data[k])) store.set(k, j.data[k]);
    location.reload();
  };
}
const getNotes = () => arr('notes', n => n && typeof n.n === 'string');
// Today's plan. A plan from an earlier day keeps only what was not finished.
const todayPlan = () => { const p = store.get('plan', null), d = dayKey(Date.now()), items = p && Array.isArray(p.items) ? p.items.filter(i => i && typeof i.n === 'string' && i.min > 0) : []; return p && p.d === d && Number.isFinite(p.at) ? { d, at: p.at, items } : { d, at: Math.ceil(Date.now() / 300000) * 300000, items: items.filter(i => !i.done) }; };
const keepData = () => navigator.storage?.persist?.().catch(() => {});
const xBtn = (name, fn) => { const x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: fn }); x.setAttribute('aria-label', t('remove', name)); return x; };

// ---- sounds: made with the Web Audio API, no files
const NOISES = ['rain', 'waves', 'wind', 'fire', 'white', 'brown']; const nCap = k => 'n' + k[0].toUpperCase() + k.slice(1);
function noiseBuffer(c, kind) {
  const sec = 10, r = c.sampleRate, n = sec * r, fade = r, b = c.createBuffer(1, n, r), out = b.getChannelData(0), src = new Float32Array(n + fade); let last = 0, p0 = 0, p1 = 0, p2 = 0;
  for (let i = 0; i < src.length; i++) {
    const w = Math.random() * 2 - 1;
    if (kind === 'white') src[i] = w * .32;
    else if (kind === 'pink') { p0 = .99765 * p0 + w * .099046; p1 = .963 * p1 + w * .2965164; p2 = .57 * p2 + w * 1.0526913; src[i] = (p0 + p1 + p2 + w * .1848) * .09; }
    else { last = (last + .02 * w) / 1.02; src[i] = last * 3.2; }
  }
  if (kind === 'crackle') { src.fill(0); for (let k = 0; k < sec * 9; k++) { const at = Math.floor(Math.random() * (n - 3000)) + fade, a = .15 + Math.random() ** 3 * .85, len = 60 + Math.random() * 900; for (let i = 0; i < len; i++) src[at + i] += (Math.random() * 2 - 1) * a * Math.exp(-i / len * 5); } }
  // cross-fade the end into the start, so the loop has no click
  for (let i = 0; i < n; i++) out[i] = i < fade ? src[i] * Math.sqrt(i / fade) + src[n + i] * Math.sqrt(1 - i / fade) : src[i];
  return b;
}
// Builds one sound into `master` of context c (the live one, or an offline one that renders to a file).
function makeNoise(c, k, master) {
  const g = c.createGain(); g.gain.value = 0; g.connect(master);
  const loop = (kind, ...chain) => { const s = c.createBufferSource(); s.buffer = noiseBuffer(c, kind); s.loop = true; let n = s; for (const x of chain) { n.connect(x); n = x; } n.connect(g); s.start(); };
  const filt = (type, f, q = .7) => { const x = c.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
  const lfo = (param, hz, amount) => { const o = c.createOscillator(), a = c.createGain(); o.frequency.value = hz; a.gain.value = amount; o.connect(a).connect(param); o.start(); };
  const gain = v => { const x = c.createGain(); x.gain.value = v; return x; };
  if (k === 'white') loop('white'); else if (k === 'brown') loop('brown');
  else if (k === 'rain') { loop('pink', filt('highpass', 700), gain(1.5)); loop('white', filt('bandpass', 6500, .5), gain(.35)); }
  else if (k === 'waves') { const a = gain(.55), f = filt('lowpass', 700); lfo(a.gain, .09, .42); lfo(f.frequency, .09, 420); loop('pink', f, a, gain(2.2)); }
  else if (k === 'wind') { const f = filt('bandpass', 420, 2.2), a = gain(.8); lfo(f.frequency, .07, 190); lfo(f.frequency, .19, 70); lfo(a.gain, .11, .4); loop('pink', f, a, gain(3.4)); }
  else { loop('brown', filt('lowpass', 420), gain(.8)); loop('crackle', filt('highpass', 900), gain(.9)); }
  return g;
}
const limiter = c => { const l = c.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 16; l.knee.value = 6; l.attack.value = .002; return l; };
const MIXRATE = 22050, LOOP = 40, SEAM = 8;
async function renderMix(vol) {
  const c = new OfflineAudioContext(1, (LOOP + SEAM) * MIXRATE, MIXRATE), m = c.createGain(); m.gain.value = .8; m.connect(limiter(c)).connect(c.destination);
  for (const k of NOISES) if (vol[k] > 0) makeNoise(c, k, m).gain.value = vol[k] ** 2;
  const d = (await c.startRendering()).getChannelData(0), n = LOOP * MIXRATE, f = SEAM * MIXRATE, out = new Int16Array(n);
  for (let i = 0; i < n; i++) { const v = i < f ? d[i] * Math.sqrt(i / f) + d[n + i] * Math.sqrt(1 - i / f) : d[i]; out[i] = Math.max(-1, Math.min(1, v)) * 32767; }
  return new Blob([out]);
}
function wavOf(pcm, secs) {
  const bytes = Math.floor(secs * MIXRATE) * 2, h = new DataView(new ArrayBuffer(44)), str = (o, x) => [...x].forEach((ch, i) => h.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); h.setUint32(4, 36 + bytes, true); str(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, 1, true); h.setUint32(24, MIXRATE, true); h.setUint32(28, MIXRATE * 2, true); h.setUint16(32, 2, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, bytes, true);
  const full = Math.floor(bytes / pcm.size); return new Blob([h.buffer, ...Array(full).fill(pcm), pcm.slice(0, bytes % pcm.size)], { type: 'audio/wav' });
}
function mixer() {
  const nodes = {}; let master, on = false, file, url = '', job = 0, timer, until = 0;
  const live = v => master?.gain.setTargetAtTime(v, ac.currentTime, .25), locks = () => opt['lock_' + lockKey] !== false;
  const drop = () => { clearTimeout(timer); job++; if (file) file.pause(); };
  // hand over from the live mix to the rendered file
  const settle = () => {
    drop(); if (!on || !locks()) return; const id = job;
    timer = setTimeout(async () => {
      const v = Object.fromEntries(NOISES.map(k => [k, Math.min(100, Math.max(0, +api.vol[k] || 0)) / 100])); if (!Object.values(v).some(Boolean)) return;
      let pcm; try { pcm = await renderMix(v); } catch { return; } if (id !== job || !on) return;
      const secs = until ? Math.max(1, (until - Date.now()) / 1000) : 1800; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(wavOf(pcm, secs));
      file.loop = !until; file.src = url; try { await file.play(); if (id !== job || !on) { file.pause(); return; } live(0); api.locked = true; api.onlock?.(); media(); } catch { /* stays on the live mix */ }
    }, 700);
  };
  const media = () => { const m = navigator.mediaSession; if (!m || Track.playing) return; try { m.metadata = new MediaMetadata({ title: S.tabSounds, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, () => { api.stop(); api.onlock?.(); }); } catch {} };
  const api = {
    get on() { return on; }, locked: false, vol: { rain: 60, waves: 0, wind: 0, fire: 0, white: 0, brown: 0, ...store.get('mix', {}) },
    set(k, v) { api.vol[k] = v; store.set('mix', api.vol); if (on) { api.apply(k); live(.8); api.locked = false; settle(); } },
    apply(k) { const v = Math.min(100, Math.max(0, +api.vol[k] || 0)) / 100; if (v && !nodes[k]) nodes[k] = makeNoise(ac, k, master); nodes[k]?.gain.setTargetAtTime(v * v, ac.currentTime, .15); },
    until(t) { until = t; if (on) { live(.8); settle(); } },
    start() {
      unlock(); if (!ac) return; if (!master) { master = ac.createGain(); master.gain.value = 0; master.connect(limiter(ac)).connect(ac.destination); }
      // the player is started inside the tap, because phones only allow that; the real file follows
      if (!file) { file = new Audio(); file.onended = () => { if (until) { api.stop(); api.onlock?.(); } }; }
      if (locks()) { file.src = '/assets/t/snd/none.mp3'; file.loop = true; file.play().catch(() => {}); }
      on = true; NOISES.forEach(api.apply); live(.8); const id = job; setTimeout(() => id === job && settle(), 0);
    },
    settle, stop(slow) { if (!on) return; on = false; api.locked = false; drop(); master.gain.setTargetAtTime(0, ac.currentTime, slow ? 3 : .15); }
  };
  return api;
}
function mixUI(onChange = () => {}) {
  const box = $('#mix'); if (!box) return; const m = mixer(), sl = $('#sleep'); let until = 0;
  box.replaceChildren(...NOISES.map(k => { const i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: m.vol[k] }); i.oninput = () => { m.set(k, +i.value); onChange(m, until); }; return el('label', {}, S[nCap(k)], i); }));
  const draw = () => { $('#mixGo').textContent = m.on ? S.stop : S.play; onChange(m, until); };
  const arm = () => { until = m.on && +sl.value ? Date.now() + sl.value * 60000 : 0; m.until(until); }; m.onlock = () => { if (!m.on) until = 0; draw(); };
  addEventListener('lockchange', () => { if (m.on) { m.stop(); m.start(); m.until(until); draw(); } });
  $('#mixGo').onclick = () => { m.on ? m.stop() : m.start(); arm(); draw(); }; sl.onchange = () => { arm(); draw(); };
  setInterval(() => { if (until && Date.now() >= until) { until = 0; m.stop(true); draw(); } }, 1000); draw(); return m;
}

const MORE = {
  day() {
    let p = todayPlan(), rang = 0; const save = () => store.set('plan', p), hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    const put = (n, min) => { if (p.items.length > 39) { toast(S.max); return false; } if (!p.items.length) p.at = Math.floor(Date.now() / 60000) * 60000; else if (p.items.every(i => i.done)) p.items.at(-1).done = Math.max(p.items.at(-1).done, Date.now()); p.items.push({ id: Date.now() + Math.random(), n, min }); return true; };
    let key = '';
    function draw() {
      const now = Date.now(), f = flow(p.items, p.at, now), it = p.items[f.live], row = f.rows[f.live], big = $('#big');
      $('#acts').hidden = !it; $('#extra').hidden = !p.items.length; big.hidden = !it;
      if (it) {
        const wait = now < row.s, over = now > row.due, c = clock(wait ? row.s - now : over ? now - row.due : row.due - now);
        num(big, (over ? '+' : '') + c); big.classList.toggle('long', c.length > 4); say($('#name0'), it.n); say($('#main'), wait ? t('startsIn', ftime(row.s, HERE)) : over ? S.late : t('until', ftime(row.due, HERE)));
        skyHour = wait ? null : dayOf((now - row.s) / (row.due - row.s)); if (over && rang !== it.id) { rang = it.id; if (now - row.due < 60000) { beep(); buzz([200, 100, 200]); } } setTitle(!wait && (over ? '+' : '') + c, it.n, BASE);
      } else { say($('#name0'), S.tabDay); say($('#main'), p.items.length ? S.allDone : S.dayIdle); skyHour = p.items.length ? 18.6 : null; setTitle('', '', BASE); }
      say($('#end'), it ? t('endAt', ftime(f.end, HERE)) : ''); if (document.activeElement !== $('#at')) $('#at').value = hm(p.at);
      const k = JSON.stringify([p.items.map((i, x) => [i.id, i.done, i.min, ftime(f.rows[x].s, HERE), ftime(f.rows[x].e, HERE)]), f.live]); if (k === key) return; key = k;
      $('#list').replaceChildren(...p.items.map((i, x) => {
        const cb = el('input', { type: 'checkbox', checked: !!i.done, onchange: () => { if (cb.checked) i.done = Math.max(Date.now(), 1); else delete i.done; save(); draw(); } }); cb.setAttribute('aria-label', i.n);
        const prev = p.items[x - 1], up = el('button', { className: 'x', type: 'button', textContent: '↑', hidden: !!i.done || !prev || !!prev.done, onclick: () => { p.items.splice(x - 1, 2, i, prev); save(); draw(); } }); up.setAttribute('aria-label', S.up + SEP + i.n);
        return el('li', { className: 'slot' + (i.done ? ' done' : '') + (x === f.live ? ' live' : '') }, cb, el('div', {}, el('small', { textContent: ftime(f.rows[x].s, HERE) + ' – ' + ftime(f.rows[x].e, HERE) }), el('b', { textContent: i.n })), up, xBtn(i.n, () => { p.items = p.items.filter(o => o !== i); save(); draw(); }));
      }));
    }
    let min = 30; const mark = () => document.querySelectorAll('[data-len]').forEach(b => b.setAttribute('aria-pressed', +b.dataset.len === min));
    document.querySelectorAll('[data-len]').forEach(b => b.onclick = () => { min = +b.dataset.len; $('#len').value = min; mark(); }); $('#len').oninput = () => { min = Math.round(+$('#len').value); mark(); }; mark();
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return need($('#name')); if (!(min >= 1 && min <= 720)) { $('#len').focus(); return toast('1–720'); } if (put(n, min)) { $('#name').value = ''; $('#name').focus(); save(); keepData(); draw(); } };
    $('#done').onclick = () => { const f = flow(p.items, p.at, Date.now()), it = p.items[f.live]; if (!it) return; if (Date.now() < f.rows[f.live].s) p.at = Math.min(p.at, Date.now()); it.done = Date.now(); buzz(40); save(); draw(); };
    $('#more10').onclick = () => { const f = flow(p.items, p.at, Date.now()), it = p.items[f.live]; if (!it) return; it.min = Math.min(720, Math.max(it.min, Math.ceil((Date.now() - f.rows[f.live].s) / 60000)) + 10); rang = 0; save(); draw(); };
    $('#brk').onclick = () => { if (!p.items.length) return need($('#name')); const f = flow(p.items, p.at, Date.now()); if (p.items.length > 39) return toast(S.max); if (f.live < 0) put(S.brk, 10); else p.items.splice(f.live + 1, 0, { id: Date.now() + Math.random(), n: S.brk, min: 10 }); save(); draw(); };
    $('#imp').onclick = () => { const have = new Set(p.items.map(i => i.n)), ts = getTasks().filter(x => !x.done && !have.has(x.n)); if (!ts.length) return toast(S.noUndone); for (const x of ts) if (!put(x.n, 30)) break; save(); draw(); };
    $('#at').onchange = e => { const [h, m] = e.target.value.split(':').map(Number); if (!Number.isFinite(h)) return; const d = new Date(); d.setHours(h, m, 0, 0); p.at = +d; save(); e.target.blur(); draw(); };
    $('#fresh').onclick = () => { if (confirm(S.clearDayQ)) { p = { d: dayKey(Date.now()), at: Date.now(), items: [] }; save(); draw(); } };
    fullscreen($('.stage'), $('#full'));
    ticker(() => { if (p.d !== dayKey(Date.now()) && !p.items.some(i => !i.done)) { p = todayPlan(); save(); } draw(); }, 500);
  },

  notes() {
    let ns = getNotes(), editing = null; const save = () => store.set('notes', ns), box = $('#txt'), at = $('#when'), q = $('#q');
    const local = ms => dayKey(ms) + 'T' + pad(new Date(ms).getHours()) + ':' + pad(new Date(ms).getMinutes());
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    const cal = n => { const a = el('a', { href: URL.createObjectURL(new Blob([ics(n.n.replace(/\s+/g, ' ').slice(0, 120), n.at, 15, Date.now(), true)], { type: 'text/calendar' })), download: 'reminder.ics' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 60000); };
    box.value = store.get('draft', ''); if (typeof box.value !== 'string') box.value = '';
    box.oninput = () => store.set('draft', box.value);
    const next = (h, plus) => { const d = new Date(); d.setDate(d.getDate() + plus); d.setHours(h, 0, 0, 0); if (+d <= Date.now()) d.setDate(d.getDate() + 1); return +d; };
    $('#c1').onclick = () => at.value = local(Date.now() + 36e5); $('#c2').onclick = () => at.value = local(next(20, 0)); $('#c3').onclick = () => at.value = local(next(9, 1));
    let shown = '';
    function draw() {
      const now = Date.now(), k = norm(q.value.trim()), hit = ns.filter(n => !k || norm(n.n).includes(k)), due = n => n.at && n.at <= now;
      num($('#big'), String(ns.length)); $('#big').hidden = !ns.length; say($('#main'), ns.length ? S.nNotes : S.noNotes); $('#find').hidden = ns.length < 4 && !k; $('#none').hidden = !k || hit.length > 0;
      const rank = n => n.at ? (n.at <= now ? 0 : 1) : 2; hit.sort((a, b) => rank(a) - rank(b) || (a.at && b.at ? a.at - b.at : b.id - a.id));
      const key = JSON.stringify([hit, hit.map(due), dayKey(now)]); if (key === shown) return; shown = key;
      $('#list').replaceChildren(...hit.map(n => el('li', { className: 'noteitem' + (due(n) ? ' due' : '') }, el('p', { textContent: n.n }), n.at ? el('small', { textContent: (due(n) ? S.overdue + ' · ' : '') + fdate(n.at, HERE, { weekday: 'long', day: 'numeric', month: 'long' }) + SEP + ftime(n.at, HERE) }) : '',
        el('div', { className: 'row' }, ...(n.at && !due(n) ? [el('button', { className: 'btn ghost', type: 'button', textContent: S.toPhone, onclick: () => cal(n) })] : []), el('button', { className: 'btn ghost', type: 'button', textContent: S.edit, onclick: () => { editing = n; box.value = n.n; at.value = n.at ? local(n.at) : ''; box.scrollIntoView({ block: 'center' }); box.focus(); } }),
          xBtn(n.n.slice(0, 40), () => { const i = ns.indexOf(n); ns.splice(i, 1); if (editing === n) editing = null; save(); draw(); toast(S.deleted); const b = el('button', { className: 'undo', type: 'button', textContent: S.undo, onclick: () => { ns.splice(i, 0, n); save(); draw(); $('.toast').hidden = true; } }); $('.toast').append(' ', b); })))));
    }
    $('#set').onsubmit = e => {
      e.preventDefault(); const n = box.value.trim().slice(0, 4000); if (!n) return need(box); const w = at.value ? +new Date(at.value) : 0; if (at.value && !Number.isFinite(w)) return toast(S.pickDate);
      if (editing && ns.includes(editing)) { editing.n = n; if (w) editing.at = w; else delete editing.at; } else { if (ns.length > 499) return toast(S.max); ns.push({ id: Date.now(), n, ...(w ? { at: w } : {}) }); }
      editing = null; box.value = at.value = q.value = ''; store.set('draft', ''); save(); keepData(); draw();
    };
    q.oninput = draw; ticker(draw, 5000);
  },

  sounds() {
    let state; const show = () => { const [m, until] = state, c = until ? clock(until - Date.now()) : ''; num($('#big'), c); $('#big').hidden = !c; { const n = $('#lockState'); n.hidden = !m.locked; say(n, S.lockOn); } say($('#main'), NOISES.filter(k => +m.vol[k] > 0).map(k => S[nCap(k)]).join(' + ') || S.mix); setTitle(m.on && S[nCap(NOISES.find(k => +m.vol[k] > 0) || 'rain')], S.tabSounds, BASE); };
    mixUI((m, until) => { state = [m, until]; show(); }); setInterval(() => state && show(), 1000); fullscreen($('.stage'), $('#full'));
  },

  habits() {
    let hs = getHabits(); const save = () => store.set('habits', hs), today = () => dayKey(Date.now());
    function draw() {
      const k = today(), done = hs.filter(h => h.d[k]).length, days = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = new Date(); d.setDate(d.getDate() - i); return d; });
      num($('#big'), done + '/' + hs.length); $('#big').hidden = !hs.length; say($('#main'), !hs.length ? S.noHabits : done === hs.length ? S.allDone : S.doneToday); skyHour = hs.length ? dayOf(done / hs.length) : null;
      $('#list').replaceChildren(...hs.map(h => {
        const n = streak(h.d, Date.now());
        return el('li', { className: 'habit' }, el('div', { className: 'row' }, el('b', { textContent: h.n }), el('span', { className: 'note', textContent: n ? unit(n, 'day') + (n > 1 ? ' ' + S.dStreak.replace(/^\S+\s/, '') : '') : '' }), xBtn(h.n, () => { if (confirm(t('delQ', h.n))) { hs = hs.filter(o => o !== h); save(); draw(); } })),
          el('div', { className: 'week' }, ...days.map(d => { const dk = dayKey(+d), b = el('button', { type: 'button', onclick: () => { if (h.d[dk]) delete h.d[dk]; else { h.d[dk] = 1; buzz(30); } save(); draw(); [...$('#list').children][hs.indexOf(h)]?.querySelectorAll('.week button')[days.indexOf(d)]?.focus({ preventScroll: true }); } }, el('small', { textContent: fdate(+d, HERE, { weekday: 'short' }) }), el('i', { textContent: h.d[dk] ? '✓' : d.getDate() })); b.setAttribute('aria-pressed', !!h.d[dk]); b.setAttribute('aria-label', h.n + SEP + fdate(+d, HERE)); return b; })));
      }));
    }
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return need($('#name')); if (hs.length > 19) return toast(S.max); hs.push({ id: Date.now(), n, d: {} }); $('#name').value = ''; save(); keepData(); draw(); };
    draw(); let k = today(); ticker(() => { if (today() !== k) { k = today(); draw(); } }, 5000);
  },

  tasks() {
    let xs = getTasks(); const save = () => store.set('tasks', xs), base = document.querySelector('link[rel=canonical]').href.replace(/^https?:\/\/[^/]+/, '').replace(/tasks\/$/, '');
    function draw() {
      const done = xs.filter(x => x.done).length; num($('#big'), done + '/' + xs.length); $('#big').hidden = !xs.length; say($('#main'), !xs.length ? S.noTasks : done === xs.length ? S.allDone : S.doneToday); skyHour = xs.length ? dayOf(done / xs.length) : null; $('#clear').hidden = !done;
      $('#list').replaceChildren(...[...xs].sort((a, b) => !!a.done - !!b.done).map(x => {
        const cb = el('input', { type: 'checkbox', checked: !!x.done, onchange: () => { x.done = cb.checked; save(); draw(); } }); cb.setAttribute('aria-label', x.n);
        const go = el('button', { className: 'btn ghost', type: 'button', textContent: S.focusOn, hidden: !!x.done, onclick: () => { store.set('focusTask', x.n.slice(0, 80)); location.href = base + 'focus/'; } });
        return el('li', { className: 't-item' + (x.done ? ' done' : '') }, cb, el('div', {}, el('b', { textContent: x.n })), go, xBtn(x.n, () => { xs = xs.filter(o => o !== x); save(); draw(); }));
      }));
    }
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return need($('#name')); if (xs.length > 99) return toast(S.max); xs.push({ id: Date.now(), n, done: false }); $('#name').value = ''; save(); keepData(); draw(); };
    $('#clear').onclick = () => { xs = xs.filter(x => !x.done); save(); draw(); }; draw();
  },

  wheel() {
    const ta = $('#names'), cv = $('#wheel'), drop = $('#drop'), parse = v => v.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean).slice(0, 60);
    const linked = new URLSearchParams(location.hash.slice(1)).get('w'); let list = linked ? parse(linked) : arr('wheel', x => typeof x === 'string'), rot = 0, busy = false;
    if (list.length < 2) list = [1, 2, 3, 4, 5, 6].map(i => S.opt1 + ' ' + i); ta.value = list.join('\n');
    const hues = ['#1d5fa6', '#7a3f78', '#0f7173', '#b04a3c', '#3b3f8f', '#8a5a1c', '#2c6e49', '#94355f'];
    function draw() {
      const s = cv.clientWidth, d = Math.min(2, devicePixelRatio || 1); if (!s) return; cv.width = cv.height = s * d; const x = cv.getContext('2d'), R = s / 2, a = 2 * Math.PI / list.length; x.setTransform(d, 0, 0, d, R * d, R * d); x.rotate(rot);
      list.forEach((n, i) => {
        x.fillStyle = hues[i % hues.length === 0 && i === list.length - 1 && i ? 4 : i % hues.length]; x.beginPath(); x.moveTo(0, 0); x.arc(0, 0, R - 3, i * a, (i + 1) * a); x.fill(); x.strokeStyle = '#ffffff59'; x.stroke();
        x.save(); x.rotate((i + .5) * a); x.fillStyle = '#fff'; let z = Math.max(9, Math.min(20, R * a * .62)); x.font = `500 ${z}px Readex, Tahoma, sans-serif`; x.textAlign = 'right'; x.textBaseline = 'middle'; x.direction = 'ltr'; let w = n; while (x.measureText(w).width > R * .68 && w.length > 2) w = w.slice(0, -2) + '…'; x.fillText(w, R - 14, 0); x.restore();
      });
      x.fillStyle = '#fff'; x.beginPath(); x.arc(0, 0, R * .1, 0, 7); x.fill();
    }
    const rand = () => crypto.getRandomValues(new Uint32Array(1))[0];
    $('#go').onclick = () => {
      if (busy) return; if (list.length < 2) return toast(S.need2); unlock(); busy = true; $('#go').disabled = true; say($('#main'), '…');
      const win = fairIndex(list.length, rand), a = 2 * Math.PI / list.length, from = rot % (2 * Math.PI), jitter = (rand() / 4294967296 - .5) * .7 * a;
      const to = -Math.PI / 2 - (win + .5) * a + jitter; let turn = (to - from) % (2 * Math.PI); if (turn < 0) turn += 2 * Math.PI; turn += calm ? 0 : 12 * Math.PI; const t0 = performance.now(), T = calm ? 1 : 4200; let seg = -1;
      const step = now => {
        const p = Math.min(1, (now - t0) / T); rot = from + turn * (1 - (1 - p) ** 3.4); draw(); const s = Math.floor(rot / a); if (s !== seg && p < .97) { seg = s; if (!calm && ac && opt.vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1500; g.gain.setValueAtTime(opt.vol / 2500, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .03); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .04); } }
        if (p < 1) return requestAnimationFrame(step);
        busy = false; $('#go').disabled = false; say($('#main'), list[win]); beep(3); buzz(80);
        if (drop.checked && list.length > 2) setTimeout(() => { if (busy) return; list.splice(win, 1); ta.value = list.join('\n'); store.set('wheel', list); draw(); }, 1200);
      };
      requestAnimationFrame(step);
    };
    ta.oninput = () => { if (busy) return; list = parse(ta.value); store.set('wheel', list); if (list.length) draw(); };
    $('#share').onclick = () => share(S.tabWheel, location.href.split('#')[0] + '#' + new URLSearchParams({ w: list.join('\n') }));
    addEventListener('resize', draw); document.fonts.ready.then(draw); draw(); fullscreen($('.stage'), $('#full'));
  },

  calendar() {
    const today = toDay(dayKey(Date.now())), D = n => new Date(n * 864e5), f = (n, o) => new Intl.DateTimeFormat(LOC, { timeZone: 'UTC', ...o }).format(n * 864e5), long = { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' };
    const ws = $('#ws'); ws.value = store.get('week1', { ar: 6, en: 1, pt: 0, id: 0 }[LANG] ?? 1); if (!ws.value) ws.value = 1;
    let y = D(today).getUTCFullYear(), m = D(today).getUTCMonth(), view = 'm', sel = today; const base = document.querySelector('link[rel=canonical]').href.replace(/^https?:\/\/[^/]+/, '').replace(/calendar\/$/, '');
    num($('#big'), String(D(today).getUTCDate())); say($('#main'), f(today, long)); $('#sub').textContent = t('weekN', isoWeek(today)) + ' · ' + t('dayN', dayOfYear(today));
    const table = (yy, mm, small) => {
      const first = +ws.value, rows = monthRows(yy, mm, first), tb = el('table', { className: 'cal' + (small ? ' small' : '') }); if (small) tb.append(el('caption', { textContent: f(Date.UTC(yy, mm, 1) / 864e5, { month: 'long' }) }));
      tb.append(el('tr', {}, el('th', { textContent: '' }), ...rows[0].map(n => el('th', { textContent: f(n, { weekday: small ? 'narrow' : 'short' }) }))));
      for (const r of rows) tb.append(el('tr', {}, el('td', { className: 'wk', textContent: isoWeek(r.find(n => dow(n) === 4)) }), ...r.map(n => {
        if (D(n).getUTCMonth() !== mm) return el('td'); const txt = String(D(n).getUTCDate()), cls = (n === today ? 'now ' : '') + (n === sel && !small ? 'sel' : '');
        if (small) return el('td', { className: cls, textContent: txt }); const b = el('button', { type: 'button', className: cls, textContent: txt, onclick: () => { sel = n; draw(); $('.cal .sel')?.focus({ preventScroll: true }); } }); b.setAttribute('aria-label', f(n, long)); return el('td', {}, b);
      })));
      return tb;
    };
    function draw() {
      $('#title').textContent = view === 'm' ? f(Date.UTC(y, m, 1) / 864e5, { month: 'long', year: 'numeric' }) : String(y); $('#grid').className = view === 'm' ? '' : 'year'; $('#grid').replaceChildren(...(view === 'm' ? [table(y, m)] : [...Array(12)].map((_, i) => table(y, i, true))));
      for (const v of 'my') $('#v' + v).setAttribute('aria-pressed', v === view); $('#info').hidden = view !== 'm';
      const diff = sel - today; $('#selText').textContent = f(sel, long); $('#selMore').textContent = [t('weekN', isoWeek(sel)), t('dayN', dayOfYear(sel)), diff ? t(diff > 0 ? 'left' : 'passed', unit(Math.abs(diff), 'day')) : S.goToday].join(' · ');
      $('#cd').hidden = diff <= 0; const d = D(sel); $('#cd').href = base + 'countdown/' + makeLink(wallToInstant(d.getUTCFullYear(), d.getUTCMonth() + 1, d.getUTCDate(), 0, 0, HERE), '');
    }
    const move = k => { if (view === 'm') { m += k; if (m < 0) { m = 11; y--; } if (m > 11) { m = 0; y++; } } else y += k; y = Math.min(2200, Math.max(1900, y)); draw(); };
    $('#prev').onclick = () => move(-1); $('#next').onclick = () => move(1); $('#today').onclick = () => { y = D(today).getUTCFullYear(); m = D(today).getUTCMonth(); sel = today; draw(); };
    $('#vm').onclick = () => { view = 'm'; draw(); }; $('#vy').onclick = () => { view = 'y'; draw(); }; ws.onchange = () => { store.set('week1', +ws.value); draw(); }; $('#print').onclick = () => print(); draw();
  }
};
// Draws a 1080x1080 picture and downloads it.
async function saveCard(file, hour, title, big, sub, foot) {
  const c = el('canvas', { width: 1080, height: 1080 }), x = c.getContext('2d'), s = ['', ...skyColors(hour)], g = x.createLinearGradient(0, 0, 0, 1080);
  await Promise.all(['م', '1', 'ş'].map(ch => document.fonts.load('600 80px Readex', ch))).catch(() => {});
  g.addColorStop(0, s[1]); g.addColorStop(1, s[2]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = AR ? 'rtl' : 'ltr';
  const font = (w, z) => x.font = `${w} ${z}px Readex, Tahoma, sans-serif`;
  font(600, 74); const lines = [''];
  for (const w of title.split(/\s+/)) { const n = (lines.at(-1) + ' ' + w).trim(); if (x.measureText(n).width > 920 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = n; }
  lines.slice(0, 3).forEach((l, i) => x.fillText(l, 540, 210 + i * 100, 960));
  let z = 300; do font(500, z); while (x.measureText(big).width > 960 && (z -= 10) > 60); x.fillText(big, 540, 740);
  font(500, 54); x.fillText(sub, 540, 850, 960); font(400, 40); x.fillText(foot, 540, 950, 960);
  c.toBlob(b => { const a = el('a', { href: URL.createObjectURL(b), download: file }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); toast(S.imgSaved); });
}
function options() {
  const snd = $('#oSound'), vol = $('#oVol'), h = $('#oH12');
  if (snd) { snd.value = opt.sound; vol.value = opt.vol; snd.onchange = () => { setOpt('sound', snd.value); unlock(); beep(); dispatchEvent(new Event('lockchange')); }; vol.onchange = () => { setOpt('vol', +vol.value); unlock(); beep(); dispatchEvent(new Event('lockchange')); }; $('#oTest').onclick = () => { unlock(); beep(); }; }
  const lk = $('#lock'); if (lk) { lk.checked = opt['lock_' + lockKey] !== false; lk.onchange = () => { setOpt('lock_' + lockKey, lk.checked); dispatchEvent(new Event('lockchange')); }; }
  const th = $('#oTheme'); if (th) { th.value = opt.theme || 'auto'; th.onchange = () => { setOpt('theme', th.value); document.documentElement.dataset.theme = th.value; }; }
  if (h) { h.value = opt.h12 ? '12' : '24'; h.onchange = () => { setOpt('h12', h.value === '12'); location.reload(); }; }
}
const setTitle = (v, name, base) => document.title = v ? v + ' · ' + name : base;
const BASE = document.title;

const FIRST = { ar: ['Cairo', 'Riyadh', 'Dubai', 'London', 'New York'], es: ['Madrid', 'Mexico City', 'Bogota', 'Buenos Aires', 'New York'], fr: ['Paris', 'Montreal', 'Casablanca', 'London', 'New York'], de: ['Berlin', 'London', 'New York', 'Dubai', 'Tokyo'], pt: ['Sao Paulo', 'Lisbon', 'London', 'New York', 'Tokyo'], tr: ['Istanbul', 'Berlin', 'London', 'New York', 'Dubai'], id: ['Jakarta', 'Singapore', 'Tokyo', 'London', 'New York'] }[LANG] || ['London', 'New York', 'Los Angeles', 'Dubai', 'Tokyo'];
const PAGES = {
  home() {
    // each tile shows what is really going on in that tool
    const live = (k, v) => { const n = $(`[data-live="${k}"]`); if (n) n.textContent = v; };
    const tiles = () => {
      const now = Date.now(), ts = store.get('timers', []), run = (Array.isArray(ts) ? ts : []).filter(o => o.end > now).sort((a, b) => a.end - b.end)[0], fo = store.get('focus', null), days = store.get('focusDays', {}), as = store.get('alarms', []), na = (Array.isArray(as) ? as : []).filter(a => a.at > now).sort((a, b) => a.at - b.at)[0], w = { w: 40, r: 20, n: 8, ...store.get('workout', {}) };
      live('timer', run ? clock(run.end - now) : S.idle);
      live('focus', fo?.end > now ? clock(fo.end - now) : (days[dayKey(now)] || 0) + ' ' + S.mToday);
      live('alarm', na ? ftime(na.at, HERE) : S.noAlarm);
      const hs = getHabits(), tk = getTasks(), dk = dayKey(now); live('habits', hs.length ? hs.filter(h => h.d[dk]).length + ' / ' + hs.length : S.newHabit); live('tasks', tk.length ? tk.filter(x => x.done).length + ' / ' + tk.length : S.newTask); live('calendar', t('weekN', isoWeek(toDay(dk))));
      const pl = todayPlan(), fl = flow(pl.items, pl.at, now), li = pl.items[fl.live]; live('day', li ? li.n + ' · ' + t('until', ftime(fl.rows[fl.live].e, HERE)) : S.dayIdle); const nt = getNotes(), nx = nt.filter(n => n.at > now).sort((a, b) => a.at - b.at)[0]; live('notes', nx ? nx.n.slice(0, 40) + ' · ' + ftime(nx.at, HERE) : nt.length ? nt.length + ' ' + S.nNotes : S.noteLab);
      live('workout', w.w + ' / ' + w.r + ' × ' + w.n);
      const names = store.get('cities', null) || FIRST, list = names.map(n => CITIES.find(c => c.en === n)).filter(c => c && c.z !== HERE).slice(0, 2);
      live('world', list.map(c => cityName(c) + ' ' + ftime(now, c.z)).join(' · '));
      const y = new Date(now).getFullYear(); live('countdown', t('left', unit(toDay(y + 1 + '-01-01') - toDay(dayKey(now)), 'day')) + ' · ' + (y + 1));
    };
    ticker(tiles, 1000);
    ticker(() => { const d = new Date(); clockOn($('#clock'), d.getHours(), d.getMinutes()); $('#date').textContent = fdate(+d, HERE); }, 1000);
    $('#where').textContent = t('inZone', hereName());
  },

  timer() {
    const stage = $('.stage'), big = $('#big'), list = $('#more');
    const fresh = (dur, name = '') => ({ id: Date.now() + Math.random(), dur, left: dur, end: 0, rang: false, name });
    let ts = store.get('timers', null);
    if (!Array.isArray(ts) || !ts.length) ts = [fresh(300000)];
    const q = Number(new URLSearchParams(location.hash.slice(1)).get('m'));
    if (q > 0 && q < 1440) { if (!ts[0].end) ts[0] = fresh(q * 60000); else ts.push(fresh(q * 60000)); history.replaceState(null, '', location.pathname); }
    const auto = q > 0 && q < 1440 && ts.find(o => !o.end && o.dur === q * 60000 && Date.now() - o.id < 5000); if (auto) auto.end = Date.now() + auto.left;
    const save = () => store.set('timers', ts), left = o => o.end ? o.end - Date.now() : o.left;
    const label = o => o.rang ? S.stopSound : o.end ? S.pause : o.left < o.dur ? S.resume : S.start;
    const quiet = () => { if (!ts.some(o => o.rang)) hush(); };
    function toggle(o) {
      unlock();
      if (o.rang) { o.rang = false; o.left = o.dur; o.end = 0; quiet(); }
      else if (o.end) { o.left = Math.max(0, left(o)); o.end = 0; }
      else if (o.left > 0) o.end = Date.now() + o.left;
      save(); draw(); arm();
    }
    const arm = () => { const r = ts.filter(o => o.end); if (!r.length && ts.some(o => o.rang)) return; const all = () => r.forEach(o => { if (o.end > Date.now()) { o.left = left(o); o.end = 0; } }); Track.arm([...(ts.some(o => o.rang) ? [{ at: Date.now(), clip: opt.sound, times: RING }] : []), ...r.map(o => ({ at: o.end, clip: opt.sound, times: RING }))], r.map(o => o.name || S.tabTimer).join(' · '), () => { if (ts.some(o => o.rang)) ts.forEach(o => { if (o.rang) { o.rang = false; o.left = o.dur; } }); all(); quiet(); save(); draw(); arm(); }); };
    addEventListener('lockchange', arm);
    function draw() {
      const m = ts[0], txt = clock(left(m));
      num(big, txt); big.classList.toggle('long', txt.length > 5); big.classList.toggle('ringing', m.rang);
      skyHour = m.rang ? 18.6 : m.end || m.left < m.dur ? dayOf(1 - left(m) / m.dur) : null;
      say($('#go'), label(m)); $('#reset').disabled = !m.end && !m.rang && m.left === m.dur;
      say($('#main'), m.rang ? S.timeUp : m.name || '');
      const key = ts.slice(1).map(o => o.id + label(o)).join();
      if (list.dataset.k !== key) {
        list.dataset.k = key;
        list.replaceChildren(...ts.slice(1).map(o => {
          const name = o.name || S.tabTimer + ' ' + clock(o.dur), x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { ts = ts.filter(k => k !== o); quiet(); save(); draw(); arm(); } }); x.setAttribute('aria-label', t('remove', name));
          return el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: name }), numEl(clock(left(o)))), el('button', { className: 'btn ghost', type: 'button', textContent: label(o), onclick: () => toggle(o) }), x);
        }));
      } else ts.slice(1).forEach((o, i) => { const n = $('.num', list.children[i]); num(n, clock(left(o))); n.classList.toggle('ringing', o.rang); });
      const run = ts.filter(o => o.end || o.rang).sort((a, b) => left(a) - left(b))[0];
      setTitle(run && (run.rang ? S.timeUp : clock(left(run))), S.tabTimer, BASE); wake(!!run);
    }
    $('#go').onclick = () => toggle(ts[0]);
    $('#reset').onclick = () => { const o = ts[0]; o.rang = false; o.end = 0; o.left = o.dur; quiet(); save(); draw(); arm(); };
    const read = () => ['#h', '#m', '#s'].reduce((a, k, i) => a + Math.max(0, Math.floor(+$(k).value || 0)) * [3600, 60, 1][i], 0) * 1000;
    const fail = m => { $('#err').textContent = m || ''; $('#err').hidden = !m; };
    document.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { ts[0] = fresh(b.dataset.min * 60000); quiet(); save(); toggle(ts[0]); stage.scrollIntoView({ block: 'start' }); });
    $('#set').onsubmit = e => {
      e.preventDefault(); const ms = read(); if (ms < 1000 || ms > 359999000) return fail(S.badLen); fail();
      const o = fresh(ms, $('#name').value.trim());
      if (e.submitter?.id === 'add') { if (ts.length > 9) return fail(S.tooMany); ts.push(o); } else { ts[0] = o; stage.scrollIntoView({ block: 'start' }); }
      quiet(); save(); toggle(o); $('#name').value = '';
    };
    fullscreen(stage, $('#full'));
    document.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|BUTTON|A|SUMMARY|SELECT/.test(e.target.tagName)) { e.preventDefault(); toggle(ts[0]); } });
    ticker(() => { let hit = false; let missed = true; for (const o of ts) if (o.end && o.end <= Date.now()) { if (!rangLocked(o.end)) missed = false; o.end = 0; o.left = 0; o.rang = true; hit = true; } if (hit) { save(); if (!missed) ring(); } draw(); }, 200); arm();
    // stopwatch
    let sw = store.get('sw', { start: 0, acc: 0, laps: [] });
    const run = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
    const f = ms => { const x = Math.floor(ms / 1000); return (x >= 3600 ? Math.floor(x / 3600) + ':' : '') + pad(Math.floor(x / 60) % 60) + ':' + pad(x % 60) + '.' + Math.floor(ms % 1000 / 100); };
    const sdraw = () => { num($('#sw'), f(run())); $('#sgo').textContent = sw.start ? S.stop : run() ? S.resume : S.start; $('#slap').textContent = sw.start ? S.lap : S.reset; $('#slap').disabled = !run(); };
    const laps = () => $('#laps').replaceChildren(...sw.laps.map((l, i) => el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: S.lap + ' ' + (i + 1) })), numEl(f(l - (sw.laps[i - 1] || 0))))).reverse());
    $('#sgo').onclick = () => { if (sw.start) { sw.acc = run(); sw.start = 0; } else sw.start = Date.now(); store.set('sw', sw); sdraw(); };
    $('#slap').onclick = () => { if (sw.start) sw.laps.push(run()); else sw = { start: 0, acc: 0, laps: [] }; store.set('sw', sw); laps(); sdraw(); };
    laps(); setInterval(() => { if (sw.start) sdraw(); }, 100); sdraw();
  },

  focus() {
    const cfg = { f: 25, b: 5, l: 15, ...store.get('focusCfg', {}) }; let st = store.get('focus', null), days = store.get('focusDays', {}), ringing = false;
    const len = k => cfg[k] * 60000, names = { f: S.focus, b: S.short, l: S.long };
    if (!st || !'fbl'.includes(st.k)) st = { k: 'f', left: len('f'), dur: len('f'), end: 0, n: 0 };
    const save = () => store.set('focus', st), left = () => st.end ? st.end - Date.now() : st.left;
    const phase = k => { st.k = k; st.dur = st.left = len(k); st.end = 0; };
    function finish(at) {
      if (st.k === 'f') { const k = dayKey(at); days[k] = (days[k] || 0) + Math.round(st.dur / 60000); store.set('focusDays', days); st.n++; phase(st.n % 4 ? 'b' : 'l'); } else phase('f');
      save(); hist();
    }
    function hist() {
      const now = Date.now(), week = [...Array(7)].map((_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return d; }), v = week.map(d => days[dayKey(d)] || 0), max = Math.max(...v, 1);
      $('#today').textContent = v[6]; $('#streak').textContent = streak(days, now); $('#week').textContent = v.reduce((a, b) => a + b, 0);
      $('#bars').replaceChildren(...week.map((d, i) => { const bar = el('i'); bar.style.height = v[i] / max * 70 + '%'; return el('div', {}, String(v[i] || ''), bar, fdate(+d, HERE, { weekday: 'short' })); }));
      $('#bars').setAttribute('aria-label', week.map((d, i) => fdate(+d, HERE, { weekday: 'long' }) + ': ' + v[i]).join(SEP));
    }
    function draw() {
      const c = clock(left()); skyHour = st.end || st.left < st.dur ? (st.k === 'f' ? dayOf(1 - left() / st.dur) : 21) : null; num($('#big'), c); $('#big').classList.toggle('long', c.length > 5); say($('#phase'), ringing ? t('doneNext', names[st.k]) : names[st.k]);
      say($('#go'), st.end ? S.pause : st.left < st.dur ? S.resume : S.start);
      [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < (st.k === 'l' ? 4 : st.n % 4)));
      setTitle(st.end && c, names[st.k], BASE); wake(!!st.end);
    }
    $('#go').onclick = () => { unlock(); hush(); ringing = false; if (st.end) { st.left = Math.max(0, left()); st.end = 0; } else st.end = Date.now() + st.left; save(); draw(); arm(); };
    const arm = () => { if (!st.end && ringing) return; Track.arm(st.end ? [{ at: st.end, clip: opt.sound, times: RING }] : [], names[st.k], () => { if (st.end) { st.left = Math.max(0, left()); st.end = 0; } hush(); ringing = false; save(); draw(); arm(); }); }; addEventListener('lockchange', arm);
    $('#skip').onclick = () => { hush(); ringing = false; phase(st.k === 'f' ? 'b' : 'f'); save(); draw(); arm(); };
    for (const k of 'fbl') { const i = $('#c' + k); i.value = cfg[k]; i.onchange = () => { const v = Math.round(+i.value); if (!(v >= 1 && v <= 180)) { i.value = cfg[k]; return toast(S.bad180); } const same = st.k === k && !st.end && st.left === st.dur; cfg[k] = i.value = v; store.set('focusCfg', cfg); if (same) phase(k); save(); draw(); }; }
    $('#wipe').onclick = () => { if (confirm(S.wipeQ)) { days = {}; store.set('focusDays', days); hist(); } };
    { const n = store.get('focusTask', ''), box = $('#task'); if (typeof n === 'string' && n) { box.firstElementChild.textContent = n; box.hidden = false; box.lastElementChild.setAttribute('aria-label', t('remove', n)); box.lastElementChild.onclick = () => { store.set('focusTask', ''); box.hidden = true; }; } }
    mixUI(); fullscreen($('.stage'), $('#full')); hist();
    ticker(() => { if (st.end && st.end <= Date.now()) { const old = rangLocked(st.end); finish(st.end); ringing = true; if (!old) ring(); } draw(); }, 200); arm();
  },

  alarm() {
    let as = store.get('alarms', []), ringing = null; if (!Array.isArray(as)) as = [];
    // An alarm whose time passed while the page was closed is switched off, not rung late.
    as.forEach(a => { if (a.at && a.at < Date.now() - 60000) a.at = 0; });
    const save = () => store.set('alarms', as);
    function draw() {
      const next = as.filter(a => a.at).sort((a, b) => a.at - b.at)[0], now = new Date();
      clockOn($('#big'), now.getHours(), now.getMinutes()); $('#big').classList.toggle('ringing', !!ringing);
      $('#next').textContent = ringing ? ringing.name || S.timeUp : next ? S.nextAlarm + ': ' + ftime(next.at, HERE) + ' (' + dayText2(next.at) + ')' : S.noAlarm;
      $('#acts').hidden = !ringing; setTitle(ringing ? S.timeUp : next && ftime(next.at, HERE), S.tabAlarm, BASE); wake(!!next || !!ringing);
    }
    const dayText2 = ms => new Intl.RelativeTimeFormat(LOC, { numeric: 'auto' }).format((Date.parse(dayKey(ms)) - Date.parse(dayKey(Date.now()))) / 864e5, 'day');
    function rows() {
      $('#list').replaceChildren(...as.map(a => {
        const cb = el('input', { type: 'checkbox', checked: !!a.at, onchange: () => { unlock(); a.at = cb.checked ? nextAt(a.h, a.m, Date.now()) : 0; save(); draw(); arm(); } }), name = a.name || S.tabAlarm;
        cb.setAttribute('aria-label', name + ' ' + pad(a.h) + ':' + pad(a.m));
        const x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { as = as.filter(o => o !== a); if (ringing === a) { ringing = null; hush(); } save(); rows(); draw(); arm(); } }); x.setAttribute('aria-label', t('remove', name));
        return el('li', { className: 't-item' }, cb, el('div', {}, clockEl(a.h, a.m), el('span', { className: 'name', textContent: a.name || '' })), x);
      }));
    }
    $('#set').onsubmit = e => {
      e.preventDefault(); const [h, m] = $('#tm').value.split(':').map(Number); if (!Number.isFinite(h)) return toast(S.pickDate);
      if (as.length > 9) return toast(S.tooMany); unlock();
      as.push({ h, m, name: $('#name').value.trim(), at: nextAt(h, m, Date.now()) }); $('#name').value = ''; save(); rows(); draw(); arm(); $('.stage').scrollIntoView({ block: 'start' });
    };
    const arm = () => { const r = as.filter(a => a.at); if (ringing) return; Track.arm(r.map(a => ({ at: a.at, clip: opt.sound, times: RING })), S.tabAlarm + ' · ' + r.map(a => a.name || ftime(a.at, HERE)).join(' · '), () => { if (ringing) end(false); }); }; addEventListener('lockchange', arm);
    const end = snooze => { hush(); if (ringing && snooze) ringing.at = Date.now() + 300000; ringing = null; save(); rows(); draw(); arm(); };
    $('#stop').onclick = () => end(false); $('#snooze').onclick = () => end(true);
    const soon = new Date(Date.now() + 36e5); $('#tm').value = pad(soon.getHours()) + ':00';
    rows(); fullscreen($('.stage'), $('#full'));
    ticker(() => { const hit = as.find(a => a.at && a.at <= Date.now()); if (hit) { const old = rangLocked(hit.at); hit.at = 0; ringing = hit; save(); rows(); hush(); if (!old) ring(); } draw(); }, 500); arm();
    setInterval(() => { if (!Track.playing && !ringing) arm(); }, 60000); // alarms further than 12 hours join the track once they are near enough
  },

  workout() {
    const cfg = { w: 40, r: 20, n: 8, ...store.get('workout', {}) }; let steps, i, end, left, beeped, done;
    const color = { ready: 5, work: 17.6, rest: 11 }, stage = $('.stage');
    const load = () => { steps = planSteps(cfg.w, cfg.r, cfg.n); i = 0; end = 0; left = steps[0][1] * 1000; beeped = 99; done = false; const s = steps.reduce((a, x) => a + x[1], 0); $('#total').textContent = t('total', clock(s * 1000)); document.querySelectorAll('[data-plan]').forEach(b => b.setAttribute('aria-pressed', b.dataset.plan === [cfg.w, cfg.r, cfg.n].join('-'))); draw(); };
    function draw() {
      const [k, , r] = steps[i], ms = done ? 0 : end ? end - Date.now() : left, c = clock(ms);
      num($('#big'), c); say($('#phase'), done ? S.finished : S[k]); say($('#round'), t('round', r + ' / ' + cfg.n));
      say($('#go'), done ? S.start : end ? S.pause : i || left < steps[0][1] * 1000 ? S.resume : S.start); $('#reset').disabled = !done && !end && !i && left === steps[0][1] * 1000;
      skyHour = done ? 21.5 : color[k]; setTitle(end && c, done ? S.finished : S[k], BASE); wake(!!end);
    }
    $('#go').onclick = () => { unlock(); if (done) load(); if (end) { left = Math.max(0, end - Date.now()); end = 0; } else end = Date.now() + left; draw(); arm(); };
    const arm = () => {
      if (!end) return Track.stop(); const ev = []; let e = end;
      for (let k = i; k < steps.length; k++) { if (k > i) e += steps[k][1] * 1000; if (steps[k][1] > 5) for (const s of [3, 2, 1]) if (e - s * 1000 > Date.now()) ev.push({ at: e - s * 1000, clip: 'tick', times: 1 }); ev.push({ at: e, clip: opt.sound, times: k === steps.length - 1 ? 3 : 1 }); }
      Track.arm(ev, S.tabWorkout, () => { if (end) { left = Math.max(0, end - Date.now()); end = 0; } draw(); arm(); }, () => { if (!end && !done) { end = Date.now() + left; draw(); arm(); } });
    }; addEventListener('lockchange', arm);
    $('#reset').onclick = () => { load(); Track.stop(); };
    document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { [cfg.w, cfg.r, cfg.n] = b.dataset.plan.split('-').map(Number); fill(); store.set('workout', cfg); load(); Track.stop(); stage.scrollIntoView({ block: 'start' }); });
    const fill = () => { for (const k of 'wrn') $('#c' + k).value = cfg[k]; };
    for (const k of 'wrn') $('#c' + k).onchange = e => { const v = Math.round(+e.target.value), min = k === 'r' ? 0 : 1, max = k === 'n' ? 99 : 3600; if (v >= min && v <= max && e.target.value !== '') { cfg[k] = v; store.set('workout', cfg); load(); Track.stop(); } else toast(min + '–' + max); fill(); };
    fill(); load(); fullscreen(stage, $('#full'));
    ticker(() => {
      if (!end) return;
      while (end && end <= Date.now()) { if (++i >= steps.length) { i = steps.length - 1; end = 0; done = true; if (!Track.playing) beep(); buzz([300, 100, 300]); } else { end += steps[i][1] * 1000; beeped = 99; if (end > Date.now()) { if (!Track.playing) beep(); buzz(200); } } }
      const s = Math.ceil((end - Date.now()) / 1000); if (end && s <= 3 && s < beeped) { beeped = s; if (steps[i][1] > 5 && !Track.playing) beep(1); }
      draw();
    }, 100);
  },

  world() {
    const byName = n => CITIES.find(c => c.en === n); let names = store.get('cities', null), shift = 0; const s = $('#shift');
    if (!Array.isArray(names)) names = FIRST;
    const draw = () => {
      const now = Date.now() + shift * 60000, p = zoneParts(now, HERE), a = Math.abs(shift);
      clockOn($('#clock'), p.hour, p.minute); $('#date').textContent = fdate(now, HERE); skyHour = shift ? p.hour + p.minute / 60 : null;
      $('#shiftText').textContent = shift ? (shift > 0 ? '+' : '−') + Math.floor(a / 60) + ':' + pad(a % 60) : S.now; $('#now').hidden = !shift;
      $('#cities').replaceChildren(...names.map(byName).filter(Boolean).map(c => cityRow(c, now, dayText(now, c.z) + SEP + diffText(now, c.z), () => { names = names.filter(n => n !== c.en); store.set('cities', names); draw(); })));
      $('#none').hidden = names.length > 0;
    };
    s.oninput = () => { shift = +s.value; draw(); }; $('#now').onclick = () => { s.value = shift = 0; draw(); };
    cityPicker($('#find'), $('#hits'), c => { if (!names.includes(c.en)) names.push(c.en); store.set('cities', names); draw(); });
    $('#where').textContent = t('yourTime', hereName());
    let last = ''; ticker(() => { const k = new Date().toISOString().slice(0, 16); if (k !== last) { last = k; draw(); } }, 1000);
  },

  countdown() {
    let cur; const d0 = new Date(); d0.setDate(d0.getDate() + 30); $('#d').value = dayKey(d0);
    $('#make').onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value || '00:00', HERE); if (!Number.isFinite(ms)) return toast(S.pickDate); location.hash = makeLink(ms, $('#n').value.trim()); $('#view').scrollIntoView({ block: 'start' }); };
    const tick = () => {
      if (!cur) return; const diff = cur.t - Date.now(), p = split(Math.abs(diff) + (diff > 0 ? 999 : 0));
      num($('#dd'), String(p.d)); num($('#hh'), pad(p.h)); num($('#mm'), pad(p.m)); num($('#ss'), pad(p.s));
      $('#when').textContent = (diff > 0 ? '' : S.since + ' ') + fdate(cur.t, HERE) + SEP + ftime(cur.t, HERE);
    };
    const load = () => { cur = readLink(location.hash); $('#acts').hidden = $('#units').hidden = !cur; $('#name').textContent = cur ? cur.n || S.tabCountdown : S.howLong; if (!cur) $('#when').textContent = S.cdIntro; $('#mk').textContent = cur ? S.cdNew : S.cdMake; tick(); };
    $('#share').onclick = () => share(cur.n || S.tabCountdown, location.href);
    $('#img').onclick = () => { const past = cur.t < Date.now(), p = split(Math.abs(cur.t - Date.now())), n = p.d || p.h, full = unit(n, p.d ? 'day' : 'hour'); saveCard('countdown.png', new Date(cur.t).getHours(), cur.n || S.tabCountdown, fnum(n), t(past ? 'passed' : 'left', full), fdate(cur.t, HERE)); };
    addEventListener('hashchange', load); load(); ticker(tick, 1000);
  },

  meeting() {
    let zone = CITIES.find(c => c.z === HERE) || { z: HERE, en: hereName(), ar: hereName() }, cur, show = store.get('meet', AR ? ['Cairo', 'Riyadh', 'London', 'New York'] : ['London', 'New York', 'Dubai', 'Tokyo']);
    $('#d').value = dayKey(Date.now() + 864e5); const zdraw = () => $('#zone').textContent = cityName(zone); zdraw();
    cityPicker($('#zfind'), $('#zhits'), c => { zone = c; zdraw(); });
    $('#make').onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value, zone.z); if (!Number.isFinite(ms)) return toast(S.pickDate); location.hash = makeLink(ms, $('#n').value.trim()); $('#view').scrollIntoView({ block: 'start' }); };
    const rows = () => { if (cur) $('#cities').replaceChildren(...show.map(n => CITIES.find(c => c.en === n)).filter(Boolean).map(c => { const h = zoneParts(cur.t, c.z).hour; return cityRow(c, cur.t, fdate(cur.t, c.z, { weekday: 'long', day: 'numeric', month: 'long' }) + (h < 7 || h >= 22 ? SEP + S.night : ''), () => { show = show.filter(n => n !== c.en); store.set('meet', show); rows(); }); })); };
    cityPicker($('#find'), $('#hits'), c => { if (!show.includes(c.en)) show.push(c.en); store.set('meet', show); rows(); });
    const load = () => {
      cur = readLink(location.hash); for (const i of ['#acts', '#table', '#big']) $(i).hidden = !cur;
      $('#name').textContent = cur ? cur.n || S.meet : S.meetQ;
      if (cur) { const p = zoneParts(cur.t, HERE); clockOn($('#big'), p.hour, p.minute); $('#when').textContent = fdate(cur.t, HERE) + SEP + t('inZone', hereName()); rows(); } else $('#when').textContent = S.meetIntro;
    };
    $('#share').onclick = () => share(cur.n || S.meet, location.href);
    $('#cal').onclick = () => el('a', { href: URL.createObjectURL(new Blob([ics(cur.n || S.meet, cur.t, 60, Date.now())], { type: 'text/calendar' })), download: 'meeting.ics' }).click();
    addEventListener('hashchange', load); load();
  },

  age() {
    const f = $('#b'), dfmt = (n, o) => new Intl.DateTimeFormat(LOC, { timeZone: 'UTC', ...o }).format(n * 864e5), today = () => toDay(dayKey(Date.now())); let b = NaN;
    f.max = dayKey(Date.now()); f.min = '1900-01-01';
    const list = a => [a.y && unit(a.y, 'year'), a.m && unit(a.m, 'month'), (a.d || !(a.y || a.m)) && unit(a.d, 'day')].filter(Boolean).join(SEP);
    const draw = () => {
      if (Number.isNaN(b)) return; const n = today(), a = ymd(b, n), nb = nextBirthday(b, n), days = n - b;
      num($('#big'), String(a.y)); say($('#main'), list(a));
      $('#facts').replaceChildren(...[[S.lived, [unit(days, 'day'), unit(Math.floor(days / 7), 'week'), unit(days * 24, 'hour')].join(SEP)], [S.bornOn, dfmt(b, { weekday: 'long' })], [S.nextB, nb === n ? S.bToday : t('left', unit(nb - n, 'day')) + SEP + dfmt(nb, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })]].map(([k, v]) => el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: k }), el('b', { textContent: v })))));
      $('#acts').hidden = $('#out').hidden = false; $('#big').hidden = false;
    };
    $('#set').onsubmit = e => { e.preventDefault(); const v = toDay(f.value); if (!(v < today()) || v < toDay('1900-01-01')) { $('#err').textContent = S.badBirth; $('#err').hidden = false; return; } $('#err').hidden = true; b = v; draw(); $('.stage').scrollIntoView({ block: 'start' }); };
    $('#img').onclick = () => { const n = today(); saveCard('age.png', new Date().getHours(), S.lived, fnum(n - b), new Intl.NumberFormat(LOC, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(n - b).filter(p => p.type === 'unit').map(p => p.value).join(''), list(ymd(b, n))); };
  },

  dates() {
    const now = dayKey(Date.now()), dfmt = n => new Intl.DateTimeFormat(LOC, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(n * 864e5);
    const wk = $('#wk'); wk.value = store.get('weekend', AR ? '5,6' : '6,0');
    $('#a').value = $('#base').value = now; $('#z').value = fromDay(toDay(now) + 30);
    const draw = () => {
      let a = toDay($('#a').value), z = toDay($('#z').value); if (Number.isNaN(a) || Number.isNaN(z)) return;
      if (a > z) [a, z] = [z, a]; const end = z + ($('#inc').checked ? 1 : 0), n = end - a, d = ymd(a, end);
      num($('#big'), String(n)); $('#big').classList.toggle('long', String(n).length > 5);
      say($('#main'), new Intl.NumberFormat(LOC, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(n).filter(p => p.type === 'unit').map(p => p.value).join('').trim());
      $('#more').textContent = [d.y && unit(d.y, 'year'), d.m && unit(d.m, 'month'), unit(d.d, 'day')].filter(Boolean).join(SEP) + (n > 6 ? ' (' + unit(Math.floor(n / 7), 'week') + (n % 7 ? SEP + unit(n % 7, 'day') : '') + ')' : '');
      $('#work').textContent = t('workdays', fnum(workdays(a, end, wk.value.split(',').map(Number))));
    };
    const add = () => { const b = toDay($('#base').value), n = Math.trunc(+$('#days').value); $('#res').textContent = Number.isNaN(b) || !(Math.abs(n) <= 1e6) ? '' : dfmt(b + n); };
    for (const i of ['#a', '#z', '#inc', '#wk']) $(i).oninput = () => { store.set('weekend', wk.value); draw(); };
    $('#base').oninput = $('#days').oninput = add; draw(); add();
  }
};

// language menu, and a gentle offer when the browser speaks another of our languages
const langSel = $('#lang'); langSel.value = LANG;
const goLang = l => { store.set('lang', l); location.href = document.querySelector(`link[hreflang="${l}"]`).href.replace(/^https?:\/\/[^/]+/, '') + location.hash; };
langSel.onchange = () => goLang(langSel.value);
{
  const want = (navigator.languages || [navigator.language]).map(l => l.split('-')[0].replace('in', 'id')).find(l => window.LANGS[l]);
  if (want && want !== LANG && !store.get('lang', '')) {
    const [msg, name] = window.LANGS[want], x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { store.set('lang', LANG); bar.remove(); } }), go = el('button', { className: 'btn', type: 'button', textContent: name, onclick: () => goLang(want) }); x.setAttribute('aria-label', S.close);
    const bar = el('div', { className: 'offer', lang: want, dir: want === 'ar' ? 'rtl' : 'ltr' }, el('span', { textContent: msg }), go, x); $('.top').before(bar);
  }
}
{ const on = $('.tabs [aria-current]'), box = $('.tabs'); if (on) box.scrollLeft += on.getBoundingClientRect().left - box.getBoundingClientRect().left - (box.clientWidth - on.clientWidth) / 2; }
addEventListener('pointerdown', unlock, { passive: true });
options(); backupUI(); (PAGES[document.body.dataset.page] || MORE[document.body.dataset.page])?.();
paintSky(); setInterval(paintSky, calm ? 1000 : 120); addEventListener('resize', paintSky);
{ // install button: one tap where the browser supports it, instructions on iPhone and iPad
  const b = $('#install'), ios = /iP(hone|ad|od)/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), app = matchMedia('(display-mode:standalone)').matches || navigator.standalone; let ask;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); ask = e; b.hidden = false; }); addEventListener('appinstalled', () => b.hidden = true);
  if (ios && !app) b.hidden = false;
  b.onclick = async () => { if (ask) { ask.prompt(); await ask.userChoice; ask = null; b.hidden = true; } else toast(S.iosHow); };
}
if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage([...document.querySelectorAll('.tabs a, .brand')].map(a => new URL(a.href).pathname).concat([...document.scripts].map(s => new URL(s.src)).filter(u => u.pathname.includes('/lang-')).map(u => u.pathname + u.search)))).catch(() => {});
})();
