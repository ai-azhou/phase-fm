import * as T from 'three'
import {PI,V,palette as C} from './core.js'

// Equipment nodes are located at the centre of their front panel, facing +Z.
export function bolts(k,w,h,z=0,d=.01,col=C.grey) {
  for(const s of [-1,1])for(const t of [-1,1]) {
    k.disc(w*s*.5,h*t*.5,z,d,.009,col,.72,0,8)
  }
}
export function monitor(k,w,h,{screen=8,slot=-1,station=false,seed=1,depth=w*.63,color=C.dark,gain=1,wide=false,side=false}={}) {
  const lip=w*(wide?.037:.061), chin=h*(wide?.075:.112)
  const sx=side?-.05*w:0, sy=(chin-lip)*.51
  const sw=w-lip*2-(side?.107*w:0), sh=h-chin-lip
  k.box(0,0,-depth*.49-.035,w*.964,h*.965,depth*.91,color,w*.06,.29)
  k.box(0,0,-w*.057,w,h,w*.107,color,w*.041,.43)
  k.box(sx,sy,-.006,sw+lip*.77,sh+lip*.77,.024,C.casing,.017,.61)
  k.box(sx,sy,.003,sw+.016,sh+.018,.022,0x080a18,.012,.35)
  k.print(sx,sy,.017,sw,sh,slot>=0?2:station?4:1,slot>=0?slot:screen,gain,seed,.044)
  for(const side of [-1,1]){
    const edge=k.at(w*side*.485,0,-depth*.48,side*PI*.5)
    edge.box(0,0,0,depth*.62,h*.75,.009,color,0,.3)
    for(let j=0;j<7;j++) edge.box(-depth*.19+j*depth*.053,h*.183,.007,w*.013,h*.248,.008,C.black,0,.16)
  }
  const ledY=-h*.5+chin*.42
  k.disc(w*.326,ledY,.004,w*.006,.015,C.green,.1,1,8)
  k.disc(-w*.164,ledY,.006,w*.013,.011,C.glint,.47,3,10)
  k.disc(-w*.114,ledY,.004,w*.006,.012,C.red,.48,1,8)
  for(let j=0;j<3;j++)k.disc(w*(.205+.025*j),ledY,.003,w*.0058,.012,C.white,.48,3,8)
  if(side) {
    for(let j=0;j<2;j++) {
      k.disc(.42*w,(.24-.18*j)*h,.009,w*.044,.023,C.trim,.8,0,14)
      k.disc(.42*w,(.24-.18*j)*h,.024,w*.031,.017,C.black,.6,0,14)
    }
    for(let j=0;j<9;j++)k.box(w*.42,-h*(.046+.025*j),.008,w*.068,.008,.01,C.grey,0)
  }
  if(slot>=0) k.glow(sx,sy,w*.1,w*2.12,0xffffff,slot===10?.105:slot===8?.183:.098,slot+10)
  return k
}

function cone(k,x,y,z,r,profile,paint,gloss,quality=32,material=0) {
  const geo=k.cache('cone'+profile.flat().join('/')+':'+quality,()=>new T.LatheGeometry(profile.map(v=>new T.Vector2(...v)),quality))
  const m=new T.Matrix4().makeRotationX(PI*.5).setPosition(x,y,z).scale(V(r,r,r))
  k.piece(geo,m,paint,gloss,material)
}
export function woofer(k,x,y,r,{light=false,ribbed=false,quality=32,bolted=false,mini=false}={}) {
  const q=k.at(x,y,0)
  const m=mini?16:quality
  q.disc(0,0,.008,r,.028,C.rubber,.52,0,m)
  cone(q,0,0,.018,r,[[1,0],[.962,.044],[.919,.049],[.896,0]],light?C.glint:C.trim,.76,m)
  cone(q,0,0,.025,r,[[.9,0],[.85,.073],[.8,.091],[.727,.058],[.68,0]],light?C.casing:0x1b2032,.57,m)
  const profile=[[.75,.075]]
  if(ribbed)for(let j=0;j<6;j++)profile.push([.74-.088*j,.078-j*.012],[.7-.088*j,.055-j*.012])
  profile.push([.19,.008])
  cone(q,0,0,.026,r,profile,light?0x8995b3:ribbed?C.casing:0x282d40,ribbed?.8:.48,m,light?5:ribbed?7:6)
  q.ball(0,0,.023,r*.246,r*.246,r*.155,light?C.dark:C.rubber,.78,0,mini?10:16)
  if(bolted)bolts(q,r*1.65,r*1.65,.014,r*.036,C.ink)
}
export function speaker(k,w,h,d,opts={}) {
  const {count=1,casing=C.dark,light=false,ribbed=false,horizontal=false,bezel=true}=opts
  k.box(0,0,-d*.51,w,h,d,casing,.022,.28)
  if(bezel){
    k.box(0,0,-.01,w*.987,h*.985,.034,C.casing,.011,.52)
    k.box(0,0,.005,w*.94,h*.947,.018,C.dark,.007,.21)
    bolts(k,w*.885,h*.88,.021,Math.min(w,h)*.022)
  }
  for(let j=0;j<count;j++) {
    const q=(j+.5)/count-.5
    const rad=horizontal?Math.min(w/count,h):Math.min(w,h/count)
    woofer(k,horizontal?w*q:0,horizontal?0:h*q,rad*(ribbed?.455:.407),{light:light===true||(light==='top'&&j===count-1),ribbed,bolted:ribbed,mini:rad<.36})
  }
}
export function speakersDeluxe(k,w=.78,h=1.04) {
  k.box(0,0,-.322,w,h,.65,0x191e2a,.031,.28)
  k.box(0,0,-.002,w*.982,h*.973,.035,0x34394c,.015,.47)
  bolts(k,w*.893,h*.91,.023,.015)
  for(let i of [-1,1]) k.disc(i*w*.357,-h*.043,.021,h*.067,.012,0x111622,.14,0,24)
  k.box(0,-h*.226,.024,w*.594,h*.422,.023,C.ink,.024,.66)
  woofer(k,0,-h*.228,h*.196,{ribbed:false})
  woofer(k,0,h*.17,h*.209,{light:true})
  for(let j=0;j<8;j++)k.box(-w*.404+j*w*.04,h*.409,.026,.018,.026,.012,C.grey,0,.48)
}

export function equipment(k,w,h,style=0) {
  k.box(0,0,-.205,w,h,.41,C.dark,.014,.4)
  k.box(0,0,-.006,w*.978,h*.948,.023,style===2?0x42323a:C.casing,.01,.58)
  bolts(k,w*.915,h*.68,.018,.009)
  if(style===0) {
    for(let s of [-1,1]){
      const r=h*.298
      k.disc(w*.226*s,0,.019,r,.02,C.brass,.26,0,18)
      k.disc(w*.226*s,0,.035,r*.43,.016,C.ink,.62,0,18)
      for(let j=-3;j<=3;j++){
        const u=j*r*.227
        const extent=Math.sqrt(r*r-u*u)
        k.box(w*.226*s+u,0,.04,r*.062,extent*2,.011,C.ink,0)
        k.box(w*.226*s,u,.045,extent*2,r*.07,.011,C.ink,0)
      }
    }
  } else {
    for(let j=0;j<4;j++){
      const x=w*(-.36+j*.071)
      k.disc(x,0,.022,h*.092,.027,j<2?C.grey:C.black,.72,0,12)
      k.disc(x,-h*.245,.017,h*.038,.018,j===1?C.green:C.red,.47,j!==2?4:0,8)
    }
    k.box(w*.044,0,.019,w*.222,h*.466,.018,C.black,.003)
    for(let j=0;j<10;j++)k.box(w*(-.042+j*.019),0,.031,w*.012,(.11+Math.abs(Math.cos(j*1.2))*.2)*h,.013,j>7?0xd24123:0xbb642d,0,.2,4)
    k.disc(w*.298,0,.025,h*.289,.063,C.grey,.78,0,22)
    k.disc(w*.298,0,.056,h*.241,.018,C.grey,.74,0,22)
    k.box(w*.298,h*.158,.067,.006,h*.138,.01,C.black,0)
  }
}
export function lightBank(k,amount=3,spacing=.14) {
  for(let j=0;j<amount;j++){
    const x=(j-(amount-1)*.5)*spacing
    k.disc(x,0,.01,.05,.13,C.dark)
    k.disc(x,0,.086,.031,.036,C.white,.66,3)
    k.glow(x,0,.116,.49,0xffe3d7,.30,3)
  }
}

export function stageCase(k,w,h,col=C.dark) {
  k.box(0,0,-.32,w,h,.64,col,.02,.27)
  for(let s of [-1,1]){
    k.box(w*.476*s,0,0,w*.025,h,.028,C.trim,.003,.65)
    k.box(0,h*.47*s,0,w,h*.029,.028,C.trim,.003,.64)
    for(let t of [-1,1]) k.box(w*.437*s,h*.423*t,.009,w*.122,h*.142,.034,C.casing,.008,.7)
  }
  const label=k.at(w*.18,h*.221,.019,0,-.19)
  label.box(0,0,0,.175,.088,.017,C.grey,.006)
  for(let j=0;j<4;j++)label.box(-.052+j*.035,0,.012,.019,.052,.008,C.dark,0)
}
