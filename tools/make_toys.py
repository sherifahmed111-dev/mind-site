#!/usr/bin/env python3
"""Makes every toy sound from scratch and packs them into one file, assets/t/snd/toys-<hash>.mp3, with a map of where each one starts.
Wood, strings and glass are struck or plucked models; the voices are a throat (a pulse with breath in it) and a mouth (moving resonances)."""
import numpy as np, hashlib, json, glob, os
from scipy.signal import lfilter, butter, sosfilt
import make_sounds as M
from make_sounds import R, t, modes, thump, harp, glass, marimba, bubble, room, hz, pad, aw, limit, enc, DIR
rng = np.random.default_rng(11); U = rng.uniform; TAU = 2 * np.pi
z = lambda s: np.zeros(int(s * R))
def add(o, at, x, g=1):
    i = int(at * R); m = min(len(x), len(o) - i)
    if m > 9600: x = x[:m].copy(); x[-2880:] *= np.cos(np.linspace(0, np.pi / 2, 2880)) ** 2
    if m > 0: o[i:i + m] += x[:m] * g
def curve(pts, n): p = np.array(pts, float); return np.interp(t(n), p[:, 0], p[:, 1])
def bp(x, lo, hi, order=2): return sosfilt(butter(order, [lo, min(hi, 22000)], 'band', fs=R, output='sos'), x)
def hp(x, f): return sosfilt(butter(2, f, 'high', fs=R, output='sos'), x)
def lp(x, f): return sosfilt(butter(2, f, 'low', fs=R, output='sos'), x)
noise = lambda n: rng.standard_normal(n) * .3
def mouth(x, tracks):
    """tracks: [(freq points, width in Hz, level)]: resonances that move while the sound goes on"""
    n, B, y = len(x), 96, np.zeros(len(x))
    for pts, bw, g in tracks:
        f = curve(pts, n) if isinstance(pts, list) else np.full(n, float(pts)); st = np.zeros(2); out = np.zeros(n); r = np.exp(-np.pi * bw / R)
        for i in range(0, n, B): w = TAU * f[i] / R; out[i:i + B], st = lfilter([(1 - r * r) * np.sin(w) + 1e-4], [1, -2 * r * np.cos(w), r * r], x[i:i + B], zi=st)
        y += g * out
    return y
def throat(f0, n, rough=.012, breath=.06, tilt=1.0, growl=0):
    """a vocal pulse: opens slowly, snaps shut; never two alike"""
    f = curve(f0, n) if isinstance(f0, list) else np.full(n, float(f0)); w = lp(noise(n), 22); w /= np.abs(w).max() + 1e-9; f = f * (1 + rough * 2.2 * w); ph = np.cumsum(f) / R; p = ph % 1; op = .62
    g = np.where(p < op, .5 * (1 - np.cos(np.pi * p / op)), np.maximum(0, np.cos(np.pi / 2 * (p - op) / .13)) * (p < op + .13)); amp = rng.uniform(1 - rough * 9, 1, int(ph[-1]) + 2)[ph.astype(int)]
    if growl: amp = amp * np.where(ph.astype(int) % 2, 1 - growl, 1)
    s = np.diff(g * amp, prepend=0) * R / f / 7; s = lp(s, 9000 / tilt); return s + breath * noise(n) * (.35 + g)
def shape(n, a, r, power=1.4): x = t(n); d = n / R; return np.minimum(1, x / a) ** power * np.minimum(1, (d - x) / r).clip(0) ** power
C = {}
def put(name, y, loud, wet=0, decay=.35, tail=.0):
    y = np.r_[y, z(tail)]; y = room(y, wet, decay) if wet else y.copy(); q = min(len(y) // 4, int(.05 * R)); y[-q:] *= np.cos(np.linspace(0, np.pi / 2, q)) ** 2; y = hp(y, 45)
    k = max(1, int(.35 * R)); best = lambda v: max(aw(v[i:i + k]) for i in range(0, max(1, len(v) - k + 1), k // 3)) if len(v) > k else aw(np.r_[v, np.zeros(k - len(v))]); lo, hi = .001, 400
    for _ in range(36): g = (lo * hi) ** .5; lo, hi = (g, hi) if best(limit(y * g, .9)) < loud else (lo, g)
    y = limit(y * g, .9); last = np.nonzero(np.abs(y) > .0022)[0][-1]; y = y[:min(len(y), last + 480)]; y[-480:] *= np.linspace(1, 0, 480); C.setdefault(name, []).append(y)

# bubble wrap: the film stretches, snaps, and a little pocket of air rings
for i in range(6):
    n = int(.17 * R); y = z(.17); f = U(820, 1500); air = U(210, 330); x = t(n)
    add(y, .004, np.sin(TAU * np.cumsum(air * (1 + 1.6 * np.exp(-x / .006))) / R) * np.exp(-x / U(.016, .024)), .8); add(y, .004, modes(f, [(1, .7, U(.006, .011), 0), (1.72, .4, .005, 1), (2.9, .25, .003, 2)], .0003, .1)); s = noise(int(.0022 * R)) * np.linspace(1, 0, int(.0022 * R)); add(y, .004, s, 3.2)
    for _ in range(5): add(y, U(.012, .06), hp(noise(int(.0012 * R)), 2500), U(.12, .4))
    put('pop', y, -17, .12, .16, .06)
# a whole sheet done: a rising sweep of strings and glass
o = z(2.1); [add(o, k * .055, harp(m, .55 + k * .05), 1) for k, m in enumerate((60, 64, 67, 71, 74, 76, 79, 83))]; [add(o, .3 + k * .09, glass(m, .28)) for k, m in enumerate((84, 88, 91, 95))]; put('sheet', o, -17, .3, .5)
note = lambda i: 196 * 2 ** (i // 5 + (0, 2, 4, 7, 9)[i % 5] / 12); midi = lambda f: 69 + 12 * np.log2(f / 440)
for i in (1, 4, 7, 10, 13):
    y = harp(midi(note(i)), 1); body = sum(bp(y, f * .93, f * 1.07) * g for f, g in ((210, .8), (420, .6), (880, .35))); y = y + body; add(y, 0, thump(1500, .004, 1400), .12); put('string', y, -18, .24, .5, .25)
# jelly: a crowd of small wet bubbles pulled through a closing gap
for i in range(3):
    d = U(.34, .46); n = int(d * R); y = z(d); 
    for _ in range(34): at = d * U(0, .72) ** .9; add(y, at, bubble(U(170, 780), U(.2, 1), U(.008, .03)))
    wet = mouth(noise(n) * (1 + .9 * np.sin(TAU * np.cumsum(U(28, 46) + 20 * np.sin(t(n) * 9)) / R)), [([(0, 380), (d * .45, 1350), (d, 420)], 160, 1.6), ([(0, 900), (d * .5, 2300), (d, 1000)], 300, .6)]); put('squish', y * .8 + wet * shape(n, .05, .16) * 2.2, -17, .06, .12, .05)
# a spring let go
for i in range(2):
    n = int(1.0 * R); x = t(n); w = np.cumsum(9 + 9 * x) / R; f = U(118, 150) * (1 + .55 * np.exp(-x / .3) * np.sin(TAU * w)); ph = np.cumsum(f) / R; y = sum(np.sin(TAU * k * ph + k) * (.9 / k ** .8) for k in range(1, 13)); y = mouth(y, [([(0, 700), (.12, 1900), (.3, 800), (.42, 1600), (.58, 850), (.7, 1300), (1, 700)], 180, 1.2), (320, 140, .8)]) * np.exp(-x / .28); add(y, 0, modes(U(520, 640), [(1, .2, .3, 0), (2.76, .12, .18, 1), (5.4, .07, .09, 2)], .001, .9)); put('boing', y, -17, .14, .25, .1)
# one breath into a balloon: air, and rubber stretching
n = int(.26 * R); y = mouth(noise(n), [([(0, 700), (.26, 1300)], 420, 1.5), ([(0, 2300), (.26, 3200)], 900, .8)]) * shape(n, .06, .1); sq = throat([(0, 620), (.26, 940)], n, .05, .02) * shape(n, .1, .08); put('puff', y + .10 * sq, -21, .08, .15, .05)
# let go of it: a flapping mouth racing round the room
n = int(1.7 * R); f = [(0, 250), (.12, 410), (.5, 360), (.8, 430), (1.2, 270), (1.7, 85)]; s = throat(f, n, .09, .55, 1, .35); x = t(n); y = mouth(s, [([(0, 700), (.4, 1500), (.8, 900), (1.2, 1300), (1.7, 420)], 260, 1.3), ([(0, 2100), (.6, 3000), (1.7, 1500)], 420, .9), (4200, 900, .35)]); y *= shape(n, .02, .35) * (1 + .5 * np.sin(TAU * np.cumsum(5 + 3 * np.sin(x * 4)) / R)); put('fly', y + hp(noise(n), 2500) * .12 * shape(n, .02, .5), -17, .2, .4, .15)
# burst
for i in range(2):
    y = z(.9); k = int(.09 * R); add(y, 0, noise(k) * np.exp(-t(k) / .007), 4); add(y, 0, lp(noise(int(.25 * R)), 700) * np.exp(-t(int(.25 * R)) / .035), 5); x = t(int(.3 * R)); add(y, 0, np.sin(TAU * np.cumsum(62 + 210 * np.exp(-x / .02)) / R) * np.exp(-x / .07), 1.5)
    [add(y, U(.06, .3), bp(noise(int(.02 * R)), 900, 4000) * np.exp(-t(int(.02 * R)) / .005), U(.1, .5)) for _ in range(6)]; [add(y, .2 + j * .07, marimba(m, .3)) for j, m in enumerate((79, 83, 86, 91))]; put('bang', y, -13, .35, .4, .2)
# a plate: the crack, the shards, and the last few settling
for i in range(2):
    y = z(1.5); k = int(.05 * R); add(y, 0, hp(noise(k), 900) * np.exp(-t(k) / .006), 4); add(y, 0, lp(noise(int(.12 * R)), 380) * np.exp(-t(int(.12 * R)) / .02), 5)
    def shard(at, f, v): add(y, at, modes(f, [(1, 1, U(.03, .14), U(0, 6)), (U(1.5, 1.8), .7, U(.02, .09), 1), (U(2.3, 2.9), .5, U(.01, .05), 2), (U(3.4, 4.2), .3, .015, 3)], .0003, .7), v); add(y, at, hp(noise(60), 3000), v * .9)
    for _ in range(30): shard(.6 * U(0, 1) ** 2.2, np.exp(U(np.log(1100), np.log(4800))), .5 * U(.1, 1) ** 1.6)
    for _ in range(4):
        at, gap, v, f = U(.25, .6), U(.07, .12), U(.12, .28), U(1700, 4200)
        while gap > .012 and at < 1.35: shard(at, f * U(.985, 1.015), v); at += gap; gap *= .74; v *= .8
    put('smash', y, -13, .26, .4, .15)
o = z(.16); add(o, .002, modes(1180, [(1, 1, .016, 0), (2.42, .5, .008, 1), (3.9, .2, .004, 2)], .0004, .14)); add(o, .002, thump(2100, .002, 1500), .3); put('tick', o, -21, .1, .14)
for i in (12, 17): g = glass(midi(note(i)), 1)[:int(1.9 * R)]; g[-9600:] *= np.cos(np.linspace(0, np.pi / 2, 9600)) ** 2; put('chime', g, -18, .34, .6, .2)
# a slow breath: a warm chord opening, then settling, with real air in it
n = int(4.5 * R); air = mouth(noise(n), [([(0, 420), (4, 900)], 380, 1), ([(0, 1500), (4, 2600)], 900, .5)]); put('inhale', pad((53, 60, 65, 69), 4.5, 3.1, .9, .3) * .8 + air * np.minimum(1, t(n) / 3.6) ** 1.7 * np.minimum(1, (4.5 - t(n)) / .7) * .5, -21, .25, .7)
n = int(6.3 * R); air = mouth(noise(n), [([(0, 850), (6, 330)], 380, 1), ([(0, 2400), (6, 1200)], 900, .5)]); put('exhale', pad((48, 55, 60, 64), 6.3, .7, 4.6, .3) * .9 + air * np.minimum(1, t(n) / .5) * np.maximum(0, 1 - t(n) / 6.3) ** 1.5 * .55, -21, .25, .7)

# ---- the silly ones
o = z(.62)
for at, k, d in ((0, 1, .19), (.27, .9, .22)): n = int(d * R); s = throat([(0, 205 * k), (.035, 295 * k), (d * .6, 240 * k), (d, 165 * k)], n, .03, .22, .8, .45); add(o, at, mouth(s, [([(0, 900), (.05, 1380), (d, 980)], 150, 1.5), ([(0, 2100), (.05, 2700), (d, 2250)], 210, 1.5), (3600, 400, .6), (480, 160, .25)]) * shape(n, .012, .07))
put('duck', o, -14, .12, .25, .1)
for d, f in ((.75, 78), (.42, 105)): n = int(d * R); s = throat([(0, f * 1.25), (d * .25, f), (d * .6, f * U(.9, 1.35)), (d * .85, f * .8), (d, f * 1.5)], n, .16, .5, 1.2, .3); x = t(n); y = mouth(s, [([(0, 380), (d * .5, 260), (d, 430)], 130, 1.4), ([(0, 900), (d, 620)], 240, .8), (1900, 700, .25)]) * shape(n, .015, .09) * (1 + .35 * np.sign(np.sin(TAU * U(17, 24) * x)) * np.linspace(.3, 1, n)); put('toot', y, -14, .1, .2, .08)
o = z(1.35)
for i in range(7): f = 345 - i * 15 + U(-9, 9); n = int(.155 * R); h = mouth(noise(n), [(900, 260, 1), (1500, 320, .9), (2900, 500, .5)]) * np.exp(-((t(n) - .022) / .016) ** 2); s = throat([(0, f), (.06, f * 1.15), (.155, f * .86)], n, .02, .16); v = np.clip((t(n) - .03) / .018, 0, 1) * np.clip((.15 - t(n)) / .05, 0, 1); add(o, i * .168, (h * 1.1 + mouth(s, [(930, 110, 1.5), (1460, 130, 1.2), (2950, 200, .7), (3900, 300, .4)]) * v) * (1 - i * .07))
put('laugh', o, -14, .15, .3, .1)
o = z(.7)
for at, d, a, b in ((0, .22, 560, 900), (.3, .27, 640, 1450)): 
    k = 0; tt = 0
    while tt < d: u = tt / d; add(o, at + tt, modes(a + (b - a) * u, [(1, 1, .0075, 0), (2.02, .5, .005, 1), (3.1, .2, .003, 2)], .0006, .06), .4 + .6 * np.sin(np.pi * min(1, u * 1.15))); tt += 1 / (52 + 30 * u); k += 1
put('frog', o, -14, .16, .3, .12)
o = z(1.25)
for at, d, p, F in ((0, .1, (330, 430, 300), 1250), (.17, .09, (340, 450, 310), 1300), (.33, .09, (340, 460, 310), 1300), (.52, .55, (390, 880, 470), 1500)): n = int(d * R); s = throat([(0, p[0]), (d * .35, p[1]), (d, p[2])], n, .035, .2, .8, .3); add(o, at, mouth(s, [([(0, F * .75), (d * .35, F * 1.25), (d, F * .85)], 170, 1.4), ([(0, 2500), (d * .4, 3200), (d, 2700)], 260, 1.2), (4300, 500, .4)]) * shape(n, .01, min(.12, d * .5)))
put('chicken', o, -14, .14, .3, .1)
d = 1.0; n = int(d * R); s = throat([(0, 420), (.16, 610), (.42, 690), (.75, 520), (1, 380)], n, .018, .10); x = t(n); y = mouth(s, [([(0, 330), (.14, 420), (.42, 1050), (.7, 850), (1, 420)], 110, 1.4), ([(0, 2500), (.18, 2350), (.45, 1700), (.8, 1250), (1, 900)], 150, 1.2), ([(0, 3400), (1, 3100)], 240, .6), (280, 80, .35)]); put('cat', y * shape(n, .1, .3), -14, .16, .35, .12)
d = 1.75; n = int(d * R); s = throat([(0, 104), (.3, 132), (.8, 142), (1.3, 118), (1.75, 84)], n, .03, .1, 1.2, .12); y = mouth(s, [([(0, 230), (.35, 300), (.7, 560), (1.3, 480), (1.75, 280)], 90, 1.5), ([(0, 620), (.45, 760), (.8, 1080), (1.75, 700)], 130, 1.1), (2300, 300, .35), (250, 60, .6)]); put('cow', y * shape(n, .22, .4), -14, .22, .45, .15)
o = z(2.35)
for at, m, dd in ((0, 63, .36), (.42, 62, .36), (.84, 61, .36), (1.26, 60, 1.05)): n = int(dd * R); x = t(n); long_ = dd > .5; f = hz(m) * (1 - .05 * np.exp(-x / .025)) * (1 - (.055 * np.clip((x - .35) / .7, 0, 1) if long_ else 0)) * (1 + (.013 * np.sin(TAU * 5.4 * x) * np.clip((x - .15) / .3, 0, 1) if long_ else 0)); ph = np.cumsum(f) / R; b = np.minimum(1, x / .05) * (1 - .35 * x / dd); y = sum(np.sin(TAU * k * ph) * np.clip(b, 0, 1) ** (k * .55) / k ** .65 for k in range(1, 16)); w = curve([(0, 420), (.09, 1300), (dd * .6, 900), (dd, 420)], n); y = mouth(y, [([(q, float(np.interp(q, x, w))) for q in np.linspace(0, dd, 12)], 260, 1.4), (420, 160, .6)]) + .12 * y; add(o, at, y * shape(n, .025, .09))
put('trombone', o, -15, .25, .5, .15)
o = z(1.25); n = int(.42 * R); s = throat([(0, 210), (.42, 330)], n, .02, .35); add(o, 0, mouth(s, [([(0, 700), (.42, 850)], 130, 1.3), ([(0, 1200), (.42, 1350)], 150, 1), (2700, 250, .5)]) * shape(n, .25, .05), .55); n = int(.17 * R); add(o, .5, mouth(noise(n), [(2700, 700, 1), (4300, 1300, 1.2), (6500, 2000, .8)]) * np.exp(-t(n) / .055), 3.4); n = int(.38 * R); s = throat([(0, 420), (.12, 380), (.38, 190)], n, .02, .3); add(o, .56, mouth(s, [([(0, 330), (.38, 380)], 100, 1.4), ([(0, 1700), (.2, 950), (.38, 800)], 160, 1), (2500, 300, .4)]) * shape(n, .02, .22), 1.1); put('sneeze', o, -13, .16, .3, .1)
n = int(1.3 * R); x = t(n); f = 620 * 2 ** (.75 * np.sin(TAU * np.cumsum(1.6 + 2.6 * x) / R)); ph = np.cumsum(f) / R; y = np.sin(TAU * ph + 1.6 * np.exp(-x / .8) * np.sin(TAU * ph * 1.51)) * shape(n, .03, .35); e = np.r_[y, z(.7)]; [add(e, .16 * k, lp(y, 3800 / k), .42 ** k) for k in (1, 2, 3, 4)]; put('alien', e, -16, .22, .6)
o = z(1.55)
for at, d, a, b in ((0, .62, 520, 1850), (.72, .72, 1850, 380)): n = int(d * R); x = t(n); u = x / d; f = a * (b / a) ** (u ** .85) * (1 + .012 * np.sin(TAU * 6.2 * x)); ph = np.cumsum(f) / R; y = np.sin(TAU * ph) + .12 * np.sin(TAU * 2 * ph) + .06 * np.sin(TAU * 3 * ph); br = mouth(noise(n), [([(q, float(np.interp(q, x, f))) for q in np.linspace(0, d, 16)], 260, 1.6)]); add(o, at, (y + .5 * br) * shape(n, .035, .1))
put('slide', o, -17, .2, .35, .1)
o = z(.5); n = int(.13 * R); add(o, 0, mouth(noise(n) * (1 + .8 * np.sin(TAU * 85 * t(n))), [([(0, 1500), (.13, 3100)], 330, 1.4), ([(0, 700), (.13, 1200)], 200, .5)]) * (t(n) / .13) ** 2.2, 1.6); add(o, .13, modes(1150, [(1, 1, .007, 0), (1.9, .6, .005, 1)], .0003, .08), 1.1); add(o, .131, bubble(520, 1, .016), .9); n = int(.24 * R); s = throat([(0, 300), (.08, 340), (.24, 240)], n, .015, .2); add(o, .16, mouth(s, [([(0, 320), (.07, 820), (.24, 760)], 110, 1.2), ([(0, 850), (.08, 1300), (.24, 1250)], 140, .9)]) * shape(n, .02, .12), .45); put('kiss', o, -16, .1, .2, .08)

if __name__ == '__main__':
    # a marker click opens the file: decoders differ by a few hundredths of a second, and the page measures that from it
    parts, at, spots = [z(.1)], .1, {}; mark = z(.06); mark[:48] = .9 * np.sin(np.linspace(0, np.pi, 48)); parts.append(mark); at += .06; gap = z(.05)
    for k, takes in C.items():
        for y in takes: parts += [gap, y]; at += .05; spots.setdefault(k, []).append([round(at, 4), round(len(y) / R, 3)]); at += len(y) / R
    y = np.concatenate(parts + [z(.1)]); data = enc(y, 44100, '64k'); name = 'toys-' + hashlib.sha256(data).hexdigest()[:8]
    for f in glob.glob(DIR + '/toys-*.mp3'): os.remove(f)
    open(f'{DIR}/{name}.mp3', 'wb').write(data); src = os.path.join(os.path.dirname(DIR), '../../src/time/toys.json'); json.dump({'file': f'/assets/t/snd/{name}.mp3', 'mark': .1, 'at': spots}, open(src, 'w'), separators=(',', ':')); np.save('/tmp/snd/toys.npy', y)
    print(name, '%.1f s, %d KB' % (len(y) / R, len(data) // 1024)); [print(k.ljust(9), len(v), 'peak %.2f' % max(np.abs(q).max() for q in v)) for k, v in C.items()]
