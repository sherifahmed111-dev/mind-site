// ---- the daily challenge: seven tiny games, one a day. Each run(box, rnd, tell, end) builds its own buttons and returns a function that stops it.
const press = (b, fn) => { b.addEventListener('pointerdown', e => { e.preventDefault(); fn(e); }); b.addEventListener('click', e => { if (!e.detail) fn(e); }); return b; };
const shake = n => { if (!calm) n.animate([{ transform: 'translateX(-6px)' }, { transform: 'translateX(6px)' }, { transform: 'none' }], { duration: 180 }); };
const pbtn = (cls, text, label) => { const b = el('button', { type: 'button', className: cls, textContent: text }); if (label) b.setAttribute('aria-label', label); return b; };
const secs = v => new Intl.NumberFormat(LOC, { style: 'unit', unit: 'second', unitDisplay: AR ? 'long' : 'short', minimumFractionDigits: 2, maximumFractionDigits: 2 }).format(v);
// a running clock with penalties, for the games won on speed
function race(tell) { const t0 = performance.now(); let extra = 0; const now = () => (performance.now() - t0) / 1000 + extra, id = setInterval(() => tell(secs(now())), 90); return { add(s) { extra += s; }, stop() { clearInterval(id); return Math.round(now() * 100) / 100; } }; }
const GAMES = [
  { id: 'order', low: true, stars: [16, 26], run(box, rnd, tell, end) {
    const r = race(tell); let next = 1; box.style.setProperty('--c', 4);
    box.replaceChildren(...shuffled(Array.from({ length: 20 }, (_, i) => i + 1), rnd).map(n => { const b = pbtn('gnum', n); return press(b, () => { if (n !== next) { if (n > next) { shake(b); buzz(40); } return; } next++; b.classList.add('off'); fx('string', Math.floor(n * .7)); buzz(10); if (n === 20) end(r.stop()); }); }));
    return () => r.stop();
  } },
  { id: 'balloon', stars: [92, 80], unit: '%', run(box, rnd, tell, end) {
    let round = 0, s = 0, hold = false, goal = 0, speed = 0, sum = 0, busy = false, raf = 0, last = 0, puff = 0, dead = false; const ball = el('i', { className: 'gball' }), ringEl = el('i', { className: 'gring' }), pad_ = pbtn('gpad', '', S.chHold); pad_.append(ringEl, ball);
    const size = () => { ball.style.transform = `translate(-50%,-50%) scale(${.12 + s * .88})`; }, set = () => { s = 0; goal = .45 + rnd() * .5; speed = .42 + rnd() * .3; ringEl.style.transform = `translate(-50%,-50%) scale(${.12 + goal * .88})`; busy = false; pad_.classList.remove('bang'); size(); tell(S.chHold + ' · ' + (round + 1) + '/5'); };
    const done = got => { hold = false; busy = true; sum += got; round++; tell(Math.round(got) + '%'); setTimeout(() => { if (dead) return; if (round === 5) end(Math.round(sum / 5 * 10) / 10); else set(); }, 850); };
    const tick = n => { const dt = Math.min(.04, (n - last) / 1000); last = n; if (hold) { s += speed * dt; puff -= dt; if (puff <= 0) { puff = .2; fx('puff', s); } size(); if (s >= 1.06) { fx('bang'); buzz([30, 30, 60]); pad_.classList.add('bang'); done(0); } } raf = requestAnimationFrame(tick); };
    const down = () => { if (!busy && !hold) { hold = true; puff = 0; } }, up = () => { if (!hold) return; const off = Math.abs(s - goal) / goal; fx(off < .04 ? 'sheet' : 'boing'); done(Math.max(0, 100 - off * 250)); };
    pad_.onpointerdown = e => { e.preventDefault(); try { pad_.setPointerCapture(e.pointerId); } catch {} down(); }; pad_.onpointerup = pad_.onpointercancel = up; pad_.oncontextmenu = e => e.preventDefault(); pad_.onkeydown = e => { if (e.key === ' ' && !e.repeat) { e.preventDefault(); down(); } }; pad_.onkeyup = e => { if (e.key === ' ') { e.preventDefault(); up(); } };
    box.replaceChildren(pad_); set(); raf = requestAnimationFrame(tick); return () => { dead = true; cancelAnimationFrame(raf); };
  } },
  { id: 'pop', low: true, stars: [11, 17], run(box, rnd, tell, end) {
    const r = race(tell), kinds = shuffled(Array.from({ length: 40 }, (_, i) => i < 7), rnd); let left = 33; box.style.setProperty('--c', 5);
    box.replaceChildren(...kinds.map(bad => { const b = pbtn('gbub' + (bad ? ' bad' : ''), bad ? '×' : ''); b.setAttribute('aria-label', bad ? '×' : S.cgPop); let gone = false; return press(b, () => { if (gone) return; if (bad) { r.add(1); shake(b); fx('toot'); buzz([40, 30, 40]); return; } gone = true; b.classList.add('off'); fx('pop'); buzz(12); if (!--left) end(r.stop()); }); }));
    return () => r.stop();
  } },
  { id: 'catch', stars: [24, 17], run(box, rnd, tell, end) {
    const GOOD = [['🦆', 'duck'], ['🐸', 'frog'], ['🐔', 'chicken'], ['🐱', 'cat'], ['🐮', 'cow']], t0 = performance.now(); let n = 0, at = 350, prev = -1, dead = false; box.style.setProperty('--c', 3);
    // the whole show is decided before it starts, so it is the same for everyone
    const show = []; while (at < 19300) { let h; do h = Math.floor(rnd() * 12); while (h === prev); prev = h; show.push([at, h, rnd() < .2 ? null : GOOD[Math.floor(rnd() * 5)], 980 - at / 19300 * 330]); at += 700 - at / 19300 * 240; }
    const holes = Array.from({ length: 12 }, () => { const b = pbtn('ghole', '', S.cgCatch); b.now = null; return press(b, () => { const w = b.now; if (!w) return; b.now = null; clearTimeout(b.t); b.classList.remove('up'); if (w === 'x') { n = Math.max(0, n - 2); shake(b); fx('trombone'); buzz([60, 40, 60]); } else { n++; fx(w); buzz(14); } paint(); }); });
    const paint = () => tell(fnum(n) + ' · ' + Math.max(0, Math.ceil(20 - (performance.now() - t0) / 1000)));
    box.replaceChildren(...holes); const id = setInterval(() => { const t = performance.now() - t0; while (show.length && show[0][0] <= t) { const [, h, g, ms] = show.shift(), b = holes[h]; if (b.now) continue; b.now = g ? g[1] : 'x'; b.textContent = g ? g[0] : '🌵'; b.classList.add('up'); b.t = setTimeout(() => { b.now = null; b.classList.remove('up'); }, ms); } paint(); if (t > 20000 && !dead) { dead = true; clearInterval(id); end(n); } }, 40);
    return () => { dead = true; clearInterval(id); };
  } },
  { id: 'tune', stars: [9, 6], run(box, rnd, tell, end) {
    const seq = Array.from({ length: 30 }, () => Math.floor(rnd() * 5)), NOTE = [2, 4, 6, 8, 10]; let len = 2, i = 0, mine = false, dead = false; const T = []; box.style.setProperty('--c', 1);
    const light = (k, ms) => { const b = pads[k]; b.classList.add('lit'); setTimeout(() => b.classList.remove('lit'), ms); fx('string', NOTE[k]); };
    const play = () => { mine = false; i = 0; len++; tell(S.chListen + ' · ' + len); const gap = Math.max(300, 560 - len * 22); for (let k = 0; k < len; k++) T.push(setTimeout(() => light(seq[k], gap * .7), 500 + k * gap)); T.push(setTimeout(() => { if (!dead) { mine = true; tell(S.chTurn + ' · ' + len); } }, 500 + len * gap)); };
    const pads = NOTE.map((_, k) => { const b = pbtn('gtone', '', fnum(k + 1)); b.style.setProperty('--h', HUES[k + (k > 3)]); return press(b, () => { if (!mine) return; light(k, 160); buzz(12); if (k !== seq[i]) { mine = false; fx('trombone'); shake(box); T.push(setTimeout(() => !dead && end(len - 1 < 3 ? 0 : len - 1), 700)); return; } if (++i === len) { mine = false; if (len === 30) return end(30); T.push(setTimeout(play, 550)); } }); });
    box.replaceChildren(...pads); play(); return () => { dead = true; T.forEach(clearTimeout); };
  } },
  { id: 'odd', low: true, stars: [14, 24], run(box, rnd, tell, end) {
    const r = race(tell); let round = 0;
    const next = () => { const n = Math.min(6, 2 + Math.floor(round / 2)), h = Math.floor(rnd() * 360), l = 46 + rnd() * 10, d = (18 - round * 1.05) * (rnd() < .5 ? -1 : 1), hit = Math.floor(rnd() * n * n); box.style.setProperty('--c', n); box.replaceChildren(...Array.from({ length: n * n }, (_, i) => { const b = pbtn('gsq', '', S.cgOdd + ' ' + (i + 1)); b.style.background = `hsl(${h} 62% ${i === hit ? l + d : l}%)`; return press(b, () => { if (i !== hit) { r.add(1); shake(b); buzz([40, 30, 40]); fx('tick', 0); return; } fx('pop', .4 + round * .04); buzz(12); if (++round === 12) end(r.stop()); else next(); }); })); };
    next(); return () => r.stop();
  } },
  { id: 'feel', low: true, stars: [.6, 1.5], run(box, rnd, tell, end) {
    let round = 0, t0 = 0, sum = 0, goal = 0, wait = false, dead = false; const b = pbtn('gpad feel', ''), set = () => { goal = 4 + Math.floor(rnd() * 11) / 2; t0 = 0; wait = false; b.classList.remove('run'); b.textContent = unit(goal, 'second'); tell((round + 1) + '/3 · ' + S.chTapGo); };
    press(b, () => { if (wait) return; const n = performance.now(); if (!t0) { t0 = n; b.classList.add('run'); fx('tick', .8); tell((round + 1) + '/3 · ' + S.chTapStop); return; } const got = (n - t0) / 1000; if (got < .4) return; wait = true; sum += Math.abs(got - goal); round++; b.classList.remove('run'); b.textContent = secs(got); fx(Math.abs(got - goal) < .2 ? 'sheet' : 'pop'); buzz(20); tell((got >= goal ? '+' : '−') + secs(Math.abs(got - goal))); setTimeout(() => { if (dead) return; if (round === 3) end(Math.round(sum * 100) / 100); else set(); }, 1700); });
    box.replaceChildren(b); set(); return () => { dead = true; };
  } }
];
const gname = g => S['cg' + nCap(g.id).slice(1)], gshow = (g, v) => g.low ? secs(v) : g.unit ? fnum(v) + '%' : fnum(v);
const gameOf = key => GAMES[((chNumber(key) % 7) + 7) % 7];
// { '2026-12-26': [best score] }
const getChal = () => { const v = store.get('chal', {}); return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, a]) => !Number.isNaN(toDay(k)) && Array.isArray(a) && Number.isFinite(a[0]))); };
const toMidnight = () => { const d = new Date(); d.setHours(24, 0, 0, 0); return +d - Date.now(); };

// ---- one line a day. { '2026-12-26': { t: text, m: mood 1-5 or 0 } }
const MOODS = ['😞', '😕', '😐', '🙂', '😄'];
const getDiary = () => { const v = store.get('diary', {}); return Object.fromEntries(Object.entries(v && typeof v === 'object' ? v : {}).filter(([k, x]) => !Number.isNaN(toDay(k)) && x && typeof x.t === 'string' && x.t).map(([k, x]) => [k, { t: x.t.slice(0, 300), m: MOODS[x.m - 1] ? x.m : 0 }])); };
const agoText = o => AR ? 'من ' + { week: 'أسبوع', month: o.n > 1 ? o.n + ' شهور' : 'شهر', year: o.n > 10 ? o.n + ' سنة' : o.n > 2 ? o.n + ' سنين' : o.n > 1 ? 'سنتين' : 'سنة' }[o.u] : new Intl.RelativeTimeFormat(LOC, { numeric: 'always' }).format(-o.n, o.u);
const plainDate = k => fdate(toDay(k) * 864e5, 'UTC');

Object.assign(MORE, {
  challenge() {
    let day = dayKey(Date.now()), today = gameOf(day), cur = today, ranked = true, stop = null, playing = false, all = getChal(), last = null, T = []; const box = $('#arena'), main = $('#main'), rival = readRival(location.hash, day), chips = $('#free');
    const tell = v => say(main, v), best = () => all[day]?.[0];
    const show = () => {
      const b = best(), v = ranked ? last ?? b : last; $('#cname').textContent = ranked ? t('chNo', fnum(chNumber(day))) + ' · ' + gname(cur) : gname(cur); box.hidden = !playing; $('#res').hidden = playing; $('#acts').hidden = playing; $('#go').textContent = v == null ? S.chGo : S.chAgain; $('.stage').classList.toggle('playing', playing); document.documentElement.classList.toggle('ingame', playing);
      if (playing) return;
      const sc = $('#score'); sc.hidden = v == null; $('#stars').hidden = v == null; if (v != null) { sc.textContent = gshow(cur, v); const n = starsOf(cur.low, cur.stars, v); $('#stars').textContent = '★'.repeat(n) + '☆'.repeat(3 - n); $('#stars').setAttribute('aria-label', n + ' / 3'); }
      tell(ranked && rival != null && (b == null || !beats(cur.low, b, rival)) ? t('chFriend', gshow(cur, rival)) : ranked && rival != null ? S.chWin : v == null ? S['cw' + nCap(cur.id).slice(1)] : ranked ? t('chBest', gshow(cur, b)) : S.chFreeT);
      const n = streak(all, Date.now()); $('#streak').textContent = n > 1 ? '🔥 ' + fnum(n) + ' ' + S.dStreak : ''; $('#share').hidden = $('#img').hidden = b == null || !ranked;
      for (const c of chips.children) c.setAttribute('aria-pressed', !ranked && c.dataset.g === cur.id);
    };
    const party = () => { if (calm) return; const st = $('.stage'); for (let i = 0; i < 36; i++) { const c = el('i', { className: 'conf' }); c.style.background = HUES[i % 7]; st.append(c); const a = rand2(-160, 160); c.animate([{ transform: 'translate(0,0)', opacity: 1 }, { transform: `translate(${a}px,${rand2(-190, -60)}px) rotate(${a * 2}deg)`, opacity: 1, offset: .4, easing: 'ease-in' }, { transform: `translate(${a * 1.5}px,${rand2(180, 320)}px) rotate(${a * 5}deg)`, opacity: 0 }], { duration: rand2(1100, 1900), easing: 'cubic-bezier(.1,.7,.4,1)' }).onfinish = () => c.remove(); } };
    const halt = () => { T.forEach(clearTimeout); T = []; stop?.(); stop = null; playing = false; };
    const finish = v => { stop?.(); stop = null; T.push(setTimeout(() => {
      playing = false; last = v; if (ranked) { const had = best(); if (beats(cur.low, v, had)) { all[day] = [v]; store.set('chal', all); keepData(); } if (had == null || beats(cur.low, v, had)) { fx('sheet'); party(); } } else if (starsOf(cur.low, cur.stars, v) === 3) { fx('sheet'); party(); } show(); $('#go').focus({ preventScroll: true });
    }, 450)); };
    const begin = () => {
      halt(); unlock(); playing = true; last = null; show(); box.className = 'arena g-' + cur.id; box.removeAttribute('style'); $('.stage').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); const seed = ranked ? chNumber(day) * 7919 + 17 : crypto.getRandomValues(new Uint32Array(1))[0], n = el('b', { className: 'ready' }); box.replaceChildren(n); tell(S['cw' + nCap(cur.id).slice(1)]);
      [3, 2, 1].forEach((k, i) => T.push(setTimeout(() => { n.textContent = k; fx('tick', 1 - k * .25); }, i * 600))); T.push(setTimeout(() => { stop = cur.run(box, seeded(seed), tell, finish); }, 1800));
    };
    $('#go').onclick = begin; $('#quit').onclick = () => { halt(); show(); };
    for (const c of chips.children) c.onclick = () => { cur = GAMES.find(g => g.id === c.dataset.g); ranked = false; last = null; begin(); };
    $('#back').onclick = () => { halt(); cur = today; ranked = true; last = null; show(); $('.stage').scrollIntoView({ block: 'start' }); };
    const link = () => document.querySelector('link[rel=canonical]').href + '#d=' + day + '&s=' + best();
    $('#share').onclick = () => { const text = t('chMsg', gshow(today, best())); share(text, link()); };
    $('#img').onclick = () => { const b = best(), n = starsOf(today.low, today.stars, b); saveCard('mind-challenge.png', 20, t('chNo', fnum(chNumber(day))) + ' · ' + gname(today), gshow(today, b), '★'.repeat(n) + '☆'.repeat(3 - n), location.host, [t('chMsg', gshow(today, b)), link()]); };
    addEventListener('hashchange', () => { if (/[#&]d=/.test(location.hash)) LIFE.go(location.href, true); });
    show(); ticker(() => { const k = dayKey(Date.now()); if (k !== day && !playing) { day = k; today = gameOf(k); if (ranked) { cur = today; last = null; } all = getChal(); show(); } say($('#next'), t('chNext', clock(toMidnight()))); $('#back').hidden = ranked; }, 1000);
  },

  diary() {
    let map = getDiary(), mood = 0, limit = 60; const box = $('#txt'), at = $('#d'), q = $('#q'), today = () => dayKey(Date.now()), save = () => { store.set('diary', map); keepData(); };
    const card = (k, head) => el('li', { className: 'noteitem' }, el('small', { textContent: head ? head + ' · ' + plainDate(k) : plainDate(k) }), el('p', { textContent: (map[k].m ? MOODS[map[k].m - 1] + ' ' : '') + map[k].t }), head ? '' : el('div', { className: 'row' }, el('button', { className: 'btn ghost', type: 'button', textContent: S.edit, onclick: () => { at.value = k; load(); box.scrollIntoView({ block: 'center' }); box.focus({ preventScroll: true }); } }), xBtn(plainDate(k), () => { const old = map[k]; delete map[k]; save(); load(); draw(); toast(S.deleted); const b = el('button', { className: 'undo', type: 'button', textContent: S.undo, onclick: () => { map[k] = old; save(); load(); draw(); $('.toast').hidden = true; } }); $('.toast').append(' ', b); })));
    const marks = () => [...$('#mood').children].forEach((b, i) => b.setAttribute('aria-pressed', mood === i + 1));
    const load = () => { const x = map[at.value]; box.value = x ? x.t : ''; mood = x ? x.m : 0; marks(); };
    const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
    function draw() {
      const k = today(), days = Object.keys(map).sort().reverse(), find = norm(q.value.trim()), hits = days.filter(d => !find || norm(map[d].t).includes(find)), back = lookBack(map, k), n = streak(map, Date.now());
      num($('#big'), String(days.length)); $('#big').hidden = !days.length; say($('#main'), !days.length ? S.dyNone : S.dyN + (n > 1 ? ' · 🔥 ' + fnum(n) + ' ' + S.dStreak : '')); say($('#ask'), map[k] ? S.dyDone + ' ✓' : S['dq' + toDay(k) % 7]);
      $('#backBox').hidden = !back.length; $('#backList').replaceChildren(...back.map(o => card(o.k, agoText(o)))); $('#allBox').hidden = !days.length; $('#find').hidden = days.length < 8 && !find; $('#none').hidden = hits.length > 0;
      $('#list').replaceChildren(...hits.slice(0, limit).map(d => card(d))); $('#older').hidden = hits.length <= limit;
    }
    $('#mood').replaceChildren(...MOODS.map((m, i) => { const b = el('button', { type: 'button', className: 'chip', textContent: m, onclick: () => { mood = mood === i + 1 ? 0 : i + 1; marks(); } }); b.setAttribute('aria-label', i + 1 + ' / 5'); return b; }));
    at.max = today(); at.value = today(); load(); let was = at.value;
    // words written before the day was chosen go along to the chosen day
    at.onchange = () => { if (Number.isNaN(toDay(at.value)) || at.value > today()) at.value = today(); const v = box.value.trim(), m = mood, mine = map[was], fresh = v && v !== (mine ? mine.t : ''); load(); was = at.value; if (fresh && !mine) { box.value = (box.value ? box.value + ' ' : '') + v; mood = mood || m; marks(); } }; at.onfocus = () => { was = at.value; };
    $('#set').onsubmit = e => { e.preventDefault(); const v = box.value.replace(/\s+/g, ' ').trim().slice(0, 300); if (!v) return need(box); map[at.value] = { t: v, m: mood }; save(); box.value = v; draw(); toast(S.dySaved + ' ✓'); buzz(20); };
    q.oninput = () => { limit = 60; draw(); }; $('#older').onclick = () => { limit += 120; draw(); };
    $('#asTxt').onclick = () => { const txt = Object.keys(map).sort().map(k => k + '  ' + (map[k].m ? MOODS[map[k].m - 1] + ' ' : '') + map[k].t).join('\n'), a = el('a', { href: URL.createObjectURL(new Blob(['\ufeff' + txt], { type: 'text/plain' })), download: 'diary-' + today() + '.txt' }); a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); };
    draw(); let k = today(); ticker(() => { if (today() !== k) { const same = at.value === k; k = today(); at.max = k; if (same && (!box.value.trim() || map[at.value]?.t === box.value)) { at.value = k; load(); } draw(); } }, 5000);
  }
});

// ---- which tools this visitor opens most (kept on the device; old visits fade)
const HOMEPATH = $('.brand').getAttribute('href'), PAGE = document.body.dataset.page;
const toolLinks = () => Object.fromEntries([...document.querySelectorAll('.app')].map(a => [a.getAttribute('href').slice(HOMEPATH.length, -1), a]));
{ const s = location.pathname.slice(HOMEPATH.length).replace(/\/.*$/, ''); if (PAGE !== 'home' && toolLinks()[s]) { const u = store.get('used', {}), o = u && typeof u === 'object' && !Array.isArray(u) ? u : {}; for (const k in o) o[k] = o[k] > .05 ? Math.round(o[k] * 970) / 1000 : 0; o[s] = (o[s] || 0) + 1; store.set('used', o); } }

// ---- the "now" box on the home page: what matters at this hour, in at most four rows
function nowBox() {
  const list = $('#now'); let key = '';
  const row = (ic, title, sub, href, extra = {}) => ({ ic, title, sub, href, ...extra });
  const finish = () => { const p = todayPlan(), f = flow(p.items, p.at, Date.now()), it = p.items[f.live]; if (!it) return; if (Date.now() < f.rows[f.live].s) p.at = Math.min(p.at, Date.now()); it.done = Date.now(); store.set('plan', p); buzz(40); unlock(); fx('sheet'); draw(); };
  const draw = () => {
    const now = Date.now(), h = new Date(now).getHours(), dk = dayKey(now), rows = [], late = h >= 19 || h < 4;
    const pl = todayPlan(), f = flow(pl.items, pl.at, now), it = pl.items[f.live], r = f.rows[f.live], nx = it && pl.items[f.live + 1], notes = getNotes(), due = notes.filter(n => n.at && n.at <= now).sort((a, b) => b.at - a.at)[0], soon = notes.filter(n => n.at > now && n.at - now < 432e5).sort((a, b) => a.at - b.at)[0];
    const tk = getTasks(), td = tk.filter(x => x.done).length, hs = getHabits(), hd = hs.filter(x => x.d[dk]).length, fm = Math.round((store.get('focusDays', {}) || {})[dk] || 0), di = getDiary(), ch = getChal(), g = gameOf(dk);
    if (it) { const wait = now < r.s, over = now > r.due; rows.push(row('day', it.n, (wait ? t('startsIn', ftime(r.s, HERE)) : over ? S.late : t('until', ftime(r.due, HERE)) + ' · ' + clock(r.due - now)) + (nx ? ' · ' + t('nwNext', nx.n) : ''), 'day/', { main: true, pct: wait ? 0 : Math.min(100, (now - r.s) / (r.due - r.s) * 100), done: finish })); }
    if (due) rows.push(row('notes', due.n.replace(/\s+/g, ' ').slice(0, 70), S.overdue + ' · ' + ftime(due.at, HERE), 'notes/', { hot: true }));
    else if (soon) rows.push(row('notes', soon.n.replace(/\s+/g, ' ').slice(0, 70), ftime(soon.at, HERE), 'notes/'));
    if (!it && !late) rows.push(row('day', S.nwPlan, S.nwPlanT, 'day/', { main: true }));
    if (late && !di[dk]) rows.push(row('diary', S.nwLine, S['dq' + toDay(dk) % 7], 'diary/', { main: !it }));
    const mem = lookBack(di, dk)[0]; if (mem) rows.push(row('diary', di[mem.k].t.slice(0, 90), agoText(mem), 'diary/'));
    if (late && (td || hd || fm)) rows.push(row('habits', S.nwSum, [td && S.tabTasks + ' ' + td + '/' + tk.length, hd && S.tabHabits + ' ' + hd + '/' + hs.length, fm && S.tabFocus + ' ' + unit(fm, 'minute')].filter(Boolean).join(' · '), hd ? 'habits/' : td ? 'tasks/' : 'focus/'));
    else if (!late && tk.length > td) rows.push(row('tasks', S.tabTasks, td + ' / ' + tk.length + ' · ' + tk.find(x => !x.done).n.slice(0, 50), 'tasks/'));
    const mine = ch[dk]; rows.push(row('challenge', S.tabChallenge + ': ' + gname(g), mine ? t('chBest', gshow(g, mine[0])) : S['cw' + nCap(g.id).slice(1)], 'challenge/', { tick: !!mine }));
    if (!late && !rows.some(x => x.href === 'habits/') && hs.length > hd) rows.push(row('habits', S.tabHabits, hd + ' / ' + hs.length, 'habits/'));
    const out = rows.length > 4 ? [...rows.slice(0, 4).filter(x => x.href !== 'challenge/').slice(0, 3), rows.find(x => x.href === 'challenge/')] : rows;
    say($('#hello'), h >= 4 && h < 12 ? S.hiM : h >= 12 && h < 18 ? S.hiA : h >= 18 ? S.hiE : S.hiN);
    const k = JSON.stringify(out.map(x => [x.ic, x.title, x.href, x.hot, x.tick, x.main, !!x.done]));
    if (k !== key) {
      key = k; list.replaceChildren(...out.map(x => {
        const ic = $(`.tile[href$="/${x.href}"] svg`)?.cloneNode(true) || '', a = el('a', { href: HOMEPATH + x.href }, ic, el('span', {}, el('b', { textContent: x.title }), el('small', { textContent: x.sub }))), li = el('li', { className: 'nrow' + (x.main ? ' main' : '') + (x.hot ? ' hot' : '') }, a);
        if (x.done) { const b = el('button', { className: 'btn', type: 'button', textContent: S.finishIt, onclick: x.done }); li.append(b, el('i', { className: 'nbar' })); } else a.append(el('em', { textContent: x.tick ? '✓' : '›' })); return li;
      }));
    }
    out.forEach((x, i) => { const li = list.children[i]; say($('small', li), x.sub); if (x.done) $('.nbar', li).style.setProperty('--p', x.pct.toFixed(1) + '%'); });
  };
  return draw;
}
function favTools() {
  const u = store.get('used', {}), links = toolLinks(), top = Object.entries(u && typeof u === 'object' ? u : {}).filter(([k, n]) => links[k] && n > .5).sort((a, b) => b[1] - a[1]).slice(0, 4), box = $('#fav'); if (top.length < 2) return;
  box.replaceChildren(...top.map(([k]) => el('a', { className: 'chip', href: links[k].getAttribute('href'), textContent: links[k].textContent }))); $('#favBox').hidden = false;
}
