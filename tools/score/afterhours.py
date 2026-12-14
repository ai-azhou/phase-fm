"""Main mix. A 24-bar loop with a halftime break and a chopped final section."""
from instruments import *
from music import changes, record as lobby

groove=[
 [(0,5.25,0),(6,4.83,0),(11,2.49,0),(14,1.9,12)],
 [(0,3.28,0),(4.5,2.62,12),(7,3.33,0),(10.67,1.58,0),(13,2.6,7)],
 [(0,5.68,0),(6,1.91,7),(10,1.51,12),(12,3.66,0)],
 [(0,2.49,0),(3,3.88,0),(7,3.8,0),(12,1.71,12),(14,1.64,0)],
]
riffs=[
 [(0,61,2.69,-4),(3,57,1.4,2),(6,59,1.24,-2),(7,61,2.97,-2.6)],
 [(1,57,2.85,-2),(4,54,3.03,4),(12,64,1.76,2),(14,61,1.4,0)],
 [(0,66,1.75,2),(2.67,64,1.77,-3),(5.34,61,2.32,2),(11,54,2.5,-6)],
 [(0,52,2.5,-4),(4,56,1.5,1),(7,59,3.25,-2.7)],
 [(0,61,2.69,-4),(3,57,1.4,2),(6,59,1.24,-2),(7,61,2.97,-2.6)],
 [(1,57,2.85,-2),(4,54,3.03,4),(10,52,1.86,-4),(13,49,1.72,3)],
 [(0,57,1.5,-1),(3,54,1.18,-3),(6,52,2.24,-5),(10,54,2.45,-1.8)],
 [(0,59,2.2,1.3),(6,61,2.41,-2.5),(12,54,1.1,2)],
]

def record(nb=24):
    reseed(1093)
    length=nb*BAR
    drum,top,sub,stab,mel,fx,ep=[tape(length) for _ in range(7)]
    side=np.ones(len(stab),dtype='f')
    sn=snare(); k=kick(52)
    hats=[hat(False,rand(.82,1.09)) for _ in range(8)]
    open_hats=[hat(True,rand(.8,1.14)) for _ in range(4)]
    clinks=[stick(p) for p in [1.04,.93,1.25]]
    roll=crash(2)
    def hit(bus,idx,snd,gain=1,pan=0,delay=0):
        swing=.012 if idx%2==1 else 0
        at=b*BAR+Q*idx/4+delay+swing
        put(bus,at,snd,gain,pan,True)
        return at
    for b in range(nb):
        alt=b%4; mod=b%8
        intro=(b==0)
        bridge=8<=b<=15
        peak=16<=b<=23
        reduced=b in [7,11,15,23]
        skip=b in [7,15,23]
        root,chord = changes[[0,0,1,7,0,0,2,7][mod] if not bridge else mod]
        if mod in [3,7] and not bridge: root=28
        if mod in [2] and not bridge: root=38
        presnare=(b in [3,5,7,10,13,17,19,21,23])
        # Sub and breakbeat.
        for idx,d,step in groove[alt]:
            if skip and idx>7: continue
            if (bridge or intro) and idx>0 and idx<10: continue
            if bridge and idx>=13: continue
            if (bridge or intro) and idx==0: d=6.98
            if idx not in [4.5,10.67,12] or peak:
                gain={0:1,3:.78,6:.91,7:.89,11:.86,12:.8,14:.74}.get(idx,.72)
                start=hit(drum,idx,k,gain*1.25)
                t=clock(.25)
                dip=1-(.73 if peak else .63)*np.exp(-t/.093)
                j=frames(start)
                side[j:j+len(dip)]=np.minimum(side[j:j+len(dip)],dip[:len(side[j:j+len(dip)])])
            if step and root>34: step-=12
            if idx==14 and mod==0: step=12
            glide=root if idx>=12 and step else (root+12 if idx==7 and mod in [1,5] else None)
            if idx==11 and mod==0: glide=root+12
            hit(sub,idx,boom(root+step,d/4,glide),.74 if step==0 else .55,delay=.006)
        hit(drum,8,sn,.89,delay=.014)
        hit(top,8,clinks[2],.12,.37,delay=.032)
        if presnare:
            hit(top,5,clinks[0],.15,.4)
            hit(top,13,sn,.146,-.33,.014)
        if not intro and alt in (0,2):
            for idx,p in [(11,-.34),(14,.43)]: hit(top,idx,clinks[b%3],.134,p)
        if peak:
            for idx in (4,12): hit(top,idx,sn,.21,.32,.022)
        if b%4==0: hit(fx,0,roll,.39 if not bridge else .25)
        if reduced:
            for idx,lvl in [(12,.35),(13.333,.22),(14.66,.4),(15.33,.5)]:
                hit(top,idx,sn,lvl*.79,(14-idx)*.35)
            hit(fx,9,crash(.75)[::-1],.28)
        for idx in range(16):
            if reduced and idx>11: continue
            if (idx%2 and idx not in [3,7,11,15]) or ((bridge or intro) and idx%2): continue
            if idx%2 and alt not in [1,2]: continue
            gain=[.277,.09,.19,.12][idx%4]*rand(.78,1.12)
            op=(idx in [6,14] and alt%2==0) or (idx==2 and alt==3)
            snd=open_hats[b%4] if op else hats[(idx+b)%8]
            hit(top,idx,snd,.27 if op else gain, -.22 if idx%4==2 else .16, delay=rand(-.002,.005))
        if not bridge and alt in [0,3]:
            for m in range(6):
                hit(top, 9.66+m/3, hats[(m+b)%8],.146-.012*m, -.47+.2*m)
        # Short, time-stretched horn stabs. The first peak leaves a gap for the lead.
        for i,note in enumerate(chord):
            pan=[-.55,.39,.27,-.51][i]
            if not bridge:
                if not mod%2:
                    hit(stab,0,brass(note,.53,-2),.112,pan,.002*i)
                    hit(stab,7,brass(note,.47,-.3),.096,-pan,.003*i)
                else:
                    hit(stab,4,brass(note,.46,.6),.113,pan)
                    if not skip: hit(stab,10.67,brass(note,.43,-.6),.118,-pan)
                if peak or b in (2,3,6,7):
                    hit(stab,0,strings(note,3.86),.066,pan)
                if peak: hit(stab,11,brass(note,.43,-3),.12,pan)
            else:
                hit(stab,0,strings(note,3.92),.053,pan)
                hit(ep,0,keys(note,1.65,.87),.13,pan,.007*i)
                hit(ep,6 if alt!=3 else 5,keys(note,.39,.97),.091,-pan,.006*i)
                hit(ep,11,keys(note,.67,.8),.114,pan,.002*i)
            if (peak or bridge) and not skip:
                hit(ep,i*4+2,chime(note+12,.59),.043,(-1)**i*.71)
        for m,(idx,note,d,bend) in enumerate(riffs[mod]):
            if bridge:
                if mod in [1,3,5]: note=chord[m%4]
                hit(mel,idx,guitar(note+12,d/4),.133,rand(-.17,.17),delay=.009)
                if m%2==0: hit(mel,idx,chime(note+24,.63),.043,-.23,.025)
            elif not mod%2 or peak:
                hit(mel,idx,gatelead(note,d/4,bend,1.24 if peak else .68),.199 if peak else .174,.08,.002)
                hit(mel,idx,brass(note-12,d/4,bend*.76),.155,-.17,.012)
                if m==0 or peak: hit(mel,idx,gatelead(note+12,d/4,-bend,1),.079,-.28,.014)
                if m==0: hit(mel,idx,chime(note+24,.59),.044,.33,.012)
            else:
                if m<2:
                    hit(mel,idx,reed(note+12,d/4,bend,2),.103,.14,.003)
                    hit(mel,idx,keys(note+12,d/4),.107,-.26,.007)
                else: hit(mel,idx,gatelead(note,d/4,bend,.82),.113,-.12,.006)
        if mod in [0,4] and not bridge:
            hit(fx,11.5,scratch(Q*.91,mod==4),.112,-.2,.014)
        if mod in [3,7]:
            hit(fx,11,scratch(Q*1.25,True),.152,.17)
        if b%8==6:
            hit(fx,14,crash(.215)[::-1],.22)
        if alt==3:
            hit(fx,15,clinks[0],.138,.62)
    # Room, rhythmic delay, saturation and sidechain.
    drum += .227*space(drum,.31,.67,.021,450,7100,True)
    drum = np.tanh(1.17*drum)*.93
    drum += .18*filt(drum,920,3200,1)
    top += .142*space(top,.28,.62,.024,1300,8400,True)
    ep += .25*space(ep,.64,.46,.03,310,9100,True)
    ep += echo(ep, Q*.75,.19,640,4800,loop=True)
    stab += .15*space(stab,.54,.61,.022,375,7400,True)
    mel += echo(mel,Q*.75,.345,465,6000,loop=True)
    mel += .22*space(mel,.58,.46,.031,430,7800,True)
    ep=dimension(ep,.155,1.42,True)
    stab=dimension(stab,.207,1.31,True)
    top=dimension(top,.188,1.32,True)
    mel=dimension(mel,.173,1.22,True)
    backing=(ep+stab)*side[:,None]**1.5 + mel*(.58+.42*side[:,None])
    mix=drum + top*1.26 + backing*1.075 + sub*.96*side[:,None] + fx
    mix += filt(mix,950,7450,1)*.30
    return master(mix,rms=.143,peak=.76,loop=True)

if __name__=='__main__':
    output('beat',record())
    output('menu',lobby(),'224k')
