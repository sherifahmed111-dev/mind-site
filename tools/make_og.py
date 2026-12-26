"""Link preview pictures (1200x630) in every language -> assets/t/og/. Needs playwright. Run when a name, a slogan or the look changes."""
import base64, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
import time_site as T
from playwright.sync_api import sync_playwright
A = os.path.join(T.ROOT, "assets/t/"); b64 = lambda f: base64.b64encode(open(A + f, "rb").read()).decode()
FONT = "".join(f"@font-face{{font-family:R{i};src:url(data:font/woff2;base64,{b64(f'readex-pro-{n}-wght-normal.woff2')});font-weight:160 700}}" for i, n in enumerate(("arabic", "latin", "latin-ext")))
LOOK = {"home": ("#2f78c4", "#123c78"), "challenge": ("#7a55e0", "#3d2390"), "relax": ("#e2557f", "#93205f"), "until": ("#d9681e", "#8f2f14"), "hijri": ("#138a72", "#0a4a50"), "break": ("#b5542a", "#6a1f3e"), "timer": ("#c96a12", "#7a2f12"), "focus": ("#a8483a", "#5a1c45"), "diary": ("#c2458f", "#642080"), "sounds": ("#2c7fb8", "#173f78"), "wheel": ("#3c7a3a", "#14514f"), "countdown": ("#5a5fd6", "#2a2478"), "meeting": ("#1f8a8a", "#14456a")}
BUB = "".join(f'<i style="width:{w}px;height:{w}px;left:{x}px;top:{y}px"></i>' for w, x, y in ((150, -40, -30), (90, 1080, 40), (210, 1040, 440), (60, 130, 520), (44, 860, 70), (74, 300, 40)))
os.makedirs(A + "og", exist_ok=True)
with sync_playwright() as pw:
    b = pw.chromium.launch(executable_path=os.environ.get("CHROME", "/usr/bin/google-chrome")); p = b.new_page(viewport={"width": 1200, "height": 630})
    for L in T.LANGS:
        s = T.STR[L]; D = "rtl" if L == "ar" else "ltr"
        for k in T.OG:
            c1, c2 = LOOK[k]; name = s["slogan"] if k == "home" else s["tab" + T.cap(k)]; line = s.get("og" + T.cap(k)) or s["d" + T.cap(k)]
            icon = f'<img src="data:image/png;base64,{b64("icon-192.png")}">' if k == "home" else f'<svg viewBox="0 0 24 24">{T.ICON[k]}</svg>'
            p.set_content(f'<html><style>html{{overflow:hidden}}{FONT}*{{margin:0;box-sizing:border-box}}body{{width:1200px;height:630px;overflow:hidden;position:relative;font-family:R0,R1,R2,sans-serif;color:#fff;background:linear-gradient(155deg,{c1},{c2});display:flex;flex-direction:column;align-items:center;justify-content:center;text-align:center;padding:0 110px 40px}}i{{position:absolute;border-radius:50%;background:radial-gradient(circle at 34% 28%,#ffffffb3,#ffffff2e 32%,#ffffff17 70%,#ffffff40);box-shadow:inset 0 0 0 2px #ffffff59}}svg,img{{width:150px;height:150px;fill:none;stroke:#fff;stroke-width:1.5;stroke-linecap:round;stroke-linejoin:round}}img{{border-radius:36px;box-shadow:0 0 0 5px #ffffffd9,0 14px 40px #0005}}h1{{font-size:94px;font-weight:700;line-height:1.3;margin-top:18px;text-wrap:balance}}p{{margin-top:18px;font-size:46px;font-weight:400;line-height:1.5;text-wrap:balance}}b{{position:absolute;bottom:34px;font-size:32px;font-weight:600;direction:ltr;color:#ffe08a}}</style>{BUB}{icon}<h1 dir="{D}">{T.e(name)}</h1><p dir="{D}">{T.e(line)}</p><b>Mind · {T.DOMAIN}</b></html>')
            p.evaluate("Promise.all([...document.fonts].map(f=>f.load()))"); p.wait_for_timeout(30)
            fits = lambda: p.evaluate("document.querySelector('p').getBoundingClientRect().bottom<572&&document.querySelector('svg,img').getBoundingClientRect().top>28")
            for h, t, i in ((76, 40, 128), (62, 34, 110), (54, 30, 96)):
                if not fits(): p.add_style_tag(content=f"h1{{font-size:{h}px;margin-top:12px}}p{{font-size:{t}px;margin-top:12px}}svg,img{{width:{i}px;height:{i}px}}")
            assert fits(), (L, k)
            p.screenshot(path=f"{A}og/{L}-{k}.jpg", type="jpeg", quality=82)
    b.close()
