"""Original instruments. No sample library or source audio required."""
from studio import *

def kick(root=49):
    t=clock(.43)
    f=root+82*np.exp(-t*51)+139*np.exp(-t*238)+22*np.exp(-t*18)
    x=sine(f)*envelope(t,.001,.137,.056)
    head=sine(790*np.exp(-132*t)+112)*envelope(t,.0002,.017,.004)
    grit=air(t,900,8000)*envelope(t,.0002,.008,.002)
    sub=sine(f*.92)*envelope(t,.002,.056)
    return unit(np.tanh(1.61*x+.42*head+.62*grit+.38*sub)*(.88+.19*np.exp(-t*80)))

def snare():
    t=clock(.38)
    shell=(sine(182+96*np.exp(-t*81)+22*np.exp(-t*17))+
           .26*sine(321+121*np.exp(-t*45))+.13*sine(660+160*np.exp(-t*90)))
    body=shell*envelope(t,.0008,.062)
    wire=air(t,1100,12200)*envelope(t,.001,.068)+.64*air(t,4450,14400)*envelope(t,.0008,.035)
    x=np.tanh(1.46*body+1.54*wire)
    room=tape(sec(x))
    for i,offset in enumerate([0,.008,.0128,.023,.0285]):
        a=air(t,700+130*i,4600+1100*i,4)
        put(room,offset,a*envelope(t,.0002,.006 if i<4 else .054),
            [1.42,1.75,1.8,1.3,1.1][i],[-.27,.55,-.51,.46,-.06][i])
    return unit(stereo(x)+.92*room)

def hat(opened=False, bright=1):
    t=clock(.385 if opened else .13)
    metallic=sum(np.sign(np.sin(TAU*t*freq*rand(.98,1.02))) for freq in [336,426,605,812,1052,1379])
    clang=filt(metallic,6550*bright,14900,4)
    wash=air(t,6000*bright,14200)+air(t,10900,16000)*.29
    attack=air(t,2390,9800)*envelope(t,.0006,.006)
    tail=.081 if opened else rand(.012,.026)
    return unit((wash+clang*.21)*envelope(t,.0007,tail,.036)+attack*.54)

def stick(k=1):
    t=clock(.156)
    m=sum(sine(n*k+129*np.exp(-t*110))*np.exp(-t*d)/a
        for n,d,a in [(436,50,2.2),(874,42,1),(1181,72,2),(2210,55,2.1),(4480,85,3.3)])
    return unit((m+1.65*air(t,890,8100)*np.exp(-t*115))*envelope(t,.00021,.085))

def crash(length=1.5):
    t=clock(length)
    metallic=sum(np.sign(np.sin(TAU*t*f)) for f in [311,580,877,1081,1332,1944,2271,2861])
    shared=filt(metallic,4600,15600)
    return unit(np.stack([(air(t,3400,17200)+.12*shared+.13*air(t,850,5800))
        *envelope(t,.004,length*.23,.2) for _ in range(2)],axis=1))

def bass(note, beats, slide=None):
    length=beats*Q
    t=clock(length+.018)
    f=hz(note)*(1+.09*np.exp(-t*58)+.001*np.sin(t*28))
    if slide is not None:
        f *= 2**(((slide-note)/12)*np.clip((t-length+.085)/.087,0,1)**2)
    p=TAU*np.cumsum(f,dtype='d')/SR
    # Sustained sine sub with a slightly overdriven octave and fifth above.
    sub=np.sin(p+.16*np.sin(p*2)*np.exp(-t*7))
    grit=np.tanh(1.45*(np.sin(p*2+.23)+.39*np.sin(p*3)+.58*np.sin(p*4)))+.2*np.sin(6*p)
    y=np.tanh(1.35*sub+.46*grit*(.67+.48*np.exp(-t*6)))
    y += .23*np.sin(p*3)*np.exp(-t*7)
    return unit(y*adsr(t,.009,.82,min(length*.3,.21),.038))

def keys(note,beats=1,bright=.55,attack=.009):
    t=clock(beats*Q+.095)
    f=hz(note)
    p=TAU*t*f
    a=(1+.008*np.sin(t*33))
    mod=.93*bright*np.sin(2.003*p+.6*np.sin(p))*np.exp(-7*t)
    tone=np.sin(p+mod+.16*np.sin(3.01*p)*np.exp(-t*2.9))
    tine=.21*np.sin(4.01*p)*np.exp(-t*5)+.13*np.sin(6.87*p)*np.exp(-t*14)
    thud=air(t,820,1680)*np.exp(-t*42)
    return unit((tone*a+bright*tine+.1*thud)*envelope(t,attack,1.23,.091))

def chime(note,length=.51):
    t=clock(length)
    f=hz(note)
    p=TAU*f*t
    # Inharmonic particles under a clearly pitched fundamental.
    y=(np.sin(p+.18*np.sin(p*2.004)*np.exp(-t*17)) + .57*np.sin(p*2.01)*np.exp(-t*5)
       + .31*np.sin(p*2.987)*np.exp(-t*11) + .29*np.sin(p*5.022)*np.exp(-t*17))
    y += .12*np.sin(p*.5)*np.exp(-t*6)
    return unit(y*envelope(t,.0035,.27*length,.035))

def strings(note, beats, amount=1):
    t=clock(beats*Q+.13)
    f=hz(note)*(1+.007*np.sin(t*12+rand(0,6))+.003*np.sin(t*21))
    x=.27*sum(saw(f*drift) for drift in [.989,.994,1,1.007,1.012])
    y=filt(x,100,1520)+filt(x,1520,5600)*(.7*amount)
    return unit(y*adsr(t,.11,.69,.14,.176))

def brass(note,beats=1,slide=-1.3,timbre=1):
    t=clock(beats*Q+.076)
    f=hz(note)*2**((slide*np.exp(-t*37) + .068*np.sin(31*t))/12)
    d=saw(f)+.68*saw(f*1.006)+.46*saw(f*.992)-.4*saw(f*.498)
    body=filt(d,118,1500*timbre,3)
    bite=filt(d,710*timbre,5350,2)
    bright=(.33+.88*np.exp(-9*t))
    y=np.tanh(.92*body+1.17*bite*bright)
    y += .125*air(t,1420,3370)*np.exp(-t*9)
    return unit(y*adsr(t,.023,.6,min(.17,beats*Q*.55),.079))

def reed(note,beats=1,bend=0,formant=1):
    t=clock(beats*Q+.046)
    f=hz(note)*2**((bend*np.exp(-t*31)+.1*np.sin(40*t)*np.minimum(1,7*t))/12)
    s=saw(f)+.67*saw(f*1.005)+.33*saw(f*.996)
    tones=[(540,910,1290,2200),(338,550,1270,1930),(450,810,2100,3200),
           (710,960,1800,2670)]
    def mouth(voice):
        a,b,c,d=voice
        return filt(s,a,b,3)+.63*filt(s,c,d,3)+.18*filt(s,2700,4200,2)
    m=np.minimum(1,t*12)
    y=(1-m)*mouth(tones[formant])+m*mouth(tones[(formant+1)%4])
    y=np.tanh(1.8*y+.27*s+.12*air(t,680,2560)*np.exp(-5*t))
    return unit(filt(y,140,6800)*adsr(t,.018,.76,min(.13,beats*Q*.48),.057))

def guitar(note,beats=.58):
    t=clock(beats*Q+.056)
    p=TAU*t*hz(note)*(1+.002*np.exp(-t*27))
    # The initial pick position rejects selected harmonics as on a string.
    w=sum((np.sin(h*2.36)/h)*np.cos(p*h*(1+h*h*.000019))*np.exp(-t*h*.89)
          for h in range(1,16))
    x=filt(w,120,5780)*2.24
    x += air(t,1230,3880)*np.exp(-t*115)*.4
    return unit(np.tanh(x)*envelope(t,.002,.48,.05))

def gatelead(note,beats,bend=7, vowel=.5):
    t=clock(beats*Q+.067)
    vibrato=.08*np.sin(31*t)+.033*np.sin(48*t)
    f=hz(note)*2**((bend*np.exp(-t*34)+vibrato-1.4*np.clip((t-t[-1]+.078)*11,0,1)**2)/12)
    pulse=saw(f)*.75+saw(f*.995)*.51+saw(f*1.008)*.44+.36*saw(f*1.99)
    shout=(filt(pulse,546,867,3)*.9 + filt(pulse,1340,1720,4)*1.53 + filt(pulse,2340,2980,3)*1.46)
    ring=filt(pulse,1012,4300,2)*1.35
    grit=air(t,1800,7200)*np.exp(-t*23)
    a=np.exp(-t*11)
    y=(shout*(1.36-.67*a)*vowel+ring*(.4+.81*a)+.38*pulse+.38*grit)
    y=np.tanh(y*1.48)
    return unit(filt(y,218,8100)*adsr(t,.009,.73,min(.098,beats*Q*.53),.063))

def scratch(length=.34,reverse=False):
    # Simulate the stereo crossfader opening on a moving record.
    t=clock(length)
    u=t/length
    p=np.interp(u,[0,.12,.32,.46,.67,.77,.94,1],[.2,2.31,.31,-.17,-2.1,-.86,1.56,.08])
    if reverse: p=p[::-1]
    dry=sig.sawtooth(TAU*218*t)+.4*sig.sawtooth(TAU*440*t)+air(t,1200,10100)*1.23
    r=filt(dry,430,940)+filt(dry,1680,2160)*1.23+.61*filt(dry,2480,5300)
    read=(np.cumsum(p)/SR+.03)%length
    swept=np.interp(read,t,r)
    cutoff=shape(u,[0,.03,.31,.34,.46,.49,.64,.73,.82,.85,.91,1],[0,1,.72,0,0,.86,.92,0,0,.96,.81,0])
    return unit(filt(np.tanh(swept*2.1),520,6500)*cutoff)

def boom(note,beats,slide=None):
    length=beats*Q
    t=clock(length+.025)
    f=hz(note)*(1+.22*np.exp(-t*46)+.0021*np.sin(t*23))
    if slide is not None:
        f *= 2**(((slide-note)/12)*np.clip((t-length+.095)/.103,0,1)**1.4)
    p=TAU*np.cumsum(f,dtype='d')/SR
    sub=np.sin(p-.22*np.sin(p*2)*np.exp(-t*7))
    mid=np.tanh(2.66*(np.sin(p*2+.41)+.37*np.sin(p*3)+.39*np.sin(p*4)))
    edge=np.tanh(3.36*(np.sin(3*p)-.48*np.sin(p*2)+.21*np.cos(1.004*p)))
    m=(.39+.74*np.exp(-t*4))
    y=.79*sub+.34*mid*m+.23*edge*m
    y+=.13*filt(saw(f*2),650,1250)*np.exp(-t*4.5)
    return unit(y*adsr(t,.0045,.83,min(length*.34,.22),.03))
