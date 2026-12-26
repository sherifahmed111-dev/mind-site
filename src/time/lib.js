// Pure time functions. No DOM here, so they can be tested in Node.
const _fmt = {};
function zoneParts(ms, tz) {
  const f = _fmt[tz] || (_fmt[tz] = new Intl.DateTimeFormat('en-US', { timeZone: tz, hour12: false, year: 'numeric', month: 'numeric', day: 'numeric', hour: 'numeric', minute: 'numeric', second: 'numeric' }));
  const o = {};
  for (const p of f.formatToParts(ms)) if (p.type !== 'literal') o[p.type] = +p.value;
  o.hour %= 24; return o;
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
const toDay = s => { const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s || ''); if (!m || +m[1] < 1000) return NaN; const t = Date.UTC(+m[1], m[2] - 1, +m[3]); return new Date(t).getUTCDate() === +m[3] ? t / 864e5 : NaN; };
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

// ---- daily challenge. Same day -> same seed -> same layout for everyone.
const CH0 = Date.UTC(2026, 11, 25) / 864e5; // challenge no. 1 is 2026-12-26
const chNumber = key => toDay(key) - CH0;
function seeded(n) { let a = n >>> 0; return () => { a = a + 0x6D2B79F5 | 0; let x = Math.imul(a ^ a >>> 15, 1 | a); x = x + Math.imul(x ^ x >>> 7, 61 | x) ^ x; return ((x ^ x >>> 14) >>> 0) / 4294967296; }; }
const shuffled = (list, rnd) => { const a = [...list]; for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
const beats = (low, a, b) => b == null || (low ? a < b : a > b);
const starsOf = (low, marks, v) => (low ? v <= marks[0] : v >= marks[0]) ? 3 : (low ? v <= marks[1] : v >= marks[1]) ? 2 : 1;
// A friend's result travels in the link: #d=2026-12-26&s=12.34 . Anything odd is ignored.
function readRival(hash, today) { const q = new URLSearchParams(hash.replace(/^#/, '')), s = q.get('s'); return q.get('d') === today && /^\d{1,4}(\.\d{1,2})?$/.test(s || '') ? +s : null; }
// One line a day: earlier entries worth showing on `today` (a week, a month and every year ago).
function lookBack(map, today) {
  const d = toDay(today), out = [], add = (day, n, u) => { const k = fromDay(day); if (map[k] && !out.some(o => o.k === k)) out.push({ k, n, u }); };
  add(d - 7, 1, 'week'); add(addMonths(d, -1), 1, 'month'); add(addMonths(d, -6), 6, 'month'); for (let y = 1; y < 60; y++) add(addMonths(d, -12 * y), y, 'year'); return out;
}

// ---- Hijri dates (Umm al-Qura, 1343-1500 AH). Three base-36 digits per year: one bit per month, set = 30 days.
const HJ0 = -16588, HJY = 1343, HJL = '1bd1110gt0xp1x60qc29527e21h0x921p0ka1cp2wa2vo2lm2fq0xa22512i2mt2mi23710r21n1161bp2w92mq2ll21h0x912l25m1d02xd2oy23u1ui0ka14p2b61gk1c911x0iz0yj24a14k2p52mq23p1t90h91rh0ka25123p2170wn1tj0ja1v92nd2mq2hh1t70gr0yj1xx15e2p12mi23911p23x0q22c22bo2a123910t14d2961ck2q12oi23q1ue0j212l0oa28l23u1u50wt1ul0je14l14a2mt23e1ta0ha1252561ck1b927b2190x912l28q1g430p2vm2li21i0nq1bp2ay2aa2791aj23f12225614k2p528i23e1120hi12t25u1ck1bd11x0j10xp1x612s29528i23910t21p0yi2551bm2vp2sq2hi1ta23x12i2n92mi';
const hjBits = y => parseInt(HJL.substr((y - HJY) * 3, 3), 36), hjLen = (y, m) => 29 + (hjBits(y) >> (m - 1) & 1);
const HJYEARS = (() => { const a = [HJ0]; for (let y = HJY; y <= 1500; y++) { let n = 0; for (let m = 1; m <= 12; m++) n += hjLen(y, m); a.push(a[a.length - 1] + n); } return a; })();
function toHijri(day) { if (!(day >= HJ0 && day < HJYEARS[HJYEARS.length - 1])) return null; let i = Math.floor((day - HJ0) / 354.4); while (HJYEARS[i] > day) i--; while (HJYEARS[i + 1] <= day) i++; let left = day - HJYEARS[i], m = 1; while (left >= hjLen(HJY + i, m)) left -= hjLen(HJY + i, m++); return { y: HJY + i, m, d: left + 1 }; }
function fromHijri(y, m, d) { if (!(y >= HJY && y <= 1500 && m >= 1 && m <= 12 && d >= 1 && d <= hjLen(y, m))) return NaN; let n = HJYEARS[y - HJY]; for (let k = 1; k < m; k++) n += hjLen(y, k); return n + d - 1; }

// ---- how long until. All on plain day numbers; every function returns the first such day that is >= today.
const ymdOf = n => { const d = new Date(n * 864e5); return [d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()]; };
const yearly = (m, d) => today => { const y = ymdOf(today)[0], n = Date.UTC(y, m - 1, d) / 864e5; return n >= today ? n : Date.UTC(y + 1, m - 1, d) / 864e5; };
// rule: 1-31, 'last', or 'sa' (27th; Friday -> Thursday, Saturday -> Sunday, as the Saudi Ministry of Finance pays)
function nextPay(today, rule) {
  const [y, m] = ymdOf(today);
  for (let k = 0; k < 3; k++) { const last = Date.UTC(y, m + k + 1, 0) / 864e5, first = Date.UTC(y, m + k, 1) / 864e5; let n = rule === 'last' ? last : Math.min(last, first + (rule === 'sa' ? 27 : +rule) - 1); if (rule === 'sa') { const w = dow(n); n += w === 5 ? -1 : w === 6 ? 1 : 0; } if (n >= today) return n; }
}
const nextDow = w => today => today + (w - dow(today) + 7) % 7;
const blackFriday = today => { const f = y => { const n = Date.UTC(y, 10, 1) / 864e5; return n + (4 - dow(n) + 7) % 7 + 22; }, y = ymdOf(today)[0]; return f(y) >= today ? f(y) : f(y + 1); };

// ---- public holidays. Rules: m-d fixed date, hM-D Hijri date, eN days from Easter, oN days from Orthodox Easter, wM-W-N the Nth weekday W of month M (N -1 = last), b5-24-1 the last Monday up to 24 May.
const ISL = 'fitr h10-1,araf h12-9,adha h12-10', ISL2 = ISL + ',hny h1-1,mawlid h3-12';
const HOLS = Object.fromEntries(Object.entries({
  Egypt: 'cop 1-7,jan25 1-25,sinai 4-25,lab 5-1,sham o1,jun30 6-30,jul23 7-23,oct6 10-6,' + ISL2,
  'Saudi Arabia': 'found 2-22,nat 9-23,' + ISL, UAE: 'nat 12-2,' + ISL2, Kuwait: 'isra h7-27,nat 2-25,libkw 2-26,' + ISL2, Qatar: 'sport w2-2-2,nat 12-18,' + ISL, Bahrain: 'lab 5-1,ashura h1-10,nat 12-16,' + ISL2, Oman: 'acc 1-11,isra h7-27,nat 11-20,' + ISL2, Jordan: 'lab 5-1,ind 5-25,xmas 12-25,' + ISL2, Morocco: 'amaz 1-14,lab 5-1,throne 7-30,march 11-6,ind 11-18,' + ISL2,
  Turkey: 'sov 4-23,lab 5-1,youth 5-19,demo 7-15,vict 8-30,rep 10-29,fitr h10-1,adha h12-10', Indonesia: 'isra h7-27,gf e-2,lab 5-1,asc e39,panc 6-1,ind 8-17,xmas 12-25,' + ISL2.replace('araf h12-9,', ''),
  'United States': 'mlk w1-1-3,pres w2-1-3,mem w5-1--1,june 6-19,ind 7-4,lab w9-1-1,col w10-1-2,vet 11-11,thx w11-4-4,xmas 12-25', 'United Kingdom': 'gf e-2,em e1,ebh w5-1-1,sbh w5-1--1,sum w8-1--1,xmas 12-25,box 12-26', Canada: 'gf e-2,vic b5-24-1,nat 7-1,lab w9-1-1,truth 9-30,thx w10-1-2,rem 11-11,xmas 12-25', Australia: 'nat 1-26,gf e-2,em e1,anzac 4-25,xmas 12-25,box 12-26',
  France: 'em e1,lab 5-1,v8 5-8,asc e39,whit e50,nat 7-14,asm 8-15,alls 11-1,arm 11-11,xmas 12-25', Germany: 'gf e-2,em e1,lab 5-1,asc e39,whit e50,nat 10-3,xmas 12-25,box 12-26', Spain: 'epi 1-6,gf e-2,lab 5-1,asm 8-15,nat 10-12,alls 11-1,cons 12-6,imm 12-8,xmas 12-25', Italy: 'epi 1-6,em e1,lib 4-25,lab 5-1,rep 6-2,asm 8-15,fran 10-4,alls 11-1,imm 12-8,xmas 12-25,box 12-26', Portugal: 'gf e-2,east e0,free 4-25,lab 5-1,corp e60,nat 6-10,asm 8-15,rep 10-5,alls 11-1,rest 12-1,imm 12-8,xmas 12-25',
  Brazil: 'gf e-2,tira 4-21,lab 5-1,ind 9-7,apar 10-12,souls 11-2,rep 11-15,black 11-20,xmas 12-25', Mexico: 'cons w2-1-1,juar w3-1-3,lab 5-1,ind 9-16,revo w11-1-3,xmas 12-25'
}).map(([k, v]) => [k, v.split(',').map(x => x.split(' '))]));
function easter(y) { const a = y % 19, b = Math.floor(y / 100), c = y % 100, h = (19 * a + b - Math.floor(b / 4) - Math.floor((b - Math.floor((b + 8) / 25) + 1) / 3) + 15) % 30, l = (32 + 2 * (b % 4) + 2 * Math.floor(c / 4) - h - c % 4) % 7, m = Math.floor((a + 11 * h + 22 * l) / 451), n = h + l - 7 * m + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1) / 864e5; }
function easterEast(y) { const d = (19 * (y % 19) + 15) % 30, e = (2 * (y % 4) + 4 * (y % 7) - d + 34) % 7, n = d + e + 114; return Date.UTC(y, Math.floor(n / 31) - 1, n % 31 + 1 + 13) / 864e5; } // 13 days between the calendars, 1900-2099
function holidayAt(rule, today) {
  const k = rule[0], y0 = ymdOf(today)[0];
  if (k === 'h') { const [m, d] = rule.slice(1).split('-').map(Number), h = toHijri(today); if (!h) return NaN; for (let y = h.y; y <= h.y + 1; y++) { const n = fromHijri(y, m, d); if (n >= today) return n; } return NaN; }
  const inYear = y => {
    if (k === 'e') return easter(y) + +rule.slice(1); if (k === 'o') return easterEast(y) + +rule.slice(1);
    if (k === 'w') { const [, m, w, neg, n] = /^w(\d+)-(\d)-(-?)(\d)$/.exec(rule); if (neg) { const last = Date.UTC(y, +m, 0) / 864e5; return last - (dow(last) - w + 7) % 7; } const first = Date.UTC(y, m - 1, 1) / 864e5; return first + (w - dow(first) + 7) % 7 + (n - 1) * 7; }
    if (k === 'b') { const [m, d, w] = rule.slice(1).split('-').map(Number), n = Date.UTC(y, m - 1, d) / 864e5; return n - (dow(n) - w + 7) % 7; }
    const [m, d] = rule.split('-').map(Number); return Date.UTC(y, m - 1, d) / 864e5;
  };
  return [y0, y0 + 1].map(inYear).find(n => n >= today);
}

// ---- a break every so many minutes. Times are fixed from the start, so a missed one never shifts the rest.
const BREAKMAX = 432e5; // stops by itself after 12 hours
function breakState(start, every, now) { const step = every * 60000, k = Math.floor((now - start) / step), max = Math.floor(BREAKMAX / step); return { k: Math.min(k, max), over: now - start > BREAKMAX + 3e5, next: k < max ? start + (k + 1) * step : 0, since: k > 0 ? now - (start + Math.min(k, max) * step) : Infinity }; }
