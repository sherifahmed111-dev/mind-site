// ---- today's journey: a road with five stops. It lives in its own shadow tree, so its styles and the site's never meet.
// Only the journey page loads this file. `env` is what the site lends it: storage, sounds, the sky, sharing.
window.TRIP = (root, T, AR, env) => {
const { fx, buzz } = env;
root.innerHTML = '<style>' + window.TRIPCSS + '</style><canvas id="sky" aria-hidden="true"></canvas><div id="app"></div><div id="sheet" role="dialog" aria-modal="true" hidden></div>';
for (const s of ['#app', '#sheet']) root.querySelector(s).dir = AR ? 'rtl' : 'ltr';
const $ = s => root.querySelector(s), app = $('#app'), sheet = $('#sheet');
const esc = s => String(s).replace(/[&<>"']/g, c => '&#' + c.charCodeAt(0) + ';');
const load = (k, d) => env.store.get('trip' + k, d), save = (k, v) => env.store.set('trip' + k, v);
const clamp = (v, a, b) => Math.min(b, Math.max(a, v)), rnd = (a, b) => a + Math.floor(Math.random() * (b - a + 1));
const seeded = a => () => { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
const shuffle = (a, r) => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

// ---------------------------------------------------------------- the day
const nowD = () => new Date();
const dayNo = (d = nowD()) => Math.floor(Date.UTC(d.getFullYear(), d.getMonth(), d.getDate()) / 864e5);
const blank = () => ({ d: dayNo(), round: null, tasks: [], pop: 0, shut: 0, line: '', run: null });
const okT = t => t && typeof t.n === 'string' && Number.isFinite(t.g);
let D = load('Day', null), H = load('Past', {}); if (!H || typeof H !== 'object' || Array.isArray(H)) H = {};
const check = () => { if (!D || D.d !== dayNo() || !Array.isArray(D.tasks)) D = blank(); D.tasks = D.tasks.filter(okT); if (D.run && !D.tasks[D.run.i]) D.run = null; };
const state = () => [!!D.round, D.tasks.length > 0, D.tasks.some(t => t.ms), D.pop > 0, !!D.shut];
// one stop is enough to count the day
const keep = () => { save('Day', D); if (state().some(Boolean)) { H[D.d] = { n: state().filter(Boolean).length, shut: D.shut ? 1 : 0 }; save('Past', H); } };
const daysOn = () => { let n = 0, miss = 0, t = dayNo(); if (!H[t]) t--; for (; miss < 2; t--) { if (H[t]) { n++; miss = 0; } else miss++; if (n > 3000) break; } return n; };
const G = { time: { c: 'sky', min: 3, max: 20, st: .1, d: 10, s: 5 }, taps: { c: 'mint', min: 5, max: 70, st: 1, d: 25, s: 25 }, dots: { c: 'rose', min: 5, max: 110, st: 1, d: 40, s: r => r * .7 }, mem: { c: 'lilac', min: 0, max: 10, st: 1, d: 5, s: 6 }, react: { c: 'sun', min: 150, max: 700, st: 10, d: 400, s: 250 } };
const SETS = [['time', 'dots', 'mem'], ['taps', 'mem', 'react'], ['dots', 'time', 'react'], ['mem', 'taps', 'dots'], ['react', 'time', 'taps']];
let ORDER = SETS[0], seed = 1, practice = false;
const acc = (k, g, r) => { const s = G[k].s; return Math.round(100 * (1 - Math.min(1, Math.abs(g - r) / (typeof s === 'function' ? s(r) : s)))); };
const show = (k, v) => k === 'time' ? (+v).toFixed(1) : String(Math.round(v));
let play = {}, live = 0, timers = [];
const later = (f, ms) => { const me = live; timers.push(setTimeout(() => me === live && f(), ms)); };

// ---------------------------------------------------------------- drawing
// Two characters: the red one is what you think, the blue one is what happened. The closer the guess, the more they overlap.
let uid = 0;
const EYES = (x, y, k, open = 1) => open ? [-1, 1].map(q => `<g class="eye"><circle cx="${x + q * 26 * k}" cy="${y}" r="${17 * k}" fill="#fff"/><circle cx="${x + q * 26 * k + 4 * k * Math.sign(-x || 1)}" cy="${y + 2 * k}" r="${8 * k}" fill="#12203a"/></g>`).join('') : [-1, 1].map(q => `<path d="M${x + q * 26 * k - 15 * k} ${y}q${15 * k} ${14 * k} ${30 * k} 0" fill="none" stroke="#12203a" stroke-width="${6 * k}" stroke-linecap="round"/>`).join('');
const MOUTH = (x, y, k, m, c = '#12203a') => m === 'o' ? `<ellipse cx="${x}" cy="${y}" rx="${10 * k}" ry="${13 * k}" fill="#12203a"/>` : `<path d="M${x - 22 * k} ${y}q${22 * k} ${m * k} ${44 * k} 0" fill="none" stroke="${c}" stroke-width="${6 * k}" stroke-linecap="round"/>`;
const duo = (score, o = {}) => { const R = 100, x = R * (1 - clamp(score, 0, 100) / 100), id = 'l' + ++uid, out = Math.min(1, x / 42), one = x < 16, m = score >= 70 ? 26 : score >= 45 ? 10 : -14, tiny = o.tiny; return `<svg class="duo" viewBox="-205 -106 410 212" ${o.label ? `role="img" aria-label="${o.label}"` : 'aria-hidden="true"'}><defs><clipPath id="${id}"><circle cx="${-x}" r="${R}"/></clipPath></defs><g class="a"><circle cx="${-x}" r="${R}" fill="#ffc978"/></g><g class="b"><circle cx="${x}" r="${R}" fill="#8fd3ff"/></g><g clip-path="url(#${id})"><circle cx="${x}" r="${R}" fill="#cdbcff"/></g><circle cx="${-x}" r="98" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/><circle cx="${x}" r="98" fill="none" stroke="#fff" stroke-opacity=".7" stroke-width="3"/>${tiny ? '' : one ? EYES(.01, -14, 1) + MOUTH(0, 24, 1, 30) : `<g class="a">${EYES(-x - 30 * out - 8, -16, .8)}${MOUTH(-x - 30 * out - 8, 20, .8, 24)}</g><g class="b">${EYES(x + 30 * out + 8, -16, .8)}${MOUTH(x + 30 * out + 8, 20, .8, m)}</g>`}</svg>`; };
const mug = (c, open, m, cls = '') => `<svg class="mug ${cls}" viewBox="-104 -104 208 208" aria-hidden="true"><circle r="98" fill="${c}" stroke="#fff" stroke-opacity=".7" stroke-width="3"/><ellipse cx="-44" cy="-62" rx="24" ry="13" fill="#fff" opacity=".6" transform="rotate(-38 -44 -62)"/>${EYES(.01, -16, 1.15, open)}${MOUTH(0, 32, 1.15, m)}</svg>`;
const party = () => { if (matchMedia('(prefers-reduced-motion:reduce)').matches) return; const p = document.createElement('div'); p.className = 'pop'; p.innerHTML = Array.from({ length: 22 }, (_, i) => { const w = rnd(8, 26), x = (Math.random() - .5) * Math.min(innerWidth, 620) * .92; return `<i style="background:radial-gradient(circle at 34% 28%,#fff 0,${['#ffc978', '#8fd3ff', '#ffffff', '#cdbcff', '#a9ecd6'][i % 5]}99 45%,${['#ffc978', '#8fd3ff', '#ffffff', '#cdbcff', '#a9ecd6'][i % 5]}40 80%);--w:${w}px;--x:${Math.round(x)}px;--y:${-rnd(90, Math.round(innerHeight * .42))}px;animation-delay:${rnd(0, 180)}ms"></i>`; }).join(''); app.append(p); later(() => p.remove(), 1800); };
const FACE = [[-1, 10], [-.5, 6], [0, 0], [.6, -6], [1, -11]].map(([m, q], i) => `<svg viewBox="0 0 48 48" aria-hidden="true"><circle cx="24" cy="24" r="21" fill="${['#ff8a7a', '#ffb26b', '#ffe2a0', '#8fe0b8', '#6fd3f2'][i]}"/><circle cx="17" cy="20" r="2.800" fill="#12203a"/><circle cx="31" cy="20" r="2.800" fill="#12203a"/><path d="M15 ${31 + q * .15}Q24 ${31 - q} 33 ${31 + q * .15}" fill="none" stroke="#12203a" stroke-width="3" stroke-linecap="round"/></svg>`);
const I = [
 '<circle cx="12" cy="12" r="5" fill="#f59a00"/><path d="M12 1.500v3M12 19.500v3M1.500 12h3M19.500 12h3M4.600 4.600l2.100 2.100M17.300 17.300l2.100 2.100M4.600 19.400l2.100-2.100M17.300 6.700l2.100-2.100" stroke="#f59a00" stroke-width="2.200" stroke-linecap="round"/>',
 '<path d="M20 14.500A9 9 0 119.500 4a7.200 7.200 0 0010.500 10.500z" fill="#5b4bd6"/>',
 '<path d="M12 2l3 6.600 7 .8-5.200 4.800 1.500 7L12 17.600 5.700 21.200l1.500-7L2 9.400l7-.8z" fill="#f5b800"/>',
 '<path d="M12 21S2.500 15 2.500 8.500A5 5 0 0112 6.200a5 5 0 019.500 2.300C21.500 15 12 21 12 21z" fill="#e8325a"/>',
 '<path d="M12 2s7 8.200 7 13a7 7 0 01-14 0c0-4.800 7-13 7-13z" fill="#1c8fe0"/>',
 '<path d="M7 19a5 5 0 01-.6-9.960A6.500 6.500 0 0119 10.500 4.300 4.300 0 0118 19z" fill="#7a94ad"/>',
 '<circle cx="7.500" cy="12" r="4" fill="none" stroke="#b07a00" stroke-width="3"/><path d="M11.500 12H22M18 12v4.500M21.500 12v3.500" stroke="#b07a00" stroke-width="3"/>',
 '<path d="M2 12L12 3l10 9h-3v9H5v-9z" fill="#d1552b"/><path d="M10 21v-6h4v6z" fill="#fff"/>',
 '<path d="M4 8h13v8a4 4 0 01-4 4H8a4 4 0 01-4-4z" fill="#8a4b2a"/><path d="M17 10h2a2.500 2.500 0 010 5.500h-2M8 2v3M12.500 2v3" fill="none" stroke="#8a4b2a" stroke-width="2.200" stroke-linecap="round"/>',
 '<path d="M2 12s4-6.500 10-6.500c4 0 6.500 3.500 7 4.500L22.500 7v10L19 14c-.5 1-3 4.500-7 4.500C6 18.500 2 12 2 12z" fill="#ff7a1a"/><circle cx="7.500" cy="11" r="1.400" fill="#fff"/>',
 '<path d="M4 20C3 9 10 3 21 3c0 11-6 18-15 16.500M4 21c2-6 6-10 11-12" fill="#2f9e4f" stroke="#1d6b35" stroke-width="1.600" stroke-linecap="round"/>',
 '<path d="M14 1.500L4 14h6.500L9 22.500 20 9.500h-7z" fill="#f0a500"/>',
 '<path d="M2 12a10 10 0 0120 0z" fill="#c0287f"/><path d="M12 12v7a2.500 2.500 0 005 0" fill="none" stroke="#6b1647" stroke-width="2.200" stroke-linecap="round"/>',
 '<path d="M4 17c2-2 2-4 2-7a6 6 0 0112 0c0 3 0 5 2 7z" fill="#e0a100"/><circle cx="12" cy="20" r="2.300" fill="#8a6200"/>',
 '<path d="M5 2v20" stroke="#4a3b30" stroke-width="2.600" stroke-linecap="round"/><path d="M6 3h14l-4 5 4 5H6z" fill="#e03b2f"/>',
 '<path d="M2 7l5 4 5-7 5 7 5-4-2 12H4z" fill="#f2b100"/><path d="M4 19h16v2.500H4z" fill="#a87600"/>',
 '<path d="M3 10h18v11H3z" fill="#7a4fe0"/><path d="M2 6.500h20V11H2z" fill="#5a33b8"/><path d="M10.500 6.500h3V21h-3z" fill="#ffe2a0"/><path d="M12 6C9 6 7 5 7.500 3.200 8 1.500 11 2.500 12 6c1-3.500 4-4.500 4.500-2.800C17 5 15 6 12 6z" fill="#ffe2a0"/>',
 '<path d="M2 4.500c4-1 7-.5 10 1.500 3-2 6-2.500 10-1.500V19c-4-1-7-.5-10 1.500C9 18.500 6 18 2 19z" fill="#1f7fb8"/><path d="M12 6v14.500" stroke="#fff" stroke-width="1.600"/>',
 '<path d="M2.500 15h19l-3.500 6H6z" fill="#8a3d1f"/><path d="M11 2v12H3.500z" fill="#e8325a"/><path d="M13 5v9h7z" fill="#ff9db3"/>',
 '<path d="M12 7c3-2.500 8.500-1 8.500 5S16 22 14 22c-1 0-1.500-.5-2-.5s-1 .5-2 .5c-2 0-6.500-4-6.500-10S9 4.500 12 7z" fill="#d6252f"/><path d="M12 7c0-2.500 1-4.500 3.500-5" fill="none" stroke="#4d7a25" stroke-width="2.200" stroke-linecap="round"/>'
].map(p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`);


const FL = '<svg viewBox="0 0 20 22" aria-hidden="true"><path d="M10 0c1 5 8 7 8 14a8 8 0 01-16 0c0-4 3-5 4-9 2 1 3 2 3 4 1-2 2-5 1-9z" fill="#ffc978"/><path d="M10 11c1 2 4 3 4 6a4 4 0 01-8 0c0-3 3-4 4-6z" fill="#ffe2a0"/></svg>';
const TICK = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 13l5.500 5.500L20 7" fill="none" stroke="currentColor" stroke-width="4" stroke-linecap="round" stroke-linejoin="round"/></svg>';
const SI = ['<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="1.9"/><circle cx="12" cy="12" r="3.600" fill="currentColor"/>', '<path d="M4 6h2M4 12h2M4 18h2M10 6h10M10 12h10M10 18h7" stroke="currentColor" stroke-width="2" stroke-linecap="round"/>', '<circle cx="12" cy="13.500" r="8" fill="none" stroke="currentColor" stroke-width="1.9"/><path d="M12 9v4.500l3 2M9.500 2.500h5" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" fill="none"/>', '<circle cx="8" cy="9" r="5" fill="currentColor"/><circle cx="17" cy="15.500" r="4" fill="currentColor"/><circle cx="17.500" cy="5" r="2.300" fill="currentColor"/>', '<path d="M5 3h14v18H5z" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linejoin="round"/><path d="M8.500 16l3-5 2 3 1.200-1.800L16 16z" fill="currentColor"/>'].map(p => `<svg viewBox="0 0 24 24" aria-hidden="true">${p}</svg>`);
const SC = ['#ff8a7a', '#ffb0cc', '#cdbcff', '#a9ecd6', '#ffe2a0'];
// A stamp is drawn from the number of its day, so the same day always gives the same stamp and no two neighbours look alike.
function stamp(n) {
  const r = seeded(n * 97 + 5), P = [['#3f86bd', '#1a5fa4', '#ffe2a0', '#123a5c'], ['#c0685a', '#6b3a63', '#ffe2a0', '#1b1a3a'], ['#a5546a', '#4a3a78', '#ffd9b0', '#1a1a3c'], ['#2f8f8a', '#1f6470', '#e6fff6', '#0f3340'], ['#26346c', '#4a5cae', '#eef2ff', '#0a1026'], ['#8a72cf', '#4b3b90', '#fbeeff', '#1d1645']][((n * 5) % 6 + 6) % 6], [a, b, c, d] = P, k = ((n % 7) + 7) % 7, sx = 25 + r() * 70, s = 13 + r() * 9; let art = `<rect x="10" y="10" width="100" height="140" fill="${a}"/><circle cx="${sx.toFixed(1)}" cy="${(38 + r() * 16).toFixed(1)}" r="${s.toFixed(1)}" fill="${c}"/>`;
  const hill = (y, col, h) => `<path d="M10 ${y}q25 ${-h} 50 0t50 0V150H10z" fill="${col}"/>`;
  if (k === 0) art += hill(104, b, 22) + `<path d="M10 122q10-8 20 0t20 0 20 0 20 0 20 0V150H10z" fill="${d}"/><path d="M52 112h30l-7 11H58z" fill="${c}"/><path d="M66 84v26H50z" fill="#fff"/><path d="M69 90v20h12z" fill="${c}"/>`;
  if (k === 1) art += `<path d="M10 150V112L42 62l24 36 14-20 30 44v28z" fill="${b}"/><path d="M42 62l-12 19 8-3 5 5 6-6 6 3z" fill="#fff"/>` + hill(132, d, 14);
  if (k === 2) art += hill(112, b, 26) + hill(130, d, -18) + `<path d="M84 130c1-22 0-32-5-44" stroke="${d}" stroke-width="5" fill="none"/><path d="M79 86q-18-10-26 6 14-6 26-6zm0 0q16-14 27 0-14-3-27 0zm0 0q-10-16-22-13 12 3 22 13zm0 0q8-16 20-14-12 3-20 14z" fill="${d}"/>`;
  if (k === 3) art += [[14, 92, 20], [36, 74, 18], [56, 100, 22], [80, 66, 16], [96, 88, 14]].map(([x, y, w], i) => `<rect x="${x}" y="${y}" width="${w}" height="${150 - y}" fill="${i % 2 ? d : b}"/>${[0, 1, 2, 3].map(q => `<rect x="${x + 4}" y="${y + 7 + q * 13}" width="${w / 3 - 1}" height="6" fill="${c}"/>`).join('')}`).join('');
  if (k === 4) art += hill(126, d, 16) + `<path d="M36 60a22 24 0 0144 0c0 13-13 21-16 30H52c-3-9-16-17-16-30z" fill="${b}"/><path d="M50 42q-8 24 4 48h8q12-24 4-48z" fill="#fff"/><path d="M52 95h12v10H52z" fill="${d}"/>`;
  if (k === 5) art += hill(120, b, 18) + `<path d="M50 120l4-58h14l4 58z" fill="#fff"/><path d="M52.500 84h17l1 12H51.500z" fill="${d}"/><path d="M51 62h20l-10-14z" fill="${d}"/><path d="M71 66l39-14v26z" fill="${c}" opacity=".75"/>` + hill(136, d, 10);
  if (k === 6) art += `<path d="M10 150V96q50-26 100 0v54z" fill="${b}"/><path d="M10 96q50-26 100 0" stroke="${d}" stroke-width="7" fill="none"/>${[22, 42, 60, 78, 98].map(x => `<path d="M${x} ${x === 60 ? 84 : x === 42 || x === 78 ? 86 : 92}V150" stroke="${d}" stroke-width="5"/>`).join('')}<path d="M10 132q12-7 25 0t25 0 25 0 25 0v18H10z" fill="${a}"/>`;
  const id = 's' + ++uid, holes = []; for (let i = 0; i <= 8; i++) holes.push([i * 15, 0], [i * 15, 160]); for (let i = 1; i <= 9; i++) holes.push([0, i * 16], [120, i * 16]);
  return `<svg viewBox="0 0 120 160" role="img" aria-label="${T.stamp}"><defs><mask id="${id}"><rect width="120" height="160" fill="#fff"/>${holes.map(([x, y]) => `<circle cx="${x}" cy="${y}" r="4.200"/>`).join('')}</mask></defs><g mask="url(#${id})"><rect width="120" height="160" fill="#fff"/>${art}<text direction="ltr" x="104" y="144" font-family="Readex Pro,Tahoma,sans-serif" font-weight="700" font-size="13" text-anchor="end" fill="#fff" stroke="${d}" stroke-width="3" paint-order="stroke">Mind</text></g></svg>`;
}

// ---------------------------------------------------------------- the sky of the Mind site
const cv = $('#sky'); let skyKey = '', skyH = 12;
function sky(h) {
  const was = skyH; skyH = Math.round(h * 60) / 60; const w = cv.clientWidth, H = cv.clientHeight, key = [w, H, skyH].join(); if (key === skyKey || !w) return; if (skyKey && Math.abs(was - skyH) > 1 && cv.animate && !calmQ.matches) { const old = document.createElement('canvas'); old.className = 'skyold'; old.width = cv.width; old.height = cv.height; old.getContext('2d').drawImage(cv, 0, 0); cv.after(old); const a = old.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 900, easing: 'ease-in-out' }); a.onfinish = a.oncancel = () => old.remove(); } skyKey = key;
  env.sky(cv, skyH); document.documentElement.style.setProperty('--land', env.colors(skyH)[2]);
}
addEventListener('resize', () => sky(skyH));

// ---------------------------------------------------------------- motion
const calmQ = matchMedia('(prefers-reduced-motion:reduce)'), OUT = 'cubic-bezier(.22,1,.36,1)', SPRING = window.CSS && CSS.supports && CSS.supports('transition-timing-function', 'linear(0,1)') ? 'linear(0,.032 2.5%,.115,.226,.352 10%,.601 15%,.794 20%,.922 25%,.994 30%,1.03 36%,1.036 42%,1.026 50%,1.01 61%,1.001 75%,1)' : 'cubic-bezier(.3,1.35,.5,1)';
// one door for every scripted movement: only transform and opacity, and never in the way of a tap
const move = (e, frames, ms, easing = OUT, delay = 0) => { if (!e || !e.animate || calmQ.matches) return null; try { return e.animate(frames, { duration: ms, easing, delay, fill: 'backwards' }); } catch { return null; } };
const RISE = [{ opacity: 0, transform: 'translateY(14px)' }, { opacity: 1, transform: 'none' }], FADE = [{ opacity: 0 }, { opacity: 1 }];
// a screen comes in from top to bottom in one short breath; its bar and buttons hold their place
function enter() {
  const list = []; for (const e of app.children) { if (e.matches('.bar,.steps,.dock,.road')) continue; if (e.classList.contains('col')) list.push(...e.children); else list.push(e); }
  list.forEach((e, i) => e.matches('.btn,.link,.big') ? !e.matches('.big') && move(e, FADE, 260) : move(e, e.matches('.pad') ? FADE : RISE, 420, OUT, Math.min(i, 5) * 35));
}
// the bubble that was touched opens into the next screen
function lens(b) { const r = b && b.getBoundingClientRect(); if (!r || !r.width || r.bottom < 0 || r.top > innerHeight || calmQ.matches) return; const l = document.createElement('i'), k = 2.3 * Math.hypot(innerWidth, innerHeight) / 320; l.className = 'lens'; l.style.left = r.left + r.width / 2 + 'px'; l.style.top = r.top + r.height / 2 + 'px'; root.append(l); const a = move(l, [{ transform: `scale(${r.width / 320})`, opacity: .95 }, { opacity: .5, offset: .45 }, { transform: `scale(${k})`, opacity: 0 }], 620, 'cubic-bezier(.3,.1,.2,1)'); if (a) a.onfinish = a.oncancel = () => l.remove(); else l.remove(); }
// the two bubbles travel along the road itself, and the road lights up under them
let lastAt = null, met = false;
function travel(from, to, st) {
  const pals = $('.pals'), line = $('#rp'), lit = $('#rl'), w = $('.road').clientWidth;
  if (from === to) return; if (!from || !line.getPointAtLength) { move(pals, [{ opacity: 0, transform: 'translate(-50%,-100%) scale(.7)' }, { opacity: 1, transform: 'translate(-50%,-100%)' }], 520, SPRING, met ? 0 : 420); return; }
  const len = line.getTotalLength(), pts = Array.from({ length: 121 }, (_, i) => line.getPointAtLength(len * i / 120)), near = p => { let b = 0, d = 1e9; pts.forEach((q, i) => { const e = Math.hypot(q.x - p[0], q.y - p[1]); if (e < d) { d = e; b = i; } }); return b; }, a = near(from.p), z = near(to.p), n = Math.max(2, Math.min(24, Math.abs(z - a))), k = w / 400;
  move(pals, Array.from({ length: n + 1 }, (_, i) => { const q = pts[Math.round(a + (z - a) * i / n)], dx = i === n ? 0 : (q.x - to.p[0]) * k, dy = i === n ? 0 : (q.y - to.p[1]) * k; return { transform: `translate(calc(-50% + ${dx.toFixed(1)}px),calc(-100% + ${dy.toFixed(1)}px))` }; }), 1000, 'cubic-bezier(.5,0,.2,1)', 160);
  move(lit, [{ transform: `scaleY(${(from.p[1] / to.p[1]).toFixed(3)})` }, { transform: 'none' }], 1000, 'cubic-bezier(.5,0,.2,1)', 160);
}
const at_ = 'translate(-50%,-50%)', stopPop = (e, d = 0) => move(e, [{ transform: at_ + ' scale(.6)', opacity: 0 }, { transform: at_, opacity: 1 }], 560, SPRING, d);
// the second dot leaves the first and settles where it belongs
function slideGap(box) { if (!box) return; const [a, b] = box.querySelectorAll('i'), d = a.offsetLeft - b.offsetLeft, u = box.querySelector('u'); u.style.transformOrigin = d < 0 ? 'left' : 'right'; move(b, [{ transform: `translateX(${d}px)` }, { transform: 'none' }], 760, SPRING, 140); move(u, [{ transform: 'scaleX(0)' }, { transform: 'none' }], 420, OUT, 140); }

// ---------------------------------------------------------------- screens
function screen(color, html, still) {
  live++; timers.forEach(clearTimeout); timers = []; if (color !== 'mint!') { env.rain(false); env.wake(false); }
  env.inside(color !== 'home');
  if (!html.includes('id="ck"')) { const d = nowD(); sky(d.getHours() + d.getMinutes() / 60); } const y = still ? scrollY : 0; app.innerHTML = html; scrollTo(0, y); if (!still) enter();
}
const on = (s, f) => { const n = $(s); if (n) n.onclick = f; return n; };
const head = name => `<div class="bar"><b>${name}</b><button class="link" id="x">${T.close}</button></div>`;
let fresh_ = -1;
const top_ = i => `${head(T.t + (practice ? ` · ${T.prac}` : ''))}<div class="steps" aria-hidden="true">${ORDER.map((_, k) => `<i class="${k <= i ? 'on' : ''}${k === i && fresh_ !== i ? ' now' : ''}"></i>`).join('')}</div>`;
const ready = (s, f, ms = 500) => { const b = $(s); b.disabled = true; later(() => { b.disabled = false; }, ms); b.onclick = f; };
const go = i => { lens($(`.stop[data-i="${i}"]`)); [round, plan, focus, pop, closeDay][i](); };
const nextStop = () => state().findIndex(v => !v);

// Where the road bends, in the 400 by 640 drawing. The left and right sides swap for Arabic.
const AT = [[105, 110], [292, 218], [112, 328], [290, 440], [140, 556]];
function home() {
  check(); const st = state(), n = D.run ? 2 : nextStop(), f = AR ? 1 : 0, X = x => f ? 400 - x : x, h = nowD().getHours(), on_ = daysOn();
  const p = AT.map(([x, y]) => [X(x), y]), path = `M${X(200)} -10C${X(60)} 20 ${X(40)} 60 ${p[0]}S${X(330)} 130 ${p[1]}S${X(70)} 260 ${p[2]}S${X(330)} 370 ${p[3]}S${X(90)} 480 ${p[4]}S${X(260)} 640 ${X(300)} 660`.replace(/(\d),(\d)/g, '$1 $2'), here = p[n < 0 ? 4 : n];
  screen('home', `<div class="bar"><h1>${T.hi[h < 5 || h >= 18 ? 2 : h < 12 ? 0 : 1]}</h1><button class="flame" id="fl" aria-label="${T.album}">${FL}<span>${on_ ? env.days(on_) : T.zero}</span></button></div>
  <div class="road"><svg viewBox="0 0 400 640" aria-hidden="true"><defs><clipPath id="rd"><rect id="rl" width="400" height="${here[1]}"/></clipPath></defs><g fill="#070d22"><path opacity=".16" d="M0 160Q100 104 210 154T400 138V640H0z"/><path opacity=".2" d="M0 310Q120 250 230 306T400 280V640H0z"/><path opacity=".26" d="M0 480Q130 420 250 476T400 446V640H0z"/></g><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".17" stroke-width="40" stroke-linecap="round"/><g clip-path="url(#rd)"><path d="${path}" fill="none" stroke="#fff" stroke-opacity=".34" stroke-width="40"/></g><path id="rp" d="${path}" fill="none" stroke="#fff" stroke-opacity=".8" stroke-width="3" stroke-dasharray="2 13" stroke-linecap="round"/></svg>${[[250, 50, 34, 9], [352, 232, 26, 12], [40, 236, 40, 10], [372, 352, 44, 11], [36, 404, 30, 13], [360, 560, 36, 10]].map(([x, y, r, t]) => `<i class="bub" style="left:${X(x) / 4}%;top:${y / 6.4}%;width:${r}px;height:${r}px;animation-duration:${t}s"></i>`).join('')}
  ${p.map(([x, y], i) => `<button class="stop ${st[i] ? 'done' : i === n ? 'next' : ''}" style="left:${x / 4}%;top:${y / 6.4}%;--c:${SC[i]}" data-i="${i}" aria-label="${T.stops[i][0]}${st[i] ? ' ✓' : ''}">${st[i] ? TICK : SI[i]}</button><button class="tag" data-i="${i}" tabindex="-1" style="top:${(y + (i === (n < 0 ? 4 : n) ? 8 : i === (n < 0 ? 4 : n) - 1 ? -15 : 0)) / 6.4}%;${x < 200 ? `left:${(x + 50) / 4}%` : `right:${(450 - x) / 4}%`}">${T.stops[i][0]}<small>${T.stops[i][1]}</small></button>`).join('')}
  <div class="pals" style="left:${here[0] / 4}%;top:${(here[1] - 40) / 6.4}%">${duo(n < 0 ? 100 : 40 + st.filter(Boolean).length * 11)}</div></div>
  <section class="box" id="alb" style="margin-top:18px"><h3>${T.album}</h3><p>${T.albumP}</p>${album()}</section>
  <div class="dock"><button class="btn" id="nx">${n < 0 ? `${T.all}<small>${T.allP}</small>` : D.run ? `<span style="overflow-wrap:anywhere">${esc(D.tasks[D.run.i].n)}</span><small>${T.live}</small>` : `${T.stops[n][0]}<small>${T.step}</small>`}</button></div>`);
  app.querySelectorAll('[data-i]').forEach(b => { b.onclick = () => go(+b.dataset.i); }); on('#nx', () => go(n < 0 ? 4 : n)); const pl = $('.pals').getBoundingClientRect(); if (pl.bottom + 90 > innerHeight - $('.dock').offsetHeight) scrollTo(0, pl.top + scrollY - innerHeight * .3); on('#fl', () => $('#alb').scrollIntoView({ behavior: 'smooth', block: 'center' }));
  const nowAt = { i: n < 0 ? 4 : n, p: here }, stops = app.querySelectorAll('.stop'), tags = app.querySelectorAll('.tag'); if (!met) { move($('.road > svg'), FADE, 700); stops.forEach((e, i) => { stopPop(e, 80 + i * 70); move(tags[i], FADE, 320, OUT, 180 + i * 70); }); } travel(lastAt && lastAt.f === f && lastAt.d === D.d ? lastAt.i === nowAt.i ? nowAt : lastAt : null, nowAt); if (lastAt && lastAt.i !== nowAt.i && st[lastAt.i]) move(stops[lastAt.i], [{ transform: at_ + ' scale(1)' }, { transform: at_ + ' scale(1.16)', offset: .3 }, { transform: at_ }], 520, OUT); met = true; lastAt = { ...nowAt, f, d: D.d };
}
const shutDays = () => Object.keys(H).filter(d => H[d] && H[d].shut).map(Number).sort((a, b) => a - b);
function album() { const s = shutDays(), slots = Math.max(8, Math.ceil((s.length + 2) / 4) * 4); return `<div class="al">${stamp(3)}${Array.from({ length: slots - 1 }, (_, i) => s[i] !== undefined ? stamp(s[i]) : `<div class="no">${i + 2}</div>`).join('')}</div>`; }

// ---------------------------------------------------------------- stop 1: the round
function round() { if (D.round) return roundDone(); practice = false; seed = dayNo(); ORDER = SETS[seed % 5]; play = {}; step(0); }
const slider = (k, v) => { const c = G[k]; return `<div class="num"><span id="v">${show(k, v)}</span></div><p class="c" style="font-weight:600;margin-top:-10px">${T.g[k].u}</p><div><div class="sl"><button id="mi" type="button" aria-label="−">−</button><input id="r" type="range" min="${c.min}" max="${c.max}" step="${c.st}" value="${v}" aria-label="${T.think}"><button id="pl" type="button" aria-label="+">+</button></div>${T.g[k].lo ? `<div class="ends"><span>${T.g[k].lo}</span><span>${T.g[k].hi}</span></div>` : ''}</div>`; };
function wire(k) { const r = $('#r'), v = $('#v'), c = G[k], up = () => { v.textContent = show(k, +r.value); r.setAttribute('aria-valuetext', show(k, +r.value) + ' ' + T.g[k].u); }, by = d => () => { r.value = clamp(+r.value + d * (k === 'time' ? .5 : c.st), c.min, c.max); up(); }; r.oninput = up; $('#mi').onclick = by(-1); $('#pl').onclick = by(1); up(); return () => +(+r.value).toFixed(1); }

function step(i) {
  if (!i) fresh_ = -1;
  if (i >= ORDER.length) return finish();
  const k = ORDER[i], t = T.g[k], c = G[k].c;
  const frame = (h, p, body) => { screen(c, `${top_(i)}<div class="col" style="margin-top:18px">${h ? `<h2>${h}</h2>` : ''}${p ? `<p>${p}</p>` : ''}${body}</div>`); on('#x', home); fresh_ = i; };
  const RN = seeded(seed * 31 + i + 1), end = (g, r) => { play[k] = { g, r }; reveal(i); };
  const predict = then => { frame(t.h, t.p, `<div class="col mid">${slider(k, G[k].d)}</div><button class="btn" id="ok">${T.lock}</button>`); const get = wire(k); on('#ok', () => then(get())); };
  if (k === 'time') {
    frame(t.h, t.p, `<button class="pad" id="pad"><span id="f">${mug('#ffc978', 1, 24)}</span><span class="num" id="n" style="font-size:84px">0</span><span id="m">${t.b}</span></button>`);
    const pad = $('#pad'); let t0 = 0, done = false;
    const hit = e => { if (done) return; const now = performance.now();
      if (!t0) { t0 = now; buzz(20); $('#m').textContent = t.stop; for (const s of [1, 2, 3]) later(() => { $('#n').textContent = s; }, s * 1000); later(() => { $('#n').textContent = '?'; $('#m').textContent = t.hide; $('#f').innerHTML = mug('#ffc978', 0, 10, 'z'); }, 3700); later(() => { done = true; end(10, 20); }, 20000); return; }
      if (now - t0 < 3700) return; done = true; buzz(30); end(10, +((now - t0) / 1000).toFixed(1)); };
    press(pad, hit);
  }
  if (k === 'taps') predict(g => {
    frame('', '', `<button class="pad" id="pad"><span id="f">${mug('#8fd3ff', 1, 24)}</span><span class="num" id="n">0</span><span id="m">${t.b}</span></button>`); const pad = $('#pad'); let n = 0, t0 = 0;
    press(pad, () => { const now = performance.now(); if (t0 && now - t0 > 5000) return; if (!t0) { t0 = now; for (let s = 1; s < 5; s++) later(() => { $('#m').textContent = 5 - s; }, s * 1000); $('#m').textContent = 5; later(() => { buzz(60); end(g, n); }, 5000); } $('#n').textContent = ++n; const f = $('#f .mug'); f.classList.remove('hop'); f.getBoundingClientRect(); f.classList.add('hop'); }, true);
  });
  if (k === 'dots') {
    frame(t.h, t.p, `<div class="pad" style="font-size:18px"><svg viewBox="0 0 120 90" width="180" aria-hidden="true">${[[20, 30], [48, 18], [84, 26], [102, 52], [66, 50], [34, 62], [84, 76], [54, 80]].map(([x, y], j) => `<circle cx="${x}" cy="${y}" r="7" fill="${j % 2 ? '#ffc978' : '#8fd3ff'}"/>`).join('')}</svg></div><button class="btn" id="ok">${t.b}</button>`);
    on('#ok', () => {
      const r = 28 + Math.floor(RN() * 49), P = []; let tries = 0; while (P.length < r && tries++ < 9000) { const x = 5 + RN() * 90, y = 5 + RN() * 110; if (P.every(q => Math.hypot(q[0] - x, q[1] - y) > 7.4)) P.push([x, y]); } const N = P.length;
      frame('', '', `<div class="pad" id="pad"><span class="num">3</span></div>`); const pad = $('#pad'); [2, 1].forEach((v, j) => later(() => { pad.firstChild.textContent = v; }, (j + 1) * 600));
      later(() => { pad.innerHTML = `<svg viewBox="0 0 100 120" style="width:100%;height:100%;max-height:60vh" aria-hidden="true">${P.map(([x, y], j) => `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.900" fill="${j % 2 ? '#ffc978' : '#8fd3ff'}"/>`).join('')}</svg>`; }, 1800);
      later(() => { frame(t.ask, '', `<div class="col mid">${slider(k, G[k].d)}</div><button class="btn" id="ok">${T.lock}</button>`); const get = wire(k); on('#ok', () => end(get(), N)); }, 3700);
    });
  }
  if (k === 'mem') predict(g => {
    const all = shuffle(I.map((_, j) => j), RN), seen = new Set(all.slice(0, 10));
    frame(t.look, '', `<div class="drain"><i></i></div><div class="col mid"><div class="look">${all.slice(0, 10).map(j => `<div>${I[j]}</div>`).join('')}</div></div>`);
    later(() => {
      const grid = shuffle(I.map((_, j) => j), RN), pick = new Set();
      frame(t.pick, t.pn, `<div class="ico" id="grid">${grid.map((j, q) => `<button type="button" data-j="${j}" aria-pressed="false" aria-label="${q + 1}">${I[j]}</button>`).join('')}</div><button class="btn push" id="ok">${t.done}</button>`);
      $('#grid').onclick = e => { const b = e.target.closest('button'); if (!b) return; const j = +b.dataset.j; pick.has(j) ? pick.delete(j) : pick.size < 10 && pick.add(j); b.setAttribute('aria-pressed', pick.has(j)); $('#ok').textContent = t.done + ' (' + pick.size + ')'; };
      on('#ok', () => { let h = 0, w = 0; pick.forEach(j => seen.has(j) ? h++ : w++); end(g, Math.max(0, h - w)); });
    }, 8000);
  });
  if (k === 'react') predict(g => {
    frame('', '', `<button class="pad" id="pad"><span id="f"></span><span id="m"></span><span id="s" style="font-size:17px;font-weight:600"></span></button>`); const pad = $('#pad'), m = $('#m'), s = $('#s'), f = $('#f'), got = []; let st = 'idle', t0 = 0, round = 0;
    const arm = () => { st = 'wait'; const me = ++round; pad.className = 'pad'; f.innerHTML = mug('#ffc978', 1, 0); m.textContent = t.wait; s.textContent = t.left.replace('{x}', 3 - got.length); later(() => { if (me !== round || st !== 'wait') return; pad.className = 'pad go'; f.innerHTML = mug('#ffe2a0', 1, 'o'); m.textContent = t.now; s.textContent = ''; requestAnimationFrame(x => { t0 = x; st = 'go'; }); }, rnd(1300, 3200)); };
    press(pad, e => {
      if (st === 'idle' || st === 'early') return arm();
      if (st === 'wait') { st = 'early'; round++; pad.className = 'pad early'; f.innerHTML = mug('#ffe2a0', 1, -20); m.textContent = t.early; s.textContent = ''; return; }
      if (st === 'go') { const at = e.timeStamp > 1e12 || !e.timeStamp ? performance.now() : e.timeStamp, v = Math.round(clamp(at - t0, 80, 1500)); got.push(v); buzz(20); if (got.length === 3) { st = 'end'; return end(g, got.sort((a, b) => a - b)[1]); } st = 'idle'; pad.className = 'pad'; f.innerHTML = mug('#a9ecd6', 1, 30); m.textContent = t.ok.replace('{x}', v); s.textContent = t.left.replace('{x}', 3 - got.length); }
    }); arm();
  });
}

// one handler for finger, mouse and keyboard
function press(b, f, multi) { b.addEventListener('pointerdown', e => { if (e.button) return; if (!multi && !e.isPrimary) return; e.preventDefault(); f(e); }); b.addEventListener('keydown', e => { if ((e.key === ' ' || e.key === 'Enter') && !e.repeat) { e.preventDefault(); f(e); } }); b.addEventListener('contextmenu', e => e.preventDefault()); }


const line = a => { const p = T.say[a >= 92 ? 'hit' : a >= 72 ? 'near' : a >= 40 ? 'mid' : 'far']; return p[rnd(0, 1)]; };
function track(k, g, r) { const lo = Math.min(g, r), hi = Math.max(g, r), c = G[k], pad = Math.max((hi - lo) * .35, (c.max - c.min) * .12), a = lo - pad, z = hi + pad, at = v => ((v - a) / (z - a) * 100).toFixed(1); return `<div class="gap" aria-hidden="true"><u style="left:${at(lo)}%;width:${(at(hi) - at(lo)).toFixed(1)}%"></u><i style="left:${at(g)}%"></i><i id="slide" style="left:${at(r)}%${g === r ? ';background:#cdbcff' : ''}"></i></div>`; }

function reveal(i) {
  const k = ORDER[i], { g, r } = play[k], a = acc(k, g, r), end = i === ORDER.length - 1;
  screen(G[k].c, `${top_(i)}<div class="col mid"><h2>${line(a)}</h2>${track(k, g, r)}<div class="vs"><div><span>${T.think}</span><b>${show(k, g)}</b><span>${T.g[k].u}</span></div><div><span>${T.real}</span><b>${show(k, r)}</b><span>${T.g[k].u}</span></div></div><p>${T.off}: <b>${show(k, Math.abs(g - r))}</b> ${T.g[k].u}</p></div><button class="btn" id="ok">${end ? T.see : T.next}</button>`);
  on('#x', home); ready('#ok', () => step(i + 1), 300); slideGap($('.gap')); app.querySelectorAll('.vs > div').forEach((e, i) => move(e, RISE, 460, OUT, 90 + i * 90)); if (a >= 92) later(() => { party(); fx('sheet'); buzz([30, 40, 30]); }, 480);
}
function count(n, to) { const me = live, t0 = performance.now(), f = t => { if (me !== live) return; const u = clamp((t - t0) / 600, 0, 1); n.textContent = Math.round(to * (1 - (1 - u) ** 3)); if (u < 1) requestAnimationFrame(f); }; matchMedia('(prefers-reduced-motion:reduce)').matches ? n.textContent = to : requestAnimationFrame(f); }


function finish() { const a = ORDER.map(k => acc(k, play[k].g, play[k].r)), R = { s: Math.round(a.reduce((x, y) => x + y, 0) / a.length), a, k: ORDER }; if (!practice) { D.round = R; keep(); } roundDone(R, true); }
const marks = a => a.map(v => v >= 85 ? '🟣' : v >= 50 ? '🔵' : '🔴').join('');
function roundDone(R = D.round, fresh) {
  const n = nextStop(), [, rank] = [85, 70, 50, 0].map(m => [m, T.rank[m]]).find(([m]) => R.s >= m);
  screen('sun', `${head(practice ? T.prac : T.rres)}<div class="col mid" style="gap:14px"><div style="max-width:380px;width:100%;margin:0 auto">${duo(R.s, { label: R.s + '%' })}</div><div class="num"><span id="big">${fresh ? 0 : R.s}</span>%</div><h2 class="c">${rank}</h2><p class="c">${T.fresh}</p></div><div class="col" style="flex:none;gap:10px;margin-top:16px">${handOver(n)}<button class="btn two" id="sh">${T.shareR}</button><button class="link" id="ag">${T.again}</button></div>`);
  if (fresh) { count($('#big'), R.s); later(party, 520); } on('#x', home); wireNext(n); on('#ag', () => { practice = true; seed = rnd(1, 1e6); ORDER = shuffle(Object.keys(G), Math.random).slice(0, 3); play = {}; step(0); });
  on('#sh', () => env.share(T.sh.replace('{m}', marks(R.a)).replace('{s}', R.s)));
}
// every stop ends by handing over to the next one
const handOver = n => n < 0 ? `<button class="btn" id="hn">${T.back}</button>` : `<button class="btn" id="hn">${T.stops[n][0]}<small style="display:block;font-weight:400;font-size:15px;opacity:.85">${T.step}</small></button>`;
const wireNext = n => on('#hn', () => n < 0 ? home() : go(n));

// ---------------------------------------------------------------- stop 2: the plan
let pickMin = 25;
function plan(focusIn, still) {
  check(); const full = D.tasks.length >= 5, open = D.tasks.some(t => !t.ms);
  screen('rose', `${head(T.stops[1][0])}<div class="col" style="margin-top:12px"><h1>${T.plan}</h1><p>${T.planP}</p>${full ? '' : `<form class="box" id="fm"><input class="field" id="tn" maxlength="60" autocomplete="off" placeholder="${T.ph}" aria-label="${T.plan}"><label id="ml">${T.mins}</label><div class="mins" role="group" aria-labelledby="ml">${[10, 15, 25, 45, 60, 90].map(m => `<button type="button" data-m="${m}" aria-pressed="${m === pickMin}">${m}</button>`).join('')}</div><button class="btn">${T.add}</button></form>`}${D.tasks.length ? `<section class="box" style="gap:0">${D.tasks.map((t, i) => `<div class="task"><div><b>${esc(t.n)}</b><p class="sm">${t.g} ${T.m}${t.ms ? ' ✓' : ''}</p></div>${t.ms ? '<span></span>' : `<button class="del" data-x="${i}" aria-label="${T.del}: ${esc(t.n)}">×</button>`}</div>`).join('')}</section>` : ''}</div>${D.tasks.length ? `<div class="push" style="margin-top:18px"><button class="btn" id="ok">${open ? T.goF : T.back}</button></div>` : ''}`, still);
  on('#x', home); on('#ok', () => open ? focus() : home());
  app.querySelectorAll('[data-m]').forEach(b => { b.onclick = () => { pickMin = +b.dataset.m; app.querySelectorAll('[data-m]').forEach(q => q.setAttribute('aria-pressed', q === b)); }; });
  app.querySelectorAll('[data-x]').forEach(b => { b.onclick = () => { const i = +b.dataset.x; if (D.run) { if (D.run.i === i) D.run = null; else if (D.run.i > i) D.run.i--; } D.tasks.splice(i, 1); keep(); const rows = [...app.querySelectorAll('.task')], h = rows[i].offsetHeight; plan(false, true); [...app.querySelectorAll('.task')].slice(i).forEach(e => move(e, [{ transform: `translateY(${h}px)` }, { transform: 'none' }], 380, SPRING)); }; });
  if ($('#fm')) $('#fm').onsubmit = e => { e.preventDefault(); const n = $('#tn').value.trim(); if (!n) return $('#tn').focus(); D.tasks.push({ n: n.slice(0, 60), g: pickMin, ms: 0 }); keep(); fx('tick', .7); plan(true, true); move([...app.querySelectorAll('.task')].pop(), [{ opacity: 0, transform: 'translateY(-12px) scale(.98)' }, { opacity: 1, transform: 'none' }], 420, SPRING); };
  if (focusIn && $('#tn') && !matchMedia('(pointer:coarse)').matches) $('#tn').focus();
}

// ---------------------------------------------------------------- stop 3: one task on its time
function focus() {
  check(); if (D.run) return running(); const open = D.tasks.map((t, i) => [t, i]).filter(([t]) => !t.ms);
  if (open.length === 1) return begin(open[0][1]);
  screen('lilac', `${head(T.stops[2][0])}<div class="col" style="margin-top:12px"><h1>${T.pick}</h1>${open.length ? `<section class="box" style="gap:0">${open.map(([t, i]) => `<div class="task"><div><b>${esc(t.n)}</b><p class="sm">${t.g} ${T.m}</p></div><button data-b="${i}">${T.goF}</button></div>`).join('')}</section>` : `<div class="mid col"><div class="c">${mug('#8fd3ff', 1, 10)}</div><p class="c">${T.none}</p></div><button class="btn" id="ok">${T.toPlan}</button>`}</div>`);
  on('#x', home); on('#ok', () => plan(true)); app.querySelectorAll('[data-b]').forEach(b => { b.onclick = () => begin(+b.dataset.b); });
}
const begin = i => { D.run = { i, ms: 0, t0: Date.now() }; env.unlock(); keep(); running(); };
const spent = () => D.run.ms + (D.run.t0 ? Math.max(0, Date.now() - D.run.t0) : 0);
const clock = ms => { const s = Math.floor(ms / 1000), h = Math.floor(s / 3600), p = n => String(n).padStart(2, '0'); return (h ? h + ':' + p(Math.floor(s / 60) % 60) : p(Math.floor(s / 60))) + ':' + p(s % 60); };
function running() {
  const t = D.tasks[D.run.i], all = t.g * 60000;
  screen('mint!', `${head(T.stops[2][0])}<div class="col mid" style="gap:14px"><h2 class="c" style="overflow-wrap:anywhere">${esc(t.n)}</h2><div class="num" id="ck" role="timer" style="font-weight:500;font-size:clamp(72px,24vw,120px)"></div><p class="c" id="lf" style="font-weight:600"></p></div>
  <div class="col" style="flex:none;gap:10px;margin-top:14px"><button class="btn" id="dn">${T.done}</button><div style="display:flex;gap:10px"><button class="btn two" id="ps"></button><button class="btn two" id="rn" aria-pressed="false">${T.rain}</button></div></div>`); env.wake(true);
  const put = (q, v) => { const e = $(q); if (e.textContent !== v) e.textContent = v; }, draw = () => { const s = spent(), over = s > all; put('#ck', clock(over ? s - all : Math.ceil((all - s) / 1000) * 1000)); put('#lf', over ? T.over : T.left); sky(6 + 12.4 * Math.min(1, s / all)); put('#ps', D.run.t0 ? T.pause : T.resume); if (over && !D.run.rang) { D.run.rang = 1; keep(); if (s - all < 60000) { env.beep(); buzz([200, 100, 200]); } } }, tick = () => { draw(); later(tick, 250); }; tick();
  const fold = () => { D.run.ms = spent(); if (D.run.t0) D.run.t0 = Date.now(); };
  on('#ps', () => { fold(); D.run.t0 = D.run.t0 ? 0 : Date.now(); keep(); draw(); });
  on('#rn', e => { const v = e.currentTarget.getAttribute('aria-pressed') !== 'true'; e.currentTarget.setAttribute('aria-pressed', v); e.currentTarget.style.background = v ? '#8fd3ff' : ''; e.currentTarget.style.color = v ? '#12203a' : ''; env.rain(v); });
  on('#x', home); on('#dn', () => { t.ms = Math.max(1000, spent()); D.run = null; keep(); focusDone(t); });
}
const mins = ms => Math.max(1, Math.round(ms / 60000));
function gapBar(g, r) { const hi = Math.max(g, r) * 1.15, at = v => (v / hi * 100).toFixed(1); return `<div class="gap" aria-hidden="true"><u style="left:${at(Math.min(g, r))}%;width:${(at(Math.max(g, r)) - at(Math.min(g, r))).toFixed(1)}%"></u><i style="left:${at(g)}%"></i><i style="left:${at(r)}%;${g === r ? 'background:#cdbcff' : ''}"></i></div>`; }
function focusDone(t) {
  const r = mins(t.ms), more = D.tasks.some(q => !q.ms);
  screen('mint', `${head(T.stops[2][0])}<div class="col mid" style="gap:14px"><h1 class="c">${T.did}</h1><div class="c">${mug('#8fd3ff', 1, 30, 'hop')}</div><p class="tell c">${T.said.replace('{g}', t.g).replace('{r}', r)}</p>${gapBar(t.g, r)}</div><div class="col" style="flex:none;gap:10px;margin-top:14px"><button class="btn" id="br">${T.brk}</button>${more ? `<button class="btn two" id="mo">${T.more}</button>` : ''}<button class="link" id="hm">${T.back}</button></div>`);
  slideGap($('.gap')); later(() => { party(); fx('sheet'); }, 260); on('#x', home); on('#hm', home); on('#br', pop); on('#mo', focus);
}

// ---------------------------------------------------------------- stop 4: a minute off
function pop() {
  check(); const N = 42; let left = N;
  screen('sky', `${head(T.stops[3][0])}<div class="col mid" style="gap:14px"><h2 id="ph">${T.pop}</h2><p id="pp">${T.popP}</p><div class="wrapb" id="bw">${Array.from({ length: N }, (_, i) => `<button type="button" aria-label="${i + 1}"${i % 6 ? '' : ` style="grid-column-start:${i / 6 % 2 + 1}"`}></button>`).join('')}</div></div><div class="col" id="aft" style="flex:none;gap:10px;margin-top:14px;min-height:130px"></div>`);
  const hit = b => { if (!b || b.parentNode !== bw || b.classList.contains('p')) return; b.classList.add('p'); left--; fx('pop'); buzz(8); if (left) return; D.pop++; keep(); party(); fx('sheet'); $('#ph').textContent = T.clean; $('#pp').textContent = ''; const n = nextStop(); $('#aft').innerHTML = handOver(n) + `<button class="link" id="an">${T.another}</button>`; const h = $('#hn'); h.disabled = true; later(() => { h.disabled = false; }, 400); wireNext(n); on('#an', pop); [...$('#aft').children].forEach((e, i) => move(e, RISE, 440, OUT, 180 + i * 60)); };
  const bw = $('#bw'), cells = [...bw.children], fingers = new Map(); let spots = [];
  const measure = () => { spots = cells.map(b => { const r = b.getBoundingClientRect(); return [r.left + r.width / 2, r.top + r.height / 2, r.width * .62]; }); };
  // the nearest point of the finger's last stretch to each bubble decides, so nothing is skipped however fast it moves
  const sweep = (ax, ay, bx, by) => { const dx = bx - ax, dy = by - ay, l = dx * dx + dy * dy; spots.forEach(([x, y, r], i) => { if (cells[i].classList.contains('p')) return; const u = l ? clamp(((x - ax) * dx + (y - ay) * dy) / l, 0, 1) : 0; if (Math.hypot(ax + u * dx - x, ay + u * dy - y) <= r) hit(cells[i]); }); };
  bw.addEventListener('pointerdown', e => { if (e.button) return; e.preventDefault(); measure(); try { bw.setPointerCapture(e.pointerId); } catch {} fingers.set(e.pointerId, [e.clientX, e.clientY]); sweep(e.clientX, e.clientY, e.clientX, e.clientY); });
  bw.addEventListener('pointermove', e => { const o = fingers.get(e.pointerId); if (!o) return; sweep(o[0], o[1], e.clientX, e.clientY); fingers.set(e.pointerId, [e.clientX, e.clientY]); });
  for (const k of ['pointerup', 'pointercancel']) bw.addEventListener(k, e => { const o = fingers.get(e.pointerId); if (o && k === 'pointerup') sweep(o[0], o[1], e.clientX, e.clientY); fingers.delete(e.pointerId); });
  for (const k of ['touchstart', 'touchmove']) bw.addEventListener(k, e => { if (e.cancelable) e.preventDefault(); }, { passive: false });
  bw.oncontextmenu = e => e.preventDefault(); bw.onclick = e => hit(e.target); on('#x', home);
}

// ---------------------------------------------------------------- stop 5: the reveal and the stamp
const tally = () => { const d = D.tasks.filter(t => t.ms); return [d, d.reduce((s, t) => s + t.g, 0), d.reduce((s, t) => s + mins(t.ms), 0)]; };
function closeDay() {
  check(); if (D.shut) return stampShow(); const [d, g, r] = tally();
  screen('lilac', `${head(T.stops[4][0])}<div class="col" style="margin-top:12px"><h1>${T.end}</h1><section class="box">${d.length ? `<div class="key"><span>${T.think}</span><span>${T.real}</span></div><ul class="rows">${d.map(t => `<li><span style="overflow-wrap:anywhere">${esc(t.n)}</span><b>${t.g}</b><b>${mins(t.ms)}</b></li>`).join('')}${d.length > 1 ? `<li><span><strong>${T.total}</strong></span><b>${g}</b><b>${r}</b></li>` : ''}</ul>${gapBar(g, r)}` : `<div class="c">${mug('#ffc978', 0, 14)}</div><p class="c">${T.nothing}</p>`}${D.round ? `<p>${T.stops[0][0]} <b><bdi>${D.round.s}%</bdi></b></p>` : ''}</section><section class="box"><label for="ln">${T.lineL}</label><input class="field" id="ln" maxlength="80" autocomplete="off" placeholder="${T.lineP}"><p class="sm">${T.lineN}</p></section></div><button class="btn" id="ok" style="margin-top:18px">${T.shut}</button>`);
  slideGap($('.gap')); $('#ln').value = D.line; $('#ln').oninput = e => { D.line = e.target.value.slice(0, 80); save('Day', D); }; on('#x', home); on('#ok', () => { D.shut = 1; keep(); env.diary(D.line.trim()); stampShow(true); });
}
function stampShow(fresh) {
  const n = daysOn(), t = dayNo(), w = Array.from({ length: 7 }, (_, i) => H[t - 6 + i]);
  screen('rose', `${head(T.stamp)}<div class="col mid" style="gap:18px"><div class="big">${stamp(t)}</div>${D.line.trim() ? `<p class="tell c" style="overflow-wrap:anywhere">${esc(D.line.trim())}</p>` : ''}<h2 class="c">${T.keep.replace('{x}', env.days(n))}</h2><div class="week" aria-hidden="true">${w.map(v => `<i class="${v ? 'on' : ''}">${v ? TICK : ''}</i>`).join('')}</div><p class="c sm">${T.rest}</p></div><div class="col" style="flex:none;gap:10px;margin-top:14px"><button class="btn" id="cd">${T.card}</button><button class="btn two" id="hm">${T.back}</button></div>`);
  const big = $('.big');
  if (fresh) {
    move(big, [{ opacity: 0, transform: 'translateY(-34px) scale(1.2) rotate(-5deg)' }, { opacity: 1, offset: .5 }, { opacity: 1, transform: 'none' }], 340, 'cubic-bezier(.5,0,.9,.6)');
    later(() => { fx('tick', .1); buzz(40); move(big, [{ transform: 'scale(1)' }, { transform: 'scale(.955)', offset: .22 }, { transform: 'none' }], 520, OUT); const v = document.createElement('i'); v.className = 'wave'; big.append(v); const a = move(v, [{ opacity: .9, transform: 'none' }, { opacity: 0, transform: 'scale(1.3,1.22)' }], 700); if (a) a.onfinish = () => v.remove(); else v.remove(); party(); }, calmQ.matches ? 0 : 340);
  } else move(big, [{ opacity: 0, transform: 'translateY(18px) scale(.94)' }, { opacity: 1, transform: 'none' }], 620, SPRING);
  move([...app.querySelectorAll('.week .on')].pop(), [{ transform: 'scale(0)' }, { transform: 'none' }], 560, SPRING, fresh ? 520 : 260); on('#x', home); on('#hm', home); on('#cd', card);
}
async function card() {
  const b = $('#cd'); b.disabled = true; try { await document.fonts.load('600 80px Readex', T.stamp); } catch {}
  const c = document.createElement('canvas'); c.width = 1080; c.height = 1920; const x = c.getContext('2d'), F = (w, z) => { x.font = `${w} ${z}px Readex,Tahoma,sans-serif`; }; { const s = document.createElement('canvas'); Object.defineProperties(s, { clientWidth: { value: 540 }, clientHeight: { value: 960 } }); env.sky(s, nowD().getHours() + nowD().getMinutes() / 60); x.drawImage(s, 0, 0, 1080, 1920); } x.fillStyle = '#fff'; x.textAlign = 'center'; x.direction = AR ? 'rtl' : 'ltr'; F(700, 92); x.fillText(T.stamp, 540, 230);
  try { const im = new Image(); im.src = 'data:image/svg+xml,' + encodeURIComponent(stamp(dayNo()).replace('<svg ', '<svg xmlns="http://www.w3.org/2000/svg" width="660" height="880" ')); await im.decode(); x.save(); x.translate(540, 760); x.rotate(-.045); x.shadowColor = '#12203a55'; x.shadowBlur = 40; x.shadowOffsetY = 18; x.drawImage(im, -330, -440, 660, 880); x.restore(); } catch {}
  let z = 100; const tx = T.keep.replace('{x}', env.days(daysOn())); do F(700, z); while (x.measureText(tx).width > 940 && (z -= 4) > 40); x.fillText(tx, 540, 1390); if (D.round) { F(600, 60); x.fillText(`${T.stops[0][0]} \u2068${D.round.s}%\u2069`, 540, 1490); }
  x.fillStyle = '#fff'; x.beginPath(); x.roundRect ? x.roundRect(150, 1580, 780, 136, 36) : x.rect(150, 1580, 780, 136); x.fill(); x.fillStyle = '#12203a'; x.direction = 'ltr'; F(700, 60); x.fillText('mind-egypt.com', 540, 1669); b.disabled = false;
  const url = c.toDataURL('image/jpeg', .93); try { const w = new Image(); w.src = url; await w.decode(); } catch {} if (!b.isConnected) return; let pic = null; try { const raw = await new Promise(r => c.toBlob(r, 'image/jpeg', .93)); pic = { files: [new File([raw], 'mind.jpg', { type: 'image/jpeg' })], text: T.stamp + ': ' + tx + '\n' + env.url }; if (!navigator.canShare || !navigator.canShare(pic)) pic = null; } catch { pic = null; } if (!b.isConnected) return; open_(`<img width="1080" height="1920" alt="${T.stamp}" src="${url}">${pic ? `<button class="btn" id="sp">${T.send}</button>` : ''}<p class="sm">${T.hold}</p><button class="btn" id="cl" style="color:#fff">${T.cl}</button>`); on('#sp', async () => { try { await navigator.share(pic); } catch {} });
}
let sheetN = 0;
function open_(html) {
  const me = ++sheetN, back = root.activeElement; sheet.getAnimations && sheet.getAnimations().forEach(a => a.cancel()); sheet.style.pointerEvents = ''; sheet.innerHTML = html; sheet.hidden = false; const body = sheet.firstElementChild, pic = body.tagName === 'IMG';
  move(sheet, FADE, 240); move(body, [{ opacity: pic ? 0 : 1, transform: pic ? 'scale(.94)' : 'translateY(48px)' }, { opacity: 1, transform: 'none' }], 520, SPRING);
  let gone = false; const shut = () => { if (gone) return; gone = true; if (back && back.isConnected) back.focus({ preventScroll: true }); const end = () => { if (me === sheetN) { sheet.hidden = true; sheet.innerHTML = ''; sheet.style.pointerEvents = ''; } }; sheet.style.pointerEvents = 'none'; let a = null; try { a = calmQ.matches ? null : sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 170, easing: 'ease-out', fill: 'forwards' }); } catch {} if (a) { a.onfinish = () => { end(); a.cancel(); }; } else end(); };
  on('#cl', shut); sheet.onclick = e => { if (e.target === sheet) shut(); }; sheet.onkeydown = e => { if (e.key === 'Escape') shut(); }; $('#cl').focus({ preventScroll: true }); return shut;
}

const again = () => { const d = D && D.d; if (d && d !== dayNo() && $('#nx')) home(); }; addEventListener('pageshow', again); setInterval(again, 5000);
check(); home(); return home;
};
