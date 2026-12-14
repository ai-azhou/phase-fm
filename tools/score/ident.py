"""Original radio idents. eSpeak NG supplies articulation to the vocoder.
No recorded voices, network services or operating-system voices are used.
"""
import ctypes as ct
import os
from functools import cache
import espeakng_loader as engine
from studio import *

@cache
def load():
    lib=engine.load_library()
    if not lib: raise RuntimeError('eSpeak NG is missing')
    samplerate=lib.espeak_Initialize(2,0,os.fsencode(Path(engine.get_data_path()).parent),0x8000)
    if samplerate<=0: raise RuntimeError('eSpeak NG data could not be loaded')
    return lib,samplerate

def speak(text,pitch=47,speed=160,voice='en-us'):
    lib,rate=load()
    output=[]
    @ct.CFUNCTYPE(ct.c_int, ct.POINTER(ct.c_short),ct.c_int,ct.c_void_p)
    def receive(samples,count,_):
        if count and samples: output.append(np.ctypeslib.as_array(samples,shape=(count,)).astype('f'))
        return 0
    lib.espeak_SetSynthCallback(receive)
    if lib.espeak_SetVoiceByName(voice.encode()): raise ValueError(voice)
    for key,val in [(1,speed),(3,pitch),(4,42)]: lib.espeak_SetParameter(key,val,0)
    data=text.encode()
    status=lib.espeak_Synth(data,ct.c_size_t(len(data)+1),0,1,0,1|0x100,None,None)
    if status: raise ValueError(status)
    audio=unit(sig.resample_poly(np.concatenate(output), SR, rate))
    bounds=np.flatnonzero(np.abs(audio)>.004)
    return audio[max(0,bounds[0]-300):min(bounds[-1]+420,len(audio))]

def fit(x,length):
    return np.interp(np.linspace(0,len(x)-1,frames(length)),np.arange(len(x)),x).astype('f')

def vocode(dry,pitch,key=0):
    # Envelopes retain the consonants and transitions between vowels, while
    # the pitched carrier supplies all melody and a separate consonant layer.
    t=clock(sec(dry))
    f=hz(pitch+.074*np.sin(TAU*6*t)+.025*np.sin(TAU*7*t+1))
    osc=saw(f)+.46*saw(f*1.008)+.31*saw(f*.989)
    osc+=.47*saw(f*2.002)+.23*saw(f*1.498)
    if not key: osc+=.54*saw(f*.499)
    src=unit(osc+.12*air(t,2180,9190))
    src+=.032*air(t,314,6585)
    out=t*0
    freqs=np.geomspace(86,9600,34)
    for lo,hi in zip(freqs,freqs[1:]):
        x=filt(dry,lo*.946,hi*1.035)
        y=filt(src,lo*.946,hi*1.035)
        env=smooth(x,.0019,.0041)
        env=shift(env,-.006)
        carrier=y/(np.sqrt(np.mean(y*y))+.0015)
        out+=(env**.82)*carrier
    out=unit(out+.36*filt(out,1490,4600))
    detail=unit(filt(dry,3150,10300,5))
    voice=unit(filt(dry,158,7200))
    signal=out*.82+detail*.312+voice*[.43,.65,.54][key]
    return unit(filt(np.tanh(signal*2.02),96,11200))

def word(text,duration,notes,mode=0):
    dry=fit(speak(text,[44,65,50][mode],[164,174,173][mode]),duration)
    t=clock(duration)
    pitch=shape(t/duration,*zip(*notes))
    x=vocode(dry,pitch,mode)
    return x*adsr(t,.007,1,.04,.016)

def ident(which):
    reseed(835+which)
    out=tape([1.81,1.102,1.143][which])
    if which==0:
        phase=word('Phase',.468,[(0,52),(.19,54.2),(.45,54),(.8,52),(1,49)])
        eff=word('F',.311,[(0,46),(.13,49),(.44,49.2),(1,47)])
        em=word('M',.407,[(0,45),(.24,42),(.82,42),(1,39.5)])
        put(out,.015,phase[:frames(.128)]*envelope(clock(.128),.003,.19,.017),.48,-.36)
        put(out,.142,phase,.79)
        put(out,.653,eff,1.03)
        put(out,1.001,em,1.18)
    if which==1:
        on=word('On',.319,[(0,56),(.18,61),(.6,61.08),(1,57)],1)
        air=word('Air',.363,[(0,68),(.4,66),(.8,65.8),(1,61)],1)
        put(out,.081,on,.89)
        put(out,.401,air,.94)
    if which==2:
        level=word('Level',.385,[(0,49),(.16,54),(.31,54),(.63,51),(.75,49),(1,47)],2)
        up=word('Up',.306,[(0,57),(.24,60.94),(.59,61),(1,64)],2)
        put(out,.021,level[:frames(.091)]*envelope(clock(.091),.007,.23,.012),.52,.26)
        put(out,.128,level,1)
        put(out,.553,up,1.14)
    out=dimension(out,.185,1.25)
    out+=echo(out,Q*.5,.211,430,5600,3)
    out+=space(out,.49,.56,.019,480,6300)*.26
    return master(out,.154,.59,low=124)

if __name__=='__main__':
    for ix,name in enumerate(['phase','onair','level']):
        output(name,ident(ix),'224k')
