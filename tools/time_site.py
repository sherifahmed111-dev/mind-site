#!/usr/bin/env python3
"""يولّد موقع أدوات الوقت بـ8 لغات. المصدر في src/time (النصوص في strings.txt).
التشغيل: python3 tools/build.py . لتغيير الدومين: غيّر DOMAIN هنا بس وشغّل البناء تاني."""
import hashlib, html, json, os

DOMAIN = "mind-egypt.com"
ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src", "time")
SITE = "https://" + DOMAIN
e = html.escape
rd = lambda n: open(os.path.join(SRC, n), encoding="utf-8").read()

LANGS = {"ar": "العربية", "en": "English", "es": "Español", "fr": "Français", "de": "Deutsch", "pt": "Português", "tr": "Türkçe", "id": "Bahasa Indonesia"}
STR = {l: {} for l in LANGS}
for line in rd("strings.txt").splitlines():
    if line and not line.startswith("#"):
        k, *v = line.split("|"); assert len(v) == len(LANGS), k
        for l, x in zip(LANGS, v): STR[l][k] = x
NAMES = json.loads(rd("names.json"))
OFFER = json.dumps({l: [STR[l]["offerLang"], LANGS[l]] for l in LANGS}, ensure_ascii=False)

js = "(()=>{'use strict';\n" + rd("lib.js") + rd("cities.js") + rd("sky.js") + rd("app.js") + rd("pages.js") + "})();\n"
css = rd("app.css")
VER = hashlib.sha256((js + css + rd('sky.js') + rd("strings.txt") + rd("names.json")).encode()).hexdigest()[:10]
ORDER = ["timer", "focus", "alarm", "workout", "world", "countdown", "meeting", "age", "dates"]
SLUG = {"home": "", **{k: k + "/" for k in ORDER}, "world": "world-clock/", "about": "about/"}
ICON = {
 "timer": '<path d="M6 3h12M6 21h12M7 3c0 5 10 7 10 18M17 3c0 5-10 7-10 18"/>',
 "focus": '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
 "alarm": '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 6l3-2.5M20 6l-3-2.5"/>',
 "workout": '<path d="M3 12h2M19 12h2M8 12h8M5.500 8v8M8 6v12M16 6v12M18.500 8v8"/>',
 "world": '<circle cx="12" cy="12" r="8.5"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
 "countdown": '<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M9.500 15l2 2 3.500-3.500"/>',
 "meeting": '<circle cx="8" cy="9" r="3"/><circle cx="16.500" cy="10" r="2.500"/><path d="M2.500 19c.5-4 3-5.500 5.500-5.500s5 1.500 5.500 5.500M15.500 15c3-.5 5.500 1 6 4"/>',
 "age": '<path d="M4 20h16M5 20v-7h14v7M5 16c2 1.500 3.500 1.500 5 0s3-1.500 4.500 0 3 1.500 4.500 0M12 13V9M12 6.500V6"/>',
 "dates": '<path d="M4 12h16M7 8.500L3.500 12 7 15.500M17 8.500l3.500 3.500-3.500 3.500"/>'}
cap = lambda k: k[0].upper() + k[1:]
pre = lambda L: "/" if L == "ar" else f"/{L}/"

def body(k, L):
    s = {a: e(b, quote=True) for a, b in STR[L].items()}; p = pre(L)
    day = '<canvas aria-hidden="true"></canvas>'
    mins = lambda m: f'{m} ' + ("دقايق" if L == "ar" and 2 < m < 11 else s["min"])
    go = f'<button class="btn" id="go" type="button">{s["start"]}</button>'
    reset = f'<button class="btn ghost" id="reset" type="button">{s["reset"]}</button>'
    full = f'<button class="btn ghost" id="full" type="button">{s["full"]}</button>'
    snd = f'<label>{s["sound"]}<select id="oSound">' + "".join(f'<option value="s{i}">{s[f"s{i}"]}</option>' for i in (1, 2, 3, 4)) + f'</select></label><label>{s["volume"]}<input id="oVol" type="range" min="0" max="100" step="5"></label>'
    h12 = f'<label>{s["clockFmt"]}<select id="oH12"><option value="12">{s["h12"]}</option><option value="24">{s["h24"]}</option></select></label>'
    def opts(a=False, b=False, c=False):
        th = f'<label>{s["theme"]}<select id="oTheme"><option value="auto">{s["thAuto"]}</option><option value="light">{s["thLight"]}</option><option value="dark">{s["thDark"]}</option></select></label>'
        return f'<section><div class="wrap"><details class="opts"><summary>{s["options"]}</summary><div class="fields">{snd if a else ""}{h12 if b else ""}{th}</div>' + (f'<button class="btn ghost" id="oTest" type="button" style="margin-bottom:12px">{s["test"]}</button>' if a else "") + "</details></div></section>"
    pick = lambda i, b, l: f'<label>{l}<input id="{i}" autocomplete="off" placeholder="{s["eg"]}"></label><div class="results" id="{b}" hidden></div>'
    stage = lambda inner, a="": f'<div class="stage" {a}><div class="wrap">{inner}</div>{day}</div>'
    sec = lambda h, inner, a="": f'<section {a}><div class="wrap">' + (f"<h2>{h}</h2>" if h else "") + inner + "</div></section>"
    big = lambda i, v, a="": f'<div class="big"><span class="num" id="{i}" {a}>{v}</span></div>'
    row = lambda *b, a="": f'<div class="row mid" style="margin-top:14px" {a}>{"".join(b)}</div>'
    if k == "home":
        chips = "".join(f'<a class="chip" href="{p}timer/#m={m}">{mins(m)}</a>' for m in (3, 5, 10, 25, 45, 60))
        items = "".join(f'<li><a class="tile" href="{p}{SLUG[t]}"><svg viewBox="0 0 24 24" aria-hidden="true">{ICON[t]}</svg><b>{s["tab" + cap(t)]}</b><span data-live="{t}">{s["d" + cap(t)]}</span></a></li>' for t in ORDER)
        return stage(f'<h1>{s["nowTime"]}</h1>{big("clock", "--:--")}<p id="date">&nbsp;</p><p id="where">&nbsp;</p>') + "<main>" + sec(s["startTimer"], f'<div class="chips">{chips}</div>') + sec(s["tools"], f'<ul class="tiles">{items}</ul>') + opts(b=True) + "</main>"
    if k == "timer":
        chips = "".join(f'<button class="chip" type="button" data-min="{m}">{mins(m)}</button>' for m in (1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60, 90))
        nums = "".join(f'<label>{s[n]}<input id="{i}" type="number" inputmode="numeric" min="0" placeholder="0"></label>' for i, n in (("h", "hours"), ("m", "minutes"), ("s", "seconds")))
        return stage(f'<h1>{s["tabTimer"]}</h1>{big("big", "05:00")}<p id="main" role="status"></p>{row(go, reset, full)}') + "<main>" + sec(s["length"], f'<div class="chips">{chips}</div><form id="set" novalidate><div class="hms">{nums}</div><label>{s["nameOpt"]}<input id="name" maxlength="40" autocomplete="off"></label><p class="err" id="err" role="alert" hidden></p><div class="row" style="margin-top:12px"><button class="btn" id="start" type="submit">{s["startThis"]}</button><button class="btn ghost" id="add" type="submit">{s["addTimer"]}</button></div></form><ul class="list" id="more"></ul><p class="note">{s["openNote"]}</p>') + sec(s["stopwatch"], f'<div class="row"><span class="num" id="sw" style="font-size:44px;min-width:5em">00:00.0</span><button class="btn" id="sgo" type="button">{s["start"]}</button><button class="btn ghost" id="slap" type="button">{s["reset"]}</button></div><ul class="list" id="laps"></ul>') + opts(a=True) + "</main>"
    if k == "focus":
        cf = "".join(f'<label>{s[n]}<input id="c{i}" type="number" inputmode="numeric" min="1" max="180"></label>' for i, n in (("f", "focus"), ("b", "short"), ("l", "long")))
        return stage(f'<h1 id="phase" role="status">{s["focus"]}</h1>{big("big", "25:00")}<div class="dots" id="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>{row(go, f"""<button class="btn ghost" id="skip" type="button">{s["skip"]}</button>""", full)}') + "<main>" + sec(s["yourFocus"], f'<div class="stats"><div><b id="today">0</b>{s["mToday"]}</div><div><b id="week">0</b>{s["mWeek"]}</div><div><b id="streak">0</b>{s["dStreak"]}</div></div><div class="bars" id="bars" role="img"></div><p class="note">{s["onDevice"]} <button class="x" style="font-size:14px;text-decoration:underline" id="wipe" type="button">{s["wipe"]}</button></p>') + sec(s["lengths"], f'<div class="hms">{cf}</div>') + opts(a=True) + sec(s["howFocus"], f'<p class="text">{s["howFocusT"]}</p>') + "</main>"
    if k == "alarm":
        return stage(f'<h1>{s["tabAlarm"]}</h1>{big("big", "--:--")}<p id="next" role="status">&nbsp;</p>{row(f"""<button class="btn" id="stop" type="button">{s["stopSound"]}</button><button class="btn ghost" id="snooze" type="button">{s["snooze"]}</button>""", a="id=acts hidden")}{row(full)}') + "<main>" + sec(s["newAlarm"], f'<form id="set"><div class="fields"><label>{s["time"]}<input id="tm" type="time" required></label><label>{s["nameOpt"]}<input id="name" maxlength="40" autocomplete="off"></label></div><button class="btn" type="submit">{s["setAlarm"]}</button></form><ul class="list" id="list"></ul><p class="note">{s["alarmNote"]}</p>') + opts(a=True, b=True) + "</main>"
    if k == "workout":
        plans = [("Tabata", 20, 10, 8), ("HIIT", 40, 20, 10), ("30 / 30", 30, 30, 10), ("45 / 15", 45, 15, 12), ("EMOM 10", 60, 0, 10)]
        ch = "".join(f'<button class="chip" type="button" data-plan="{w}-{r}-{n}">{t}</button>' for t, w, r, n in plans)
        f = "".join(f'<label>{s[n]}<input id="c{i}" type="number" inputmode="numeric"></label>' for i, n in (("w", "wSec"), ("r", "rSec"), ("n", "rounds")))
        return stage(f'<h1 id="phase" role="status">{s["ready"]}</h1>{big("big", "00:10")}<p id="round">&nbsp;</p>{row(go, reset, full)}') + "<main>" + sec(s["plans"], f'<div class="chips" dir="ltr" style="justify-content:{"flex-end" if L == "ar" else "flex-start"}">{ch}</div>') + sec(s["custom"], f'<div class="hms" style="align-items:end">{f}</div><p id="total" style="margin:0;font-weight:600"></p><p class="note">{s["openNote"]}</p>') + opts(a=True) + "</main>"
    if k == "world":
        return stage(f'<h1 id="where">&nbsp;</h1>{big("clock", "--:--")}<p id="date">&nbsp;</p>') + "<main>" + sec(s["yourCities"], f'<ul class="list" id="cities"></ul><p id="none" hidden>{s["noCities"]}</p><label style="margin-top:14px">{s["other"]} <b id="shiftText" dir="ltr"></b><input id="shift" type="range" min="-720" max="720" step="15" value="0"></label><button class="btn ghost" id="now" type="button" hidden>{s["backNow"]}</button>') + sec(s["addCity"], pick("find", "hits", s["cityOr"])) + opts(b=True) + sec(s["whyT"], f'<p class="text">{s["why"]}</p>') + "</main>"
    share = f'<button class="btn" id="share" type="button">{s["share"]}</button>'
    if k == "countdown":
        u = "".join(f'<div><span class="num" id="{i}">0</span><small>{s[n]}</small></div>' for i, n in (("dd", "uD"), ("hh", "uH"), ("mm", "uM"), ("ss", "uS")))
        return stage(f'<h1 class="title" id="name">{s["howLong"]}</h1><div class="units" id="units" hidden>{u}</div><p id="when">{s["cdIntro"]}</p>{row(share, f"""<button class="btn ghost" id="img" type="button">{s["saveImg"]}</button>""", a="id=acts hidden")}', "id=view") + f'<main><section><div class="wrap"><h2 id="mk">{s["cdMake"]}</h2><form id="make"><div class="fields"><label class="wide">{s["event"]}<input id="n" maxlength="60" autocomplete="off" placeholder="{s["egEvent"]}"></label><label>{s["date"]}<input id="d" type="date" required></label><label>{s["time"]}<input id="tm" type="time" value="00:00"></label></div><button class="btn" type="submit">{s["cdMake"]}</button></form><p class="note">{s["linkNote"]}</p></div></section></main>'
    if k == "meeting":
        return stage(f'<h1 class="title" id="name">{s["meetQ"]}</h1>{big("big", "", "hidden")}<p id="when">{s["meetIntro"]}</p>{row(share, f"""<button class="btn ghost" id="cal" type="button">{s["addCal"]}</button>""", a="id=acts hidden")}', "id=view") + "<main>" + sec(s["elsewhere"], '<ul class="list" id="cities"></ul>' + pick("find", "hits", s["addCity"]), "id=table hidden") + sec(s["setTime"], f'<form id="make"><div class="fields"><label class="wide">{s["nameOpt"]}<input id="n" maxlength="60" autocomplete="off" placeholder="{s["egMeet"]}"></label><label>{s["date"]}<input id="d" type="date" required></label><label>{s["time"]}<input id="tm" type="time" value="20:00" required></label><div class="wide"><p style="margin:0 0 6px">{s["zone"]} <b id="zone"></b></p>{pick("zfind", "zhits", s["chCity"])}</div></div><button class="btn" type="submit">{s["makeLink"]}</button></form><p class="note">{s["linkNote"]}</p>') + opts(b=True) + "</main>"
    if k == "age":
        return stage(f'<h1>{s["ageQ"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dAge"]}</p>{row(f"""<button class="btn" id="img" type="button">{s["saveImg"]}</button>""", a="id=acts hidden")}') + "<main>" + sec("", f'<form id="set" novalidate><label>{s["birth"]}<input id="b" type="date" required></label><p class="err" id="err" role="alert" hidden></p><button class="btn" type="submit" style="margin-top:12px">{s["ageQ"]}</button></form><p class="note">{s["ageNote"]}</p>') + '<section id="out" hidden><div class="wrap"><ul class="list" id="facts"></ul></div></section></main>'
    if k == "dates":
        import_wk = [("6,0", 6, 0), ("5,6", 5, 6), ("0", 0, None), ("5", 5, None)]
        dn = {"ar": "الأحد الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت", "en": "Sun Mon Tue Wed Thu Fri Sat", "es": "dom lun mar mié jue vie sáb", "fr": "dim lun mar mer jeu ven sam", "de": "So Mo Di Mi Do Fr Sa", "pt": "dom seg ter qua qui sex sáb", "tr": "Paz Pzt Sal Çar Per Cum Cmt", "id": "Min Sen Sel Rab Kam Jum Sab"}[L].split(" ")
        wk = "".join(f'<option value="{v}">{dn[a]}{" + " + dn[b] if b is not None else ""}</option>' for v, a, b in import_wk)
        return stage(f'<h1>{s["between"]}</h1>{big("big", "0")}<p id="main">&nbsp;</p><p id="more" role="status">&nbsp;</p>') + "<main>" + sec("", f'<div class="fields"><label>{s["from"]}<input id="a" type="date"></label><label>{s["to"]}<input id="z" type="date"></label></div><label class="check"><input id="inc" type="checkbox">{s["incl"]}</label><p class="result" id="work"></p><p class="note">{s["noHol"]}</p><div class="fields"><label>{s["weekend"]}<select id="wk">{wk}</select></label></div>') + sec(s["addDays"], f'<div class="fields"><label>{s["date"]}<input id="base" type="date"></label><label>{s["nDays"]}<input id="days" type="number" value="100"></label></div><p class="result" id="res" role="status"></p>') + "</main>"
    return "<main>" + f'<section><div class="wrap text"><h1>{s["about"]}</h1>' + "".join(f'<h2>{s[f"a{i}"]}</h2><p>{s[f"a{i}t"]}</p>' for i in (1, 2, 3, 4)) + "</div></section></main>"

CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; connect-src 'self'; manifest-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'"

def lang_js(L):
    skip = ("ti", "a1", "a2", "a3", "a4")
    return "try{document.documentElement.dataset.theme=JSON.parse(localStorage.getItem('time.opt')||'{}').theme||'auto'}catch{}\n" + f"window.STR={json.dumps({a: b for a, b in STR[L].items() if not a.startswith(skip)}, ensure_ascii=False)};window.LANGS={OFFER};window.NAMES={json.dumps(NAMES.get(L, {}), ensure_ascii=False)};\n"

def page(k, L):
    s, p = STR[L], pre(L); url = lambda l: SITE + pre(l) + SLUG[k]
    ti = s["about"] if k == "about" else s["ti" + cap(k)]
    de = s["a1t"] if k == "about" else (s["tiHome"] + ". " if k == "home" else s["d" + cap(k)] + " ") + s["free"]
    if k in ("home", "about"): ti += " | " + s["brand"]
    tabs = "".join(f'<a href="{p}{SLUG[t]}"{" aria-current=page" if t == k else ""}>{e(s["tab" + cap(t)])}</a>' for t in ORDER)
    alt = "".join(f'<link rel="alternate" hreflang="{l}" href="{url(l)}">' for l in LANGS)
    return f'''<!doctype html>
<html lang="{L}" dir="{"rtl" if L == "ar" else "ltr"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="{CSP}"><meta name="referrer" content="strict-origin-when-cross-origin">
<title>{e(ti)}</title><meta name="description" content="{e(de)}">
<link rel="canonical" href="{url(L)}">{alt}<link rel="alternate" hreflang="x-default" href="{url("en")}">
<meta property="og:title" content="{e(ti)}"><meta property="og:description" content="{e(de)}"><meta property="og:url" content="{url(L)}"><meta property="og:type" content="website"><meta property="og:image" content="{SITE}/assets/t/icon-512.png">
<meta name="theme-color" content="#1565ac"><link rel="manifest" href="/assets/t/{L}.webmanifest"><link rel="icon" href="/assets/t/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/t/icon-192.png">
<link rel="stylesheet" href="/assets/t/app.css?v={VER}"><script src="/assets/t/lang-{L}.js?v={VER}"></script>
</head><body data-page="{k}">
<header class="top"><div class="wrap"><div class="bar"><a class="brand" href="{p}">{e(s["brand"])}</a><select id="lang" aria-label="{e(s["language"])}">{"".join(f'<option value="{l}" lang="{l}"{" selected" if l == L else ""}>{n}</option>' for l, n in LANGS.items())}</select></div><nav class="tabs" aria-label="{e(s["tools"])}">{tabs}</nav></div></header>
{body(k, L)}
<footer><div class="wrap"><button class="btn ghost" id="install" type="button" hidden>{e(s["install"])}</button><br><a href="{p}about/">{e(s["about"])}</a><div class="langs">{"".join(f'<a href="{pre(l)}{SLUG[k]}" lang="{l}" hreflang="{l}">{n}</a>' for l, n in LANGS.items() if l != L)}</div></div></footer>
<script src="/assets/t/app.js?v={VER}" defer></script>
</body></html>
'''

def out(rel, s):
    f = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, "w", encoding="utf-8").write(s)

def build():
    urls = []
    for L in LANGS:
        for k, sl in SLUG.items():
            out((pre(L) + sl)[1:] + "index.html", page(k, L)); urls.append(pre(L) + sl)
        out(f"assets/t/{L}.webmanifest", json.dumps({"name": STR[L]["brand"], "short_name": STR[L]["brand"], "lang": L, "dir": "rtl" if L == "ar" else "ltr", "start_url": pre(L), "scope": "/", "display": "standalone", "background_color": "#1565ac", "theme_color": "#1565ac", "shortcuts": [{"name": STR[L]["tab" + cap(t)], "url": pre(L) + SLUG[t], "icons": [{"src": "/assets/t/icon-192.png", "sizes": "192x192"}]} for t in ("timer", "focus", "alarm", "world")], "icons": [{"src": f"/assets/t/icon-{z}.png", "sizes": f"{z}x{z}", "type": "image/png"} for z in (192, 512)]}, ensure_ascii=False))
    for L in LANGS: out(f"assets/t/lang-{L}.js", lang_js(L))
    out("assets/t/app.js", js); out("assets/t/app.css", css)
    files = [f"/assets/t/app.css?v={VER}", f"/assets/t/app.js?v={VER}"] + [f"/assets/t/readex-pro-{x}-wght-normal.woff2" for x in ("arabic", "latin", "latin-ext")]
    # Only the time pages are handled. The visitor's own language is saved for offline use.
    out("sw.js", f'''const C='time-{VER}',A={json.dumps(files)},P=new Set({json.dumps(urls)});
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('time-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{{if(Array.isArray(e.data))e.waitUntil(caches.open(C).then(c=>Promise.all(e.data.filter(p=>P.has(p)||p.startsWith('/assets/t/lang-')).map(p=>c.match(p).then(r=>r||c.add(p))))).catch(()=>{{}}));}});
self.addEventListener('fetch',e=>{{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(A.includes(u.pathname+u.search))e.respondWith(caches.match(u.pathname+u.search).then(r=>r||fetch(e.request)));
else if(u.pathname.startsWith('/assets/t/lang-'))e.respondWith(caches.match(u.pathname+u.search).then(r=>r||fetch(e.request).then(r=>{{if(r.ok){{const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(u.pathname+u.search,k)));}}return r;}})));
else if(P.has(u.pathname))e.respondWith(fetch(e.request).then(r=>{{if(r.ok){{const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(u.pathname,k)));}}return r;}}).catch(()=>caches.match(u.pathname)));}});
''')
    return urls
