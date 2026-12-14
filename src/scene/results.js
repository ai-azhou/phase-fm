import {W,H,PI,TAU,INK,GOLD,ICE,clamp,ease,eq,mixOut,pad,poly,colors,rect,capsule,line,star,shine,local,rnd,gradient,txt,stripes,surface,logo} from './paint.js'
import { rank } from '../core/pool.js'
import { getThumb } from './thumb.js'
const RAMP={S:['#fffef6','#fff48d','#f78a15','#ffc42f'],A:['#fbe3ff','#ffafff','#cf49fb','#f979f9'],B:['#f3ffff','#83edff','#4282ff','#61c8ff']}
export const spacing=326, tileW=310,tileH=225
const rf=rnd(776)
const confetti=Array.from({length:95},()=>[rf()*W,rf()*H,.24+rf(),rf()*TAU])
const edge=14
function label(c,g,x,y){
  local(c,x,y,()=>{
    c.save()
    c.transform(1,0,-.015,1,0,0)
    for(let n=0;n<6;n++){
      const grad=gradient(c,[0,-42,0,56],n===5?RAMP[g]:['#000','#4e3848','#120a27'])
      txt(c,g,0,12-n*2,125,grad,'FM','center',84,n===5?'#fbfdff9a':'#121022',n===5?1.6:9)
    }
    c.restore()
  },.94)
}
function tile(card,img,index){
  const c=surface(tileW,tileH)
  const g=card.grade,color=colors[g],person=card.type!=='item'
  const w=tileW,h=tileH
  rect(c,0,0,w,h,edge,INK)
  c.save();c.clip()
  rect(c,0,0,w,h,0,gradient(c,[0,h,210,-80],['#060b1a',({S:'#55233b',A:'#231445',B:'#0d235a'})[g],color]))
  const r=h*.81
  shine(c,w*.77,h*.63,r*1.4,g==='S'?'255,145,24':g==='A'?'221,51,246':'35,139,255',.8)
  stripes(c,0,0,w,h,'#faffff12',12,3)
  c.save();c.globalAlpha=.185
  txt(c,g,-12,h*.51,365,color,'FM','left',208)
  c.restore()
  const side=person?(card.actors[0].kind==='model'?274:305):236
  const x=person?183:191
  c.shadowColor='#09091586';c.shadowOffsetX=-8;c.shadowOffsetY=6;c.shadowBlur=12
  c.drawImage(img,x-side/2,h*.52-side*.5,side,side)
  c.shadowBlur=0;c.shadowColor='transparent'
  rect(c,0,0,w,h,0,gradient(c,[0,h*.57,0,h],['#02031000',[.37,'#07081b18'],'#030611ea']))
  poly(c,[0,0,89,0,67,43,0,43],'#070a16f2')
  txt(c,'NO. '+pad(index+1),14,22,23,ICE,'FM','left',55)
  if(card.actors.length===3){
    capsule(c,w-69,11,56,37,'#0b0a10d9',null)
    txt(c,'三人',w-41,28,18,ICE,'PH','center')
  }
  label(c,g,52,h-62)
  txt(c,card.name,192,h-32,30,ICE,'PH','center',202,'#090a1588',4)
  rect(c,0,h-8,w,8,0,color)
  c.restore()
  rect(c,2,2,w-4,h-4,edge,null,color,4)
  rect(c,6,6,w-12,h-12,edge-3,null,'#fffffe5c',2)
  return c.canvas
}
function backdrop(image){
  const bg=surface(W,H,true)
  const c=bg
  rect(c,0,0,W,H,0,'#0b0d1a')
  if(image){
    c.save()
    c.globalAlpha=.54;c.filter='blur(18px)'
    c.drawImage(image,-40,-24,W+80,H+48)
    c.restore()
  }
  rect(c,0,0,W,H,0,gradient(c,[982,408,80,982,408,1090],['#080e2233','#090715a1','#010106e8']))
  stripes(c,0,0,W,H,'#8791ff0c',7,2)
  c.save();c.globalAlpha=.27
  eq(c,100,506,85,900,11,9,.4,'#5166aa44')
  c.restore()
  logo(c,76,79,.67)
  return c.canvas
}
export async function makeResults(run,background){
  const items=run.cards.map((card,index)=>({card,index})).sort((a,b)=>rank(a.card.grade)-rank(b.card.grade))
  const tiles=[]
  for(const {card,index} of items){
    tiles.push(tile(card,await getThumb(card.actors[0]),index))
  }
  const bg=backdrop(background)
  function draw(c,t,exporting=false) {
    c.drawImage(bg,0,0)
    c.save();c.globalAlpha=.6
    for(const [x,y,s,p] of confetti){
      const px=(x+12*t*s+22*Math.sin(p+.51*t))%W
      const py=(y-(t*31*s)%H+H)%H
      local(c,px,py,()=>rect(c,-1,-4,2,8,0,x<620?'#ffcf53':'#98abff'),s,2.5+p+t*.49)
    }
    c.restore()
    const title=ease(.0,.45,t)
    local(c,960,175-59*(1-title),()=>{
      c.globalAlpha=title
      const gradientText=gradient(c,[0,-53,0,68],['#fff','#fff','#c4cce5','#eaeaff'])
      c.save()
      c.transform(1,0,-.16,1,0,0)
      txt(c,'调频结果',0,4,107,INK,'PH','center',464,INK,15)
      txt(c,'调频结果',0,-7,107,gradientText,'PH','center',464,gradientText,2)
      stripes(c,-328,-27,77,43,GOLD,21,11);stripes(c,258,-27,77,43,GOLD,21,11)
      c.restore()
      txt(c,'S I G N A L    A C Q U I R E D',-8,76,24,GOLD,'FM','center',306)
    })
    for(const [k,im] of tiles.entries()){
      const u=t-.195-k*.13;if(u<=0)continue
      const x=(W-4*spacing)*.5+(k%5)*spacing
      const y=(k<5?431:679)
      const grade=items[k].card.grade
      if(grade==='S')shine(c,x,y,246,'255,171,45',.47+.21*Math.sin(4*t+k))
      const amt=mixOut(u/.26)
      c.save();c.globalAlpha=ease(0,.11,u)
      c.translate(x,y+48*(1-amt));c.rotate(-.075*(1-amt))
      const scale=.72+.28*amt+.055*Math.sin(Math.PI*ease(.05,.35,u))
      c.scale(scale,scale)
      c.translate(-tileW/2,-tileH/2)
      c.shadowColor='#030411a0';c.shadowBlur=12;c.shadowOffsetY=10
      c.drawImage(im,0,0)
      c.shadowColor='transparent'
      if(u<.64){
        c.save()
        rect(c,0,0,tileW,tileH,edge,null);c.clip()
        c.globalCompositeOperation='lighter'
        const a=u*990-88
        rect(c,0,0,tileW,tileH,0,gradient(c,[a-131,0,a+91,124],['#fffff800','#fffef8b3','#ffffff00']))
        c.restore()
      }
      if(grade==='S' || u<.5){
        const shimmer=.5+.5*Math.sin(t*4+.43*k)
        star(c,tileW-21,16,23*shimmer+7,ICE,.35,1.3)
        shine(c,tileW-21,16,53,'255,219,150',.65*shimmer)
        star(c,16,120,30*(1-shimmer),ICE,.18,1.25)
      }
      c.restore()
    }
    if(exporting){
      c.save();c.globalAlpha=ease(1.3,1.9,t)
      eq(c,674,938,54,102,7,4,t,GOLD)
      c.restore()
    }
    if(t<.14){c.save();c.globalAlpha=1-ease(.0,.14,t);rect(c,0,0,W,H,0,INK);c.restore()}
  }
  return {draw,items,bg}
}
