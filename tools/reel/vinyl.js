// Master DJ deck photographed on the studio's CRT. All distances in units
// of one 12-inch record radius. Z = 0 is the stylus contact plane.
import * as T from 'three'

const PI=Math.PI, TAU=2*PI
const {sin,cos,abs}=Math
const smooth=(a,b,t)=>T.MathUtils.smoothstep(t,a,b)
const v=(x,y,z)=>new T.Vector3(x,y,z)
let state=53997
const random=()=>((state=(Math.imul(state,1664525)+1013904223)>>>0)/4294967296)

// The reflected pickup uses the exact height and azimuth of the arm.
// Groove reflections use the world-space normal, view vector and tangent,
// so rotating the platter never locks the lights to the label.
const surfaceVert=`
 varying vec3 wp;
 varying vec4 projected;
 void main(){
   wp=(modelMatrix*vec4(position,1.)).xyz;
   projected=projectionMatrix*viewMatrix*vec4(wp,1.);
   gl_Position=projected;
 }`
const surfaceFrag=`
 uniform sampler2D mirror;
 uniform float spin,charge,sweep;
 uniform vec3 tip;
 varying vec3 wp;
 varying vec4 projected;
 float sq(float f){return f*f;}
 float thin(float d,float width){return exp(-sq(d/width));}
 float annulus(float r,float freq,float phase){
   float m=1.-smoothstep(.28,.88,fwidth(r)*freq);
   return m*sin(r*6.2831853*freq+phase);
 }
 float ray(vec2 n,float a,float width){
   vec2 light=vec2(cos(a),sin(a));
   return thin(dot(n,vec2(light.y,-light.x)),width);
 }
 float lineDist(vec2 p,vec2 a,vec2 b){
   vec2 x=b-a;
   return length(p-a-x*clamp(dot(p-a,x)/dot(x,x),0.,1.));
 }
 void main(){
   vec2 p=wp.xy;
   vec3 eye=normalize(cameraPosition-wp);
   float nz=max(.0,eye.z);
   vec2 u=normalize(p+vec2(.00001));
   float a=atan(u.y,u.x);
   // A slight record eccentricity makes the lead-in and runout move.
   vec2 play=p+.0015*vec2(cos(spin),sin(spin));
   float r=length(play);
   float p0=atan(play.y,play.x)-spin;
   float bands=annulus(r,328.,p0+2.1*sin(r*155.))+.36*annulus(r,134.,sin(15.*r));
   float channels=annulus(r,95.,1.8*sin(r*161.+p0))+.49*annulus(r,66.,1.9*sin(r*106.));
   float radial=1.+.14*channels+.43*bands+.043*annulus(r,47.,1.);
   radial*=.94+.05*sin(r*125.)+.045*cos(r*81.);
   float blank=0.;
   for(int j=0;j<4;j++){
     float target=.54+.117*float(j);
     blank+=thin(r-target,.0056);
     radial+=.45*thin(r-target-.006,.0022);
   }
   float grooves=smoothstep(.425,.435,r)*(1.-smoothstep(.963,.977,r));
   radial=mix(.60+annulus(r,127.,p0)*.16,radial*(1.-.68*blank),grooves);
   vec3 black=vec3(.002,.003,.005);
   float left=dot(u,vec2(-.88,.46));
   float e=.18*eye.x-.13*eye.y;
   // Two broad strip lights, the lip of the amber cue lamp and a cooler
   // studio softbox reflected as arcs that break up across the music tracks.
   float b=-.738+e+.088*(1.-r)+.015*sin(p0*2.);
   float f=.98+e*.75-.054*(1.-r)+.006*cos(p0*3.);
   float cyan=(.27*ray(u,b,.208)+.62*ray(u,b-.047,.066)+.34*ray(u,b+.064,.024))*(.29+.71*max(0.,left));
   float warm=(.21*ray(u,f,.156)+.33*ray(u,f+.033,.041)+.14*ray(u,f-.095,.017))*(.62+.42*max(0.,u.x));
   float white=.27*ray(u,b+.271,.047)+.09*ray(u,-1.53+e,.032);
   float vd=1.-nz;
   vec3 glaze=vec3(.017,.033,.061)*ray(u,b,.436)+vec3(.018,.014,.027)*ray(u,f,.27);
   vec3 shine=vec3(.41,.73,.95)*cyan+vec3(.99,.71,.523)*warm+white*vec3(.95,.98,1.);
   // The coloured fringes are confined to raking highlights.
   vec3 phase=vec3(.2,2.1,4.19)+a*16.+r*4.7+4.2*eye.x;
   shine*=1.+.25*sin(phase);
   shine+=vec3(.054,.044,.072)*ray(u,b-.39,.107);
   float flash=thin(sin(p0*1.5+.95),.19);
   shine+=vec3(.009,.013,.022)*flash;
   vec3 color=black+(glaze+shine)*radial;
   color+=mix(vec3(.044,.082,.16),vec3(.16,.11,.11),.5+.5*u.x)*vd*vd*(.7+.3*channels);
   color+=vec3(.46,.65,.94)*thin(r-.992,.0021);
   color+=vec3(.23,.29,.38)*thin(r-.378,.0021);
   color+=vec3(.11,.145,.21)*thin(r-.412,.0021);
   color*=1.-.55*thin(r-.982,.005);
   float sh=thin(lineDist(p,tip.xy+vec2(-.03,-.03),tip.xy+vec2(.11,.1)),.065+tip.z*.52);
   sh+=.36*thin(lineDist(p,tip.xy+vec2(.095,.09),vec2(1.08,.77)),.054);
   color*=1.-min(sh,.93)*(.73-tip.z*2.);
   color*=1.-.65*thin(length(p-tip.xy),.026)*(1.-smoothstep(.0,.09,tip.z));
   vec2 uv=.5+.5*projected.xy/projected.w;
   float blur=2.7*smoothstep(.02,.41,length(p-tip.xy))+.19;
   vec4 reflected=textureLod(mirror,uv+u*vec2(.0007,.0011)*channels,blur);
   float fresnel=.109+.67*pow(vd,2.);
   color=color*(1.-fresnel*reflected.a)+fresnel*reflected.rgb*min(radial,1.25);
   // Groove diffraction. Sweep the key around the spindle, then send a
   // narrow travelling reflection through the concentric run-out grooves.
   float radialKey=ray(u,sweep,.149)+.36*ray(u,sweep+.174,.04)+.16*ray(u,sweep,.56);
   float chase=thin(r-(.38+.63*fract(.5*sweep)),.038);
   color+=charge*(vec3(1.9,.54,.041)*(.125+radialKey*1.9+chase*.44)*radial
      +vec3(2.6,1.47,.43)*(thin(r-.978,.013)+thin(r-.414,.011)+radialKey*chase));
   gl_FragColor=vec4(color,1.);
 }`

function label(c,w){
  c.translate(w/2,w/2);c.scale(w/1200,w/1200)
  const yellow='#ffed08',ink='#050712',cream='#fffbe4'
  const disc=(r,color,line=0)=>{
    c.beginPath();c.arc(0,0,r,0,TAU)
    if(line){c.strokeStyle=color;c.lineWidth=line;c.stroke()}else{c.fillStyle=color;c.fill()}
  }
  const tx=(str,x,y,size,width,col=ink)=>{
    c.font=size+'px DeckBarlow, sans-serif';c.fillStyle=col;c.textAlign='center';c.fillText(str,x,y,width)
  }
  const bg=c.createLinearGradient(-266,-519,512,424)
  bg.addColorStop(0,'#fff747');bg.addColorStop(.55,'#ffe905');bg.addColorStop(1,'#ffb80d')
  disc(603,bg);disc(584,ink,9);disc(520,ink,3)
  // Silk-screened registration marks, arrow motifs and arc text on paper.
  for(let i=0;i<144;i++){
    c.save();c.rotate(i*TAU/144)
    c.fillStyle=ink;c.fillRect(i%6?-2:-3,-568,i%6?4:6,i%6?12:27)
    c.restore()
  }
  c.save();c.rotate(-.10)
  c.save();disc(513,ink,0);c.clip()
  c.fillStyle=yellow
  c.fillRect(-600,-350,1200,856)
  c.fillStyle=ink;c.fillRect(-600,133,1200,107)
  tx('PHASE.FM',-4,-128,255,786)
  tx('RECORDS    /   Nº009',0,-394,55,536,cream)
  c.fillStyle=ink;c.fillRect(-496,-60,350,7);c.fillRect(146,-60,350,7)
  tx('MIDNIGHT SIGNAL',0,214,76,780,cream)
  tx('A',-348,73,178,203)
  tx('33',331,55,138,169)
  tx('R P M',331,100,39,124)
  for(let i=-2;i<=2;i++){
    const h=[56,104,158,76,132][i+2]
    c.fillStyle=ink;c.fillRect(i*34-10,355-h/2,20,h)
  }
  for(let side of [-1,1])for(let j=0;j<3;j++){
    let m=side*(155+57*j)
    c.fillStyle=ink
    c.beginPath();c.moveTo(m,330);c.lineTo(m+26,330);c.lineTo(m+3,365);c.lineTo(m-23,365);c.fill()
  }
  tx('STEREO  •  PFM  009',0,478,35,311)
  disc(115,ink,5);disc(95,'#a4771b',1.6)
  c.restore();c.restore()
  for(let i=0;i<29000;i++){
    c.fillStyle=random()<.55?'#fffffc40':'#4c28111f'
    c.fillRect(1200*random()-600,1200*random()-600,random()*2+.35,1+random()*1.4)
  }
}

export function buildTurntable({gl,env,paint,group,mesh,block,ring,cyl,line,light,glow,lit,mat,aim}){
  const scene=new T.Scene(),lens=new T.PerspectiveCamera(37,4/3,.008,36)
  scene.environment=env.texture
  scene.environmentIntensity=.97
  const room=new T.Color(0x1b304b)
  scene.background=room
  // Distant rack indicators deliberately sit behind the pickup's focal
  // plane. The macro lens uses the actual depth buffer to soften them.
  const rack=paint(1536,1152,(c,w,h)=>{
    const wall=c.createLinearGradient(70,0,w,h*.5)
    wall.addColorStop(0,'#071121');wall.addColorStop(.4,'#202741')
    wall.addColorStop(.7,'#143959');wall.addColorStop(1,'#101536')
    c.fillStyle=wall;c.fillRect(0,0,w,h)
    c.save();c.translate(56,346);c.rotate(-.212)
    for(let j=0;j<3;j++){
      c.fillStyle='#03081b92';c.fillRect(-200,-212*j-50,2000,17)
      c.fillStyle='#759ac143';c.fillRect(-200,-212*j-50,2000,3)
    }
    for(let i=0;i<22;i++){
      let x=i*67-20,y=42+sin(i*.8),size=29+random()*3
      let col=i<3?'#ff8356':i<6?'#ffd574':'#49ceff'
      c.fillStyle=col+(i%7===3?'87':i%7<2?'51':'22')
      c.beginPath();c.arc(x,y,size,0,TAU);c.fill()
      const wash=c.createRadialGradient(x,y,0,x,y,size*3)
      wash.addColorStop(0,col+'34');wash.addColorStop(1,col+'00')
      c.fillStyle=wash;c.fillRect(x-size*3,y-size*3,size*6,size*6)
    }
    c.restore()
  })
  const focus={value:0}
  scene.add(new T.HemisphereLight(0xf2f8ff,0x3d4e85,1.11))
  const world=group(scene,0,0,0)
  const deck=group(world,0,0,0),wheel=group(deck,0,0,0)
  const arm=group(scene,0,0,0)
  const dark=lit(0x10121e,.49,.34),rubber=lit(0x080b12,.12,.65)
  const alloy=lit(0x7e899c,.74,.22),metal=lit(0xd5d9e3,.91,.22)
  const chrome=lit(0xe8efff,.95,.128)
  const iron=lit(0x353c52,.78,.46),ink=lit(0x050810,.33,.32)
  const yellow=lit(0xffdd00,.12,.28),raw=mat(0xffec04)
  const orange=mat(0xff4016),blue=mat(0x58fdff)
  const brass=lit(0xfaba5b,.84,.21)
  const brushed=paint(768,768,(c,w,h)=>{
    c.fillStyle='#f7f7f7';c.fillRect(0,0,w,h)
    for(let i=0;i<6400;i++){
      let x=random()*w,y=random()*h,length=38+random()*506
      c.fillStyle=random()>.6?'#ffffffe3':'#15132a20'
      c.fillRect(x,y,length,random()*1.8)
      if(x+length>w)c.fillRect(x-w,y,length,1)
    }
  })
  brushed.wrapS=brushed.wrapT=T.RepeatWrapping
  const panel=lit(0x1f2733,.58,.41)
  panel.map=brushed
  const machined=lit(0xd2d7e5,.89,.18)
  machined.map=brushed

  const floatColor=c=>new T.MeshBasicMaterial({color:c})
  const cap=(p,r,h,m,x,y,z)=>{
    const obj=mesh(p,new T.SphereGeometry(r,36,20),m,x,y,z)
    obj.scale.z=h/r
    return obj
  }
  function plate(p,r,m,z,x=0,y=0){return mesh(p,new T.CircleGeometry(r,200),m,x,y,z)}
  function screw(p,x,y,z,r=.015){
    cyl(p,r*1.2,.003,rubber,x,y,z)
    cap(p,r,r*.23,metal,x,y,z+.002)
    block(p,r*1.38,.0025,.002,0,ink,x,y,z+r*.23+.002).rotation.z=.658
  }
  function lettering(parent,txt,w,h,x,y,z,col='#e5eaff',size=103){
    const label=paint(768,128,(c,cw,ch)=>{
      c.font=size+'px DeckBarlow, sans-serif'
      c.fillStyle=col;c.textAlign='center';c.textBaseline='middle';c.fillText(txt,cw*.5,ch*.5,cw*.975)
    })
    const m=new T.MeshBasicMaterial({map:label,transparent:true,depthWrite:false})
    return mesh(parent,new T.PlaneGeometry(w,h),m,x,y,z)
  }
  const mirror=new T.WebGLRenderTarget(960,720,{type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
  const surface={charge:{value:0},sweep:{value:0},spin:{value:0},tip:{value:v(.641,-.563,.08)},mirror:{value:mirror.texture}}
  const wax=new T.ShaderMaterial({vertexShader:surfaceVert,fragmentShader:surfaceFrag,uniforms:surface})
  plate(deck,1,wax,0)
  cyl(wheel,1,.015,ink,0,0,-.008)
  ring(wheel,.998,.003,alloy,0,0,-.003)
  // Center label and center pin. The tick scale is on a separate metal rim.
  plate(wheel,.367,new T.MeshStandardMaterial({map:paint(1200,1200,label),roughness:.78,metalness:.03}),.0024)
  ring(wheel,.356,.0016,brass,0,0,.0029)
  cyl(wheel,.035,.007,rubber,0,0,.006)
  cyl(wheel,.026,.058,chrome,0,0,.026)
  ring(wheel,.025,.0035,alloy,0,0,.054)
  cap(wheel,.026,.008,chrome,0,0,.054)
  cyl(wheel,1.035,.02,rubber,0,0,-.028)
  cyl(wheel,1.099,.108,panel,0,0,-.101)
  ring(wheel,1.036,.011,machined,0,0,-.043)
  ring(wheel,1.075,.008,chrome,0,0,-.043)
  ring(wheel,1.098,.009,chrome,0,0,-.059)
  ring(wheel,1.098,.006,alloy,0,0,-.144)
  const dotShape=new T.SphereGeometry(1,10,6)
  function strobe(count,r,z,x,y,material){
    const dots=new T.InstancedMesh(dotShape,material,count)
    const p=new T.Object3D()
    for(let i=0;i<count;i++){
      const a=TAU*i/count
      p.position.set(r*cos(a),r*sin(a),z)
      p.rotation.z=a
      p.scale.set(x,y,x)
      p.updateMatrix()
      dots.setMatrixAt(i,p.matrix)
    }
    wheel.add(dots)
  }
  strobe(140,1.056,-.048,.011,.013,metal)
  for(let i=0;i<3;i++)strobe([177,152,164][i],1.099,-.081-.023*i,.008,i===1?.013:.008,metal)
  // Brushed black chassis with an illuminated edge, locking pitch slider,
  // machined start key, pilot light and stereo level strip.
  block(deck,3.32,2.58,.34,.082,rubber,.183,0,-.409)
  block(deck,3.31,2.54,.202,.071,alloy,.183,0,-.336)
  block(deck,3.302,2.524,.2,.065,iron,.183,0,-.324)
  block(deck,3.26,2.48,.04,.028,panel,.183,0,-.211)
  cyl(deck,1.158,.08,ink,0,0,-.156)
  ring(deck,1.145,.005,alloy,0,0,-.146)
  ring(deck,1.168,.006,blue,0,0,-.178)
  for(let j=0;j<4;j++){
    const x=j%2?1.753:-1.388,y=j<2?1.16:-1.16
    screw(deck,x,y,-.188,.021)
    cyl(deck,.194,.205,rubber,x*.883,y*.87,-.611)
  }
  for(let j=0;j<5;j++)block(deck,.014,.12,.003,0,raw,-1.325+j*.041,1.016,-.185).rotation.z=-.281
  lettering(deck,'PHASE.FM',.477,.12,-.841,1.017,-.185)
  lettering(deck,'DIRECT DRIVE      01',.82,.051,-.997,.921,-.185,'#adbbdc')
  block(deck,.394,.32,.067,.032,ink,-1.142,-.911,-.176)
  block(deck,.353,.282,.058,.023,alloy,-1.141,-.908,-.146)
  block(deck,.326,.249,.013,.021,iron,-1.141,-.908,-.113)
  lettering(deck,'START',.33,.076,-1.141,-.912,-.105)
  block(deck,.197,.022,.005,.005,raw,-1.141,-.835,-.105)
  for(let i=0;i<2;i++){
    const x=-.825+.181*i
    block(deck,.154,.082,.025,.008,alloy,x,-1.07,-.171)
    block(deck,.131,.044,.012,.007,i?ink:blue,x,-1.059,-.154)
  }
  const strobeLight=group(deck,-1.239,-.491,-.189)
  cyl(strobeLight,.148,.1,ink,0,0,.048)
  cyl(strobeLight,.126,.112,alloy,0,0,.092)
  cyl(strobeLight,.106,.109,dark,0,0,.118)
  ring(strobeLight,.119,.009,orange,0,0,.15)
  block(strobeLight,.094,.025,.005,.005,orange,.019,.017,.176).rotation.z=.48
  glow(strobeLight,0xff3617,.9,.491,.044,.041,.158)
  block(deck,.43,1.23,.034,.04,ink,1.364,-.401,-.174)
  block(deck,.039,1.087,.021,.012,rubber,1.33,-.392,-.154)
  for(let i=0;i<29;i++){
    let y=.109-i*.036
    block(deck,i%7?.039:.089,.005,.003,0,alloy,1.432,y,-.15)
    if(i%7===0)block(deck,.036,.009,.003,0,i===14?raw:metal,1.235,y,-.15)
  }
  block(deck,.234,.103,.114,.02,iron,1.336,-.299,-.114)
  block(deck,.18,.018,.004,0,raw,1.336,-.299,-.055)
  const bars=[]
  const leftGlow=glow(deck,0x36deff,.18,.41,1.68,-.536,-.161,3)
  const crest=glow(deck,0xff743c,.17,.25,1.68,-.212,-.17,1.55)
  block(deck,.203,1.261,.01,.01,rubber,1.678,-.457,-.19)

  for(let side=0;side<2;side++){
    for(let i=0;i<19;i++){
      const mat=floatColor(i<11?0x67faff:i<15?0xffe900:0xff3728)
      block(deck,.056,.035,.005,.003,mat,1.639+.078*side,-.972+i*.058,-.181)
      bars.push({m:mat,color:mat.color.clone(),i,side})
    }
  }
  lettering(deck,'L   R',.371,.052,1.678,-1.05,-.184)
  block(deck,.937,.203,.025,.016,rubber,.632,-1.081,-.182)
  for(let i=0;i<7;i++){
    let x=.254+.127*i
    block(deck,.105,.148,.031,.011,iron,x,-1.081,-.155)
    block(deck,.095,.022,.004,.002,i===4?orange:i===0?blue:alloy,x,-1.043,-.138)
  }
  for(let j=0;j<4;j++){
    let x=1.593+(j%2)*.124,y=.474+.211*(j>>1)
    cyl(deck,.059,.118,iron,x,y,-.152)
    cyl(deck,.054,.008,metal,x,y,-.091)
    block(deck,.006,.039,.003,0,dark,x,y+.021,-.084).rotation.z=j*.67
  }


  // Bearing, gimbal, lock ring and anti-skate control.
  const px=1.194,py=.679,pz=.218
  const fixed=group(arm,px,py,0)
  cyl(fixed,.278,.146,ink,0,0,-.115)
  cyl(fixed,.248,.082,iron,0,0,-.025)
  ring(fixed,.257,.008,chrome,0,0,-.051)
  ring(fixed,.226,.011,alloy,0,0,.009)
  for(let i=0;i<56;i++){
    const a=TAU*i/56
    block(fixed,i%7?.02:.035,.004,.002,0,i===14?raw:metal,.201*cos(a),.201*sin(a),.017).rotation.z=a
  }
  cyl(fixed,.162,.121,rubber,0,0,.076)
  cyl(fixed,.152,.036,machined,0,0,.07)
  ring(fixed,.14,.013,brass,0,0,.118)
  cyl(fixed,.129,.057,iron,0,0,.129)
  const azimuth=group(fixed,0,0,pz)
  for(let side of [-1,1]){
    const mount=group(azimuth,.113*side,0,0)
    block(mount,.034,.13,.139,.016,dark,0,0,-.04)
    cyl(mount,.07,.056,alloy,0,0,0).rotation.z=PI/2
    cyl(mount,.047,.064,iron,0,0,0).rotation.z=PI/2
    cyl(mount,.024,.069,metal,0,0,0).rotation.z=PI/2
    block(mount,.002,.034,.005,0,ink,.035*side,0,0).rotation.x=.8
  }
  const pivot=group(azimuth,0,0,0)
  cyl(pivot,.095,.213,iron,0,0,0).rotation.z=PI/2
  cyl(pivot,.073,.279,machined,0,.052,0).rotation.x=0
  block(pivot,.091,.087,.031,.008,dark,0,0,.092)
  screw(pivot,0,0,.108,.021)
  // The counterweight follows both the arm pitch and its horizontal swing.
  cyl(pivot,.039,.361,chrome,0,.23,0).rotation.x=0
  cyl(pivot,.139,.197,iron,0,.306,0).rotation.x=0
  for(let y of [.215,.245,.312,.37,.389])ring(pivot,.137,.007,chrome,0,y,0).rotation.x=PI/2
  for(let j=0;j<40;j++){
    let a=j*TAU/40
    block(pivot,.007,j%5?.014:.028,.003,0,raw,.139*cos(a),.259,.139*sin(a)).rotation.y=PI/2-a
  }
  cyl(pivot,.069,.108,dark,0,-.14,.003).rotation.x=0
  ring(pivot,.066,.004,brass,0,-.187,.003).rotation.x=PI/2
  // Pickup cartridge. Model the needle and its suspension separately, with
  // the point at local (0,0,0), so the reflected stylus also meets the groove.
  const head=group(pivot,-.552,-1.256,-pz)
  head.rotation.z=-.661
  const tip=group(head,0,0,0)
  const lacquer=lit(0xff290a,.17,.223)
  const ceramic=lit(0xffaf1c,.16,.29)
  const ceramicLight=lit(0xffe100,.06,.43)
  block(head,.12,.158,.062,.012,panel,0,.054,.092)
  block(head,.092,.113,.042,.009,alloy,0,.068,.077)
  block(head,.122,.081,.031,.006,lacquer,0,.004,.052)
  block(head,.083,.025,.009,.003,ceramic,0,-.009,.035)
  block(head,.08,.058,.016,.005,rubber,0,.04,.033)
  block(head,.069,.009,.015,.003,ink,0,-.036,.05)
  for(let s of [-1,1]){
    block(head,.006,.062,.008,.002,orange,s*.06,.003,.051)
    for(let j=0;j<6;j++)block(head,.002,.0022,.017,.001,ceramic,s*.061,-.02+j*.008,.052).rotation.x=.362
    const fl=group(head,.061*s,.007,.094)
    fl.rotation.order='ZXY'
    fl.rotation.z=s*PI/2;fl.rotation.x=PI/2
    lettering(fl,'PHASE.FM',.101,.033,.047*s,.001,.001,'#ffec07',124)
    lettering(fl,'PICKUP   009',.081,.0119,.047*s,-.015,.001,'#f2f6ff',108)
    const badge=group(head,.0755*s,.074,.141)
    badge.rotation.order='ZXY';badge.rotation.z=s*PI/2;badge.rotation.x=PI/2
    block(badge,.191,.023,.001,.0005,ink,0,0,0)
    for(let j=0;j<4;j++)block(badge,.005,.015,.001,0,raw,(-.081+.009*j)*s,0,.0006).rotation.z=-.29
    lettering(badge,'S T E R E O',.102,.018,.006*s,0,.001,'#ebf5ff',114)
    screw(badge,.08*s,0,.001,.006)
    for(let y of [-.004,.092])screw(fl,y*s,0,.001,.005)
  }
  line(head,[[0,.04,.027],[0,.018,.016],[0,.001,.007]],.0036,brass)
  cyl(head,.004,.007,alloy,0,0,.007)
  const diamond=mesh(head,new T.ConeGeometry(.0048,.007,12),lit(0x67bafe,.12,.072),0,0,.0035)
  diamond.rotation.x=-PI/2
  block(head,.15,.227,.037,.009,yellow,0,.072,.14)
  block(head,.134,.199,.004,.003,ceramicLight,0,.073,.159)
  block(head,.093,.113,.022,.008,iron,0,.218,.152)
  block(head,.03,.092,.005,.002,ink,0,.116,.161)
  block(head,.09,.022,.019,.005,ink,0,-.035,.143)
  block(head,.073,.024,.009,.004,raw,0,-.035,.143)
  lettering(head,'PHASE',.163,.044,0,.009,.162,'#161826',97)
  for(let s of [-1,1]){
    block(head,.023,.095,.005,.007,dark,.043*s,.1,.162)
    screw(head,.043*s,.085,.166,.014)
  }
  // The curved finger lift is thin stamped alloy with a rubber grip.
  line(head,[[.064,.139,.14],[.101,.147,.155],[.148,.123,.173],[.166,.048,.211],[.18,.016,.213]],.008,chrome)
  block(head,.043,.091,.021,.008,ink,.181,.008,.213).rotation.z=.304
  for(let j=0;j<3;j++)block(head,.034,.0035,.003,.001,alloy,.178+j*.003,.019-j*.012,.224).rotation.z=.304
  const wireColors=[0x12a3fe,0xff5825,0x23cc68,0xf7eede]
  for(let j=0;j<4;j++){
    let s=j%2?1:-1,z=.078+.026*(j>>1)
    cyl(head,.005,.038,brass,.031*s,.143,z).rotation.x=0
    line(head,[[.031*s,.158,z],[.043*s,.188,z-.01],[.013*s,.246,.113],[.008*s,.27,.15]],.0045,lit(wireColors[j],.23,.52))
  }
  for(let j=0;j<3;j++){
    let m=[iron,chrome,brass][j]
    cyl(head,[.048,.043,.036][j],[.057,.042,.029][j],m,0,[.243,.292,.327][j],.166).rotation.x=0
  }
  line(pivot,[[0,-.131,0],[-.03,-.359,0],[-.154,-.605,-.004],[-.237,-.746,-.014],
    [-.29,-.888,-.022],[-.333,-.967,-.041],[-.368,-1.019,-.052]],.026,chrome)
  ring(pivot,.027,.004,ink,-.022,-.326,0).rotation.x=PI/2
  const cue=group(deck,1.092,.205,-.154)
  cyl(cue,.064,.339,iron,0,0,.165)
  cyl(cue,.051,.052,metal,0,0,.348)
  ring(cue,.053,.004,orange,0,0,.368)
  block(cue,.078,.041,.023,.006,ink,.042,.012,.379)
  // A low key grazes the aluminium. The cooler back light picks out the
  // edge of the finger lift and warms to white as the diamond makes contact.
  light(scene,0xffdfaf,2.54,[-1.17,-.72,1.5])
  light(scene,0x8ddfff,2.12,[1.24,.82,1.49])
  light(scene,0x4d8dff,1.73,[-1.19,1.42,.57])
  light(scene,0xff5328,.109,[1.36,-.93,.263])
  const cueLight=light(scene,0xffdcad,.136,[.614,-.803,.53])
  const lamp=glow(head,0xff5728,.51,.149,0,-.03,.052)
  const contact=glow(head,0x9ffcff,.01,.106,0,0,.003)
  const glint=glow(head,0xffe8a1,.01,.169,0,0,.004,.086)
  const spinRate=TAU*(100/3)/60
  function motor(t){
    const ramp=.48
    return -spinRate*(t-ramp*(1-Math.exp(-t/ramp)))
  }
  const start=-motor(.672)
  const aureole=glow(world,0xffae29,0,3.63,0,0,.065)
  const needleLight=light(scene,0xff9335,0,[-.72,.04,.8])
  function render(t,a,f,out,u,target,gold){
    const touchdown=2.24,age=t-touchdown
    const lift=.091*(1-smooth(1.845,touchdown,t))
    const bounce=age>0?.0012*Math.exp(-age*28)*abs(sin(age*70)):0
    const hit=age<0?0:Math.exp(-age*15)
    // S: two tightly timed speed ramps during the needle lift and return.
    const s=a===2&&gold
    const punch=s?smooth(.055,.38,u)*(1-smooth(.57,1.32,u)):0
    const ringOut=s?smooth(.54,.76,u)*(1-smooth(.88,1.51,u)):0
    const step=s?smooth(.07,.73,u)*1.13+smooth(.59,1.37,u)*.82:0
    const roll=motor(t)+start-TAU*step
    surface.charge.value=.97*punch+.55*ringOut
    surface.sweep.value=s?(.26+3.77*step):0
    aureole.material.opacity=.11*punch+.27*ringOut
    needleLight.intensity=.09*punch+.51*ringOut
    needleLight.position.x=-.84+1.52*f
    wheel.rotation.z=surface.spin.value=roll
    azimuth.rotation.z=.143*punch+.266*(1-smooth(.28,1.88,t))-.003*Math.max(age,0)
    pivot.rotation.x=-lift-bounce-.082*punch
    head.updateWorldMatrix(true,true)
    tip.getWorldPosition(surface.tip.value)
    const xyz=surface.tip.value
    cueLight.position.set(xyz.x+.031,xyz.y-.274,xyz.z+.409)
    cueLight.intensity=.117+.21*hit
    lamp.material.opacity=.31+.3*hit
    contact.material.opacity=1.49*hit
    glint.material.opacity=2.44*hit
    const strength=smooth(2.24,2.34,t)
    leftGlow.material.opacity=.18*strength
    crest.material.opacity=.14*strength*(1+sin(t*13.38))
    for(const {m,color,i,side} of bars){
      const beat=sin(t*13.38+side*.359)*2.86+sin(t*26.21-side*1.29)*1.62+cos(t*4.23+side*.8)
      const level=strength*(13.5+beat)
      m.color.copy(color).multiplyScalar(i+1<=level?1.53:.037)
    }
    if(a===0){
      lens.up.set(0,1,0)
      aim(lens,[-.31+.42*f,-.553+.31*f,1.189+.82*out],[.037+.192*f,-.033-.117*f,0],-.238+.317*f,36)
    }else if(a===1){
      lens.up.set(0,0,1)
      let x=xyz.x+.014,y=xyz.y+.024,z=xyz.z*.61+.061
      aim(lens,[x+.382+.313*out,y-.478+.104*f,.141+.217*f],[x+.012,y+.009,z],-.118+.215*f,27.9+.89*f)
    }else if(a===2){
      lens.up.set(0,1,0)
      // The camera tracks the platter, with a short rack past the axis on
      // the gold cue. A normal cut finishes at the same physical distance.
      const kick=s?.7*smooth(.07,.45,u)-.28*smooth(.42,.73,u)+.58*smooth(.68,1.3,u):out
      aim(lens,[.72-.68*f+.39*punch,-1.39+1.03*f-.37*ringOut,2.11+1.72*kick],
        [.146+.097*f,-.09+.103*f,0],-.389+.36*f+.246*punch-.062*ringOut,35.2)
    }
    // Negative Z creates a true planar mirror image of the complete pickup,
    // without duplicating its transform hierarchy or any of the materials.
    lens.updateMatrixWorld(true)
    focus.value=a===1?-xyz.clone().applyMatrix4(lens.matrixWorldInverse).z-.031:0
    world.visible=false;scene.background=null
    arm.scale.z=-1
    gl.setClearColor(0,0);gl.setRenderTarget(mirror);gl.render(scene,lens)
    arm.scale.z=1
    world.visible=true;scene.background=a===1?rack:room
    gl.setClearColor(0,1);gl.setRenderTarget(target);gl.render(scene,lens)
  }
  return {render,focus}
}
