// ---- Hijri date and days-until pages
const HJM = window.IW.hijri, hjText = h => h.d + ' ' + HJM[h.m - 1] + ' ' + t('hjAH', h.y);
const countryOf = z => (CITIES.find(c => c.z === z) || {}).cen || '', MYLAND = countryOf(HERE);
const GULF = ['Saudi Arabia', 'UAE', 'Kuwait', 'Qatar', 'Bahrain', 'Oman'];
const myLand = () => { const v = store.get('land', ''); return v === '-' || HOLS[v] ? v : HOLS[MYLAND] ? MYLAND : '-'; }, payRule = land => { const v = store.get('payday', land === 'Saudi Arabia' ? 'sa' : 'last'); return v === 'sa' && land !== 'Saudi Arabia' ? 'last' : v; };
const landName = n => { const c = CITIES.find(c => c.cen === n); return c && country(c) || n; };
const OLDNAME = { found: 'unFound', xmas: 'unXmas' };
function untilList() {
  const land = myLand(), rule = payRule(land), fri = land === '-' ? AR : [...GULF, 'Egypt', 'Jordan'].includes(land) && land !== 'UAE';
  const list = [{ id: 'pay', name: S.unPay, at: d => nextPay(d, rule) }, { id: 'week', name: S.unWeek, at: nextDow(fri ? 5 : 6) }, { id: 'ny', name: S.unNY, at: yearly(1, 1) }];
  for (const [id, r] of HOLS[land] || []) list.push({ id, name: S[OLDNAME[id] || 'ho' + id[0].toUpperCase() + id.slice(1)], at: d => holidayAt(r, d), maybe: r[0] === 'h' });
  if (!AR) list.push({ id: 'val', name: S.unVal, at: yearly(2, 14) }, { id: 'hall', name: S.unHall, at: yearly(10, 31) }); if (!AR && !list.some(e => e.id === 'xmas')) list.push({ id: 'xmas', name: S.unXmas, at: yearly(12, 25) }); list.push({ id: 'bf', name: S.unBF, at: blackFriday });
  return list.filter(e => !Number.isNaN(e.at(nowDay())));
}
const nowDay = () => toDay(dayKey(Date.now())), localMidnight = n => { const [y, m, d] = ymdOf(n); return +new Date(y, m, d); };
Object.assign(MORE, {
  hijri() {
    const a = $('#g'), d = $('#hd'), m = $('#hm'), y = $('#hy'), h0 = toHijri(nowDay()); let shown = ''; const wd = n => fdate(n * 864e5, 'UTC', { weekday: 'long' });
    m.replaceChildren(...HJM.map((n, i) => el('option', { value: i + 1, textContent: i + 1 + ' · ' + n }))); d.replaceChildren(...Array.from({ length: 30 }, (_, i) => el('option', { value: i + 1, textContent: i + 1 })));
    const today = () => { const n = nowDay(), h = toHijri(n); if (shown === String(n) || !h) return; shown = String(n); $('#hj').textContent = hjText(h); $('#main').textContent = plainDate(fromDay(n)); };
    const one = () => { const n = toDay(a.value), h = toHijri(n); $('#r1').textContent = h ? wd(n) + SEP + hjText(h) : S.hjBadG; };
    const two = () => { const v = [+y.value, +m.value, +d.value], n = fromHijri(...v); $('#r2').textContent = Number.isNaN(n) ? v[2] === 30 && !Number.isNaN(fromHijri(v[0], v[1], 29)) ? S.hjNo29 : S.hjBad : plainDate(fromDay(n)); };
    a.value = dayKey(Date.now()); if (h0) { d.value = h0.d; m.value = h0.m; y.value = h0.y; } a.oninput = a.onchange = one; for (const i of [d, m, y]) i.oninput = i.onchange = two; one(); two();
    $('#copy').onclick = () => copy($('#hj').textContent + ' · ' + $('#main').textContent, S.hjCopied); ticker(today, 1000);
  },
  until() {
    let list = untilList(), cur = list.find(e => e.id === store.get('until', 'pay')) || list[0], key = '', all = false; const pay = $('#pay'), rows = $('#list');
    const land = $('#land'), names = Object.keys(HOLS).map(n => [n, landName(n)]); if (!AR) names.sort((a, b) => a[1].localeCompare(b[1], LOC)); land.replaceChildren(...names.map(([v, n]) => el('option', { value: v, textContent: n })), el('option', { value: '-', textContent: S.unOther })); land.value = myLand();
    const fill = () => { const l = myLand(); pay.replaceChildren(...(l === 'Saudi Arabia' ? [el('option', { value: 'sa', textContent: S.unSa })] : []), el('option', { value: 'last', textContent: S.unLast }), ...Array.from({ length: 28 }, (_, i) => el('option', { value: i + 1, textContent: t('unN', i + 1) }))); pay.value = String(payRule(l)); $('#payNote').hidden = pay.value !== 'sa'; $('#holNote').hidden = l === '-'; };
    const again = id => { list = untilList(); cur = list.find(e => e.id === id) || list[0]; store.set('until', cur.id); fill(); key = ''; tick(); };
    land.onchange = () => { store.set('land', land.value); again(cur.id); }; pay.onchange = () => { store.set('payday', pay.value); again('pay'); }; fill();
    const pick = e => { cur = e; store.set('until', e.id); key = ''; tick(); $('.stage').scrollIntoView({ block: 'start' }); };
    function tick() {
      const n = nowDay(), at = cur.at(n), left = localMidnight(at) - Date.now(), p = split(Math.max(0, left) + (left > 0 ? 999 : 0)); $('#name').textContent = cur.name; say($('#main'), (at === n ? S.unNow : plainDate(fromDay(at))) + (cur.maybe ? ' · ' + S.unMaybe : ''));
      num($('#dd'), String(p.d)); num($('#hh'), pad(p.h)); num($('#mm'), pad(p.m)); num($('#ss'), pad(p.s));
      const k = n + cur.id; if (k === key) return; key = k;
      rows.replaceChildren(...list.map(e => [e.at(n), e]).sort((a, b) => a[0] - b[0]).slice(0, all ? undefined : 6).map(([d, e]) => { const b = el('button', { type: 'button', className: 'evt', onclick: () => pick(e) }, el('span', {}, el('b', { textContent: e.name }), el('small', { textContent: plainDate(fromDay(d)) + (e.maybe ? ' · ' + S.unMaybe : '') })), el('em', { textContent: d === n ? S.unNow : unit(d - n, 'day') })); b.setAttribute('aria-pressed', e === cur); return el('li', {}, b); })); $('#rest').hidden = all || list.length <= 6;
    }
    $('#rest').onclick = () => { all = true; key = ''; tick(); const n = rows.children[6]; if (n) n.firstChild.focus({ preventScroll: true }); };
    const link = () => $('#own').href.split('#')[0] + makeLink(localMidnight(cur.at(nowDay())), cur.name);
    const msg = () => { const n = cur.at(nowDay()) - nowDay(); return `${cur.name}: ${n ? t('shLeft', unit(n, 'day')) : S.unNow}\n${S.shMake}`; };
    $('#share').onclick = () => share(msg(), link()); $('#img').onclick = () => { const n = nowDay(), d = cur.at(n); saveCard('days-until.png', 17.4, cur.name, fnum(d - n), new Intl.NumberFormat(LOC, { style: 'unit', unit: 'day', unitDisplay: 'long' }).formatToParts(d - n).filter(p => p.type === 'unit').map(p => p.value).join('') || unit(d - n, 'day'), plainDate(fromDay(d)) + ' · ' + location.host, [msg(), link()]); };
    ticker(tick, 1000);
  }
});

// ---- the frame around every page: tools sheet, site colour, installing
function shell() {
  const sheet = $('#all'), panel = $('.panel', sheet), q = $('#aq'); let from = null;
  const open = () => { if (!sheet.hidden) return; from = document.activeElement; q.value = ''; q.oninput(); sheet.hidden = false; document.documentElement.classList.add('noscroll'); try { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ sheet: 1 }, ''); } catch {} panel.scrollTop = 0; (matchMedia('(hover:hover)').matches ? q : $('.close', sheet)).focus({ preventScroll: true }); };
  const shut = back => { if (sheet.hidden) return; sheet.hidden = true; document.documentElement.classList.remove('noscroll'); if (back !== false && history.state && history.state.sheet) history.back(); if (from) from.focus({ preventScroll: true }); };
  for (const b of document.querySelectorAll('.openall')) b.onclick = e => { e.preventDefault(); sheet.hidden ? open() : shut(); };
  addEventListener('popstate', () => shut(false)); addEventListener('pagehide', () => shut(false)); $('.close', sheet).onclick = () => shut(); sheet.onclick = e => { if (e.target === sheet) shut(); };
  sheet.addEventListener('keydown', e => { if (e.key === 'Escape') { e.stopPropagation(); return shut(); } if (e.key !== 'Tab') return; const f = [...sheet.querySelectorAll('button,a,input')].filter(n => n.offsetParent), a = f[0], z = f[f.length - 1]; if (e.shiftKey && document.activeElement === a) { e.preventDefault(); z.focus(); } else if (!e.shiftKey && document.activeElement === z) { e.preventDefault(); a.focus(); } });
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  q.oninput = () => { const v = norm(q.value.trim()); let any = false; for (const g of sheet.querySelectorAll('.agroup')) { let n = 0; for (const a of g.querySelectorAll('.app')) { const on = norm(a.textContent + ' ' + a.title).includes(v); a.parentNode.hidden = !on; if (on) n++; } g.hidden = !n; any = any || n > 0; } $('#anone').hidden = any; };
  q.onkeydown = e => { if (e.key === 'Enter') { const a = [...sheet.querySelectorAll('.app')].find(a => a.offsetParent); if (a) a.click(); } };
  // colours
  const root = document.documentElement, dots = document.querySelectorAll('[data-clr]'), show = () => { for (const d of dots) d.setAttribute('aria-pressed', d.dataset.clr === (opt.color || 'sky')); $('meta[name=theme-color]').content = opt.color ? getComputedStyle(root).getPropertyValue('--stage').trim() : '#1565ac'; };
  for (const d of dots) d.onclick = () => { setOpt('color', d.dataset.clr === 'sky' ? '' : d.dataset.clr); root.dataset.color = opt.color; setTint(opt.color); paintSky(true); show(); buzz(12); }; show();
  // the bottom bar would sit on top of the keyboard on Android
  // and it must not come back under a finger that is on its way to a button
  let down = false, offT; const typing = e => { clearTimeout(offT); if (e.type === 'focusin' && /^(INPUT|TEXTAREA)$/.test(e.target.tagName) && !/checkbox|range|button|file/.test(e.target.type)) return root.classList.add('typing'); const off = () => { if (down) offT = setTimeout(off, 120); else root.classList.remove('typing'); }; offT = setTimeout(off, 250); }; addEventListener('focusin', typing); addEventListener('focusout', typing);
  addEventListener('pointerdown', () => { down = true; }, { capture: true, passive: true }); for (const k of ['pointerup', 'pointercancel']) addEventListener(k, () => { down = false; }, { capture: true, passive: true });
  install();
}
function install() {
  const ua = navigator.userAgent, ios = /iP(hone|ad|od)/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1), phone = ios || /Android|HarmonyOS|OpenHarmony|Mobile/i.test(ua), inside = /FBAN|FBAV|Instagram|Line\/|musical_ly|Bytedance|TikTok|Snapchat|LinkedInApp|Twitter|MicroMessenger|; wv\)/i.test(ua);
  const app = matchMedia('(display-mode:standalone)').matches || navigator.standalone, b = $('#install'); let ask; if (app) return;
  // The steps open in a window of their own, so they are seen from whichever button was pressed.
  const how = () => {
    const svg = d => '<svg viewBox="0 0 24 24" aria-hidden="true">' + d + '</svg>', DOTS = svg('<path d="M6 12h.01M12 12h.01M18 12h.01" stroke-width="3.500"/>'), MENU = svg('<path d="M12 5h.01M12 12h.01M12 19h.01" stroke-width="3.500"/>'), SHARE = svg('<path d="M12 15V3.500M8 7l4-3.800L16 7M7.500 10.500H6A1.500 1.500 0 004.500 12v7A1.500 1.500 0 006 20.500h12a1.500 1.500 0 001.500-1.500v-7a1.500 1.500 0 00-1.500-1.500h-1.500"/>'), PLUS = svg('<rect x="4" y="4" width="16" height="16" rx="4"/><path d="M12 8.500v7M8.500 12h7"/>'), OK = svg('<path d="M5 12.500l4.500 4.500L19 7.500"/>');
    const safari = +(/Version\/(\d+)/.exec(ua) || [])[1] || 0, chromeIos = /CriOS|FxiOS|EdgiOS/.test(ua);
    // From Safari 26 the share button sits behind the three dots
    const steps = !ios ? [[MENU, S.inBr], [PLUS, S.inAnd], [OK, S.inGo]] : [...(safari >= 26 && !chromeIos ? [[DOTS, S.inDots]] : []), [SHARE, S.inShare], [PLUS, S.inHome], [OK, S.inAdd]];
    const link = $('.brand').href, bare = link.replace(/^https?:\/\//, ''), note = el('p', { className: 'note', textContent: inside ? S.inApp : ios ? S.inIos : S.inMenu });
    const list = el('ol', { className: 'inst' }, ...steps.map(([pic, text]) => { const i = el('span', { className: 'ic' }), li = el('li', {}, i, el('b', { textContent: text })); i.innerHTML = pic; return li; }));
    const app = el('div', { className: 'instapp' }, el('img', { src: '/assets/t/icon-192.png', width: 60, height: 60, alt: '' }), el('p', { textContent: S.inText }));
    const shut = popup(S.inTitle, app, ...(inside ? [note, el('a', { className: 'btn', textContent: S.inOpen, href: ios ? 'x-safari-' + link : `intent://${bare}#Intent;scheme=https;S.browser_fallback_url=${encodeURIComponent(link)};end` }), el('button', { className: 'btn ghost', type: 'button', textContent: S.inCopy, onclick: () => { copy(link); shut(); } })] : [list, note]));
  };
  const go = async () => { if (ask) { const p = ask; ask = LIFE.ask = null; p.prompt(); try { const r = await p.userChoice; if (r.outcome === 'accepted') hide(); } catch {} } else how(); };
  const bar = v => { document.documentElement.dataset.inst = v; }, hide = () => { b.hidden = true; bar(''); };
  const can = () => { ask = LIFE.ask; if (ask) { b.hidden = false; bar(later() ? '2' : '1'); } }; addEventListener('canask', can); addEventListener('appinstalled', () => { hide(); const w = $('#shWin'); if (w) w.remove(); toast(S.inDone, 5000); });
  const later = () => { try { return !!sessionStorage.instX; } catch { return false; } }; if (phone) b.hidden = false;
  can(); b.onclick = $('#instGo').onclick = $('#instTop').onclick = go; $('#instX').onclick = () => { try { sessionStorage.instX = 1; } catch {} bar('2'); };
}
// Home: a few bubbles float over the sky and can be popped; the cards start with what this visitor most likely wants.
function heroPlay() {
  const all = [...document.querySelectorAll('.fb')]; let n = 0;
  for (const b of all) b.onclick = () => { if (b.classList.contains('off')) return; b.classList.add('off'); fx('pop', .3 + n * .1); buzz(12); store.set('popped', (Math.floor(+store.get('popped', 0)) || 0) + 1); if (!calm) for (let i = 0; i < 8; i++) { const c = el('i', { className: 'conf' }), a = i / 8 * 6.283, r = b.getBoundingClientRect(), s = b.offsetParent.getBoundingClientRect(); c.style.cssText = `background:${HUES[(i + n) % 7]};width:7px;height:7px;border-radius:50%;left:${r.left - s.left + r.width / 2}px;top:${r.top - s.top + r.height / 2}px`; b.offsetParent.append(c); c.animate([{ transform: 'none', opacity: 1 }, { transform: `translate(${Math.cos(a) * 46}px,${Math.sin(a) * 46}px)`, opacity: 0 }], { duration: 480, easing: 'ease-out' }).onfinish = () => c.remove(); } if (++n === all.length) { n = 0; fx('sheet'); setTimeout(() => all.forEach(x => x.classList.remove('off')), 1600); } };
  const rail = $('#rail'), first = GULF.includes(MYLAND) ? ['until', 'hijri', 'challenge'] : AR ? ['challenge', 'until', 'relax'] : ['relax', 'challenge', 'until']; for (const k of first.reverse()) { const c = $(`[data-card="${k}"]`, rail); if (c) rail.prepend(c); } rail.scrollLeft = 0;
}

// ---- a timer, focus round, alarm or break that ends while another tool is open still rings, with a bar to stop it
function watch() {
  const page = document.body.dataset.page, sec = 1000; let box = null, key = '';
  const due = () => {
    const now = Date.now(), out = [], late = at => at > 0 && now - at > 1300 && now - at < 600 * sec; // a tab that shows the tool itself answers first
    const ts = store.get('timers', []); if (page !== 'timer' && Array.isArray(ts)) for (const o of ts) if (o && late(o.end)) out.push({ at: o.end, to: 'timer', name: o.name || S.tabTimer + ' ' + clock(o.dur), off: () => { const all = store.get('timers', []), k = all.findIndex(x => x.id === o.id); if (k < 0) return; if (o.quick && all.length > 1) all.splice(k, 1); else Object.assign(all[k], { end: 0, rang: false, left: o.dur }); store.set('timers', all); } });
    const f = store.get('focus', null); if (page !== 'focus' && f && late(f.end) && f.seen !== f.end) out.push({ at: f.end, to: 'focus', name: f.k === 'f' ? S.focus : S.tabFocus, off: () => store.set('focus', { ...f, seen: f.end }) });
    const as = store.get('alarms', []); if (page !== 'alarm' && Array.isArray(as)) for (const a of as) if (a && late(a.at)) out.push({ at: a.at, to: 'alarm', name: (a.name || S.tabAlarm) + ' ' + ftime(a.at, HERE), off: () => store.set('alarms', store.get('alarms', []).map(x => x.at === a.at ? { ...x, at: 0 } : x)) });
    const d = store.get('tripDay', null), r = d && d.run, k = r && Array.isArray(d.tasks) && d.tasks[r.i], end = k && r.t0 && !r.rang ? r.t0 + k.g * 60000 - (r.ms || 0) : 0; if (page !== 'trip' && late(end)) out.push({ at: end, to: 'journey', name: k.n, off: () => { r.rang = 1; store.set('tripDay', d); } });
    const b = store.get('brk', null); if (page !== 'break' && b && Number.isFinite(b.start) && b.every > 0) { const s = breakState(b.start, b.every, now); if (!s.over && s.k > (b.done || 0) && s.since < 300 * sec && late(now - s.since)) out.push({ at: now - s.since, to: 'break-timer', name: S.tabBreak, brief: 1, text: S.bkNow, off: () => store.set('brk', { ...b, done: s.k }) }); }
    return out;
  };
  const shut = () => { if (!box) return; box.remove(); box = null; key = ''; hush(); };
  const tick = () => {
    const list = due(); if (!list.length) return shut(); const k = list.map(o => o.to + Math.round(o.at / 5000)).join(); if (k === key) return;
    const fresh = list.some(o => !key.includes(o.to + Math.round(o.at / 5000)) && Date.now() - o.at < (o.brief ? 12 : 60) * sec); key = k; if (box) box.remove(); const a = list[0];
    box = el('div', { className: 'ringbar' }, el('a', { href: HOMEPATH + a.to + '/' }, el('b', { textContent: a.text || S.timeUp }), el('small', { textContent: list.map(o => o.name).join(' · ') })), el('button', { className: 'btn', type: 'button', textContent: S.stopSound, onclick: () => { list.forEach(o => o.off()); shut(); hushAll(); } })); box.setAttribute('role', 'alert'); document.body.append(box);
    if (fresh) { if (!ac || ac.state !== 'running') ac = LIFE.keep.bell || ac; if (a.brief && list.length === 1) { beep(); buzz([200, 100, 200]); } else ring(); }
  };
  document.addEventListener('click', () => { if (LIFE.keep.bell && LIFE.keep.bell.state !== 'running') bell(); });
  ticker(tick, sec); others('hushed', () => { if (box) hush(); tick(); });
}

// ---- today's journey. The game is a file of its own that only this page asks for
const getTrip = () => { const d = store.get('tripDay', null), n = new Date(), day = Math.floor(Date.UTC(n.getFullYear(), n.getMonth(), n.getDate()) / 864e5), ts = d && Array.isArray(d.tasks) ? d.tasks.filter(x => x) : []; return d && d.d === day ? [!!d.round, ts.length > 0, ts.some(x => x.ms), d.pop > 0, !!d.shut] : [false, false, false, false, false]; };
Object.assign(MORE, {
  async trip() {
    const host = $('#trip'), html = document.documentElement; html.classList.add('ontrip'); if (!host.attachShadow) return; let inner = false, mix = null, go = null;
    const src = document.querySelector('script[src*="/app.js"]').src.replace('app.js', 'trip-' + LANG + '.js');
    if (!window.TRIP) await new Promise((y, n) => { const s = el('script', { src, onload: y, onerror: n }); document.head.append(s); }).catch(() => {});
    if (!window.TRIP || !host.isConnected) return; loadToys(); history.scrollRestoration = 'manual';
    const env = {
      store, fx, buzz, unlock, beep, wake, sky: (cv, h) => drawSky(cv, h, false), colors: skyColors, days: n => unit(n, 'day'), url: document.querySelector('link[rel=canonical]').href, share: text => share(text, document.querySelector('link[rel=canonical]').href),
      rain(on) { if (!on) { if (mix) mix.stop(); return; } mix = mix || mixer({ rain: 62 }); mix.start(); },
      diary(text) { if (!text) return; const map = getDiary(), k = dayKey(Date.now()); if (map[k]) return; map[k] = { t: text, m: 0 }; store.set('diary', map); keepData(); },
      // a stop fills the screen; the phone's back button returns to the road
      inside(v) { if (v === inner && v) return; html.classList.toggle('tripin', v); host.classList.toggle('in', v); inner = v; const at = history.state && history.state.trip; try { if (v && !at) { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ trip: 1 }, ''); } else if (!v && at) history.back(); } catch {} }
    };
    addEventListener('popstate', () => { const s = history.state; if (inner && !(s && (s.trip || s.sheet)) && go) go(); });
    const root = host.attachShadow({ mode: 'open' }); go = window.TRIP(root, window.TRIPT, AR, env);
  }
});

// ---- a break every hour: rings on time (also with the screen locked), offers one minute with a toy, then sends you back
Object.assign(MORE, {
  break() {
    const EVERY = [30, 45, 60, 90, 120], WAIT = 3e5, clean = v => v && typeof v === 'object' && Number.isFinite(v.start) && v.start <= Date.now() && EVERY.includes(v.every) ? { done: 0, ...v } : null;
    let st = clean(store.get('brk', null)), every = EVERY.includes(+store.get('brkEvery', 60)) ? +store.get('brkEvery', 60) : 60, play = 0, box = null, toy = '', rang = st ? breakState(st.start, st.every, Date.now()).k : 0, msg = '', msgT, again; const main = $('#main'), chips = $('#every');
    const save = () => store.set('brk', st), counts = () => { const v = store.get('brkN', {}); return v && typeof v === 'object' && !Array.isArray(v) ? v : {}; };
    const off = () => { st = null; save(); Track.stop(); hush(); wake(false); draw(); };
    const arm = () => {
      if (!st) return Track.stop(); const now = Date.now(), ev = []; for (let k = breakState(st.start, st.every, now).k + 1, at; (at = st.start + k * st.every * 60000) <= st.start + BREAKMAX; k++) ev.push({ at, clip: alarmOf(), times: 2 });
      Track.arm(ev, S.tabBreak, off, null);
    };
    addEventListener('lockchange', arm);
    const TOY = ['pop', 'glitter', 'strum', 'slime', 'balloon', 'smash', 'spin', 'funny'];
    const useToy = () => { const rest = TOY.filter(k => k !== toy); toy = rest[Math.floor(Math.random() * rest.length)]; $('#toybox').hidden = false; if (!box) box = toys($('#toy'), () => { store.set('popped', (Math.floor(+store.get('popped', 0)) || 0) + 1); }); box.use(toy); $('#toy').setAttribute('aria-label', S['h' + nCap(toy).slice(1)]); };
    const seen = () => { if (st) { st.done = breakState(st.start, st.every, Date.now()).k; save(); } hush(); clearTimeout(again); arm(); };
    const begin = () => { unlock(); seen(); play = Date.now() + 60000; useToy(); draw(); $('.stage').scrollIntoView({ block: 'start', behavior: calm ? 'auto' : 'smooth' }); };
    const finish = () => { play = 0; $('#toybox').hidden = true; const c = counts(), k = dayKey(Date.now()); c[k] = (c[k] || 0) + 1; store.set('brkN', Object.fromEntries(Object.entries(c).slice(-60))); msg = S.bkBack; clearTimeout(msgT); msgT = setTimeout(() => { msg = ''; draw(); }, 8000); fx('sheet'); buzz(40); draw(); };
    function draw() {
      const now = Date.now(), b = st && breakState(st.start, st.every, now); if (b && b.over) return off();
      const due = b && !play && b.k > (st.done || 0) && b.since < WAIT, left = play ? play - now : b && b.next ? b.next - now : (st ? st.every : every) * 60000, txt = clock(left);
      num($('#big'), txt); $('#big').classList.toggle('long', txt.length > 5); $('#big').classList.toggle('ringing', !!due); $('.stage').classList.toggle('playing', !!play);
      say(main, play ? S['h' + nCap(toy).slice(1)] : due ? S.bkNow : msg || (b ? b.next ? t('bkNext', ftime(b.next, HERE)) : S.bkNote : S.dBreak));
      $('#go').hidden = !!play || !!due; say($('#go'), st ? S.stop : S.start); $('#playNow').hidden = !!play; $('#playNow').classList.toggle('ghost', !due); $('#skip').hidden = !due; $('#other').hidden = $('#quit').hidden = !play;
      const n = counts()[dayKey(now)] || 0; $('#count').hidden = !n; say($('#count'), t('bkCount', fnum(n))); for (const c of chips.children) c.setAttribute('aria-pressed', +c.dataset.every === (st ? st.every : every));
      skyHour = due || play ? 17.6 : b && b.next ? dayOf(1 - left / (st.every * 60000)) : null; setTitle(due ? S.bkNow : st && txt, S.tabBreak, BASE); wake(!!st);
    }
    $('#go').onclick = () => { unlock(); msg = ''; if (st) return off(); st = { start: Date.now(), every, done: 0 }; rang = 0; save(); keepData(); arm(); draw(); };
    $('#playNow').onclick = begin; $('#other').onclick = useToy; $('#quit').onclick = finish; $('#skip').onclick = () => { seen(); draw(); };
    for (const c of chips.children) c.onclick = () => { every = +c.dataset.every; store.set('brkEvery', every); if (st) { st = { start: Date.now(), every, done: 0 }; rang = 0; save(); arm(); } draw(); };
    ticker(() => {
      if (st) { const b = breakState(st.start, st.every, Date.now()); if (b.k > rang) { rang = b.k; if (b.since < 65000 && !play) { if (!Track.playing) { beep(); again = setTimeout(beep, PHRASE); } buzz([200, 100, 200]); } } }
      if (play && Date.now() >= play) finish(); else draw();
    }, 250); arm(); draw();
  }
});
