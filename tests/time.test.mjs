// node tests/time.test.mjs  — compares our time maths with Python's zoneinfo (an independent implementation).
import { readFileSync } from 'fs'; import { execFileSync } from 'child_process'; import assert from 'assert';
const src = n => readFileSync(new URL('../src/time/' + n, import.meta.url), 'utf8');
const L = new Function(src('lib.js') + src('cities.js') + 'return {zoneParts,offsetMin,wallToInstant,split,clock,streak,dayKey,ics,readLink,makeLink,dayDiff,CITIES}')();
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
assert.deepEqual(bad, {}); console.log('all passed');
