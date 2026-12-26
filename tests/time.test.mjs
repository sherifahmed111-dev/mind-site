// node tests/time.test.mjs  — compares our time maths with Python's zoneinfo (an independent implementation).
import { readFileSync } from 'fs'; import { execFileSync } from 'child_process'; import assert from 'assert';
const src = n => readFileSync(new URL('../src/time/' + n, import.meta.url), 'utf8');
const L = new Function(src('lib.js') + src('cities.js') + 'return {zoneParts,offsetMin,wallToInstant,split,clock,streak,dayKey,ics,readLink,makeLink,dayDiff,CITIES,toDay,fromDay,ymd,workdays,nextBirthday,planSteps,addMonths,isoWeek,dayOfYear,monthRows,fairIndex,dow,flow,trackPlan,chNumber,seeded,shuffled,beats,starsOf,readRival,lookBack,toHijri,fromHijri,nextPay,nextDow,yearly,blackFriday,HJ0,HJYEARS,HOLS,holidayAt,breakState}')();
const zones = [...new Set(L.CITIES.map(c => c.z))];
const py = `
import json,sys,random
from datetime import datetime,timezone,timedelta
from zoneinfo import ZoneInfo
random.seed(7);out=[]
for z in json.loads(sys.argv[1]):
  t=ZoneInfo(z)
  for _ in range(60):
    ts=random.randrange(1767225600,1861833600,60)
    d=datetime.fromtimestamp(ts,t); w=d.replace(tzinfo=None,second=0)
    a=w.replace(tzinfo=t,fold=0); valid=a.astimezone(timezone.utc).astimezone(t).replace(tzinfo=None)==w
    out.append([z,ts,int(d.utcoffset().total_seconds()//60),[w.year,w.month,w.day,w.hour,w.minute],int(a.timestamp())])
print(json.dumps(out))`;
const rows = JSON.parse(execFileSync('python3', ['-c', py, JSON.stringify(zones)], { maxBuffer: 1e8 }));
const bad = {};
let n = 0;
for (const [z, ts, off, w, inst] of rows) { n++; if (L.offsetMin(ts * 1000, z) !== off || L.wallToInstant(...w, z) !== inst * 1000) (bad[z] ||= []).push(new Date(ts * 1000).toISOString()); }
console.log(n, 'zone checks,', zones.length, 'zones; mismatches:', bad);
assert.equal(L.CITIES.length, new Set(L.CITIES.map(c => c.en)).size, 'city names are unique');
assert.equal(L.clock(300000), '05:00'); assert.equal(L.clock(3600000), '1:00:00'); assert.equal(L.clock(-5), '00:00'); assert.equal(L.clock(59001), '01:00');
assert.deepEqual(L.split(90061000), { d: 1, h: 1, m: 1, s: 1 });
assert.deepEqual(L.readLink(L.makeLink(1.8e12, 'فرح & سفر #1')), { t: 1.8e12, n: 'فرح & سفر #1' });
assert.equal(L.readLink('#x=1'), null); assert.equal(L.readLink('#t=abc'), null); assert.equal(L.readLink('#t=9e99'), null);
const day = new Date(2026, 11, 24, 12); assert.equal(L.streak({ '2026-12-23': 5, '2026-12-22': 5 }, day), 2); assert.equal(L.streak({ '2026-12-22': 5 }, day), 0);
// a time skipped by the clock change (New York, 14 March 2027, 02:30) moves forward to 03:30
assert.equal(L.zoneParts(L.wallToInstant(2027, 3, 14, 2, 30, 'America/New_York'), 'America/New_York').hour, 3);
assert.ok(L.ics('a,b;c\nd', 1.8e12, 60, 1.8e12).includes('SUMMARY:a\\,b\\;c\\nd'));
// ages, date gaps and workdays, checked against Python (dateutil and a day-by-day count)
const py2 = `
import json,random
from datetime import date,timedelta
from dateutil.relativedelta import relativedelta as R
random.seed(3);o=[]
for i in range(3000):
  a=date(1900,1,1)+timedelta(random.randrange(46000)); b=a+timedelta(random.randrange(0,36000 if i%2 else 900))
  if i%7==0: a=date(random.choice(range(1904,2025,4)),2,29); b=max(a,b)
  r=R(b,a); off=random.choice([(6,0),(5,6),(0,),(5,)])
  w=sum((a+timedelta(k)).isoweekday()%7 not in off for k in range(min((b-a).days,800))) if (b-a).days<=800 else None
  o.append([a.isoformat(),b.isoformat(),r.years,r.months,r.days,(b-a).days,off,w])
print(json.dumps(o))`;
let k = 0;
for (const [a, b, y, m, d, n, off, w] of JSON.parse(execFileSync('python3', ['-c', py2], { maxBuffer: 1e8 }))) {
  const A = L.toDay(a), B = L.toDay(b); assert.equal(B - A, n); assert.deepEqual(L.ymd(A, B), { y, m, d }, a + ' ' + b); if (w !== null) assert.equal(L.workdays(A, B, off), w, a + ' ' + b + ' ' + off); k++;
}
console.log(k, 'date checks');
assert.ok(Number.isNaN(L.toDay('2026-02-30')));
assert.equal(L.fromDay(L.nextBirthday(L.toDay('2000-02-29'), L.toDay('2026-12-24'))), '2027-02-28');
assert.equal(L.nextBirthday(L.toDay('1990-12-24'), L.toDay('2026-12-24')), L.toDay('2026-12-24'));
const wk = JSON.parse(execFileSync('python3', ['-c', `
import json
from datetime import date,timedelta
d=date(1900,1,1);print(json.dumps([[(d+timedelta(i)).isoformat(),(d+timedelta(i)).isocalendar()[1],(d+timedelta(i)).timetuple().tm_yday] for i in range(109500)]))`], { maxBuffer: 1e8 }));
for (const [d, w, y] of wk) { const n = L.toDay(d); assert.equal(L.isoWeek(n), w, d); assert.equal(L.dayOfYear(n), y, d); } console.log(wk.length, 'week-number checks');
for (const first of [0, 1, 6]) for (let y = 1900; y < 2201; y += 7) for (let m = 0; m < 12; m++) { const r = L.monthRows(y, m, first).flat(), len = new Date(Date.UTC(y, m + 1, 0)).getUTCDate(); assert.equal(r.filter(n => new Date(n * 864e5).getUTCMonth() === m).length, len); assert.equal(L.dow(r[0]), first); }
{ const { webcrypto } = await import('crypto'), n = 7, N = 140000, c = Array(n).fill(0); for (let i = 0; i < N; i++) c[L.fairIndex(n, () => webcrypto.getRandomValues(new Uint32Array(1))[0])]++; const chi = c.reduce((a, x) => a + (x - N / n) ** 2 / (N / n), 0); console.log('wheel fairness chi2', chi.toFixed(1), '(should stay under 30)'); assert.ok(chi < 30); assert.equal(L.fairIndex(7, (v => () => v.shift())([4294967295, 8])), 1); }
assert.deepEqual(L.planSteps(20, 10, 2), [['ready', 10, 1], ['work', 20, 1], ['rest', 10, 1], ['work', 20, 2]]);
{ const M = 60000, it = [{ min: 30 }, { min: 20 }, { min: 10 }], f = (a, now) => { const r = L.flow(a, 0, now); return [r.live, r.end / M, r.rows.map(x => x.s / M + '-' + x.e / M).join()]; };
  assert.deepEqual(f(it, -5 * M), [0, 60, '0-30,30-50,50-60']); assert.deepEqual(f(it, 45 * M), [0, 75, '0-45,45-65,65-75']);
  assert.deepEqual(f([{ min: 30, done: 20 * M }, ...it.slice(1)], 25 * M), [1, 50, '0-20,20-40,40-50']); assert.deepEqual(f([{ min: 30, done: 20 * M }], 90 * M), [-1, 20, '0-20']); assert.deepEqual(L.flow([], 5, 9), { rows: [], live: -1, end: 5 }); }
{ const sz = { a: 42, tick: 10, none: 1 }, at = p => { let n = 0; return p.map(([k, f]) => { const s = n; n += f; return [k, s * 36, f]; }).filter(x => x[0] !== 'none'); };
  assert.deepEqual(at(L.trackPlan([{ at: 3600000, clip: 'a', times: 2 }], sz)), [['a', 3600000, 42], ['a', 3601512, 42]]);
  assert.deepEqual(at(L.trackPlan([{ at: 1800, clip: 'tick', times: 1 }, { at: 1980, clip: 'a', times: 5 }, { at: 3600, clip: 'tick', times: 1 }], sz)), [['tick', 1800, 5], ['a', 1980, 42], ['a', 3492, 3], ['tick', 3600, 10]]); }
assert.ok(L.ics('x', 1.8e12, 15, 1.8e12, true).includes('BEGIN:VALARM'));
// daily challenge and diary
assert.equal(L.chNumber('2026-12-26'), 1); assert.equal(L.chNumber('2027-12-26'), 366);
{ const a = L.shuffled([...Array(40).keys()], L.seeded(7936)), b = L.shuffled([...Array(40).keys()], L.seeded(7936)); assert.deepEqual(a, b); assert.deepEqual([...a].sort((x, y) => x - y), [...Array(40).keys()]); assert.notDeepEqual(a, L.shuffled([...Array(40).keys()], L.seeded(7937))); const r = L.seeded(5); let m = 0; for (let i = 0; i < 1e5; i++) { const v = r(); assert.ok(v >= 0 && v < 1); m += v; } assert.ok(Math.abs(m / 1e5 - .5) < .01); }
assert.ok(L.beats(true, 9, 10) && !L.beats(true, 10, 10) && L.beats(false, 11, 10) && L.beats(true, 5, undefined)); assert.deepEqual([L.starsOf(true, [10, 20], 10), L.starsOf(true, [10, 20], 15), L.starsOf(false, [90, 80], 70)], [3, 2, 1]);
assert.equal(L.readRival('#d=2026-12-26&s=12.34', '2026-12-26'), 12.34); for (const h of ['#d=2026-12-25&s=5', '#d=2026-12-26&s=-5', '#d=2026-12-26&s=<b>', '#d=2026-12-26&s=1e9', '#d=2026-12-26', '']) assert.equal(L.readRival(h, '2026-12-26'), null);
{ const m = { '2027-12-19': 1, '2027-11-26': 1, '2026-12-26': 1, '2025-12-26': 1, '2027-12-25': 1 }; assert.deepEqual(L.lookBack(m, '2027-12-26'), [{ k: '2027-12-19', n: 1, u: 'week' }, { k: '2027-11-26', n: 1, u: 'month' }, { k: '2026-12-26', n: 1, u: 'year' }, { k: '2025-12-26', n: 2, u: 'year' }]); assert.deepEqual(L.lookBack({ '2027-02-28': 1 }, '2028-02-29'), [{ k: '2027-02-28', n: 1, u: 'year' }]); }
// Hijri: every day of the table against ICU, and the Saudi Ministry of Finance 2026 payroll dates
{ const f = new Intl.DateTimeFormat('en-u-ca-islamic-umalqura', { year: 'numeric', month: 'numeric', day: 'numeric', timeZone: 'UTC' }); let n = 0;
  for (let d = L.HJ0; d < L.HJYEARS[158]; d++) { const h = L.toHijri(d), p = f.formatToParts(d * 864e5).filter(x => x.type !== 'literal' && x.type !== 'era').map(x => parseInt(x.value)); assert.deepEqual([h.m, h.d, h.y], p); assert.equal(L.fromHijri(h.y, h.m, h.d), d); n++; }
  assert.equal(L.toHijri(L.HJ0 - 1), null); assert.equal(L.toHijri(L.HJYEARS[158]), null); assert.ok(Number.isNaN(L.fromHijri(1448, 13, 1)) && Number.isNaN(L.fromHijri(1501, 1, 1))); console.log(n, 'hijri days');
  for (const [g, y, m, d] of [['2026-03-26', 1447, 10, 7], ['2026-04-27', 1447, 11, 10], ['2026-06-28', 1448, 1, 13], ['2026-07-27', 1448, 2, 13], ['2026-08-27', 1448, 3, 14], ['2026-10-27', 1448, 5, 16], ['2026-11-26', 1448, 6, 16], ['2026-12-27', 1448, 7, 18]]) { assert.deepEqual(L.toHijri(L.toDay(g)), { y, m, d }, g); assert.equal(L.fromDay(L.nextPay(L.toDay(g.slice(0, 8) + '02'), 'sa')), g); } }
{ const D = L.toDay, F = L.fromDay; assert.equal(F(L.nextPay(D('2026-12-26'), 'last')), '2026-12-31'); assert.equal(F(L.nextPay(D('2026-12-28'), 'sa')), '2027-01-27'); assert.equal(F(L.nextPay(D('2027-02-27'), 'last')), '2027-02-28'); assert.equal(F(L.nextPay(D('2026-12-26'), 5)), '2027-01-05'); assert.equal(F(L.nextPay(D('2026-12-26'), 26)), '2026-12-26');
  assert.equal(F(L.nextDow(5)(D('2026-12-26'))), '2027-01-01'); assert.equal(F(L.nextDow(6)(D('2026-12-26'))), '2026-12-26'); assert.equal(F(L.yearly(12, 25)(D('2026-12-26'))), '2027-12-25'); for (const [a, b] of [['2026-01-01', '2026-11-27'], ['2026-11-28', '2027-11-26'], ['2028-01-01', '2028-11-24'], ['2029-01-01', '2029-11-23']]) assert.equal(F(L.blackFriday(D(a))), b); }
// holidays: 2027 in Egypt and moving dates elsewhere, against published lists
{ const D = L.toDay, F = L.fromDay, on = (c, id, from) => F(L.holidayAt(L.HOLS[c].find(x => x[0] === id)[1], D(from)));
  for (const [c, id, d] of [['Egypt', 'cop', '2027-01-07'], ['Egypt', 'jan25', '2027-01-25'], ['Egypt', 'fitr', '2027-03-09'], ['Egypt', 'sham', '2027-05-03'], ['Egypt', 'araf', '2027-05-15'], ['Egypt', 'adha', '2027-05-16'], ['Egypt', 'hny', '2027-06-06'], ['Egypt', 'mawlid', '2027-08-14'], ['Egypt', 'oct6', '2027-10-06'], ['United States', 'mlk', '2027-01-18'], ['United States', 'mem', '2027-05-31'], ['United States', 'thx', '2027-11-25'], ['United Kingdom', 'gf', '2027-03-26'], ['United Kingdom', 'sum', '2027-08-30'], ['Canada', 'vic', '2027-05-24'], ['France', 'whit', '2027-05-17'], ['Portugal', 'corp', '2027-05-27'], ['Mexico', 'juar', '2027-03-15'], ['Qatar', 'sport', '2027-02-09']]) assert.equal(on(c, id, '2027-01-01'), d, c + id);
  for (const [y, d] of [[2026, '04-13'], [2028, '04-17'], [2029, '04-09'], [2030, '04-29']]) assert.equal(on('Egypt', 'sham', y + '-01-01'), y + '-' + d);
  for (const c in L.HOLS) for (const [id, r] of L.HOLS[c]) for (let n = D('2026-01-01'); n < D('2030-01-01'); n += 41) { const h = L.holidayAt(r, n); assert.ok(h >= n && h <= n + 401, c + id + F(n)); } }
{ const H = 36e5, b = (e, n) => L.breakState(0, e, n); assert.deepEqual([b(60, 10).k, b(60, 10).next], [0, H]); assert.deepEqual([b(60, H).k, b(60, H).since, b(60, H).next], [1, 0, 2 * H]); assert.equal(b(60, 12 * H).next, 0); assert.equal(b(90, 12 * H - 1).next, 12 * H); assert.ok(!b(60, 12 * H + 1e5).over && b(60, 12 * H + 4e5).over); }
assert.deepEqual(bad, {}); console.log('all passed');
