const KEYS = ['opt', 'timers', 'sw', 'focus', 'focusCfg', 'focusDays', 'focusTask', 'alarms', 'workout', 'cities', 'meet', 'weekend', 'habits', 'tasks', 'wheel', 'mix', 'week1', 'lang', 'plan', 'notes', 'draft', 'tasbih', 'popped', 'toy', 'chal', 'diary', 'used', 'payday', 'until', 'land', 'brk', 'brkN', 'brkEvery', 'tripDay', 'tripPast'];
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
    try { if (file.size > 8e6) throw 0; j = JSON.parse(await file.text()); if (j.app !== 'time-tools' || !j.data || typeof j.data !== 'object') throw 0; } catch { return toast(S.badFile); }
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

const NOISES = ['rain', 'stream', 'waves', 'wind', 'fire', 'night', 'white', 'brown'], KINDS = [...NOISES, 'clock'], nCap = k => 'n' + k[0].toUpperCase() + k.slice(1);
// ---- sounds of nature, made on the phone from nothing: 30 seconds in stereo that join up with their own start
const MIXRATE = 24000, LOOP = 30;
// Runs by itself inside a worker, so the page never stutters. Everything it needs is inside.
function nature(kind, R, SEC) {
  const N = R * SEC, L = new Float32Array(N), T = new Float32Array(N), P = Math.PI * 2, rnd = Math.random, sin = Math.sin, exp = Math.exp, X = R * 2;
  // a smooth wandering line between 0 and 1 that ends where it began
  const drift = (parts, seed) => { const w = []; for (let i = 0; i < parts.length; i++) w.push([parts[i], rnd() * P, 1 / Math.sqrt(1 + i)]); const s = w.reduce((a, b) => a + b[2], 0); return i => { let v = 0; for (let k = 0; k < w.length; k++) v += w[k][2] * sin(P * w[k][0] * i / N + w[k][1]); return Math.min(1, Math.max(0, .5 + .5 * v / s * 1.35)); }; };
  // noise with a tail that is laid over its own beginning, so the loop has no seam
  const seam = f => { const o = new Float32Array(N + X); f(o); for (let i = 0; i < X; i++) { const a = i / X; o[i] = o[i] * Math.sqrt(a) + o[N + i] * Math.sqrt(1 - a); } return o; };
  const pink = o => { let a = 0, b = 0, c = 0; for (let i = 0; i < o.length; i++) { const w = rnd() * 2 - 1; a = .99765 * a + w * .099046; b = .963 * b + w * .2965164; c = .57 * c + w * 1.0526913; o[i] = (a + b + c + w * .1848) * .09; } };
  const brown = o => { let a = 0; for (let i = 0; i < o.length; i++) { a = (a + .02 * (rnd() * 2 - 1)) / 1.02; o[i] = a * 3.2; } };
  const white = o => { for (let i = 0; i < o.length; i++) o[i] = (rnd() * 2 - 1) * .32; };
  // one filter whose pitch may move: mode 0 low, 1 band, 2 high
  const filt = (o, mode, f, q) => { let lo = 0, bd = 0; const fix = typeof f === 'number'; let g = Math.tan(Math.PI * Math.min(.45, (fix ? f : f(0)) / R)), k = 1 / q; for (let i = 0; i < o.length; i++) { if (!fix && !(i & 15)) g = Math.tan(Math.PI * Math.min(.45, f(i % N) / R)); const h = (o[i] - lo - (g + k) * bd) / (1 + g * (g + k)), v1 = g * h, b = v1 + bd; bd = b + v1; const v2 = g * b, l = v2 + lo; lo = l + v2; o[i] = mode === 0 ? l : mode === 1 ? b * k : h; } return o; };
  const both = (make, gain) => { for (const ch of [L, T]) { const o = make(ch === L ? 0 : 1); for (let i = 0; i < N; i++) ch[i] += o[i] * (typeof gain === 'number' ? gain : gain(i, ch === L ? 0 : 1)); } };
  const bed = (src, mode, f, q) => () => seam(o => { src(o); filt(o, mode, f, q); });
  // short ringing drops; f1 is where the pitch glides to
  const ping = (at, f0, f1, tau, amp, pan, rough) => { const n = Math.min(N, Math.floor(tau * 7 * R)), l = amp * Math.cos(pan * Math.PI / 2), r = amp * sin(pan * Math.PI / 2), up = Math.max(8, R * .0007), st = Math.floor(at * R); let ph = 0; for (let i = 0; i < n; i++) { const e = exp(-i / (tau * R)) * (i < up ? i / up : 1); ph += P * (f1 + (f0 - f1) * e) / R; const v = (rough ? sin(ph) * (1 - rough) + (rnd() * 2 - 1) * rough : sin(ph)) * e, j = (st + i) % N; L[j] += v * l; T[j] += v * r; } };
  const span = (a, b) => a * Math.pow(b / a, rnd()), many = (perSec, f) => { for (let k = 0; k < perSec * SEC; k++) f(rnd() * SEC, k); };
  if (kind === 'white') both(() => seam(white), .8);
  else if (kind === 'brown') both(() => seam(brown), 1);
  else if (kind === 'clock') { for (let k = 0; k < SEC; k++) { const f = k % 2 ? 1650 : 2050, p = .42 + .16 * (k % 2); ping(k + .02, f, f * .97, .011, .5, p); ping(k + .02, f * 2.63, f * 2.6, .005, .26, p); ping(k + .021, 420, 380, .013, .3, .5); ping(k + .02, 5200, 4300, .0014, .22, p, .5); } both(bed(brown, 0, 200, .7), .012); }
  else if (kind === 'rain') {
    const a = drift([1, 3, 7]); both(bed(pink, 2, 420, .7), i => 1.05 + .35 * a(i)); both(bed(white, 2, 5200, .7), i => .22 + .16 * a(i)); both(bed(brown, 0, 260, .7), .35);
    many(150, at => ping(at, span(1500, 7000), span(1200, 5000), span(.0012, .006), .5 * Math.pow(rnd(), 3), rnd(), .25)); many(7, at => ping(at, span(420, 900), span(900, 1700), span(.012, .03), .12 * Math.pow(rnd(), 1.5) + .02, rnd()));
  } else if (kind === 'stream') {
    const a = drift([2, 5, 9]); both(bed(pink, 1, i => 520 + 380 * a(i), .8), .8); both(bed(white, 2, 4200, .7), .07);
    many(85, at => { const f = span(330, 1500); ping(at, f, f * (1.15 + rnd() * .7), span(.008, .034), .34 * Math.pow(rnd(), 2) + .01, rnd()); });
  } else if (kind === 'waves') {
    // three breakers, none alike: a slow swell, the fall, then foam running back down the sand
    const W = [[1.5, 1, .3], [11.2, .72, .75], [20.4, .9, .5]], shape = (i, lag, rise, fall) => { let v = 0; for (const [t0, g] of W) { let d = i / R - t0 - lag; d = ((d % SEC) + SEC) % SEC; const x = d < rise ? Math.pow(d / rise, 2.4) : exp(-(d - rise) / fall); v += g * x; } return v; };
    const e1 = new Float32Array(N), e2 = new Float32Array(N); for (let i = 0; i < N; i += 32) { const a = shape(i, 0, 3.4, 1.7), b = shape(i, 1.1, 2.7, 2.9); for (let j = i; j < Math.min(N, i + 32); j++) { e1[j] = a; e2[j] = b; } }
    both(bed(brown, 0, 240, .7), .5); both(c => seam(o => { pink(o); filt(o, 0, i => 260 + 2600 * Math.min(1, e1[i]), .75); }), (i, c) => .25 + 2.1 * e1[(i + (c ? 900 : 0)) % N]);
    both(bed(white, 2, 2600, .7), (i, c) => .95 * Math.pow(Math.min(1, e2[(i + (c ? 0 : 1400)) % N]), 1.5)); many(60, at => { const v = e2[Math.floor(at * R) % N]; if (v > .15) ping(at, span(1800, 6500), span(1500, 5000), span(.001, .004), .16 * v * rnd(), rnd(), .4); });
  } else if (kind === 'wind') {
    const g = drift([1, 2, 5, 8]), h = drift([2, 3, 7, 11]), w = drift([3, 5, 8, 13]); both(c => seam(o => { pink(o); filt(o, 1, i => 190 + 620 * (c ? h(i) : g(i)), .9); }), (i, c) => .5 + 3 * Math.pow(c ? .6 * g(i) + .4 * h(i) : g(i), 1.6));
    both(c => seam(o => { pink(o); filt(o, 1, i => 640 + 620 * w(i), 7); }), i => 1.8 * Math.pow(Math.max(0, w(i) * g(i)), 1.5)); both(bed(white, 2, 3000, .7), i => .13 * g(i) * g(i)); both(bed(brown, 0, 160, .7), .5);
  } else if (kind === 'fire') {
    const f = drift([31, 53, 97, 140, 211]), a = drift([2, 5, 9]); both(bed(brown, 0, 420, .8), i => .3 + .34 * f(i)); both(bed(pink, 1, 820, .6), i => .3 + .5 * a(i) * f(i));
    let at = 0; while (at < SEC) { at += -Math.log(1 - rnd()) * .3; const n = rnd() < .3 ? 2 + Math.floor(rnd() * 9) : 1; for (let k = 0; k < n; k++) ping(at + rnd() * .16, span(1300, 5200), span(700, 2600), span(.0008, .0045), .75 * Math.pow(rnd(), 2) + .05, .2 + rnd() * .6, .55); }
    many(.9, t0 => ping(t0, span(500, 900), span(160, 320), span(.008, .02), .3 + rnd() * .4, .3 + rnd() * .4, .35)); many(26, t0 => ping(t0, span(2500, 7000), span(2000, 5000), .0009, .12 * rnd(), rnd(), .6));
  } else {
    both(bed(pink, 1, 480, .6), .4); both(bed(brown, 0, 180, .7), .1);
    // four crickets, each with its own place, pitch and patience
    for (const [f, every, pulses, amp, pan] of [[4180, .92, 3, .26, .22], [4520, 1.25, 4, .17, .8], [3870, 1.67, 3, .13, .55], [4760, .6, 2, .07, .95]]) { const n = Math.round(SEC / every); for (let k = 0; k < n; k++) { if (rnd() < .06) continue; const t0 = (k + (rnd() - .5) * .08 + .5) * SEC / n, v = amp * (.75 + rnd() * .35); for (let p = 0; p < pulses; p++) { const s0 = Math.floor((t0 + p * .034) * R), len = Math.floor(.024 * R); for (let i = 0; i < len; i++) { const e = sin(Math.PI * i / len), x = sin(P * (f - 90 * i / len) * i / R) * e * e * v, j = (s0 + i) % N; L[j] += x * Math.cos(pan * Math.PI / 2); T[j] += x * sin(pan * Math.PI / 2); } } } }
    const far = drift([2, 3, 5]); for (let i = 0; i < N; i++) { const x = sin(P * 5150 * i / R) * (.5 + .5 * sin(P * 43 * i / R)) * .012 * far(i); L[i] += x; T[i] += x * .7; }
  }
  // the same loudness for all of them, measured the way a phone speaker plays: without the deepest notes
  let s = 0, z = 0; const q = P * 350 / R; for (let i = 0; i < N; i++) { const m = (L[i] + T[i]) / 2; z += q * (m - z); s += (m - z) * (m - z); } const want = { clock: .02, fire: .05, night: .034, brown: .04, stream: .075, wind: .055, waves: .05 }[kind] || .065, g = want / Math.sqrt(s / N); for (let i = 0; i < N; i++) { L[i] = Math.tanh(L[i] * g); T[i] = Math.tanh(T[i] * g); }
  return [L, T];
}
const madeNature = LIFE.keep.nature = LIFE.keep.nature || {};
function natureOf(kind) {
  return madeNature[kind] = madeNature[kind] || new Promise(done => {
    const here = () => done(nature(kind, MIXRATE, LOOP));
    try { const w = new LIFE.Worker(URL.createObjectURL(new Blob([`onmessage=()=>{const r=(${nature})(${JSON.stringify(kind)},${MIXRATE},${LOOP});postMessage(r,[r[0].buffer,r[1].buffer])}`], { type: 'text/javascript' }))); w.onmessage = e => { done(e.data); w.terminate(); }; w.onerror = here; w.postMessage(0); } catch { here(); }
  });
}
const limiter = c => { const l = c.createDynamicsCompressor(); l.threshold.value = -10; l.ratio.value = 16; l.knee.value = 6; l.attack.value = .002; return l; };
// The mix as sound data for a file: what plays when the screen is locked.
async function renderMix(vol, ch) {
  const n = LOOP * MIXRATE, a = new Float32Array(n * ch), out = new Int16Array(n * ch);
  for (const k of KINDS) if (vol[k] > 0) { const [l, r] = await natureOf(k), g = vol[k] ** 2 * 1.9; for (let i = 0; i < n; i++) if (ch === 2) { a[2 * i] += l[i] * g; a[2 * i + 1] += r[i] * g; } else a[i] += (l[i] + r[i]) * .5 * g; }
  for (let i = 0; i < a.length; i++) out[i] = Math.tanh(a[i]) * 32000; return new Blob([out]);
}
function wavOf(pcm, secs, ch = 1) {
  const bytes = Math.floor(secs * MIXRATE) * 2 * ch, h = new DataView(new ArrayBuffer(44)), str = (o, x) => [...x].forEach((ch, i) => h.setUint8(o + i, ch.charCodeAt(0)));
  str(0, 'RIFF'); h.setUint32(4, 36 + bytes, true); str(8, 'WAVEfmt '); h.setUint32(16, 16, true); h.setUint16(20, 1, true); h.setUint16(22, ch, true); h.setUint32(24, MIXRATE, true); h.setUint32(28, MIXRATE * 2 * ch, true); h.setUint16(32, 2 * ch, true); h.setUint16(34, 16, true); str(36, 'data'); h.setUint32(40, bytes, true);
  const full = Math.floor(bytes / pcm.size); return new Blob([h.buffer, ...Array(full).fill(pcm), pcm.slice(0, bytes % pcm.size)], { type: 'audio/wav' });
}
function mixer(own) {
  const nodes = {}; let master, on = false, file, url = '', job = 0, timer, until = 0;
  const live = v => master?.gain.setTargetAtTime(v, ac.currentTime, .25), locks = () => opt['lock_' + lockKey] !== false;
  const drop = () => { clearTimeout(timer); job++; if (file) file.pause(); };
  // hand over from the live mix to the rendered file
  const settle = () => {
    drop(); if (!on || !locks()) return; const id = job;
    timer = setTimeout(async () => {
      const v = Object.fromEntries(KINDS.map(k => [k, Math.min(100, Math.max(0, +api.vol[k] || 0)) / 100])); if (!Object.values(v).some(Boolean)) return;
      const secs = until ? Math.max(1, (until - Date.now()) / 1000) : 900, ch = secs > 2760 ? 1 : 2; let pcm; try { pcm = await renderMix(v, ch); } catch { return; } if (id !== job || !on) return; if (url) URL.revokeObjectURL(url); url = URL.createObjectURL(wavOf(pcm, secs, ch));
      file.loop = !until; file.src = url; try { await file.play(); if (id !== job || !on) { file.pause(); return; } live(0); api.locked = true; api.onlock?.(); media(); } catch { /* stays on the live mix */ }
    }, 700);
  };
  const media = () => { const m = navigator.mediaSession; if (!m || Track.playing) return; try { m.metadata = new MediaMetadata({ title: S.tabSounds, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, () => { api.stop(); api.onlock?.(); }); } catch {} };
  const api = {
    get on() { return on; }, locked: false, vol: own || { rain: 60, stream: 0, waves: 0, wind: 0, fire: 0, night: 0, white: 0, brown: 0, ...store.get('mix', {}) },
    set(k, v) { api.vol[k] = v; store.set('mix', api.vol); if (on) { api.apply(k); live(.8); api.locked = false; settle(); } },
    apply(k) { const v = Math.min(100, Math.max(0, +api.vol[k] || 0)) / 100; if (v && !nodes[k]) { const g = nodes[k] = ac.createGain(); g.gain.value = 0; g.connect(master); natureOf(k).then(([l, r]) => { const b = ac.createBuffer(2, l.length, MIXRATE), q = ac.createBufferSource(); b.getChannelData(0).set(l); b.getChannelData(1).set(r); q.buffer = b; q.loop = true; q.connect(g); q.start(); }).catch(() => {}); } nodes[k]?.gain.setTargetAtTime(v * v * 1.9, ac.currentTime, .15); },
    until(t) { until = t; if (on) { live(.8); settle(); } },
    start() {
      unlock(); if (!ac) return; if (!master) { master = ac.createGain(); master.gain.value = 0; master.connect(limiter(ac)).connect(ac.destination); }
      // the player is started inside the tap, because phones only allow that; the real file follows
      if (!file) { file = new Audio(); file.onended = () => { if (until) { api.stop(); api.onlock?.(); } }; }
      if (locks()) { file.src = '/assets/t/snd/none.mp3'; file.loop = true; file.play().catch(() => {}); }
      on = true; Object.keys(api.vol).forEach(k => KINDS.includes(k) && api.apply(k)); live(.8); const id = job; setTimeout(() => id === job && settle(), 0);
    },
    settle, stop(slow) { if (!on) return; on = false; api.locked = false; drop(); master.gain.setTargetAtTime(0, ac.currentTime, slow ? 3 : .15); }
  };
  return api;
}
// One quiet sound that keeps a running timer company, or none. It starts and stops with the timer.
function backing() {
  const sel = $('#bgS'); if (!sel) return () => {}; let m, now = '', until = 0, last = [false, 0]; sel.value = KINDS.includes(opt.bg) ? opt.bg : '';
  const go = (on, end) => {
    last = [on, end]; const k = on && KINDS.includes(opt.bg) ? opt.bg : ''; if (k === now && (!k || Math.abs(end - until) < 1500)) return;
    if (!k) { now = ''; if (m) m.stop(); return; } if (!m) m = mixer({}); if (k !== now) { m.stop(); for (const x of KINDS) { m.vol[x] = 0; m.apply(x); } m.vol[k] = 62; m.start(); } now = k; until = end; m.until(end);
  };
  sel.onchange = () => { setOpt('bg', sel.value); unlock(); go(...last); }; addEventListener('lockchange', () => { if (now) { now = ''; m.stop(); go(...last); } }); return go;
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
    let p = todayPlan(), rang = 0; const arm = () => { const now = Date.now(), f = flow(p.items, p.at, now); Track.arm(f.live < 0 ? [] : p.items.map((i, x) => ({ at: x === f.live ? f.rows[x].due : f.rows[x].e, clip: alarmOf(), times: 2, off: !!i.done || x < f.live })).filter(e => !e.off && e.at > now), S.tabDay, () => {}); }, save = () => { store.set('plan', p); arm(); }, hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
    const put = (n, min) => { if (p.items.length > 39) { toast(S.max); return false; } if (!p.items.length) p.at = Math.floor(Date.now() / 60000) * 60000; else if (p.items.every(i => i.done)) p.items.at(-1).done = Math.max(p.items.at(-1).done, Date.now()); p.items.push({ id: Date.now() + Math.random(), n, min }); return true; };
    let key = '';
    function draw() {
      const now = Date.now(), f = flow(p.items, p.at, now), it = p.items[f.live], row = f.rows[f.live], big = $('#big');
      $('#acts').hidden = !it; $('#extra').hidden = !p.items.length; big.hidden = !it;
      if (it) {
        const wait = now < row.s, over = now > row.due, c = clock(wait ? row.s - now : over ? now - row.due : row.due - now);
        num(big, (over ? '+' : '') + c); big.classList.toggle('long', c.length > 4); say($('#name0'), it.n); say($('#main'), wait ? t('startsIn', ftime(row.s, HERE)) : over ? S.late : t('until', ftime(row.due, HERE)));
        skyHour = wait ? null : dayOf((now - row.s) / (row.due - row.s)); if (over && rang !== it.id) { rang = it.id; if (now - row.due < 60000) { if (!Track.playing) beep(); buzz([200, 100, 200]); } } setTitle(!wait && (over ? '+' : '') + c, it.n, BASE);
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
    ticker(() => { if (p.d !== dayKey(Date.now()) && !p.items.some(i => !i.done)) { p = todayPlan(); save(); } draw(); }, 500); keepArmed(arm);
  },

  notes() {
    let ns = getNotes(), editing = null, seen = Date.now(); const arm = () => Track.arm(ns.filter(n => n.at > Date.now()).map(n => ({ at: n.at, clip: alarmOf(), times: 4 })), S.tabNotes, () => {}), save = () => { store.set('notes', ns); arm(); }, box = $('#txt'), at = $('#when'), q = $('#q');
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
    q.oninput = draw; keepArmed(arm);
    ticker(() => { const now = Date.now(), hit = ns.filter(n => n.at > seen && n.at <= now); seen = now; if (hit.length) { if (now - hit[0].at < 65000) { if (!Track.playing) beep(); buzz([200, 100, 200]); } toast(hit.map(n => n.n.slice(0, 80)).join(' · '), hit.length > 1 ? 8000 : 5000); } draw(); }, 1000);
  },

  sounds() {
    let state; const show = () => { const [m, until] = state, c = until ? clock(until - Date.now()) : ''; num($('#big'), c); $('#big').hidden = !c; { const n = $('#lockState'); n.hidden = !m.locked; say(n, S.lockOn2); } say($('#main'), NOISES.filter(k => +m.vol[k] > 0).map(k => S[nCap(k)]).join(' + ') || S.mix); setTitle(m.on && S[nCap(NOISES.find(k => +m.vol[k] > 0) || 'rain')], S.tabSounds, BASE); };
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
        const go = el('button', { className: 'btn ghost', type: 'button', textContent: S.focusOn, hidden: !!x.done, onclick: () => { store.set('focusTask', x.n.slice(0, 80)); LIFE.go(base + 'focus/'); } });
        return el('li', { className: 't-item' + (x.done ? ' done' : '') }, cb, el('div', {}, el('b', { textContent: x.n })), go, xBtn(x.n, () => { xs = xs.filter(o => o !== x); save(); draw(); }));
      }));
    }
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return need($('#name')); if (xs.length > 99) return toast(S.max); xs.push({ id: Date.now(), n, done: false }); $('#name').value = ''; save(); keepData(); draw(); };
    $('#clear').onclick = () => { xs = xs.filter(x => !x.done); save(); draw(); }; draw();
  },

  wheel() {
    const ta = $('#names'), cv = $('#wheel'), drop = $('#drop'), parse = v => v.split('\n').map(x => x.trim().slice(0, 40)).filter(Boolean).slice(0, 60);
    const linked = new URLSearchParams(location.hash.slice(1)).get('w'); let list = linked ? parse(linked) : arr('wheel', x => typeof x === 'string'), rot = 0, busy = false, late = false, pend = null; const keep = () => { store.set('wheel', list); if (location.hash) history.replaceState(history.state, '', location.pathname); }; addEventListener('hashchange', () => { if (/[#&]w=/.test(location.hash)) LIFE.go(location.href, true); });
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
      if (busy) return; if (pend) pend(); if (list.length < 2) return toast(S.need2); unlock(); busy = true; $('#go').disabled = true; say($('#main'), '…');
      const win = fairIndex(list.length, rand), a = 2 * Math.PI / list.length, from = rot % (2 * Math.PI), jitter = (rand() / 4294967296 - .5) * .7 * a;
      const to = -Math.PI / 2 - (win + .5) * a + jitter; let turn = (to - from) % (2 * Math.PI); if (turn < 0) turn += 2 * Math.PI; turn += calm ? 0 : 12 * Math.PI; const t0 = performance.now(), T = calm ? 1 : 4200; let seg = -1;
      const step = now => {
        const p = Math.min(1, (now - t0) / T); rot = from + turn * (1 - (1 - p) ** 3.4); draw(); const s = Math.floor(rot / a); if (s !== seg && p < .97) { seg = s; if (!calm && ac && opt.vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1500; g.gain.setValueAtTime(opt.vol / 2500, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .03); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .04); } }
        if (p < 1) return requestAnimationFrame(step);
        busy = false; $('#go').disabled = false; const won = list[win]; say($('#main'), won); beep(3); buzz(80); if (late) { late = false; list = parse(ta.value); keep(); if (list.length) draw(); }
        if (drop.checked && list.length > 2) { let t; pend = () => { clearTimeout(t); pend = null; const k = list[win] === won ? win : list.indexOf(won); if (k < 0 || list.length < 3) return; list.splice(k, 1); ta.value = list.join('\n'); keep(); draw(); }; t = setTimeout(pend, 1200); }
      };
      requestAnimationFrame(step);
    };
    ta.oninput = () => { if (busy) { late = true; return; } list = parse(ta.value); keep(); if (list.length) draw(); };
    $('#share').onclick = () => share(S.shWheel, location.href.split('#')[0] + '#' + new URLSearchParams({ w: list.join('\n') }));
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
    ticker(() => { if (toDay(dayKey(Date.now())) !== today) LIFE.go(location.pathname, true); }, 20000); // a new day began while the page was open
  }
};
