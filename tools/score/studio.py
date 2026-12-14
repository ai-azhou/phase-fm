"""48 kHz stereo synthesis, arranging and mastering utilities for Phase FM.
All times in seconds. Internal stereo arrays have shape (sample_count, 2).
"""
import math
from pathlib import Path
import subprocess
import numpy as np
import scipy.signal as sig
from pedalboard import Reverb

SR = 48000
Q = 3.45 / 8
BAR = Q * 4
TAU = math.tau
OUT = Path(__file__).resolve().parents[2] / "public" / "score"
rng = np.random.default_rng(987652)

def reseed(seed):
    global rng
    rng = np.random.default_rng(seed)

def rand(a=0, b=1): return rng.uniform(a, b)
def hz(n): return 440 * 2 ** ((n - 69) / 12)
def frames(seconds): return round(seconds * SR)
def shape(t, xs, ys): return np.interp(t, xs, ys).astype('f')
def tape(seconds): return np.zeros((frames(seconds), 2), dtype='f')
def sec(a): return len(a) / SR
def clock(seconds): return np.arange(frames(seconds), dtype='f') / SR

def sine(freq):
    return np.sin(TAU * np.cumsum(freq, dtype='d') / SR).astype('f')

def saw(freq):
    # PolyBLEP correction at each discontinuity keeps the top end clean.
    inc = np.asarray(freq / SR, dtype='f')
    phase = (np.cumsum(inc, dtype='d') % 1).astype('f')
    x = 2 * phase - 1
    x += np.maximum(0, 1 - phase / inc)**2
    x -= np.maximum(0, 1 - (1 - phase) / inc)**2
    return x

def unit(x, peak=1):
    return np.asarray(x * (peak / max(1e-7, np.max(np.abs(x)))), dtype='f')

def envelope(t, attack=.003, decay=.15, release=.02):
    return ((1 - np.exp(-t * (4.2 / max(.0001, attack)))) *
            np.exp(-t / decay) * np.minimum(1, (t[-1] - t) / max(release, .0001)))

def adsr(t, attack=.015, sustain=.67, decay=.09, release=.05):
    return shape(t,[0, attack, attack+decay, max(attack+decay,t[-1]-release), t[-1]],
                   [0, 1, sustain, sustain, 0])

def filt(x, low=0, high=0, order=2):
    mode = 'bandpass' if low and high else 'highpass' if low else 'lowpass'
    cutoff = [low,high] if low and high else low or high
    return sig.sosfilt(sig.butter(order, cutoff, mode, fs=SR, output='sos'),x,axis=0).astype('f')

def air(t, low=650, high=12500, order=2):
    w = filt(rng.standard_normal(len(t)).astype('f'), low, high, order)
    return w * (.27 / np.sqrt((w*w).mean()+1e-8))

def stereo(x, pan=0):
    if np.ndim(x) == 2: return x
    p = np.clip(pan, -1, 1)
    return np.column_stack((x*np.sqrt(1-p), x*np.sqrt(1+p))).astype('f')

def put(bus, time, x, gain=1, pan=0, wrap=False):
    if np.ndim(x)==1: x=stereo(x, pan)
    offset = frames(time)
    if wrap:
        offset %= len(bus)
        while len(x):
            n = min(len(bus)-offset,len(x))
            bus[offset:offset+n] += x[:n] * gain
            x = x[n:]
            offset = 0
    else:
        if offset < 0: x, offset = x[-offset:], 0
        n = min(len(bus)-offset,len(x))
        if n>0: bus[offset:offset+n] += x[:n] * gain
    return bus

def shift(x, time, loop=False):
    if loop: return np.roll(x, frames(time), axis=0)
    a = np.zeros_like(x)
    n=frames(time)
    if n>0: a[n:]=x[:-n]
    elif n<0: a[:n]=x[-n:]
    else: return x
    return a

def echo(x, period=Q*.75, gain=.28, low=400, high=5800, reps=4, loop=False):
    y = filt(x, low, high)
    out = np.zeros_like(y)
    for i in range(reps):
        s = shift(y[:,::-1] if i%2==0 else y, (i+1)*period, loop)
        out += s * np.array([1.1,.66] if i%2 else [.68,1.08]) * (gain*.57**i)
    return out

def space(x, size=.44, damp=.56, predelay=.022, lo=380, hi=8000, loop=False):
    dry=filt(x,lo,hi)
    delay=shift(dry,predelay,loop)
    op=Reverb(room_size=size,damping=damp,wet_level=1,dry_level=0,width=1,freeze_mode=0)
    if loop:
        op(delay[-frames(4):].T, SR, reset=True)
    wet = op(delay.T, SR, reset=not loop).T.copy()
    # Early asymmetric wall reflections precede the diffuse field.
    wet += shift(dry[:,::-1],.012,loop)*[.25,.08]
    wet += shift(dry,.027,loop)*[.07,.29]
    return filt(wet,lo*.84,hi*1.1)

def smooth(x, attack=.01, release=.1):
    # Cascaded RMS followers smooth each vocoder band.
    s=max(1,int(attack*SR))
    f=np.sqrt(np.maximum(0,sig.lfilter([1/s], [1,-(1-1/s)], x*x)))
    a=math.exp(-1/(SR*release))
    return np.sqrt(np.maximum(0,sig.lfilter([1-a],[1,-a], f*f))).astype('f')

def master(x, rms=.14, peak=.79, loop=False, high=19000, low=26):
    from scipy.ndimage import maximum_filter1d
    if loop:
        n=len(x)
        pad=min(n,SR)
        x=filt(np.concatenate((x[-pad:],x,x[:pad])),low,high)[pad:pad+n]
    else: x=filt(x,low,high)
    # Gentle colour followed by lookahead peak control. The stereo signal uses
    # a single envelope. No per-channel pumping on pans or delay throws.
    x *= rms / max(1e-6,np.sqrt((x*x).mean()))
    x=np.tanh(x*.95)/.95
    if loop: x=np.concatenate((x[-pad:],x,x[:pad]))
    p=maximum_filter1d(np.max(np.abs(x),axis=1),size=frames(.035))
    gr=np.minimum(1,peak/np.maximum(p,.001))
    a=math.exp(-1/(SR*.004))
    gr=sig.lfilter([1-a],[1,-a],gr,zi=[a*gr[0]])[0]
    x *= gr[:,None]
    if loop:
        x=x[pad:pad+n]
        # Keep the final tails and remove any DC at the MP3 boundary.
        x[-frames(.004):]*=np.linspace(1,0,frames(.004))[:,None]
        x[:24]*=np.linspace(0,1,24)[:,None]
    else:
        x[:6] *= np.linspace(0,1,6)[:,None]
        x[-frames(.023):] *= np.linspace(1,0,frames(.023))[:,None]
    return x.astype('f')

def output(name,x,quality='256k'):
    OUT.mkdir(parents=True,exist_ok=True)
    path=OUT/(name+'.mp3')
    subprocess.run(['ffmpeg','-loglevel','error','-y','-f','f32le','-ar',str(SR),'-ac','2','-i','-',
        '-c:a','libmp3lame','-b:a',quality,'-write_xing','1','-metadata','title=Phase FM / '+name,
        '-metadata','artist=Phase FM','-map_metadata','-1',str(path)],input=x.astype('<f').tobytes(),check=True)
    print(name, len(x), 'samples',round(np.max(np.abs(x)),3),'peak',round(np.sqrt((x*x).mean()),3),'rms',flush=True)

def read(name):
    path=OUT/(name+'.mp3')
    a=subprocess.check_output(['ffmpeg','-loglevel','error','-i',str(path),'-ac','2','-ar',str(SR),'-f','f32le','-'])
    return np.frombuffer(a,dtype='<f').reshape(-1,2)

def dimension(x, amount=.15, width=1.21, loop=False):
    # A very short double with a wandering delay. The return sits in the
    # difference channel. It cancels on mono playback, leaving the direct mix.
    pre=filt(x,258,11900)
    n=len(x)
    times=np.arange(n,dtype='d')
    phase=TAU*times/n
    ya=np.interp(times-SR*(.008+.00101*np.sin(7*phase)),times,pre[:,0],period=n if loop else None)
    yb=np.interp(times-SR*(.016-.00125*np.sin(11*phase)),times,pre[:,1],period=n if loop else None)
    side=(ya-yb)*amount+(x[:,0]-x[:,1])*(width-1)*.5
    return x+np.stack([side,-side],axis=1).astype('f')
