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
const rnd = s => () => (s = (s * 16807) % 2147483647) / 2147483647, mixC = (a, b, k) => { const p = a.match(/\d+/g), q = b.match(/\d+/g); return `rgb(${p.slice(0, 3).map((v, i) => Math.round(+v + (q[i] - v) * k))})`; }, fade = (c, o) => c.replace('rgb(', 'rgba(').replace(')', `,${o})`);
// ---- the scene: a sky with depth, clouds that drift, four ranges of hills in haze, and tonight's real moon
const STARS = (() => { const r = rnd(77); return [...Array(120)].map((_, i) => [r(), r() ** 1.35, i < 16 ? 1.2 + r() * .7 : .45 + r() * .6, r() * 6.3, ['#fff', '#fff', '#dfe9ff', '#ffeeda'][Math.floor(r() * 4)]]); })();
// a ridge is a line broken again and again, so near hills are rounder and far ones sharper
const ridge = (seed, n, rough) => { const r = rnd(seed); let a = [.5 + r() * .3, .45 + r() * .4, .5 + r() * .3], k = .34; while (a.length < n) { const b = []; for (let i = 0; i < a.length - 1; i++) b.push(a[i], (a[i] + a[i + 1]) / 2 + (r() - .5) * k); b.push(a[a.length - 1]); a = b; k *= rough; } const lo = Math.min(...a), hi = Math.max(...a); return a.map(v => .32 + .68 * (v - lo) / (hi - lo)); };
const RANGES = [[94, ridge(911, 66, .6), .3], [74, ridge(3571, 60, .55), .55], [55, ridge(1289, 40, .46), .8], [35, ridge(4409, 20, .36), 1]];
const TREES = (() => { const r = rnd(5); return [...Array(15)].map(() => { const g = r() < .5 ? .1 + r() * .24 : .68 + r() * .28; return [g, 5 + r() * 8]; }); })();
const moonAge = () => ((Date.now() - 947182440000) / 2551442877) % 1; // 0 new, .5 full
let scene = null; const sheet_ = (w, h, d) => { const c = document.createElement('canvas'); c.width = Math.round(w * d); c.height = Math.round(h * d); const x = c.getContext('2d'); x.scale(d, d); return [c, x]; };
const puffs = [[17, 190, 46], [29, 150, 36], [53, 230, 50]].map(([seed, w, h]) => ({ seed, w, h, c: null }));
function cloud(p, d) { if (p.c) return p.c; const [c, x] = sheet_(p.w, p.h, d), r = rnd(p.seed * 97); for (let i = 0; i < 34; i++) { const u = r(), t = Math.sin(Math.PI * u), q = p.h * (.14 + .2 * t * r()), px = p.w * (.2 + .6 * u), py = p.h * .66 - r() * p.h * .3 * t, g = x.createRadialGradient(0, 0, 0, 0, 0, q); g.addColorStop(0, 'rgba(255,255,255,.17)'); g.addColorStop(.5, 'rgba(255,255,255,.07)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.save(); x.translate(px, py); x.scale(2.1, 1); x.fillStyle = g; x.fillRect(-q, -q, q * 2, q * 2); x.restore(); } return p.c = c; }
function moonOn(x, px, py, R) {
  const a = moonAge(), k = Math.cos(a * 6.28318), wax = a < .5; let g = x.createRadialGradient(px, py, R * .5, px, py, R * 6); g.addColorStop(0, 'rgba(214,226,255,.36)'); g.addColorStop(.35, 'rgba(200,215,255,.1)'); g.addColorStop(1, 'rgba(200,215,255,0)'); x.fillStyle = g; x.fillRect(px - R * 6, py - R * 6, R * 12, R * 12);
  x.fillStyle = 'rgba(200,214,250,.13)'; x.beginPath(); x.arc(px, py, R, 0, 7); x.fill(); x.save(); x.beginPath(); // the lit side: half a disc, and half an ellipse that adds to it or bites into it
  for (let i = 0; i <= 24; i++) { const v = -Math.PI / 2 + Math.PI * i / 24; x.lineTo(px + (wax ? 1 : -1) * Math.cos(v) * R, py + Math.sin(v) * R); } for (let i = 24; i >= 0; i--) { const v = -Math.PI / 2 + Math.PI * i / 24; x.lineTo(px + (wax ? 1 : -1) * Math.cos(v) * R * k, py + Math.sin(v) * R); } x.closePath();
  g = x.createRadialGradient(px - R * .3, py - R * .35, 0, px, py, R * 1.1); g.addColorStop(0, '#fffdf4'); g.addColorStop(1, '#d6def6'); x.fillStyle = g; x.fill(); x.clip(); for (const [cx, cy, cr] of [[-.28, -.22, .42], [.26, .06, .46], [-.1, .46, .32], [.42, -.42, .26], [-.6, .24, .22]]) { const X = px + cx * R, Y = py + cy * R, q = x.createRadialGradient(X, Y, 0, X, Y, cr * R); q.addColorStop(0, 'rgba(130,146,192,.26)'); q.addColorStop(.6, 'rgba(130,146,192,.15)'); q.addColorStop(1, 'rgba(112,128,176,0)'); x.fillStyle = q; x.fillRect(X - R, Y - R, R * 2, R * 2); } x.restore();
}
function buildScene(w, H, d, h) {
  const c = skyColors(h), [back, x] = sheet_(w, H, d), [front, y] = sheet_(w, 170, d), night = Math.max(0, Math.min(1, h < 12 ? (6.6 - h) / 1.6 : (h - 18) / 1.6)), sun = h >= 6 && h <= 18, p = sun ? (h - 6) / 12 : ((h + 6) % 24) / 12, low = 1 - Math.sin(Math.PI * p), sx = w * (.07 + .86 * p), sy = H - 50 - Math.sin(Math.PI * p) * (sun ? 54 : 46);
  let g = x.createLinearGradient(0, 0, 0, H); g.addColorStop(0, c[0]); g.addColorStop(.55, mixC(c[0], c[1], .55)); g.addColorStop(1, c[1]); x.fillStyle = g; x.fillRect(0, 0, w, H);
  if (night) {
    const r = rnd(4242); x.save(); x.globalAlpha = night; x.translate(w * .5, H * .4); x.rotate(-.5); const L = Math.hypot(w, H) * .62;
    for (const [o, q, col] of [[-.55, .3, '120,140,255'], [-.1, .36, '176,128,255'], [.35, .3, '110,190,255'], [.7, .24, '255,150,200']]) { g = x.createRadialGradient(L * o, 0, 0, L * o, 0, L * q); g.addColorStop(0, `rgba(${col},.13)`); g.addColorStop(1, `rgba(${col},0)`); x.save(); x.scale(1, .42); x.fillStyle = g; x.fillRect(-L * 1.3, -L, L * 2.6, L * 2); x.restore(); }
    for (let i = 0; i < 420; i++) { const u = (r() * 2 - 1) * L, v = (r() + r() + r() - 1.5) * H * .2, z = .35 + r() * .55; x.fillStyle = `rgba(255,255,255,${(.12 + r() * .34).toFixed(2)})`; x.fillRect(u, v, z, z); } x.restore();
    for (const [a, b, q, , col] of STARS.slice(16)) { x.globalAlpha = night * .62; x.fillStyle = col; x.beginPath(); x.arc(a * w, b * (H - 90), q, 0, 7); x.fill(); } x.globalAlpha = 1;
  }
  if (sun) {
    const R = 15 + low * 5, warm = low > .55 ? '255,176,104' : '255,220,150'; g = x.createRadialGradient(sx, sy, 0, sx, sy, 190); const lum = .42 + .58 * low, al = v => (v * lum).toFixed(3); g.addColorStop(0, `rgba(${warm},.62)`); g.addColorStop(.12, `rgba(${warm},${al(.34)})`); g.addColorStop(.4, `rgba(${warm},${al(.12)})`); g.addColorStop(1, `rgba(${warm},0)`); x.fillStyle = g; x.fillRect(0, 0, w, H);
    x.save(); x.scale(1, .3); g = x.createRadialGradient(sx, (H - 60) / .3, 0, sx, (H - 60) / .3, w * .75); g.addColorStop(0, `rgba(${warm},${(.07 + low * .33).toFixed(2)})`); g.addColorStop(1, `rgba(${warm},0)`); x.fillStyle = g; x.fillRect(0, 0, w, H / .3); x.restore();

    // a breath of shade where the words are, so they read well in front of the glow
    x.save(); x.translate(w / 2, H * .52); x.scale(1, H / w * .62); const T = Math.min(w, H * 1.3) * .62; x.scale(T / w * 1.6, 1); g = x.createRadialGradient(0, 0, 0, 0, 0, w * .62); g.addColorStop(0, fade(c[0], .5)); g.addColorStop(.55, fade(c[0], .36)); g.addColorStop(1, fade(c[0], 0)); x.fillStyle = g; x.fillRect(-w, -w, w * 2, w * 2); x.restore();
    g = x.createRadialGradient(sx - R * .25, sy - R * .3, 0, sx, sy, R); g.addColorStop(0, '#fffbe8'); g.addColorStop(1, low > .55 ? '#ffcf8a' : '#ffe39f'); x.fillStyle = g; x.beginPath(); x.arc(sx, sy, R, 0, 7); x.fill();
  } else moonOn(x, sx, sy, 15);
  // hills: the farther, the closer to the colour of the air, and mist lies at the foot of each
  const F = 170, air = mixC(c[1], c[0], .12), lit = sun ? (low > .55 ? '255,190,130' : '255,236,190') : '190,206,255';
  RANGES.forEach(([rh, pts, near], i) => {
    const col = mixC(air, c[2], near), at = k => [k / (pts.length - 1) * w, F - rh * pts[k]]; y.beginPath(); y.moveTo(0, F); y.lineTo(...at(0)); for (let k = 1; k < pts.length; k++) { const [ax, ay] = at(k - 1), [bx, by] = at(k), m = (ax + bx) / 2; if (i < 2) y.lineTo(bx, by); else y.bezierCurveTo(m, ay, m, by, bx, by); } y.lineTo(w, F); y.closePath();
    const gr = y.createLinearGradient(0, F - rh, 0, F - (i < 3 ? RANGES[i + 1][0] * .3 : 0)); gr.addColorStop(0, col); gr.addColorStop(1, i < 3 ? mixC(col, air, .42) : c[2]); y.fillStyle = gr; y.fill();
    y.save(); y.clip(); const lx = sx, ly = F - (H - sy), q = y.createRadialGradient(lx, ly, 0, lx, ly, 150); q.addColorStop(0, `rgba(${lit},${((sun ? .3 : .16) * (1 - near * .6)).toFixed(2)})`); q.addColorStop(1, `rgba(${lit},0)`); y.fillStyle = q; y.fillRect(0, 0, w, F); y.restore();
    if (i === 3) { y.fillStyle = c[2]; for (const [u, z] of TREES) { const k = u * (pts.length - 1), n = Math.floor(k), ty = F - rh * (pts[n] + (pts[Math.min(n + 1, pts.length - 1)] - pts[n]) * (k - n)) + 2, tx = u * w; y.beginPath(); for (let t = 0; t < 3; t++) { const b = ty - z * t * .3, hw = z * (.34 - t * .08); y.moveTo(tx - hw, b); y.lineTo(tx, b - z * .62); y.lineTo(tx + hw, b); } y.rect(tx - .7, ty - 1, 1.4, 4); y.fill(); } }
  });
  return { back, front, night, sun, low, sx, sy, warm: sun && low > .5 };
}
function drawSky(cv, h, moving) {
  const w = cv.clientWidth, H = cv.clientHeight; if (!w || !H) return;
  const d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(w * d); cv.height = Math.round(H * d); }
  const key = [w, H, d, h.toFixed(2), tint].join(); if (!scene || scene.key !== key) { scene = buildScene(w, H, d, h); scene.key = key; }
  const x = cv.getContext('2d'), { back, front, night, warm } = scene, now = Date.now() / 1000; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(back, 0, 0); x.setTransform(d, 0, 0, d, 0, 0);
  if (night) {
    for (const [a, b, r, ph, col] of STARS.slice(0, 16)) { const k = moving ? .55 + .45 * Math.sin(now * 1.3 + ph) : .8, X = a * w, Y = b * (H - 120), q = r * 5; x.globalAlpha = night * k; const g = x.createRadialGradient(X, Y, 0, X, Y, q); g.addColorStop(0, col); g.addColorStop(.22, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(X - q, Y - q, q * 2, q * 2); }
    // now and then, a shooting star
    const n = Math.floor(now / 11), u = (now % 11) / 1.1; if (moving && u < 1) { const r = rnd(n * 7 + 3); r(); const X = w * (.25 + r() * .7) - u * 150, Y = H * (.05 + r() * .25) + u * 70, g = x.createLinearGradient(X, Y, X + 74, Y - 34); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.globalAlpha = night * Math.sin(Math.PI * u) * .9; x.strokeStyle = g; x.lineWidth = 1.6; x.lineCap = 'round'; x.beginPath(); x.moveTo(X, Y); x.lineTo(X + 74, Y - 34); x.stroke(); }
  }
  for (const [i, y0, v, o, z] of [[0, .5, 2.6, .5, 1], [1, .36, 1.7, .3, .8], [2, .64, 3.6, .62, 1.15], [1, .58, 2.2, .4, .9]]) { const p = puffs[i], W = p.w * z, span = w + W * 2, X = (y0 * 977 + (moving ? now * v : 40)) % span - W; x.globalAlpha = o * (night ? .3 : 1) * (warm ? .7 : .58); x.drawImage(cloud(p, d), X, (H - 150) * y0 + 34, W, p.h * z); }
  x.globalAlpha = 1; x.setTransform(1, 0, 0, 1, 0, 0); x.drawImage(front, 0, cv.height - front.height);
}
