import {W,H,PI,TAU,INK,ICE,GOLD,clamp,pad,mixOut,ease,local,shine,dot,line,arrow,txt,eq,poly,rect,capsule,gradient,star,colors,rnd} from './paint.js'
import {hit,clickTime,SHOTS} from '../core/timing.js'
const rand=rnd(99414)
const sparks=Array.from({length:125},()=>[rand()*TAU,rand(),rand()*.21,rand()*8+1,rand()])
const hues={S:'255,177,65',A:'208,82,255',B:'70,177,255'}
function tint(c,alpha,color) {
  c.save();c.globalAlpha*=clamp(alpha)
  rect(c,0,0,W,H,0,color);c.restore()
}
// The spark tracks the arc made by the scanning beam. It dies away on
// the floor before the warm backlight reaches full strength.
function tracer(c,p,grade) {
  const s=grade==='S'
  const early=s?-.73:-.46
  if(p<early || p>.088)return
  const q=clamp((p-early)/(-early))
  const v=ease(early,early+.18,p)*(1-ease(-.08,.088,p))
  const pos=r=>{
    const a=r*PI*1.2-2.8
    return [932+269*Math.cos(a)-120*ease(.72,1,r),584+309*Math.sin(a)]
  }
  const [x,y]=pos(q)
  const tone=s?'108,140,255':hues[grade]
  c.save()
  c.globalAlpha=v
  c.globalCompositeOperation='lighter'
  for(let k=26;k>0;k--){
    const u=q-k*.006
    if(u<0)continue
    const intensity=1-k/27
    const [l,m]=pos(u)
    const [a,b]=pos(u+.008)
    line(c,l,m,a,b,5*intensity,'rgba('+tone+','+intensity*.54+')')
    if(k%2===1)shine(c,l,m,39-1.27*k,tone,intensity*.29)
    dot(c,l+Math.sin(k*29.63)*k*1.2,m+Math.sin(k*47.33)*k*.88,2.2*intensity,ICE)
  }
  const power=.5+.5*Math.cos(p*52)
  shine(c,x,y,146+40*power,tone,.88)
  shine(c,x,y,29,tone,.92,23)
  shine(c,x,y,6,'179,233,255',1,111)
  shine(c,x,y,28,'235,247,255',1)
  star(c,x,y,22+17*power,ICE,-.079,1.06)
  c.restore()
}
function glints(c,p,g) {
  if (p<0||p>2.1)return
  c.save()
  c.globalCompositeOperation='lighter'
  const tone=hues[g],opacity=c.globalAlpha
  for(const [a,v,start,l,w] of sparks){
    if(w>(g==='S'?1:g==='A'?.59:.38))continue
    const t=p-start
    if(t<=0||t>v+.49)continue
    const z=t/(.49+v)
    const i=(1-z)
    const r=254+v*789*(1-(1-z)**3)
    const cos=Math.cos(a),sin=Math.sin(a)
    const x=W/2+cos*r,y=H*.72+sin*r*.76-117*z
    c.globalAlpha=opacity*i*i*.85
    line(c,x,y,x+cos*l*i*3,y+sin*l*i*3,l*.39,'rgb('+tone+')')
    if(l>6)shine(c,x,y,16*i,tone,.8)
    if(w<.052)star(c,x,y,i*14,ICE,.35,1.1)
  }
  c.restore()
}
function identity(c,card,t,exit) {
  const p=t-hit(card)
  if(p<.028||exit>.51)return
  c.save()
  const v=mixOut((p-.028)/.27)*(1-ease(.02,.45,exit))
  c.globalAlpha=clamp(v)
  c.translate(W/2,1012+18*(1-v))
  c.scale(.87+.13*v,.98)
  c.font='38px PH, "PingFang SC",sans-serif'
  const w=Math.min(622,Math.max(196,c.measureText(card.name).width+110))
  capsule(c,-w/2,-34,w,68,'#030409f7','#02040b',2)
  // A tiny equalizer is part of the plate, independent of transport controls.
  eq(c,24-w/2,1,4,44,4,3,t*.61,colors[card.grade])
  txt(c,card.name,15,-3,38,ICE,'PH','center',w-86)
  c.restore()
}
function progress(c,index,t,card,exit,accept) {
  if(exit>.36||t<hit(card)+.14)return
  const visibility=ease(hit(card)+.14,hit(card)+.43,t)*(1-ease(0,.34,exit))
  c.save();c.globalAlpha=visibility
  const top=43
  capsule(c,68,top,199,72,'#03040bcc','#ffffff48',2.3)
  txt(c,pad(index+1),133,top+34,47,ICE,'FM','center')
  txt(c,'/ 10',196,top+35,34,'#c0c4ce','FM','center')
  let x=120
  for(let i=0;i<10;i++)rect(c,x+i*10,top+58,7,3,1,i<=index?colors[card.grade]:'#a6a8c45a')
  if(accept){
    const r=ease(clickTime(card),clickTime(card)+.36,t)
    const d=Math.sin(t*4.1)
    c.globalAlpha*=r
    capsule(c,1574,967,276,76,'#060711cc','#ffffff48',2)
    txt(c,index===9?'查看结果':'点击继续',1682,1003,34,ICE,'PH','center',180)
    for(let j=0;j<2;j++)arrow(c,1791+18*j+4*d,1006,15,j?GOLD:ICE)
  }
  c.restore()
}
export function stageComposite(c,source,params,live=false,accept=false) {
  const {mode,t,index,card,exit=0,leave=-1}=params
  if(mode==='tower'){
    c.drawImage(source,0,0,W,H)
    const top=params.grades?.includes('S')?'S':params.grades?.includes('A')?'A':'B'
    if(t<.32){
      const v=1-ease(.0,.294,t)
      shine(c,W*.49,.14*H,H*.95,hues[top],v*.88,1.21)
      shine(c,W*.49,.14*H,H*.69,top==='S'?'255,210,163':'195,224,255',v*.91)
      tint(c,v*.43,top==='S'?'#ff795e':top==='A'?'#922ca5':'#3c68ad')
    }
    return
  }
  const g=card.grade,p=t-hit(card),s=g==='S'
  const mono=s&&p>=-.202&&p<-.155
  c.drawImage(source,0,0,W,H)
  // The blue anamorphic catchlight belongs to the S projection alone.
  // It travels before the photographic negative and dies on that cut.
  if(s&&p<-.21)tracer(c,p+.21,g)
  if(mono){
    c.save();c.globalCompositeOperation='saturation';rect(c,0,0,W,H,0,'#888');c.restore()
    tint(c,.029,'#f6f6ff')
  }
  if(!s&&p>-.59&&p<.01){
    const v=ease(-.57,-.204,p)*(1-ease(-.087,-.016,p))
    tint(c,.57*v,'#010105')
  }
  if(p>=0&&p<.555){
    const power=1-ease(0,.226,p)
    if(s){
      // Keep the main silhouette dark. The spill travels along the cyc.
      const lift=ease(0,.203,p)*(1-ease(.32,.555,p))
      for(const x of [.073,.927])shine(c,W*x,H*.766,218,'255,193,84',lift*.19,2.2)
      shine(c,W/2,H*.168,197,'255,189,91',power*.25,1.75)
      tint(c,.045*power,'#ffe7c1')
    }else if(g==='A'){
      for(const x of [.28,.72])shine(c,W*x,H*.68,252,'255,95,211',power*.29,1.35)
      tint(c,.058*power,'#ffc7ed')
    }else{
      shine(c,W/2,H*.298,197,'77,157,238',power*.226,1.13)
    }
  }
  const retire=s&&leave>=0&&t-leave>=SHOTS[0]?1:exit
  c.save()
  c.globalAlpha=1-ease(.015,.53,retire)
  if(c.globalAlpha>0)glints(c,p,g)
  c.restore()
  identity(c,card,t,retire)
  if(live)progress(c,index,t,card,retire,accept)
  if(exit>0&&index===9)tint(c,ease(.43,1,exit),'#050510')
}
