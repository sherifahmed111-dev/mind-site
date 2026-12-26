#!/usr/bin/env python3
"""يولّد موقع أدوات الوقت بـ8 لغات. المصدر في src/time (النصوص في strings.txt).
التشغيل: python3 tools/build.py . لتغيير الدومين: غيّر DOMAIN هنا بس وشغّل البناء تاني."""
import hashlib, html, json, os, re, shutil, subprocess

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
TRIP = {l: {} for l in LANGS}
for line in rd("trip.txt").splitlines():
    if line and not line.startswith("#"):
        k, *v = line.split("|"); assert len(v) == len(LANGS), k
        for l, x in zip(LANGS, v):
            d, *ks = TRIP[l], *k.split(".")
            for q in ks[:-1]: d = d.setdefault(q, {})
            d[ks[-1]] = x.replace("\\n", "\n")
NAMES = json.loads(rd("names.json"))
OFFER = json.dumps({l: [STR[l]["offerLang"], LANGS[l]] for l in LANGS}, ensure_ascii=False)

js = "(()=>{'use strict';\n" + rd("compat.js") + rd("life.js") + rd("lib.js") + rd("cities.js") + rd("sky.js") + "const TOYFILE = " + rd("toys.json") + ";\nconst BOOT = () => {\n" + rd("app.js") + rd("lock.js") + rd("more.js") + rd("play.js") + rd("daily.js") + rd("shell.js") + rd("pages.js") + "\n};\n" + rd("nav.js") + "})();\n"
css = rd("app.css")
INTL = json.loads(rd("intl.json"))
VER = hashlib.sha256((js + css + rd("strings.txt") + rd("names.json") + rd("intl.json") + rd("trip.js") + rd("trip.css") + rd("trip.txt") + open(os.path.abspath(__file__), encoding="utf-8").read()).encode()).hexdigest()[:10]
GROUPS = [("gDaily", ["day", "notes", "tasks", "habits", "diary", "tasbih"]), ("gFun", ["trip", "challenge", "relax", "sounds", "wheel"]), ("gTimers", ["timer", "focus", "break", "workout", "alarm"]), ("gDates", ["until", "hijri", "calendar", "countdown", "world", "meeting", "age", "dates"])]
ORDER = ["trip", "day", "challenge", "notes", "timer", "relax", "tasbih", "focus", "break", "tasks", "habits", "diary", "sounds", "until", "hijri", "calendar", "countdown", "world", "wheel", "alarm", "workout", "meeting", "age", "dates"]
SLUG = {"home": "", **{k: k + "/" for k in ORDER}, "world": "world-clock/", "hijri": "hijri-date/", "break": "break-timer/", "until": "days-until/", "trip": "journey/", "about": "about/"}
# Payment links for the support page. The page and its footer link exist only when at least one is set.
SUPPORT = {k: os.environ.get("SUPPORT_" + k.upper(), v) for k, v in {"paypal": "", "gumroad": "", "instapay": ""}.items()}
SUPPORT = {k: v for k, v in SUPPORT.items() if v.startswith("https://")}
if SUPPORT: SLUG["support"] = "support/"
ICON = {
 "trip": '<path d="M7 21c0-4 10-4 10-8.500S7 8.500 7 4.500"/><circle cx="7" cy="3.800" r="1.600"/><circle cx="17" cy="12.500" r="1.600"/><path d="M3 20.500h1.500M19.500 20.500H21"/>',
 "timer": '<path d="M6 3h12M6 21h12M7 3c0 5 10 7 10 18M17 3c0 5-10 7-10 18"/>',
 "focus": '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4"/><path d="M12 12h.01"/>',
 "alarm": '<circle cx="12" cy="13" r="7.5"/><path d="M12 9v4l2.5 2M4 6l3-2.5M20 6l-3-2.5"/>',
 "workout": '<path d="M3 12h2M19 12h2M8 12h8M5.500 8v8M8 6v12M16 6v12M18.500 8v8"/>',
 "world": '<circle cx="12" cy="12" r="8.5"/><path d="M3.500 12h17M12 3.500c5 5 5 12 0 17M12 3.500c-5 5-5 12 0 17"/>',
 "countdown": '<path d="M12 4a8.500 8.500 0 108.500 8.500M12 8v5l3 2M15.500 4.500l.01 0M19 7.500l.01 0"/>',
 "meeting": '<circle cx="8" cy="9" r="3"/><circle cx="16.500" cy="10" r="2.500"/><path d="M2.500 19c.5-4 3-5.500 5.500-5.500s5 1.500 5.500 5.500M15.500 15c3-.5 5.500 1 6 4"/>',
 "age": '<path d="M4 20h16M5 20v-7h14v7M5 16c2 1.500 3.500 1.500 5 0s3-1.500 4.500 0 3 1.500 4.500 0M12 13V9M12 6.500V6"/>',
 "day": '<circle cx="12" cy="13" r="4"/><path d="M12 5V3M12 23v-2M4 13H2M22 13h-2M6.300 7.300L5 6M19 6l-1.300 1.300M6.300 18.700L5 20M19 20l-1.300-1.300"/>',
 "notes": '<path d="M9 18h6M10 21h4M12 3a6.500 6.500 0 00-4 11.600c.7.600 1 1.400 1 2.400h6c0-1 .3-1.800 1-2.400A6.500 6.500 0 0012 3z"/>',
 "habits": '<rect x="3.500" y="4" width="17" height="16" rx="4"/><path d="M8 12.500l3 3 5.500-6.500"/>',
 "tasbih": '<circle cx="12" cy="4.500" r="1.800"/><circle cx="6.500" cy="7" r="1.800"/><circle cx="17.500" cy="7" r="1.800"/><circle cx="5" cy="12.500" r="1.800"/><circle cx="19" cy="12.500" r="1.800"/><circle cx="8" cy="16.800" r="1.800"/><circle cx="16" cy="16.800" r="1.800"/><path d="M12 18.500V22"/>',
 "relax": '<circle cx="9" cy="10" r="5.500"/><circle cx="17.500" cy="15.500" r="3.500"/><circle cx="17" cy="5.500" r="2"/><path d="M6.500 9a2.800 2.800 0 012-2"/>',
 "tasks": '<path d="M4 6.500l1.500 1.500L8 5.500M4 13l1.500 1.500L8 12M12 7h8M12 13.500h8M5 20h.01M12 20h8"/>',
 "challenge": '<path d="M7 4h10v5a5 5 0 01-10 0zM7 6H4c0 3 1 4.500 3.500 5M17 6h3c0 3-1 4.500-3.500 5M12 14v3.500M8.500 20.500h7M9.500 20.500c0-2 1-3 2.500-3s2.500 1 2.500 3"/>',
 "diary": '<path d="M6 3.500h11a2 2 0 012 2v13a2 2 0 01-2 2H6zM6 3.500a1.500 1.500 0 00-1.500 1.500v14A1.500 1.500 0 006 20.500M9.500 9h6M9.500 12.500h4"/>',
 "sounds": '<path d="M7 15a4 4 0 010-8 5.500 5.500 0 0110.500 1A3.500 3.500 0 0117 15zM8 18.500l-1 2M12.500 18.500l-1 2M17 18.500l-1 2"/>',
 "wheel": '<circle cx="12" cy="13" r="8"/><path d="M12 13V5M12 13l7 4M12 13l-7 4M12 2.500v1"/>',
 "calendar": '<rect x="3.500" y="5" width="17" height="15" rx="3"/><path d="M3.500 10h17M8 3v4M16 3v4M8 14h.01M12 14h.01M16 14h.01M8 17h.01M12 17h.01"/>',
 "hijri": '<path d="M15.500 3.800a8.500 8.500 0 104.700 11.900A7 7 0 0115.500 3.800zM18.500 6l.6 1.500 1.600.2-1.200 1.100.3 1.600-1.300-.8-1.400.8.3-1.600-1.200-1.100 1.600-.2z"/>',
 "break": '<path d="M5 9h11v6a4.500 4.500 0 01-4.500 4.500h-2A4.500 4.500 0 015 15zM16 10.500h1.500a2.500 2.500 0 010 5H16M8 6c0-1.200 1.200-1.200 1.200-2.500M12 6c0-1.200 1.200-1.200 1.200-2.500"/>',
 "until": '<rect x="3.500" y="5" width="17" height="15.500" rx="3"/><path d="M8 3v4M16 3v4M12 10v4l2.500 1.500M8.500 10.500h.01M8.500 16h.01"/>',
 "home": '<path d="M4 11l8-7 8 7v8a1.500 1.500 0 01-1.500 1.500h-13A1.500 1.500 0 014 19zM9.500 20.500v-6h5v6"/>',
 "all": '<rect x="4" y="4" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="4" width="6.500" height="6.500" rx="2"/><rect x="4" y="13.500" width="6.500" height="6.500" rx="2"/><rect x="13.500" y="13.500" width="6.500" height="6.500" rx="2"/>',
 "dates": '<path d="M4 12h16M7 8.500L3.500 12 7 15.500M17 8.500l3.500 3.500-3.500 3.500"/>'}
GCLS = {t: "g" + str(i + 1) for i, (_, ts) in enumerate(GROUPS) for t in ts}
COLORS = lambda s: '<div class="dots2">' + "".join(f'<button class="clr c-{c}" type="button" data-clr="{c}" aria-pressed="false"><i></i>{s["cl" + cap(c)]}</button>' for c in ("sky", "aqua", "blue", "lav", "pink", "blush", "sun", "orange", "clay", "green", "mint")) + "</div>"
OG = ["home", "challenge", "relax", "until", "hijri", "break", "timer", "focus", "diary", "sounds", "wheel", "countdown", "meeting"]
cap = lambda k: k[0].upper() + k[1:]
pre = lambda L: "/" if L == "ar" else f"/{L}/"

def body(k, L):
    s = {a: e(b, quote=True) for a, b in STR[L].items()}; p = pre(L)
    day = '<canvas aria-hidden="true"></canvas>'
    mins = lambda m: 'دقيقة' if L == 'ar' and m == 1 else 'دقيقتين' if L == 'ar' and m == 2 else f'{m} ' + ("دقايق" if L == "ar" and 2 < m < 11 else s["min"])
    go = f'<button class="btn" id="go" type="button">{s["start"]}</button>'
    reset = f'<button class="btn ghost" id="reset" type="button">{s["reset"]}</button>'
    full = f'<button class="btn ghost" id="full" type="button">{s["full"]}</button>'
    snd = f'<label>{s["sound"]}<select id="oSound">' + "".join(f'<option value="s{i}">{s[f"s{i}"]}</option>' for i in range(1, 9)) + f'<option value="none">{s["sNone"]}</option></select></label><label>{s["volume"]}<input id="oVol" type="range" min="0" max="100" step="5"></label>'
    h12 = f'<label>{s["clockFmt"]}<select id="oH12"><option value="12">{s["h12"]}</option><option value="24">{s["h24"]}</option></select></label>'
    def opts(a=False, b=False, c=False):
        th = f'<label>{s["theme"]}<select id="oTheme"><option value="auto">{s["thAuto"]}</option><option value="light">{s["thLight"]}</option><option value="dark">{s["thDark"]}</option></select></label>'
        return f'<section class="fold"><div class="wrap"><details class="opts"><summary>{s["options"]}</summary><div class="fields">{snd if a else ""}{h12 if b else ""}{th}</div>' + (f'<button class="btn ghost" id="oTest" type="button" style="margin-bottom:12px">{s["test"]}</button>' if a else "") + "</details></div></section>"
    pick = lambda i, b, l: f'<label>{l}<input id="{i}" autocomplete="off" placeholder="{s["eg"]}"></label><div class="results" id="{b}" hidden></div>'
    stage = lambda inner, a="": f'<div class="stage" {a}><div class="wrap">{inner}</div>{day}</div>'
    sec = lambda h, inner, a="": f'<section {a}><div class="wrap">' + (f"<h2>{h}</h2>" if h else "") + inner + "</div></section>"
    big = lambda i, v, a="": f'<div class="big"><span class="num" id="{i}" {a}>{v}</span></div>'
    row = lambda *b, a="": f'<div class="row mid" style="margin-top:14px" {a}>{"".join(b)}</div>'
    backup = sec("", f'<details class="opts"><summary>{s["backT"]}</summary><p class="note" style="margin-top:0">{s["backNote"]}</p><div class="row" style="margin:10px 0 12px"><button class="btn ghost" id="bk" type="button">{s["backup"]}</button><button class="btn ghost" id="rs" type="button">{s["restore"]}</button><input class="file" id="rsFile" type="file" accept="application/json,.json"></div></details>', 'class="fold"')
    mixer = f'<div class="mix" id="mix"></div><div class="row"><button class="btn" id="mixGo" type="button">{s["play"]}</button><label>{s["sleepAfter"]}<select id="sleep"><option value="0">{s["never"]}</option>' + "".join(f'<option value="{m}">{mins(m)}</option>' for m in (15, 30, 45, 60, 90)) + f'</select></label></div><p class="note">{s["mixNote"]}</p>'
    addform = lambda l, eg: f'<form id="set" class="addrow"><label>{l}<input id="name" maxlength="80" autocomplete="off" placeholder="{eg}"></label><button class="btn" type="submit">{s["add"]}</button></form>'
    lock = sec("", f'<div class="lockrow"><label class="check"><input id="lock" type="checkbox">{s["lock"]}</label><button class="why" id="lockWhy" type="button" aria-expanded="false" aria-controls="lockNote" aria-label="{s["why"]}">{"؟" if L == "ar" else "?"}</button></div><p class="note" id="lockNote" style="margin:0 0 8px" hidden>{s["lockNote"]}</p>', 'class="slim"')
    bgsel = sec("", f'<label>{s["bgS"]}<select id="bgS"><option value="">{s["bgNone"]}</option>' + "".join(f'<option value="{x}">{s["n" + cap(x)]}</option>' for x in ("clock", "rain", "stream", "waves", "wind", "fire", "night", "white", "brown")) + "</select></label>", 'class="slim"')
    lst = '<p id="lockState" role="status" hidden></p>'
    if k == "home":
        chips = "".join(f'<a class="chip" href="{p}timer/#m={m}">{mins(m)}</a>' for m in (3, 5, 10, 25, 45, 60))
        svg = lambda t: f'<svg viewBox="0 0 24 24" aria-hidden="true">{ICON[t]}</svg>'
        tile = lambda t: f'<li><a class="tile {GCLS[t]}" href="{p}{SLUG[t]}"><i class="ic">{svg(t)}</i><span><b>{s["tab" + cap(t)]}</b> <small data-live="{t}">{s["d" + cap(t)]}</small></span></a></li>'
        nrow = lambda t, a, b, c="": f'<li class="nrow{c}"><a href="{p}{SLUG[t]}">{svg(t)}<span><b>{a}</b><small>{b}</small></span></a></li>'
        nowbox = f'<h2 id="hello">{s["hiA"]}</h2><ul class="nowlist" id="now">{nrow("day", s["nwPlan"], s["nwPlanT"], " main")}{nrow("challenge", s["tabChallenge"], s["dChallenge"])}</ul><div id="favBox" hidden><p class="note">{s["nwFav"]}</p><div class="chips" id="fav"></div></div>'
        card = lambda t: f'<a class="card c-{t}" data-card="{t}" href="{p}{SLUG[t]}">{svg(t)}<b>{s["tab" + cap(t)]}</b><small>{s["d" + cap(t)]}</small></a>'
        rail = f'<div class="rail" id="rail">{"".join(card(t) for t in ("challenge", "relax", "until", "hijri", "diary", "sounds", "focus", "wheel"))}</div>'
        tripcard = f'''<a class="tripcard" href="{p}{SLUG["trip"]}"><svg viewBox="0 0 400 190" preserveAspectRatio="xMidYMax slice" aria-hidden="true"><defs><linearGradient id="tg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stop-color="#2c3a86"/><stop offset=".55" stop-color="#8b4c7c"/><stop offset="1" stop-color="#d9775c"/></linearGradient><radialGradient id="ts"><stop offset="0" stop-color="#ffdf9e" stop-opacity=".85"/><stop offset=".25" stop-color="#ffc98a" stop-opacity=".35"/><stop offset="1" stop-color="#ffc98a" stop-opacity="0"/></radialGradient><radialGradient id="tb" cx=".35" cy=".28"><stop offset="0" stop-color="#fff" stop-opacity=".9"/><stop offset=".4" stop-color="#fff" stop-opacity=".22"/><stop offset=".8" stop-color="#fff" stop-opacity=".12"/><stop offset="1" stop-color="#fff" stop-opacity=".6"/></radialGradient></defs><path fill="url(#tg)" d="M0 0h400v190H0z"/><circle cx="292" cy="92" r="120" fill="url(#ts)"/><circle cx="292" cy="92" r="17" fill="#ffe7b4"/><path fill="#6d3f72" d="M0 118l46-30 34 20 52-44 48 42 40-24 58 40 44-26 78 34v60H0z"/><path fill="#4a2f63" d="M0 140q70-34 150-8t140-6 110 4v60H0z"/><path fill="#261c46" d="M0 164q90-26 190-8t210-6v40H0z"/><path d="M40 196C70 150 170 176 188 148S96 124 150 108s90 2 142-14" fill="none" stroke="#fff" stroke-opacity=".3" stroke-width="15" stroke-linecap="round"/><path d="M40 196C70 150 170 176 188 148S96 124 150 108s90 2 142-14" fill="none" stroke="#fff" stroke-width="2.200" stroke-dasharray="1 8" stroke-linecap="round"/><g fill="url(#tb)" stroke="#fff" stroke-opacity=".75" stroke-width="1.200"><circle cx="62" cy="172" r="15"/><circle cx="172" cy="158" r="12"/><circle cx="136" cy="116" r="10"/><circle cx="216" cy="104" r="8"/></g><g class="tpals"><circle cx="50" cy="132" r="17" fill="#ffc978"/><circle cx="74" cy="132" r="17" fill="#8fd3ff" fill-opacity=".92"/><g fill="#12203a"><circle cx="44" cy="129" r="2.300"/><circle cx="54" cy="129" r="2.300"/><circle cx="70" cy="129" r="2.300"/><circle cx="80" cy="129" r="2.300"/></g><path d="M44 136q5 5 10 0M70 136q5 5 10 0" fill="none" stroke="#12203a" stroke-width="2" stroke-linecap="round"/></g></svg><span class="tpad"><b>{s["tabTrip"]}</b><small>{s["dTrip"]}</small><span class="trow"><span class="btn">{s["trGo"]}</span><i class="tdots" data-live="tripdots" aria-hidden="true">{"<u></u>" * 5}</i></span></span></a>'''
        bubbles = "".join(f'<button class="fb fb{i}" type="button" tabindex="-1" aria-hidden="true"></button>' for i in range(1, 7))
        return stage(f'<h1>{s["slogan"]}</h1>{big("clock", "--:--")}<p id="date">&nbsp;</p>' + ('<p id="hjLine">&nbsp;</p>' if L == "ar" else "") + f'<p id="where">&nbsp;</p>{bubbles}').replace('class="stage"', 'class="stage hero"') + "<main>" + sec("", nowbox).replace('<section >', '<section class="nowsec">') + sec("", tripcard).replace("<section >", '<section class="tripsec">') + sec(s["stTry"], rail) + "".join(sec(s[g], f'<ul class="tiles">{"".join(tile(t) for t in ts)}</ul>') for g, ts in GROUPS) + sec(s["startTimer"], f'<div class="chips">{chips}</div>') + sec(s["clr"], COLORS(s)) + opts(b=True) + backup + "</main>"
    if k == "hijri":
        return stage(f'<h1>{s["dHijri"]}</h1><p class="title" id="hj">&nbsp;</p><p id="main">&nbsp;</p>{row(f"""<button class="btn" id="copy" type="button">{s["inCopy2"]}</button>""")}') + "<main>" + sec(s["hjA"], f'<label>{s["date"]}<input id="g" type="date" min="1924-08-01" max="2077-11-16"></label><p class="result" id="r1" role="status"></p>') + sec(s["hjB"], f'<div class="hms"><label>{s["hjDay"]}<select id="hd"></select></label><label>{s["hjMon"]}<select id="hm"></select></label><label>{s["hjYear"]}<input id="hy" type="number" inputmode="numeric" min="1343" max="1500"></label></div><p class="result" id="r2" role="status"></p>') + sec("", f'<p class="note" style="margin-top:0">{s["hjNote"]}</p>') + "</main>"
    if k == "until":
        u = lambda i, l: f'<div><span class="num" id="{i}">0</span><small>{l}</small></div>'
        return stage(f'<h1>{s["tabUntil"]}</h1><p class="title" id="name">&nbsp;</p><div class="units">{u("dd", s["uD"])}{u("hh", s["uH"])}{u("mm", s["uM"])}{u("ss", s["uS"])}</div><p id="main">&nbsp;</p>{row(f"""<button class="btn" id="share" type="button">{s["share"]}</button><button class="btn ghost" id="img" type="button">{s["saveImg"]}</button>""")}') + "<main>" + sec("", f'<div class="fields" style="margin-top:0"><label>{s["unLand"]}<select id="land"></select></label><label>{s["unDay"]}<select id="pay"></select></label></div><p class="note" id="payNote" hidden>{s["unSaT"]}</p>') + sec(s["unAll"], f'<ul class="list evts" id="list"></ul><button class="btn ghost" id="rest" type="button" style="margin-top:10px" hidden>{s["unRest"]}</button><p class="note" id="holNote" hidden>{s["unHolT"]}</p><a class="btn ghost" id="own" href="{p}{SLUG["countdown"]}" style="margin-top:14px">{s["unOwn"]}</a>') + "</main>"
    if k == "timer":
        chips = "".join(f'<button class="chip" type="button" data-min="{m}">{mins(m)}</button>' for m in (1, 2, 3, 5, 10, 15, 20, 25, 30, 45, 60, 90))
        nums = "".join(f'<label>{s[n]}<input id="{i}" type="number" inputmode="numeric" min="0" placeholder="0"></label>' for i, n in (("h", "hours"), ("m", "minutes"), ("s", "seconds")))
        return stage(f'<h1>{s["tabTimer"]}</h1>{big("big", "05:00")}<p id="main" role="status"></p>{row(go, reset, full)}{lst}') + "<main>" + lock + bgsel + sec(s["length"], f'<div class="chips">{chips}</div><form id="set" novalidate><div class="hms">{nums}</div><label>{s["nameOpt"]}<input id="name" maxlength="40" autocomplete="off"></label><p class="err" id="err" role="alert" hidden></p><div class="row" style="margin-top:12px"><button class="btn" id="start" type="submit">{s["startThis"]}</button><button class="btn ghost" id="add" type="submit">{s["addTimer"]}</button></div></form><ul class="list" id="more"></ul><p class="note">{s["openNote"]}</p>') + sec(s["stopwatch"], f'<div class="row"><span class="num" id="sw" style="font-size:44px;min-width:5em">00:00.0</span><button class="btn" id="sgo" type="button">{s["start"]}</button><button class="btn ghost" id="slap" type="button">{s["reset"]}</button></div><ul class="list" id="laps"></ul>') + opts(a=True) + "</main>"
    if k == "focus":
        cf = "".join(f'<label>{s[n]}<input id="c{i}" type="number" inputmode="numeric" min="1" max="180"></label>' for i, n in (("f", "focus"), ("b", "short"), ("l", "long")))
        return stage(f'<h1 id="phase" role="status">{s["focus"]}</h1>{big("big", "25:00")}<p id="task" hidden><b></b> <button class="x" type="button">×</button></p><div class="dots" id="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div>{row(go, f"""<button class="btn ghost" id="skip" type="button">{s["skip"]}</button>""", full)}{lst}') + "<main>" + lock + sec(s["yourFocus"], f'<div class="stats"><div><b id="today">0</b>{s["mToday"]}</div><div><b id="week">0</b>{s["mWeek"]}</div><div><b id="streak">0</b>{s["dStreak"]}</div></div><div class="bars" id="bars" role="img"></div><p class="note">{s["onDevice"]} <button class="x" style="font-size:14px;text-decoration:underline" id="wipe" type="button">{s["wipe"]}</button></p>') + sec(s["lengths"], f'<div class="hms">{cf}</div>') + sec(s["bg"], mixer) + opts(a=True) + "</main>"
    if k == "alarm":
        return stage(f'<h1>{s["tabAlarm"]}</h1>{big("big", "--:--")}<p id="next" role="status">&nbsp;</p>{row(f"""<button class="btn" id="stop" type="button">{s["stopSound"]}</button><button class="btn ghost" id="snooze" type="button">{s["snooze"]}</button>""", a="id=acts hidden")}{row(full)}{lst}') + "<main>" + lock + sec(s["newAlarm"], f'<form id="set"><div class="fields"><label>{s["time"]}<input id="tm" type="time" required></label><label>{s["nameOpt"]}<input id="name" maxlength="40" autocomplete="off"></label></div><button class="btn" type="submit">{s["setAlarm"]}</button></form><ul class="list" id="list"></ul><p class="note">{s["alarmNote"]}</p>') + opts(a=True, b=True) + "</main>"
    if k == "workout":
        plans = [("Tabata", 20, 10, 8), ("HIIT", 40, 20, 10), ("30 / 30", 30, 30, 10), ("45 / 15", 45, 15, 12), ("EMOM 10", 60, 0, 10)]
        ch = "".join(f'<button class="chip" type="button" data-plan="{w}-{r}-{n}">{t}</button>' for t, w, r, n in plans)
        f = "".join(f'<label>{s[n]}<input id="c{i}" type="number" inputmode="numeric"></label>' for i, n in (("w", "wSec"), ("r", "rSec"), ("n", "rounds")))
        return stage(f'<h1 id="phase" role="status">{s["ready"]}</h1>{big("big", "00:10")}<p id="round">&nbsp;</p>{row(go, reset, full)}{lst}') + "<main>" + lock + bgsel + sec(s["plans"], f'<div class="chips" dir="ltr" style="justify-content:{"flex-end" if L == "ar" else "flex-start"}">{ch}</div>') + sec(s["custom"], f'<div class="hms" style="align-items:end">{f}</div><p id="total" style="margin:0;font-weight:600"></p><p class="note">{s["openNote"]}</p>') + opts(a=True) + "</main>"
    if k == "world":
        return stage(f'<h1 id="where">&nbsp;</h1>{big("clock", "--:--")}<p id="date">&nbsp;</p>') + "<main>" + sec(s["yourCities"], f'<ul class="list" id="cities"></ul><p id="none" hidden>{s["noCities"]}</p><label style="margin-top:14px">{s["other"]} <b id="shiftText" dir="ltr"></b><input id="shift" type="range" min="-720" max="720" step="15" value="0"></label><button class="btn ghost" id="now" type="button" hidden>{s["backNow"]}</button>') + sec(s["addCity"], pick("find", "hits", s["cityOr"])) + opts(b=True) + sec(s["whyT"], f'<p class="text">{s["why"]}</p>') + "</main>"
    share = f'<button class="btn" id="share" type="button">{s["share"]}</button>'
    if k == "countdown":
        u = "".join(f'<div><span class="num" id="{i}">0</span><small>{s[n]}</small></div>' for i, n in (("dd", "uD"), ("hh", "uH"), ("mm", "uM"), ("ss", "uS")))
        return stage(f'<h1 class="title" id="name">{s["howLong"]}</h1><div class="units" id="units" hidden>{u}</div><p id="when">{s["cdIntro"]}</p>{row(share, f"""<button class="btn ghost" id="img" type="button">{s["saveImg"]}</button>""", a="id=acts hidden")}{lst}', "id=view") + f'<main><section><div class="wrap"><h2 id="mk">{s["cdMake"]}</h2><form id="make"><div class="fields"><label class="wide">{s["event"]}<input id="n" maxlength="60" autocomplete="off" placeholder="{s["egEvent"]}"></label><label>{s["date"]}<input id="d" type="date" required></label><label>{s["time"]}<input id="tm" type="time" value="00:00"></label></div><button class="btn" type="submit">{s["cdMake"]}</button></form><p class="note">{s["linkNote"]}</p></div></section>{lock}</main>'
    if k == "meeting":
        return stage(f'<h1 class="title" id="name">{s["meetQ"]}</h1>{big("big", "", "hidden")}<p id="when">{s["meetIntro"]}</p>{row(share, f"""<button class="btn ghost" id="cal" type="button">{s["addCal"]}</button>""", a="id=acts hidden")}', "id=view") + "<main>" + sec(s["elsewhere"], '<ul class="list" id="cities"></ul>' + pick("find", "hits", s["addCity"]), "id=table hidden") + sec(s["setTime"], f'<form id="make"><div class="fields"><label class="wide">{s["nameOpt"]}<input id="n" maxlength="60" autocomplete="off" placeholder="{s["egMeet"]}"></label><label>{s["date"]}<input id="d" type="date" required></label><label>{s["time"]}<input id="tm" type="time" value="20:00" required></label><div class="wide"><p style="margin:0 0 6px">{s["zone"]} <b id="zone"></b></p>{pick("zfind", "zhits", s["chCity"])}</div></div><button class="btn" type="submit">{s["makeLink"]}</button></form><p class="note">{s["linkNote"]}</p>') + opts(b=True) + "</main>"
    if k == "age":
        return stage(f'<h1>{s["ageQ"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dAge"]}</p>{row(f"""<button class="btn" id="img" type="button">{s["saveImg"]}</button>""", a="id=acts hidden")}') + "<main>" + sec("", f'<form id="set" novalidate><label>{s["birth"]}<input id="b" type="date" required></label><p class="err" id="err" role="alert" hidden></p><button class="btn" type="submit" style="margin-top:12px">{s["ageQ"]}</button></form><p class="note">{s["ageNote"]}</p>') + '<section id="out" hidden><div class="wrap"><ul class="list" id="facts"></ul></div></section></main>'
    if k == "dates":
        import_wk = [("6,0", 6, 0), ("5,6", 5, 6), ("0", 0, None), ("5", 5, None)]
        dn = {"ar": "الأحد الاثنين الثلاثاء الأربعاء الخميس الجمعة السبت", "en": "Sun Mon Tue Wed Thu Fri Sat", "es": "dom lun mar mié jue vie sáb", "fr": "dim lun mar mer jeu ven sam", "de": "So Mo Di Mi Do Fr Sa", "pt": "dom seg ter qua qui sex sáb", "tr": "Paz Pzt Sal Çar Per Cum Cmt", "id": "Min Sen Sel Rab Kam Jum Sab"}[L].split(" ")
        wk = "".join(f'<option value="{v}">{dn[a]}{" + " + dn[b] if b is not None else ""}</option>' for v, a, b in import_wk)
        return stage(f'<h1>{s["between"]}</h1>{big("big", "0")}<p id="main">&nbsp;</p><p id="more" role="status">&nbsp;</p>') + "<main>" + sec("", f'<div class="fields"><label>{s["from"]}<input id="a" type="date"></label><label>{s["to"]}<input id="z" type="date"></label></div><label class="check"><input id="inc" type="checkbox">{s["incl"]}</label><p class="result" id="work"></p><p class="note">{s["noHol"]}</p><div class="fields"><label>{s["weekend"]}<select id="wk">{wk}</select></label></div>') + sec(s["addDays"], f'<div class="fields"><label>{s["date"]}<input id="base" type="date"></label><label>{s["nDays"]}<input id="days" type="number" value="100"></label></div><p class="result" id="res" role="status"></p>') + "</main>"
    if k == "day":
        lens = "".join(f'<button class="chip" type="button" data-len="{m}">{mins(m)}</button>' for m in (15, 30, 45, 60, 90))
        return stage(f'<h1 class="title" id="name0">{s["tabDay"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dDay"]}</p>{row(f"""<button class="btn" id="done" type="button">{s["finishIt"]}</button><button class="btn ghost" id="more10" type="button">{s["plus10"]}</button>""", full, a="id=acts hidden")}{lst}') + "<main>" + sec("", f'<form id="set"><label>{s["what"]}<input id="name" maxlength="80" autocomplete="off" placeholder="{s["egDay"]}"></label><label style="margin-top:12px">{s["howMany"]}</label><div class="chips">{lens}<input id="len" type="number" inputmode="numeric" min="1" max="720" value="30" aria-label="{s["howMany"]}" style="width:84px"></div><button class="btn" type="submit" style="margin-top:12px">{s["add"]}</button></form>') + sec(s["myPlan"], f'<p id="end" style="margin:0;font-weight:600"></p><ul class="list" id="list"></ul><div class="row" style="margin-top:14px"><button class="chip" id="brk" type="button">{s["addBreak"]}</button><button class="chip" id="imp" type="button">{s["fromTasks"]}</button></div><div id="extra" hidden><div class="fields"><label>{s["startAt"]}<input id="at" type="time"></label></div><button class="btn ghost" id="fresh" type="button">{s["clearDay"]}</button></div>') + opts(a=True, b=True) + backup + lock + "</main>"
    if k == "notes":
        return stage(f'<h1>{s["tabNotes"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dNotes"]}</p>{lst}') + "<main>" + sec("", f'<form id="set"><label>{s["noteLab"]}<textarea class="short" id="txt" maxlength="4000" placeholder="{s["egNote"]}"></textarea></label><label style="margin-top:10px">{s["remind"]}<input id="when" type="datetime-local"></label><div class="chips" style="margin-top:8px"><button class="chip" id="c1" type="button">{s["in1h"]}</button><button class="chip" id="c2" type="button">{s["tonight"]}</button><button class="chip" id="c3" type="button">{s["tomorrow"]}</button></div><button class="btn" type="submit" style="margin-top:12px">{s["save"]}</button></form>') + sec("", f'<label id="find" hidden>{s["find"]}<input id="q" type="search" autocomplete="off"></label><p id="none" hidden>{s["noHit"]}</p><ul class="list" id="list"></ul><p class="note">{s["phoneNote"]}</p>') + backup + lock + "</main>"
    if k == "habits":
        return stage(f'<h1>{s["tabHabits"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dHabits"]}</p>') + "<main>" + sec("", addform(s["newHabit"], s["egHabit"]) + '<ul class="list" id="list"></ul>') + backup + "</main>"
    if k == "support":
        card = lambda key, ic, h, t, *b: f'<article class="give" data-give="{key}"><span class="gi">{ic}</span><h2>{h}</h2><p>{t}</p>{"".join(b)}</article>'
        go = lambda key, text, ghost="": f'<a class="btn{ghost}" href="{e(SUPPORT[key])}" target="_blank" rel="noopener">{text}</a>' if key in SUPPORT else ""
        svg = lambda d: f'<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">{d}</svg>'
        world = card("world", svg('<circle cx="12" cy="12" r="9"/><path d="M3 12h18M12 3c5 5 5 13 0 18M12 3c-5 5-5 13 0 18"/>'), s["supWorld"], s["supWorldT"] if "gumroad" in SUPPORT else s["supPayT"], '<div class="row">', go("paypal", "PayPal"), go("gumroad", s["supCard"], " ghost" if "paypal" in SUPPORT else ""), "</div>") if {"paypal", "gumroad"} & set(SUPPORT) else ""
        local = card("local", svg('<rect x="6" y="2.500" width="12" height="19" rx="2.500"/><path d="M10 18.500h4M12 6.500v7M9.500 11l2.500 2.500 2.500-2.500"/>'), s["supLocal"], s["supLocalT"], go("instapay", s["supOpen"])) if "instapay" in SUPPORT else ""
        heart = '<svg class="heart" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20.500S3 15 3 8.800A4.800 4.800 0 0112 6.500a4.800 4.800 0 019 2.300C21 15 12 20.500 12 20.500z"/></svg>'
        free = card("free", svg('<path d="M12 15V3M8 7l4-4 4 4M5 12v7a2 2 0 002 2h10a2 2 0 002-2v-7"/>'), s["supFree"], s["supFreeT"], f'<button class="btn ghost" id="send" type="button">{s["supSend"]}</button>')
        return stage(f'{heart}<h1>{s["tabSupport"]}</h1><p>{s["dSupport"]}</p>') + f'<main><section><div class="wrap"><div class="gives">{world}{local}{free}</div><p class="note">{s["supNote"]}</p></div></section></main>'
    if k == "tasbih":
        goals = "".join(f'<button class="chip" type="button" data-g="{g}">{g or s["openCount"]}</button>' for g in (33, 99, 100, 1000, 0))
        return stage(f'<h1>{s["tabTasbih"]}</h1><p id="phr" lang="ar" dir="auto">&nbsp;</p><button class="tapbtn" id="tap" type="button"><svg viewBox="0 0 100 100" id="beads" aria-hidden="true"></svg><span>{big("n", "0")}<small id="of" dir="ltr">&nbsp;</small></span></button><p id="main">{s["tapCount"]}</p>{row(f"""<button class="btn ghost" id="undo" type="button">{s["undo"]}</button>""", reset, full)}') + "<main>" + sec(s["phrase"], '<div class="chips" id="phrases" lang="ar"></div><div style="height:16px"></div>' + addform(s["ownPhrase"], "") + '<ul class="list" id="list"></ul>') + sec(s["roundOf"], f'<div class="chips" id="goals">{goals}</div><label class="check" style="margin-top:12px"><input id="tick" type="checkbox">{s["tapSound"]}</label><p class="note">{s["tasNote"]}</p>') + backup + "</main>"
    if k == "trip":
        w = TRIP[L]; items = "".join(f"<li><b>{e(w['stops'][str(i)]['0'])}</b> {e(w['stops'][str(i)]['1'])}</li>" for i in range(5))
        return f'<div id="trip"><main><section><div class="wrap text"><h1>{s["tabTrip"]}</h1><p>{s["dTrip"]}</p><ol>{items}</ol></div></section></main></div>'
    if k == "relax":
        toys = "".join(f'<button class="chip" type="button" data-toy="{t}">{s["toy" + cap(t)]}</button>' for t in ("pop", "glitter", "strum", "slime", "balloon", "smash", "spin", "funny", "breathe"))
        return stage(f'<h1>{s["tabRelax"]}</h1><p id="main">{s["dRelax"]}</p><div class="toybox"><canvas id="toy" role="img" tabindex="0"></canvas><button id="sndStart" type="button" hidden><span class="btn">{s["sndStart"]}</span></button></div>{row(full)}{lst}').replace('class="stage"', 'class="stage play"') + "<main>" + sec("", f'<div class="chips" id="toys">{toys}</div><ul class="nowlist" style="margin-top:14px"><li class="nrow"><a href="{p}challenge/"><svg viewBox="0 0 24 24" aria-hidden="true">{ICON["challenge"]}</svg><span><b>{s["tabChallenge"]}</b><small>{s["dChallenge"]}</small></span></a></li></ul>') + lock + sec("", f'<label>{s["volume"]}<input id="fxVol" type="range" min="0" max="100" step="5"></label><p class="note">{s["relaxNote"]}</p>') + "</main>"
    if k == "break":
        ev = "".join(f'<button class="chip" type="button" data-every="{m}">{mins(m)}</button>' for m in (30, 45, 60, 90, 120))
        B = lambda i, x, g="": f'<button class="btn{g}" id="{i}" type="button">{x}</button>'
        return stage(f'<h1>{s["tabBreak"]}</h1>{big("big", "60:00")}<p id="main" role="status">{s["dBreak"]}</p><div class="toybox" id="toybox" hidden><canvas id="toy" role="img" tabindex="0"></canvas></div>' + row(B("go", s["start"]), B("playNow", s["bkPlay"], " ghost"), B("skip", s["bkSkip"], " ghost").replace("<button", "<button hidden"), B("other", s["bkOther"], " ghost").replace("<button", "<button hidden"), B("quit", s["stop"], " ghost").replace("<button", "<button hidden")) + f'{lst}<p id="count" hidden></p>').replace('class="stage"', 'class="stage play brk"') + "<main>" + sec(s["bkEvery"], f'<div class="chips" id="every">{ev}</div><p class="note">{s["bkNote"]}</p>') + lock + opts(a=True) + "</main>"
    if k == "challenge":
        free = "".join(f'<button class="chip" type="button" data-g="{g}">{s["cg" + cap(g)]}</button>' for g in ("pop", "order", "odd", "balloon", "tune", "catch", "feel"))
        return stage(f'<h1 id="cname">{s["tabChallenge"]}</h1><div id="res"><p id="score" dir="auto" hidden></p><p id="stars" hidden></p></div><p id="main" role="status">{s["dChallenge"]}</p><div class="arena" id="arena" hidden></div><div id="acts"><p id="streak"></p><div class="row mid"><button class="btn" id="go" type="button">{s["chGo"]}</button><button class="btn" id="share" type="button" hidden>{s["chShare"]}</button><button class="btn ghost" id="img" type="button" hidden>{s["saveImg"]}</button></div><p class="num2" id="next">&nbsp;</p></div><button class="btn ghost" id="quit" type="button">{s["stop"]}</button>').replace('class="stage"', 'class="stage play chal"') + "<main>" + sec(s["chFree"], f'<div class="chips" id="free">{free}</div><p class="note">{s["chFreeT"]}</p><button class="btn" id="back" type="button" style="margin-top:12px" hidden>{s["tabChallenge"]}</button>') + backup + "</main>"
    if k == "diary":
        return stage(f'<h1>{s["tabDiary"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dDiary"]}</p>') + "<main>" + sec("", f'<form id="set"><label for="txt" id="ask" class="ask">{s["dyLab"]}</label><textarea class="short" id="txt" maxlength="300"></textarea><p class="note" style="margin-top:12px">{s["dyMood"]}</p><div class="chips moods" id="mood"></div><div class="addrow" style="margin-top:14px"><label>{s["dyDay"]}<input id="d" type="date" required></label><button class="btn" type="submit">{s["save"]}</button></div></form>') + sec(s["dyBack"], '<ul class="list" id="backList"></ul>', "id=backBox hidden") + sec(s["dyAll"], f'<label id="find" hidden>{s["search"]}<input id="q" type="search" autocomplete="off"></label><p id="none" hidden>{s["noHit"]}</p><ul class="list" id="list"></ul><div class="row" style="margin-top:12px"><button class="btn ghost" id="older" type="button" hidden>{s["dyMore"]}</button><button class="btn ghost" id="asTxt" type="button">{s["dyTxt"]}</button></div>', "id=allBox hidden") + sec("", f'<p class="note" style="margin-top:0">{s["dyNote"]}</p>') + backup + "</main>"
    if k == "tasks":
        return stage(f'<h1>{s["tabTasks"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dTasks"]}</p>') + "<main>" + sec("", addform(s["newTask"], s["egTask"]) + f'<ul class="list" id="list"></ul><button class="btn ghost" id="clear" type="button" style="margin-top:12px" hidden>{s["clearDone"]}</button>') + backup + "</main>"
    if k == "sounds":
        return stage(f'<h1>{s["tabSounds"]}</h1>{big("big", "", "hidden")}<p id="main" role="status">{s["dSounds"]}</p>{row(full)}{lst}') + "<main>" + lock + sec(s["mix"], mixer) + "</main>"
    if k == "wheel":
        return stage(f'<h1>{s["tabWheel"]}</h1><div class="wheel"><canvas id="wheel" role="img" aria-label="{s["tabWheel"]}"></canvas></div><p class="winner" id="main" role="status">&nbsp;</p>{row(f"""<button class="btn" id="go" type="button">{s["spin"]}</button>""", full)}') + "<main>" + sec("", f'<label>{s["names"]}<textarea id="names" maxlength="3000" spellcheck="false"></textarea></label><label class="check"><input id="drop" type="checkbox">{s["dropWin"]}</label><button class="btn ghost" id="share" type="button">{s["share"]}</button><p class="note">{s["wheelNote"]} {s["linkNote"]}</p>') + opts(a=True) + "</main>"
    if k == "calendar":
        wd = {"ar": "الأحد الاثنين السبت", "en": "Sunday Monday Saturday", "es": "domingo lunes sábado", "fr": "dimanche lundi samedi", "de": "Sonntag Montag Samstag", "pt": "domingo segunda sábado", "tr": "Pazar Pazartesi Cumartesi", "id": "Minggu Senin Sabtu"}[L].split(" ")
        ws = "".join(f'<option value="{v}">{n}</option>' for v, n in ((1, wd[1]), (0, wd[0]), (6, wd[2])))
        a, b = ("›", "‹") if L == "ar" else ("‹", "›")
        return stage(f'<h1>{s["tabCalendar"]}</h1>{big("big", "")}<p id="main">&nbsp;</p><p id="sub">&nbsp;</p>') + "<main>" + sec("", f'<div class="calbar"><button class="btn ghost" id="prev" type="button" aria-label="{s["prev"]}">{a}</button><h2 id="title" aria-live="polite">&nbsp;</h2><button class="btn ghost" id="next" type="button" aria-label="{s["next"]}">{b}</button></div><div id="grid"></div><div id="info"><p class="result" id="selText"></p><p style="margin:0 0 10px" id="selMore"></p><a class="btn" id="cd" href="#" hidden>{s["toCount"]}</a></div><div class="row noprint" style="margin-top:16px"><button class="chip" id="vm" type="button">{s["month"]}</button><button class="chip" id="vy" type="button">{s["year"]}</button><button class="chip" id="today" type="button">{s["goToday"]}</button><button class="chip" id="print" type="button">{s["print"]}</button></div><label class="noprint" style="margin-top:14px;max-width:260px">{s["weekStart"]}<select id="ws">{ws}</select></label>') + "</main>"
    return "<main>" + f'<section><div class="wrap text"><h1>{s["about"]}</h1>' + "".join(f'<h2>{s[f"a{i}"]}</h2><p>{s[f"a{i}t"]}{" " + s["a5t"] if i == 2 else ""}</p>' for i in (1, 2, 3, 4)) + "</div></section></main>"

CSP = "default-src 'none'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; font-src 'self'; media-src 'self' blob:; connect-src 'self'; manifest-src 'self'; worker-src 'self' blob:; base-uri 'none'; form-action 'none'"

def lang_js(L):
    skip = ("ti", "a1", "a2", "a3", "a4", "a5")
    return "addEventListener('error',e=>{try{if(!sessionStorage.heal&&/\\/assets\\/t\\//.test(e.filename||(e.target&&(e.target.src||e.target.href))||'')){sessionStorage.heal=1;(self.caches?caches.keys().then(k=>Promise.all(k.map(x=>caches.delete(x)))):Promise.resolve()).finally(()=>location.reload())}}catch{}},true);\n" + "try{const o=JSON.parse(localStorage.getItem('time.opt')||'{}'),d=document.documentElement.dataset;d.theme=o.theme||'auto';if(performance.navigation&&performance.navigation.type===1)sessionStorage.removeItem('instX');d.inst=/iP(hone|ad|od)|Android|HarmonyOS|OpenHarmony/.test(navigator.userAgent)&&!navigator.standalone&&!matchMedia('(display-mode:standalone)').matches?(sessionStorage.instX?'2':'1'):'';d.color=/^(pink|lav|mint|sun|aqua|blue|blush|orange|clay|green)$/.test(o.color)?o.color:''}catch{}\n" + f"window.STR={json.dumps({a: b for a, b in STR[L].items() if not (a.startswith(skip) and a != 'time' and a != 'timeUp')}, ensure_ascii=False)};window.LANGS={OFFER};window.IW={json.dumps(INTL[L], ensure_ascii=False, separators=(',', ':'))};window.NAMES={json.dumps(NAMES.get(L, {}), ensure_ascii=False)};\n"

# tells search engines what the site is called
SITENAME = f'<script type="application/ld+json">{{"@context":"https://schema.org","@type":"WebSite","name":"Mind","url":"{SITE}/"}}</script>'

# Questions and answers shown under a tool (src/time/help.txt). Only in the HTML, never in the script files.
HELP = [l.split("|") for l in rd("help.txt").splitlines() if l and l[0] != "#"]
# The closed boxes (options, backup, quick answers) always sit together at the end of the page.
FOLD = re.compile(r'<section class="fold">.*?</section>', re.S)
def folds_last(h):
    f = FOLD.findall(h); return FOLD.sub("", h).replace("</main>", "".join(f) + "</main>")
def help_box(k, L):
    i = 2 + list(LANGS).index(L); rows = [(r[1], r[i]) for r in HELP if r[0] == k]
    if not rows: return ""
    return f'<section class="fold"><div class="wrap"><details class="opts help"><summary><h2>{e(HELP[0][i])}</h2></summary>' + "".join(f"<h3>{e(t)}</h3>" if q == "q" else f"<p>{e(t)}</p>" for q, t in rows) + "</details></div></section>"

def page(k, L):
    s, p = STR[L], pre(L); url = lambda l: SITE + pre(l) + SLUG[k]
    ti = s["about"] if k == "about" else s["ti" + cap(k)]
    de = s["a1t"] if k == "about" else (s["slogan"] + ". " + s["tiHome"] + ". " if k == "home" else s["d" + cap(k)] + " ") + s["free"]
    if k == "home": ti = s["brand"] + ": " + s["slogan"] + " | " + s["hoTitle"]
    if k == "about": ti += " | " + s["brand"]
    es = {a: e(b, quote=True) for a, b in s.items()}; svg = lambda t: f'<svg viewBox="0 0 24 24" aria-hidden="true">{ICON[t]}</svg>'
    dock = "".join(f'<a href="{p}{SLUG[t]}"{" aria-current=page" if t == k else ""}>{svg(t)}<span>{es["shHome"] if t == "home" else es["tab" + cap(t)]}</span></a>' for t in ("home", "day", "challenge", "relax")) + f'<a class="openall" href="#all" role="button" aria-haspopup="dialog">{svg("all")}<span>{es["shAll"]}</span></a>'
    app = lambda t: f'<li><a class="app {GCLS[t]}" href="{p}{SLUG[t]}" title="{es["d" + cap(t)]}"{" aria-current=page" if t == k else ""}><i class="ic">{svg(t)}</i><span>{es["tab" + cap(t)]}</span></a></li>'
    sheet = f'<div class="sheet" id="all" hidden role="dialog" aria-modal="true" aria-label="{es["tools"]}"><div class="panel"><div class="phead"><input id="aq" type="search" autocomplete="off" placeholder="{es["shFind"]}" aria-label="{es["shFind"]}"><button class="x close" type="button" aria-label="{es["close"]}">×</button></div><nav aria-label="{es["tools"]}">' + "".join(f'<div class="agroup"><h2>{es[g]}</h2><ul>{"".join(app(t) for t in ts)}</ul></div>' for g, ts in GROUPS) + f'</nav><p id="anone" class="note" hidden>{es["noHit"]}</p><h2>{es["clr"]}</h2>{COLORS(es)}</div></div>'
    alt = "".join(f'<link rel="alternate" hreflang="{l}" href="{url(l)}">' for l in LANGS)
    return f'''<!doctype html>
<html lang="{L}" dir="{"rtl" if L == "ar" else "ltr"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1,viewport-fit=cover">
<meta http-equiv="Content-Security-Policy" content="{CSP}"><meta name="referrer" content="strict-origin-when-cross-origin">
<title>{e(ti)}</title><meta name="description" content="{e(de)}">
<link rel="canonical" href="{url(L)}">{alt}<link rel="alternate" hreflang="x-default" href="{url("en")}">
<meta property="og:title" content="{e(ti)}"><meta property="og:description" content="{e(de)}"><meta property="og:url" content="{url(L)}"><meta property="og:type" content="website"><meta property="og:image" content="{SITE}/assets/t/og/{L}-{k if k in OG else "home"}.jpg"><meta property="og:image:width" content="1200"><meta property="og:image:height" content="630"><meta property="og:image:alt" content="{e(ti)}"><meta property="og:site_name" content="Mind"><meta name="twitter:card" content="summary_large_image">
<meta name="theme-color" content="#1565ac"><link rel="manifest" href="/assets/t/{L}.webmanifest"><link rel="icon" href="/favicon.ico" sizes="48x48"><link rel="icon" href="/assets/t/icon-192.png" type="image/png" sizes="192x192"><link rel="icon" href="/assets/t/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" sizes="180x180" href="/assets/t/icon-180.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Mind"><meta name="format-detection" content="telephone=no">
<link rel="stylesheet" href="/assets/t/v/{VER}/app.css"><script src="/assets/t/v/{VER}/lang-{L}.js"></script>
{SITENAME if k == "home" else ""}</head><body data-page="{k}">
<header class="top"><div class="wrap"><div class="bar"><a class="brand" href="{p}"><span>{e(s["brand"])}</span><small>{e(s["slogan"])}</small></a><nav class="dock" aria-label="{es["tools"]}">{dock}</nav><button class="find inst2" id="instTop" type="button" aria-label="{es["install"]}"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 4v10.500M7.500 10.500L12 15l4.500-4.500M4.500 16.500V19a1.500 1.500 0 001.500 1.500h12a1.500 1.500 0 001.500-1.500v-2.500"/></svg></button><button class="find openall" type="button" aria-label="{es["shFind"]}"><svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="6.500"/><path d="M16 16l4.500 4.500"/></svg></button><select id="lang" aria-label="{e(s["language"])}">{"".join(f'<option value="{l}" lang="{l}"{" selected" if l == L else ""}>{n}</option>' for l, n in LANGS.items())}</select></div></div></header>
<div class="ibar" id="instBar"><img src="/assets/t/icon-192.png" width="38" height="38" alt=""><b>{es["inTitle"]}</b><button class="btn" id="instGo" type="button">{es["inGo"]}</button><button class="x" id="instX" type="button" aria-label="{es["close"]}">×</button></div>
{folds_last(body(k, L).replace("</main>", help_box(k, L) + "</main>"))}
<footer><div class="wrap"><button class="btn ghost" id="install" type="button" hidden>{e(s["install"])}</button><br><a href="{p}about/">{e(s["about"])}</a>{f""" · <a href="{p}support/">♥ {e(s["tabSupport"])}</a>""" if SUPPORT and k != "support" else ""}<div class="langs">{"".join(f'<a href="{pre(l)}{SLUG[k]}" lang="{l}" hreflang="{l}">{n}</a>' for l, n in LANGS.items() if l != L)}</div></div></footer>
{sheet}
<script src="/assets/t/v/{VER}/app.js" defer></script>
</body></html>
'''

def out(rel, s):
    f = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, "w", encoding="utf-8").write(s)

def older(src, kind):
    """Rewrite new syntax for older phones (iOS 12+, Chromium 61+) and minify. Needs: cd tools/node && npm install"""
    exe = os.path.join(ROOT, "tools/node/node_modules/.bin/esbuild")
    o = subprocess.run([exe, "--loader=" + kind, "--minify", "--charset=utf8", "--target=es2017,chrome61,safari11", "--supported:destructuring=true", "--log-level=error"], input=src, capture_output=True, text=True, encoding="utf-8", check=True).stdout
    if kind != "css": return o
    # a plain value first, for browsers that skip a declaration they do not understand
    def plain(v):
        def arg(m, pick):
            d, a, cur = 0, [], ""
            for c in m:
                if c == "," and not d: a.append(cur); cur = ""; continue
                d += (c == "(") - (c == ")"); cur += c
            return plain((a + [cur])[pick])
        while True:
            m = re.search(r"\b(clamp|min|max)\(", v)
            if not m: return v
            d, i = 1, m.end()
            while d: d += (v[i] == "(") - (v[i] == ")"); i += 1
            v = v[:m.start()] + arg(v[m.end():i - 1], {"clamp": 1, "min": 0, "max": 0}[m.group(1)]) + v[i:]
    def fix(m):
        k, v = m.group(1), m.group(2)
        if "minmax(" in v or "env(" in v or "calc(" in v and "min(" not in v: return m.group(0)
        if re.search(r"\b(clamp|min|max)\(", v): return f"{k}:{plain(v)};{k}:{v}"
        if k == "gap": return f"grid-gap:{v};gap:{v}"
        if k == "overflow-wrap" and v == "anywhere": return f"overflow-wrap:break-word;{k}:{v}"
        return m.group(0)
    return re.sub(r"(?<=[{;])([a-z-]+):([^;{}]+)", fix, o)

def build():
    # read by Cloudflare Pages: security headers, and versioned files are kept by the browser for a year
    out("_headers", """/*
  X-Content-Type-Options: nosniff
  X-Frame-Options: DENY
  Content-Security-Policy: frame-ancestors 'none'
  Permissions-Policy: camera=(), microphone=(), geolocation=(), payment=(), usb=()
/assets/t/v/*
  Cache-Control: public, max-age=31536000, immutable
/assets/t/snd/toys-*
  Cache-Control: public, max-age=31536000, immutable
/sw.js
  Cache-Control: no-cache
""")
    # shown for wrong addresses; without it some hosts answer every wrong address with the home page
    out("404.html", f'''<!doctype html>
<html lang="ar" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><meta name="robots" content="noindex">
<meta http-equiv="Content-Security-Policy" content="{CSP}"><title>الصفحة مش موجودة | {e(STR["ar"]["brand"])}</title><link rel="icon" href="/assets/t/icon.svg" type="image/svg+xml"><link rel="stylesheet" href="/assets/t/v/{VER}/app.css"></head>
<body><main><section><div class="wrap text"><h1>الصفحة مش موجودة</h1><p>يمكن الرابط اتغيّر أو فيه حرف غلط.</p><p><a class="btn" href="/">افتح الصفحة الرئيسية</a></p></div></section>
<section lang="en" dir="ltr"><div class="wrap text"><h2>Page not found</h2><p>The link may have changed or been mistyped.</p><p><a class="btn" href="/en/">Go to the home page</a></p></div></section></main></body></html>
''')
    urls = []
    for L in LANGS:
        for k, sl in SLUG.items():
            out((pre(L) + sl)[1:] + "index.html", page(k, L)); urls.append(pre(L) + sl)
        out(f"assets/t/{L}.webmanifest", json.dumps({"name": STR[L]["brand"], "short_name": STR[L]["brand"], "lang": L, "dir": "rtl" if L == "ar" else "ltr", "id": pre(L), "start_url": pre(L), "description": STR[L]["tiHome"], "categories": ["productivity", "lifestyle", "utilities"], "scope": "/", "display": "standalone", "background_color": "#1565ac", "theme_color": "#1565ac", "shortcuts": [{"name": STR[L]["tab" + cap(t)], "url": pre(L) + SLUG[t], "icons": [{"src": "/assets/t/icon-192.png", "sizes": "192x192"}]} for t in ("day", "challenge", "timer", "notes")], "icons": [{"src": f"/assets/t/icon-{z}.png", "sizes": f"{z}x{z}", "type": "image/png"} for z in (192, 512)] + [{"src": "/assets/t/icon-mask.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable"}], "screenshots": [{"src": f"/assets/t/shot-{x}-{i}.jpg", "sizes": "780x1560", "type": "image/jpeg", "form_factor": "narrow"} for x in ["ar" if L == "ar" else "en"] for i in (1, 2, 3)]}, ensure_ascii=False))
    for L in LANGS: out(f"assets/t/v/{VER}/lang-{L}.js", older(lang_js(L), "js"))
    tcss = json.dumps(older(rd("trip.css"), "css"), ensure_ascii=False)
    for L in LANGS: out(f"assets/t/v/{VER}/trip-{L}.js", older(f"window.TRIPT={json.dumps(TRIP[L], ensure_ascii=False)};window.TRIPCSS={tcss};\n" + rd("trip.js"), "js"))
    out(f"assets/t/v/{VER}/app.js", older(js, "js")); out(f"assets/t/v/{VER}/app.css", older(css, "css").replace("url(readex", "url(../../readex"))
    hist = os.path.join(ROOT, "assets/t/v/versions.json"); old = json.load(open(hist)) if os.path.exists(hist) else []
    keep = ([VER] + [v for v in old if v != VER])[:4]; out("assets/t/v/versions.json", json.dumps(keep))
    for v in os.listdir(os.path.dirname(hist)):
        if v not in keep and v != "versions.json": shutil.rmtree(os.path.join(os.path.dirname(hist), v))
    files = [f"/assets/t/v/{VER}/app.css", f"/assets/t/v/{VER}/app.js"] + [f"/assets/t/readex-pro-{x}-wght-normal.woff2" for x in ("arabic", "latin", "latin-ext")] + [f"/assets/t/snd/{q}-{x}.mp3" for q in ("lo", "hi") for x in ("s1", "s2", "s3", "s4", "s5", "s6", "s7", "s8", "tick", "none")] + [json.loads(rd("toys.json"))["file"], "/assets/t/icon-192.png"]
    # A page already on the phone opens at once and is refreshed in the background, so a tap never waits for the network.
    # Only the time pages are handled. The visitor's own language is saved for offline use.
    out("sw.js", f'''const C='time-{VER}',A={json.dumps(files)},P=new Set({json.dumps(urls)});
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(A)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('time-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('message',e=>{{if(Array.isArray(e.data))e.waitUntil(caches.open(C).then(c=>Promise.all(e.data.filter(p=>P.has(p)||p.startsWith('/assets/t/v/')).map(p=>c.match(p).then(r=>r||c.add(p))))).catch(()=>{{}}));}});
self.addEventListener('fetch',e=>{{const u=new URL(e.request.url);if(e.request.method!=='GET'||u.origin!==location.origin)return;
if(A.includes(u.pathname+u.search))e.respondWith(caches.match(u.pathname+u.search).then(r=>r||fetch(e.request)));
else if(u.pathname.startsWith('/assets/t/v/'))e.respondWith(caches.match(u.pathname+u.search).then(r=>r||fetch(e.request).then(r=>{{if(r.ok){{const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(u.pathname+u.search,k)));}}return r;}})));
else if(P.has(u.pathname)){{const old=()=>caches.match(u.pathname),net=fetch(e.request.mode==='navigate'?new Request(u.pathname,{{cache:'no-cache'}}):e.request).then(r=>{{if(r.ok&&!r.redirected){{const k=r.clone();e.waitUntil(caches.open(C).then(c=>c.put(u.pathname,k)).catch(()=>{{}}));}}return r;}});
e.waitUntil(net.catch(()=>{{}}));e.respondWith(/^(reload|no-cache)$/.test(e.request.cache)?net.catch(()=>old().then(r=>r||Response.error())):old().then(r=>r||net));}}}});
''')
    return urls
