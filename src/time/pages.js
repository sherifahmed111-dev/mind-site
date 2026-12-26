// Draws a 1080x1080 picture, shows it, and offers to send it or keep it.
async function saveCard(file, hour, title, big, sub, foot, [text, link]) {
  const c = el('canvas', { width: 1080, height: 1080 }), x = c.getContext('2d'), s = ['', ...skyColors(hour)], g = x.createLinearGradient(0, 0, 0, 1080);
  await Promise.all(['م', '1', 'ş'].map(ch => document.fonts.load('600 80px Readex', ch))).catch(() => {});
  g.addColorStop(0, s[1]); g.addColorStop(1, s[2]); x.fillStyle = g; x.fillRect(0, 0, 1080, 1080);
  x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = AR ? 'rtl' : 'ltr';
  const font = (w, z) => x.font = `${w} ${z}px Readex, Tahoma, sans-serif`;
  font(600, 74); const lines = [''];
  for (const w of title.split(/\s+/)) { const n = (lines.at(-1) + ' ' + w).trim(); if (x.measureText(n).width > 920 && lines.at(-1)) lines.push(w); else lines[lines.length - 1] = n; }
  lines.slice(0, 3).forEach((l, i) => x.fillText(l, 540, 210 + i * 100, 960));
  let z = 300; do font(500, z); while (x.measureText(big).width > 960 && (z -= 10) > 60); x.fillText(big, 540, 740);
  font(500, 54); x.fillText(sub, 540, 850, 960); font(400, 40); x.fillText(foot, 540, 950, 960);
  c.toBlob(b => {
    const url = URL.createObjectURL(b), img = el('img', { src: url, alt: title + ' ' + big, className: 'shpic', width: 1080, height: 1080 }), keep = el('button', { className: 'btn ghost', type: 'button', textContent: S.saveIt, onclick: () => { el('a', { href: url, download: file }).click(); toast(S.imgSaved); } });
    let pic = null; try { pic = { files: [new File([b], file, { type: 'image/png' })], text: text + '\n' + link }; if (!navigator.canShare || !navigator.canShare(pic)) pic = null; } catch { pic = null; }
    const send = pic && el('button', { className: 'btn', type: 'button', textContent: S.shareTo, onclick: async () => { try { await navigator.share(pic); } catch (e) { if (e.name !== 'AbortError' && e.name !== 'InvalidStateError') keep.click(); } } }); if (!pic) keep.className = 'btn';
    popup(S.saveImg, img, el('div', { className: 'shto' }, ...(send ? [send] : []), keep));
  });
}
function options() {
  const snd = $('#oSound'), vol = $('#oVol'), h = $('#oH12');
  // a change while something rings is heard at once, and silence means silence
  const changed = () => { unlock(); dispatchEvent(new Event('lockchange')); if (mute()) { Track.stop(); quiet_(); } else if (Track.playing && ringT) Track.level(); else beep(); };
  if (snd) { snd.value = opt.sound === 'none' ? 'none' : alarmOf(); vol.value = opt.vol; snd.onchange = () => { setOpt('sound', snd.value); changed(); }; vol.onchange = () => { setOpt('vol', +vol.value); changed(); }; $('#oTest').onclick = () => { unlock(); beep(); }; }
  const why = $('#lockWhy'); if (why) why.onclick = () => { const n = $('#lockNote'); n.hidden = !n.hidden; why.setAttribute('aria-expanded', !n.hidden); };
  const lk = $('#lock'); if (lk) { lk.checked = opt['lock_' + lockKey] !== false; lk.onchange = () => { setOpt('lock_' + lockKey, lk.checked); if (!lk.checked) Track.stop(); dispatchEvent(new Event('lockchange')); }; }
  const th = $('#oTheme'); if (th) { th.value = opt.theme || 'auto'; th.onchange = () => { setOpt('theme', th.value); document.documentElement.dataset.theme = th.value; }; }
  if (h) { h.value = opt.h12 ? '12' : '24'; h.onchange = () => { setOpt('h12', h.value === '12'); location.reload(); }; }
}
const setTitle = (v, name, base) => document.title = v ? v + ' · ' + name : base;
const BASE = document.title;

const FIRST = { ar: ['Cairo', 'Riyadh', 'Dubai', 'London', 'New York'], es: ['Madrid', 'Mexico City', 'Bogota', 'Buenos Aires', 'New York'], fr: ['Paris', 'Montreal', 'Casablanca', 'London', 'New York'], de: ['Berlin', 'London', 'New York', 'Dubai', 'Tokyo'], pt: ['Sao Paulo', 'Lisbon', 'London', 'New York', 'Tokyo'], tr: ['Istanbul', 'Berlin', 'London', 'New York', 'Dubai'], id: ['Jakarta', 'Singapore', 'Tokyo', 'London', 'New York'] }[LANG] || ['London', 'New York', 'Los Angeles', 'Dubai', 'Tokyo'];
const PAGES = {
  home() {
    // each tile shows what is really going on in that tool
    const live = (k, v) => { const n = $(`[data-live="${k}"]`); if (n) n.textContent = v; };
    const tiles = () => {
      const now = Date.now(), ts = store.get('timers', []), run = (Array.isArray(ts) ? ts : []).filter(o => o.end > now).sort((a, b) => a.end - b.end)[0], fo = store.get('focus', null), days = store.get('focusDays', {}), as = store.get('alarms', []), na = (Array.isArray(as) ? as : []).filter(a => a.at > now).sort((a, b) => a.at - b.at)[0], w = { w: 40, r: 20, n: 8, ...store.get('workout', {}) };
      live('timer', run ? clock(run.end - now) : S.idle);
      live('focus', fo?.end > now ? clock(fo.end - now) : (days[dayKey(now)] || 0) + ' ' + S.mToday);
      live('alarm', na ? ftime(na.at, HERE) : S.noAlarm);
      const hs = getHabits(), tk = getTasks(), dk = dayKey(now); live('habits', hs.length ? hs.filter(h => h.d[dk]).length + ' / ' + hs.length : S.newHabit); live('tasks', tk.length ? tk.filter(x => x.done).length + ' / ' + tk.length : S.newTask); live('calendar', t('weekN', isoWeek(toDay(dk))));
      const pl = todayPlan(), fl = flow(pl.items, pl.at, now), li = pl.items[fl.live]; live('day', li ? li.n + ' · ' + t('until', ftime(fl.rows[fl.live].e, HERE)) : S.dayIdle); const nt = getNotes(), nx = nt.filter(n => n.at > now).sort((a, b) => a.at - b.at)[0]; live('notes', nx ? nx.n.slice(0, 40) + ' · ' + ftime(nx.at, HERE) : nt.length ? nt.length + ' ' + S.nNotes : S.noteLab);
      { const tb = getTasbih(); if (tb.all) live('tasbih', t('todayN', fnum(tb.d[dk] || 0))); const pn = +store.get('popped', 0); if (pn > 0) live('relax', t('poppedN', fnum(pn))); }
      { const c = getChal()[dk], g = gameOf(dk); live('challenge', c ? t('chBest', gshow(g, c[0])) : gname(g)); const di = getDiary(), n = Object.keys(di).length; live('diary', di[dk] ? S.dyDone : n ? fnum(n) + ' ' + S.dyN : S.dDiary); }
      { const h = toHijri(nowDay()), u = untilList(), e = u.find(x => x.id === store.get('until', 'pay')) || u[0], n = e.at(nowDay()) - nowDay(); if (h) live('hijri', hjText(h)); live('until', e.name + ' · ' + (n ? unit(n, 'day') : S.unNow)); }
      { const v = store.get('brk', null), b = v && Number.isFinite(v.start) && v.every > 0 && breakState(v.start, v.every, now); live('break', b && b.next && !b.over ? t('bkNext', ftime(b.next, HERE)) : S.dBreak); }
      { const d = getTrip(), n = d.filter(Boolean).length; live('trip', n ? t('trStops', fnum(n)) : S.dTrip); [...document.querySelectorAll('.tdots u')].forEach((u, i) => u.classList.toggle('on', d[i])); }
      live('workout', w.w + ' / ' + w.r + ' × ' + w.n);
      const names = store.get('cities', null) || FIRST, list = names.map(n => CITIES.find(c => c.en === n)).filter(c => c && c.z !== HERE).slice(0, 2);
      live('world', list.map(c => cityName(c) + ' ' + ftime(now, c.z)).join(' · '));
      const y = new Date(now).getFullYear(); live('countdown', t('left', unit(toDay(y + 1 + '-01-01') - toDay(dayKey(now)), 'day')) + ' · ' + (y + 1));
    };
    const box = nowBox(); favTools(); heroPlay(); ticker(() => { tiles(); box(); }, 1000);
    ticker(() => { const d = new Date(); clockOn($('#clock'), d.getHours(), d.getMinutes()); const hj = AR && toHijri(nowDay()); say($('#date'), fdate(+d, HERE)); if (hj) say($('#hjLine'), hjText(hj)); }, 1000);
    $('#where').textContent = t('inZone', hereName());
  },

  timer() {
    const stage = $('.stage'), big = $('#big'), list = $('#more');
    const fresh = (dur, name = '') => ({ id: Date.now() + Math.random(), dur, left: dur, end: 0, rang: false, name });
    let ts = store.get('timers', null);
    if (!Array.isArray(ts) || !ts.length) ts = [fresh(300000)];
    let q1 = null; const q = Number(new URLSearchParams(location.hash.slice(1)).get('m'));
    if (q > 0 && q < 1440) { const f = { ...fresh(q * 60000), quick: 1 }, o = ts[0]; if (!o.end && !o.rang && !(o.left < o.dur) && !o.name) ts[0] = f; else if (ts.length > 9) { f.full = 1; toast(S.tooMany); } else ts.unshift(f); q1 = f.full ? null : f; history.replaceState(null, '', location.pathname); }
    const auto = q1; if (auto) auto.end = Date.now() + auto.left;
    const save = () => store.set('timers', ts), left = o => o.end ? o.end - Date.now() : o.left; if (auto) save();
    const label = o => o.rang ? S.stopSound : o.end ? S.pause : o.left < o.dur ? S.resume : S.start;
    const quiet = () => { if (!ts.some(o => o.rang)) hush(); }; let stopped = 0;
    const over = o => o.rang || (o.end && o.end <= Date.now());
    // One tap silences everything that rings. A quick timer that has done its job leaves the list if others are waiting.
    const calmDown = () => { for (const o of ts.filter(over)) { o.rang = false; o.left = o.dur; o.end = 0; if (ts.length > 1 && (o.quick || ts.some(k => k.end))) { ts = ts.filter(k => k !== o); if (!o.quick) ts.push(o); } } stopped = Date.now(); save(); hushAll(); draw(); arm(); };
    function toggle(o) {
      unlock(); if (Date.now() - stopped < 600) { stopped = Date.now(); return; } // the second half of an impatient double tap must not start it again
      if (o.rang) return calmDown();
      if (o.end) { o.left = Math.max(0, left(o)); o.end = 0; }
      else if (o.left > 0) o.end = Date.now() + o.left;
      save(); draw(); arm();
    }
    const back = backing(); const arm = () => { const r = ts.filter(o => o.end); if (!r.length && ts.some(o => o.rang)) return back(false); const all = () => r.forEach(o => { if (o.end > Date.now()) { o.left = left(o); o.end = 0; } }); Track.arm([...(ts.some(o => o.rang) ? [{ at: Date.now(), clip: alarmOf(), times: RING }] : []), ...r.map(o => ({ at: o.end, clip: alarmOf(), times: RING }))], r.map(o => o.name || S.tabTimer).join(' · '), () => { all(); ts.some(over) ? calmDown() : (save(), draw(), arm()); }); back(ts.some(o => o.end) && !ts.some(o => o.rang), Math.min(...r.map(o => o.end))); };
    addEventListener('lockchange', arm); others('timers', () => { const v = store.get('timers', null); if (!Array.isArray(v) || !v.length) return; ts = v; if (!ts.some(over)) hush(); draw(); arm(); });
    function draw() {
      const m = ts[0], txt = clock(left(m));
      num(big, txt); big.classList.toggle('long', txt.length > 5); big.classList.toggle('ringing', m.rang);
      skyHour = m.rang ? 18.6 : m.end || m.left < m.dur ? dayOf(1 - left(m) / m.dur) : null;
      say($('#go'), label(m)); $('#reset').disabled = !m.end && !m.rang && m.left === m.dur;
      say($('#main'), m.rang ? S.timeUp : m.name || '');
      const key = ts.slice(1).map(o => o.id + label(o)).join();
      if (list.dataset.k !== key) {
        list.dataset.k = key;
        list.replaceChildren(...ts.slice(1).map(o => {
          const name = o.name || S.tabTimer + ' ' + clock(o.dur), x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { ts = ts.filter(k => k !== o); quiet(); save(); draw(); arm(); } }); x.setAttribute('aria-label', t('remove', name));
          return el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: name }), numEl(clock(left(o)))), el('button', { className: 'btn ghost', type: 'button', textContent: label(o), onclick: () => toggle(o) }), x);
        }));
      } else ts.slice(1).forEach((o, i) => { const n = $('.num', list.children[i]); num(n, clock(left(o))); n.classList.toggle('ringing', o.rang); });
      const run = ts.filter(o => o.end || o.rang).sort((a, b) => left(a) - left(b))[0];
      setTitle(run && (run.rang ? S.timeUp : clock(left(run))), S.tabTimer, BASE); wake(!!run);
    }
    $('#go').onclick = () => toggle(ts[0]); stage.addEventListener('click', e => { if (ts.some(o => o.rang) && !e.target.closest('button')) calmDown(); });
    $('#reset').onclick = () => { const o = ts[0]; o.rang = false; o.end = 0; o.left = o.dur; quiet(); save(); draw(); arm(); };
    const read = () => ['#h', '#m', '#s'].reduce((a, k, i) => a + Math.max(0, Math.floor(+$(k).value || 0)) * [3600, 60, 1][i], 0) * 1000;
    const fail = m => { $('#err').textContent = m || ''; $('#err').hidden = !m; };
    document.querySelectorAll('[data-min]').forEach(b => b.onclick = () => { const o = ts[0], f = fresh(b.dataset.min * 60000); if (o.name && !o.rang && (o.end || o.left < o.dur)) { if (ts.length > 9) return toast(S.tooMany); ts.unshift(f); } else ts[0] = f; quiet(); save(); toggle(ts[0]); stage.scrollIntoView({ block: 'start' }); });
    $('#set').onsubmit = e => {
      e.preventDefault(); const ms = read(); if (ms < 1000 || ms > 359999000) return fail(S.badLen); fail();
      const o = fresh(ms, $('#name').value.trim());
      if (e.submitter?.id === 'add') { if (ts.length > 9) return fail(S.tooMany); ts.push(o); } else { ts[0] = o; stage.scrollIntoView({ block: 'start' }); }
      quiet(); save(); toggle(o); $('#name').value = '';
    };
    fullscreen(stage, $('#full'));
    document.addEventListener('keydown', e => { if (e.code === 'Space' && !/INPUT|BUTTON|A|SUMMARY|SELECT/.test(e.target.tagName)) { e.preventDefault(); toggle(ts[0]); } });
    ticker(() => { let hit = false; let missed = true; for (const o of ts) if (o.end && o.end <= Date.now()) { if (!rangLocked(o.end)) missed = false; o.end = 0; o.left = 0; o.rang = true; hit = true; } if (hit) { ts.sort((a, b) => !!b.rang - !!a.rang); save(); back(false); if (!missed) ring(); } draw(); }, 200); arm();
    // stopwatch
    let sw = store.get('sw', { start: 0, acc: 0, laps: [] });
    const run = () => sw.acc + (sw.start ? Date.now() - sw.start : 0);
    const f = ms => { const x = Math.floor(ms / 1000); return (x >= 3600 ? Math.floor(x / 3600) + ':' : '') + pad(Math.floor(x / 60) % 60) + ':' + pad(x % 60) + '.' + Math.floor(ms % 1000 / 100); };
    const sdraw = () => { num($('#sw'), f(run())); $('#sgo').textContent = sw.start ? S.stop : run() ? S.resume : S.start; $('#slap').textContent = sw.start ? S.lap : S.reset; $('#slap').disabled = !run(); };
    const laps = () => $('#laps').replaceChildren(...sw.laps.map((l, i) => el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: S.lap + ' ' + (i + 1) })), numEl(f(l - (sw.laps[i - 1] || 0))))).reverse());
    $('#sgo').onclick = () => { if (sw.start) { sw.acc = run(); sw.start = 0; } else sw.start = Date.now(); store.set('sw', sw); sdraw(); };
    $('#slap').onclick = () => { if (sw.start) sw.laps.push(run()); else sw = { start: 0, acc: 0, laps: [] }; store.set('sw', sw); laps(); sdraw(); };
    laps(); setInterval(() => { if (sw.start) sdraw(); }, 100); sdraw();
  },

  focus() {
    const cfg = { f: 25, b: 5, l: 15, ...store.get('focusCfg', {}) }; let st = store.get('focus', null), days = store.get('focusDays', {}), ringing = false;
    const len = k => cfg[k] * 60000, names = { f: S.focus, b: S.short, l: S.long };
    if (!st || !'fbl'.includes(st.k)) st = { k: 'f', left: len('f'), dur: len('f'), end: 0, n: 0 };
    const save = () => store.set('focus', st), left = () => st.end ? st.end - Date.now() : st.left;
    const phase = k => { st.k = k; st.dur = st.left = len(k); st.end = 0; };
    function finish(at) {
      if (st.k === 'f') { const k = dayKey(at); days[k] = (days[k] || 0) + Math.round(st.dur / 60000); store.set('focusDays', days); st.n++; phase(st.n % 4 ? 'b' : 'l'); } else phase('f');
      save(); hist();
    }
    function hist() {
      const now = Date.now(), week = [...Array(7)].map((_, i) => { const d = new Date(now); d.setDate(d.getDate() - 6 + i); return d; }), v = week.map(d => days[dayKey(d)] || 0), max = Math.max(...v, 1);
      $('#today').textContent = v[6]; $('#streak').textContent = streak(days, now); $('#week').textContent = v.reduce((a, b) => a + b, 0);
      $('#bars').replaceChildren(...week.map((d, i) => { const bar = el('i'); bar.style.height = v[i] / max * 70 + '%'; return el('div', {}, String(v[i] || ''), bar, fdate(+d, HERE, { weekday: 'short' })); }));
      $('#bars').setAttribute('aria-label', week.map((d, i) => fdate(+d, HERE, { weekday: 'long' }) + ': ' + v[i]).join(SEP));
    }
    function draw() {
      const c = clock(left()); skyHour = st.end || st.left < st.dur ? (st.k === 'f' ? dayOf(1 - left() / st.dur) : 21) : null; num($('#big'), c); $('#big').classList.toggle('long', c.length > 5); say($('#phase'), ringing ? t('doneNext', names[st.k]) : names[st.k]);
      say($('#go'), ringing ? S.stopSound : st.end ? S.pause : st.left < st.dur ? S.resume : S.start);
      [...$('#dots').children].forEach((d, i) => d.classList.toggle('on', i < (st.k === 'l' ? 4 : st.n % 4)));
      setTitle(st.end && c, names[st.k], BASE); wake(!!st.end);
    }
    let stopped = 0; const quiet = () => { hushAll(); ringing = false; stopped = Date.now(); draw(); arm(); }; others('hushed', () => { if (ringing) { hush(); ringing = false; draw(); arm(); } }); others('focus', () => { const v = store.get('focus', null); if (v && 'fbl'.includes(v.k)) { st = v; days = store.get('focusDays', {}); hist(); draw(); arm(); } }); $('.stage').addEventListener('click', e => { if (ringing && !e.target.closest('button')) quiet(); });
    $('#go').onclick = () => { unlock(); if (Date.now() - stopped < 600) { stopped = Date.now(); return; } if (ringing) return quiet(); if (st.end) { st.left = Math.max(0, left()); st.end = 0; } else st.end = Date.now() + st.left; save(); draw(); arm(); };
    const arm = () => { if (!st.end && ringing) return; Track.arm(st.end ? [{ at: st.end, clip: alarmOf(), times: RING }] : [], names[st.k], () => { if (st.end) { st.left = Math.max(0, left()); st.end = 0; } hush(); ringing = false; save(); draw(); arm(); }); }; addEventListener('lockchange', arm);
    $('#skip').onclick = () => { hush(); ringing = false; phase(st.k === 'f' ? 'b' : 'f'); save(); draw(); arm(); };
    for (const k of 'fbl') { const i = $('#c' + k); i.value = cfg[k]; i.onchange = () => { const v = Math.round(+i.value); if (!(v >= 1 && v <= 180)) { i.value = cfg[k]; return toast(S.bad180); } const same = st.k === k && !st.end && st.left === st.dur; cfg[k] = i.value = v; store.set('focusCfg', cfg); if (same) phase(k); save(); draw(); }; }
    $('#wipe').onclick = () => { if (confirm(S.wipeQ)) { days = {}; store.set('focusDays', days); hist(); } };
    { const n = store.get('focusTask', ''), box = $('#task'); if (typeof n === 'string' && n) { box.firstElementChild.textContent = n; box.hidden = false; box.lastElementChild.setAttribute('aria-label', t('remove', n)); box.lastElementChild.onclick = () => { store.set('focusTask', ''); box.hidden = true; }; } }
    mixUI(); fullscreen($('.stage'), $('#full')); hist();
    ticker(() => { if (st.end && st.end <= Date.now()) { const seen = st.seen === st.end, old = seen || rangLocked(st.end); finish(st.end); ringing = !seen; if (!old) ring(); } draw(); }, 200); arm();
  },

  alarm() {
    let as = store.get('alarms', []), ringing = null; if (!Array.isArray(as)) as = [];
    // An alarm whose time passed while the page was closed is switched off, not rung late.
    as.forEach(a => { if (a.at && a.at < Date.now() - 60000) a.at = 0; });
    const save = () => store.set('alarms', as);
    function draw() {
      const next = as.filter(a => a.at).sort((a, b) => a.at - b.at)[0], now = new Date();
      clockOn($('#big'), now.getHours(), now.getMinutes()); $('#big').classList.toggle('ringing', !!ringing);
      $('#next').textContent = ringing ? ringing.name || S.timeUp : next ? S.nextAlarm + ': ' + ftime(next.at, HERE) + ' (' + dayText2(next.at) + ')' : S.noAlarm;
      $('#acts').hidden = !ringing; setTitle(ringing ? S.timeUp : next && ftime(next.at, HERE), S.tabAlarm, BASE); wake(!!next || !!ringing);
    }
    const dayText2 = ms => new Intl.RelativeTimeFormat(LOC, { numeric: 'auto' }).format((Date.parse(dayKey(ms)) - Date.parse(dayKey(Date.now()))) / 864e5, 'day');
    function rows() {
      $('#list').replaceChildren(...as.map(a => {
        const cb = el('input', { type: 'checkbox', checked: !!a.at, onchange: () => { unlock(); a.at = cb.checked ? nextAt(a.h, a.m, Date.now()) : 0; save(); draw(); arm(); } }), name = a.name || S.tabAlarm;
        cb.setAttribute('aria-label', name + ' ' + pad(a.h) + ':' + pad(a.m));
        const x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { as = as.filter(o => o !== a); if (ringing === a) { ringing = null; hush(); } save(); rows(); draw(); arm(); } }); x.setAttribute('aria-label', t('remove', name));
        return el('li', { className: 't-item' }, cb, el('div', {}, clockEl(a.h, a.m), el('span', { className: 'name', textContent: a.name || '' })), x);
      }));
    }
    $('#set').onsubmit = e => {
      e.preventDefault(); const [h, m] = $('#tm').value.split(':').map(Number); if (!Number.isFinite(h)) return toast(S.pickDate);
      if (as.length > 9) return toast(S.tooMany); unlock();
      as.push({ h, m, name: $('#name').value.trim(), at: nextAt(h, m, Date.now()) }); $('#name').value = ''; save(); rows(); draw(); arm(); $('.stage').scrollIntoView({ block: 'start' });
    };
    const arm = () => { const r = as.filter(a => a.at); if (ringing) return; Track.arm(r.map(a => ({ at: a.at, clip: alarmOf(), times: RING })), S.tabAlarm + ' · ' + r.map(a => a.name || ftime(a.at, HERE)).join(' · '), () => { if (ringing) end(false); }); }; addEventListener('lockchange', arm);
    others('hushed', () => { if (ringing) { hush(); ringing = null; draw(); arm(); } }); others('alarms', () => { const v = store.get('alarms', []); if (Array.isArray(v)) { as = v; rows(); draw(); arm(); } });
    const end = snooze => { hushAll(); if (ringing && snooze) ringing.at = Date.now() + 300000; ringing = null; save(); rows(); draw(); arm(); };
    $('#stop').onclick = () => end(false); $('#snooze').onclick = () => end(true);
    const soon = new Date(Date.now() + 36e5); $('#tm').value = pad(soon.getHours()) + ':00';
    rows(); fullscreen($('.stage'), $('#full'));
    ticker(() => { const hit = as.find(a => a.at && a.at <= Date.now()); if (hit) { const old = rangLocked(hit.at); hit.at = 0; ringing = hit; save(); rows(); hush(); if (!old) ring(); } draw(); }, 500); arm();
    setInterval(() => { if (!Track.armed && !ringing) arm(); }, 60000); // alarms further than 12 hours join the track once they are near enough
  },

  workout() {
    const cfg = { w: 40, r: 20, n: 8, ...store.get('workout', {}) }; let steps, i, end, left, beeped, done;
    const color = { ready: 5, work: 17.6, rest: 11 }, stage = $('.stage');
    const load = () => { steps = planSteps(cfg.w, cfg.r, cfg.n); i = 0; end = 0; left = steps[0][1] * 1000; beeped = 99; done = false; const s = steps.reduce((a, x) => a + x[1], 0); $('#total').textContent = t('total', clock(s * 1000)); document.querySelectorAll('[data-plan]').forEach(b => b.setAttribute('aria-pressed', b.dataset.plan === [cfg.w, cfg.r, cfg.n].join('-'))); draw(); };
    function draw() {
      const [k, , r] = steps[i], ms = done ? 0 : end ? end - Date.now() : left, c = clock(ms);
      num($('#big'), c); say($('#phase'), done ? S.finished : S[k]); say($('#round'), t('round', r + ' / ' + cfg.n));
      say($('#go'), done ? S.start : end ? S.pause : i || left < steps[0][1] * 1000 ? S.resume : S.start); $('#reset').disabled = !done && !end && !i && left === steps[0][1] * 1000;
      skyHour = done ? 21.5 : color[k]; setTitle(end && c, done ? S.finished : S[k], BASE); wake(!!end);
    }
    $('#go').onclick = () => { unlock(); if (done) load(); if (end) { left = Math.max(0, end - Date.now()); end = 0; } else end = Date.now() + left; draw(); arm(); };
    const back = backing(); const arm = () => {
      if (!end) { back(false); return Track.stop(); } const ev = []; let e = end;
      for (let k = i; k < steps.length; k++) { if (k > i) e += steps[k][1] * 1000; if (steps[k][1] > 5) for (const s of [3, 2, 1]) if (e - s * 1000 > Date.now()) ev.push({ at: e - s * 1000, clip: 'tick', times: 1 }); ev.push({ at: e, clip: alarmOf(), times: k === steps.length - 1 ? 2 : 1 }); }
      back(true, e); Track.arm(ev, S.tabWorkout, () => { if (end) { left = Math.max(0, end - Date.now()); end = 0; } draw(); arm(); }, () => { if (!end && !done) { end = Date.now() + left; draw(); arm(); } });
    }; addEventListener('lockchange', arm);
    $('#reset').onclick = () => { load(); hush(); arm(); };
    document.querySelectorAll('[data-plan]').forEach(b => b.onclick = () => { [cfg.w, cfg.r, cfg.n] = b.dataset.plan.split('-').map(Number); fill(); store.set('workout', cfg); load(); hush(); arm(); stage.scrollIntoView({ block: 'start' }); });
    const fill = () => { for (const k of 'wrn') $('#c' + k).value = cfg[k]; };
    for (const k of 'wrn') $('#c' + k).onchange = e => { const v = Math.round(+e.target.value), min = k === 'r' ? 0 : 1, max = k === 'n' ? 99 : 3600; if (v >= min && v <= max && e.target.value !== '') { cfg[k] = v; store.set('workout', cfg); load(); arm(); } else toast(min + '–' + max); fill(); };
    fill(); load(); fullscreen(stage, $('#full'));
    // leaving in the middle pauses the workout; it waits half an hour to be picked up again
    const plan = () => [cfg.w, cfg.r, cfg.n].join('-'), park = () => { const l = end ? Math.max(0, end - Date.now()) : left; store.set('woNow', !done && (i || l < steps[0][1] * 1000) ? { p: plan(), i, l, t: Date.now() } : null); };
    { const v = store.get('woNow', null); if (v && v.p === plan() && Date.now() - v.t < 18e5 && steps[v.i] && v.l > 0) { i = v.i; left = v.l; draw(); } store.set('woNow', null); } LIFE.on.push(park); addEventListener('pagehide', park);
    ticker(() => {
      if (!end) return;
      while (end && end <= Date.now()) { if (++i >= steps.length) { i = steps.length - 1; end = 0; done = true; back(false); if (!Track.playing) beep(); buzz([300, 100, 300]); } else { end += steps[i][1] * 1000; beeped = 99; if (end > Date.now()) { if (!Track.playing) beep(); buzz(200); } } }
      const s = Math.ceil((end - Date.now()) / 1000); if (end && s <= 3 && s < beeped) { beeped = s; if (steps[i][1] > 5 && !Track.playing) beep(1); }
      draw();
    }, 100);
  },

  world() {
    const byName = n => CITIES.find(c => c.en === n); let names = store.get('cities', null), shift = 0; const s = $('#shift');
    if (!Array.isArray(names)) names = FIRST;
    const draw = () => {
      const now = Date.now() + shift * 60000, p = zoneParts(now, HERE), a = Math.abs(shift);
      clockOn($('#clock'), p.hour, p.minute); $('#date').textContent = fdate(now, HERE); skyHour = shift ? p.hour + p.minute / 60 : null;
      $('#shiftText').textContent = shift ? (shift > 0 ? '+' : '−') + Math.floor(a / 60) + ':' + pad(a % 60) : S.now; $('#now').hidden = !shift;
      $('#cities').replaceChildren(...names.map(byName).filter(Boolean).map(c => cityRow(c, now, dayText(now, c.z) + SEP + diffText(now, c.z), () => { names = names.filter(n => n !== c.en); store.set('cities', names); draw(); })));
      $('#none').hidden = names.length > 0;
    };
    s.oninput = () => { shift = +s.value; draw(); }; $('#now').onclick = () => { s.value = shift = 0; draw(); };
    cityPicker($('#find'), $('#hits'), c => { if (!names.includes(c.en)) names.push(c.en); store.set('cities', names); draw(); });
    $('#where').textContent = t('yourTime', hereName());
    let last = ''; ticker(() => { const k = new Date().toISOString().slice(0, 16); if (k !== last) { last = k; draw(); } }, 1000);
  },

  countdown() {
    let cur; const d0 = new Date(); d0.setDate(d0.getDate() + 30); $('#d').value = dayKey(d0);
    $('#make').onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value || '00:00', HERE); if (!Number.isFinite(ms)) return toast(S.pickDate); location.hash = makeLink(ms, $('#n').value.trim()); $('#view').scrollIntoView({ block: 'start' }); };
    let was = 0; const arm = () => Track.arm(cur && cur.t > Date.now() ? [{ at: cur.t, clip: alarmOf(), times: 4 }] : [], cur?.n || S.tabCountdown, () => {});
    const tick = () => {
      if (!cur) return; const diff = cur.t - Date.now(); if (was > 0 && diff <= 0 && diff > -5000 && !Track.playing) { beep(); buzz([200, 100, 200]); } was = diff; const p = split(Math.abs(diff) + (diff > 0 ? 999 : 0));
      num($('#dd'), String(p.d)); num($('#hh'), pad(p.h)); num($('#mm'), pad(p.m)); num($('#ss'), pad(p.s));
      $('#when').textContent = (diff > 0 ? '' : S.since + ' ') + fdate(cur.t, HERE) + SEP + ftime(cur.t, HERE);
    };
    const load = () => { cur = readLink(location.hash); $('#acts').hidden = $('#units').hidden = !cur; $('#name').textContent = cur ? cur.n || S.tabCountdown : S.howLong; if (!cur) $('#when').textContent = S.cdIntro; $('#mk').textContent = cur ? S.cdNew : S.cdMake; tick(); };
    const msg = () => { const past = cur.t < Date.now(), p = split(Math.abs(cur.t - Date.now())), full = p.d ? unit(p.d, 'day') : p.h ? unit(p.h, 'hour') : unit(p.m, 'minute'); return `${cur.n || S.tabCountdown}: ${t(past ? 'passed' : 'shLeft', full)}\n${S.shMake}`; };
    $('#share').onclick = () => share(msg(), location.href);
    $('#img').onclick = () => { const past = cur.t < Date.now(), p = split(Math.abs(cur.t - Date.now())), n = p.d || p.h, full = unit(n, p.d ? 'day' : 'hour'); saveCard('countdown.png', new Date(cur.t).getHours(), cur.n || S.tabCountdown, fnum(n), t(past ? 'passed' : 'left', full), fdate(cur.t, HERE), [msg(), location.href]); };
    addEventListener('hashchange', () => { was = 0; load(); arm(); }); load(); ticker(tick, 1000); keepArmed(arm);
  },

  meeting() {
    let zone = CITIES.find(c => c.z === HERE) || { z: HERE, en: hereName(), ar: hereName() }, cur, show = store.get('meet', AR ? ['Cairo', 'Riyadh', 'London', 'New York'] : ['London', 'New York', 'Dubai', 'Tokyo']);
    $('#d').value = dayKey(Date.now() + 864e5); const zdraw = () => $('#zone').textContent = cityName(zone); zdraw();
    cityPicker($('#zfind'), $('#zhits'), c => { zone = c; zdraw(); });
    $('#make').onsubmit = e => { e.preventDefault(); const ms = inputsToMs($('#d').value, $('#tm').value, zone.z); if (!Number.isFinite(ms)) return toast(S.pickDate); location.hash = makeLink(ms, $('#n').value.trim()); $('#view').scrollIntoView({ block: 'start' }); };
    const rows = () => { if (cur) $('#cities').replaceChildren(...show.map(n => CITIES.find(c => c.en === n)).filter(Boolean).map(c => { const h = zoneParts(cur.t, c.z).hour; return cityRow(c, cur.t, fdate(cur.t, c.z, { weekday: 'long', day: 'numeric', month: 'long' }) + (h < 7 || h >= 22 ? SEP + S.night : ''), () => { show = show.filter(n => n !== c.en); store.set('meet', show); rows(); }); })); };
    cityPicker($('#find'), $('#hits'), c => { if (!show.includes(c.en)) show.push(c.en); store.set('meet', show); rows(); });
    const load = () => {
      cur = readLink(location.hash); for (const i of ['#acts', '#table', '#big']) $(i).hidden = !cur;
      $('#name').textContent = cur ? cur.n || S.meet : S.meetQ;
      if (cur) { const p = zoneParts(cur.t, HERE); clockOn($('#big'), p.hour, p.minute); $('#when').textContent = fdate(cur.t, HERE) + SEP + t('inZone', hereName()); rows(); } else $('#when').textContent = S.meetIntro;
    };
    $('#share').onclick = () => share(`${cur.n || S.meet}: ${fdate(cur.t, HERE, { weekday: 'long', day: 'numeric', month: 'long', hour: 'numeric', minute: '2-digit', hour12: opt.h12 })} (${hereName()})\n${S.shMeet}`, location.href);
    $('#cal').onclick = () => el('a', { href: URL.createObjectURL(new Blob([ics(cur.n || S.meet, cur.t, 60, Date.now())], { type: 'text/calendar' })), download: 'meeting.ics' }).click();
    addEventListener('hashchange', load); load();
  },

  age() {
    const f = $('#b'), dfmt = (n, o) => new Intl.DateTimeFormat(LOC, { timeZone: 'UTC', ...o }).format(n * 864e5), today = () => toDay(dayKey(Date.now())); let b = NaN;
    f.max = dayKey(Date.now()); f.min = '1900-01-01';
    const list = a => [a.y && unit(a.y, 'year'), a.m && unit(a.m, 'month'), (a.d || !(a.y || a.m)) && unit(a.d, 'day')].filter(Boolean).join(SEP);
    const draw = () => {
      if (Number.isNaN(b)) return; const n = today(), a = ymd(b, n), nb = nextBirthday(b, n), days = n - b;
      num($('#big'), String(a.y)); say($('#main'), list(a));
      $('#facts').replaceChildren(...[[S.lived, [unit(days, 'day'), unit(Math.floor(days / 7), 'week'), unit(days * 24, 'hour')].join(SEP)], [S.bornOn, dfmt(b, { weekday: 'long' })], [S.nextB, nb === n ? S.bToday : t('left', unit(nb - n, 'day')) + SEP + dfmt(nb, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })]].map(([k, v]) => el('li', { className: 't-item' }, el('div', {}, el('span', { className: 'name', textContent: k }), el('b', { textContent: v })))));
      $('#acts').hidden = $('#out').hidden = false; $('#big').hidden = false;
    };
    $('#set').onsubmit = e => { e.preventDefault(); const v = toDay(f.value); if (!(v < today()) || v < toDay('1900-01-01')) { $('#err').textContent = S.badBirth; $('#err').hidden = false; return; } $('#err').hidden = true; b = v; draw(); $('.stage').scrollIntoView({ block: 'start' }); };
    $('#img').onclick = () => { const n = today(); saveCard('age.png', new Date().getHours(), S.lived, fnum(n - b), new Intl.NumberFormat(LOC, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(n - b).filter(p => p.type === 'unit').map(p => p.value).join(''), list(ymd(b, n)), [t('shAge', unit(n - b, 'day')), document.querySelector('link[rel=canonical]').href]); };
  },

  dates() {
    const now = dayKey(Date.now()), dfmt = n => new Intl.DateTimeFormat(LOC, { timeZone: 'UTC', weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }).format(n * 864e5);
    const wk = $('#wk'); wk.value = store.get('weekend', AR && MYLAND !== 'UAE' ? '5,6' : '6,0');
    $('#a').value = $('#base').value = now; $('#z').value = fromDay(toDay(now) + 30);
    const draw = () => {
      let a = toDay($('#a').value), z = toDay($('#z').value); if (Number.isNaN(a) || Number.isNaN(z)) return;
      if (a > z) [a, z] = [z, a]; const end = z + ($('#inc').checked ? 1 : 0), n = end - a, d = ymd(a, end);
      num($('#big'), String(n)); $('#big').classList.toggle('long', String(n).length > 5);
      say($('#main'), new Intl.NumberFormat(LOC, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(n).filter(p => p.type === 'unit').map(p => p.value).join('').trim());
      $('#more').textContent = [d.y && unit(d.y, 'year'), d.m && unit(d.m, 'month'), unit(d.d, 'day')].filter(Boolean).join(SEP) + (n > 6 ? ' (' + unit(Math.floor(n / 7), 'week') + (n % 7 ? SEP + unit(n % 7, 'day') : '') + ')' : '');
      $('#work').textContent = t('workdays', fnum(workdays(a, end, wk.value.split(',').map(Number))));
    };
    const add = () => { const b = toDay($('#base').value), n = Math.trunc(+$('#days').value); $('#res').textContent = Number.isNaN(b) || !(Math.abs(n) <= 1e6) ? '' : dfmt(b + n); };
    for (const i of ['#a', '#z', '#inc', '#wk']) $(i).oninput = () => { store.set('weekend', wk.value); draw(); };
    $('#base').oninput = $('#days').oninput = add; draw(); add();
  }
};

// language menu, and a gentle offer when the browser speaks another of our languages
const langSel = $('#lang'); langSel.value = LANG; addEventListener('pageshow', () => { langSel.value = LANG; });
const goLang = l => { store.set('lang', l); location.href = document.querySelector(`link[hreflang="${l}"]`).href.replace(/^https?:\/\/[^/]+/, '') + location.hash; };
langSel.onchange = () => goLang(langSel.value);
{
  const want = (navigator.languages || [navigator.language]).map(l => l.split('-')[0].replace('in', 'id')).find(l => window.LANGS[l]);
  if (want && want !== LANG && !store.get('lang', '')) {
    const [msg, name] = window.LANGS[want], x = el('button', { className: 'x', type: 'button', textContent: '×', onclick: () => { store.set('lang', LANG); bar.remove(); } }), go = el('button', { className: 'btn', type: 'button', textContent: name, onclick: () => goLang(want) }); x.setAttribute('aria-label', S.close);
    const bar = el('div', { className: 'offer', lang: want, dir: want === 'ar' ? 'rtl' : 'ltr' }, el('span', { textContent: msg }), go, x); $('.top').before(bar);
  }
}
shell();
// a finger only counts as permission for sound once it lifts, so pointerdown alone is too early on phones
for (const k of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(k, unlock, { passive: true, capture: true });
document.addEventListener('visibilitychange', () => { if (!document.hidden && ac && ac.state !== 'running') unlock(); });
options(); backupUI(); (PAGES[document.body.dataset.page] || MORE[document.body.dataset.page])?.(); watch();
if (/^(home|relax|challenge|break|tasbih|wheel|workout)$/.test(document.body.dataset.page)) loadToys(); else setTimeout(loadToys, 4000);
paintSky(); setInterval(paintSky, calm ? 1000 : 120); addEventListener('resize', paintSky);
LIFE.on.push(() => { Track.stop(); hush(); wake(false); });
