const KEYS = ['opt', 'timers', 'sw', 'focus', 'focusCfg', 'focusDays', 'focusTask', 'alarms', 'workout', 'cities', 'meet', 'weekend', 'habits', 'tasks', 'wheel', 'mix', 'week1', 'lang', 'plan', 'notes', 'draft', 'tasbih', 'popped', 'toy', 'chal', 'diary', 'used', 'payday', 'until', 'land', 'brk', 'brkN', 'brkEvery'];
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
    let p = todayPlan(), rang = 0; const arm = () => { const now = Date.now(), f = flow(p.items, p.at, now); Track.arm(f.live < 0 ? [] : p.items.map((i, x) => ({ at: x === f.live ? f.rows[x].due : f.rows[x].e, clip: opt.sound, times: 3, off: !!i.done || x < f.live })).filter(e => !e.off && e.at > now), S.tabDay, () => {}); }, save = () => { store.set('plan', p); arm(); }, hm = ms => { const d = new Date(ms); return pad(d.getHours()) + ':' + pad(d.getMinutes()); };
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
    let ns = getNotes(), editing = null, seen = Date.now(); const arm = () => Track.arm(ns.filter(n => n.at > Date.now()).map(n => ({ at: n.at, clip: opt.sound, times: 8 })), S.tabNotes, () => {}), save = () => { store.set('notes', ns); arm(); }, box = $('#txt'), at = $('#when'), q = $('#q');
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
    ticker(() => { const now = Date.now(), hit = ns.find(n => n.at > seen && n.at <= now); seen = now; if (hit) { if (now - hit.at < 65000) { if (!Track.playing) beep(); buzz([200, 100, 200]); } toast(hit.n.slice(0, 80)); } draw(); }, 1000);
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
