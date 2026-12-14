// From source/ run node tools/accessories.mjs to rebuild the portable GLB props.
// Everything, including the instrument labels and animated channels, is authored here.
import {build} from 'esbuild'
import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath} from 'node:url'

const temp=path.resolve(path.dirname(fileURLToPath(import.meta.url)),'../release/accessories')
const target=temp
await fs.mkdir(target,{recursive:true})
const bundle=await build({stdin:{contents:`
 import * as T from 'three'
 import {GLTFExporter} from 'three/addons/exporters/GLTFExporter.js'
 import {mergeGeometries,mergeVertices} from 'three/addons/utils/BufferGeometryUtils.js'
 ${makeProps.toString()}
 self.build=(id,font)=>makeProps(id,font,T,GLTFExporter,mergeGeometries,mergeVertices)
`,resolveDir:process.cwd(),loader:'js'},bundle:true,format:'iife',write:false,minify:true})
const font='data:font/ttf;base64,'+(await fs.readFile('public/fonts/Barlow-BlackItalic.ttf')).toString('base64')
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage()
  page.on('console',m=>console.log(m.text().slice(0,200)))
  await page.addScriptTag({content:bundle.outputFiles[0].text})
  for(const id of (process.argv.length>2?process.argv.slice(2):['aya-dial','rix-pad','jin-radio'])){
    if(!['aya-dial','rix-pad','jin-radio'].includes(id))throw new Error('Unknown equipment name')
    const {raw,info}=await page.evaluate(([name,font])=>self.build(name,font),[id,font])
    const body=Buffer.from(raw,'base64')
    info.bytes=body.length
    await fs.writeFile(path.join(target,id+'.glb'),body)
    await fs.writeFile(path.join(temp,id+'.json'),JSON.stringify(info,null,2))
    console.log(id,JSON.stringify(info))
  }
}finally{await browser.close()}

async function makeProps(id,font,T,GLTFExporter,mergeGeometries,mergeVertices){
  document.fonts.add(await new FontFace('Barlow','url('+font+')').load())
  const pi=Math.PI,tau=2*pi,{sin,cos}=Math
  const root=new T.Group(),tracks=[]
  root.name={'aya-dial':'AyaDial','jin-radio':'JinRadio','rix-pad':'RixPad'}[id]
  root.userData={units:'m',front:'+Z',up:'+Y',origin:'Center of rear contact plane',type:'PHASE.FM / accessory'}
  const attachments={},duration=4
  const parent=(name,x=0,y=0,z=0)=>{
    const g=new T.Group();g.name=name;g.position.set(x,y,z);root.add(g);return g
  }
  const socket=(tag,x,y,z)=>{
    const name=root.name+'_'+tag,g=parent(name,x,y,z)
    attachments[name]=[x,y,z].map(v=>v/1000)
    g.userData={attachment:tag}
  }
  const add=(geo,mat,x,y,z,p=root)=>{
    const o=new T.Mesh(geo,mat);o.position.set(x,y,z);p.add(o);return o
  }
  function mat(name,color,roughness=.36,metalness=.26,extra={}){
    const m=new T.MeshStandardMaterial({color,roughness,metalness,...extra})
    m.name=name;return m
  }
  const graphite=mat('Graphite',0x212334,.37,.49)
  const rubber=mat('Rubber',0x080914,.64,.04)
  const titanium=mat('Titanium',0x777688,.29,.65)
  const silver=mat('Satin chrome',0xe3e1ed,.26,.68)
  const gold=mat('Warm brass',0xffbc29,.24,.59)
  const orangeLED=mat('Amber LED',0xff7d04,.42,.09,{emissive:0xf03500})
  const yellowLED=mat('Lemon LED',0xffce09,.45,.11,{emissive:0xc78d00})
  const redLED=mat('Sequencer LED',0xffbdce,.42,.03,{emissive:0xff2371})
  const ink=mat('Indigo',0x132069,.25,.36)

  // Clockwise corners are avoided. Separate cap normals keep metal surfaces planar,
  // and the thin three-step edge makes a stripe of specular light at grazing angles.
  function perimeter(w,h,r,n){
    const p=[]
    for(let i=0;i<4;i++)for(let j=0;j<=n;j++){
      const a=(i+j/n)*pi/2,dx=cos(a),dy=sin(a)
      p.push([(i===0||i===3?1:-1)*(w/2-r)+r*dx,(i<2?1:-1)*(h/2-r)+r*dy,dx,dy])
    }
    return p
  }
  function shape(w,h,d,r,b,n,face=false){
    const positions=[],normals=[],uv=[],indices=[]
    b=Math.min(.49*d,b,.95*r)
    const length=(n+1)*4
    const ring=(z,inset,tilt)=>{
      const edge=perimeter(w-2*inset,h-2*inset,r-inset,n)
      for(const [x,y,nx,ny] of edge){
        positions.push(x,y,z);normals.push(nx*cos(tilt),ny*cos(tilt),sin(tilt))
        uv.push(x/w+.5,y/h+.5)
      }
    }
    if(!face){
      ring(-d/2,b,-pi/2);ring(-d/2+b,0,-.4)
      ring(d/2-b,0,.4);ring(d/2,b,pi/2)
      for(let row=0;row<3;row++)for(let i=0;i<length;i++){
        const a=row*length+i,c=row*length+(i+1)%length
        indices.push(a,c,a+length,c,c+length,a+length)
      }
      for(let i=1;i<length-1;i++)indices.push(0,i+1,i)
    }else ring(0,0,pi/2)
    const f=face?0:length*3
    for(let i=1;i<length-1;i++)indices.push(f,f+i,f+i+1)
    const g=new T.BufferGeometry()
    g.setAttribute('position',new T.Float32BufferAttribute(positions,3))
    g.setAttribute('normal',new T.Float32BufferAttribute(normals,3))
    g.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
    g.setIndex(indices)
    return g
  }
  const cube=(m,x,y,z,w,h,d,p=root)=>add(new T.BoxGeometry(w,h,d),m,x,y,z,p)
  const shell=(m,x,y,z,w,h,d,r,b,n=3,p=root)=>add(shape(w,h,d,r,b,n),m,x,y,z,p)
  const surface=(m,x,y,z,w,h,r,n=4)=>add(shape(w,h,0,r,0,n,true),m,x,y,z)
  const circle=(m,x,y,z,r,n=48,p=root)=>add(new T.CircleGeometry(r,n),m,x,y,z,p)
  const tube=(m,x,y,z,r,h,n=12,p=root)=>{
    const geo=new T.CylinderGeometry(r,r,h,n).rotateX(pi/2)
    return add(geo,m,x,y,z,p)
  }
  const lathe=(m,x,y,z,profile,n=48)=>{
    const path=profile.map(([rad,depth])=>new T.Vector2(rad,depth))
    return add(new T.LatheGeometry(path,n).rotateX(pi/2),m,x,y,z)
  }
  const fastener=(x,y,z,r=1.25,m=silver)=>{
    circle(rubber,x,y,z,r*1.36,10)
    circle(m,x,y,z+.04,r,10)
    add(new T.PlaneGeometry(r*1.38,r*.34),rubber,x,y,z+.085).rotation.z=.75+sin(x-y)
  }
  function spectrum(x,y,z,levels,pitch,width,m){
    for(const [i,h] of levels.entries()){
      const led=parent(root.name+'Level'+(i+1),x+i*pitch,y,z)
      shell(m,0,h/2,0,width,h,.24,.39,.08,2,led)
      const t=[],scale=[]
      for(let j=0;j<=120;j++){
        const p=j%120/120
        const beat=(8*p+i*.044)%1
        const pulse=Math.exp(-5.8*beat)+.34*Math.exp(-7*((beat+.5)%1))
        const u=.53+.15*sin(p*tau*(3+i%2)+i*.9)+.09*cos(p*tau*9+i*.46)+.54*pulse
        const value=Math.min(1.14,Math.max(.24,u))
        t.push(j*duration/120);scale.push(1,value,1)
      }
      tracks.push(new T.VectorKeyframeTrack(led.name+'.scale',t,scale))
    }
  }
  function paint(name,w,h,draw,opt={}){
    const cv=document.createElement('canvas'),s=opt.s||9
    cv.width=Math.round(w*s);cv.height=Math.round(h*s)
    const c=cv.getContext('2d')
    c.scale(cv.width/w,cv.height/h);c.translate(w/2,h/2)
    const rect=(x,y,a,b,r,fill,stroke=null,line=.1)=>{
      c.beginPath();c.roundRect(x-a/2,y-b/2,a,b,r||.001)
      if(fill){c.fillStyle=fill;c.fill()}
      if(stroke){c.lineWidth=line;c.strokeStyle=stroke;c.stroke()}
    }
    const txt=(word,x,y,h,fill='#ecebf0',font='Barlow',align='center')=>{
      c.textAlign=align;c.textBaseline='middle';c.fillStyle=fill
      c.font=h+'px '+font;c.fillText(word,x,y)
    }
    const line=(x,y,x2,y2,width,fill)=>{
      c.beginPath();c.moveTo(x,y);c.lineTo(x2,y2);c.lineWidth=width;c.strokeStyle=fill;c.stroke()
    }
    const gradient=(x,y,x2,y2,colors)=>{
      const g=c.createLinearGradient(x,y,x2,y2)
      for(const [p,v] of colors)g.addColorStop(p,v)
      return g
    }
    const glow=(x,y,a,b,r,color,blur)=>{
      c.save();c.shadowColor=color;c.shadowBlur=blur*s
      rect(x,y,a,b,r,color);c.restore()
    }
    const brush=(a,b,intensity)=>{
      for(let j=0;j<b*s;j++){
        c.fillStyle='rgba(214,213,247,'+((.31+.26*sin(j*19.2))*intensity)+')'
        c.fillRect(-a/2,j/s-b/2,a,1/s)
      }
    }
    draw({c,rect,txt,line,gradient,glow,brush})
    const map=new T.CanvasTexture(cv)
    map.name=name;map.colorSpace=T.SRGBColorSpace
    if(opt.jpeg)map.userData.mimeType='image/jpeg'
    return mat(name,0xffffff,opt.rough||.41,opt.metal||.17,{map,...(opt.light?{emissive:0xffffff,emissiveMap:map,emissiveIntensity:opt.light}:{})})
  }
  function rear(w,h,model,accent){
    const stock=paint(model+' / rear stamp',w,h,({rect,gradient,txt,line,brush})=>{
      rect(0,0,w,h,.1,gradient(-w/2,-h/2,w/2,h/2,[[0,'#222339'],[.55,'#131424'],[1,'#222535']]))
      brush(w,h,.048)
      rect(0,0,w-1,h-1,1.7,null,'#515367',.21)
      txt('PHASE.FM',0,-h*.22,h*.205,accent)
      txt(model,0,h*.002,h*.115)
      for(let i=0;i<33;i++){
        const v=-w*.238+i*w*.0149
        line(v,h*.19,v,h*.32,i%5?i%2?.44:.72:.18,'#96a5bd')
      }
      for(let i=0;i<5;i++)for(const sign of [-1,1]){
        rect(w*.387*sign,(i-2)*2.2,w*.085,.72,.34,'#02030a')
      }
    },{s:6,rough:.52})
    const back=surface(stock,0,0,0,w,h,2)
    back.rotation.y=pi
  }


  if(id==='aya-dial'){
    const blueMetal=mat('Blue anodized rim',0x124aff,.24,.49)
    shell(titanium,0,0,2.11,98.6,62.6,4.08,4.7,1.2,5)
    shell(graphite,0,0,4.15,99.1,63.1,1.15,4.3,.34)
    shell(silver,0,0,8.7,100,64,8.5,4.5,1.65,6)
    shell(titanium,0,0,12.89,94.8,58.8,.66,2.8,.3)
    const fascia=paint('Azure / crystal lens',93.8,57.8,({c,rect,txt,line,gradient,glow})=>{
      rect(0,0,93.8,57.8,0,gradient(-45,-26,31,29,[[0,'#16184b'],[.15,'#101947'],[.5,'#071351'],[.78,'#102c9b'],[1,'#050f32']]))
      const shadow=c.createRadialGradient(18.5,1,17,18.5,1,30)
      shadow.addColorStop(0,'#040714');shadow.addColorStop(.75,'#01030fd9');shadow.addColorStop(1,'#03052100')
      rect(11,0,72,59,1,shadow)
      const wave=c.createRadialGradient(-21,30,0,-21,30,16)
      wave.addColorStop(0,'#1663fa');wave.addColorStop(1,'#0a31cc00')
      rect(-22,18,41,22,1,wave)
      rect(0,0,92.9,56.85,2.5,null,'#9eadf177',.5)
      rect(0,0,92.2,56.1,2.2,null,'#030a2c',.42)
      glow(-27,1.52,21,3,1.49,'#ef46021a',5.8)
      const levels=[3.4,5.4,8,6.8,10.5,14.6,9.5,5.4]
      levels.forEach((v,j)=>glow(-37.55+3.01*j,5.6-v*.41,2.25,v*.82,.55,'#ff650323',2.7))
      txt('PHASE.FM',-28.3,-19.5,3.3,'#beccee')
      txt('A  •  01',-28,18.7,2.3,'#8497ff')
      for(let i=0;i<3;i++)line(-34+2*i,21.8,-32.6+2*i,21.8,.36,'#8497ff')
      line(-27,21.8,-22.4,21.8,.36,'#8497ff')
      line(-26,-32,-56,11,6,'#c0d3ff09');line(-21,-32,-50,10,1,'#f4eeff16')
    },{light:.126,rough:.24,metal:.26})
    surface(fascia,0,0,13.29,93.8,57.8,2.42)
    spectrum(-37.55,-5.6,13.52,[3.4,5.4,8,6.8,10.5,14.6,9.5,5.4],3.01,2.04,orangeLED)
    const cx=18.5
    lathe(rubber,cx,0,0,[[26.5,13.34],[26.7,13.56],[26.5,14.3],[24.9,14.72]],64)
    lathe(silver,cx,0,0,[[26,13.75],[26,15.1],[25.4,15.9],[24.2,16.26],[23.45,15.78]],72)
    lathe(graphite,cx,0,0,[[23.6,14],[23.65,16.07],[22.1,16.3]],68)
    lathe(blueMetal,cx,0,0,[[22.96,15.5],[22.9,17.1],[22.2,17.86],[20.4,17.93]],72)
    const face=paint('Spun cobalt dial',44,44,({c,rect,line})=>{
      const rays=c.createConicGradient(-pi*.31,0,0)
      const colors=['#2251ed','#1029d3','#000d7b','#081cb8','#0519cc','#0e4dea','#3f96ff','#315efe','#031692','#001080','#012dd9','#2655eb']
      for(let i=0;i<=36;i++)rays.addColorStop(i/36,colors[i%12])
      rect(0,0,45,45,1,rays)
      for(let j=1;j<=122;j++){
        c.beginPath();c.arc(0,0,j*.18,0,tau)
        c.strokeStyle=j%2?'#8dbbf62d':'#02073438';c.lineWidth=.071;c.stroke()
      }
      for(let i=0;i<60;i++){
        const a=i*tau/60
        line(21.32*sin(a),21.32*cos(a),21.65*sin(a),21.65*cos(a),.13,i%5?'#a8d6ff7b':'#f5ffffca')
      }
    },{s:14,metal:.4,rough:.33,light:.158,jpeg:true})
    // True radial anisotropy on the blue aluminium encoder.
    const c=document.createElement('canvas');c.width=c.height=128
    const ctx=c.getContext('2d'),pixels=ctx.createImageData(128,128)
    for(let y=0;y<128;y++)for(let x=0;x<128;x++){
      const u=x-63.5,v=63.5-y,n=Math.hypot(u,v)
      pixels.data.set([128+127*u/n,128+127*v/n,215,255],(y*128+x)*4)
    }
    ctx.putImageData(pixels,0,0)
    const radial=new T.MeshPhysicalMaterial({
      map:face.map,roughness:.331,metalness:.42,emissive:0xffffff,emissiveMap:face.map,
      emissiveIntensity:.154,anisotropy:.431,anisotropyMap:new T.CanvasTexture(c)
    })
    radial.name='Spun cobalt dial'
    circle(radial,cx,0,17.96,22.1,80)
    // Volume rocker, line jack, recessed charging socket and rim screws.
    for(const y of [-8,8]){
      shell(graphite,-49.95,y,8,3,13,1.09,1,.38,2).rotation.y=-pi/2
      shell(silver,-50.47,y,8,2.2,11.7,.79,.8,.25,2).rotation.y=-pi/2
    }
    tube(titanium,29,-32.1,8,2.76,.62,20).rotation.x=pi/2
    tube(rubber,29,-32.44,8,1.78,.28,20).rotation.x=pi/2
    shell(graphite,-2,-32.17,8,12,3.69,.68,1.6,.26,2).rotation.x=pi/2
    cube(rubber,-2,-32.56,8,8.1,.3,1.45)
    for(const x of [-39,39]){
      tube(graphite,x,-32.09,8,.95,.48,12).rotation.x=pi/2
      tube(silver,x,-32.32,8,.6,.27,12).rotation.x=pi/2
    }
    rear(83,47,'A-01  /  DIAL PLAYER','#99bfff')
    socket('Grip_L',37,8,8.6);socket('DialAxis',cx,0,17.96)
  }


  if(id==='rix-pad'){
    // Ten hand-sized pads set into a rose moulded case.
    const candy=mat('Raspberry resin',0xe80056,.245,.23,{emissive:0x20000c})
    const darkRose=mat('Plum base',0x72032d,.34,.38)
    const roseTrim=mat('Clear pink lip',0xff4b8c,.248,.4)
    const colors=[0xf31954,0xf8c8c7,0x8c2846,0xdd0b61,0xfa537a]
    const caps=colors.map((color,i)=>mat('Silicone '+(i+1),color,.432,.04))
    shell(darkRose,0,0,3.52,128.6,94.6,6.9,6.4,1.8,4)
    shell(rubber,0,0,7.48,129.5,95.5,1.36,6.4,.56,3)
    shell(candy,0,0,14.74,130,96,13.84,6.4,2.3,5)
    shell(roseTrim,0,0,21.33,126.4,92.4,1.52,5.3,.71,4)
    shell(candy,0,0,22.28,124.6,90.6,1.59,4.9,.75,4)
    const resin=paint('Pink injection moulding',122.7,88.8,({rect,line,gradient,txt,glow})=>{
      rect(0,0,123,89,0,gradient(-23,-45,18,47,[[0,'#ff5192'],[.23,'#ea014e'],[.78,'#d4064e'],[1,'#fa3585']]))
      rect(0,0,121.4,87.5,3.85,null,'#ad0047',.5)
      rect(0,0,120.4,86.4,3.46,null,'#ff7aa695',.36)
      for(const k of [-1,1]){
        let y=k*40
        rect(0,y,89,5.91,1.72,'#aa003b','#ff72ad',.5)
        rect(0,y+.5,87.6,4.6,1.4,gradient(-43,0,43,0,[[0,'#d50851'],[.4,'#ff377e'],[.68,'#d2154b'],[1,'#f41861']]))
        for(let i=0;i<27;i++){
          const x=3.1*(i-13)
          line(x,y-1.55,x+.52,y+1.4,.31,'#f7aec52b')
          line(x+.78,y-1.65,x+1.3,y+1.34,.38,'#60012e52')
        }
        rect(57*k,1,2.47,64,.46,'#970038a1')
        line(57*k,-20,57*k,20,.51,'#ff9caf')
      }
      rect(0,-39.5,70,3.4,1.1,'#65032f')
      for(let j=0;j<10;j++){
        const x=-30.6+j*6.8
        glow(x,-39.45,4.66,.84,.35,'#ee3060',.91)
        rect(x,-39.45,4.23,.38,.17,'#ff8bad')
      }
      rect(0,40.1,33.3,4.2,.47,'#cc044b')
      txt('PHASE.FM',0,40.4,4.45,'#ffe5ed')
      rect(0,1,111.6,71.2,3.18,'#39051e','#ff6f9e',.91)
    },{s:7,rough:.283,metal:.27})
    surface(resin,0,0,23.14,122.7,88.8,4.13)
    for(const x of [-55,55])for(const y of [-39.42,39.42]){
      circle(darkRose,x,y,23.23,3.53,16)
      fastener(x,y,23.31,2.12,titanium)
    }
    shell(rubber,0,-1,23.41,109.9,69.58,.84,3,.4,3)
    const layout=[[0,1,2,3,4],[0,1,2,3,1]]
    const board=paint('Rix / soft surface',108.4,68.1,({rect,line,gradient,txt,glow,brush})=>{
      rect(0,0,109,69,0,gradient(-46,-30,39,36,[[0,'#36202d'],[.5,'#180e18'],[1,'#311620']]))
      brush(109,69,.036)
      rect(0,0,107.5,67,2.12,null,'#6b475a',.4)
      for(let y=0;y<2;y++)for(let x=0;x<5;x++){
        const a=19.5*(x-2),b=-16.77+y*20.12
        glow(a,b+.86,18.5,18.56,2.53,'#00000bd6',1.42)
        rect(a,b,18.61,18.5,2.4,'#100812','#875665',.38)
      }
      txt('MIX',-39.5,22.9,3.62,'#eabfc8')
      for(let i=0;i<=20;i++)line(-21+i*3,28.8,-21+i*3,i%5?28:27.4,.35,'#cba3af')
      rect(8,21.9,70.4,7.1,3.2,'#0f0b0f','#704957',.53)
    },{s:6,metal:.08,rough:.52})
    surface(board,0,-1,23.92,108.4,68.1,2.27)
    for(const x of [-51,51])for(const y of [-31.6,29.6])fastener(x,y,24,1.19,titanium)
    for(let y=0;y<2;y++)for(let x=0;x<5;x++){
      const col=caps[layout[y][x]],x0=19.5*(x-2),y0=15.77-y*20.12
      shell(col,x0,y0,26.18,17.02,16.91,4.31,2.51,1.34,3)
      const index=y*5+x,led=parent('RixStep'+(index+1),-30.6+6.8*index,39.45,23.37)
      cube(redLED,0,0,0,4.7,1.15,.22,led)
      const times=[],values=[]
      for(let j=0;j<=80;j++){
        const step=(j%80)/2%10,dist=(10+step-index)%10
        times.push(duration*j/80)
        values.push(1,dist<1?1:dist<2?.37:.002,1)
      }
      tracks.push(new T.VectorKeyframeTrack(led.name+'.scale',times,values,T.InterpolateDiscrete))
    }
    // Recessed fader with a ribbed cap.
    shell(titanium,8,-22.9,24.25,69,5.85,.86,2.85,.34,3)
    shell(rubber,8,-22.9,24.78,57.2,1.62,.45,.69,.14,2)
    for(const x of [-22.3,38.3])fastener(x,-22.9,24.72,1.05,silver)
    shell(graphite,17.72,-22.9,26.8,11.4,7.81,4.8,1.3,.83,2)
    for(let j=0;j<5;j++)cube(rubber,14.57+j*1.56,-22.9,29.27,.77,6.21,.54)
    for(let j=0;j<4;j++){
      const x=-32+20.8*j
      cube(rubber,x,47.93,13.2,19.25,2.8,10.41)
      shell(silver,x,52.31,13.2,17.21,8.32,8.2,1.87,1.09,2)
    }
    shell(titanium,-53,48.9,12,15.62,3.79,8.8,1.38,.72,2)
    cube(rubber,-51,49.6,16.4,3,1.55,.72)
    const end=(m,x,y,z,r,h)=>{tube(m,x,y,z,r,h,12).rotation.x=pi/2}
    end(darkRose,41,-49.1,12,4.8,3)
    end(candy,41,-52.8,12,3.17,4.61)
    end(roseTrim,41,-55.52,12,2.95,1.55)
    end(rubber,41,-56.46,12,1.99,.51)
    for(let i=0;i<5;i++)cube(darkRose,-43+4.12*i,-48.09,14,2.32,.58,6.47)
    rear(108,71,'R-10  /  PAD SAMPLER','#ff6996')
    socket('Grip_R',-47,-15,13);socket('Cable',41,-56.7,12)
  }


  if(id==='jin-radio'){
    const jet=mat('Black anodized case',0x161521,.328,.46)
    const haze=mat('Smoked prism',0x5e596b,.257,.41)
    shell(graphite,0,0,4.5,111.5,76.5,8.86,6.5,1.95,5)
    shell(rubber,0,0,9.62,112,77,1.85,6.6,.66,4)
    shell(jet,0,0,17.5,113,78,14.78,6.54,2.38,6)
    shell(rubber,0,0,25.16,108.4,73.4,1.78,5.33,.68,4)
    shell(titanium,0,0,26.42,105.63,70.63,2.34,4.32,1,4)
    shell(haze,0,0,27.68,103.47,68.47,1.99,3.51,.72,4)
    const glass=paint('Smoke quartz / bevel',101.94,66.94,({c,rect,line,txt,gradient,brush})=>{
      rect(0,0,102,67,1,gradient(-45,-35,45,30,[[0,'#292739'],[.21,'#a1989d'],[.34,'#656073'],[.72,'#403c50'],[1,'#888097']]))
      brush(102,67,.047)
      rect(0,0,100.8,65.9,2.6,null,'#d6d0e2be',.49)
      rect(0,0,99.1,64.1,2.23,null,'#241f35d8',.32)
      line(-19,-38,-67,19,8.2,'#fff8de69')
      line(-12,-36,-58,20,1.8,'#fff0cd45')
      line(21,-38,-40,41,9,'#e5dceb0d')
      line(44,37,66,9,6,'#f8ebfe30')
      rect(2,-.3,91.21,43.25,2.37,'#151220','#b4adc2',.96)
      txt('PHASE.FM',1,-26.45,4.45,'#ebdede')
      txt('J-86   •   STEREO RECEIVER',0,27.42,2.33,'#bdb6c6')
      for(const x of [-44.4,44.4])for(const y of [-27.2,27.2]){
        c.beginPath();c.arc(x,y,1.98,0,tau)
        c.fillStyle='#24202c';c.fill()
      }
      for(const s of [-1,1]){
        line(s*29,-26.2,s*12,-26.2,.37,'#b8aece')
        line(s*29,27.2,s*20,27.2,.37,'#b8aece')
        rect(s*36,27.2,4.3,1.52,.2,'#ae9472')
      }
    },{rough:.31,metal:.27,s:9})
    surface(glass,0,0,28.73,101.94,66.94,3)
    for(const x of [-44.4,44.4])for(const y of [-27.2,27.2])fastener(x,y,28.81,1.46,titanium)
    shell(jet,2,.3,28.99,90.8,42.9,1.1,2.85,.51,4)
    shell(graphite,4,.4,29.56,79.9,34.1,.86,2.3,.4,4)
    const display=paint('98.6 FM / vacuum fluorescent display',78.6,32.9,({c,rect,line,txt,gradient,glow})=>{
      const lemon='#ffdc14'
      rect(0,0,79,33,.1,gradient(-40,-17,40,17,[[0,'#24202a'],[.33,'#090714'],[1,'#0e0b11']]))
      rect(0,0,77.4,31.5,2.21,null,'#eaad07',.96)
      rect(0,0,76.8,30.92,1.81,null,'#ffdc10',.2)
      // Hand laid 7-segment digits to keep "98.6" legible on the stage.
      const segments=[[0,0,5.9,0],[6.7,.9,6.7,5.49],[6.7,7.21,6.7,11.85],[0,12.69,5.9,12.69],[-.8,7.21,-.8,11.85],[-.8,.9,-.8,5.49],[0,6.35,5.9,6.35]]
      function digit(x,list){
        c.save();c.translate(x,-8.4);c.transform(1,0,-.08,1,0,0)
        c.shadowBlur=8;c.shadowColor='#ffad00'
        for(let i=0;i<7;i++){
          const v=list.includes(i),[a,b,u,w]=segments[i]
          line(a,b,u,w,1.24,v?lemon:'#3c2e0d')
        }
        c.restore()
      }
      digit(-32,[0,1,2,3,5,6])
      digit(-21.55,[0,1,2,3,4,5,6])
      digit(-8.7,[0,2,3,4,5,6])
      glow(-13.11,3.72,1.71,1.68,.28,lemon,.79)
      txt('FM',3.63,1.41,6.71,lemon)
      const bars=[6.2,9.6,13.6,6.73,11.7,5.5]
      for(let i=0;i<6;i++){
        const h=bars[i]
        glow(11.77+4.32*i,4.5-h*.5,2.55,h,.4,'#ba8c0034',2.35)
      }
      for(let i=0;i<=36;i++){
        const x=-33.91+i*1.879
        line(x,11.92,x,i%3?10.95:9.15,i%3?.34:.54,i===14?lemon:'#b1880d')
      }
      rect(-7.6,9.06,.96,5,.17,lemon)
      line(-16,-15,-38,9,6.23,'#fff9cf14')
      line(-10,-15,-33,11,1.25,'#fff5d313')
    },{s:12,rough:.29,metal:.15,light:.37})
    surface(display,4,.4,30.08,78.6,32.9,1.96)
    spectrum(15.77,-4.1,30.31,[6.2,9.6,13.6,6.73,11.7,5.5],4.32,2.6,yellowLED)
    // Side lugs are physically open; webbing passes through the gold frames.
    for(const s of [-1,1]){
      const x=56.5*s
      shell(graphite,x,0,14.1,4.3,30.18,14.51,1.57,1.21,3)
      for(const y of [-11,11]){
        shell(gold,x+4.52*s,y,15.16,11.2,3.15,3.14,1.37,.62,2)
      }
      shell(gold,x+9.2*s,0,15.16,3.05,24,3.05,1.45,.91,2)
      shell(titanium,x+2.12*s,0,15.16,1.8,19.6,4.66,.54,.39,2)
      shell(gold,x+.11*s,20,15.87,1.92,5.75,6.35,.64,.44,2)
      socket(s===-1?'StrapLeft':'StrapRight',x+6.33*s,0,15.16)
    }
    // Front lip engraving and a hold tab on the lower edge.
    shell(graphite,0,-39,16,73,9,1.05,1.63,.44,3).rotation.x=pi/2
    shell(rubber,1,-39.55,16,62,5.61,.74,1.19,.33,2).rotation.x=pi/2
    shell(gold,-19.2,-40.13,16,19,5.1,1.35,.96,.52,3).rotation.x=pi/2
    for(const x of [-45,45]){
      tube(gold,x,-39.36,16,3.17,1.25,18).rotation.x=pi/2
      tube(rubber,x,-39.97,16,1.86,.84,16).rotation.x=pi/2
    }
    for(let j=0;j<3;j++)shell(graphite,-20+j*21,39.15,15,13.7,3.71,6.35,1.52,.72,2)
    cube(gold,22,41.08,15,7.2,.33,.94)
    rear(97,61,'J-86  /  FM TUNER','#ffde1c')
    socket('Chest',0,0,0)
  }

  // Finish in metres at identity scale for reparenting onto character bones.
  let triangles=0
  const batch=g=>{
    const byMat=new Map()
    for(const item of [...g.children]){
      if(!item.isMesh){batch(item);continue}
      item.updateMatrix()
      const geo=item.geometry.applyMatrix4(item.matrix)
      if(!byMat.has(item.material))byMat.set(item.material,[])
      byMat.get(item.material).push(geo)
      g.remove(item)
    }
    for(const [m,parts] of byMat){
      const geo=mergeVertices(mergeGeometries(parts),.00001)
      geo.scale(.001,.001,.001)
      if(m.anisotropy)geo.computeTangents()
      const obj=add(geo,m,0,0,0,g)
      obj.name=g.name+'_'+m.name.replace(/\W/g,'')
      triangles+=geo.index.count/3
    }
    g.position.multiplyScalar(.001)
  }
  batch(root)
  const bbox=new T.Box3().setFromObject(root,true)
  const info={root:root.name,triangles,points:attachments,bounds:[bbox.min.toArray(),bbox.max.toArray()],size:bbox.getSize(new T.Vector3()).toArray()}
  const clip=new T.AnimationClip('Idle · '+root.name,duration,tracks)
  const bytes=await new GLTFExporter().parseAsync(root,{binary:true,animations:[clip]})
  const view=new Uint8Array(bytes)
  let raw=''
  for(let i=0;i<view.length;i+=32768)raw+=String.fromCharCode(...view.subarray(i,i+32768))
  return {raw:btoa(raw),info}
}
