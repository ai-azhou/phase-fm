"""The softer instrumental edit used while browsing the pool."""
from instruments import *


# F# minor. Each pair of bars occupies exactly one A/B reveal and exit.
changes=[
 (30,[52,57,61,68]), (38,[54,57,61,64]),
 (35,[50,57,61,66]), (37,[53,59,62,68]),
 (30,[52,57,61,68]), (33,[52,56,61,64]),
 (38,[54,57,61,64]), (40,[52,56,61,66]),
]

hook=[
 [(0,73,2.1,.9),(3,69,1.05,.85),(6,71,1.18,.83),(7,73,3.45,1),(12,76,1.56,.74),(14,73,1,.8)],
 [(1,69,2.5,.88),(4,66,3.8,.87),(10,64,1,.68),(11,66,1.7,.82),(14,69,.93,.9)],
 [(0,71,3.2,.91),(5,69,1.2,.63),(7,66,2.7,.88),(11,62,2.4,.74)],
 [(1,61,1.5,.88),(4,65,2,.94),(7,68,2.67,.85),(12,61,1,.67),(14,64,1,.67),(15,65,1,.6)],
 [(0,66,1.5,.92),(3,69,1.5,.74),(6,73,1.75,.9),(8,76,2.8,.9),(13,73,1.2,.76)],
 [(0,71,1.2,.89),(2,69,3.85,.73),(10,68,2.4,.7),(13,64,1.8,.66)],
 [(0,66,2.5,1),(3,64,1,.78),(5,61,2,.88),(8,62,2.85,.98),(14,66,1,.8)],
 [(0,68,2.7,.83),(4,71,2.38,.9),(7,73,4,.99),(13,69,1.13,.68),(15,71,.9,.67)],
]
basslines=[
 [(0,5.1,0),(6,3.92,0),(11,2,7)],
 [(0,2.6,0),(11,2.2,0)],
 [(0,5.6,0),(6,2.6,7)],
 [(0,4.38,0),(11,1.75,12)],
]

def record():
    reseed(5268)
    n=8
    length=n*BAR
    drum,top,sub,ep,synth,mel,fx=[tape(length) for _ in range(7)]
    side=np.ones(len(ep),dtype='f')
    k=kick(51); sn=snare()
    hats=[hat(False,rand(.82,1.09)) for _ in range(8)]
    opens=[hat(True,rand(.9,1.1)) for _ in range(4)]
    clinks=[stick(p) for p in [1.04,.93,1.25]]
    def hit(bus,idx,snd,gain=1,pan=0,delay=0):
        swing=.0095 if idx%2==1 else 0
        at=b*BAR+Q*idx/4+delay+swing
        put(bus,at,snd,gain,pan,True)
        return at
    for b in range(n):
        root,chord=changes[b%8]
        alt=b%4
        for idx,d,step in basslines[alt]:
            if b>=4 and idx==0 and alt==3: d*=1.08
            gain={0:1,6:.93,11:.88}[idx]
            start=hit(drum,idx,k,gain*.68)
            dip=np.arange(frames(.25))/SR
            dip=1-.45*np.exp(-dip/.084)
            j=frames(start)
            side[j:j+len(dip)]=np.minimum(side[j:j+len(dip)],dip[:len(side[j:j+len(dip)])])
            if not idx: d += 2
            hit(sub,idx,bass(root+step,d/4),.6 if step==0 else .45,delay=.009)
        hit(drum,8,sn,.47,delay=.019)
        if alt in [1,3]:
            hit(top,5,clinks[1],.15,.32)
            hit(top,13,sn,.11,-.2,delay=.014)
        for idx in range(0,16,2):
            gain=[.23,.064,.155,.104][idx%4]*rand(.83,1.12)
            op=(idx in [6,14] and alt%2==0) or (idx==2 and alt==3)
            snd=opens[b%4] if op else hats[(idx+b)%8]
            hit(top,idx,snd,(.238 if op else gain)*.45,-.21 if idx%4==2 else .13, delay=rand(-.002,.005))
        for i,note in enumerate(chord):
            pan=[-.46,.36,.25,-.4][i]
            hit(ep,0,keys(note,1.58,.58),.155,pan,delay=.007*i)
            hit(ep,6 if alt!=3 else 5,keys(note,.39,.91),.080,pan,delay=i*.008)
            hit(ep,11 if alt!=2 else 12,keys(note,.77,.8),.118,-pan,delay=.007*i)
            if b%4 in (0,2): hit(ep,14,keys(note+12,.26,.99),.034,pan,delay=.004*i)
            hit(synth,0,strings(note,3.85),.049,pan)
        for m,(idx,note,d,gain) in enumerate(hook[b]):
            hit(mel,idx,guitar(note,d/4),.124*gain,rand(-.14,.14),.003)
            if m<2 and b%2==0: hit(mel,idx,chime(note+12,.55),.047*gain,.37,.026)
        for i,note in enumerate([chord[1],chord[3],chord[2],chord[0]]):
            hit(ep,i*4+2,chime(note+12,.48),.047,(-1)**i*.7)
        if b%8 in [3,7]:
            for idx in [13,14]: hit(fx,idx,stick(.7 if idx==13 else .92),.115,.48 if idx==13 else -.45)
            hit(fx,11,crash(.51)[::-1],.17)
    drum += .10*space(drum,.26,.68,.018,600,6500,True)
    drum = np.tanh(1.38*drum)*.84
    top += .085*space(top,.27,.6,.014,1300,8600,True)
    ep += .19*space(ep,.64,.43,.032,310,9100,True)
    ep += echo(ep, Q*.75,.17,550,4800,loop=True)
    synth += .21*space(synth,.58,.64,.018,355,7200,True)
    mel += echo(mel,Q*.75,.282,345,5500,loop=True)
    mel += .23*space(mel,.68,.47,.027,355,8200,True)
    backing=(ep+synth)*side[:,None]**1.75 + mel*(.47+.53*side[:,None])
    backing=dimension(filt(backing,135,6300),.22,1.33,True)
    drum=filt(drum,72,5600)
    mix=drum + top*.7 + backing + sub*.614*side[:,None] + fx
    return master(mix, rms=.104,peak=.81,loop=True)
