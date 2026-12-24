#!/usr/bin/env python3
"""يولّد موقع أدوات الوقت (الصفحة الرئيسية وأدواتها) عربي وإنجليزي. المصدر في src/time.
التشغيل: python3 tools/build.py (بيولّد صفحات Mind وبعدها الملف ده)."""
import hashlib, html, json, os, re, shutil

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
SRC = os.path.join(ROOT, "src", "time")
SITE = "https://mind-egypt.com"
e = html.escape
rd = lambda n: open(os.path.join(SRC, n), encoding="utf-8").read()

js = "(()=>{'use strict';\n" + rd("lib.js") + rd("cities.js") + rd("app.js") + "})();\n"
css = rd("app.css")
VER = hashlib.sha256((js + css).encode()).hexdigest()[:10]

ORDER = ["timer", "focus", "world", "countdown", "meeting"]
SLUG = {"home": "", "timer": "timer/", "focus": "focus/", "world": "world-clock/", "countdown": "countdown/", "meeting": "meeting/", "about": "about/"}
P = {
"ar": {
 "brand": "أدوات الوقت", "other": "English", "nav": "الأدوات",
 "tab": {"timer": "تايمر", "focus": "مذاكرة", "world": "المدن", "countdown": "عد تنازلي", "meeting": "مواعيد"},
 "home": ("أدوات الوقت: تايمر، ساعة المدن، عد تنازلي ومواعيد", "الساعة والتاريخ دلوقتي، وتايمر مجاني، ومؤقت مذاكرة، وتوقيت مدن العالم، وعد تنازلي تبعته بلينك. من غير تسجيل."),
 "timer": ("تايمر أونلاين بصوت وساعة إيقاف", "تايمر مجاني بصوت وشاشة كاملة، وتقدر تشغّل كذا تايمر مع بعض. ومعاه ساعة إيقاف باللفات."),
 "focus": ("مؤقت مذاكرة وتركيز (بومودورو)", "مؤقت بومودورو مجاني: 25 دقيقة تركيز و5 راحة، وبيحسب دقايقك كل يوم وأيامك المتتالية."),
 "world": ("الساعة كام دلوقتي في مدن العالم وفرق التوقيت", "شوف الساعة دلوقتي في القاهرة والرياض ودبي ولندن ونيويورك وأكتر من 100 مدينة، وفرق التوقيت بينك وبينها."),
 "countdown": ("عد تنازلي لأي مناسبة وتبعته بلينك", "اعمل عد تنازلي لفرح أو سفر أو امتحان في ثواني، وابعته بلينك أو احفظه صورة."),
 "meeting": ("تحويل ميعاد لتوقيت كل بلد بلينك واحد", "حدد ميعاد المكالمة مرة واحدة وابعت اللينك، وكل واحد يشوفه بتوقيت بلده ويضيفه لتقويمه."),
 "about": ("عن الموقع والخصوصية", "الموقع بيشتغل إزاي، وإيه اللي بيتحفظ على جهازك."),
},
"en": {
 "brand": "Time Tools", "other": "العربية", "nav": "Tools",
 "tab": {"timer": "Timer", "focus": "Focus", "world": "Cities", "countdown": "Countdown", "meeting": "Meeting"},
 "home": ("Time Tools: timer, world clock, countdown and meeting times", "Today's time and date, a free timer, a focus timer, city times and countdowns you can share by link. No sign-up."),
 "timer": ("Online timer with sound, and a stopwatch", "A free online timer with sound and full screen. Run several timers at once, or use the stopwatch with laps."),
 "focus": ("Focus and study timer (Pomodoro)", "A free Pomodoro timer: 25 minutes of focus, 5 of rest. It counts your minutes each day and your daily streak."),
 "world": ("What time is it now? World clock and time difference", "See the time now in Cairo, Riyadh, Dubai, London, New York and over 100 more cities, with the difference from you."),
 "countdown": ("Countdown to any date, shared by link", "Make a countdown to a wedding, trip or exam in seconds. Share it as a link or save it as an image."),
 "meeting": ("Meeting time converter: one link, every time zone", "Set a call time once and share the link. Everyone sees it in their own time zone and can add it to a calendar."),
 "about": ("About and privacy", "How the site works and what is kept on your device."),
}}

def body(k, L):
    A = L == "ar"; t = lambda a, b: a if A else b
    pre = "/" if A else "/en/"
    day = '<div class="day" aria-hidden="true"><b></b></div>'
    if k == "home":
        items = [("timer", t("تايمر وساعة إيقاف", "Timer and stopwatch"), t("بصوت وشاشة كاملة، وكذا تايمر مع بعض.", "Sound, full screen, and several timers at once.")),
                 ("focus", t("مؤقت المذاكرة", "Focus timer"), t("تركيز وراحة، وبيحسب دقايقك وأيامك المتتالية.", "Work and rest rounds, with your minutes and streak.")),
                 ("world", t("ساعة المدن", "City clocks"), t("الساعة كام دلوقتي في أي مدينة، والفرق بينك وبينها.", "The time in any city, and how far it is from yours.")),
                 ("countdown", t("عد تنازلي", "Countdown"), t("لفرح أو سفر أو امتحان، تبعته بلينك أو صورة.", "For a wedding, trip or exam. Share a link or an image.")),
                 ("meeting", t("ميعادنا الساعة كام عندك؟", "Meeting time"), t("لينك واحد، وكل واحد يشوف الميعاد بتوقيت بلده.", "One link shows everyone the time where they are."))]
        q = "".join(f'<a class="chip" href="{pre}timer/#m={m}">{m} {t("دقيقة" if m > 10 else "دقايق", "min")}</a>' for m in (3, 5, 10, 25, 45, 60))
        return f'''<div class="stage"><div class="wrap"><h1>{t("الساعة دلوقتي", "The time now")}</h1><div class="big"><span class="num" id="clock">--:--</span></div><p id="date">&nbsp;</p><p id="where">&nbsp;</p></div>{day}</div>
<main><section><div class="wrap"><h2>{t("ابدأ تايمر", "Start a timer")}</h2><div class="chips">{q}</div></div></section>
<section><div class="wrap"><h2>{t("كل الأدوات", "All tools")}</h2><ul class="tools">{"".join(f'<li><a href="{pre}{SLUG[s]}"><b>{a}</b><span>{b}</span></a></li>' for s, a, b in items)}</ul></div></section></main>'''
    ctl = f'<button class="btn" id="go" type="button">{t("ابدأ", "Start")}</button>'
    full = f'<button class="btn ghost" id="full" type="button">{t("ملء الشاشة", "Full screen")}</button>'
    if k == "timer":
        ch = "".join(f'<button class="chip" type="button" data-min="{m}">{m} {t("دقيقة" if m > 10 or m == 1 else "دقايق", "min")}</button>' for m in (1, 3, 5, 10, 15, 25, 30, 45, 60))
        return f'''<div class="stage"><div class="wrap"><h1>{t("تايمر", "Timer")}</h1><div class="big" ><span class="num" id="big">05:00</span></div><p id="main" role="status"></p><div class="row mid">{ctl}<button class="btn ghost" id="reset" type="button">{t("من الأول", "Reset")}</button>{full}</div></div>{day}</div>
<main><section><div class="wrap"><h2>{t("اختار المدة", "Choose a length")}</h2><div class="chips">{ch}</div>
<form id="set" novalidate><div class="hms"><label>{t("ساعات", "Hours")}<input id="h" type="number" inputmode="numeric" min="0" max="99" placeholder="0"></label><label>{t("دقايق", "Minutes")}<input id="m" type="number" inputmode="numeric" min="0" placeholder="0"></label><label>{t("ثواني", "Seconds")}<input id="s" type="number" inputmode="numeric" min="0" placeholder="0"></label></div>
<label>{t("اسم التايمر (اختياري)", "Timer name (optional)")}<input id="name" maxlength="40" autocomplete="off"></label><p class="err" id="err" role="alert" hidden></p>
<div class="row" style="margin-top:12px"><button class="btn" id="start" type="submit">{t("ابدأ المدة دي", "Start this timer")}</button><button class="btn ghost" id="add" type="submit">{t("شغّله مع الأول", "Run it alongside")}</button></div></form>
<ul class="list" id="more"></ul><p class="note">{t("سيب الصفحة مفتوحة عشان تسمع الصوت. لو قفلت شاشة الموبايل، الصوت ممكن مايشتغلش.", "Keep this page open to hear the alarm. It may not sound while your phone is locked.")}</p></div></section>
<section><div class="wrap"><h2>{t("ساعة إيقاف", "Stopwatch")}</h2><div class="row"><span class="num" id="sw" style="font-size:44px;min-width:5em">00:00.0</span><button class="btn" id="sgo" type="button">{t("ابدأ", "Start")}</button><button class="btn ghost" id="slap" type="button">{t("من الأول", "Reset")}</button></div><ul class="list" id="laps"></ul></div></section></main>'''
    if k == "focus":
        cf = "".join(f'<label>{n}<input id="c{i}" type="number" inputmode="numeric" min="1" max="180"></label>' for i, n in (("f", t("تركيز (دقيقة)", "Focus (min)")), ("b", t("راحة قصيرة", "Short break")), ("l", t("راحة طويلة", "Long break"))))
        return f'''<div class="stage"><div class="wrap"><h1 id="phase" role="status">{t("تركيز", "Focus")}</h1><div class="big"><span class="num" id="big">25:00</span></div><div class="dots" id="dots" aria-hidden="true"><i></i><i></i><i></i><i></i></div><div class="row mid" style="margin-top:16px">{ctl}<button class="btn ghost" id="skip" type="button">{t("عدّي", "Skip")}</button>{full}</div></div>{day}</div>
<main><section><div class="wrap"><h2>{t("تركيزك", "Your focus")}</h2><div class="stats"><div><b id="today">0</b>{t("دقيقة النهارده", "minutes today")}</div><div><b id="week">0</b>{t("دقيقة في 7 أيام", "minutes in 7 days")}</div><div><b id="streak">0</b>{t("أيام ورا بعض", "day streak")}</div></div><div class="bars" id="bars" role="img"></div><p class="note">{t("السجل محفوظ على جهازك بس.", "Your history stays on this device only.")} <button class="x" style="font-size:14px;text-decoration:underline" id="wipe" type="button">{t("امسح السجل", "Delete history")}</button></p></div></section>
<section><div class="wrap"><h2>{t("غيّر المدد", "Change the lengths")}</h2><div class="hms">{cf}</div></div></section>
<section><div class="wrap text"><h2>{t("إزاي تذاكر بيه؟", "How to use it")}</h2><p>{t("اختار مهمة واحدة وابدأ التركيز. لما الوقت يخلص، ابدأ الراحة. بعد 4 مرات تركيز، هتلاقي راحة أطول.", "Pick one task and start. When the time is up, start your break. After four focus rounds you get a longer one.")}</p></div></section></main>'''
    pick = lambda i, b, l: f'<label>{l}<input id="{i}" autocomplete="off" placeholder="{t("مثال: لندن", "e.g. London")}"></label><div class="results" id="{b}" hidden></div>'
    if k == "world":
        return f'''<div class="stage"><div class="wrap"><h1 id="where">{t("توقيتك", "Your time")}</h1><div class="big"><span class="num" id="clock">--:--</span></div><p id="date">&nbsp;</p></div>{day}</div>
<main><section><div class="wrap"><h2>{t("الساعة في المدن", "Time in your cities")}</h2><ul class="list" id="cities"></ul><p id="none" hidden>{t("مفيش مدن. ضيف أول مدينة من تحت.", "No cities yet. Add your first one below.")}</p>
<label style="margin-top:14px">{t("شوف وقت تاني: ", "See another time: ")}<b id="shiftText"></b><input id="shift" type="range" min="-720" max="720" step="15" value="0"></label><button class="btn ghost" id="now" type="button" hidden>{t("ارجع لدلوقتي", "Back to now")}</button></div></section>
<section><div class="wrap"><h2>{t("ضيف مدينة", "Add a city")}</h2>{pick("find", "hits", t("اسم المدينة أو البلد", "City or country"))}</div></section>
<section><div class="wrap text"><h2>{t("فرق التوقيت بيتغير ليه؟", "Why the difference changes")}</h2><p>{t("بلاد كتير بتقدّم الساعة في الصيف وترجّعها في الشتا، وكل بلد ليها ميعاد مختلف. الموقع بياخد القواعد دي من متصفحك، فخلّي المتصفح محدّث.", "Many countries move their clocks in summer, on different dates. This page uses the rules built into your browser, so keep it up to date.")}</p></div></section></main>'''
    u = "".join(f'<div><span class="num" id="{i}">0</span><small>{n}</small></div>' for i, n in (("dd", t("يوم", "days")), ("hh", t("ساعة", "hours")), ("mm", t("دقيقة", "min")), ("ss", t("ثانية", "sec"))))
    sh = f'<button class="btn" id="share" type="button">{t("ابعت اللينك", "Share link")}</button>'
    if k == "countdown":
        return f'''<div class="stage" id="view"><div class="wrap"><h1 class="title" id="name">{t("فاضل كام يوم؟", "How long until…?")}</h1><div class="units" id="units" hidden>{u}</div><p id="when"></p><div class="row mid" id="acts" style="margin-top:16px" hidden>{sh}<button class="btn ghost" id="img" type="button">{t("احفظه صورة", "Save image")}</button></div></div>{day}</div>
<main><section><div class="wrap"><h2 id="mk">{t("اعمل العد التنازلي بتاعك", "Make your countdown")}</h2><form id="make"><div class="fields"><label class="wide">{t("المناسبة", "Event")}<input id="n" maxlength="60" autocomplete="off" placeholder="{t("مثال: فرح أحمد ومنى", "e.g. Our trip to Rome")}"></label><label>{t("التاريخ", "Date")}<input id="d" type="date" required></label><label>{t("الساعة", "Time")}<input id="tm" type="time" value="00:00"></label></div><button class="btn" type="submit">{t("اعمل العد التنازلي", "Make countdown")}</button></form><p class="note">{t("الاسم والميعاد مكتوبين جوه اللينك نفسه، ومابيتبعتوش لينا. أي حد معاه اللينك يقدر يشوفهم.", "The name and date live inside the link and are never sent to us. Anyone with the link can see them.")}</p></div></section></main>'''
    if k == "meeting":
        return f'''<div class="stage" id="view"><div class="wrap"><h1 class="title" id="name">{t("ميعادنا الساعة كام عندك؟", "What time is it for you?")}</h1><div class="big"><span class="num" id="big" hidden></span></div><p id="when"></p><div class="row mid" id="acts" style="margin-top:16px" hidden>{sh}<button class="btn ghost" id="cal" type="button">{t("ضيفه للتقويم", "Add to calendar")}</button></div></div>{day}</div>
<main><section id="table" hidden><div class="wrap"><h2>{t("الميعاد في باقي المدن", "The same moment elsewhere")}</h2><ul class="list" id="cities"></ul>{pick("find", "hits", t("ضيف مدينة", "Add a city"))}</div></section>
<section><div class="wrap"><h2 id="mk">{t("حدد الميعاد", "Set the time")}</h2><form id="make"><div class="fields"><label class="wide">{t("اسم الميعاد (اختياري)", "Meeting name (optional)")}<input id="n" maxlength="60" autocomplete="off" placeholder="{t("مثال: مكالمة العيلة", "e.g. Family call")}"></label><label>{t("التاريخ", "Date")}<input id="d" type="date" required></label><label>{t("الساعة", "Time")}<input id="tm" type="time" value="20:00" required></label><div class="wide"><p style="margin:0 0 6px">{t("بتوقيت: ", "Time zone: ")}<b id="zone"></b></p>{pick("zfind", "zhits", t("غيّر المدينة", "Change city"))}</div></div><button class="btn" type="submit">{t("اعمل اللينك", "Make the link")}</button></form><p class="note">{t("الميعاد مكتوب جوه اللينك نفسه، ومابيتبعتش لينا.", "The time lives inside the link and is never sent to us.")}</p></div></section></main>'''
    ps = [(t("إيه الموقع ده؟", "What is this?"), t("أدوات وقت مجانية بالعربي والإنجليزي، بيديرها فرد في مصر. مش محتاجة تسجيل، وبعد أول زيارة معظمها بيفتح من غير نت.", "Free time tools in Arabic and English, run by one person in Egypt. There is no sign-up, and after your first visit most of it opens offline.")),
          (t("إيه اللي بيتحفظ؟", "What is stored?"), t("التايمرات والمدن وسجل المذاكرة بتتحفظ في متصفحك على جهازك، ومابتتبعتش لينا. تقدر تمسحها من إعدادات المتصفح.", "Your timers, cities and focus history are saved in your browser, on your device. They are not sent to us. You can clear them in your browser settings.")),
          (t("ومين يشوف زيارتي؟", "Who sees my visit?"), t("الموقع متستضاف على GitHub Pages، وGitHub ممكن يسجّل عنوان الـIP لأسباب أمنية. دلوقتي مفيش إعلانات ولا أدوات تتبع. لو ده اتغير، هنكتبه هنا.", "The site is hosted on GitHub Pages, and GitHub may log IP addresses for security. There are no ads or tracking tools today. If that changes, this page will say so.")),
          (t("دقة المواعيد", "Accuracy"), t("الأدوات بتعتمد على ساعة جهازك وقواعد التوقيت في متصفحك. لو ساعة الجهاز غلط، النتيجة هتطلع غلط. ماتعتمدش عليها وحدها في حاجة طبية أو خطيرة.", "The tools rely on your device clock and your browser's time-zone rules. If your clock is wrong, results will be too. Do not rely on them alone for anything medical or safety-critical."))]
    return f'<main><section><div class="wrap text"><h1>{P[L]["about"][0]}</h1>' + "".join(f"<h2>{a}</h2><p>{b}</p>" for a, b in ps) + "</div></section></main>"

def page(k, L):
    p, A = P[L], L == "ar"; pre = "/" if A else "/en/"
    ti, de = p[k]; ar, en = SITE + "/" + SLUG[k], SITE + "/en/" + SLUG[k]; me = ar if A else en
    tabs = "".join(f'<a href="{pre}{SLUG[s]}"{" aria-current=page" if s == k else ""}>{p["tab"][s]}</a>' for s in ORDER)
    mind = "/mind/" if A else "/en/mind/"
    return f'''<!doctype html>
<html lang="{L}" dir="{"rtl" if A else "ltr"}">
<head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>{e(ti)}</title><meta name="description" content="{e(de)}">
<link rel="canonical" href="{me}"><link rel="alternate" hreflang="ar" href="{ar}"><link rel="alternate" hreflang="en" href="{en}"><link rel="alternate" hreflang="x-default" href="{en}">
<meta property="og:title" content="{e(ti)}"><meta property="og:description" content="{e(de)}"><meta property="og:url" content="{me}"><meta property="og:type" content="website"><meta property="og:image" content="{SITE}/assets/t/icon-512.png">
<meta name="theme-color" content="#1565ac"><link rel="manifest" href="/assets/t/{L}.webmanifest"><link rel="icon" href="/assets/t/icon.svg" type="image/svg+xml"><link rel="apple-touch-icon" href="/assets/t/icon-192.png">
<link rel="stylesheet" href="/assets/t/app.css?v={VER}">
</head><body data-page="{k}">
<header class="top"><div class="wrap"><div class="bar"><a class="brand" href="{pre}">{p["brand"]}</a><a class="lang" lang="{"en" if A else "ar"}" href="{"/en/" if A else "/"}{SLUG[k]}">{p["other"]}</a></div><nav class="tabs" aria-label="{p["nav"]}">{tabs}</nav></div></header>
{body(k, L)}
<footer><div class="wrap"><a href="{pre}about/">{e(p["about"][0])}</a><a href="{mind}">{"تطبيق Mind للسناتر" if A else "Mind app for tutoring centers"}</a></div></footer>
<script src="/assets/t/app.js?v={VER}" defer></script>
</body></html>
'''

def out(rel, s):
    f = os.path.join(ROOT, rel); os.makedirs(os.path.dirname(f), exist_ok=True); open(f, "w", encoding="utf-8").write(s)

def build():
    urls = []
    for L in ("ar", "en"):
        for k, s in SLUG.items():
            rel = ("" if L == "ar" else "en/") + s; out(rel + "index.html", page(k, L)); urls.append("/" + rel)
        out(f"assets/t/{L}.webmanifest", json.dumps({"name": P[L]["brand"], "short_name": P[L]["brand"], "lang": L, "dir": "rtl" if L == "ar" else "ltr", "start_url": "/" if L == "ar" else "/en/", "scope": "/", "display": "standalone", "background_color": "#1565ac", "theme_color": "#1565ac", "icons": [{"src": f"/assets/t/icon-{z}.png", "sizes": f"{z}x{z}", "type": "image/png"} for z in (192, 512)]}, ensure_ascii=False))
    out("assets/t/app.js", js); out("assets/t/app.css", css)
    files = urls + [f"/assets/t/app.css?v={VER}", f"/assets/t/app.js?v={VER}", "/assets/t/readex-pro-arabic-wght-normal.woff2", "/assets/t/readex-pro-latin-wght-normal.woff2"]
    # Only the time pages are handled; Mind's pages always go straight to the network.
    out("sw.js", f'''const C='time-{VER}',F={json.dumps(files)};
self.addEventListener('install',e=>e.waitUntil(caches.open(C).then(c=>c.addAll(F)).then(()=>self.skipWaiting())));
self.addEventListener('activate',e=>e.waitUntil(caches.keys().then(k=>Promise.all(k.filter(x=>x.startsWith('time-')&&x!==C).map(x=>caches.delete(x)))).then(()=>self.clients.claim())));
self.addEventListener('fetch',e=>{{const u=new URL(e.request.url),p=u.pathname+(u.pathname.startsWith('/assets/t/')?u.search:'');if(e.request.method!=='GET'||u.origin!==location.origin||!F.includes(p))return;
e.respondWith(p.startsWith('/assets/')?caches.match(p).then(r=>r||fetch(e.request)):fetch(e.request).catch(()=>caches.match(p)));}});
''')
    return urls
