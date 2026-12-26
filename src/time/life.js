// Moving between tools keeps the site open and swaps only the page inside it. Everything a page starts (clocks, listeners,
// workers, sounds) is written down here, so it can all be stopped when the page is left, just as a real page load would do.
const LIFE = { RawAC: window.AudioContext || window.webkitAudioContext, ask: null, keep: {}, on: [], ticks: new Set(), waits: new Set(), frames: new Set(), ears: [], workers: [], players: [], acs: [] };
{
  const W = window, add = (o, list) => { const base = o.addEventListener; o.addEventListener = function (k, f, x) { LIFE.ears.push([o, k, f, x]); return base.call(o, k, f, x); }; };
  LIFE.listen = W.addEventListener.bind(W); LIFE.hear = document.addEventListener.bind(document); add(W); add(document);
  const si = W.setInterval.bind(W), st = W.setTimeout.bind(W), rf = W.requestAnimationFrame.bind(W); LIFE.wait = st;
  W.setInterval = (f, ms, ...a) => { const id = si(f, ms, ...a); LIFE.ticks.add(id); return id; };
  W.setTimeout = (f, ms, ...a) => { const id = st((...b) => { LIFE.waits.delete(id); f(...b); }, ms, ...a); LIFE.waits.add(id); return id; };
  W.requestAnimationFrame = f => { const id = rf(t => { LIFE.frames.delete(id); f(t); }); LIFE.frames.add(id); return id; };
  const note = (name, list) => { const C = W[name]; if (!C) return; const N = function (...a) { const o = new C(...a); list.push(o); return o; }; N.prototype = C.prototype; W[name] = N; };
  LIFE.Worker = W.Worker; note('Worker', LIFE.workers); note('Audio', LIFE.players); note('AudioContext', LIFE.acs); note('webkitAudioContext', LIFE.acs);
}
LIFE.end = () => {
  for (const f of LIFE.on.splice(0)) try { f(); } catch {}
  LIFE.ticks.forEach(clearInterval); LIFE.waits.forEach(clearTimeout); LIFE.frames.forEach(cancelAnimationFrame); LIFE.ticks.clear(); LIFE.waits.clear(); LIFE.frames.clear();
  for (const [o, k, f, x] of LIFE.ears.splice(0)) o.removeEventListener(k, f, x);
  for (const w of LIFE.workers.splice(0)) w.terminate();
  for (const a of LIFE.players.splice(0)) { a.pause(); a.onended = a.onplaying = a.onerror = null; a.play = () => new Promise(() => {}); a.removeAttribute('src'); a.load(); }
  for (const c of LIFE.acs.splice(0)) if (c.state !== 'closed') c.close().catch(() => {});
  const m = navigator.mediaSession; if (m) try { m.metadata = null; for (const k of ['play', 'pause', 'stop']) m.setActionHandler(k, null); } catch {}
  if (document.fullscreenElement) document.exitFullscreen().catch(() => {});
  document.documentElement.classList.remove('noscroll', 'typing', 'ingame', 'ontrip', 'tripin');
};
