// Word tables for phones whose browser cannot name units or relative days, plus Hijri month names and month lengths.
// Run once with a current Node: node tools/node/intl.mjs
import { writeFileSync } from 'fs';
const L = { ar: 'ar-EG-u-nu-latn-ca-gregory', en: 'en-GB', es: 'es', fr: 'fr', de: 'de', pt: 'pt-BR', tr: 'tr', id: 'id' }, out = {};
const SAMPLE = [0, 1, 2, 3, 11, 100];
for (const [l, loc] of Object.entries(L)) {
  const pr = new Intl.PluralRules(loc), u = {}, rel = {}, auto = {}, nf = new Intl.NumberFormat(loc);
  for (const unit of ['second', 'minute', 'hour', 'day', 'week', 'month', 'year']) {
    u[unit] = {}; rel[unit] = [{}, {}]; const f = new Intl.NumberFormat(loc, { style: 'unit', unit, unitDisplay: 'long' }), r = new Intl.RelativeTimeFormat(loc);
    for (const n of SAMPLE) { const c = pr.select(n), put = s => s.replace(nf.format(n), '{0}'); u[unit][c] ??= put(f.format(n)); rel[unit][0][c] ??= put(r.format(-n || -0, unit)); rel[unit][1][c] ??= put(r.format(n, unit)); }
  }
  const a = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' }); for (const n of [-1, 0, 1]) auto[n] = a.format(n, 'day');
  const hm = new Intl.DateTimeFormat((l === 'ar' ? 'ar' : loc) + '-u-ca-islamic-umalqura', { month: 'long', timeZone: 'UTC' }), months = [];
  for (let d = Date.UTC(2026, 5, 20); months.length < 12; d += 864e5) { const m = hm.formatToParts(d).find(p => p.type === 'month').value; if (!months.includes(m)) months.push(m); }
  const first = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { month: 'numeric', timeZone: 'UTC' }), i0 = +first.formatToParts(Date.UTC(2026, 5, 20)).find(p => p.type === 'month').value - 1;
  const hijri = Array(12); months.forEach((m, i) => hijri[(i0 + i) % 12] = m);
  out[l] = { u, rel, auto, hijri };
}
// Umm al-Qura month lengths, 1343-1500 AH: one bit per month, set = 30 days
const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }), get = d => { const p = Object.fromEntries(f.formatToParts(d * 864e5).map(p => [p.type, parseInt(p.value)])); return [p.year, p.month, p.day]; };
let d = Date.UTC(1924, 6, 1) / 864e5; while (!(get(d)[0] === 1343 && get(d)[1] === 1 && get(d)[2] === 1)) d++;
const start = d, years = []; for (let y = 1343; y <= 1500; y++) { let bits = 0; for (let m = 0; m < 12; m++) { let n = 29; if (get(d + 29)[2] === 30) { n = 30; bits |= 1 << m; } d += n; } years.push(bits.toString(36).padStart(3, '0')); }
writeFileSync(new URL('../../src/time/intl.json', import.meta.url), JSON.stringify(out)); console.log('start', start, 'end', d, years.join('')); console.log(out.ar.hijri, out.en.hijri, out.tr.hijri, JSON.stringify(out.ar.u.day), JSON.stringify(out.ar.rel.week), out.ar.auto);
