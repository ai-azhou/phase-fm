import {W,H,PI,TAU,clamp,ease,line,star,shine,dot,gradient} from './paint.js'
import {vinyl} from './cover-vinyl.js'

// Registration of cover.webp in the original drawing. The left contour of
// the moon and coat is a foreground holdout over the distant city. Keep the
// plate slightly overscanned, including at the extremes of pointer travel.
const width=1672,height=941
const silhouette=`M791 0 C665 84 611 209 614 319 Q617 423 681 502
  Q647 510 610 535 Q586 570 573 621 L484 732 L507 812 L480 844
  L448 832 Q402 843 365 870 L297 941 H1672 V0 Z`
const quarter=3.45/8 // Same 32-quarter phrase as score/menu.mp3
const white='#faffff'
const {sin,cos}=Math

function beacon(c,x,y,t,large=false) {
  const rise=(.5+.5*cos(t*PI/quarter))**8
  shine(c,x,y,(large?44:26)+rise*6,'255,30,116',.15+.6*rise)
  shine(c,x,y,large?19:8,'255,133,180',rise,.53+rise*3.6)
  star(c,x,y,(large?17:9)*rise,white,0,1.3)
}
function antenna(c,t) {
  const drift=(t/(quarter*6)+.47)%1
  c.save()
  c.translate(1468,320)
  c.globalCompositeOperation='lighter'
  for(let j=0;j<3;j++){
    const a=drift-j*.09
    if(a<=0)continue
    c.globalAlpha=sin(a*PI)*.48*(1-a)
    c.beginPath();c.arc(0,0,24+141*a,-.52,.28)
    c.lineWidth=2.5-j*.62
    c.strokeStyle='#6bbaff'
    c.stroke()
  }
  c.restore()
  beacon(c,1468,320,t,true)
  beacon(c,1363,432,t+.086)
}

function headset(c,t,beat,press) {
  // Keep the meter inside the perforated grille and behind the fingers.
  c.save()
  c.translate(1096,240)
  c.rotate(-.21);c.scale(.92,1)
  c.globalCompositeOperation='lighter'
  const sweep=t*1.6
  for(let i=0;i<33;i++) {
    const a=2.93+i*.156
    const power=(.5+.5*cos(a*2-sweep*3))**5
    const r=38,tip=r-2-3.6*power
    line(c,r*cos(a),r*sin(a),tip*cos(a),tip*sin(a),1.55,'#ffd66095')
  }
  for(let i=-4;i<=4;i++){
    const x=i*5.9
    const a=sin(t*6.4+i*.88)*sin(t*4.2+i)
    const h=(20+12*a+15*beat)*(1-.032*i*i)
    const y=-4-h/2
    line(c,x,y,x,y+h,3.35,'#ffe64bce')
    line(c,x,y-4.7,x,y-3.25,3.35,white)
  }
  c.restore()
  const flash=(.5+.5*cos(t*PI/quarter+.2))**11
  shine(c,1096,237,91,'254,164,9',.12+.13*beat+.53*press)
  shine(c,1057,207,42,'255,215,146',.16+.62*flash+press)
  star(c,1057,207,4+13*flash+15*press,white,sweep*.15,1.2)
  const tip=(.5+.5*sin(2.38*t))**13
  shine(c,1167,86,38,'240,222,144',tip)
  star(c,1167,86,14*tip,white,.28,1.42)
  // A travelling pin of light follows the copper cable below the ear cup.
  const u=(t/(4*quarter))%1
  const x=1083-70*ease(.04,.92,u),y=321+114*u
  shine(c,x,y,19,'255,211,55',.8*sin(PI*u))
}

// Secondary flyaway strands, integrated at the roots with a delayed wave
// towards the tips. The painted silhouette stays sharp at every scale.
function breeze(c,t) {
  const first=sin(2.03*t),mid=sin(2.03*t-.65),end=sin(2.03*t-1.32)
  const b=6*first,m=14*mid,e=24*end+7*sin(4.35*t)
  const ribbon=(shade,x,y,ax,ay,bx,by,cx,cy,weight)=>{
    c.beginPath();c.moveTo(x,y)
    c.bezierCurveTo(ax,ay+b,bx,by+m,cx,cy+e)
    c.bezierCurveTo(bx,by+m+weight*.39,ax,ay+b+weight,x,y)
    c.closePath();c.fillStyle=shade;c.fill()
  }
  ribbon('#08091b',1253,227,1324,356,1481,302,1553,222,6.8)
  ribbon('#3454ff',1253,227,1325,358,1481,302,1553,222,2)
  ribbon('#09102c',1329,113,1402,221,1618,89,1686,152,7.2)
  ribbon('#5461ff',1329,113,1402,223,1618,89,1686,152,2.4)
  ribbon('#080b1c',1268,127,1376,215,1590,351,1696,218,4.4)
  ribbon('#344cff',1268,127,1376,218,1590,351,1696,218,1.45)
  ribbon('#090a20',1221,171,1271,322,1371,369,1436,320,3.5)
}

const levels=[
  // baseline of each group, spacing and printed bar heights
  [410,918,-.49,8.84,[7,13,24,13,8,6]],
  [636.5,904,.18,9.33,[10,22,33,22,11]],
  [778.5,880,-.736,9.65,[14,27,38,46,27,16,8]],
  [973,761,-.012,9.17,[10,20,30,21,12,8]],
  [1157.5,799,.2,6.55,[7,15,23,15,8]],
  [1355.5,839,-.04,7.4,[7,14,24,15,8]],
  [1601.5,746,-.62,10.7,[7,10,15,24,33,44,53]]
]
// Continuous light rail. Cubic segments follow the gold and blue ribbons.
const route=[
  [364,950,486,859,551,877,652,905],
  [652,905,787,942,811,777,990,760],
  [990,760,1090,754,1194,819,1319,838],
  [1319,838,1435,854,1594,760,1672,700]
]
function spectrum(c,t,beat) {
  c.save()
  c.globalCompositeOperation='lighter'
  for(const [left,base,slope,step,bars] of levels){
    for(let i=0;i<bars.length;i++){
      const x=left+step*i,y=base+slope*step*i
      const ring=.5+.5*sin(6*t-i*.74+left*.12)
      const h=bars[i]*(1.04+.46*beat+.33*ring)+ring*6
      const start=x-step*.248
      c.fillStyle='#ffe024b3';c.fillRect(start,y-h,step*.496,h)
      c.fillStyle='#fffcac';c.fillRect(start,y-h-4.6,step*.496,1.9)
    }
  }
  for(let j=0;j<2;j++){
    const phase=(t/(8*quarter)+j*.5)%1
    const p=4*phase,k=Math.floor(p),u=p-k,v=1-u
    const seg=route[k]
    const at=i=>v*v*v*seg[i]+3*u*v*v*seg[i+2]+3*u*u*v*seg[i+4]+u*u*u*seg[i+6]
    const x=at(0),y=at(1)
    const ramp=Math.min(1,sin(PI*phase)*4)
    const col=j?'57,103,255':'255,186,36'
    const halo=gradient(c,[x-159,y,x+159,y],['rgba('+col+',0)','rgba('+col+',.89)','rgba('+col+',0)'])
    c.globalAlpha=ramp;c.strokeStyle=halo;c.lineWidth=4.2
    c.beginPath();c.moveTo(route[0][0],route[0][1])
    for(const [, ,...q] of route)c.bezierCurveTo(...q)
    c.stroke()
    shine(c,x,y,29+beat*10,col,.78,2)
    star(c,x,y,12+8*beat,white,-.3,.71)
  }
  c.restore()
}

export function makeCoverMotion(pic) {
  // Different source dimensions mean a custom poster with no matching
  // registration. Keep the title, sky, click effects and camera parallax.
  const registered=pic.naturalWidth===width&&pic.naturalHeight===height
  const spin=registered?vinyl():null
  const cut=registered?new Path2D(silhouette):null
  const scale=Math.max(width/pic.naturalWidth,height/pic.naturalHeight)
  const w=pic.naturalWidth*scale,h=pic.naturalHeight*scale
  const reduced=window.matchMedia('(prefers-reduced-motion: reduce)')
  const screen=document.querySelector('#screen')
  const aim={x:0,y:0}
  let px=0,py=0,at=0,offset=0
  // Hover only. A tap on a phone must not reframe the art or require a
  // permission prompt for an orientation sensor.
  if(screen){
    const radio=screen.closest('#radio')
    screen.addEventListener('pointermove',e=>{
      if(radio?.dataset.view!=='home'||e.pointerType!=='mouse'||reduced.matches)return
      const rect=screen.getBoundingClientRect()
      aim.x=clamp((e.clientX-rect.left)/rect.width)*2-1
      aim.y=clamp((e.clientY-rect.top)/rect.height)*2-1
    },{passive:true})
    screen.addEventListener('pointerleave',()=>{aim.x=aim.y=0})
  }
  return function draw(c,time,pressed,exporting) {
    // Busy, overture and home each use a local player clock. Carry over the
    // idle phase so clicking doesn't jump back to the first frame. Film
    // renders are independent random-access samples with no input history.
    const still=!exporting&&reduced.matches
    if(!exporting) {
      if(time<at-.04)offset+=at
      const settle=1-Math.exp(-Math.min(.1,Math.max(0,time-at))*7.8)
      px+=(aim.x-px)*settle;py+=(aim.y-py)*settle
      at=time
    }
    const t=still?0:time+(exporting?0:offset)
    const x=exporting||still?0:px,y=exporting||still?0:py
    const drive=still?0:ease(.05,.50,pressed)
    const attack=still?0:sin(PI*clamp(pressed/.48))
    const beat=(.5+.5*cos(t*TAU/quarter))**4
    const phase=t*TAU*5/9+.76*drive
    const view={t,still,dx:5*sin(.93*t)-11*x-41*drive,dy:5*cos(1.24*t)-6*y-4*drive,scale:1+.025*drive}
    c.save()
    c.scale(W/width,H/height)
    const base=1.022+.004*sin(.97*t)+.046*drive
    c.translate(width*.5+4*sin(.63*t)+x*7,height*.5+3*sin(.93*t)+y*4)
    c.scale(base,base);c.translate(-width*.5,-height*.5)
    c.drawImage(pic,(width-w)/2,(height-h)/2,w,h)
    if(!registered) {
      c.restore()
      return view
    }
    beacon(c,597,456,t+.12)
    beacon(c,567,515,t+.28)
    spin(c,407,677+4*sin(2*t+.7),76,-.32+.05*cos(1.35*t),.993+.049*sin(1.8*t),phase+.5,.12*sin(2*t))
    // The close layer moves in the opposite direction to the skyline.
    c.translate(1350+3*cos(.94*t)-5*x,700+3.2*sin(1.47*t)-5*y-6*attack)
    const near=1.035+.008*sin(1.32*t)+.05*drive
    c.scale(near,near);c.translate(-1350,-700)
    c.save()
    c.clip(cut)
    c.drawImage(pic,0,0,width,height)
    c.restore()
    antenna(c,t)
    breeze(c,t)
    headset(c,t,beat,attack)
    spin(c,1586,304+4*cos(2.24*t),57,-.61+.038*cos(t),1.159+.035*sin(t*1.82),phase+2,.12*cos(t*2.2))
    spectrum(c,t,beat)
    const drift=4*sin(1.9*t)-3*x
    spin(c,1482+.882*drift+10*drive,585-.47*drift-y+12*drive,344+2*sin(1.37*t)+43*drive,
      -.49+.017*sin(t*1.73)+.006*x-.054*drive,1.108+.01*sin(t*1.51)+.004*y,phase-.28,.15*sin(1.47*t+.44)+.04*x)
    c.restore()
    return view
  }
}
