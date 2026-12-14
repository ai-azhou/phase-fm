// Run with node tools/actors-nix.mjs [--variants] [--draft] in the Vite project.
import * as T from 'three'
import { mkdir } from 'node:fs/promises'
import { Model, V, Q, add, sub, mix, mul, paint } from './actors-build.mjs'
import { bakeAO } from './actors-ao.mjs'
import { animate } from './actors-motion.mjs'

const model = new Model()
const draw = model.draw
const { PI, sin, cos, abs, pow, sqrt } = Math
const Z = [0,0,0]
const shell = n => paint('shell',n)
const cloth = n => paint('cloth',n)
const nylon = n => paint('nylon',n)
const steel = n => paint('steel',n)
const vinyl = n => paint('vinyl',n)
const black=vinyl(0x171929), soft=vinyl(0x333348), carbon=steel(0x404258), shadow=vinyl(0x0b0d14)
const ivory=shell(0xfff6de), pearl=shell(0xe0e7ec), cherry=shell(0xd02a17), tangerine=shell(0xff531c)
const sand=nylon(0xf7f3e2), fiesta=nylon(0xff4617), flame=nylon(0xd02510), body=cloth(0x302d43), belt=cloth(0x141624)
const silver=steel(0xc4d0d9), dark=steel(0x656b7f), brass=steel(0xffb64a), gold=shell(0xffbe34)
const cyan=paint('cyan',0x35fffb), amber=paint('warm',0xff8634), ice=paint('pearl',0xedffff)
const teal=paint('blue',0x14aabd), grid=paint('mesh',0x393e57), glass=paint('smoke',0x0e1429)
const sides = [[1,'Left'],[-1,'Right']]
const sideLabel=s=>s===1?'Left':'Right'
const bodyPoints={
  Hips:[0,860,0], Spine:[0,930,0], Spine1:[0,1035,4], Spine2:[0,1150,4],
  Neck:[0,1305,20], Head:[0,1425,24]
}
const headCenter=[0,1515,28]
for(const name of Object.keys(bodyPoints)){
  const idx=Object.keys(bodyPoints).indexOf(name)
  model.joint(name,Object.keys(bodyPoints)[idx-1],bodyPoints[name])
}
for(const [s,prefix] of sides) {
  const pose=s>0 ? {
    UpLeg:[108,840,2],Leg:[189,476,97],Foot:[244,152,28],ToeBase:[294,66,190],
    Shoulder:[126,1235,0],Arm:[214,1222,4],ForeArm:[367,1023,55],Hand:[384,809,179]
  } : {
    UpLeg:[-104,840,0],Leg:[-156,481,58],Foot:[-178,152,-66],ToeBase:[-223,66,94],
    Shoulder:[-126,1235,0],Arm:[-214,1222,4],ForeArm:[-464,1184,82],Hand:[-314,1393,95]
  }
  const parents={UpLeg:'Hips',Leg:'UpLeg',Foot:'Leg',ToeBase:'Foot',Shoulder:'Spine2',Arm:'Shoulder',ForeArm:'Arm',Hand:'ForeArm'}
  for(const [name,pt] of Object.entries(pose))model.joint(prefix+name,['Hips','Spine2'].includes(parents[name])?parents[name]:prefix+parents[name],pt)
  model.joint(prefix+'Eye','Head',add(headCenter,[s*76,3,181]))
  model.joint(prefix+'Ear','Head',add(headCenter,[s*130,97,0]))
  model.joint(prefix+'Cord','Spine2',[s*115,1240,197])
}
model.joint('Player','Hips',[-90,877,166])
model.joint('Cable','Hips',[104,844,144])
model.joint('Tail','Hips',[198,898,39])
for(let i=0;i<7;i++)model.joint('Meter'+i,'Head',add(headCenter,[(i-3)*8,-48,188]))
const point=name=>model.bones[name].point
const mirror=(pts,s)=>pts.map(([x,y])=>[s*x,y])
const shrink=(pts,n)=>pts.map(([x,y])=>[x*n,y*n])
function screw(o,x,y,z,r=4) {
  o.circle(carbon,[x,y,z],r,r*.5,Z,8)
  o.box(silver,[x,y,z+r*.29],[r*1.3,r*.26,r*.08],0,[0,0,35])
}
function slidingClip(o,x,y,z,w=45,h=32) {
  const b=o.at([x,y,z])
  b.box(carbon,Z,[w+8,h,10],4)
  b.box(black,[0,0,6],[w-2,h-8,6],2)
  b.box(silver,[0,5,10],[w+3,7,6],1)
  b.box(brass,[0,-5,11],[w*.56,7,5],1)
  for(const s of [-1,1])b.box(silver,[s*(w*.5+1),0,7],[6,h-1,7],1)
}

function helmet(){
  const o=draw.bone('Head').at(headCenter)
  o.profile(ivory,[
    [-156,4,4],[-152,65,77],[-137,112,109],[-112,141,128],[-86,168,143],
    [-50,183,150],[-6,188,158],[44,187,157],[79,176,152],[110,159,133],[132,128,108],
    [149,91,79],[156,40,43],[158,1,1]
  ],{n:48,power:.86})
  const mask=[[-166,48],[-150,76],[-84,88],[0,91],[84,88],[150,76],[166,48],[166,-26],[137,-74],[65,-105],[-65,-105],[-137,-74],[-166,-26]]
  o.visor(shadow,[0,0,146],mask,24,8,15,.0008,.0008)
  o.visor(silver,[0,0,156],shrink(mask,.984),14,5,13,.0008,.0008)
  o.visor(black,[0,0,164],shrink(mask,.958),12,5,13,.0009,.0008)
  o.visor(glass,[0,0,173],shrink(mask,.92),14,5,16,.00103,.001)
  // A pale highlight in the visor follows its upper bevel.
  o.rope(carbon,[[-148,55,154],[-103,73,166],[-27,81,172],[46,80,171],[111,73,165],[147,53,154]],1.9,20,5)
  for(const [s,prefix] of sides){
    const eye=o.bone(prefix+'Eye').at([s*76,3,181],[0,9*s,-s*10])
    eye.oval(teal,[0,-1,-1],[22,40,7],Z,24)
    eye.oval(cyan,[0,0,3],[17.6,34.5,6],Z,24)
    eye.oval(ice,[-4,9,7.7],[7.5,19,1.6],Z,18)
    eye.box(ice,[-s*11,27,7],[8,8,3],2,[0,0,30])
    for(let i=0;i<3;i++){
      const x=s*(110+i*10), y=-35+i*2
      o.box(i===1?amber:tangerine,[x,y,188-.00104*x*x-.001*y*y],[5,14,3],1,[0,14*s,-s*28])
    }
    // Upper brow stamps and wing-like temple hinges.
    o.plate(black,[s*144,89,92],mirror([[0,-25],[32,-19],[24,22],[-14,31]],s),12,2,3,[0,32*s,0])
    o.box(tangerine,[s*137,98,105],[22,8,12],2,[0,33*s,-14*s])
    const cheek=o.at([s*114,-107,99],[12,33*s,-25*s])
    cheek.box(carbon,Z,[63,14,10],4)
    for(let i=-1;i<=1;i++)cheek.box(dark,[14*i,0,6],[5,10,3],1,[0,0,13])
    o.rope(carbon,[[s*145,-88,78],[s*141,-104,33],[s*129,-129,-34],[s*106,-127,-87]],2.7,9)
    screw(cheek,22,0,7,3.2)
  }
  for(let i=0;i<7;i++) {
    const h=[6,12,19,10,16,11,7][i]
    o.bone('Meter'+i).box(cyan,[(i-3)*8,-48,187],[4,h,4],1.4)
  }
  const brow=o.at([0,111,139],[-31,0,0])
  brow.box(black,Z,[116,31,15],6)
  brow.stamp('word',[0,0,8],97,26)
  const chin=o.at([0,-130,112],[33,0,0])
  chin.box(black,Z,[77,19,12],5)
  chin.box(brass,[0,0,7],[40,5,5],1)
  o.box(carbon,[0,-4,-149],[174,99,25],10,Z,2)
  o.box(grid,[0,-4,-164],[147,66,9],4)
  o.at([0,-4,-170],[0,180,0]).stamp('radio',Z,123,35)
  for(let i=-2;i<=2;i++)o.box(black,[i*20,-90,-121],[9,39,13],3,[20,0,0])
  // The over-ear headband contains a knitted underside, an alloy spine, and a rear power lead.
  o.arc(belt,[0,-16,-8],190,15,Z,7,166,46,9)
  o.arc(carbon,[0,-16,-14],208,6,Z,12,156,40,7)
  o.arc(tangerine,[0,-16,4],202,4,Z,14,152,40,6)
  for(const [s,prefix] of sides){
    const e=o.bone(prefix+'Ear').at([s*128,116,34],[3,12*s,-8*s])
    const ear=mirror([[-64,9],[32,142],[49,124],[55,-28],[5,-45]],s)
    e.plate(carbon,Z,ear,41,5,12)
    e.plate(s>0?ivory:tangerine,[0,1,25],shrink(ear,.954),16,4,10)
    e.plate(black,[s*4,3,37],shrink(ear,.77),9,2,8)
    e.plate(grid,[s*7,6,44],shrink(ear,.63),5,2,8)
    e.rope(cyan,[[s*-25,14,51],[s*27,86,51],[s*31,63,51]],3.6,6,5)
    for(let i=0;i<3;i++)e.box(i===0?amber:dark,[s*(16-i*4),36-i*14,52],[23+i*7,5,4],1.5,[0,0,-18*s])
    const pad=o.at([s*187,1,-5],[0,s*76,0])
    pad.circle(belt,[0,0,-5],98,47,Z,40,101)
    pad.arc(black,[0,0,18],87,14,Z,0,360,40,8)
    pad.circle(carbon,[0,0,26],90,26,Z,40,82)
    pad.circle(tangerine,[0,0,41],84,13,Z,36,80)
    pad.circle(black,[0,0,53],77,15,Z,36,73)
    pad.arc(silver,[0,0,60],67,5)
    pad.circle(grid,[0,0,61],62,9,Z,32)
    for(let i=0;i<4;i++)pad.arc(i===2?amber:cyan,[0,0,66],56,3,Z,i*90+9,72,10,5)
    pad.circle(carbon,[0,0,68],47,6,Z,32)
    pad.circle(black,[0,0,72],41,7)
    pad.stamp('logo',[0,0,76],64,61)
    for(let i=0;i<8;i++) {
      const screwPoint=pad.at(Z,[0,0,i*45+22.5])
      screw(screwPoint,0,77,53,3.5)
    }
    const hinge=o.at([s*195,104,13],[0,14*s,-21*s])
    hinge.box(black,Z,[48,53,46],7)
    hinge.box(dark,[0,8,22],[40,27,11],3)
    hinge.box(tangerine,[0,8,28],[22,8,4],1.5)
    o.rope(belt,[[s*215,-42,-40],[s*206,-103,-75],[s*179,-124,-72],[s*145,-116,-69]],7,11,7)
  }
  const mic=o.at([0,0,0])
  mic.rope(black,[[212,-48,32],[205,-88,74],[180,-113,139],[115,-122,182],[79,-112,201]],5.4,17,8)
  mic.rope(silver,[[163,-119,155],[137,-123,173],[113,-122,183],[80,-112,202]],4.4,11,7)
  const receiver=mic.at([75,-110,203],[6,14,-16])
  receiver.box(black,Z,[54,25,23],9,Z,2)
  receiver.box(grid,[0,0,11],[35,15,5],4)
  receiver.box(cyan,[-15,0,15],[6,9,3],1)
}

function crease(amplitude=3,f=1){
  return ([x,y,z],a,v,j)=>{
    const k=sin(v*PI), wave=(sin(a*6+v*8*f)+.63*sin(11*a-5*v)+.42*cos(19*a+v*13))*amplitude*k
    return [x+sin(a)*wave,y+amplitude*(sin(a*3+v*4)+.42*sin(a*9-v*7))*k,z+cos(a)*wave]
  }
}
function puff(o,color,rows,n=32,amp=4) {
  o.profile(color,rows,{n,power:.87,warp:crease(amp),shade:(p,n,u,v)=>.77+.23*sin(v*PI)})
}
function torso(){
  const core=draw.bone('Spine',['Hips',p=>T.MathUtils.clamp((970-p.y)/100,0,1)])
  core.profile(body,[[824,106,85],[843,151,105],[886,166,111],[970,147,107],[1022,156,112],[1070,161,95]],{power:.78,n:32})
  const mid=draw.bone('Spine1',['Spine2',p=>T.MathUtils.clamp((p.y-1020)/135,0,1)])
  mid.profile(black,[[977,146,90],[1071,172,112],[1142,187,111],[1232,207,94],[1297,98,76]],{n:28,power:.75})
  const o=draw.bone('Spine2',['Spine1',p=>T.MathUtils.clamp((1150-p.y)/127,0,1)])
  // Stacked quilt panels share a softer knit underbody at the lower edge.
  puff(o,black,[[982,145,111],[983,170,121],[991,187,126],[1019,197,132],[1042,189,126],[1043,137,96]],36,2)
  puff(o,flame,[[1015,127,83],[1016,193,130],[1023,214,148],[1033,224,156],[1057,231,159],[1095,226,157],[1118,211,149],[1123,184,140],[1124,147,87]],42,5)
  puff(o,fiesta,[[1098,166,124],[1104,205,145],[1113,225,163],[1136,236,169],[1177,244,168],[1198,239,157],[1218,211,150],[1220,158,109]],42,4.7)
  puff(o,fiesta,[[1197,156,111],[1199,216,149],[1214,245,167],[1242,248,160],[1261,231,151],[1289,177,136],[1304,115,104],[1306,80,68]],40,4.9)
  const head=draw.bone('Neck')
  head.cyl(dark,[0,1337,9],66,129,Z,24)
  for(let i=0;i<5;i++)head.cyl(black,[0,1308+19*i,9],76,10,Z,24)
  head.cyl(brass,[0,1354,9],75,11,Z,24)
  const neck=draw.bone('Spine2')
  puff(neck,black,[[1254,104,80],[1258,169,131],[1280,181,141],[1320,173,139],[1343,157,131],[1347,93,78]],36,3)
  puff(neck,body,[[1313,82,79],[1316,154,134],[1327,180,151],[1356,177,157],[1377,162,133],[1382,74,81]],40,3.3)
  const lapel=o.at([0,1151,170])
  lapel.plate(black,[0,0,-3],[[-61,140],[59,140],[53,82],[39,42],[25,-125],[-24,-125],[-32,7]],13,5,8)
  lapel.box(silver,[0,-34,9],[12,182,7],2)
  for(const s of [-1,1]){
    lapel.rope(flame,[[s*50,115,6],[s*36,72,8],[s*19,28,11],[s*18,-36,8],[s*17,-114,3]],7.1,12,7)
    lapel.rope(brass,[[s*43,107,12],[s*31,73,13],[s*12,33,14]],2.4,7)
  }
  lapel.stamp('chevrons',[0,89,10],47,16)
  for(let i=0;i<14;i++)lapel.box(dark,[i%2?2:-2,-121+13*i,13],[8,6,4],0)
  lapel.box(carbon,[0,42,15],[25,34,11],4)
  lapel.box(brass,[0,27,25],[15,19,6],3)
  lapel.box(tangerine,[0,8,27],[12,27,6],2,[0,0,-8])
  for(const [s,prefix] of sides) {
    o.rope(sand,[[s*205,1211,81],[s*162,1211,125],[s*117,1210,151],[s*64,1209,162],[s*35,1208,169]],4.8,15,6)
    o.rope(flame,[[s*207,1113,74],[s*124,1112,139],[s*66,1110,158],[s*28,1108,168]],4,12)
    o.rope(black,[[s*158,1042,114],[s*133,1094,134],[s*125,1101,139]],6.3,6)
    o.box(brass,[s*139,1086,141],[9,28,6],1,[0,s*20,-s*26])
    const front=o.at([s*129,1168,153],[0,s*20,s*4])
    front.box(black,Z,[114,51,12],6)
    if(s<0)front.stamp('label',[0,0,7],107,39)
    else {
      front.box(pearl,[0,0,7],[104,39,6],3)
      front.stamp('serial',[0,0,11],88,32)
    }
    const panel=neck.at([s*114,1299,118],[-22,s*32,-s*15])
    panel.box(carbon,Z,[81,32,12],4)
    panel.box(tangerine,[0,0,8],[72,23,6],3)
    for(let i=-1;i<=1;i++)panel.box(black,[i*17,0,12],[8,18,4],1,[0,0,-15])
    const strap=neck.at([s*44,1314,141],[-3,s*15,0])
    strap.circle(silver,Z,11,9)
    strap.circle(black,[0,0,6],7,6)
    const cord=o.bone(prefix+'Cord')
    const xEnd=s<0?-62:84
    cord.rope(black,[[s*45,1313,153],[s*48,1285,193],[s*62,1240,197],[xEnd,1179+(s*32),197]],5.8,12)
    cord.rod(silver,[xEnd,1180+(s*32),197],[xEnd*.98,1151+(s*32),197],6.4,10,5.4)
    cord.rod(amber,[xEnd*.98,1151+s*32,197],[xEnd*.97,1146+s*32,197],5.3,10)
  }
  const back=o.at([0,1155,-159],[0,180,0])
  back.box(black,Z,[284,155,33],13,Z,2)
  back.box(carbon,[0,0,16],[261,129,14],5)
  back.box(grid,[0,0,24],[241,109,9],4)
  back.stamp('word',[0,12,30],214,49)
  back.stamp('sound',[0,-29,30],176,19)
  for(const s of [-1,1])for(const t of [-1,1])screw(back,s*126,t*56,26,4.3)
  const sash=o.at([88,1089,185],[-1,8,-28])
  sash.box(belt,Z,[54,247,11],3)
  sash.box(soft,[19,0,5],[5,242,4],1)
  sash.box(flame,[-20,0,5],[4,242,5],1)
  slidingClip(sash,0,-47,11,54,43)
  sash.stamp('chevrons',[0,33,8],82,27,[0,0,90])
  o.rope(belt,[[130,1190,174],[158,1240,146],[183,1281,96],[195,1280,34],[185,1273,-64],[148,1248,-136]],18,14,7)
  const pin=o.at([-118,1252,153],[0,-15,17])
  pin.circle(black,Z,37,14,Z,24)
  pin.circle(brass,[0,0,8],34,7,Z,24)
  pin.circle(tangerine,[0,0,13],29,6,Z,24)
  pin.stamp('logo',[0,0,17],47,45)
}

function player(){
  const o=draw.bone('Hips')
  o.profile(body,[[744,91,68],[771,146,96],[815,187,114],[876,185,125],[910,157,115],[924,112,84]],{n:32,power:.82,warp:crease(3)})
  o.profile(belt,[[887,152,116],[890,183,134],[900,191,136],[956,186,132],[964,164,120]],{n:36,power:.74})
  for(let i=-3;i<=3;i++){
    const angle=i*.37
    const clip=o.at([Math.sin(angle)*187,922,Math.cos(angle)*134+11],[0,angle*180/PI,0])
    clip.box(i%2===0?soft:black,Z,[24,71,13],4)
    clip.box(i%2===0?dark:brass,[0,-19,6],[23,12,5],2)
  }
  const beltClip=o.at([32,925,148])
  beltClip.box(carbon,Z,[108,62,25],8)
  beltClip.box(silver,[0,0,14],[98,49,9],4)
  beltClip.box(black,[0,0,21],[81,36,8],4)
  beltClip.stamp('id',[-5,0,26],37,29)
  for(const s of [-1,1])beltClip.box(cyan,[s*31,0,27],[5,24,3],1)
  const deck=draw.bone('Player').at([-103,875,179],[-8,-8,13])
  deck.box(black,Z,[216,135,71],18,Z,2)
  deck.box(carbon,[0,0,28],[211,132,28],11)
  deck.box(gold,[0,0,42],[206,128,15],7)
  deck.box(black,[0,0,48],[185,105,12],7)
  // Belt-mounted FM tuner. A single knurled dial and a turquoise
  // frequency scale keep the silhouette legible even in the wide shot.
  deck.stamp('fmDial',[-26,27,55],111,28)
  deck.box(silver,[-28,-9,54],[118,34,6],5)
  deck.box(glass,[-28,-9,58],[112,29,5],3)
  for(let j=0;j<19;j++)deck.box(j%3?teal:ice,[-77+5.5*j,-5,62],[2,j%3?7:15,2],.4)
  deck.box(tangerine,[-13,-9,64],[4,27,3],1)
  deck.circle(black,[55,3,58],32,9,Z,36)
  deck.circle(silver,[55,3,64],28,8,Z,30)
  deck.circle(shadow,[55,3,68],22,7,Z,24)
  deck.circle(carbon,[55,3,72],16,4,Z,24)
  deck.box(ice,[64,15,76],[4,10,3],.8,[0,0,-32])
  for(const s of [-1,1])for(const t of [-1,1])screw(deck,s*93,t*54,50,4)
  for(let i=0;i<5;i++)deck.box(i===2?tangerine:dark,[-74+i*23,-39,57],[19,11,7],2)
  deck.circle(carbon,[-110,17,6],15,14,[0,-90,0],12)
  deck.circle(silver,[-119,17,6],10,13,[0,-90,0],12)
  const cable=draw.bone('Cable')
  cable.rope(tangerine,[[-217,874,178],[-264,821,201],[-282,722,209],[-224,666,232],[-145,706,240],[-81,784,215],[-44,829,186]],8.5,24,8)
  cable.rope(belt,[[142,898,129],[206,885,153],[221,795,166],[197,748,174],[133,780,174],[99,885,154]],6,19,7)
  const tail=draw.bone('Tail').at([189,853,97],[9,29,14])
  tail.box(belt,[0,-73,0],[53,239,13],3)
  tail.box(tangerine,[0,-75,7],[34,227,5],2)
  tail.stamp('radio',[0,-99,10],92,25,[0,0,-90])
  slidingClip(tail,0,-24,12,52,38)
  tail.box(silver,[0,-187,6],[50,14,12],3)
  tail.arc(dark,[0,-199,4],22,4,Z,155,235,14,6)
}

function hand(s,prefix) {
  const raised=s<0
  const o=draw.bone(prefix+'Hand').at(point(prefix+'Hand'),raised?[5,10,-23]:[-19,25,187])
  o.cyl(carbon,[0,11,0],39,48,Z,18)
  o.cyl(brass,[0,20,0],41,12,Z,18)
  o.box(black,[0,59,0],[101,96,62],24,Z,2)
  o.box(soft,[0,57,23],[94,66,23],11)
  o.box(ivory,[0,60,32],[76,57,14],6)
  o.box(carbon,[0,60,38],[53,30,9],4)
  o.stamp('logo',[0,60,44],30,27)
  const palm=o.at([0,59,-31],[0,180,0])
  palm.circle(carbon,Z,32,9,Z,20)
  palm.arc(silver,[0,0,6],26,2.5,Z,0,360,20,5)
  palm.circle(black,[0,0,6],22,7,Z,18)
  palm.circle(teal,[0,0,11],14,5,Z,16)
  palm.circle(cyan,[0,0,15],8,3,Z,14)
  for(let i=0;i<4;i++){
    const x=(i-1.5)*22
    const joint=prefix+'Hand'+['Pinky','Ring','Middle','Index'][i]+'1'
    const start=o.world([x,93,0])
    model.joint(joint,prefix+'Hand',start)
    const finger=o.bone(joint).at([x,93,0],[raised?-17-i*6:-14,0,(1.5-i)*(raised?8:6)])
    const length=raised?[42,54,62,56][i]:[37,47,53,58][i]
    finger.oval(carbon,[0,3,0],[12,13,15],Z,10)
    finger.box(black,[0,length*.33,0],[21,length*.72,28],7)
    finger.box(i===3?tangerine:ivory,[0,length*.34,12],[17,length*.56,9],3)
    const tip=finger.at([0,length*.66,0],[raised?-24:-(i===3?22:54),0,0])
    tip.cyl(dark,Z,12,22,[0,0,90],10)
    tip.box(soft,[0,16,0],[21,31,25],7)
    tip.box(i===3?gold:pearl,[0,21,10],[18,19,9],3)
    tip.box(i===3?gold:tangerine,[0,19,-12],[13,15,5],2)
    tip.box(black,[0,34,-6],[19,19,19],6,[raised?-32:-51,0,0])
  }
  const thumb=o.at([46,44,-1],[-26,0,-44])
  thumb.oval(dark,Z,[18,19,19],Z,12)
  thumb.box(black,[0,20,0],[29,45,34],11)
  thumb.box(ivory,[0,25,15],[20,26,11],4)
  thumb.box(black,[-3,46,-7],[26,32,29],9,[-29,0,11])
}

function arms(){
  for(const [s,prefix] of sides) {
    const a=point(prefix+'Arm'), b=point(prefix+'ForeArm'), c=point(prefix+'Hand')
    const shoulder=draw.bone(prefix+'Arm').segment(b,a)
    const raised=s<0
    const half=shoulder.length*.5
    shoulder.oval(fiesta,[0,half-26,0],[96,97,104],Z,22)
    puff(shoulder,fiesta,[
      [-half-34,52,62],[-half-20,81,95],[-half+5,96,107],[-half+32,98,105],[-half+56,91,99],
      [-half+83,104,114],[-half+119,113,120],[-half+146,110,120],[half-61,107,116],[half-30,115,120],[half+33,109,118],[half+65,89,96],[half+83,34,43]
    ],32,5.4)
    shoulder.profile(black,[[-37,115,125],[-34,121,129],[-29,124,133],[36,125,135],[41,112,123]],{n:30,power:.88})
    shoulder.profile(sand,[[-16,126,136],[-10,126,136],[17,127,137],[23,127,137]],{n:30,power:.88,warp:([x,y,z],a)=>[x,y+9*sin(a*5),z]})
    const emblem=shoulder.at([0,69,128],[-3,0,raised?-8:10])
    emblem.box(black,Z,[107,73,13],6)
    emblem.stamp(raised?'patch':'plate',[0,0,8],100,62)
    const fore=draw.bone(prefix+'ForeArm').segment(b,c)
    const k=fore.length*.5
    fore.oval(flame,[0,-k,0],[88,84,89],Z,18)
    puff(fore,raised?flame:fiesta,[
      [-k-62,37,43],[-k-47,79,89],[-k-19,101,115],[-k+19,112,118],[-k+54,108,110],[-k+74,96,101],
      [-k+94,105,115],[-k+121,113,120],[-k+153,106,117],[-k+172,97,103],[k-48,87,90],[k-38,64,66]
    ],30,5)
    fore.profile(black,[[k-65,72,80],[k-53,87,94],[k-18,85,87],[k+4,74,78],[k+12,47,50]],{n:30,power:.9})
    fore.profile(pearl,[[k-32,88,93],[k-22,88,93]],{n:28,power:.9})
    fore.cyl(dark,[0,k+3,0],73,8,Z,25)
    for(let i=0;i<12;i++){
      const t=i*2*PI/12
      fore.box(soft,[sin(t)*73,k-7,cos(t)*77],[8,19,11],2,[0,i*30,0])
    }
    const watch=fore.at([5,k-99,117],[-2,3,raised?-12:8])
    watch.box(belt,Z,[79,92,16],7)
    watch.box(carbon,[0,0,10],[71,77,17],8)
    watch.box(black,[0,0,20],[62,60,13],6)
    watch.box(glass,[0,0,28],[52,47,8],4)
    for(let i=-2;i<=2;i++)watch.box(i===2?amber:cyan,[i*8,0,34],[4,[14,22,30,12,23][i+2],3],1)
    hand(s,prefix)
  }
}

function sneakers(s,prefix) {
  const base=point(prefix+'Foot')
  const o=draw.bone(prefix+'Foot').at([base[0],0,base[2]],[0,s*19,0])
  const curvedToe=([x,y,z],a,v)=>[x,y+Math.max(0,z-151)**2*.003+Math.max(-z-77,0)*.17,z]
  const sole=(mat,rows,power=.71)=>o.profile(mat,rows,{n:36,power,warp:curvedToe})
  sole(black,[[2,66,134,0,49],[3,84,160,0,53],[10,98,170,0,57],[25,101,171,0,57],[31,99,167,0,58]])
  sole(silver,[[25,99,168,0,57],[31,102,172,0,57],[36,102,171,0,57]])
  sole(ivory,[[33,99,168,0,57],[38,104,173,0,57],[51,102,171,0,57],[68,99,169,0,57],[79,92,161,0,55]])
  sole(black,[[68,95,164,0,57],[75,96,166,0,57],[82,97,165,0,57],[87,91,157,0,55]])
  sole(body,[[79,91,159,0,56],[90,91,160,0,56],[103,88,157,0,54],[118,85,146,0,47],[136,83,122,0,24],[151,77,100,0,8],[183,78,91,0,0],[205,74,86,0,0],[212,58,71,0,0]])
  for(let i=-3;i<=3;i++){
    const z=54+i*42
    o.box(black,[0,6,z],[abs(i)===3?137:174,12,28],4)
    for(const t of [-1,1])o.box(i%3===0?tangerine:soft,[t*(abs(i)===3?77:91),18,z],[20,21,23],3,[0,0,8*t])
  }
  const toe=o.at([0,101,185],[9,0,0])
  toe.box(black,Z,[143,33,71],14,Z,2)
  toe.box(ivory,[0,11,0],[132,29,72],13,Z,2)
  toe.box(tangerine,[0,5,29],[65,25,16],5)
  toe.box(carbon,[0,7,37],[39,8,4],1)
  o.box(black,[0,157,90], [111,147,47],16,[-36,0,0],2)
  o.box(tangerine,[0,199,64],[92,69,39],9,[-20,0,0])
  const label=o.at([0,202,86],[-22,0,0])
  label.box(black,Z,[72,37,8],4)
  label.stamp('word',[0,0,5],66,22)
  o.profile(soft,[[165,79,88],[171,89,94],[194,90,96],[204,84,95],[211,73,88]],{n:28,power:.82})
  o.profile(belt,[[185,89,95],[191,94,96],[216,95,98],[220,88,92],[228,64,71]],{n:30,power:.85})
  for(const t of [-1,1]){
    const side=o.at([t*80,121,47],[0,86*t,0])
    side.plate(pearl,Z,mirror([[-116,-24],[-71,8],[-18,28],[26,67],[62,57],[115,-11],[77,-31],[2,-14],[-34,-31]],t),21,4,8)
    side.plate(tangerine,[0,-12,14],mirror([[-125,1],[-36,16],[-6,6],[53,46],[96,23],[32,-6],[-8,3],[-27,-9]],t),8,2,5)
    side.circle(black,[t*41,32,18],25,10,Z,20)
    side.circle(silver,[t*41,32,24],18,6,Z,16)
    side.circle(cyan,[t*41,32,27],11,5,Z,14)
    side.box(carbon,[0,-68,20],[79,19,8],3)
    for(let j=-1;j<=1;j++)side.box(j===0?amber:black,[j*21,-68,26],[12,11,4],1,[0,0,-13])
    const beltSide=o.at([t*61,199,64],[-13,t*31,0])
    beltSide.box(carbon,Z,[48,41,19],6)
    beltSide.box(gold,[0,0,10],[32,18,7],3)
  }
  for(let i=0;i<4;i++) {
    const y=130+i*14, z=169-i*17
    for(const t of [-1,1]) {
      const a=[t*47,y,z], b=[-t*47,y+14,z-17]
      o.circle(carbon,a,10,11,[-27,0,0],10)
      o.rope(i===3?flame:sand,[a,[0,y+12+t*3,z+6],b],5,5,6)
    }
  }
  const back=o.at([0,123,-91],[0,180,0])
  back.box(tangerine,Z,[93,106,27],11)
  back.box(black,[0,0,14],[55,76,11],6)
  back.stamp('id',[0,0,22],45,38)
  back.arc(belt,[0,62,9],24,8,Z,-16,212,10,6)
}

function legs(){
  for(const [s,prefix] of sides) {
    const a=point(prefix+'UpLeg'),b=point(prefix+'Leg'),c=point(prefix+'Foot')
    const upper=draw.bone(prefix+'UpLeg').segment(b,a)
    const k=upper.length*.5
    puff(upper,body,[
      [-k-20,79,72],[-k-9,101,107],[-k+21,117,119],[-k+57,112,120],[-k+76,128,127],
      [-k+110,133,135],[-k+143,116,124],[-k+162,128,137],[-k+189,144,141],[-k+225,143,139],
      [k-125,140,128],[k-85,139,126],[k-43,129,120],[k+17,121,117],[k+49,103,95],[k+67,58,74]
    ],38,8)
    upper.profile(belt,[[-k+9,114,121],[-k+16,121,125],[-k+43,121,124],[-k+50,113,119]],{n:32,power:.85})
    const p=upper.at([s*105,-8,59],[0,s*50,s*12])
    p.box(belt,Z,[147,172,65],14)
    p.box(soft,[0,-17,20],[141,111,66],11)
    p.box(black,[0,39,37],[153,63,42],8,[5,0,0])
    p.box(s<0?flame:carbon,[0,40,61],[143,21,11],4)
    p.stamp(s<0?'warning':'radio',[0,-24,54],109,36)
    for(const t of [-1,1]) {
      p.box(black,[t*61,1,46],[16,139,15],3)
      p.box(silver,[t*61,23,59],[21,16,9],3)
      screw(p,t*61,23,65,4)
    }
    const strap=upper.at([s*32,16,130],[6,s*8,s*10])
    strap.box(black,Z,[41,280,21],5)
    strap.box(s<0?tangerine:gold,[0,0,10],[24,270,7],2)
    strap.stamp('chevrons',[0,34,15],72,18,[0,0,90])
    slidingClip(strap,0,-60,13,44,41)
    const lower=draw.bone(prefix+'Leg').segment(c,b)
    const dz=lower.length*.5
    lower.cyl(black,Z,57,lower.length,Z,22)
    lower.cyl(dark,[0,-6,0],65,lower.length-47,Z,20)
    for(let i=0;i<6;i++)lower.cyl(i===4?brass:black,[0,-dz+41+i*19,0],69,11,Z,18)
    lower.profile(carbon,[[-dz+83,68,67],[-dz+97,80,77],[-20,89,85],[dz-51,89,84],[dz-32,70,75]],{n:24,power:.76})
    const knee=lower.at([0,dz-2,84])
    knee.oval(black,[0,-7,-74],[94,97,95],Z,18)
    knee.plate(dark,Z,[[-92,32],[-66,77],[68,77],[89,23],[60,-55],[25,-92],[-44,-77],[-77,-24]],35,7,13)
    knee.plate(s>0?ivory:tangerine,[0,0,21],[[-82,28],[-57,66],[57,66],[76,23],[52,-42],[14,-79],[-35,-67],[-71,-24]],24,6,12)
    knee.plate(black,[0,0,36],[[-69,27],[-42,50],[43,50],[60,31],[47,-5],[0,-45],[-44,-12]],10,3,7)
    knee.stamp(s>0?'id':'logo',[0,8,45],67,57)
    knee.box(s>0?amber:cyan,[0,-49,39],[40,8,7],2)
    for(const t of [-1,1]) {
      screw(knee,t*61,16,43,6)
      const plate=lower.at([t*80,18,4],[0,t*90,0])
      plate.box(black,Z,[104,160,26],12)
      plate.box(s<0?ivory:cherry,[0,0,13],[80,133,16],7)
      for(let i=-1;i<=1;i++)plate.box(carbon,[0,i*19,24],[61,11,9],2,[0,0,-17])
    }
    const shin=lower.at([0,-11,76],[-6,0,0])
    shin.box(black,Z,[99,137,19],7)
    shin.box(silver,[0,4,10],[87,128,12],5)
    shin.box(carbon,[0,2,19],[66,114,12],4)
    shin.stamp('chevrons',[0,6,26],84,30,[0,0,-90])
    sneakers(s,prefix)
  }
}

helmet()
torso()
player()
arms()
legs()
if(!process.argv.includes('--draft')) bakeAO(model)
animate(model)
await mkdir('public/actors',{recursive:true})
await model.export('public/actors/nix.glb')
if(process.argv.includes('--variants')){
  await mkdir('tests/actors-models',{recursive:true})
  await model.export('tests/actors-models/nix-rig.glb',{animated:false})
  await model.export('tests/actors-models/nix-static.glb',{skin:false})
}
