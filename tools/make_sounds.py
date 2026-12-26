#!/usr/bin/env python3
"""Makes the alarm sounds from scratch: wood, glass, thumb piano, plucked strings, bubbles, drops and a slow sunrise, in a small room.
Each one is written three times. lo- and hi- are chains of independent MP3 frames (16 kHz mono, one frame = 36 ms), so the site can join
silence and clips on the phone into one long track that plays while the screen is locked; hq- is what an open page plays."""
import numpy as np, subprocess, os
R=48000; N=int(3.024*R); rng=np.random.default_rng(7)
from numpy.fft import rfft,irfft
def t(n): return np.arange(n)/R
def put(o,at,x,g=1):
    x=x.copy(); q=min(len(x)//3,int(.09*R)); x[-q:]*=np.cos(np.linspace(0,np.pi/2,q))**2; i=int(at*R); m=min(len(x),len(o)-i)
    if m>0: o[i:i+m]+=x[:m]*g
def modes(f,parts,att=.002,dur=2.6):
    x=t(int(dur*R)); y=sum(a*np.sin(2*np.pi*f*r*x+p)*np.exp(-x/d) for r,a,d,p in parts); a=int(att*R); y[:a]*=np.sin(np.linspace(0,np.pi/2,a))**2; return y
def thump(f,d,fc):  # soft mallet: band of noise, very short
    n=int(d*R*6); x=rng.standard_normal(n)*np.exp(-t(n)/d); X=rfft(x); w=np.fft.rfftfreq(n,1/R); return irfft(X*np.exp(-((w-f)/fc)**2),n)
hz=lambda m:440*2**((m-69)/12)
def marimba(m,v=1): f=hz(m); y=modes(f,[(1,1,.34*(440/f)**.35,0),(3.94,.30*v,.085,0),(9.6,.10*v*v,.028,0)],.0015); th=thump(min(f*2.2,2600),.004,900); y[:len(th)]+=.10*v*th; return y*v
def glass(m,v=1): f=hz(m); return v*modes(f,[(1,1,.75,0),(1.0035,.45,.7,1),(2.0,.18,.4,0),(2.76,.30,.32,0),(5.42,.10,.12,0)],.003)
def kalimba(m,v=1): f=hz(m); y=modes(f,[(1,1,.6,0),(2.0,.20,.3,0),(6.27,.09,.05,0),(3.01,.07,.2,0)],.003); th=thump(420,.007,300); y[:len(th)]+=.09*th; return y*v
def harp(m,v=1):  # plucked string (Karplus-Strong with gentle damping)
    f=hz(m); L=R/f; n=int(2.2*R); p=int(L); frac=L-p-.5; b=rng.uniform(-1,1,p+2)
    k=np.exp(-np.arange(-24,25)**2/(2*(5+1200/f*2)**2)); k/=k.sum(); b=np.convolve(np.r_[b,b,b],k,'same')[p+2:2*(p+2)]; b-=b.mean(); y=np.zeros(n); y[:p+2]=b
    for i in range(p+2,n): y[i]=.9975*((.5-.5*frac)*y[i-p]+.5*y[i-p-1]+.5*frac*y[i-p-2]) if frac>=0 else .9975*((.5)*y[i-p]+(.5+.5*frac)*y[i-p-1]+(-.5*frac)*y[i-p+1])
    y/=np.abs(y).max(); y[:96]*=np.linspace(0,1,96); return v*y*np.exp(-t(n)/.9)
def bubble(f0,v=1,d=.09): x=t(int(.4*R)); f=f0*(1+.9*(1-np.exp(-x/.035))); y=np.sin(2*np.pi*np.cumsum(f)/R)*np.exp(-x/d); y[:60]*=np.linspace(0,1,60); return v*y
def drop(f,v=1): x=t(int(.9*R)); g=f*(1-.18*np.exp(-x/.012)); y=np.sin(2*np.pi*np.cumsum(g)/R)*np.exp(-x/.16)+.25*np.sin(2*np.pi*np.cumsum(g*2.4)/R)*np.exp(-x/.05); y[:70]*=np.linspace(0,1,70); return v*y
def pad(ms,dur,att,rel,bright=.35):
    n=int(dur*R); x=t(n); y=np.zeros(n)
    for m in ms:
        for det in (-.004,.0,.0045):
            for h in range(1,7): y+=np.sin(2*np.pi*hz(m)*(1+det)*h*x+rng.uniform(0,6))*bright**(h-1)/h
    e=np.minimum(1,x/att)**1.6*np.minimum(1,(dur-x)/rel); return y*e/len(ms)
def pulse(m,d=.085,v=1): x=t(int((d+.05)*R)); f=hz(m); y=sum(np.sin(2*np.pi*f*h*x)*a for h,a in ((1,1),(2,.55),(3,.30),(4,.12))); y=np.tanh(1.5*y); e=np.minimum(1,x/.004)*np.where(x<d,1,np.exp(-(x-d)/.012)); return v*y*e
def room(y,wet,decay=.45,pre=.012):
    n=int(1.1*R); h=rng.standard_normal(n)*np.exp(-t(n)/decay*2.2); H=rfft(h,n); w=np.fft.rfftfreq(n,1/R); h=irfft(H/(1+(w/3800)**2)*(w/(w+180)),n); h/=np.sqrt((h**2).sum()); h=np.r_[np.zeros(int(pre*R)),h]; L=1<<int(np.ceil(np.log2(len(y)+len(h)))); return y+wet*irfft(rfft(y,L)*rfft(h,L),L)[:len(y)]
def song(fn,notes,wet): o=np.zeros(N); [put(o,at,fn(m,v)) for at,m,v in notes]; return room(o,wet)
S={}
# short original phrases, all in five-note scales so nothing clashes; each ends open, so it can repeat
S['s1']=song(marimba,[(0,72,.85),(.16,76,.8),(.32,79,1),(.64,84,.95),(.80,81,.8),(1.12,79,.9),(1.44,76,.75),(1.60,79,.9),(1.76,81,.85),(2.08,84,1)],.22)
S['s2']=song(glass,[(0,79,.9),(.36,86,.75),(.72,83,.85),(1.26,91,.6),(1.62,86,.7)],.38)
S['s3']=song(kalimba,[(0,67,.9),(.28,74,.8),(.56,71,.8),(.98,78,.85),(1.26,74,.7),(1.68,79,.8)],.26)
o=np.zeros(N)
for b in (0,1.512):
    for k,(d,m) in enumerate(((0,83),(.13,88),(.26,83),(.39,88),(.62,90),(.75,95),(.88,90),(1.01,95))): put(o,b+d,pulse(m,.075),.8)
S['s4']=room(o,.08)
o=np.zeros(N); q=[(0,392),(.1,523),(.2,440),(.32,659),(.44,587),(.56,784),(.9,523),(1.0,659),(1.1,587),(1.22,880),(1.34,784),(1.46,1047)]
for d,f in q: put(o,d,bubble(f,.95,.085)); put(o,d+.004,modes(f*2,[(1,.16,.18,0)],.004,.6))
S['s5']=room(o,.24)
S['s6']=song(harp,[(0,60,.7),(.11,67,.75),(.22,72,.8),(.33,74,.85),(.44,79,.95),(.92,76,.8),(1.03,79,.8),(1.14,84,1)],.24)
o=np.zeros(N)
for d,m,v in ((0,84,.9),(.31,91,.6),(.55,88,.75),(.93,96,.5),(1.1,86,.85),(1.52,93,.55),(1.74,91,.65)): put(o,d,drop(hz(m),v))
S['s7']=room(o,.45,.6)
o=np.zeros(N); put(o,0,pad((60,64,67,74),2.95,.9,.9,.42),.9)
for d,m,v in ((.55,79,.35),(1.0,84,.45),(1.45,88,.5)): put(o,d,glass(m,v))
S['s8']=room(o,.3)
def aw(y):
    X=np.abs(rfft(y))**2; f=np.fft.rfftfreq(len(y),1/R)+1e-9; f2=f*f; A=(12194**2*f2*f2)/((f2+20.6**2)*np.sqrt((f2+107.7**2)*(f2+737.9**2))*(f2+12194**2))*1.259; return 10*np.log10((X*A*A).sum()/len(y)**2*2)
def limit(y,c=.93): return c*np.tanh(y/c)
OUT = {}
for k, y in S.items():
    y = y.copy(); y[-int(.12 * R):] *= np.linspace(1, 0, int(.12 * R)) ** 1.5; y[:24] *= np.linspace(0, 1, 24)
    want, lo, hi = (-12 if k == 's4' else -16), .01, 60
    for _ in range(40): g = (lo * hi) ** .5; lo, hi = (g, hi) if aw(limit(y * g)) < want else (lo, g)
    y = limit(y * g)
    OUT[k] = y; print(k, 'loudness %.1f' % aw(y), 'peak %.2f' % np.abs(y).max())
x = t(int(.33 * R)); tk = modes(1320, [(1, 1, .022, 0), (2.7, .4, .01, 0)], .0008, .33); th = thump(1800, .003, 900); tk[:len(th)] += .15 * th; OUT['tick'] = .75 * tk / np.abs(tk).max()
OUT['none'] = np.zeros(R)
DIR = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'assets/t/snd')
def enc(y, ar, br): return subprocess.run(['ffmpeg', '-v', 'error', '-f', 's16le', '-ar', str(R), '-ac', '1', '-i', '-', '-ar', str(ar), '-c:a', 'libmp3lame', '-b:a', br, '-compression_level', '0', '-reservoir', '0', '-write_xing', '0', '-id3v2_version', '0', '-write_id3v1', '0', '-f', 'mp3', '-'], input=(np.clip(y, -1, 1) * 32767).astype('<i2').tobytes(), capture_output=True, check=True).stdout
if __name__ == '__main__':
    for k, y in OUT.items():
        n = 0
        for name, br, size in (('lo', '16k', 72), ('hi', '32k', 144)):
            m = enc(y, 16000, br); assert len(m) % size == 0 and all(m[i] == 255 for i in range(0, len(m), size)), k
            if k == 'none': m = m[size * 14:size * 15]
            assert n in (0, len(m) // size); n = len(m) // size; open(f'{DIR}/{name}-{k}.mp3', 'wb').write(m)
        if k not in ('tick', 'none'): open(f'{DIR}/hq-{k}.mp3', 'wb').write(enc(y, 44100, '96k'))
        print(k, n, 'frames')
