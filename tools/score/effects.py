"""Synchronized score stems. 'intro' zero is button-down; all cards start at turn-in."""
from instruments import *

def bell(t,c,w): return np.exp(-((t-c)/w)**2)

def contact(ratio=1, body=1):
    # A damped spring, plastic key travel, and the latch returning.
    t=clock(.108)
    modes=((261,54,1.0),(881,87,.68),(1471,107,.61),(3450,61,.23),(6432,157,.24))
    steel=sum(np.sin(TAU*t*f*ratio)*np.exp(-d*t)*g for f,d,g in modes)
    y=steel*body+air(t,1660,8600,3)*2.31*np.exp(-t*198)
    y+=air(t,170,970)*np.exp(-t*89)
    return unit(np.tanh(y)*envelope(t,.00045,.05))

def swipe(length, ratio=1, bias=.57, spin=1, metallic=.38):
    # Filtered air and the shifting resonant pitches of passing machinery.
    t=clock(length)
    u=t/length
    w=bell(u,bias,.23)
    f=ratio*2**(-2.74*(u-bias))
    deep=(air(t,73,255)*.98+air(t,280,720)*.41)*bell(u,bias,.19)
    high=(.21*air(t,1450,2740)+.28*air(t,3900,12000))*bell(u,bias-.041,.135)
    body=(sine(157*f+27*np.sin(21*t))+.36*sine(342*f)+.18*sine(619*f))*w
    metal=sine(1430*f)*.28+sine(841*f)*.34+air(t,940,3510)*.72
    dry=deep+high+body*.16+.31*metallic*metal*bell(u,bias,.11)
    x=stereo(dry*(np.sin(np.pi*u)**2),np.tanh((u-bias)*6)*.86*spin)
    x[:,0]+=air(t,470,3800)*w*.233
    x[:,1]+=air(t,470,3800)*w*.233
    return unit(x)

def driver(length=.55,up=1):
    # Rotating brush motor with two narrow gear resonances and a slipping tooth.
    t=clock(length)
    u=t/length
    v=1-u if not up else u
    phase=(.2+.83*v**.65)
    f=47+106*phase
    env=shape(u,[0,.18,.41,.73,1],[0,.58,.81,.64,0])
    steps=.5+.5*sine(17+31*phase)
    x=saw(f)+.44*saw(f*2.025)+.61*sine(f*.52)
    x+=.67*air(t,124,321)+.42*air(t,1100,2300)
    return unit(filt(x,70,2400)*env*(.67+.33*steps**4))

def stomp(length=.46,ratio=1):
    t=clock(length)
    base=sine((44+102*np.exp(-t*47)+322*np.exp(-t*145))*ratio)
    body=base*envelope(t,.00035,.26*length,.071)+air(t,56,178)*envelope(t,.008,length*.22,.083)*1.24
    x=body+.48*air(t,123,690)*envelope(t,.008,.112)+.31*air(t,750,3320)*envelope(t,.0007,.048)
    return unit(np.tanh(1.52*x)*np.minimum(1,(length-t)/.052))

def glass(length=.8,f=775,pitch=.7):
    t=clock(length)
    out=tape(length)
    for h,v in [(1,.82),(2.22,.64),(3.19,.48),(1.505,.73),(4.36,.32),(7.45,.29)]:
        note=sine((f+pitch*103*np.exp(-t*48))*h*rand(.993,1.007))
        env=envelope(t,.0011,length*.22/(h**.4),min(length*.25,.059))
        put(out,rand(0,.015),note*env,v,rand(-.64,.64))
    return unit(out)

def flash(key=78, size=.27):
    t=clock(size)
    beep=sine(hz(key)*(1+1.23*np.exp(-t*54)))*envelope(t,.0016,.07,.03)
    spark=np.tanh(air(t,1100,8620)*2.11)*envelope(t,.00034,.032)
    micro=contact(1.38)
    x=tape(size)
    put(x,0,beep,.62)
    put(x,.005,spark,.78)
    put(x,0,micro,.81)
    put(x,.019,chime(key+12,.24),.37)
    return unit(x)

def pull(length=.495, ratio=1):
    t=clock(length)
    u=t/length
    q=ratio*2**(1.72*u**2)
    grain=air(t,1400,6700)*.55+air(t,220,1100)*.92
    y=sine(174*q)+.58*sine(381*q)+.41*sine(697*q)
    env=(u**2.53)*np.minimum(1,(1-u)*49)
    return unit((grain+.31*y)*env)

def big_hit(power):
    # Separate impact, body resonance, high metal, dust fall and stereo room.
    amount=[.62,1,1.72][power]
    out=tape(amount)
    put(out,0,stomp(amount,.94),.96)
    put(out,0,contact(.52),.59)
    put(out,.016,contact(1.07),.32,.58)
    put(out,.009,contact(.91),.43,-.68)
    t=clock(amount)
    burst=air(t,320,5500)*envelope(t,.003,.06+.011*power)
    put(out,0,burst,.84)
    put(out,.009,glass(amount,477 if power<2 else 371),.45)
    for side in [-.65,.65]:
        r=air(t,770,13900)*envelope(t,.027,amount*.202)
        put(out,.015,r,.42,side)
    for i in range(13+7*power):
        dt=rand(.012,amount*.4)
        put(out,dt,contact(rand(.36,1.74)),.18*np.exp(-6*dt/amount),rand(-.93,.93))
    return unit(out)

def pickup():
    # Stylus touches down, bounces once and starts reading the lead-in.
    out=tape(2.905)
    t=clock(.168)
    body=sine(83+68*np.exp(-t*85))+.19*sine(411-56*t)
    tap=body*envelope(t,.0017,.037)+1.28*air(t,1720,8900)*envelope(t,.00035,.0085)
    put(out,.003,tap,.61,.055)
    put(out,.027,tap,.147,.075)
    u=clock(2.9)
    bed=air(u,290,5300)+.46*air(u,5600,8900)+.298*air(u,48,149)
    bed*=shape(u,[0,.035,.6,1.21,2.51,2.8],[0,.8,1,.48,.61,0])
    put(out,.005,bed*(.81+.19*np.cos(TAU*u/1.8)),.093)
    # One distinct mark comes around again after 1.8 s at 33 1/3 rpm.
    dust=clock(.021)
    for delay in [.057,.064,.12,.28,.419,.598,.739,1.072,1.331,1.444,1.457,1.583]:
        v=air(dust,2210,9870)*envelope(dust,.00011,rand(.0005,.0026))
        v+=sine(1170+5500*np.exp(-dust*440))*envelope(dust,.00027,.0012)*.28
        gain=rand(.049,.165)
        pan=rand(-.39,.39)
        put(out,delay,v,gain,pan)
        if delay+1.8<2.62:put(out,delay+1.8,v,gain*.765,pan)
    return out

def intro():
    reseed(7461)
    out=tape(10.85)
    # The switch and a dual-pitch lock as the screen goes dark.
    put(out,.001,contact(),.84)
    put(out,.001,stomp(.273,1.25),.49)
    put(out,.028,flash(73),.36)
    put(out,.065,chime(81,.426),.18,.17)
    put(out,.127,contact(.79),.28,-.22)
    put(out,.195,swipe(.383,.72),.38)
    put(out,.386,pull(.253,.84),.32)
    # The platter spins up and holds. Low arm resonance, mains hum, soft servo whine.
    t=clock(5.18)
    rpm=1-np.exp(-t*5.3)
    flutter=np.cos(TAU*t/1.8)
    tone=sine(rpm*49+18)+.24*sine(rpm*92+41)+.096*sine(rpm*271+63)
    idle=air(t,74,186)*.79+air(t,750,1100)*.132
    hum=(.093*tone+.18*idle)*(.89+.11*flutter)
    hum*=shape(t,[0,.1,1.53,1.74,1.84,3.31,3.5,3.63,4.93,5.18],[0,.87,.79,.18,1,1,.14,.93,.6,0])
    put(out,.65,hum,.62)
    put(out,2.900,pickup(),.79)
    put(out,2.672,contact(.735),.188,.25)
    # Tuned radio: establish the instrumental motif through a narrow speaker
    # before the full-band loop takes over at 6.65.
    beat=read('beat')
    sample=beat[-frames(6):].copy()
    sample=filt(sample,300,3300,4)
    sample=np.tanh(sample*4.6)
    p=clock(6)
    fader=shape(p,[0,.13,1.48,1.69,1.82,3.24,3.43,3.62,4.94,5.18,5.97],
                     [0,.53,.63,.03,.67,.78,.01,.71,.87,.28,0])
    put(out,.65,sample*fader[:,None],.415)
    for i,start in enumerate([.65,2.42,4.13]):
        put(out,start-.113,swipe(.493,.86+.11*i,.313,(-1)**i),.63)
        put(out,start,stomp(.575,1.13-i*.082),.67)
        put(out,start+.018,contact(.67+i*.12),.54)
        put(out,start+.054,glass(.53,599+110*i),.121)
        put(out,start+.125,driver(1.39,i%2==0),.128)
        # A few milliseconds of tracking static and line whistle.
        t=clock(.18)
        static=air(t,4500,12000)*envelope(t,.006,.045)
        whistle=sine(3440+4412*np.exp(-t*48))*envelope(t,.002,.022)
        put(out,start+.056,static+.081*whistle,.406,(-1)**i*.21)
        put(out,start+.522,contact(1.3),.126,-.38)
        if i<2:
            put(out,start+1.41,scratch(.242,i==1),.16,.35)
            put(out,start+1.596,contact(.84),.42)
    put(out,5.05,pull(.736,.71),.45)
    # Three distinct colour flashes in the six-second prerender.
    for i,(when,note) in enumerate(zip([5.83,6.115,6.4],[73,76,81])):
        put(out,when-.058,swipe(.22,1.06+i*.22,.33),.48)
        put(out,when,flash(note),.42+.08*i)
        put(out,when,stomp(.29,1.83-.26*i),.58)
        put(out,when+.016,glass(.27,hz(note)),.18,[-.56,.56,0][i])
    put(out,6.428,pull(.22,1.53),.6)
    # A bright rush expands to the full speaker wall. Grade lamps fire, in
    # screen order, at the same timestamps as the animated set.
    put(out,6.66,big_hit(1),1.04)
    put(out,6.69,swipe(1.03,.63,.32,-1,.11),.59)
    put(out,6.82,driver(.829,0),.19)
    lights=[1.194,1.577,1.978,2.205,2.411,2.592,2.771,3.02,3.10,3.392]
    for i,(when,key) in enumerate(zip(lights,[66,69,71,73,76,78,81,83,85,90])):
        pan=[-.15,.15,-.27,.29,-.5,.22,.5,-.62,.65,-.18][i]
        put(out,6.75+when,flash(key,.183),.258,pan)
        put(out,6.75+when,contact(.69+.048*i),.29,pan)
    put(out,9.6,pull(.536,.56),.26)
    put(out,10.142,big_hit(0),.69)
    put(out,10.192,chime(90,.62),.191)
    put(out,10.455,swipe(.344,.88,.326),.34)
    out += .163*space(out,.5,.58,.017,175,7900)
    return master(out,.123,.804)

def entrance(grade):
    power='bas'.index(grade)
    reseed(4645+power)
    hit=1.8 if power==2 else 1.55
    out=tape([2.76,2.89,4.18][power])
    # Most of the stereo pass is in the departure stem. Retain a quiet
    # coast and the final latch for the very first and subsequent reveals.
    put(out,0,swipe(.745,.66+.058*power,.27,-1,.41),.203)
    put(out,.012,driver(.687,0),.121)
    put(out,.719,stomp(.29,1.41),.341)
    put(out,.742,contact(.64),.273,-.45)
    put(out,.802,contact(1.03),.124,.34)
    if power==0:
        put(out,.469,swipe(.63,1.37,.45,1,.84),.255)
        put(out,.781,chime(66,.29),.082)
        # Rack and pinion catching the blue case just before it locks.
        for i in range(5):
            put(out,1.10+.072*i,contact(.64+i*.16),.135+.025*i,(i-2)*.315)
    if power==1:
        put(out,.59,swipe(.718,1.31,.505,1,.98),.41)
        put(out,.86,glass(.45,730),.181)
        # A short ascending reflection unique to the violet reveal.
        for i,note in enumerate([78,81,85,90]):
            put(out,1.048+.088*i,chime(note,.392),.086+.012*i,(-1)**i*.54)
    if power==2:
        for i in range(3):
            time=.57+i*.203
            put(out,time,swipe(.341,1.24+.15*i,.526,(-1)**i),.3)
            put(out,time+.059,glass(.42,585+146*i),.144)
        put(out,1.22,swipe(.485,1.6,.58,-1,1.43),.4)
        put(out,1.601,flash(90),.29)
        put(out,1.59,contact(.735),.385)
    put(out,hit-.54,pull(.475,[.526,.876,1.00][power]),[.224,.344,.435][power])
    # Impact, extrusion and a tonal signature. Melody spans a common F# / C#
    # to stay clear of the looping bass even after a long manual pause.
    put(out,hit,big_hit(power),1.07)
    put(out,hit-.024,stomp(.53+power*.18,1.03-power*.096),.49)
    put(out,hit+.027,swipe(.46,.76,.244,1,.21),.3)
    if power:
        for i,note in enumerate([42,49,54,61]):
            put(out,hit+.004*i,brass(note,.74 if power==1 else 1.66,-.8,.76),.119 if power==1 else .171,(-1)**i*.35)
    cascade=[[85,90],[78,85,90,93],[66,78,85,90,93,97]][power]
    for i,note in enumerate(cascade):
        put(out,hit+.043+i*(.052 if power!=2 else .063),chime(note,.45+.25*power),
            (.099+.017*power)*(.948**i),(-1)**i*.46)
    if power==2:
        put(out,hit+.03,crash(1.81),.325)
        for i,note in enumerate([54,61,66,69]):
            put(out,hit+.03,strings(note,3.43),.066,(-1)**i*.52)
        put(out,hit+.39,glass(1.26,371),.127,-.46)
        put(out,hit+.47,glass(1.34,487),.124,.46)
        # A broad, low second wave falls behind the first gold attack.
        put(out,hit+.206,stomp(.771,.72),.27)
        for i,note in enumerate([37,42,49]):
            put(out,hit+.067+i*.017,brass(note,1.665,-2.76,.641),.114,(-1)**i*.68)
        for i,note in enumerate([85,93,97]):
            put(out,hit+.69+i*.108,chime(note,.795),.053,(i-1)*.66)
    out+=.081*echo(out,.136,.47,820,6800,reps=3)
    out+=(.17+.052*power)*space(out,.42+.09*power,.48,.02,225,9300)
    out=dimension(out,[.105,.15,.21][power],1.14)
    return master(out,[.071,.097,.115][power],[.57,.67,.774][power])

def shorties():
    reseed(671)
    out=tape(.187)
    put(out,0,contact(1.41),.79)
    put(out,.011,chime(85,.149),.25)
    put(out,.038,contact(.87),.22)
    output('ui',master(out,.085,.57),'192k')
    # One unbroken leftward sweep. The TV bank rushes past at t=.55,
    # with no separate click or amplitude minimum at the card handoff.
    out=tape(1.16)
    put(out,0,contact(.86),.417)
    put(out,.013,contact(1.14),.25,.18)
    put(out,.011,swipe(1.122,.763,.478,-1,.55),.779)
    t=clock(1.16)
    w=bell(t,.548,.305)
    motor=.071*sine(57+104*w)*w+.199*air(t,89,370)*w
    put(out,0,motor*adsr(t,.19,.92,.13,.185),.84)
    put(out,.452,swipe(.192,1.55,.48,-1,.37),.228)
    output('exit',master(out,.063,.565),'224k')
    out=tape(.54)
    put(out,0,swipe(.316,.81,.35,-1,.26),.68)
    put(out,.111,contact(1.17),.364)
    put(out,.135,glass(.392,924),.138,-.31)
    output('shot',master(out,.045,.41),'192k')

def result():
    reseed(8756)
    out=tape(3.5)
    put(out,.005,stomp(.47),.91)
    put(out,0,swipe(.36,.61,.327),.61)
    put(out,.011,glass(.44,375),.304)
    for i,note in enumerate([66,69,73,76,78,81,85,88,90,93]):
        when=.2+i*.13
        pan=(i%5-2)*.28
        put(out,when,contact(1.26),.296,pan)
        put(out,when,chime(note,.47),.214,pan)
        put(out,when+.011,flash(note,.16),.109,-pan)
    for i,note in enumerate([42,49,54,57,61,64,68]):
        put(out,1.444+i*.022,keys(note,3.2,.62),.162,(-1)**i*.38)
        put(out,1.447+i*.018,strings(note,2.64),.086,(-1)**i*.47)
    put(out,1.442,stomp(.88,1.023),.687)
    put(out,1.445,crash(.91),.275)
    put(out,1.449,glass(.918,hz(66)),.15,.28)
    put(out,1.568,chime(85,1.06),.164,.48)
    put(out,1.74,chime(90,1.36),.152,-.44)
    out+=.261*space(out,.57,.47,.026,253,8800)
    return master(out,.102,.758)

if __name__=='__main__':
    output('intro',intro())
    for grade in 'bas': output(grade,entrance(grade),'256k')
    output('end',result())
    shorties()
