// The living sky. h is the hour (0-24, may be fractional). Timers pass their own hour, so a timer is one whole day: it starts at sunrise and ends at sunset.
const SKYKEYS = [[0, '0a1230', '1d2c5e', '060b1c'], [4.5, '10193f', '35376f', '0a1026'], [6, '2a3270', 'a5546a', '1a1a3c'], [7.5, '235a98', '9c6054', '16304f'], [10, '1a5fa4', '3478ad', '123a5c'], [14, '155c9f', '2f75ad', '10385a'], [16.5, '1f5a94', '8a5f58', '182f4d'], [18, '33316f', 'ab5145', '1b1a3a'], [19.5, '1d2356', '633f69', '10122c'], [21, '0f1840', '26346c', '080e22'], [24, '0a1230', '1d2c5e', '060b1c']];
const hex = s => [0, 2, 4].map(i => parseInt(s.substr(i, 2), 16));
// The site colour turns every sky colour towards a hue and keeps its lightness, so white text stays readable.
const TINTS = { pink: [326, 344, 300], lav: [262, 292, 250], mint: [176, 162, 190, .78], sun: [350, 18, 330, .9], aqua: [194, 182, 204, 0.68, 1.4], blue: [230, 250, 236, 1.20, 1.3], orange: [16, 32, 8, 0.80, 1.5], clay: [12, 20, 8, 0.94, 0.72], green: [136, 104, 146, 0.76, 0.95], blush: [340, 356, 330, 1.06, 0.95] }; let tint = null;
const setTint = k => { tint = TINTS[k] || null; };
function tinted([r, g, b], hue, dim, sat) { const a = Math.max(r, g, b) / 255, z = Math.min(r, g, b) / 255, l = (a + z) / 2 * dim, s = Math.min(.62, .2 + (a - z) / (1 - Math.abs(a + z - 1) || 1) * .55) * sat, c = (1 - Math.abs(2 * l - 1)) * s, f = n => { const k = (n + hue / 30) % 12; return Math.round(255 * (l - c / 2 * Math.max(-1, Math.min(k - 3, 9 - k, 1)))); }; return [f(0), f(8), f(4)]; }
function skyColors(h) {
  h = Math.min(24, Math.max(0, h)); let i = 0; while (h > SKYKEYS[i + 1][0]) i++;
  const a = SKYKEYS[i], b = SKYKEYS[i + 1], f = (h - a[0]) / (b[0] - a[0]);
  return [1, 2, 3].map(k => { const p = hex(a[k]), q = hex(b[k]); let v = p.map((v, j) => Math.round(v + (q[j] - v) * f)); if (tint) v = tinted(v, tint[k - 1], tint[3] || 1, tint[4] || 1); return `rgb(${v})`; });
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
