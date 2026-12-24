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
