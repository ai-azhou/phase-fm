import { Kit, PI, TAU, palette as C } from './core.js'
import { bolts, woofer, speaker, monitor, equipment, speakersDeluxe, stageCase, lightBank } from './hardware.js'

// A folding box truss with separate housings behind the lamps.
function truss(k,length) {
  const count=Math.round(length/.175), pitch=length/count
  for(const s of [-1,1]) {
    k.box(0,s*.084,0,length,.042,.128,C.trim,.006,.67)
    k.box(0,s*.095,-.055,length,.025,.104,C.grey,.004,.58)
  }
  k.box(0,0,-.065,length,.17,.035,C.dark,.004,.36)
  for(let i=0;i<count;i++) {
    const x=-length*.5+i*pitch, sign=i%2?1:-1
    k.bar([x,sign*.084,0],[x+pitch,-sign*.084,0],.022,C.grey,.51,0,6)
  }
}

function roof(k,item) {
  const deck=k.at(0,2.70,-.305,PI/4)
  deck.box(0,.032,0,1.986,.148,1.986,C.dark,.032,.45)
  deck.box(0,-.05,0,1.69,.035,1.69,C.trim,.009,.67)
  deck.at(0,-.072,0,0,0,PI/2).print(0,0,0,1.674,1.674,0,15,.74)
  for(let j=0;j<4;j++) {
    const side=deck.at(0,0,0,j*PI/2)
    truss(side.at(0,.008,.93),1.91)
    for(let n=0;n<3;n++) {
      side.box(0,-.077,n*.263,1.635,.022,.015,C.grey,0,.41)
    }
    side.box(0,-.094,.835,1.786,.045,.088,C.ink,.013,.54)
    if(!item) {
      side.box(.035,-.129,.833,1.244,.028,.049,0xffffff,.4,.26,2)
      side.glow(0,-.16,.84,.87,0xffffff,.078,1)
    }
    if(j===1||j===2) {
      const bank=side.at(.15,-.129,.857,PI,0,PI/4)
      lightBank(bank)
    }
  }
  // Concentric discs for the equipment booth, crossed diffusers on the performer stage.
  deck.box(0,-.124,0,.72,.126,.72,C.black,.026,.64)
  deck.box(0,-.179,0,.643,.068,.643,C.trim,.024,.7)
  if(item) {
    deck.post(0,-.221,0,.288,.047,C.black,.51,0,48)
    deck.post(0,-.248,0,.257,.025,0xfaffff,.1,2,48)
    deck.post(0,-.267,0,.104,.024,C.dark,.47,0,32)
    deck.post(0,-.281,0,.078,.018,C.trim,.64,0,24)
  } else {
    deck.post(0,-.233,0,.301,.051,0xfff5fd,.2,2,8)
    for(let j=0;j<2;j++)deck.at(0,0,0,PI/4+j*PI/2).box(0,-.269,0,.624,.025,.044,C.black,.01,.5)
    deck.post(0,-.276,0,.091,.033,0xffffff,.2,2,8)
  }
  deck.glow(0,-.318,0,1.64,0xffffff,.297,1)
  deck.glow(0,-.339,0,2.941,0xffffff,.063,1)
}
function suspendedArray(k,sign) {
  const rack=k.at(sign*1.425,1.985,-.116,-sign*.62,sign*-.029,.075)
  for(let j=0;j<4;j++) {
    const c=rack.at(0,j*.332,.024*j*j,0,0,-.095+j*.12)
    c.box(0,0,0,.559,.315,.606,C.dark,.021,.43)
    c.box(0,0,.302,.522,.282,.021,C.ink,.01,.19)
    c.at(0,0,-.021).print(0,0,.334,.51,.254,0,15,.27)
    c.box(0,-.045,.32,.127,.054,.017,C.grey,.009,.32)
    c.box(0,-.046,.33,.099,.034,.008,C.casing,.001,.63)
    for(const s of [-1,1]){
      const panel=c.at(.233*s,0,.31)
      for (const t of [-1,1]){
        panel.box(0,t*.124,.011,.073,.015,.011,C.trim,.002,.7)
        panel.box(.03*s,t*.112,.009,.015,.042,.015,C.grey,.002,.7)
        panel.disc(-.021*s,t*.119,.018,.008,.01,C.black,.44,0,8)
      }
      c.box(.28*s,0,0,.024,.246,.492,C.casing,.012,.54)
      c.box(.296*s,0,-.021,.013,.083,.162,C.black,.006,.21)
      c.box(.302*s,0,-.022,.012,.025,.13,C.trim,.003,.54)
    }
  }
  k.bar([1.253*sign,2.727,-.39],[1.543*sign,3.015,.063],.034,C.dark)
}

function step(k,size,top,height,trim) {
  k.box(0,top-height*.5,0,size,height,size,C.dark,.023,.37)
  k.box(0,top-.018,0,size+.014,.035,size+.014,trim,.011,.6)
  k.box(0,top-.004,0,size-.048,.009,size-.048,0x41495e,.003,.52)
}
function platform(k,item) {
  const p=k.at(0,0,.006,PI/4)
  if(item) {
    step(p,1.632,-.251,.243,C.grey)
    p.box(0,-.489,0,1.614,.025,1.614,C.trim,.006,.55)
    for(let j=0;j<4;j++) {
      const f=p.at(0,0,0,j*PI/2)
      for(const sign of [-1,1])f.box(sign*.788,-.377,.813,.045,.224,.041,C.grey,.006,.56)
    }
    k.post(0,-.22,0,.331,.044,C.trim,.67,0,40)
    k.post(0,-.122,0,.304,.21,0x935126,.54,0,40)
    k.post(0,-.016,0,.305,.057,C.glint,.73,0,40)
    k.post(0,.146,0,.264,.293,C.black,.33,0,40)
    k.post(0,.294,0,.512,.042,C.ink,.59,0,64,.405)
    k.post(0,.341,0,.609,.075,C.casing,.77,0,64)
    k.post(0,.376,0,.615,.026,0xeaa24c,.76,0,64)
    k.post(0,.389,0,.554,.018,C.black,.24,0,64)
    k.post(0,.395,0,.447,.016,C.trim,.69,0,64)
    k.post(0,.404,0,.428,.013,C.black,.35,0,64)
    for(let j=0;j<16;j++){
      const part=k.at(0,0,0,j*PI/8)
      part.box(0,-.217,.326,.049,.028,.017,C.grey,.004,.85)
      part.box(0,.339,.608,.057,.008,.008,C.grey,0,.42)
    }
    const spiral=[[0,-.229,0],[-.349,-.175,0]]
    for(let j=0;j<100;j++) {
      const a=j*PI/5
      spiral.push([-.386+.019*Math.sin(a),-.149+j*.00418,.02*Math.cos(a)])
    }
    spiral.push([-.38,.291,0],[-.33,.291,0])
    k.wire(spiral,.007,C.rubber,128)
    k.glow(0,.571,-.135,2.02,0xffffff,.105,1)
  } else {
    step(p,1.934,-.231,.269,0x665f80)
    for(let j=0;j<4;j++) {
      const side=p.at(0,0,0,j*PI/2)
      side.box(0,-.137,.724,1.52,.216,.058,C.dark,.009,.34)
      for(let r=-1;r<=1;r++) {
        const panel=side.at(.487*r,-.139,.756)
        panel.box(0,0,0,.412,.207,.036,C.grey,.014,.71)
        if(r!==0){
          for(const s of [-1,1])panel.bar([-.173,.074*s,.016],[.173,-.074*s,.016],.013,C.trim,.6)
        } else panel.print(0,.012,.027,.049,.052,0,14,.85)
        bolts(panel,.39,.173,.023,.006,C.glint)
      }
      side.box(0,-.397,.964,1.64,.133,.044,C.ink,.008)
      side.bar([-.229,-.48,.991],[.21,-.337,.991],.018,C.trim)
      side.bar([.229,-.48,.991],[-.21,-.337,.991],.018,C.trim)
    }
    step(p,1.739,0,.061,C.glint)
    p.box(0,-.122,0,1.424,.204,1.424,C.dark,.016,.49)
    for(const sign of [-1,1]) {
      const side=k.at(sign*1.178,0,-.119,sign*PI/4)
      side.box(0,-.438,.034,1.44,.126,.633,C.dark,.015)
      side.box(0,-.368,.034,1.457,.035,.655,C.trim,.01,.55)
      side.box(0,-.363,-.273,1.441,.164,.464,C.plastic,.012)
      side.box(0,-.273,-.28,1.455,.027,.473,C.grey,.009,.54)
      speaker(k.at(sign*.631,-.39,.954,sign*.367),.35,.197,.31,{horizontal:true,count:2})
    }
    k.glow(0,.226,-.291,2.26,0xffffff,.092,2)
  }
}

function portraitWall(k) {
  for(const sign of [-1,1]) {
    const screen=k.at(sign*.756,1.923,-1.221,-sign*.532,0,.051)
    screen.box(0,0,-.081,1.73,1.067,.115,C.dark,.018,.44)
    screen.box(0,0,-.019,1.69,1.002,.036,C.trim,.014,.51)
    screen.print(0,0,.011,1.659,.961,3,sign<0?4:5,.9)
    screen.box(0,.506,.011,1.677,.02,.027,0xfff6ff,.1,.4,2)
    screen.box(0,.508,.024,.274,.042,.068,C.casing,.005,.58)
    for(let j=0;j<9;j++)screen.box(-.151+j*.038,-.5,.006,.024,.008,.008,C.glint,0)
    screen.glow(0,.482,0,1.2,0xffffff,.035,1)
    screen.wire([[.21,.48,-.09],[.678,.66,-.16],[.801,.06,-.16],[.71,-.747,-.104],[.427,-1.01,-.061]],.009)
  }
}
function concert(k) {
  portraitWall(k)
  for(const s of [-1,1])suspendedArray(k,s)
  const left=k.at(-1.554,-.011,-.273,.321,-.043)
  left.box(0,.076,-.307,.734,1.1,.613,C.ink,.019,.32)
  left.box(0,.435,.013,.661,.208,.045,C.black,.013,.38)
  left.box(0,.391,.031,.566,.097,.024,C.rubber,.019,.35)
  woofer(left,0,-.062,.291,{ribbed:true,bolted:true})
  equipment(left.at(0,.717,0),.742,.292)
  equipment(left.at(.025,.952,-.024,0,-.042),.691,.168,1)
  speaker(left.at(.064,1.4,-.053,-.093,.095),.631,.659,.523,{light:true})
  equipment(left.at(.071,1.112,-.024,0,.081),.626,.115,2)
  const right=k.at(1.64,-.017,-.32,-.297,.029)
  stageCase(right.at(0,-.108,.019),.867,.745)
  speakersDeluxe(right.at(-.012,.777,-.013,.031,.006),.882,1.057)
  speaker(k.at(1.237,.531,-.704,-.372),.381,.731,.553,{count:2})
  speaker(k.at(-1.21,.176,-.971,.351),.421,.822,.644,{count:2})
  stageCase(k.at(.142,.038,-1.29),2.456,1.07)
  const table=k.at(-.563,.356,-.855,.195)
  table.box(0,0,0,1.322,.325,.643,0x523539,.016,.43)
  table.box(0,.153,.006,1.351,.044,.667,C.brass,.008,.55)
  table.box(0,-.143,.006,1.351,.044,.654,C.brass,.009,.45)
  table.print(-.097,-.018,.329,1.114,.163,0,14,.716)
  bolts(table,1.229,.211,.333,.017)
  monitor(k.at(-.892,.866,-.729,.383,-.056),.624,.577,{slot:10,seed:1.72})
  monitor(k.at(-.312,.992,-.986,-.063,.077),.536,.507,{screen:16,seed:2.4})
  monitor(k.at(.722,.886,-.819,-.312,.032),.749,.692,{screen:17,seed:3.41,side:true})
  monitor(k.at(.303,.367,-.635,-.078,.052),.507,.444,{screen:18,seed:5.53})
  equipment(k.at(.809,.33,-.693,-.228,.034),.631,.202,1)
  k.wire([[-1.65,1.42,-.721],[-1.245,1.227,-.61],[-1.186,.814,-.53],[-1.094,.476,-.505],[-.895,.342,-.503],[-.613,.501,-.634]],.012,C.black)
  k.wire([[1.237,1.565,-1.057],[1.075,.876,-.718],[1.134,.564,-.663],[1.093,.351,-.547],[.916,.199,-.592],[.723,.25,-.753]],.009,0x383040)
}
function headphones(k) {
  const arch=[]
  for(let j=0;j<24;j++){
    const a=j*PI/23
    arch.push([.124*Math.cos(a),.044+.158*Math.sin(a),0])
  }
  k.wire(arch,.012,C.glint,28);k.wire(arch.map(([x,y])=>[x*.96,y-.014,-.013]),.017,C.ink,29)
  for(const s of [-1,1]) {
    const pad=k.at(s*.123,-.021,0,s*.814,0,-.078)
    pad.disc(0,0,0,.082,.052,C.dark,.42)
    pad.disc(0,0,.027,.07,.024,C.grey,.73)
    pad.disc(0,0,.038,.064,.018,C.ink,.38)
    pad.ring(0,0,-.047,.059,.023,C.rubber)
  }
  k.wire([[.095,-.093,0],[.114,-.212,.012],[.044,-.247,0],[-.02,-.318,0]],.005)
}
// Brushed-metal FM receiver, sweep dial with a red pointer, twin VU meters,
// tuning flywheel and five illuminated station memories.
function receiver(k) {
  k.box(0,0,-.185,.699,.691,.397,0x75523c,.023,.65)
  k.box(0,0,.016,.665,.652,.035,C.trim,.011,.72)
  k.box(0,0,.031,.638,.617,.019,C.dark,.006,.57)
  k.box(0,.228,.046,.6,.121,.03,C.black,.006,.42)
  k.box(0,.228,.058,.574,.101,.012,0x063047,.004,.55)
  for(let i=0;i<=36;i++){
    const x=(i-18)*.015
    k.box(x,.248,.067,i%6?.0036:.006,i%6?.023:.051,.004,i%6?0x5bafcc:0x89d3ff,0,.45,1)
  }
  k.box(0,.208,.067,.548,.005,.003,0x568aba,0,.48,1)
  k.box(.092,.227,.071,.012,.096,.007,0xff4826,.001,.41,1)
  for(const s of [-1,1]){
    const v=k.at(s*.149,.045,.04)
    v.box(0,0,.008,.282,.184,.03,C.grey,.012,.6)
    v.box(0,0,.027,.263,.169,.013,C.rubber,.009,.55)
    v.box(0,0,.035,.234,.137,.005,0xffbd62,.014,.41,3)
    for(let j=-7;j<=7;j++) {
      const dial=v.at(0,-.093,.041,0,j*.109)
      dial.box(0,.127,0,.007,j%2?.012:.025,.004,j<-3?0xa01218:C.ink,0)
    }
    v.at(0,-.06,.041,0,s>0?-.37:.19).box(0,.056,.003,.007,.119,.006,0x431619,0)
    v.box(0,-.056,.048,.095,.037,.014,C.ink,.006)
    v.glow(0,.012,.036,.234,0xff9822,.128,3)
  }
  const knob=k.at(.195,-.177,.075)
  knob.disc(0,0,0,.098,.06,C.black,.53,0,36)
  knob.ring(0,0,.027,.093,.008,C.glint,.77)
  knob.disc(0,0,.041,.071,.056,C.grey,.8,0,36)
  knob.disc(0,0,.072,.064,.008,C.trim,.76)
  knob.at(0,0,.077,0,-.763).box(0,.046,0,.01,.031,.006,C.white,.002,.61,1)
  for(let i=0;i<5;i++) {
    const x=-.256+i*.074
    k.box(x,-.205,.053,.061,.054,.029,i===3?C.amber:C.grey,.006,.55)
    k.box(x,-.15,.057,.041,.012,.01,i===3?C.amber:C.rubber,.002,.3,i===3?1:0)
  }
  for(let j=0;j<3;j++)k.box(-.108,-.091-.009*j,.048,.346,.004,.005,C.black,.001)
  for(const s of [-1,1])for(const d of [-1,1])k.disc(s*.305,d*.296,.043,.009,.009,C.glint,.61,0,8)
}
function studioDesk(k) {
  k.box(0,.043,-1.343,3.837,1.086,.479,C.dark,.021)
  k.box(0,.577,-1.183,3.951,.083,.647,C.trim,.016,.77)
  k.box(0,.608,-1.178,3.852,.028,.663,C.casing,.004)
  for(let s of [-1,1]){
    const sides=k.at(s*.822,1.512,-1.366,-s*.469)
    sides.box(0,0,-.055,1.846,1.859,.111,C.ink,.022,.31)
    sides.print(0,-.22,.008,1.815,1.277,0,15,.423)
    for(let j=0;j<4;j++)for(let n=0;n<2;n++) {
      const box=sides.at((j-1.5)*.428,.451+n*.268,.012)
      box.box(0,0,0,.424,.264,.042,C.brass,.004,.43)
      box.box(0,0,.024,.393,.232,.019,C.casing,.005,.4)
      for(let q=0;q<3;q++)box.box(0,-.053+.015*q,.035,.136,.007,.01,C.trim,0,.51)
      box.box(0,.049,.041,.111,.022,.016,C.grey,.005,.77)
    }
  }
  const left=k.at(-1.536,0,-.366,.366,-.102)
  speaker(left.at(0,.024,0),.752,1.062,.714,{ribbed:true})
  equipment(left.at(0,.694,0),.754,.275)
  equipment(left.at(.014,.913,-.028),.727,.152,1)
  speakersDeluxe(left.at(.071,1.439,-.013),.737,.911)
  speaker(k.at(-1.047,.006,-.717,.328),.496,.949,.526,{count:2})
  monitor(k.at(-.938,1.196,-.862,.401,-.108,.102),.724,.606,{slot:10,seed:1.473})
  const keyboard=k.at(-.851,.776,-.697,.394,-.069,-.708)
  keyboard.box(0,0,0,.613,.251,.042,C.casing,.011,.63)
  for(let i=0;i<12;i++)for(let j=0;j<4;j++)keyboard.box((i-5.5)*.045,(j-1.5)*.048,.024,.037,.036,.021,i===11&&j===3?C.green:C.grey,0,.67,i===11&&j===3?1:0)
  keyboard.box(0,-.112,.031,.244,.018,.017,C.glint,0,.6)
  receiver(k.at(1.003,.951,-.729,-.311,.052))
  headphones(k.at(.633,.997,-.981,-.139,-.116))
  const right=k.at(1.798,0,-.236,-.378,.017)
  stageCase(right.at(0,.026,-.008),.825,1.052)
  equipment(right.at(.011,.637,-.031),.82,.192,1)
  const mount=k.at(1.876,1.855,-.477,-.395,.046,.172)
  monitor(mount,.986,.745,{screen:11,seed:4.11,wide:true,gain:1.016,depth:.213,color:C.plastic})
  mount.box(0,-.363,.007,.923,.051,.044,C.trim,.011,.69)
  k.post(1.834,1.104,-.748,.026,.884,C.grey,.69)
  // Articulated microphone and spring-loaded arm.
  const mic=k.at(1.712,.921,-.157,-.348,.093)
  mic.bar([.281,-.309,0],[.366,.323,.062],.017,C.trim)
  mic.bar([.304,-.289,0],[.391,.315,.06],.008,C.glint)
  mic.bar([.368,.319,.061],[-.211,.331,.061],.014,C.grey)
  mic.bar([-.211,.331,.061],[-.282,.278,.061],.017,C.grey)
  mic.post(-.284,.173,.061,.062,.234,C.dark,.56)
  mic.post(-.284,.212,.061,.065,.014,0xda1950,.41,1)
  mic.post(-.284,.063,.061,.049,.082,C.black,.74)
  for(const [x,y] of [[.3,-.274],[.368,.319],[-.211,.33]])mic.disc(x,y,.079,.041,.03,C.casing,.74)
  const lamp=k.at(-.789,1.98,-.861,.178,-.183)
  lamp.bar([-.407,.255,-.07],[-.229,-.137,.019],.017,C.grey)
  lamp.bar([-.229,-.137,.019],[-.046,.074,0],.015,C.glint)
  lamp.disc(0,0,0,.135,.156,C.grey,.78,0,24,.086)
  lamp.disc(0,0,.087,.127,.016,C.dark,.63)
  lamp.disc(0,0,.099,.08,.017,C.white,.5,3)
  lamp.glow(0,0,.12,.565,0xffffef,.082,3)
  const clock=k.at(-.166,.826,-.962,.177,-.216,.035)
  clock.disc(0,0,0,.154,.133,C.brass,.63)
  clock.disc(0,0,.074,.132,.021,C.black,.62)
  clock.ring(0,0,.088,.141,.016,C.amber,.77)
  for(let j=0;j<12;j++)clock.at(0,0,.094,0,TAU/12*j).box(0,.107,0,.009,.021,.009,C.glint,0)
  clock.bar([0,0,.094],[-.07,-.04,.094],.009,C.amber)
  clock.bar([0,0,.097],[0,.087,.097],.006,C.white)
  clock.box(0,-.179,0,.172,.031,.105,C.brass,.009)
  monitor(k.at(.569,1.466,-1.092,-.369,.179),.658,.437,{screen:3,seed:1.43,wide:true})
  for(const s of [-1,1]){
    speaker(k.at(s*1.669,-.341,.108,-s*.266),.574,.326,.536,{horizontal:true,count:2,light:true})
    monitor(k.at(s*1.68,.038,.078,-s*.31,s*.076,-.061),.536,.43,{screen:s===1?9:12,seed:5.86,wide:false})
  }
  speaker(k.at(-2.136,-.127,-.004,.676),.344,.764,.494,{count:2,light:true})
  monitor(k.at(-2.076,.37,-.031,.622,-.096),.429,.411,{screen:10,seed:8.8})
  k.wire([[1.83,1.641,-.688],[1.551,1.117,-.454],[1.653,.856,-.384],[1.609,.536,-.284],[1.427,.381,-.36],[1.308,.436,-.574]],.008)
  k.wire([[-1.146,1.443,-.953],[-1.194,.975,-.838],[-1.175,.528,-.702],[-.959,.272,-.673],[-.633,.235,-.641],[-.403,.046,-.727],[-.415,-.331,-1.029]],.009)
}

export function assemblePodium(materials,item=false) {
  const kit=new Kit()
  platform(kit,item)
  roof(kit,item)
  if(item) studioDesk(kit)
  else concert(kit)
  return kit.finish(...materials)
}
