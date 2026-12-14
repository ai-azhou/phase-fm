// Run in Node. All graphics and animation curves are generated locally.
// This prop is distributed as an example file, separate from the default pool.
import { build } from 'esbuild'
import { chromium } from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'

const target=process.argv[2]||'tests/actors-models/turntable.glb'
const bundle=await build({stdin:{
  contents:`import * as T from 'three'
  import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
  import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js'
  import {mergeGeometries, mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
  self.factory = async (src) => {
  ${makeTurntable.toString()}
  return await makeTurntable(src,T,GLTFExporter,RoundedBoxGeometry,mergeGeometries,mergeVertices)
  }`,resolveDir:process.cwd(),loader:'js'}, bundle:true,format:'iife',write:false,minify:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await browser.newPage()
 page.on('console',m=>console.log(m.text().slice(0,160)))
 await page.addScriptTag({content:bundle.outputFiles[0].text})
 const src='data:font/ttf;base64,'+(await fs.readFile('public/fonts/Barlow-BlackItalic.ttf')).toString('base64')
 const raw=await page.evaluate(src=>factory(src),src)
 const glb=Buffer.from(raw,'base64')
 console.log('GLB',target,glb.byteLength)
 await fs.mkdir(path.dirname(target),{recursive:true})
 await fs.writeFile(target,glb)
}finally{await browser.close()}
async function makeTurntable(src,T,GLTFExporter,RoundedBoxGeometry,mergeGeometries,mergeVertices){

  // Local axes are in millimetres. +Z faces the audience, like the item turntable in the app.
  const font=new FontFace('Barlow','url('+src+')')
  document.fonts.add(await font.load())
  const pi=Math.PI,tau=2*pi,sin=Math.sin,cos=Math.cos
  const scene=new T.Group()
  scene.name='PHASE FM - Midnight Turntable'
  scene.scale.setScalar(.001)
  function group(parent,name,x=0,y=0,z=0) {
    const g=new T.Group()
    g.name=name;g.position.set(x,y,z);parent.add(g)
    return g
  }
  const deck=group(scene,'P33')
  deck.rotation.set(-.392,.326,.161,'YXZ')
  function material(name,color,roughness,metalness,extra={}){
    const mat=new T.MeshStandardMaterial({color,roughness,metalness,...extra})
    mat.name=name
    return mat
  }
  const ink=material('Ink blue enamel',0x192841,.35,.51)
  const blue=material('Cerulean anodised edge',0x355a8a,.3,.53)
  const silver=material('Brushed aluminium',0xc9d7df,.36,.68)
  const chrome=material('Polished flanks',0xf2f7fa,.218,.76)
  const black=material('Nitrile',0x090e19,.63,.09)
  const gold=material('Zinc yellow',0xffd708,.3,.18,{emissive:0x391900})
  const mag=material('Smoked titanium',0x617288,.25,.71)
  const arctic=material('Ice blue lamps',0x85fcff,.3,.18,{emissive:0x0a9ede})
  const flame=material('Peak lamps',0xff5c22,.3,.12,{emissive:0xcd1907})
  function add(parent,geo,mat,x=0,y=0,z=0){
    const obj=new T.Mesh(geo,mat)
    obj.position.set(x,y,z);parent.add(obj)
    return obj
  }
  const box=(m,x,y,z,w,h,d,r=0,p=deck)=>add(p,r?new RoundedBoxGeometry(w,h,d,1,r):new T.BoxGeometry(w,h,d),m,x,y,z)
  const disk=(m,x,y,z,r,d,steps=48,p=deck)=>{
    const geo=new T.CylinderGeometry(r,r,d,steps).rotateX(pi/2)
    return add(p,geo,m,x,y,z)
  }
  const ring=(m,x,y,z,r,s,p=deck,n=64)=>add(p,new T.RingGeometry(r,s,n),m,x,y,z)
  const decal=(m,x,y,z,w,h,p=deck)=>add(p,new T.PlaneGeometry(w,h),m,x,y,z)
  const tube=(m,pts,r,p=deck,steps=36)=>{
    const path=new T.CatmullRomCurve3(pts.map(q=>new T.Vector3(...q)))
    return add(p,new T.TubeGeometry(path,steps,r,10,false),m)
  }
  function tubeRing(m,x,y,z,r,s,n=48,p=deck){
    return add(p,new T.TorusGeometry(r,s,6,n),m,x,y,z)
  }
  function screw(x,y,z=1.2) {
    disk(black,x,y,z,4.45,.8,16)
    disk(mag,x,y,z+.5,3.5,.6,12)
    box(black,x,y,z+.9,4,1,.36).rotation.z=sin(x+y)
    box(black,x,y,z+.9,1,4,.36).rotation.z=sin(x+y)
  }
  // All printed artwork, contact shadows, radial reflections and brushing are embedded.
  function print(name,width,height,draw,{rough=.49,metal=.15,glow=0,jpeg=false}={}){
    const c=document.createElement('canvas');c.width=width;c.height=height
    const b=c.getContext('2d')
    function text(str,x,y,h,color='#ebf3ff',face='Barlow',align='center'){
      b.font=h+'px '+face;b.fillStyle=color;b.textAlign=align;b.textBaseline='middle'
      b.fillText(str,x,y)
    }
    function arc(r,line,color,start=0,end=tau){
      b.beginPath();b.arc(0,0,r,start,end);b.lineWidth=line;b.strokeStyle=color;b.stroke()
    }
    function line(a,y,x,v,w,color){
      b.beginPath();b.moveTo(a,y);b.lineTo(x,v);b.strokeStyle=color;b.lineWidth=w;b.stroke()
    }
    draw(b,text,arc,line)
    const map=new T.CanvasTexture(c)
    map.name=name;map.colorSpace=T.SRGBColorSpace
    if(jpeg)map.userData.mimeType='image/jpeg'
    return material(name,0xffffff,rough,metal,{map,...(glow?{emissive:0xffffff,emissiveMap:map,emissiveIntensity:glow}:{})})
  }
  const cyan='#77e2ff',yellow='#ffe422',dark='#081128',light='#afc6d4'
  const cx=-50
  const armPoints=[[147,50,33],[140,30,34],[122,13,35],[99,4,36],[76,-6,36],[63,-22,36],[56,-47,35],[47,-64,35]]
  function armShade(b,dx,dy,scale,blur){
    b.save()
    b.translate(dx,dy);b.scale(scale,-scale)
    b.shadowColor='#020411d8';b.shadowBlur=blur
    b.shadowOffsetX=2*scale;b.shadowOffsetY=5*scale
    b.strokeStyle='#00021539';b.lineWidth=8;b.beginPath();b.moveTo(147,50)
    b.bezierCurveTo(135,-5,71,20,63,-22)
    b.quadraticCurveTo(53,-55,47,-64);b.stroke()
    b.translate(42,-67);b.rotate(-.68);b.fillStyle='#01031177'
    b.fillRect(-8,-17,17,25)
    b.restore()
  }
  const top=print('P33 / fascia',1320,990,(b,txt,arc,line)=>{
    b.scale(3,3);b.translate(220,165)
    const g=b.createLinearGradient(-130,-210,120,223)
    g.addColorStop(0,'#385579');g.addColorStop(.46,'#203559');g.addColorStop(1,'#112038')
    b.fillStyle=g;b.fillRect(-220,-165,440,330)
    for(let i=0;i<990;i++){
      b.fillStyle='rgba(167,205,231,'+(.025+.018*sin(i*8)*cos(i*2.7))+')'
      b.fillRect(-220,-165+i/3,440,1/3)
    }
    b.fillStyle='#0f182c';b.beginPath();b.roundRect(116,-157,95,314,7);b.fill()
    b.lineWidth=.65;b.strokeStyle='#4d7291';b.stroke()
    const panel=b.createLinearGradient(128,-152,183,139)
    panel.addColorStop(0,'#293952');panel.addColorStop(1,'#152339')
    b.fillStyle=panel;b.beginPath();b.roundRect(117,-156,93,312,6);b.fill()
    for(const [x,y,r] of [[cx,2,172],[147,-49,41],[-187,126,27],[-189,-117,23],[141,103,24],[184,103,24]]){
      const s=b.createRadialGradient(x,y,r*.67,x,y,r)
      s.addColorStop(0,'#010511');s.addColorStop(.55,'#040915cf');s.addColorStop(1,'#03061700')
      b.fillStyle=s;b.fillRect(x-r,y-r,r*2,r*2)
    }
    armShade(b,0,0,1,20)
    txt('P / 33',-160,-148,15.7,yellow)
    txt('SYNC',-189,-96,5.5,cyan)
    txt('START    STOP',-186,151,5.7)
    txt('33',-162,153,7,yellow);txt('45',-138,159,7,light)
    txt('PITCH',146,2,6,light);txt('SIGNAL',184,2,6,light)
    txt('GAIN',141,127,6);txt('TONE',184,127,6)
    txt('PHASE.FM',159,143,15,yellow)
    txt('AIR',198,144,5,cyan)
    for(let i=0;i<=12;i++){
      line(143,11+i*4.7,143+(i%3?3:6),11+i*4.7,.65,i===6?yellow:light)
      line(176,11+i*4.7,176-(i%3?3:6),11+i*4.7,.65,i<2?yellow:light)
    }
    for(const x of [141,184])for(let i=0;i<=24;i++){
      const a=pi*.72+i*pi*1.56/24
      const r=i%4?16:14.9
      line(x+cos(a)*r,103+sin(a)*r,x+cos(a)*18.5,103+sin(a)*18.5,.9,i===12?yellow:light)
    }
    for(let i=0;i<=24;i++){
      const a=-pi*.7+i*pi*1.3/24
      line(cx+cos(a)*163,sin(a)*163,cx+cos(a)*166,sin(a)*166,.7,cyan)
    }
  },{rough:.38,metal:.39,jpeg:true})

  // Layered cast shell, silver reveal seam, rear panel, ventilation and shock feet.
  box(black,0,0,-46,435,323,21,8)
  box(blue,0,0,-32,450,340,31,10)
  box(ink,0,0,-26,452,342,31,10)
  box(black,0,0,-13,451,341,4,2)
  box(silver,0,0,-10.7,450,340,2.2,1)
  box(blue,0,0,-5,450,340,10,4.6)
  decal(top,0,0,.2,440,330)
  for(const x of [-211,211])for(const y of [-155,155]){
    screw(x,y,.59)
    disk(mag,x*.89,y*.85,-58,23,8,32)
    disk(black,x*.89,y*.85,-66,21,10,32)
    disk(ink,x*.89,y*.85,-71,17,2,32)
  }
  box(ink,0,0,-57.5,286,169,3,1.4)
  for(let i=-7;i<8;i++)box(black,i*16,0,-59.4,8,94,1)
  for(const y of [-1,1]){
    for(let i=-12;i<=12;i++)box(black,i*9,171.35*y,-26,4,1.25,14)
    box(mag,-151,171.6*y,-26,59,2,14,.8)
    box(black,-151,172.5*y,-26,45,2,6,.8)
    box(gold,155,171.5*y,-26,74,2,4,.8)
  }
  for(const x of [-226,226])for(let i=-8;i<=8;i++)box(black,x,11*i,-26,1,6,14)


  // Five complete revolutions in nine seconds. The reflection on the grooves stays
  // with the lamp, while the spindle, label, strobe ticks and vinyl rotate together.
  const motor=group(deck,'DirectDrive',cx)
  disk(black,cx,0,3,161,5.3,112)
  disk(mag,cx,0,7.4,159.6,4,112)
  disk(chrome,cx,0,11.7,158.2,5,112)
  disk(ink,cx,0,15.3,156.8,2.5,112)
  disk(silver,cx,0,17.3,156.1,1.6,112)
  disk(black,cx,0,18.6,155.1,1.3,112)
  tubeRing(silver,cx,0,10.6,159,1.1,112)
  tubeRing(arctic,cx,0,5.9,159.8,.56,112)
  disk(black,0,0,20.25,150,2.8,128,motor)
  tubeRing(mag,0,0,21.1,149.7,.64,128,motor)
  const index=print('Stroboscope',960,960,(b,txt,arc,line)=>{
    b.translate(480,480);b.fillStyle='#101524';b.fillRect(-480,-480,960,960)
    arc(479,2,'#b4d2f1')
    for(let i=0;i<144;i++){
      b.rotate(tau/144)
      line(0,-465,0,-476,i%6?4:7,i%18?i%6?'#b0c1d6':'#fffde8':yellow)
    }
  },{rough:.31,metal:.41})
  add(motor,new T.CircleGeometry(154.7,128),index,0,0,19.68)
  const grooves=print('Lacquer / radial reflection',1024,1024,(b,txt,arc)=>{
    b.translate(512,512)
    const g=b.createConicGradient(-pi/5,0,0)
    const bands=[[0,'#162039'],[.043,'#0b1221'],[.14,'#060914'],[.196,'#101626'],[.215,'#1d2c47'],
      [.241,'#5b7491'],[.246,'#a7b6c0'],[.253,'#365476'],[.286,'#182337'],[.36,'#09111c'],
      [.456,'#0e1829'],[.493,'#263953'],[.503,'#435976'],[.516,'#1f314d'],[.58,'#101b2b'],[.672,'#0e1420'],
      [.681,'#192638'],[.716,'#304760'],[.753,'#7c9bb6'],[.763,'#9caebb'],[.77,'#526f8e'],[.803,'#182539'],
      [.846,'#0b111b'],[.94,'#141e34'],[.967,'#283a58'],[1,'#162039']]
    for(const [offset,color] of bands)g.addColorStop(offset,color)
    b.fillStyle=g;b.fillRect(-512,-512,1024,1024)
    for(let i=0;i<162;i++){
      const r=196+i*1.89
      arc(r,.78,'rgba(0,5,16,'+(.45+.25*sin(i*.27))+')')
      arc(r+1,.53,'rgba(166,206,255,'+(.12+.08*sin(i*.28))+')')
    }
    for(const [r,w] of [[181,7],[194,2],[238,4],[289,5],[356,5],[413,7],[460,6],[502,7],[509,4]]){
      arc(r,w,'#01030bdf')
      arc(r+w/2+1,1.2,'#89add48c')
    }
    for(let i=0;i<7;i++)arc(151+i*4,1.65,'#0207107a')
    arc(512,3,'#8392a7')
    armShade(b,-cx*512/149.43,0,512/149.43,13)
  },{rough:.35,metal:.3,jpeg:true})
  // Radial micro-grooves spread the live key light into two narrow fans as
  // the camera orbits the model. The RGB direction map is linear data.
  const polar=document.createElement('canvas');polar.width=polar.height=160
  const ctx=polar.getContext('2d'),pixels=ctx.createImageData(160,160)
  for(let y=0;y<160;y++)for(let x=0;x<160;x++){
    const u=x-79.5,v=79.5-y,n=Math.hypot(u,v)
    pixels.data.set([128+127*u/n,128+127*v/n,236,255],(y*160+x)*4)
  }
  ctx.putImageData(pixels,0,0)
  const lacquer=new T.MeshPhysicalMaterial({
    map:grooves.map,roughness:.308,metalness:.25,anisotropy:.67,
    anisotropyMap:new T.CanvasTexture(polar)
  })
  lacquer.name=grooves.name
  add(deck,new T.CircleGeometry(149.43,128),lacquer,cx,0,21.85)
  const label=print('PHASE FM / A-Side',512,512,(b,txt,arc,line)=>{
    b.translate(256,256)
    const g=b.createLinearGradient(-220,-220,110,216)
    g.addColorStop(0,'#fff234');g.addColorStop(.6,'#ffd313');g.addColorStop(1,'#ffb90a')
    b.fillStyle=g;b.fillRect(-256,-256,512,512)
    arc(254,8,dark);arc(238,4,dark)
    arc(208,4,dark,.13*pi,.87*pi)
    arc(197,2,dark,.12*pi,.88*pi)
    for(let i=0;i<96;i++){
      b.rotate(tau/96);line(0,222,0,227,i%4?1:4,dark)
    }
    txt('PHASE',-5,-105,118,dark)
    txt('FREQUENCY   /   MODULATION',0,-47,16,dark)
    line(-200,-25,196,-25,3,dark)
    txt('SIDE A',-116,4,30,dark);txt('33 ⅓',120,4,30,dark)
    line(-196,26,196,26,3,dark)
    txt('FM',0,93,129,dark)
    for(let s of [-1,1])for(let i=0;i<6;i++){
      const u=116+i*10,h=[17,34,52,34,41,19][i]
      line(s*u,88-h*.5,s*u,88+h*.5,5,dark)
    }
    txt('P33   /   MIDNIGHT',0,152,17,dark)
    arc(20,9,dark)
  },{rough:.69,metal:0,glow:.24})
  add(motor,new T.CircleGeometry(51.6,88),label,0,0,22.3)
  disk(black,0,0,22.67,7.1,.85,32,motor)
  disk(chrome,0,0,25.7,5,6.4,32,motor)
  disk(mag,0,0,29.15,3.3,.9,32,motor)

  // Start, speed and strobe switches.
  for(const [x,y,r,finish] of [[-187,-126,19,gold],[-189,117,14,chrome],[-150,-146,6.7,gold],[-126,-154,6.7,mag]]){
    disk(black,x,y,2.6,r+3,5,32)
    disk(chrome,x,y,5.6,r+1,1.4,32)
    disk(black,x,y,7,r,2,32)
    disk(finish,x,y,9,r-1,4,32)
  }
  tubeRing(silver,-189,117,11.75,11.8,1)
  disk(arctic,-189,117,11.56,8.7,1.18,32)
  disk(ink,-189,117,12.25,6.22,.68,24)
  ring(black,-187,-126,11.45,11.3,12.4)
  const play=new T.Shape()
  play.moveTo(-4,7);play.lineTo(7,0);play.lineTo(-4,-7)
  add(deck,new T.ShapeGeometry(play),black,-187,-126,11.65)

  // Precision S arm, counterweight, gimbal, sleeve, headshell and contact stylus.
  const px=147,py=50
  disk(black,px,py,3.4,32,6,56)
  disk(blue,px,py,7,30,3,56)
  disk(chrome,px,py,10,27,3.3,56)
  disk(ink,px,py,16,23.5,9,56)
  tubeRing(arctic,px,py,17,23.6,.94)
  disk(mag,px,py,24,16,10,40)
  box(black,px,py,33,53,15,16,4)
  for(let j=0;j<2;j++){
    const x=px+(j?19:-19)
    box(silver,x,py,34,9,25,19,3)
    box(ink,x,py,43.2,5,15,2,.8)
  }
  // The counterweight clears the VU window.
  const weight=group(deck,'Counterweight',px+4,py+11.5,34)
  weight.rotation.z=-.18
  for(const [m,y,r,h] of [[mag,1,6,15],[black,9,11,6],[silver,13,13,3],[mag,19,13,9],[chrome,24.5,12,2]]){
    add(weight,new T.CylinderGeometry(r,r,h,24),m,0,y,0)
  }
  tube(chrome,armPoints,4.68)
  disk(chrome,px,py,38.2,14.7,11,40)
  disk(ink,px,py,44.5,11.8,2,40)
  disk(mag,px,py,46,7.5,1.9,32)
  box(gold,px,py+7,46.9,1.9,7,1)
  for(const [x,y,rotation] of [[136,25,-.68],[55,-49,-.38]]){
    const mount=group(deck,'Ferrule'+x,x,y,35);mount.rotation.z=rotation
    for(const [m,dy,r,h] of [[black,0,5.6,12],[silver,3.8,6,2],[gold,-4,6,2]])
      add(mount,new T.CylinderGeometry(r,r,h,20),m,0,dy,0)
  }
  const head=group(deck,'Stylus',42,-67,0)
  head.rotation.z=-.68
  box(black,0,-3,29,13,23,8,2,head)
  box(gold,0,-4,33.7,18.5,29.5,5,2,head)
  box(ink,0,0,36.6,12,17,2,1,head)
  box(gold,0,4,38.5,2.7,8,2,0,head)
  box(silver,10,1,36,12,5,3,1,head)
  box(silver,17,1,39,3,5,8,1,head)
  disk(chrome,0,-12,23.56,1.1,3.54,12,head)
  for(const x of [-3,3])disk(chrome,x,-3,37.8,1.6,.9,12,head)


  // Backlit, calibrated mechanical VU. The pivot and screen artwork share the
  // same origin and scale, so the tip tracks the graduation on its actual arc.
  const vu=print('VU / warm glass',576,288,(b,txt,arc,line)=>{
    b.scale(8,8)
    const grad=b.createLinearGradient(0,0,0,36)
    grad.addColorStop(0,'#9d682b');grad.addColorStop(.18,'#f7bc55')
    grad.addColorStop(.59,'#ffe88c');grad.addColorStop(1,'#e2902a')
    b.fillStyle=grad;b.fillRect(0,0,72,36)
    b.translate(36,33)
    const red='#dc3021'
    arc(26.5,1.25,dark,-pi*.81,-pi*.39);arc(26.4,1.65,red,-pi*.39,-pi*.19)
    for(let j=-12;j<=12;j++){
      const a=j*.081
      const t=j%3?25.3:23
      line(sin(a)*t,-cos(a)*t,sin(a)*27,-cos(a)*27,.36,j>=4?red:dark)
    }
    for(let [index,n] of [[-11,-20],[-7,-10],[-3,-5],[1,-2],[4,0],[8,2],[11,3]]){
      const a=index*.081
      txt(n,sin(a)*29.3,-cos(a)*29.3,2.9,index>4?red:dark)
    }
    txt('VU',0,-13,6.3,dark)
    txt('−',-27,-5,6,dark);txt('+',27,-5,6,red)
    line(-28,-33,-35,-15,4,'#fffdd134')
    line(22,-34,6,3,12,'#fffdd126')
  },{rough:.35,metal:.04,glow:.41})
  box(black,163,131,3.8,81,45,7,3)
  box(silver,163,131,7.8,78.8,43.2,3,1.5)
  box(ink,163,131,9.5,76,40,3,1.5)
  decal(vu,163,131,11.45,72,36)
  const needle=group(deck,'VU',163,116,12.1)
  box(black,0,13.5,0,.79,27,.58,0,needle)
  box(flame,0,24.9,.12,1,5,.55,0,needle)
  disk(mag,163,116,12.8,3.7,1.6,20)

  // Pitch strip, stereo level bars and two machined knobs with contrasting caps.
  box(black,135,-39,2,5,61,3,1.4)
  box(mag,135,-39,3.5,1.5,60,1)
  box(ink,135,-32,6,21,11,10,2)
  box(silver,135,-32,11.4,19,7,3,1.2)
  box(black,135,-32,13.2,18,1.4,1)
  for(const x of [141,184]){
    disk(black,x,-103,2.75,14,5,36)
    disk(chrome,x,-103,5.7,12.7,2,36)
    disk(mag,x,-103,10,12,8,36)
    disk(ink,x,-103,14.8,10.6,2,36)
    disk(black,x,-103,16,8.7,1,36)
    const a=x===141?.53:-.48
    box(gold,x+sin(a)*7,-103+cos(a)*7,16.6,2,7,1).rotation.z=-a
    for(let j=0;j<20;j++){
      const t=tau*j/20
      box(silver,x+11.87*sin(t),-103+11.87*cos(t),10,1.15,1,6).rotation.z=-t
    }
  }
  box(black,187,-39,1.58,20.5,64,2.5,1)
  const levels=[]
  for(let channel=0;channel<2;channel++){
    const x=182.5+channel*9
    const led=group(deck,channel?'Right':'Left',x,-68.6,3.1)
    box(arctic,0,29.5,0,6.5,59,.52,0,led)
    const peaks=[]
    for(let i=0;i<2;i++){
      const peak=group(deck,'Peak'+channel+i,x,-16.5+i*5,3.6)
      box(i?flame:gold,0,0,0,6.5,3.1,.78,0,peak)
      peaks.push(peak)
    }
    levels.push({led,peaks})
    for(let i=0;i<13;i++)box(black,x,-69+i*5,3.9,7.3,1.26,.83)
  }
  for(let i=0;i<3;i++){
    const y=69-i*15
    disk(black,200,y,2.5,4.5,4,16)
    disk(i===1?gold:arctic,200,y,4.8,2.9,2,16)
  }

  const tracks=[]
  const seconds=9
  const spin=(obj,count,angle)=>{
    const times=[],keys=[]
    for(let i=0;i<=count;i++){
      const phase=i/count,half=angle(phase)/2
      times.push(seconds*phase);keys.push(0,0,sin(half),cos(half))
    }
    tracks.push(new T.QuaternionKeyframeTrack(obj.name+'.quaternion',times,keys))
  }
  spin(motor,100,t=>-tau*5*t)
  function signal(t,channel=0) {
    const beat=18*t
    const envelope=.46+.19*sin(tau*3*t+.66*channel)+.08*sin(tau*5*t+1.1)
    const hit=Math.exp(-4.2*((beat+.035*channel)%1))
    return Math.min(.98,Math.max(.17,envelope+.35*hit+.09*sin(beat*tau*2+channel)))
  }
  spin(needle,360,t=>{
    let filtered=0
    for(let j=0;j<10;j++)filtered+=signal(t+1-j/360)*(10-j)/55
    return 1.09-2.35*filtered
  })
  levels.forEach(({led,peaks},ch)=>{
    const times=[],scales=[],gates=[[],[]]
    for(let i=0;i<=216;i++){
      const t=i/216
      times.push(t*seconds)
      const level=Math.round(signal(t===1?0:t,ch)*12)
      scales.push(1,Math.min(10,level)*5/59,1)
      gates.forEach((gate,j)=>gate.push(1,level>=11+j?1:.001,1))
    }
    tracks.push(new T.VectorKeyframeTrack(led.name+'.scale',times,scales,T.InterpolateDiscrete))
    peaks.forEach((obj,j)=>tracks.push(new T.VectorKeyframeTrack(obj.name+'.scale',times,gates[j],T.InterpolateDiscrete)))
  })
  // Retain individual animation targets; consolidate the rest by finish.
  function batch(g) {
    const piles=new Map()
    for(const c of [...g.children]){
      if(!c.isMesh){batch(c);continue}
      c.updateMatrix()
      let geo=c.geometry.applyMatrix4(c.matrix)
      if(!geo.index)geo=mergeVertices(geo)
      if(!piles.has(c.material))piles.set(c.material,[])
      piles.get(c.material).push(geo)
      g.remove(c)
    }
    for(const [m,parts] of piles){
      const geometry=mergeVertices(mergeGeometries(parts))
      if(m.anisotropy)geometry.computeTangents()
      const mesh=add(g,geometry,m)
      mesh.name=m.name
    }
  }
  // Bake the transforms of the static child assemblies before batching.
  for(const g of [...deck.children]){
    if(!g.isGroup||[motor,needle,...levels.flatMap(({led,peaks})=>[led,...peaks])].includes(g))continue
    g.updateMatrix()
    for(const obj of [...g.children]){
      obj.applyMatrix4(g.matrix);deck.add(obj)
    }
    deck.remove(g)
  }
  batch(deck)
  const clip=new T.AnimationClip('Idle · 午夜调频',seconds,tracks)
  const bytes=await new GLTFExporter().parseAsync(scene,{binary:true,animations:[clip]})
  const view=new Uint8Array(bytes)
  let raw=''
  for(let i=0;i<view.length;i+=32768)raw+=String.fromCharCode(...view.subarray(i,i+32768))
  return btoa(raw)
}
