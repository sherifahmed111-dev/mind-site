// ---- older phones. Everything here checks first and does nothing on a current browser.
{ const def = (o, k, v) => { if (!o[k]) Object.defineProperty(o, k, { value: v, writable: true, configurable: true }); }, W = window.IW, lang = document.documentElement.lang;
  def(Element.prototype, 'replaceChildren', function (...k) { while (this.lastChild) this.removeChild(this.lastChild); this.append(...k); });
  const at = function (i) { return this[i < 0 ? this.length + i : i]; }; def(Array.prototype, 'at', at); def(String.prototype, 'at', at);
  def(Array.prototype, 'flatMap', function (f) { return [].concat(...this.map(f)); });
  def(Object, 'fromEntries', list => { const o = {}; for (const [k, v] of list) o[k] = v; return o; });
  // moving pictures are a nicety: without support the element simply takes its last state
  def(Element.prototype, 'animate', function (k, o) { const a = { onfinish: null, cancel() {}, finished: Promise.resolve() }; setTimeout(() => a.onfinish && a.onfinish(), (o && o.duration) || 0); return a; });
  // which plural form a number takes, for browsers without Intl.PluralRules
  const plural = n => { if (Intl.PluralRules) return new Intl.PluralRules(lang).select(n); if (lang === 'ar') { const h = n % 100; return n === 0 ? 'zero' : n === 1 ? 'one' : n === 2 ? 'two' : n % 1 ? 'other' : h > 2 && h < 11 ? 'few' : h > 10 ? 'many' : 'other'; } return n === 1 || (lang === 'fr' && n < 2) ? 'one' : 'other'; };
  const word = (forms, n) => forms[plural(n)] || forms.other;
  let units = false; try { units = !!new Intl.NumberFormat('en', { style: 'unit', unit: 'day', unitDisplay: 'long' }).format(2).match(/day/); } catch {}
  if (!units) { const N = Intl.NumberFormat; Intl.NumberFormat = function (l, o) { if (!o || o.style !== 'unit') return new N(l, o); const p = {}; for (const k of ['minimumFractionDigits', 'maximumFractionDigits']) if (o[k] != null) p[k] = o[k]; const f = new N(l, p), forms = W.u[o.unit]; return { format: n => word(forms, p.minimumFractionDigits ? .5 : n).replace('{0}', f.format(n)), formatToParts: n => { const s = word(forms, n); return [{ type: 'integer', value: f.format(n) }, { type: 'unit', value: s.replace('{0}', '').trim() }]; } }; }; Intl.NumberFormat.prototype = N.prototype; }
  if (!Intl.RelativeTimeFormat) Intl.RelativeTimeFormat = function (l, o) { this.format = (n, u) => o && o.numeric === 'auto' && u === 'day' && W.auto[n] ? W.auto[n] : word(W.rel[u][n < 0 || Object.is(n, -0) ? 0 : 1], Math.abs(n)).replace('{0}', new Intl.NumberFormat(l).format(Math.abs(n))); };
  if (!Intl.DisplayNames) Intl.DisplayNames = function () { this.of = () => ''; };
  // sound drawn ahead of time: older Safari has the prefixed name and calls back instead of returning a promise
  const Off = window.OfflineAudioContext || window.webkitOfflineAudioContext;
  if (Off && (!window.OfflineAudioContext || window.webkitAudioContext && !window.AudioContext)) window.OfflineAudioContext = function (ch, len, rate) { const c = new Off(ch, len, Math.max(rate, 22050)), go = c.startRendering.bind(c); c.startRendering = () => new Promise((ok, no) => { c.oncomplete = e => ok(e.renderedBuffer); c.onerror = no; go(); }); return c; };
  // which button sent the form
  { let last; document.addEventListener('click', e => { last = e.target.closest && e.target.closest('button'); }, true); document.addEventListener('submit', e => { if (!('submitter' in e)) e.submitter = last; }, true); }
  // iPhones before iOS 13 have touches but no pointer events
  if (!window.PointerEvent) {
    const send = (type, target, x, y, id) => { const e = new MouseEvent(type, { bubbles: true, cancelable: true, clientX: x, clientY: y, button: 0 }); Object.defineProperty(e, 'pointerId', { value: id }); Object.defineProperty(e, 'pointerType', { value: 'touch' }); Object.defineProperty(e, 'isPrimary', { value: true }); const on = target.dispatchEvent(e); return on; };
    for (const [from, to] of [['touchstart', 'pointerdown'], ['touchmove', 'pointermove'], ['touchend', 'pointerup'], ['touchcancel', 'pointercancel']]) document.addEventListener(from, e => { for (const p of e.changedTouches) send(to, p.target, p.clientX, p.clientY, p.identifier + 1); if (e.cancelable && e.target.closest && e.target.closest('.arena,#toy')) e.preventDefault(); }, { passive: false, capture: true });
    if (!('ontouchstart' in window)) for (const [from, to] of [['mousedown', 'pointerdown'], ['mousemove', 'pointermove'], ['mouseup', 'pointerup']]) document.addEventListener(from, e => send(to, e.target, e.clientX, e.clientY, 1), true);
    def(Element.prototype, 'setPointerCapture', () => {});
    // code that sets x.onpointerdown = f
    for (const t of ['down', 'move', 'up', 'cancel', 'leave']) if (!('onpointer' + t in Element.prototype)) Object.defineProperty(HTMLElement.prototype, 'onpointer' + t, { set(f) { const k = '__p' + t; if (this[k]) this.removeEventListener('pointer' + t, this[k]); this[k] = f; if (f) this.addEventListener('pointer' + t, f); }, get() { return this['__p' + t] || null; } });
  }
  // spacing between flex items (before Safari 14.1 and Chrome 84)
  { const f = document.createElement('div'); f.style.cssText = 'display:flex;flex-direction:column;row-gap:1px;position:absolute;visibility:hidden'; f.append(document.createElement('i'), document.createElement('i')); document.body.append(f); if (f.scrollHeight !== 1) document.documentElement.classList.add('nogap'); f.remove(); }
}
