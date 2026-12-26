// Phones freeze a page's code when the screen locks, but they keep playing audio. So a running timer is turned into one audio
// track, made on the phone without a network: silence up to the moment, then the alarm. The phone's own player does the waiting.
const lockKey = document.body.dataset.page, canLock = () => opt['lock_' + lockKey] !== false && !!$('#lock');
const Track = (() => {
  const { clips, size } = LIFE.keep.snd = LIFE.keep.snd || { clips: {}, size: {} }, K = LIFE.keep.snd; let a, base = 0, url = '', want = null, blocked = false, minute = K.minute;
  const ready = K.ready = K.ready || Promise.all(['s1', 's2', 's3', 's4', 'tick', 'none'].map(async k => { const b = await (await fetch('/assets/t/snd/' + k + '.mp3')).arrayBuffer(); clips[k] = b; size[k] = b.byteLength / 72; })).then(() => { const one = new Uint8Array(clips.none), m = new Uint8Array(72 * 1000); for (let i = 0; i < 1000; i++) m.set(one, i * 72); K.minute = new Blob([m]); });
  ready.then(() => { minute = K.minute; if (want) play(); }, () => { K.ready = null; });
  const silence = n => [...Array(Math.floor(n / 1000)).fill(minute), minute.slice(0, n % 1000 * 72)];
  function state() { const n = $('#lockState'); if (!n) return; const on = !!want; n.hidden = !on; say(n, blocked ? S.lockTap : S.lockOn); }
  function play() {
    if (!minute || !want) return; const now = Date.now(), ev = want.events.map(e => ({ ...e, at: e.at - now })).filter(e => e.at > -200 && e.at < 432e5).map(e => ({ ...e, at: Math.max(0, e.at) })); if (!ev.length) return stop();
    const parts = trackPlan(ev, size).flatMap(([k, n]) => k === 'none' ? silence(n) : [n === size[k] ? clips[k] : clips[k].slice(0, n * 72)]);
    if (!a) { a = new Audio(); a.preload = 'auto'; a.onended = () => { want = null; state(); }; a.onplaying = () => { blocked = false; sync(); state(); }; }
    const old = url; url = URL.createObjectURL(new Blob(parts, { type: 'audio/mpeg' })); a.src = url; a.volume = opt.vol / 100; base = now; if (old) URL.revokeObjectURL(old);
    a.play().then(() => { blocked = false; media(); state(); }, e => { if (e.name !== 'AbortError') { if (e.name === 'NotAllowedError') { blocked = true; state(); } else stop(); } });
  }
  // The clock is the truth: after a call or a pause, move the track to where it should be.
  function sync() { const at = (Date.now() - base) / 1000; if (a && want && Math.abs(a.currentTime - at) > .35 && at < (a.duration || 1e9)) a.currentTime = at; }
  function media() { const m = navigator.mediaSession; if (!m || !want) return; try { m.metadata = new MediaMetadata({ title: want.title, artist: 'Mind', artwork: [{ src: '/assets/t/icon-512.png', sizes: '512x512', type: 'image/png' }] }); for (const k of ['pause', 'stop']) m.setActionHandler(k, want.onPause || null); m.setActionHandler('play', want.onPlay || (() => { a.play(); })); } catch {} }
  function stop() { want = null; blocked = false; if (a) { a.pause(); a.removeAttribute('src'); a.load(); } if (url) URL.revokeObjectURL(url); url = ''; state(); }
  document.addEventListener('visibilitychange', () => { if (!document.hidden && want && a) { sync(); if (a.paused && !a.ended) a.play().catch(() => {}); } });
  addEventListener('click', () => { if (blocked) play(); });
  return {
    get armed() { return !!want; },
    get playing() { return !!want && !!a && !a.paused && !blocked; },
    arm(events, title, onPause, onPlay) { if (!canLock() || opt.vol <= 0 || !events.length) return stop(); want = { events, title, onPause, onPlay }; play(); state(); },
    stop
  };
})();
// For pages without a start button: arm now, when the option changes, and again once a far-off event is within 12 hours.
const keepArmed = arm => { arm(); addEventListener('lockchange', arm); setInterval(() => { if (!Track.armed) arm(); }, 60000); };
const RING = 40; // the alarm repeats for about a minute
const rangLocked = end => canLock() && Date.now() - end > 65000; // it already rang while the screen was locked
