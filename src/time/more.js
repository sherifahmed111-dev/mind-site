const KEYS = ['opt', 'timers', 'sw', 'focus', 'focusCfg', 'focusDays', 'focusTask', 'alarms', 'workout', 'cities', 'meet', 'weekend', 'habits', 'tasks', 'wheel', 'mix', 'week1', 'lang'];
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
    try { if (file.size > 2e6) throw 0; j = JSON.parse(await file.text()); if (j.app !== 'time-tools' || !j.data || typeof j.data !== 'object') throw 0; } catch { return toast(S.badFile); }
    if (!confirm(S.restoreQ)) return;
    const list = ['timers', 'alarms', 'cities', 'meet', 'habits', 'tasks', 'wheel'];
    for (const k of KEYS) if (Object.hasOwn(j.data, k) && list.includes(k) === Array.isArray(j.data[k])) store.set(k, j.data[k]);
    location.reload();
  };
}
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
function mixer() {
  const nodes = {}; let master, on = false;
  const make = k => {
    const g = ac.createGain(); g.gain.value = 0; g.connect(master);
    const loop = (kind, ...chain) => { const s = ac.createBufferSource(); s.buffer = noiseBuffer(ac, kind); s.loop = true; let n = s; for (const x of chain) { n.connect(x); n = x; } n.connect(g); s.start(); };
    const filt = (type, f, q = .7) => { const x = ac.createBiquadFilter(); x.type = type; x.frequency.value = f; x.Q.value = q; return x; };
    const lfo = (param, hz, amount) => { const o = ac.createOscillator(), a = ac.createGain(); o.frequency.value = hz; a.gain.value = amount; o.connect(a).connect(param); o.start(); };
    const gain = v => { const x = ac.createGain(); x.gain.value = v; return x; };
    if (k === 'white') loop('white'); else if (k === 'brown') loop('brown');
    else if (k === 'rain') { loop('pink', filt('highpass', 700), gain(1.5)); loop('white', filt('bandpass', 6500, .5), gain(.35)); }
    else if (k === 'waves') { const a = gain(.55), f = filt('lowpass', 700); lfo(a.gain, .09, .42); lfo(f.frequency, .09, 420); loop('pink', f, a, gain(2.2)); }
    else if (k === 'wind') { const f = filt('bandpass', 420, 2.2), a = gain(.8); lfo(f.frequency, .07, 190); lfo(f.frequency, .19, 70); lfo(a.gain, .11, .4); loop('pink', f, a, gain(3.4)); }
    else { loop('brown', filt('lowpass', 420), gain(.8)); loop('crackle', filt('highpass', 900), gain(.9)); }
    return g;
  };
  const api = {
    get on() { return on; }, vol: { rain: 60, waves: 0, wind: 0, fire: 0, white: 0, brown: 0, ...store.get('mix', {}) },
    set(k, v) { api.vol[k] = v; store.set('mix', api.vol); if (on) api.apply(k); },
    apply(k) { const v = Math.min(100, Math.max(0, +api.vol[k] || 0)) / 100; if (v && !nodes[k]) nodes[k] = make(k); nodes[k]?.gain.setTargetAtTime(v * v, ac.currentTime, .15); },
    start() { unlock(); if (!ac) return; if (!master) { master = ac.createGain(); master.gain.value = 0; const lim = ac.createDynamicsCompressor(); lim.threshold.value = -10; lim.ratio.value = 16; lim.knee.value = 6; lim.attack.value = .002; master.connect(lim).connect(ac.destination); } on = true; NOISES.forEach(api.apply); master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(.8, ac.currentTime, .4); },
    stop(slow) { if (!on) return; on = false; master.gain.cancelScheduledValues(ac.currentTime); master.gain.setTargetAtTime(0, ac.currentTime, slow ? 3 : .15); }
  };
  return api;
}
function mixUI(onChange = () => {}) {
  const box = $('#mix'); if (!box) return; const m = mixer(), sl = $('#sleep'); let until = 0;
  box.replaceChildren(...NOISES.map(k => { const i = el('input', { type: 'range', min: 0, max: 100, step: 5, value: m.vol[k] }); i.oninput = () => { m.set(k, +i.value); onChange(m, until); }; return el('label', {}, S[nCap(k)], i); }));
  const draw = () => { $('#mixGo').textContent = m.on ? S.stop : S.play; onChange(m, until); };
  const arm = () => until = m.on && +sl.value ? Date.now() + sl.value * 60000 : 0;
  $('#mixGo').onclick = () => { m.on ? m.stop() : m.start(); arm(); draw(); }; sl.onchange = () => { arm(); draw(); };
  setInterval(() => { if (until && Date.now() >= until) { until = 0; m.stop(true); draw(); } }, 1000); draw(); return m;
}

const MORE = {
  sounds() {
    let state; const show = () => { const [m, until] = state, c = until ? clock(until - Date.now()) : ''; num($('#big'), c); $('#big').hidden = !c; $('#main').textContent = NOISES.filter(k => +m.vol[k] > 0).map(k => S[nCap(k)]).join(' + ') || S.mix; setTitle(m.on && S[nCap(NOISES.find(k => +m.vol[k] > 0) || 'rain')], S.tabSounds, BASE); };
    mixUI((m, until) => { state = [m, until]; show(); }); setInterval(() => state && show(), 1000); fullscreen($('.stage'), $('#full'));
  },

  habits() {
    let hs = getHabits(); const save = () => store.set('habits', hs), today = () => dayKey(Date.now());
    function draw() {
      const k = today(), done = hs.filter(h => h.d[k]).length, days = [6, 5, 4, 3, 2, 1, 0].map(i => { const d = new Date(); d.setDate(d.getDate() - i); return d; });
      num($('#big'), done + '/' + hs.length); $('#big').hidden = !hs.length; $('#main').textContent = !hs.length ? S.noHabits : done === hs.length ? S.allDone : S.doneToday; skyHour = hs.length ? dayOf(done / hs.length) : null;
      $('#list').replaceChildren(...hs.map(h => {
        const n = streak(h.d, Date.now());
        return el('li', { className: 'habit' }, el('div', { className: 'row' }, el('b', { textContent: h.n }), el('span', { className: 'note', textContent: n ? unit(n, 'day') + (n > 1 ? ' ' + S.dStreak.replace(/^\S+\s/, '') : '') : '' }), xBtn(h.n, () => { if (confirm(t('delQ', h.n))) { hs = hs.filter(o => o !== h); save(); draw(); } })),
          el('div', { className: 'week' }, ...days.map(d => { const dk = dayKey(+d), b = el('button', { type: 'button', onclick: () => { if (h.d[dk]) delete h.d[dk]; else { h.d[dk] = 1; buzz(30); } save(); draw(); [...$('#list').children][hs.indexOf(h)]?.querySelectorAll('.week button')[days.indexOf(d)]?.focus({ preventScroll: true }); } }, el('small', { textContent: fdate(+d, HERE, { weekday: 'short' }) }), el('i', { textContent: h.d[dk] ? '✓' : d.getDate() })); b.setAttribute('aria-pressed', !!h.d[dk]); b.setAttribute('aria-label', h.n + SEP + fdate(+d, HERE)); return b; })));
      }));
    }
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return; if (hs.length > 19) return toast(S.max); hs.push({ id: Date.now(), n, d: {} }); $('#name').value = ''; save(); keepData(); draw(); };
    draw(); let k = today(); ticker(() => { if (today() !== k) { k = today(); draw(); } }, 5000);
  },

  tasks() {
    let xs = getTasks(); const save = () => store.set('tasks', xs), base = document.querySelector('link[rel=canonical]').href.replace(/^https?:\/\/[^/]+/, '').replace(/tasks\/$/, '');
    function draw() {
      const done = xs.filter(x => x.done).length; num($('#big'), done + '/' + xs.length); $('#big').hidden = !xs.length; $('#main').textContent = !xs.length ? S.noTasks : done === xs.length ? S.allDone : S.doneToday; skyHour = xs.length ? dayOf(done / xs.length) : null; $('#clear').hidden = !done;
      $('#list').replaceChildren(...[...xs].sort((a, b) => !!a.done - !!b.done).map(x => {
        const cb = el('input', { type: 'checkbox', checked: !!x.done, onchange: () => { x.done = cb.checked; save(); draw(); } }); cb.setAttribute('aria-label', x.n);
        const go = el('button', { className: 'btn ghost', type: 'button', textContent: S.focusOn, hidden: !!x.done, onclick: () => { store.set('focusTask', x.n.slice(0, 80)); location.href = base + 'focus/'; } });
        return el('li', { className: 't-item' + (x.done ? ' done' : '') }, cb, el('div', {}, el('b', { textContent: x.n })), go, xBtn(x.n, () => { xs = xs.filter(o => o !== x); save(); draw(); }));
      }));
    }
    $('#set').onsubmit = e => { e.preventDefault(); const n = $('#name').value.trim(); if (!n) return; if (xs.length > 99) return toast(S.max); xs.push({ id: Date.now(), n, done: false }); $('#name').value = ''; save(); keepData(); draw(); };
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
      if (busy) return; if (list.length < 2) return toast(S.need2); unlock(); busy = true; $('#go').disabled = true; $('#main').textContent = '…';
      const win = fairIndex(list.length, rand), a = 2 * Math.PI / list.length, from = rot % (2 * Math.PI), jitter = (rand() / 4294967296 - .5) * .7 * a;
      const to = -Math.PI / 2 - (win + .5) * a + jitter; let turn = (to - from) % (2 * Math.PI); if (turn < 0) turn += 2 * Math.PI; turn += calm ? 0 : 12 * Math.PI; const t0 = performance.now(), T = calm ? 1 : 4200; let seg = -1;
      const step = now => {
        const p = Math.min(1, (now - t0) / T); rot = from + turn * (1 - (1 - p) ** 3.4); draw(); const s = Math.floor(rot / a); if (s !== seg && p < .97) { seg = s; if (!calm && ac && opt.vol) { const o = ac.createOscillator(), g = ac.createGain(); o.frequency.value = 1500; g.gain.setValueAtTime(opt.vol / 2500, ac.currentTime); g.gain.exponentialRampToValueAtTime(.0001, ac.currentTime + .03); o.connect(g).connect(ac.destination); o.start(); o.stop(ac.currentTime + .04); } }
        if (p < 1) return requestAnimationFrame(step);
        busy = false; $('#go').disabled = false; $('#main').textContent = list[win]; beep(3); buzz(80);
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
    num($('#big'), String(D(today).getUTCDate())); $('#main').textContent = f(today, long); $('#sub').textContent = t('weekN', isoWeek(today)) + ' · ' + t('dayN', dayOfYear(today));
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
