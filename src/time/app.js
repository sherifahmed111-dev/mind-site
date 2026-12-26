const S = window.STR, LANG = document.documentElement.lang, AR = LANG === 'ar';
const t = (k, x) => S[k].replace('{x}', x);
const LOC = { ar: 'ar-EG-u-nu-latn-ca-gregory', en: 'en-GB', pt: 'pt-BR' }[LANG] || LANG;
const unit = (n, u) => new Intl.NumberFormat(LOC, { style: 'unit', unit: u, unitDisplay: 'long' }).format(n);
const fnum = n => new Intl.NumberFormat(LOC).format(n);
const SEP = AR ? '، ' : ', ';
const $ = (s, r = document) => r.querySelector(s);
const say = (n, v) => { if (n.textContent !== v) n.textContent = v; }; // touching a button's text mid-tap can cancel the tap
const need = i => { i.focus(); toast(S.typeFirst); };
const el = (tag, props = {}, ...kids) => { const n = Object.assign(document.createElement(tag), props); n.append(...kids); return n; };
// A phone with an unusual language setting must never stop the page.
const userLoc = (() => { try { return Intl.getCanonicalLocales(navigator.language)[0]; } catch { return LOC; } })();
const HERE = Intl.DateTimeFormat().resolvedOptions().timeZone || 'UTC';
const store = {
  get(k, d) { try { const v = JSON.parse(localStorage.getItem('time.' + k)); return v ?? d; } catch { return d; } },
  set(k, v) { try { localStorage.setItem('time.' + k, JSON.stringify(v)); } catch {} }
};
const fdate = (ms, tz, o) => new Intl.DateTimeFormat(LOC, { timeZone: tz, ...(o || { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' }) }).format(ms);
const opt = { sound: 's1', vol: 70, h12: new Intl.DateTimeFormat(userLoc, { hour: 'numeric' }).resolvedOptions().hour12 !== false, ...store.get('opt', {}) };
const setOpt = (k, v) => { opt[k] = v; store.set('opt', opt); };
const ftime = (ms, tz) => new Intl.DateTimeFormat(LOC, { timeZone: tz, hour: 'numeric', minute: '2-digit', hour12: opt.h12 }).format(ms).replace(/^24/, '00');
const cityName = c => AR ? c.ar : (window.NAMES || {})[c.en] || c.en;
const CC = { Egypt: 'EG', 'Saudi Arabia': 'SA', UAE: 'AE', Kuwait: 'KW', Qatar: 'QA', Bahrain: 'BH', Oman: 'OM', Yemen: 'YE', Iraq: 'IQ', Jordan: 'JO', Lebanon: 'LB', Syria: 'SY', Palestine: 'PS', Sudan: 'SD', Libya: 'LY', Tunisia: 'TN', Algeria: 'DZ', Morocco: 'MA', Mauritania: 'MR', Somalia: 'SO', 'United Kingdom': 'GB', Ireland: 'IE', France: 'FR', Germany: 'DE', Netherlands: 'NL', Belgium: 'BE', Switzerland: 'CH', Austria: 'AT', Italy: 'IT', Spain: 'ES', Portugal: 'PT', Greece: 'GR', Turkey: 'TR', Sweden: 'SE', Norway: 'NO', Denmark: 'DK', Finland: 'FI', Poland: 'PL', Czechia: 'CZ', Hungary: 'HU', Romania: 'RO', Ukraine: 'UA', Russia: 'RU', 'United States': 'US', Canada: 'CA', Mexico: 'MX', Colombia: 'CO', Peru: 'PE', Chile: 'CL', Brazil: 'BR', Argentina: 'AR', Nigeria: 'NG', Ghana: 'GH', Senegal: 'SN', Kenya: 'KE', Ethiopia: 'ET', 'South Africa': 'ZA', Iran: 'IR', Afghanistan: 'AF', Pakistan: 'PK', India: 'IN', Nepal: 'NP', 'Sri Lanka': 'LK', Bangladesh: 'BD', Uzbekistan: 'UZ', Thailand: 'TH', Vietnam: 'VN', Indonesia: 'ID', Malaysia: 'MY', Singapore: 'SG', Philippines: 'PH', China: 'CN', 'South Korea': 'KR', Japan: 'JP', Australia: 'AU', 'New Zealand': 'NZ' };
const regions = LANG === 'en' || AR ? null : new Intl.DisplayNames(LOC, { type: 'region' });
const country = c => AR ? c.car : !c.cen ? '' : regions && CC[c.cen] ? regions.of(CC[c.cen]) || c.cen : c.cen;
const hereName = () => { const c = CITIES.find(c => c.z === HERE); return c ? cityName(c) : HERE.split('/').pop().replace(/_/g, ' '); };

function num(node, text) {
  if (node.dataset.v === text) return;
  node.dataset.v = text;
  const old = [...node.children].map(n => n.textContent), chars = [...text], roll = node.closest('.stage') && !calm && old.length === chars.length;
  node.replaceChildren(...chars.map((ch, i) => { const n = el('i', { textContent: ch, className: /[\d/]/.test(ch) ? '' : 'c' }); if (roll && old[i] !== ch) n.animate([{ transform: 'translateY(-.16em)', opacity: .25 }, { transform: 'none', opacity: 1 }], { duration: 220, easing: 'cubic-bezier(.2,.8,.3,1)' }); return n; }));
}
// Time of day, in the visitor's 12- or 24-hour choice.
function clockOn(node, h, m) {
  const txt = (opt.h12 ? String(h % 12 || 12) : pad(h)) + ':' + pad(m), ap = opt.h12 ? new Intl.DateTimeFormat(LOC, { hour: 'numeric', hour12: true, timeZone: 'UTC' }).formatToParts(Date.UTC(2020, 0, 1, h)).find(p => p.type === 'dayPeriod')?.value || (h < 12 ? 'AM' : 'PM') : '';
  if (node.dataset.v === txt + ap) return;
  num(node, txt); node.dataset.v = txt + ap; if (ap) node.append(el('small', { textContent: ap }));
}
const clockEl = (h, m) => { const n = el('span', { className: 'num' }); clockOn(n, h, m); return n; };
const numEl = (text, cls = '') => { const n = el('span', { className: 'num ' + cls }); num(n, text); return n; };

// skyHour is set by timers; otherwise the sky follows the visitor's own clock.
setTint(opt.color); let skyHour = null; const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const realHour = () => { const d = new Date(); return d.getHours() + d.getMinutes() / 60; };
// Redraw only when the picture would really change: stars twinkle at night, the sun creeps the rest of the time.
let skyKey = ''; const skyStill = calm || ['relax', 'challenge'].includes(document.body.dataset.page);
function paintSky(force) {
  const cv = $('.stage>canvas'); if (!cv || document.hidden) return; const H = cv.clientHeight; if (force !== true && skyKey && cv.getBoundingClientRect().bottom < 0) return; const h = skyHour ?? realHour(), k = [h.toFixed(2), cv.clientWidth, H, skyStill ? 0 : Math.floor(Date.now() / 160)].join();
  if (k !== skyKey || force === true) { skyKey = k; drawSky(cv, h, !skyStill); }
}
const dayOf = part => 6 + 12 * Math.min(1, Math.max(0, part));

let toastT;
function toast(msg, ms = 3500) {
  let t = $('.toast'); if (!t) { t = el('div', { className: 'toast' }); t.setAttribute('role', 'status'); document.body.append(t); }
  t.textContent = msg; t.hidden = false; clearTimeout(toastT); toastT = setTimeout(() => t.hidden = true, ms);
}
async function copy(text, msg = S.copied) {
  try { await navigator.clipboard.writeText(text); toast(msg); }
  catch { prompt(S.copyIt, text); }
}
// The phone's own share menu comes first. Browsers without one get the same choice in a window of ours.
async function share(text, url) {
  if (navigator.share) { try { await navigator.share({ title: text.split('\n')[0], text, url }); return; } catch (e) { if (e.name === 'AbortError' || e.name === 'InvalidStateError') return; } }
  const q = encodeURIComponent, all = q(text + '\n' + url), phone = /Android|iP(hone|ad|od)|Mobile/i.test(navigator.userAgent);
  const to = [['WhatsApp', 'https://wa.me/?text=' + all, '#128c4b'], ...(phone ? [['Messenger', 'fb-messenger://share?link=' + q(url), '#0a6bdb']] : []), ['Telegram', `https://t.me/share/url?url=${q(url)}&text=${q(text)}`, '#1f7fb5'], ['Facebook', 'https://www.facebook.com/sharer/sharer.php?u=' + q(url), '#1762c4'], ['X', `https://twitter.com/intent/tweet?text=${q(text)}&url=${q(url)}`, '#17181c']];
  const shut = popup(S.shareTo, el('p', { className: 'shtext', dir: 'auto', textContent: text }), el('div', { className: 'shto' }, ...to.map(([n, href, c]) => { const a = el('a', { className: 'btn', href, textContent: n, rel: 'noopener', onclick: () => shut(true) }); if (href.startsWith('http')) a.target = '_blank'; a.style.background = c; a.style.color = '#fff'; return a; })), el('button', { className: 'btn ghost', type: 'button', textContent: S.copyLink, onclick: () => { shut(); copy(text + '\n' + url, S.chCopied); } }));
}
// A small window from the bottom of the screen. It returns the function that closes it.
function popup(title, ...body) {
  const old = $('#shWin'); if (old) old.remove(); else try { history.replaceState({ ...history.state, y: scrollY }, ''); history.pushState({ sheet: 1 }, ''); } catch {} const from = document.activeElement, x = el('button', { className: 'x', type: 'button', textContent: '×' }), win = el('div', { className: 'sheet', id: 'shWin' }, el('div', { className: 'panel' }, el('div', { className: 'phead' }, el('h2', { textContent: title }), x), ...body));
  // the phone's back button closes the window. A link that opens another app gets a moment before we step back
  const gone = () => { removeEventListener('popstate', gone); win.remove(); if (from) from.focus({ preventScroll: true }); };
  const shut = slow => { if (!win.isConnected) return; gone(); const back = () => { if (history.state && history.state.sheet && !$('#shWin') && $('#all').hidden) history.back(); }; slow === true ? LIFE.wait(back, 800) : back(); }; addEventListener('popstate', gone); x.setAttribute('aria-label', S.close); x.style.marginInlineStart = 'auto'; win.setAttribute('role', 'dialog'); win.setAttribute('aria-modal', 'true'); win.setAttribute('aria-label', title);
  x.onclick = () => shut(); win.onclick = e => { if (e.target === win) shut(); };
  win.onkeydown = e => { if (e.key === 'Escape') { e.stopPropagation(); return shut(); } if (e.key !== 'Tab') return; const f = [...win.querySelectorAll('a,button')], i = f.indexOf(document.activeElement); if (e.shiftKey ? i <= 0 : i === f.length - 1) { e.preventDefault(); f[e.shiftKey ? f.length - 1 : 0].focus(); } };
  document.body.append(win); x.focus({ preventScroll: true }); return shut;
}

// A worker keeps ticking on time when the tab is in the background.
function ticker(fn, ms) {
  try {
    const w = new Worker(URL.createObjectURL(new Blob([`setInterval(()=>postMessage(0),${ms})`], { type: 'text/javascript' })));
    w.onmessage = fn; w.onerror = () => setInterval(fn, ms);
  } catch { setInterval(fn, ms); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) fn(); });
  fn();
}

let ac, ringT, ringStop = 0;
// One more context outlives the page it was made on: a timer that ends while another tool is open must still be heard, and a phone lets a page make sound only from a tap.
function bell() { try { const b = LIFE.keep.bell = LIFE.keep.bell || (LIFE.RawAC && new LIFE.RawAC()); if (b && b.state !== 'running') b.resume(); } catch {} }
function unlock() { try { if (/^(timer|focus|alarm|break)$/.test(document.body.dataset.page)) bell(); if (!ac || ac === LIFE.keep.bell) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state !== 'running') ac.resume(); if ($('#oSound')) loadAlarm(alarmOf()); } catch {} }
// The alarm sounds are short recordings (tools/make_sounds.py). An open page plays the full-quality one.
const ALARMS = ['s1', 's2', 's3', 's4', 's5', 's6', 's7', 's8'], PHRASE = 3096, bufs = LIFE.keep.bufs = LIFE.keep.bufs || {}; let playing;
const mute = () => opt.vol <= 0 || opt.sound === 'none';
const alarmOf = () => ALARMS.includes(opt.sound) ? opt.sound : 's1';
const loadAlarm = k => bufs[k] = bufs[k] || fetch(`/assets/t/snd/hq-${k}.mp3`).then(r => { if (!r.ok) throw 0; return r; }).catch(() => fetch(`/assets/t/snd/hi-${k}.mp3`)).then(r => r.arrayBuffer()).then(b => new Promise((y, n) => ac.decodeAudioData(b, y, n))).catch(() => { delete bufs[k]; });
function quiet_() { if (playing) { const p = playing; playing = null; try { const now = p.s.context.currentTime; p.g.gain.setTargetAtTime(0, now, .03); p.s.stop(now + .25); } catch {} } }
function beep(count) {
  if (count === 1) return fx('tick', .8); if (!ac || mute()) return;
  loadAlarm(alarmOf()).then(b => { if (!b) return fx('sheet'); quiet_(); const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = b; g.gain.value = opt.vol / 100; s.connect(g).connect(ac.destination); s.start(); playing = { s, g }; });
}
const buzz = p => { if (navigator.userActivation?.hasBeenActive) try { navigator.vibrate?.(p); } catch {} };
function ring() { ringStop = Date.now() + 60000; if (ringT) return; const go = () => { if (Date.now() > ringStop) return hush(); if (!Track.playing) beep(); buzz([200, 100, 200]); }; go(); ringT = setInterval(go, PHRASE); }
function hush() { clearInterval(ringT); ringT = 0; quiet_(); }
LIFE.on.push(hush);
// the site may be open twice (a tab and the installed app): stopping the sound in one stops it in the other
const hushAll = () => { hush(); store.set('hushed', Date.now()); }, others = (key, f) => addEventListener('storage', e => { if (e.key === 'time.' + key) f(); });

let lock;
async function wake(on) {
  try { if (on && !lock) { lock = await navigator.wakeLock.request('screen'); lock.onrelease = () => lock = null; } else if (!on && lock) await lock.release(); } catch {}
}
function fullscreen(stage, btn) {
  const on = () => stage.classList.contains('full');
  const set = v => { stage.classList.toggle('full', v); btn.textContent = v ? S.unfull : S.full; };
  btn.onclick = async () => {
    if (on()) { set(false); if (document.fullscreenElement) document.exitFullscreen(); return; }
    set(true); try { await document.documentElement.requestFullscreen?.(); } catch {}
  };
  document.addEventListener('fullscreenchange', () => { if (!document.fullscreenElement) set(false); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape' && on()) set(false); });
}

function cityPicker(input, box, onPick) {
  const norm = s => s.toLowerCase().normalize('NFD').replace(/[\u0300-\u036f\u064b-\u0655]/g, '').replace(/[أإآ]/g, 'ا').replace(/ة/g, 'ه').replace(/ى/g, 'ي');
  const show = () => {
    const q = norm(input.value.trim()); box.replaceChildren(); box.hidden = !q; if (!q) return;
    const score = c => [c.en, c.ar, cityName(c)].some(s => norm(s).startsWith(q)) ? 0 : [c.en, c.ar, c.cen, c.car, cityName(c), country(c)].some(s => s && norm(s).includes(q)) ? 1 : 9;
    const hits = CITIES.map((c, i) => [score(c), i, c]).filter(x => x[0] < 9).sort((a, b) => a[0] - b[0] || a[1] - b[1]).slice(0, 6);
    if (!hits.length) box.append(el('p', { className: 'note', style: 'margin:0;padding:10px 14px', textContent: S.noMatch }));
    for (const [, , c] of hits) box.append(el('button', { type: 'button', textContent: cityName(c) + (country(c) ? SEP + country(c) : ''), onclick: () => { input.value = ''; box.hidden = true; onPick(c); } }));
  };
  input.addEventListener('input', show);
  input.addEventListener('keydown', e => { if (e.key === 'Enter') { e.preventDefault(); $('button', box)?.click(); } });
}
function diffText(ms, tz) {
  const m = offsetMin(ms, tz) - offsetMin(ms, HERE);
  if (!m) return S.same;
  const h = Math.floor(Math.abs(m) / 60), r = Math.abs(m) % 60;
  return t(m > 0 ? 'ahead' : 'behind', [h && unit(h, 'hour'), r && unit(r, 'minute')].filter(Boolean).join(' '));
}
const dayText = (ms, tz) => new Intl.RelativeTimeFormat(LOC, { numeric: 'auto' }).format(dayDiff(ms, HERE, tz), 'day');
function cityRow(c, ms, extra, onRemove) {
  const p = zoneParts(ms, c.z);
  const li = el('li', { className: 'city' }, el('div', {}, el('b', { textContent: cityName(c) }), el('small', { textContent: extra })), clockEl(p.hour, p.minute));
  li.style.setProperty('--sky', skyCss(p.hour));
  if (onRemove) { const b = el('button', { className: 'x', type: 'button', textContent: '×', onclick: onRemove }); b.setAttribute('aria-label', t('remove', cityName(c))); li.append(b); }
  return li;
}
const inputsToMs = (d, t, tz) => { const [y, m, dd] = d.split('-').map(Number), [h, mi] = t.split(':').map(Number); return y && dd && Number.isFinite(h) ? wallToInstant(y, m, dd, h, mi, tz) : NaN; };


