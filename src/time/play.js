// ---- toy sounds. Every sound is a small recipe, so they can also be rendered and measured offline: FX.name(ctx, out, time, x)
const env = (c, out, at, peak, len, attack = .004) => { const g = c.createGain(); g.gain.setValueAtTime(.0001, at); g.gain.exponentialRampToValueAtTime(peak, at + attack); g.gain.exponentialRampToValueAtTime(.0001, at + len); g.connect(out); return g; };
// path: [[seconds, Hz], ...] is the melody line of one voice
function voice(c, out, at, type, path, peak, len, o = {}) {
  const s = c.createOscillator(); s.type = type; s.frequency.setValueAtTime(path[0][1], at); for (const [d, f] of path.slice(1)) s.frequency.exponentialRampToValueAtTime(f, at + d);
  if (o.vib) { const l = c.createOscillator(), a = c.createGain(); l.type = o.vibType || 'sine'; l.frequency.value = o.vib[0]; a.gain.value = o.vib[1]; l.connect(a).connect(s.frequency); l.start(at); l.stop(at + len + .05); }
  const g = env(c, out, at, peak, len, o.attack);
  if (o.formants) for (const [f0, f1, q, v] of o.formants) { const b = c.createBiquadFilter(), k = c.createGain(); b.type = 'bandpass'; b.Q.value = q; b.frequency.setValueAtTime(f0, at); b.frequency.exponentialRampToValueAtTime(f1, at + len); k.gain.value = v; s.connect(b).connect(k).connect(g); } else s.connect(g);
  s.start(at); s.stop(at + len + .05);
}
const noises = new WeakMap();
function hiss(c, out, at, type, f0, f1, q, peak, len, attack) {
  let b = noises.get(c); if (!b) { b = c.createBuffer(1, c.sampleRate, c.sampleRate); const d = b.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; noises.set(c, b); }
  const s = c.createBufferSource(), f = c.createBiquadFilter(); s.buffer = b; s.loop = true; f.type = type; f.Q.value = q; f.frequency.setValueAtTime(f0, at); f.frequency.exponentialRampToValueAtTime(f1, at + len); s.connect(f).connect(env(c, out, at, peak, len, attack)); s.start(at, Math.random() * .9); s.stop(at + len + .05);
}
const rand2 = (a, b) => a + Math.random() * (b - a), PENTA = [0, 2, 4, 7, 9], noteHz = i => 196 * 2 ** (Math.floor(i / 5) + PENTA[i % 5] / 12);
const FX = {
  pop(c, o, t, x = Math.random()) { const f = 520 + x * 620; voice(c, o, t, 'sine', [[0, f * 1.7], [.05, f * .35]], .85, .075, { attack: .001 }); hiss(c, o, t, 'bandpass', 2600, 900, 1, .5, .03, .001); },
  sheet(c, o, t) { [0, 2, 4, 7].forEach((n, i) => FX.string(c, o, t + i * .08, n + 5)); },
  string(c, o, t, i = 5) { const f = noteHz(i); voice(c, o, t, 'triangle', [[0, f]], .42, 2.1); voice(c, o, t, 'sine', [[0, f * 2.003]], .16, 1.1); voice(c, o, t, 'sine', [[0, f * 3.01]], .07, .4); hiss(c, o, t, 'bandpass', f * 6, f * 4, 2, .1, .02, .001); },
  squish(c, o, t) { const f = rand2(.8, 1.25); hiss(c, o, t, 'bandpass', 380 * f, 1500 * f, 7, 2.6, .17, .02); hiss(c, o, t + .1, 'bandpass', 1300 * f, 420 * f, 8, 2.4, .16, .02); voice(c, o, t, 'sine', [[0, 130 * f], [.12, 240 * f], [.26, 110 * f]], .4, .28, { vib: [31, 45] }); },
  boing(c, o, t) { const f = rand2(.85, 1.2); voice(c, o, t, 'triangle', [[0, 150 * f], [.09, 430 * f], [.75, 210 * f]], .75, .8, { vib: [17, 70] }); voice(c, o, t, 'sawtooth', [[0, 300 * f], [.09, 860 * f], [.6, 420 * f]], .08, .6, { vib: [17, 140] }); },
  puff(c, o, t, x = .5) { hiss(c, o, t, 'bandpass', 700 + 900 * x, 1100 + 1400 * x, 1.4, .5, .2, .06); voice(c, o, t, 'sawtooth', [[0, 500 + 700 * x], [.16, 620 + 1000 * x]], .05, .18, { attack: .04, vib: [40, 60] }); },
  fly(c, o, t, x = 1) { const n = .7 + x * 1.3; voice(c, o, t, 'sawtooth', [[0, 330], [n * .3, 420], [n, 90]], .8, n, { attack: .02, vib: [27, 60], vibType: 'square', formants: [[900, 500, 1.5, 1.1], [2100, 900, 3, .8]] }); hiss(c, o, t, 'highpass', 2500, 1200, .7, .12, n, .02); },
  bang(c, o, t) { hiss(c, o, t, 'lowpass', 7000, 300, .7, 1.3, .22, .001); voice(c, o, t, 'sine', [[0, 260], [.14, 48]], .95, .24, { attack: .001 }); [0, 4, 7, 12].forEach((n, i) => voice(c, o, t + .16 + i * .06, 'sine', [[0, 880 * 2 ** (n / 12)]], .2, .4)); },
  smash(c, o, t) { hiss(c, o, t, 'highpass', 3000, 1800, .8, .9, .3, .001); hiss(c, o, t, 'lowpass', 900, 120, .7, .9, .12, .001); for (let i = 0; i < 26; i++) { const d = Math.random() ** 1.8 * .8, f = rand2(1900, 7200); voice(c, o, t + d, 'sine', [[0, f], [.1, f * .985]], .24 * (1 - d * .8), rand2(.06, .32), { attack: .001 }); } },
  tick(c, o, t, x = .5) { voice(c, o, t, 'triangle', [[0, 1100 + 900 * x], [.02, 700 + 400 * x]], .3, .03, { attack: .001 }); },
  inhale(c, o, t) { [0, 7, 12].forEach((n, i) => voice(c, o, t, 'sine', [[0, 174.6 * 2 ** (n / 12)]], .2 - i * .04, 4.4, { attack: 2.6 })); hiss(c, o, t, 'bandpass', 380, 900, .8, .09, 4, 3); },
  exhale(c, o, t) { [0, 5, 9].forEach((n, i) => voice(c, o, t, 'sine', [[0, 130.8 * 2 ** (n / 12)]], .24 - i * .05, 6.2, { attack: 1 })); hiss(c, o, t, 'bandpass', 900, 260, .8, .1, 5.8, 1); },
  chime(c, o, t, x = .5) { const f = noteHz(10 + Math.floor(x * 9.99)); voice(c, o, t, 'sine', [[0, f]], .3, 1.1, { attack: .003 }); voice(c, o, t, 'sine', [[0, f * 2.76]], .07, .35, { attack: .002 }); },
  // the silly ones
  duck(c, o, t) { for (const [d, k] of [[0, 1], [.2, .92]]) voice(c, o, t + d, 'sawtooth', [[0, 250 * k], [.04, 330 * k], [.15, 215 * k]], 1.1, .17, { attack: .008, formants: [[1150, 850, 5, 1.6], [2500, 2100, 7, 1.1]] }); },
  toot(c, o, t) { const n = rand2(.45, 1.1), f = rand2(70, 115); voice(c, o, t, 'sawtooth', [[0, f], [n * .4, f * rand2(1.1, 1.7)], [n, f * rand2(.55, 1.5)]], 1.3, n, { attack: .015, vib: [rand2(24, 38), 30], vibType: 'square', formants: [[420, 300, 1.6, 1.5], [1100, 600, 3, .8]] }); },
  frog(c, o, t) { for (const d of [0, .3]) voice(c, o, t + d, 'square', [[0, 105], [.12, 165], [.24, 135]], 1.2, .25, { attack: .02, vib: [44, 60], vibType: 'square', formants: [[520, 950, 4, 1.6], [1500, 1900, 6, .8]] }); },
  chicken(c, o, t) { for (const d of [0, .14, .28]) voice(c, o, t + d, 'sawtooth', [[0, 420], [.03, 560], [.09, 380]], 1, .1, { formants: [[1300, 1000, 4, 1.6], [2900, 2600, 6, 1]] }); voice(c, o, t + .46, 'sawtooth', [[0, 480], [.12, 980], [.42, 520]], 1.1, .45, { attack: .02, vib: [28, 30], formants: [[1200, 1500, 3, 1.6], [2900, 3100, 6, 1]] }); },
  cat(c, o, t) { voice(c, o, t, 'sawtooth', [[0, 480], [.2, 760], [.75, 420]], 1.1, .8, { attack: .06, vib: [6, 14], formants: [[700, 1500, 4, 1.5], [2300, 1000, 5, 1]] }); },
  cow(c, o, t) { voice(c, o, t, 'sawtooth', [[0, 118], [.35, 158], [1.25, 98]], 1.2, 1.3, { attack: .15, vib: [5, 3], formants: [[300, 620, 3, 1.7], [850, 1150, 5, .9]] }); },
  laugh(c, o, t) { for (let i = 0; i < 7; i++) { const f = 390 - i * 22 + rand2(-12, 12), at = t + i * .15; hiss(c, o, at, 'bandpass', 1500, 1300, 1.5, .25, .05, .01); voice(c, o, at + .025, 'sawtooth', [[0, f], [.03, f * 1.18], [.11, f * .9]], 1.1, .12, { attack: .012, formants: [[850, 780, 5, 1.7], [1350, 1250, 7, 1.1], [2700, 2600, 8, .5]] }); } },
  alien(c, o, t) { const f = rand2(.8, 1.3); voice(c, o, t, 'sine', [[0, 500 * f], [.25, 1500 * f], [.5, 420 * f], [.95, 1900 * f]], .6, 1, { attack: .02, vib: [13, 160] }); },
  trombone(c, o, t) { [[0, 311, .28], [.32, 294, .28], [.64, 277, .28], [.96, 262, 1]].forEach(([d, f, n]) => voice(c, o, t + d, 'sawtooth', [[0, f * .97], [.05, f], [n, f * (n > .5 ? .93 : .99)]], .85, n, { attack: .04, vib: n > .5 ? [6, 9] : [6, 1], formants: [[650, 480, 1.6, 1.3], [1500, 1100, 3, .6]] })); },
  slide(c, o, t) { voice(c, o, t, 'sine', [[0, 420], [.55, 1900]], .55, .6, { attack: .03, vib: [7, 12] }); voice(c, o, t + .62, 'sine', [[0, 1900], [.6, 300]], .55, .65, { attack: .02, vib: [7, 12] }); },
  sneeze(c, o, t) { voice(c, o, t, 'sawtooth', [[0, 260], [.4, 520]], .8, .42, { attack: .2, formants: [[750, 900, 5, 1.4], [1300, 1700, 6, .9]] }); hiss(c, o, t + .5, 'bandpass', 3600, 1300, .9, 1.4, .34, .006); voice(c, o, t + .5, 'sawtooth', [[0, 520], [.25, 190]], .7, .28, { formants: [[600, 400, 4, 1.4]] }); },
  kiss(c, o, t) { hiss(c, o, t, 'bandpass', 1100, 2700, 9, 1.5, .1, .07); voice(c, o, t + .1, 'sine', [[0, 700], [.05, 1900]], .55, .06, { attack: .002 }); }
};
const SILLY = [['🦆', 'duck'], ['💨', 'toot'], ['😂', 'laugh'], ['🐸', 'frog'], ['🐔', 'chicken'], ['🐱', 'cat'], ['🎺', 'trombone'], ['🐮', 'cow'], ['🤧', 'sneeze'], ['👽', 'alien'], ['😘', 'kiss'], ['🎢', 'slide']];
const LOUD = { pop: 3.4, tick: 3.2, puff: 2.6, squish: 2.8, boing: 1.9, bang: 2, fly: 1.4, string: 1.3, alien: 1.4, duck: 1.4, toot: 1.6, kiss: 1.4, chime: 1.2 }; let bus;
let waiting = 0;
function fx(name, x) {
  unlock(); if (!ac || opt.vol <= 0) return;
  // until the phone allows sound, keep one at most: otherwise they all burst out together
  if (ac.state !== 'running') { if (performance.now() - waiting < 1500) return; waiting = performance.now(); } if (!bus) { bus = ac.createGain(); bus.connect(limiter(ac)).connect(ac.destination); }
  bus.gain.value = opt.vol / 100 * .8; const g = ac.createGain(); g.gain.value = LOUD[name] || 1; g.connect(bus); setTimeout(() => g.disconnect(), 9000); FX[name](ac, g, ac.currentTime + .005, x);
}

// ---- toys. Each one: down/move/up get finger positions, draw(dt) paints one frame. All share one canvas of W x H.
const HUES = ['#ff8fa3', '#ffb86b', '#ffe066', '#8ce99a', '#6fe3e1', '#8ab8ff', '#c9a2ff'];
function toys(cv, onPop) {
  const x = cv.getContext('2d'); let W = 0, H = 0, bits = [];
  const dpr = Math.min(2, devicePixelRatio || 1); let dirty = 3;
  // Costly shapes are drawn once into a small picture and then stamped.
  const stamp = (w, h, paint) => { const c = el('canvas', { width: Math.ceil(w * dpr), height: Math.ceil(h * dpr) }), g = c.getContext('2d'); g.scale(dpr, dpr); g.translate(w / 2, h / 2); paint(g); return (px, py, z = 1) => x.drawImage(c, px - w * z / 2, py - h * z / 2, w * z, h * z); };
  const disc = (px, py, r, fill) => { x.fillStyle = fill; x.beginPath(); x.arc(px, py, r, 0, 7); x.fill(); };
  const confetti = (px, py, n, what) => { if (calm) return; for (let i = 0; i < n && bits.length < 160; i++) { const a = Math.random() * 6.28, v = rand2(60, 330); bits.push({ x: px, y: py, vx: Math.cos(a) * v, vy: Math.sin(a) * v - 120, r: rand2(3, 7), a: 0, w: rand2(-9, 9), t: 1, c: HUES[i % 7], what }); } };
  const paintBits = dt => { bits = bits.filter(b => (b.t -= dt * .9) > 0); for (const b of bits) { b.vy += 620 * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.w * dt; x.save(); x.globalAlpha = Math.min(1, b.t * 2); x.translate(b.x, b.y); x.rotate(b.a); if (b.what) { x.font = '24px sans-serif'; x.textAlign = 'center'; x.fillText(b.what, 0, 8); } else { x.fillStyle = b.c; x.fillRect(-b.r, -b.r / 2, b.r * 2, b.r); } x.restore(); } };
  const T = {};
  T.pop = (() => {
    let cells = [], fresh = 0, dome, flat; const ring = (g, r, fill, line) => { g.fillStyle = fill; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); if (line) { g.strokeStyle = line; g.lineWidth = 1.5; g.stroke(); } };
    const make = () => { dirty = 3; cells = []; const n = Math.max(5, Math.round(W / 66)), s = W / (n + .5), rows = Math.max(3, Math.floor((H - s * .1) / (s * .88))); for (let r = 0; r < rows; r++) for (let c = 0; c < n; c++) cells.push({ x: s * (c + .5 + (r % 2 ? .5 : 0)), y: s * (.55 + r * .88), r: s * .43, p: 0, k: 0 }); fresh = 1; const r = s * .43, w = r * 2 + 10;
      dome = stamp(w, w, g => { g.translate(0, 3); ring(g, r, '#00143a40'); g.translate(0, -3); const q = g.createRadialGradient(-r * .35, -r * .4, r * .05, 0, 0, r); q.addColorStop(0, '#ffffffe6'); q.addColorStop(.35, '#d6ecff99'); q.addColorStop(1, '#a9d4ff4d'); ring(g, r, q, '#ffffffa6'); });
      flat = stamp(w, w, g => { ring(g, r * .9, '#00143a33', '#ffffff66'); g.beginPath(); g.arc(0, 0, r * .5, .4, 2.6); g.moveTo(-r * .3, -r * .25); g.quadraticCurveTo(0, -r * .5, r * .35, -r * .15); g.stroke(); }); };
    const burst = c => { c.p = 1; fx('pop', 1 - c.y / H * .6 - Math.random() * .4); buzz(12); onPop(); if (cells.every(c => c.p)) { fx('sheet'); confetti(W / 2, H / 2, 60); setTimeout(make, 800); } };
    // every bubble along the finger's last stretch pops, so a fast slide skips none
    const hit = (px, py, ox = px, oy = py) => { const dx = px - ox, dy = py - oy, l = dx * dx + dy * dy; for (const c of cells) { if (c.p) continue; const u = l ? Math.min(1, Math.max(0, ((c.x - ox) * dx + (c.y - oy) * dy) / l)) : 0; if (Math.hypot(ox + u * dx - c.x, oy + u * dy - c.y) < c.r * 1.2) burst(c); } };
    return { size: make, down: hit, move: hit, idle: () => !fresh && cells.every(c => Math.abs(c.p - c.k) < .01), draw(dt) { fresh = Math.max(0, fresh - dt * 3); for (const c of cells) { c.k += (c.p - c.k) * Math.min(1, dt * 22); if (c.k < .5) dome(c.x, c.y, (1 - fresh * .3) * (1 - c.k * .2)); else flat(c.x, c.y);} } };
  })();
  T.strum = (() => {
    const N = 15; let s = []; const sx = i => W * (i + .75) / (N + .5), pluck = (i, py) => { s[i] = { a: 1, y: py, t: 0 }; fx('string', i); };
    return { idle: () => s.every(q => q.a < .004), size() { s = Array.from({ length: N }, () => ({ a: 0, y: H / 2, t: 0 })); }, down(px, py) { const i = Math.round(px / W * (N + .5) - .75); if (s[i]) pluck(i, py); }, move(px, py, ox) { for (let i = 0; i < N; i++) if ((sx(i) - ox) * (sx(i) - px) < 0) pluck(i, py); },
      draw(dt) { x.lineCap = 'round'; s.forEach((q, i) => { q.t += dt; q.a *= Math.exp(-dt * 2.4); const px = sx(i), w = calm ? 0 : Math.sin(q.t * 62) * q.a * 13, top = H * .04 + i * H * .012, bot = H * .97 - i * H * .012; x.strokeStyle = HUES[i % 7]; x.globalAlpha = .75 + q.a * .25; x.lineWidth = 5.5 - i * .22 + q.a * 2; x.beginPath(); x.moveTo(px, top); x.quadraticCurveTo(px + w * 2, q.y, px, bot); x.stroke(); x.globalAlpha = 1; disc(px, top, 4, '#fff'); disc(px, bot, 4, '#fff'); }); } };
  })();
  T.slime = (() => {
    let p = [], R = 90, g = null, face = 0, last = 0; const N = 26;
    return { idle: () => !g && face < .01 && p.every(q => Math.abs(q.vx) + Math.abs(q.vy) < .6), size() { R = Math.min(W, H) * .29; p = Array.from({ length: N }, (_, i) => { const a = i / N * 2 * Math.PI, hx = W / 2 + Math.cos(a) * R * 1.08, hy = H / 2 + Math.sin(a) * R * .95; return { hx, hy, x: hx, y: hy, vx: 0, vy: 0 }; }); },
      down(px, py) { g = { x: px, y: py, ox: px, oy: py }; face = 1; fx('squish'); buzz(10); }, move(px, py) { if (g) { g.x = px; g.y = py; const n = performance.now(); if (n - last > 260) { last = n; fx('squish'); } } }, up() { if (g) { const d = Math.hypot(g.x - g.ox, g.y - g.oy); g = null; if (d > 25) fx('boing'); } },
      draw(dt) {
        const n = 3, h = dt / n; for (let k = 0; k < n; k++) p.forEach((q, i) => { const a = p[(i + 1) % N], b = p[(i + N - 1) % N]; let fx_ = (q.hx - q.x) * 85 + ((a.x + b.x) / 2 - q.x + (q.hx - (a.hx + b.hx) / 2)) * 190, fy = (q.hy - q.y) * 85 + ((a.y + b.y) / 2 - q.y + (q.hy - (a.hy + b.hy) / 2)) * 190; if (g) { const w = Math.exp(-(((q.hx - g.ox) ** 2 + (q.hy - g.oy) ** 2) / (R * R * .55))); fx_ += (q.hx + (g.x - g.ox) - q.x) * 420 * w; fy += (q.hy + (g.y - g.oy) - q.y) * 420 * w; } q.vx = (q.vx + fx_ * h) * Math.exp(-h * 3.4); q.vy = (q.vy + fy * h) * Math.exp(-h * 3.4); q.x += q.vx * h; q.y += q.vy * h; });
        let cx = 0, cy = 0; for (const q of p) { cx += q.x / N; cy += q.y / N; } x.beginPath(); p.forEach((q, i) => { const a = p[(i + 1) % N], mx = (q.x + a.x) / 2, my = (q.y + a.y) / 2; if (!i) x.moveTo((p[N - 1].x + q.x) / 2, (p[N - 1].y + q.y) / 2); x.quadraticCurveTo(q.x, q.y, mx, my); }); x.closePath();
        const gr = x.createRadialGradient(cx - R * .4, cy - R * .5, R * .1, cx, cy, R * 1.6); gr.addColorStop(0, '#d2ffb8'); gr.addColorStop(.45, '#6fe08a'); gr.addColorStop(1, '#2aa876'); x.save(); x.translate(0, 8); x.fillStyle = '#00143a33'; x.fill(); x.restore(); x.fillStyle = gr; x.fill();
        x.save(); x.translate(cx - R * .42, cy - R * .52); x.rotate(-.6); x.scale(1, .5); disc(0, 0, R * .2, '#ffffffa6'); x.restore();
        face += ((g ? 1 : 0) - face) * Math.min(1, dt * 9); const lx = g ? Math.max(-5, Math.min(5, (g.x - cx) / 18)) : 0, ly = g ? Math.max(-5, Math.min(5, (g.y - cy) / 18)) : 0; for (const s of [-1, 1]) { disc(cx + s * R * .27, cy - R * .08, R * (.13 + face * .05), '#fff'); disc(cx + s * R * .27 + lx, cy - R * .08 + ly, R * .065, '#12203a'); } x.fillStyle = '#12203a'; x.beginPath(); if (face > .3) x.ellipse(cx, cy + R * .3, R * .1, R * (.06 + face * .1), 0, 0, 7); else x.arc(cx, cy + R * .2, R * .15, .15, Math.PI - .15); if (face > .3) x.fill(); else { x.strokeStyle = '#12203a'; x.lineWidth = 3.5; x.stroke(); }
      } };
  })();
  T.balloon = (() => {
    let s = .3, hold = false, st = 'idle', px, py, a = 0, puff = 0, t = 0, dur = 1, hue = 0; const reset = () => { s = .3; st = 'idle'; a = 0; px = W / 2; py = H * .56; hue = (hue + 1) % 7; }, max = () => Math.min(W, H) * .4;
    const bang = () => { fx('bang'); buzz([30, 30, 60]); confetti(px, py - 20, 90); st = 'gone'; hold = false; setTimeout(reset, 700); };
    return { idle: () => st === 'idle' && !hold, size: reset, down() { if (st === 'idle') { hold = true; puff = 0; } }, move() {}, up() { if (hold) { hold = false; if (s > .42) { st = 'fly'; t = 0; dur = .7 + s * 1.3; fx('fly', s); } } },
      draw(dt) {
        if (hold) { s += dt * .3; puff -= dt; if (puff <= 0) { puff = .21; fx('puff', s); } if (s >= 1.12) bang(); }
        if (st === 'fly') { t += dt; s = Math.max(.3, s - dt * (.75 / dur)); a += dt * (6 + 7 * Math.sin(t * 9)); const v = calm ? 0 : 430; px += Math.sin(a) * v * dt; py -= Math.cos(a) * v * dt; px = Math.max(30, Math.min(W - 30, px)); py = Math.max(40, Math.min(H - 30, py)); if (t > dur) reset(); } if (st === 'gone') return;
        const r = max() * s, sh = hold && !calm ? (s > .85 ? rand2(-2.5, 2.5) : 0) : 0; x.save(); x.translate(px + sh, py); x.rotate(a); x.strokeStyle = '#ffffff99'; x.lineWidth = 2; x.beginPath(); x.moveTo(0, r * .95 + 8); x.bezierCurveTo(14, r + 26, -14, r + 44, 4, r + 66); x.stroke(); const g = x.createRadialGradient(-r * .35, -r * .45, r * .06, 0, 0, r * 1.15); g.addColorStop(0, '#fff'); g.addColorStop(.25, HUES[hue]); g.addColorStop(1, HUES[(hue + 6) % 7]); x.fillStyle = g; x.beginPath(); x.moveTo(0, r); x.bezierCurveTo(-r * .55, r * .75, -r * .95, r * .1, -r * .88, -r * .3); x.bezierCurveTo(-r * .75, -r * 1.2, r * .75, -r * 1.2, r * .88, -r * .3); x.bezierCurveTo(r * .95, r * .1, r * .55, r * .75, 0, r); x.fill(); x.beginPath(); x.moveTo(-7, r + 9); x.lineTo(7, r + 9); x.lineTo(0, r - 3); x.fill(); x.restore();
      } };
  })();
  T.smash = (() => {
    let sh = null, drop = 0, k = 0, R = 100, pic, whole; const art = g => { const x = g, disc = (px, py, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); }; const [a, b] = [['#f7fbff', '#3f7fd0'], ['#fff6e9', '#d9643a'], ['#f0fff4', '#2f9e6e'], ['#fff0f6', '#b34a8c']][k % 4]; disc(0, 0, R, a); x.strokeStyle = b; x.lineWidth = R * .07; x.beginPath(); x.arc(0, 0, R * .88, 0, 7); x.stroke(); x.lineWidth = 2; x.beginPath(); x.arc(0, 0, R * .62, 0, 7); x.stroke(); for (let i = 0; i < 12; i++) disc(Math.cos(i * .5236) * R * .75, Math.sin(i * .5236) * R * .75, R * .045, b); for (let i = 0; i < 6; i++) { x.save(); x.rotate(i * Math.PI / 3); x.scale(.45, 1); disc(0, -R * .24, R * .19, b + 'b3'); x.restore(); } disc(0, 0, R * .09, '#ffd35c'); };
    const bake = () => { pic = stamp(R * 2.2, R * 2.2, art); whole = stamp(R * 2.2 + 60, R * 2.2 + 60, g => { g.shadowColor = '#00143a66'; g.shadowBlur = 26 * dpr; g.shadowOffsetY = 12 * dpr; g.fillStyle = '#fff'; g.beginPath(); g.arc(0, 0, R * .99, 0, 7); g.fill(); g.shadowColor = 'transparent'; art(g); }); }, next = () => { sh = null; k++; drop = 1; bake(); };
    return { idle: () => !sh && !drop, size() { R = Math.min(W, H) * .37; sh = null; drop = 1; bake(); }, move() {}, up() {},
      down(px, py) { if (sh || drop > .15) return; let u = px - W / 2, v = py - H / 2; const d = Math.hypot(u, v); if (d > R * 1.05) return; if (d > R * .7) { u *= .7 * R / d; v *= .7 * R / d; } fx('smash'); buzz([40, 20, 20]); const n = 13, an = Array.from({ length: n }, (_, i) => (i + rand2(-.3, .3)) / n * 2 * Math.PI), rim = an.map(a => [Math.cos(a) * R * 1.03, Math.sin(a) * R * 1.03]), mid = rim.map(([a, b]) => { const f = rand2(.35, .6); return [u + (a - u) * f, v + (b - v) * f]; }); sh = { t: 0, p: [] }; for (let i = 0; i < n; i++) { const j = (i + 1) % n; for (const poly of [[[u, v], mid[i], mid[j]], [mid[i], rim[i], [Math.cos((an[i] + an[j] + (j ? 0 : 2 * Math.PI)) / 2) * R * 1.08, Math.sin((an[i] + an[j] + (j ? 0 : 2 * Math.PI)) / 2) * R * 1.08], rim[j], mid[j]]]) { const cx = poly.reduce((s, q) => s + q[0], 0) / poly.length, cy = poly.reduce((s, q) => s + q[1], 0) / poly.length, l = Math.hypot(cx - u, cy - v) || 1, f = rand2(90, 330); sh.p.push({ poly, cx, cy, x: 0, y: 0, vx: (cx - u) / l * f, vy: (cy - v) / l * f - 130, a: 0, w: rand2(-6, 6) }); } } },
      draw(dt) { drop = Math.max(0, drop - dt * 3); if (!sh) { whole(W / 2, H / 2 - drop * drop * H); return; }
        sh.t += dt; for (const s of sh.p) { s.vy += 900 * dt; s.x += s.vx * dt; s.y += s.vy * dt; s.a += s.w * dt; x.save(); x.translate(W / 2 + s.cx + s.x, H / 2 + s.cy + s.y); x.rotate(s.a); x.translate(-s.cx, -s.cy); x.beginPath(); s.poly.forEach((q, i) => i ? x.lineTo(q[0], q[1]) : x.moveTo(q[0], q[1])); x.closePath(); x.clip(); pic(0, 0); x.restore(); } if (sh.t > 1.15) next(); } };
  })();
  T.spin = (() => {
    let a = 0, w = 0, g = null, seg = 0, lastT = 0; const ang = (px, py) => Math.atan2(py - H / 2, px - W / 2);
    return { idle: () => !g && !w, size() {}, down(px, py) { g = { a: ang(px, py), t: performance.now() }; w *= .4; }, move(px, py) { if (!g) return; const n = ang(px, py), t = performance.now(); let d = n - g.a; if (d > Math.PI) d -= 2 * Math.PI; if (d < -Math.PI) d += 2 * Math.PI; a += d; w = Math.max(-34, Math.min(34, w * .5 + d / Math.max(.008, (t - g.t) / 1000) * .75)); g = { a: n, t }; }, up() { if (g && Math.abs(w) < 1.5) w = 16; g = null; },
      draw(dt) { if (!g) { a += w * dt; w *= Math.exp(-dt * .33); if (Math.abs(w) < .05) w = 0; } const s = Math.floor(a / (Math.PI / 3)), n = performance.now(); if (s !== seg) { seg = s; if (n - lastT > 48) { lastT = n; fx('tick', Math.min(1, Math.abs(w) / 26)); } } const R = Math.min(W, H) * .27; x.save(); x.translate(W / 2, H / 2); x.rotate(a); if (Math.abs(w) > 9 && !calm) { x.globalAlpha = .2; for (let i = 1; i < 5; i++) { x.save(); x.rotate(-Math.sign(w) * i * .13); for (let j = 0; j < 3; j++) disc(Math.cos(j * 2.0944) * R, Math.sin(j * 2.0944) * R, R * .5, HUES[j * 2]); x.restore(); } x.globalAlpha = 1; } x.strokeStyle = '#f3f7ff'; x.lineCap = 'round'; x.lineWidth = R * .52; for (let j = 0; j < 3; j++) { x.beginPath(); x.moveTo(0, 0); x.lineTo(Math.cos(j * 2.0944) * R, Math.sin(j * 2.0944) * R); x.stroke(); } for (let j = 0; j < 3; j++) { const u = Math.cos(j * 2.0944) * R, v = Math.sin(j * 2.0944) * R; disc(u, v, R * .54, HUES[j * 2]); disc(u, v, R * .36, '#f3f7ff'); disc(u, v, R * .24, '#12203a'); } disc(0, 0, R * .4, '#12203a'); disc(0, 0, R * .3, '#ffe066'); x.restore(); } };
  })();
  T.funny = (() => {
    let b = [], m = 1; return { idle: () => b.every(q => !q.t && Math.abs(q.s) + Math.abs(q.v) < .01), size() { const c = W > 480 ? 4 : 3, r = 12 / c, w = W / c, h = H / r; m = Math.min(w, h) * .43; b = SILLY.map(([em, k], i) => ({ em, k, x: w * (i % c + .5), y: h * (Math.floor(i / c) + .5), s: 0, v: 0, t: 0, pic: stamp(m * 1.7, m * 1.7, g => { g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `${m * 1.05}px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif`; g.fillText(em, 0, m * .07); }) })); }, move() {}, up() {}, down(px, py) { const q = b.find(q => Math.hypot(q.x - px, q.y - py) < m * 1.12); if (!q) return; q.v = -9; q.t = .7; fx(q.k); buzz(15); confetti(q.x, q.y, 5, q.em); },
      draw(dt) { x.textAlign = 'center'; x.textBaseline = 'middle'; b.forEach((q, i) => { q.v += (-q.s * 420 - q.v * 11) * dt; q.s += q.v * dt; q.t = Math.max(0, q.t - dt); const z = 1 + (calm ? 0 : q.s); disc(q.x, q.y + 5, m, '#00143a4d'); disc(q.x, q.y, m * z, HUES[i % 7]); x.save(); x.translate(q.x, q.y); if (!calm) x.rotate(Math.sin(q.t * 34) * q.t * .4); q.pic(0, 0, z); x.restore(); }); } };
  })();
  T.glitter = (() => {
    let g = [], pics = [], jar = 0, last = 0, still = 0; const N = 240, make = () => { jar = Math.min(W * .46, H * .47); pics = [...HUES, '#ffffff', '#ffd1ec'].map((c, i) => stamp(22, 22, k => { k.fillStyle = c; k.beginPath(); if (i % 3 === 1) k.arc(0, 0, 5, 0, 7); else for (let j = 0; j < 8; j++) { const a = j * Math.PI / 4, r = j % 2 ? (i % 3 ? 3.4 : 2.6) : 9; k[j ? 'lineTo' : 'moveTo'](Math.cos(a) * r, Math.sin(a) * r); } k.closePath(); k.fill(); })); g = Array.from({ length: N }, () => { const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * jar * .9; return { x: Math.cos(a) * r, y: Math.sin(a) * r, vx: rand2(-20, 20), vy: rand2(-20, 20), a: Math.random() * 6, w: rand2(1.5, 5), z: rand2(.35, 1), p: Math.floor(Math.random() * 9) }; }); still = 0; };
    const push = (px, py, dx, dy, k) => { still = 0; const u = px - W / 2, v = py - H / 2; for (const q of g) { const d = Math.hypot(q.x - u, q.y - v); if (d < jar * .5) { const f = (1 - d / (jar * .5)) * k; q.vx += dx * f + rand2(-60, 60) * f; q.vy += dy * f + rand2(-60, 60) * f; } } const n = performance.now(); if (n - last > 110) { last = n; fx('chime', Math.random()); } };
    return { idle: () => still > 2.5, size: make, down(px, py) { push(px, py, 0, -240, 1); buzz(8); }, move(px, py, ox, oy) { push(px, py, (px - ox) * 9, (py - oy) * 9, .55); }, up() {},
      draw(dt) { const q0 = x.createRadialGradient(W / 2 - jar * .3, H / 2 - jar * .4, jar * .1, W / 2, H / 2, jar); q0.addColorStop(0, '#ffffff3d'); q0.addColorStop(1, '#ffffff17'); disc(W / 2, H / 2, jar, q0); x.strokeStyle = '#ffffff80'; x.lineWidth = 3; x.beginPath(); x.arc(W / 2, H / 2, jar, 0, 7); x.stroke(); let mv = 0; const e = Math.exp(-dt * 1.5);
        for (const q of g) { q.vy += 34 * q.z * dt; q.vx = q.vx * e + Math.sin(q.a * .7) * 6 * dt; q.vy *= e; q.x += q.vx * dt; q.y += q.vy * dt; const d = Math.hypot(q.x, q.y), m = jar - 8; if (d > m) { q.x *= m / d; q.y *= m / d; q.vx *= .4; q.vy *= .3; } else mv += Math.abs(q.vx) + Math.abs(q.vy); q.a += q.w * dt; const z = q.z * (.55 + .45 * Math.abs(Math.sin(q.a))); pics[q.p](W / 2 + q.x, H / 2 + q.y, calm ? q.z : z); } still = mv / N < 1.2 ? still + dt : 0; x.save(); x.translate(W / 2 - jar * .48, H / 2 - jar * .6); x.rotate(-.75); x.scale(1, .38); disc(0, 0, jar * .2, '#ffffff66'); x.restore(); } };
  })();
  T.breathe = (() => {
    let t = 0, on = false, ph = -1, file, url = '', making = false;
    // The breath is also rendered into an audio file ahead of time, because a file goes on playing when the screen locks.
    const make = async () => { if (url || making) return; making = true; try { const c = new OfflineAudioContext(1, 20.5 * MIXRATE, MIXRATE), g = c.createGain(); g.gain.value = .8; g.connect(limiter(c)).connect(c.destination); for (const s of [0, 10]) { FX.inhale(c, g, s + .005); FX.exhale(c, g, s + 4.005); } const d = (await c.startRendering()).getChannelData(0), out = new Int16Array(10 * MIXRATE); for (let i = 0; i < out.length; i++) out[i] = Math.max(-1, Math.min(1, d[10 * MIXRATE + i])) * 32767; url = URL.createObjectURL(wavOf(new Blob([out]), 300)); file = new Audio(url); file.preload = 'auto'; file.loop = true; file.onpause = file.onplaying = tell; file.load(); } catch {} making = false; };
    const locks = () => url && opt.lock_relax !== false, tell = () => { const n = $('#lockState'); n.hidden = !(on && file && !file.paused); say(n, S.lockOn2); }, halt = () => { on = false; file?.pause(); tell(); };
    const start = () => { on = true; t = 0; ph = -1; if (!locks()) return; if (file.currentTime) file.currentTime = 0; file.volume = opt.vol / 100; file.play().then(() => { const m = navigator.mediaSession; if (m) try { m.metadata = new MediaMetadata({ title: S.toyBreathe, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, halt); m.setActionHandler('play', start); } catch {} }, () => {}); };
    addEventListener('lockchange', () => { if (on) { halt(); start(); } });
    return { size() { if (!on) { t = 0; ph = -1; } make(); }, leave: halt, click() { on ? halt() : start(); }, down() {}, move() {}, up() {}, draw(dt) { const byFile = on && file && !file.paused && file.currentTime > 0; if (byFile) { t = file.currentTime % 10; file.volume = opt.vol / 100; } else t = (t + dt) % 10; const p = t < 4 ? 0 : 1; if (p !== ph) { ph = p; if (on && !byFile && !(file && locks())) fx(p ? 'exhale' : 'inhale'); } const e = u => (1 - Math.cos(u * Math.PI)) / 2, k = p ? 1 - e((t - 4) / 6) : e(t / 4), R = Math.min(W, H) * (.15 + k * .19); for (let i = 4; i > 0; i--) disc(W / 2, H / 2, R * (1 + i * .09 * (.4 + k)), '#ffffff14'); const g = x.createRadialGradient(W / 2, H / 2 - R * .4, R * .1, W / 2, H / 2, R); g.addColorStop(0, '#e9fbff'); g.addColorStop(1, '#8fd3ff'); disc(W / 2, H / 2, R, g); x.fillStyle = '#12203a'; x.textAlign = 'center'; x.font = '600 21px Readex, Tahoma, sans-serif'; x.fillText(p ? S.breatheOut : S.breatheIn, W / 2, H / 2 + 7); } };
  })();
  let cur = 'pop', prev = 0; const fingers = new Map(), at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  const size = () => { const w = cv.clientWidth, h = cv.clientHeight; if (!w || (w === W && h === H)) return; W = w; H = h; dirty = 3; cv.width = w * dpr; cv.height = h * dpr; x.setTransform(dpr, 0, 0, dpr, 0, 0); T[cur].size(); };
  for (const k of ['pointerdown', 'pointermove', 'pointerup', 'pointercancel', 'click', 'keydown', 'keyup']) cv.addEventListener(k, () => dirty = 3);
  cv.addEventListener('pointerdown', e => { try { cv.setPointerCapture(e.pointerId); } catch {} const p = at(e); fingers.set(e.pointerId, p); T[cur].down(p[0], p[1]); });
  cv.addEventListener('pointermove', e => { const o = fingers.get(e.pointerId); if (!o) return; const p = at(e); T[cur].move(p[0], p[1], o[0], o[1]); fingers.set(e.pointerId, p); });
  for (const k of ['pointerup', 'pointercancel']) cv.addEventListener(k, e => { if (fingers.delete(e.pointerId)) T[cur].up?.(); });
  cv.addEventListener('click', () => T[cur].click?.());
  cv.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); T[cur].click?.(); T[cur].down(cur === 'pop' || cur === 'funny' || cur === 'strum' ? Math.random() * W : W / 2, cur === 'pop' || cur === 'funny' ? Math.random() * H : H / 2); } });
  cv.addEventListener('keyup', e => { if (e.key === ' ' || e.key === 'Enter') T[cur].up?.(); });
  if (window.ResizeObserver) new ResizeObserver(size).observe(cv); else setInterval(size, 400); size();
  const frame = now => { const dt = Math.min(.034, (now - prev) / 1000); prev = now; if (W && !document.hidden && (dirty || bits.length || !T[cur].idle?.())) { dirty = Math.max(0, dirty - 1); x.clearRect(0, 0, W, H); T[cur].draw(dt); paintBits(dt); } requestAnimationFrame(frame); }; requestAnimationFrame(frame);
  return { use(k) { T[cur].up?.(); if (k !== cur) T[cur].leave?.(); fingers.clear(); cur = k; bits = []; dirty = 3; T[k].size(); } };
}

const TOYS = ['pop', 'glitter', 'strum', 'slime', 'balloon', 'smash', 'spin', 'funny', 'breathe'];
Object.assign(MORE, {
  support() {
    // whoever lives where InstaPay works sees it first
    const l = $('[data-give=local]'); if (l && HERE === 'Africa/Cairo') l.parentNode.prepend(l);
    $('#send').onclick = () => share($('.brand span').textContent, $('.brand').href);
  },

  relax() {
    let n = Math.max(0, Math.floor(+store.get('popped', 0)) || 0), cur = TOYS.includes(store.get('toy', '')) ? store.get('toy', '') : 'pop', saveT; const cv = $('#toy'), chips = $('#toys'), main = $('#main');
    const tell = () => say(main, cur === 'pop' && n ? t('poppedN', fnum(n)) : S['h' + nCap(cur).slice(1)]);
    const box = toys(cv, () => { n++; tell(); clearTimeout(saveT); saveT = setTimeout(() => store.set('popped', n), 400); });
    const lockBox = $('#lock').closest('section'); const pick = k => { cur = k; lockBox.hidden = k !== 'breathe'; store.set('toy', k); box.use(k); tell(); cv.setAttribute('aria-label', S['h' + nCap(k).slice(1)]); for (const b of chips.children) b.setAttribute('aria-pressed', b.dataset.toy === k); };
    for (const b of chips.children) b.onclick = () => { unlock(); pick(b.dataset.toy); $('.stage').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    const v = $('#fxVol'); v.value = opt.vol; v.onchange = () => { setOpt('vol', +v.value); fx('pop'); }; pick(cur);
    // Ask for one tap first when the browser still blocks sound, so the very first bubble is already heard.
    const s = $('#sndStart'), show = () => { s.hidden = !ac || ac.state === 'running' || opt.vol <= 0; }; unlock();
    if (ac) { ac.onstatechange = show; const k = ac.createConstantSource(), g = ac.createGain(); g.gain.value = 0; k.connect(g).connect(ac.destination); k.start(); setTimeout(show, 200); }
    s.onclick = () => { unlock(); s.hidden = true; fx('pop'); cv.focus({ preventScroll: true }); }; fullscreen($('.stage'), $('#full'));
  },

  tasbih() {
    const st = getTasbih(), dk = () => dayKey(Date.now()), save = () => store.set('tasbih', st), btn = $('#tap'), beads = $('#beads'), own = $('#list'), N = 33, box = $('#phrases'), undo = $('#undo');
    for (let i = 0; i < N; i++) { const a = -Math.PI / 2 + i / N * 2 * Math.PI, c = document.createElementNS('http://www.w3.org/2000/svg', 'circle'); c.setAttribute('cx', 50 + 45.5 * Math.cos(a)); c.setAttribute('cy', 50 + 45.5 * Math.sin(a)); c.setAttribute('r', 3); beads.append(c); }
    const count = () => st.c[st.p] || 0;
    function draw() {
      const n = count(), g = st.g, inRound = g && n ? (n - 1) % g + 1 : n; num($('#n'), String(inRound)); $('.tapbtn .big').classList.toggle('tiny', String(inRound).length > 3); btn.setAttribute('aria-label', st.p + ' ' + inRound + (g ? ' / ' + g : ''));
      say($('#of'), g ? '/ ' + fnum(g) : S.openCount); say($('#phr'), st.p); const lit = g ? Math.floor(inRound / g * N + 1e-9) : n % N || (n ? N : 0); [...beads.children].forEach((c, i) => c.classList.toggle('on', i < lit));
      say($('#main'), [g && t('roundsN', fnum(Math.floor(n / g))), t('todayN', fnum(st.d[dk()] || 0)), t('allN', fnum(st.all))].filter(Boolean).join(' · ')); undo.disabled = !n;
      for (const b of box.children) b.setAttribute('aria-pressed', b.dataset.p === st.p); for (const b of $('#goals').children) b.setAttribute('aria-pressed', +b.dataset.g === g);
    }
    const chip = p => { const b = el('button', { className: 'chip', type: 'button', textContent: p, dir: 'auto', onclick: () => { st.p = p; save(); draw(); $('.stage').scrollIntoView({ block: 'start' }); } }); b.dataset.p = p; return b; };
    function rows() { box.replaceChildren(...[...PHRASES, ...st.own].map(chip)); own.replaceChildren(...st.own.map(p => el('li', { className: 't-item' }, el('div', { textContent: p, dir: 'auto' }), xBtn(p, () => { st.own = st.own.filter(q => q !== p); delete st.c[p]; if (st.p === p) st.p = PHRASES[0]; save(); rows(); })))); draw(); }
    btn.onclick = () => {
      const n = st.c[st.p] = count() + 1, d = dk(); st.d[d] = (st.d[d] || 0) + 1; st.all++; save(); if (!calm) beads.animate([{ transform: 'scale(1.03)' }, { transform: 'none' }], 160);
      const end = st.g && n % st.g === 0; if (end) { fx('sheet'); buzz([120, 80, 200]); } else { buzz(18); if (st.s) fx('tick', .3); } draw();
    };
    undo.onclick = () => { const n = count(); if (!n) return; st.c[st.p] = n - 1; const d = dk(); if (st.d[d]) st.d[d]--; st.all = Math.max(0, st.all - 1); save(); draw(); };
    $('#reset').onclick = () => { st.c[st.p] = 0; save(); draw(); };
    for (const b of $('#goals').children) b.onclick = () => { st.g = +b.dataset.g; save(); draw(); };
    const s = $('#tick'); s.checked = st.s; s.onchange = () => { st.s = s.checked; save(); if (st.s) fx('tick', .3); };
    $('#set').onsubmit = e => { e.preventDefault(); const i = $('#name'), p = i.value.trim().slice(0, 80); if (!p) return need(i); i.value = ''; if (![...PHRASES, ...st.own].includes(p)) st.own = [...st.own, p].slice(-30); st.p = p; save(); rows(); $('.stage').scrollIntoView({ block: 'start' }); };
    unlock(); fullscreen($('.stage'), $('#full')); rows(); keepData();
  }
});
const PHRASES = ['سبحان الله', 'الحمد لله', 'الله أكبر', 'لا إله إلا الله', 'أستغفر الله'];
function getTasbih() {
  const v = store.get('tasbih', {}) || {}, whole = n => Number.isFinite(n) && n > 0 ? Math.floor(n) : 0, map = o => Object.fromEntries(Object.entries(o && typeof o === 'object' ? o : {}).map(([k, n]) => [k, whole(n)]).filter(x => x[1]));
  const own = Array.isArray(v.own) ? v.own.filter(p => typeof p === 'string').map(p => p.slice(0, 80)).slice(0, 30) : []; return { p: [...PHRASES, ...own].includes(v.p) ? v.p : PHRASES[0], g: [33, 99, 100, 1000, 0].includes(v.g) ? v.g : 33, s: v.s !== false, own, c: map(v.c), d: map(v.d), all: whole(v.all) };
}
