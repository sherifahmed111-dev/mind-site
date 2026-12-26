// Phones freeze a page's code when the screen locks, but they keep playing audio. So a running timer is turned into one audio
// track, made on the phone without a network: silence up to the moment, then the alarm. The phone's own player does the waiting.
const lockKey = document.body.dataset.page, canLock = () => opt['lock_' + lockKey] !== false && !!$('#lock');
const Track = (() => {
  // Two copies of each clip: the better one while the last alarm is within two hours, the light one for a whole night.
  const K = LIFE.keep.snd = LIFE.keep.snd || {}; let a, base = 0, url = '', want = null, blocked = false, moved = 0;
  const load = async (q, bytes) => { const o = { bytes, clips: {}, size: {} }; await Promise.all([...ALARMS, 'tick', 'none'].map(async k => { const r = await fetch(`/assets/t/snd/${q}-${k}.mp3`); if (!r.ok) throw 0; const b = await r.arrayBuffer(); o.clips[k] = b; o.size[k] = b.byteLength / bytes; })); const one = new Uint8Array(o.clips.none), m = new Uint8Array(bytes * 1000); for (let i = 0; i < 1000; i++) m.set(one, i * bytes); o.minute = new Blob([m]); K[q] = o; };
  const ready = K.ready = K.ready || Promise.all([load('lo', 72), load('hi', 144).catch(() => {})]);
  ready.then(() => { if (want) play(); }, () => { K.ready = null; });
  const silence = (o, n) => [...Array(Math.floor(n / 1000)).fill(o.minute), o.minute.slice(0, n % 1000 * o.bytes)];
  function state() { const n = $('#lockState'); if (!n) return; const on = !!want; n.hidden = !on; say(n, blocked ? S.lockTap : S.lockOn); }
  function play() {
    if (!K.lo || !want) return; const now = Date.now(), ev = want.events.map(e => ({ ...e, at: e.at - now })).filter(e => e.at > -200 && e.at < 432e5).map(e => ({ ...e, at: Math.max(0, e.at) })); if (!ev.length) return stop();
    const o = K.hi && Math.max(...ev.map(e => e.at)) < 72e5 ? K.hi : K.lo, parts = trackPlan(ev, o.size).flatMap(([k, n]) => k === 'none' ? silence(o, n) : [n === o.size[k] ? o.clips[k] : o.clips[k].slice(0, n * o.bytes)]);
    if (!a) { a = new Audio(); a.preload = 'auto'; a.onended = () => { want = null; state(); }; a.onplaying = () => { blocked = false; sync(); state(); }; }
    const old = url; url = URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' })); a.src = url; a.muted = false; a.volume = opt.vol / 100; base = now; if (old) URL.revokeObjectURL(old);
    a.play().then(() => { blocked = false; media(); state(); }, e => { if (e.name !== 'AbortError') { if (e.name === 'NotAllowedError') { blocked = true; state(); } else stop(); } });
  }
  // The clock is the truth: after a call or a pause, move the track to where it should be.
  // At most one correction every two seconds: a slow phone answers each jump late, and would otherwise chase the clock forever.
  function sync() { const at = (Date.now() - base) / 1000; if (a && want && Math.abs(a.currentTime - at) > .35 && at < (a.duration || 1e9) && Date.now() - moved > 2000) { moved = Date.now(); a.currentTime = at; } }
  function media() { const m = navigator.mediaSession; if (!m || !want) return; try { m.metadata = new MediaMetadata({ title: want.title, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, want.onPause || null); m.setActionHandler('play', want.onPlay || (() => { a.play(); })); } catch {} }
  function stop() {
    want = null; blocked = false; const gone = a; if (a) { a.muted = true; a.pause(); a.removeAttribute('src'); a.load(); }
    // some phones finish a jump or a start after being told to stop, so make sure
    for (const ms of [120, 700]) setTimeout(() => { if (gone && !want && !gone.paused) gone.pause(); }, ms);
    if (url) URL.revokeObjectURL(url); url = ''; state(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && want && a) { sync(); if (a.paused && !a.ended) a.play().catch(() => {}); } });
  addEventListener('click', () => {
    if (blocked) return play();
    // a short reminder (a note, a countdown, a break) goes quiet at the next tap anywhere
    if (want) { const now = Date.now(), on = want.events.filter(e => e.times > 1 && e.times < RING && e.at < now && now < e.at + e.times * PHRASE); if (on.length) { want.events = want.events.filter(e => e.at > now); want.events.length ? play() : stop(); } } else if (!ringT) quiet_();
  });
  return {
    get armed() { return !!want; },
    get playing() { return !!want && !!a && !a.paused && !blocked; },
    arm(events, title, onPause, onPlay) { if (!canLock() || mute() || !events.length) return stop(); want = { events, title, onPause, onPlay }; play(); state(); },
    level() { if (a) a.volume = opt.vol / 100; },
    stop
  };
})();
// For pages without a start button: arm now, when the option changes, and again once a far-off event is within 12 hours.
const keepArmed = arm => { arm(); addEventListener('lockchange', arm); setInterval(() => { if (!Track.armed) arm(); }, 60000); };
const RING = 20; // the alarm repeats for about a minute
const rangLocked = end => canLock() && Date.now() - end > 65000; // it already rang while the screen was locked
