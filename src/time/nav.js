// ---- moving between pages without loading the site again
BOOT();
{
  const root = document.documentElement, VERS = (document.querySelector('script[src*="/app.js"]') || {}).src, saved = new Map(), clean = p => p.split('#')[0]; let at = location.pathname, job = 0, soft = false;
  const known = p => /^\/([a-z]{2}\/)?([a-z-]+\/)?$/.test(p);
  // the page's text, from the phone if it is there; asked for as soon as a finger touches the link
  const text = p => { let t = saved.get(p); if (!t) { t = fetch(p).then(r => { if (!r.ok || r.redirected) throw 0; return r.text(); }); saved.set(p, t); t.catch(() => saved.delete(p)); } return t; };
  const linkOf = e => { const a = e.target.closest && e.target.closest('a[href]'); if (!a || a.target || a.hasAttribute('download') || a.origin !== location.origin || a.hreflang || !known(a.pathname) || a.getAttribute('href')[0] === '#') return null; return a; };
  async function go(url, back) {
    const u = new URL(url, location.href), id = ++job; let doc;
    try { doc = new DOMParser().parseFromString(await text(u.pathname), 'text/html'); } catch { location.href = url; return; }
    if (id !== job) return;
    const next = doc.querySelector('script[src*="/app.js"]');
    if (!next || !doc.body.dataset.page || doc.documentElement.lang !== root.lang || new URL(next.getAttribute('src'), location.href).href !== VERS) { location.href = url; return; }
    LIFE.end();
    if (!back) { const s = history.state || {}; if (s.sheet) history.replaceState(null, '', u.href); else { history.replaceState({ ...s, y: scrollY }, ''); history.pushState(null, '', u.href); } }
    if (!soft) { soft = true; history.scrollRestoration = 'manual'; }
    at = u.pathname; const HEAD = 'meta[name=description],link[rel=canonical],link[rel=alternate],meta[property],script[type="application/ld+json"]';
    document.title = doc.title; document.head.querySelectorAll(HEAD).forEach(n => n.remove()); document.head.append(...doc.head.querySelectorAll(HEAD));
    document.body.dataset.page = doc.body.dataset.page; document.body.replaceChildren(...doc.body.childNodes);
    scrollTo(0, back && history.state && history.state.y || 0);
    try { BOOT(); } catch (e) { console.error(e); location.reload(); return; }
    if (back && history.state && history.state.y) scrollTo(0, history.state.y);
    const h = document.querySelector('h1'); if (h) { h.tabIndex = -1; h.focus({ preventScroll: true }); }
    if (!back && !matchMedia('(prefers-reduced-motion:reduce)').matches) { const ease = 'cubic-bezier(.22,1,.36,1)', st = document.querySelector('.stage>.wrap'), m = document.querySelector('main'); if (st && st.animate) st.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'none' }], { duration: 240, easing: ease }); if (m && m.animate) m.animate([{ opacity: 0, transform: 'translateY(16px)' }, { opacity: 1, transform: 'none' }], { duration: 300, easing: ease }); }
  }
  LIFE.go = go;
  for (const k of ['pointerdown', 'mouseover', 'focusin']) LIFE.hear(k, e => { const a = linkOf(e); if (a && a.pathname !== at) text(a.pathname).catch(() => {}); }, { passive: true });
  LIFE.hear('click', e => {
    if (e.defaultPrevented || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return; const a = linkOf(e); if (!a) return;
    if (a.pathname === at) { if (!a.hash) { e.preventDefault(); if (history.state && history.state.sheet) history.back(); scrollTo({ top: 0, behavior: 'smooth' }); } return; }
    e.preventDefault(); go(a.href);
  });
  LIFE.listen('popstate', () => { if (location.pathname !== at) go(location.href, true); });
  LIFE.listen('pagehide', () => { if (soft) history.scrollRestoration = 'auto'; }); LIFE.listen('pageshow', () => { if (soft) history.scrollRestoration = 'manual'; });
  LIFE.listen('beforeinstallprompt', e => { e.preventDefault(); LIFE.ask = e; dispatchEvent(new Event('canask')); }); LIFE.hear('touchstart', () => {}, { passive: true });
  // the four main pages are fetched once things are quiet, so the bottom bar answers at once
  LIFE.wait(() => { for (const a of document.querySelectorAll('.dock a:not(.openall)')) if (a.pathname !== at) text(a.pathname).catch(() => {}); }, 1500);
  if ('serviceWorker' in navigator && isSecureContext) navigator.serviceWorker.register('/sw.js').then(() => navigator.serviceWorker.ready).then(r => r.active.postMessage([...document.querySelectorAll('.app, .brand, footer a[href$="about/"]')].map(a => new URL(a.href).pathname).concat([...document.scripts].filter(s => s.src).map(s => new URL(s.src)).filter(u => u.pathname.includes('/lang-')).map(u => u.pathname + u.search)))).catch(() => {});
}
