#!/usr/bin/env python3
"""Makes the alarm clips. Each is a chain of independent MP3 frames (16 kHz, mono, 16 kbit/s: 72 bytes = 36 ms),
so the site can join silence and clips on the phone into one long track that plays while the screen is locked."""
import numpy as np, subprocess, os
R = 16000; OUT = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), "assets/t/snd")
S = {"s1": ("tri", [880] * 3, .22, .18), "s2": ("sine", [1319, 1047], .45, .9), "s3": ("sine", [523, 659, 784], .28, .4), "s4": ("sq", [988, 1319, 988, 1319], .14, .12), "tick": ("tri", [880], .2, .16)}
def make(name, frames):
    a = np.zeros(frames * 576)
    if name != "none":
        kind, notes, gap, ln = S[name]
        for i, f in enumerate(notes):
            s = 1152 + int(i * gap * R); n = min(int(ln * R), len(a) - s - 576); t = np.arange(n) / R; p = 2 * np.pi * f * t
            w = {"sine": np.sin(p), "tri": 2 / np.pi * np.arcsin(np.sin(p)), "sq": sum(np.sin(k * p) / k for k in (1, 3, 5) if k * f < 7500)}[kind]
            a[s:s + n] += w * np.minimum(1, t / .006) * np.exp(-t / ln * 3.2) * np.minimum(1, (n - np.arange(n)) / 80)
        a *= (.5 if name == "s3" else .89) / np.abs(a).max()
    pcm = (a * 32767).astype("<i2").tobytes()
    mp3 = subprocess.run(["ffmpeg", "-v", "error", "-f", "s16le", "-ar", str(R), "-ac", "1", "-i", "-", "-c:a", "libmp3lame", "-b:a", "16k", "-reservoir", "0", "-write_xing", "0", "-id3v2_version", "0", "-write_id3v1", "0", "-f", "mp3", "-"], input=pcm, capture_output=True, check=True).stdout
    assert len(mp3) % 72 == 0 and all(mp3[i] == 255 for i in range(0, len(mp3), 72)), (name, len(mp3))
    return mp3[:frames * 72]
os.makedirs(OUT, exist_ok=True)
for n in S: open(f"{OUT}/{n}.mp3", "wb").write(make(n, 10 if n == "tick" else 42))   # 42 frames = 1.512 s
z = make("none", 40); open(f"{OUT}/none.mp3", "wb").write(z[72 * 20:72 * 21])          # one silent frame
