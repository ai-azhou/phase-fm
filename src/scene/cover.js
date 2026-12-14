import { W,H,INK,ICE,GOLD,BLUE,TAU,PI,surface,txt,star,stripes,local,dot,line,eq,capsule,shine,rnd,rect,logo,clamp,ease,poly,arrow,gradient } from './paint.js'
import { image } from '../core/storage.js'
import { makeCoverMotion } from './cover-motion.js'
// These hit rectangles are also used by the keyboard / touch controls in the DOM.
// The animated version and the first shot of a movie share this same canvas.
export const zones={
  help:[1502,48,90,90],audio:[1628,48,90,90],full:[1754,48,90,90],
  setup:[78,889,298,102],library:[397,889,242,102],last:[662,889,290,102],start:[1322,860,510,138]
}
export const labels={help:'操作说明',audio:'声音',full:'全屏',setup:'十连编排',library:'素材库',last:'上次结果',start:'调频 10 次'}
const stars=[[744,266,19],[892,114,11],[1344,396,9],[1304,102,10],[1042,510,10],[1538,285,20],[1782,458,27],[1454,691,28],[1067,829,17],[561,616,12],[690,523,11],[331,764,11],[143,287,13],[1559,152,6],[477,285,7],[1876,513,11]]
const random=rnd(3265)
const flecks=Array.from({length:66},()=>[random()*W,random()*H,random()*TAU,random()*1.8+1])
function record(c,x,y,size,color,negative=INK,turn=0){
  local(c,x,y,()=>{
    dot(c,0,0,38,color)
    c.strokeStyle=negative;c.lineCap='round'
    for(const a of [.24,PI+.24]){
      c.lineWidth=size>60?2.9:4
      c.beginPath();c.arc(0,0,30,a,a+1.08);c.stroke()
      if(size>60){
        c.lineWidth=2.1
        c.beginPath();c.arc(0,0,23,a+.14,a+.84);c.stroke()
      }
    }
    dot(c,0,0,14,negative)
    dot(c,0,0,5.5,color)
  },size/76,turn)
}
function spark(c,x,y,r=24) {
  star(c,x,y,r*1.27,INK,.23,1.15);star(c,x,y,r,GOLD,.23,1.1)
}
function sticker(c,x,y) {
  local(c,x,y,()=>{
    c.transform(1,0,-.115,1,0,0)
    // Screen-printed shadow and broken registration on the two lines of the title.
    c.save()
    for(let j=0;j<44;j++)for(let i=0;i<31;i++){
      let x=-33+j*15,y=-98+i*15
      const edge=(x-282-.32*y)**2/330**2+(y-142)**2/234**2
      if(edge>1.1||edge<.55)continue
      dot(c,x,y,Math.min(5.6,Math.max(.05,(1.14-edge)*10)),j<15?'#6395ff8e':'#101520ad')
    }
    c.restore()
    poly(c,[-76,57,208,21,538,55,456,124,700,97,569,155,630,201,-49,226,81,167,-29,149],INK)
    poly(c,[-65,206,354,167,121,225,-30,269,68,220],ICE)
    poly(c,[38,289,408,265,198,315,-41,344],BLUE)
    poly(c,[315,61,650,-40,563,25,702,21,472,122,529,61,407,94],INK)
    poly(c,[467,49,621,-30,559,33,661,31,504,84,555,51,508,62],GOLD)
    poly(c,[9,-52,212,-90,123,-38],BLUE)
    const rows=[['午夜',0,6,ICE],['调频',116,210,GOLD]]
    c.save()
    c.transform(1,0,-.045,1,0,0)
    c.lineJoin='round'
    for(const [str,x,y,fill]of rows){
      for(const [ox,oy,col,lw] of [[-11,20,BLUE,23],[-6,12,INK,26],[0,0,INK,20]]){
        for(let i=0;i<2;i++)txt(c,str[i],x+i*214+ox,y+oy-i*4,222,col,'PH','left',238,col,lw)
      }
    }
    for(const [str,x,y,fill]of rows){
      for(let i=0;i<2;i++){
        txt(c,str[i],x+i*214,y-i*4+6,222,str==='午夜'?'#b4c9fb':'#ee9400','PH','left',238,INK,9)
        txt(c,str[i],x+i*214,y-i*4,222,fill,'PH','left',238,fill,4)
      }
    }
    c.restore()
    for(const [p,col] of [
      [[-64,40,139,42,-30,49],ICE],[[70,270,249,254,124,272],GOLD],
      [[520,152,669,142,557,158],GOLD],[[552,174,629,165,543,181],GOLD],[[13,54,115,51,93,57],INK]
    ])poly(c,p,col)
    local(c,342,343,()=>{
      poly(c,[-276,-29,261,-29,228,32,-267,32,-254,16,-306,16],INK)
      stripes(c,-251,-22,52,45,GOLD,14,7)
      txt(c,'MIDNIGHT SIGNAL',-193,-1,51,ICE,'FM','left',360)
    },1,.010)
    spark(c,467,-78,53);spark(c,541,-115,24);spark(c,-15,257,31)
    c.save();c.transform(1,0,.11,1,0,0)
    local(c,-6,-114,()=>{
      rect(c,-14,-25,205,48,9,INK,ICE,3.5)
      record(c,14,-1,35,GOLD)
      txt(c,'神秘频道',46,-1,30,ICE,'PH','left',134)
    },1,-.028)
    c.restore()
  },1.014,-.079)
}
function titlePlate(){
  const c=surface(920,814)
  sticker(c,164,362)
  return c.canvas
}

function title(c,plate,{t,dx,dy,scale}) {
  c.save()
  c.translate(dx,dy);c.scale(scale,scale)
  c.drawImage(plate,0,0)
  local(c,164,362,()=>{
    c.transform(1,0,-.115,1,0,0)
    local(c,342,343,()=>eq(c,168,1,7,42,5,3,t*1.54+.7,GOLD),1,.010)
    const gleam=Math.max(0,Math.cos(2.13*t-1))**10
    shine(c,467,-78,64,'255,191,39',gleam*.66)
    star(c,467,-78,gleam*23,ICE,.23,1.15)
  },1.014,-.079)
  c.restore()
}

function startBtn(c,key,x,y,w,h,active,pressed,flash,turn=0) {
  const start=key==='start'
  c.save()
  c.translate(x+w*.5,y+h*.5+(pressed?5:0))
  const sc=pressed?.962:active?1.034:1
  c.scale(sc,sc);c.translate(-w*.5,-h*.5)
  c.transform(1,0,-.128,1,.064*h,0)
  c.shadowColor='#02020bb5';c.shadowBlur=16;c.shadowOffsetY=10
  capsule(c,-4,2,w+8,h+9,INK,'#04030d',6)
  c.shadowBlur=0;c.shadowOffsetY=0
  const color=start?(pressed?ICE:GOLD):(active?ICE:INK)
  const ink=start||active?INK:ICE
  capsule(c,0,0,w,h,color,start?INK:'#ffffffa8',start?6:3.8)
  if(start) {
    c.save();c.clip()
    stripes(c,w-150,0,155,h,'#c5980030',12,4)
    if(flash>0&&flash<1){
      c.globalAlpha=.56
      let x=flash*(w+220)
      poly(c,[x-55,0,x+12,0,x-68,h,x-136,h],ICE)
      poly(c,[x+30,0,x+51,0,x-30,h,x-50,h],ICE)
    }
    c.restore()
    capsule(c,5,5,w-10,h-10,null,'#fffaa0',3)
    record(c,80,68,76,ink,color,turn)
    txt(c,'调频',143,65,57,ink,'PH','left',126)
    txt(c,'10',270,65,84,ink,'FM','left',87)
    txt(c,'次',350,65,55,ink)
    arrow(c,w-57,69,21,ink,.85);arrow(c,w-37,69,21,ink,.85)
  } else{
    local(c,58,h*.5,()=>{
      if(key==='setup'){
        for(const [n,xx] of [[-15,7],[0,-9],[15,1]]){
          rect(c,-24,n-2.5,48,5,2.5,ink);dot(c,xx,n,6.8,ink);dot(c,xx,n,2.7,color)
        }
      }else if(key==='last'){
        c.lineCap='round';c.lineJoin='round'
        c.beginPath();c.arc(0,0,21,PI*1.04,PI*2.82)
        c.strokeStyle=ink;c.lineWidth=4.6;c.stroke()
        line(c,-21,-1,-21,-15,4.6,ink);line(c,-21,-1,-9,-2,4.6,ink)
        line(c,0,-10,0,0,4.6,ink);line(c,0,0,8,5,4.6,ink)
      }else{
        c.save();c.rotate(-.18);rect(c,-22,-22,34,40,5,color,ink,4);c.restore()
        rect(c,-12,-16,35,42,4,ink,color,3)
        star(c,6,4,13,color,0,1.1)
      }
    })
    txt(c,labels[key],101,h*.49-1,39,ink,'PH','left',w-137)
  }
  c.restore()
}
function icon(c,key,x,y,w,h,hover,muted,full) {
  local(c,x+w/2,y+h/2,()=>{
    c.lineCap='round';c.lineJoin='round'
    const color=hover?INK:ICE
    dot(c,0,3,45,INK,INK,3);dot(c,0,0,43,hover?GOLD:INK,'#ffffff96',3.5)
    if(key==='help'){
      txt(c,'?',-2,-3,60,color,'FM','center')
    }else if(key==='audio'){
      poly(c,[-24,-9,-14,-9,-2,-21,-2,21,-14,9,-24,9],color,color,2.5)
      if(!muted)for(const r of [13,24]){
        c.beginPath();c.arc(-1,0,r,-.742,.742);c.strokeStyle=color;c.lineWidth=5;c.stroke()
      }else{
        line(c,9,-8,23,8,5,color);line(c,9,8,23,-8,5,color)
      }
    }else {
      for(let i=0;i<4;i++){
        let a=full?8:19,b=full?20:6
        line(c,a,a,b,a,5,color);line(c,a,a,a,b,5,color);c.rotate(PI/2)
      }
    }
  },hover?1.054:1)
}
function streak(c,t){
  const u=t%5.7
  if(u>1.2)return
  for(let i=0;i<2;i++) {
    const v=clamp((u-i*.19)/.9)
    if(!v||v>=1)continue
    const x=886-i*145-884*v,y=-54+i*48+433*v
    c.save();c.globalAlpha*=Math.sin(v*PI)
    const g=gradient(c,[x,y,x+275,y-136],['#e7fcff','#86cbffab','#4365ff00'])
    line(c,x,y,x+275,y-136,1.7,g)
    shine(c,x,y,16,'129,211,255',.9);star(c,x,y,6,ICE,.22,1.1);c.restore()
  }
}
function fade(c,pressed){
  c.save();c.globalAlpha=ease(.238,.57,pressed)
  rect(c,0,0,W,H,0,'#010207')
  c.restore()
}
export async function createCover() {
  const pic=await image('./ui/cover.webp')
  const art=titlePlate(),motion=makeCoverMotion(pic)
  function draw(c,{t=0,hover='',down='',pressed=-1,muted=false,full=false,exporting=false,mode='manual',hasLast=false,bare=false}) {
    const tap=pressed>=0
    if(tap&&pressed>=.595){rect(c,0,0,W,H,0,'#010207');return}
    const view=motion(c,t,pressed,exporting)
    t=view.t
    rect(c,0,0,W,176,0,gradient(c,[0,0,0,176],['#04061760','#04061700']))
    rect(c,0,757,W,323,0,gradient(c,[0,757,0,H],['#03030c00','#03030c20','#03030c86']))
    streak(c,t)
    for(const [sx,sy,rs] of stars) {
      const v=Math.max(0,Math.cos(t*2.23+sx*.095))**6
      if(v<.001)continue
      shine(c,sx,sy,rs*3,'174,218,255',v*.5)
      star(c,sx,sy,rs*1.43*v,ICE,.19,1.2)
    }
    c.save()
    c.globalCompositeOperation='lighter'
    c.globalAlpha=.74
    for(const [sx,sy,p,s]of flecks){
      const v=.5+.5*Math.cos(t*1.91+p)
      const x=(sx+13*t+13*Math.sin(p+t*.8))%1940,y=(sy-18*t%1100+1100)%1100
      if(v>.21)dot(c,x,y,s*v,s>2?'#ffee83':'#87bcff')
    }
    c.restore()
    if(tap&&!view.still){
      let p=clamp(pressed/.35)
      c.save()
      c.globalAlpha=1-ease(0,.37,pressed)
      dot(c,1601,929,33+208*ease(0,.45,pressed),null,ICE,5)
      for(let j=0;j<17;j++){
        const a=j*2.4,r=p*330+67
        line(c,1601+Math.cos(a)*r,929+Math.sin(a)*r,1601+Math.cos(a)*(r+12+80*(j%2)),929+Math.sin(a)*(r+12+80*(j%2)),j%2?4:8,ICE)
      }
      c.restore()
      if(pressed>.225&&pressed<.38){
        const src=c.canvas
        for(let i=0;i<5;i++){
          const top=(Math.sin(Math.floor(pressed*30)*.87+i*27)+1)*480
          c.drawImage(src,0,top*src.height/H,src.width,(16+i*4)*src.height/H,(i%2?-1:1)*(10+7*i),top,W,16+i*4)
        }
      }
    }
    title(c,art,view)
    if(bare) {
      if(tap)fade(c,pressed)
      return
    }
    logo(c,78,92,.87)
    if(!exporting)for(const k of ['help','audio','full'])icon(c,k,...zones[k],hover===k,muted,full)
    for(const k of ['setup','library'])startBtn(c,k,...zones[k],hover===k,down===k,0)
    if(hasLast&&!exporting&&!tap)startBtn(c,'last',...zones.last,hover==='last',down==='last',0)
    c.save()
    c.translate(1749,854);c.rotate(-.046)
    capsule(c,-142,-43,214,62,INK,INK,5)
    for(let i=0;i<3;i++)poly(c,[-121+i*10,-23,-115+i*10,-23,-123+i*10,-1,-129+i*10,-1],GOLD)
    txt(c,mode==='manual'?'自由编排':'随机抽取',-83,-17,30,ICE,'PH','left',130)
    c.restore()
    const f=hover==='start'?(t*1.245)%1.6:(t*.42)%2.18
    if(tap&&!view.still)shine(c,1577,944,224,'255,207,24',Math.sin(clamp(pressed/.44)*PI)*.95,2)
    startBtn(c,'start',...zones.start,hover==='start',down==='start'||(tap&&pressed<.16),tap?pressed*4:f,t*1.82)
    if(tap)fade(c,pressed)
  }
  return {draw,art,pic}
}
