// Offline production camera for PHASE FM. Optical CRT and studio are a
// second pass over the independently filmed turntable.
import {buildTurntable} from './vinyl.js'
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
const q=new URLSearchParams(location.search), W=Number(q.get('w'))||1920,H=W*9/16, PI=Math.PI, TAU=PI*2
const gl=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true,powerPreference:'high-performance'})
gl.setSize(W,H); gl.autoClear=true;document.body.appendChild(gl.domElement)
const stage=new T.Scene(), camera=new T.PerspectiveCamera(40,W/H,.1,70), pm=new T.PMREMGenerator(gl)
const env=pm.fromScene(new RoomEnvironment(),.03); stage.environment=env.texture;stage.environmentIntensity=.18
stage.background=new T.Color(0x031121);stage.fog=new T.FogExp2(0x0a2037,.078)
const lit=(c,m=.23,r=.56)=>new T.MeshStandardMaterial({color:c,metalness:m,roughness:r})
const mat=(c)=>new T.MeshBasicMaterial({ color:c })
function mesh(parent,geo,material,x=0,y=0,z=0){let m=new T.Mesh(geo,material);m.position.set(x,y,z);parent.add(m);return m}
function block(p,w,h,d,r,m,...xyz){return mesh(p,r?new RoundedBoxGeometry(w,h,d,3,r):new T.BoxGeometry(w,h,d),m,...xyz)}
function ring(p,r,th,m,...a){return mesh(p,new T.TorusGeometry(r,th,8,96),m,...a)}
function cyl(p,r,h,m,x,y,z){const g=mesh(p,new T.CylinderGeometry(r,r,h,80),m,x,y,z);g.rotation.x=PI/2;return g}
function group(p,...a){let g=new T.Group;g.position.set(...a);p.add(g);return g}
function line(p,path,size,m){return mesh(p,new T.TubeGeometry(new T.CatmullRomCurve3(path.map(v=>new T.Vector3(...v))),72,size,10,false),m)}
function scale(v){return Math.min(1,Math.max(0,v))}
function ease(a,b,t){let k=scale((t-a)/(b-a));return k*k*(3-2*k)}
let seed=128665
function rng(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
function paint(w,h,fn){const c=document.createElement('canvas');c.width=w;c.height=h;fn(c.getContext('2d'),w,h);const tex=new T.CanvasTexture(c);tex.colorSpace=T.SRGBColorSpace;tex.anisotropy=8;return tex}
function grad(ct,x,y,n,cs){let l=ct.createRadialGradient(x,y,0,x,y,n);for(let i=0;i<cs.length;i++)l.addColorStop(i/(cs.length-1),cs[i]);return l}
const shine=paint(256,256,(c,w,h)=>{c.fillStyle=grad(c,128,128,128,['#ffffffff','#ffffff77','#ffffff22','#ffffff09','#ffffff00']);c.fillRect(0,0,256,256)})
function glow(p,c,alpha,w,x,y,z,asp=1){const m=new T.Sprite(new T.SpriteMaterial({map:shine,color:c,opacity:alpha,transparent:true,depthWrite:false,blending:T.AdditiveBlending}));p.add(m);m.position.set(x,y,z);m.scale.set(w,w*asp,1);return m}
function light(p,color,intensity,xyz,decay=2){
 let m=new T.PointLight(color,intensity,0,decay);m.position.set(...xyz);p.add(m);return m
}
const b=await new FontFace('DeckBarlow','url("/fonts/Barlow-BlackItalic.ttf")').load()
document.fonts.add(b)
const turntable=buildTurntable({gl,env,paint,group,mesh,block,ring,cyl,line,light,glow,lit,mat,aim})
const texRT=new T.WebGLRenderTarget(1440,1080,{samples:4,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter})
texRT.depthTexture=new T.DepthTexture(1440,1080,T.UnsignedIntType)
const pics='ABS'.split('').map((grade,i)=>paint(768,576,(c,w,h)=>{
 const hue=['#bf00d3','#1167fa','#ff6410'][i];c.fillStyle='#05091c';c.fillRect(0,0,w,h);c.fillStyle=hue;c.fillRect(0,0,w,h)
 c.fillStyle='#05032020';for(let y=0;y<h;y+=12)c.fillRect(0,y,w,3)
 c.translate(w/2,h/2);c.save();c.scale(1.2,1);c.textAlign='center';c.textBaseline='middle';c.transform(1,0,-.13,1,0,0)
 c.font='614px DeckBarlow';c.lineWidth=26;c.fillStyle='#fff8b5';c.strokeStyle=c.fillStyle;c.strokeText(grade,0,35,420);c.fillText(grade,0,35,420);c.restore()
}))
const darkTV=paint(64,64,c=>{c.fillStyle='#06111f';c.fillRect(0,0,64,64)})
const crtGlass = new T.PlaneGeometry(2.48,1.82,64,48)
let pp=crtGlass.attributes.position
for(let j=0;j<pp.count;j++){let x=pp.getX(j)/1.24,y=pp.getY(j)/.91
 pp.setXYZ(j,x*1.24*(1-.043*y*y-.032*y**8),y*.91*(1-.055*x*x-.046*x**8),.06*(2-x*x-y*y))}
crtGlass.computeVertexNormals()
let tick={value:0},power={value:0},voltage={value:1}
function faceMat(live){
return new T.ShaderMaterial({
 uniforms:{screenMap:{value:live?texRT.texture:darkTV},pickupDepth:{value:texRT.depthTexture},pickupFocus:live?turntable.focus:{value:0},tick,voltage:live?voltage:{value:0},power},
 vertexShader:`varying vec2 tx;varying vec3 n;varying vec3 p;
 void main(){tx=uv;n=normalMatrix*normal;vec4 mv=modelViewMatrix*vec4(position,1.);p=-mv.xyz;gl_Position=projectionMatrix*mv;}`,
 fragmentShader:`varying vec2 tx;varying vec3 n;varying vec3 p;uniform sampler2D screenMap;uniform sampler2D pickupDepth;uniform float pickupFocus,tick,power,voltage;
 float rand(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){vec2 uv=tx;vec2 q=2.*uv-1.;
 vec3 v=normalize(p);vec3 r=reflect(-v,normalize(n));float vd=max(dot(v,normalize(n)),0.);
 vec3 albedo=texture2D(screenMap,uv).rgb;
 if(pickupFocus>0.&&tick<3.48){
   float z=texture2D(pickupDepth,uv).x;
   float d=.288/(36.-z*35.992);
   float amount=abs(d-pickupFocus);
   float lod=clamp(1.55*log2(1.+max(0.,amount-.043)*9.),.95,4.42);
   albedo=textureLod(screenMap,uv,lod).rgb;
 }
 float sweep=.004+smoothstep(.045,.121,tick);
 float line=1.-smoothstep(sweep,sweep+.034,abs(q.y));
 float ignition=pow(smoothstep(.023,.067,tick),3.)*(1.-smoothstep(.07,.117,tick));
 if(tick<.266)albedo=albedo*line+vec3(2.2,3.1,3.6)*line*ignition;
 float len=length(q);float fresnel=pow(1.-vd,2.0);
 float mask=1.-smoothstep(.98,1.0,max(abs(q.x),abs(q.y)));float edge=clamp(1.04-.28*len*len,0.,1.);
 vec3 c=vec3(.005,.016,.036)*(.6+(.4+.2*r.y)*r.y);
 vec3 blue=vec3(.2,.55,1.);
 float hot=pow(max(0.,dot(r,normalize(vec3(-.63,.55,1.)))),28.);
 float scan=(1.-.048*pow(.5+.5*cos(uv.y*1230.),2.));
 float pulse=1.-.05*(1.-smoothstep(.0,.08,abs(uv.y-fract(tick*.632))));
 c+=albedo*power*voltage*1.17*edge*mask*scan*pulse*(.995+.02*sin(tick*130.));
 if(tick<5.18)c*=vec3(.91,.95,.98);
 c+=blue*(.173*hot+.45*fresnel+(.035+.12*voltage)*pow(max(q.y,0.),8.)+.04*pow(max(0.,q.x),12.));
 c+=.007*rand(uv*1000.+tick)*voltage; c*=.42+.58*mask;
 gl_FragColor=vec4(c,1.);
 }`})
}
const metal=lit(0x28344c,.41,.45), graphite=lit(0x111925,.18,.54), black=lit(0x01040a,.2,.66), ivory=lit(0x8c97a3,.3,.5)
const activeMat=faceMat(true), offMat=faceMat(false)
const logo=paint(340,72,(c,w,h)=>{c.fillStyle='#9bb3cd';c.font='900 italic 57px Arial';c.fillText('PHASE',4,53);c.fillStyle='#8c9ba8';c.font='bold 22px Arial';c.fillText('AV  09',230,48)})
function tv(root,x,y,z,live=false){
 const t=group(root,x,y,z)
 block(t,2.87,2.34,.38,.19,metal,0,-.055,-.18)
 block(t,2.83,2.30,.29,.18,graphite,0,-.055,-.122)
 block(t,2.74,2.08,.125,.145,metal,0,.02,.005)
 block(t,2.68,2.03,.132,.15,black,0,.02,.016)
 block(t,2.57,1.94,.13,.17,graphite,0,.016,.035)
 mesh(t,crtGlass,live?activeMat:offMat,0,.02,.089)
 block(t,2.44,2.12,1.24,.15,metal,0,-.11,-.85)
 block(t,1.79,1.60,1.32,.24,graphite,0,-.15,-1.33)
 block(t,2.37,.08,1.53,.035,black,0,-1.236,-.64)
 block(t,2.48,.17,.055,.04,black,.0,-1.10,.012)
 for(let i=0;i<10;i++)block(t,.015,.083,.012,0,metal,-1.15+i*.036,-1.107,.045)
 cyl(t,.068,.04,metal,-.67,-1.10,.05);cyl(t,.049,.02,ivory,-.67,-1.10,.075)
 for(let i=0;i<5;i++)cyl(t,.024,.013,i===0?mat(0xff5441):i===4?mat(0x48ff95):ivory,i===0?-.44:.55+.12*i,-1.097,.048)
 for(let i=0;i<2;i++)glow(t,i?0x21ff8c:0xff2444,.5,.193,i?1.03:-.44,-1.097,.064)
 mesh(t,new T.PlaneGeometry(.53,.112),new T.MeshBasicMaterial({map:logo,transparent:true}),0,-1.1,.072)
 for(let i=0;i<14;i++){let xx=-.845+i*.13;block(t,.055,.013,.66,0,black,xx,.955,-.86)}
 return t
}
function boxSpeaker(p,x,y,z){
 const s=group(p,x,y,z)
 block(s,1.62,2.4,1.18,.085,graphite,0,0,-.58);block(s,1.56,2.34,.08,.044,metal,0,0,.008)
 for(let k=0;k<2;k++){let yy=k?.675:-.41, r=k?.29:.652;cyl(s,r,.18,black,0,yy,.025);ring(s,r-.025,.023,ivory,0,yy,.11);ring(s,r*.77,.073,graphite,0,yy,.135);cyl(s,r*.68,.031,graphite,0,yy,.12);cyl(s,r*.39,.088,black,0,yy,.14);ring(s,r*.49,.008,metal,0,yy,.161)}
 return s
}
let studio=group(stage,0,0,0),hero=tv(studio,0,0,0,true)
const lamps=hero.children.filter(m=>m.isSprite)
tv(studio,-.91,-2.41,.5).rotation.y=.06;tv(studio,2.1,-2.41,-.2).rotation.y=-.16
let shelves=group(studio,0,0,0)
tv(shelves,2.98,.0,-.35).rotation.y=-.1
tv(shelves,1.51,2.37,-.46).rotation.y=-.12
boxSpeaker(shelves,-2.25,-.034,-.28).rotation.y=.08
tv(shelves,-1.57,2.35,-.19).rotation.y=.01
boxSpeaker(shelves,-4.1,-.4,.1)
tv(shelves,-3.92,-2.46,-.33)
let cables=group(studio,0,0,0)
line(cables,[[-.45,1.4,-1.1],[-.61,1.15,0],[-.77,.86,.26],[-.89,-.66,.35],[-.93,-2.8,.78]],.029,graphite)
line(cables,[[.66,1.19,-1.3],[.81,1.11,0],[.97,.7,.28],[1.37,.35,.52],[2.95,-.64,.86]],.029,graphite)
line(cables,[[-.39,1.2,-1],[-.54,1.1,.1],[-.64,.66,.28],[-.79,-1,.45],[-.68,-2.9,.74]],.014,black)
const front=tv(studio,1.26,-2.72,1.43);front.rotation.y=-.34
const blueLight=light(stage,0x7fbdff,4.8,[-1.8,3,3]);light(stage,0x89bbff,5.7,[-.6,3.4,-1.7]);light(stage,0xb6caf9,4.2,[2.4,1,-2.1])
const fill=light(stage,0x89bfed,6,[2,3.3,-1])
const crtLight=light(stage,0x6ccfff,1.4,[0,.1,.98])
const fogA=glow(stage,0x2b80ff,.34,14,-2,2,-2),fogB=glow(stage,0x4e90ff,.08,6,2,1,1)
let particles=new T.BufferGeometry();let specks=[]
for(let j=0;j<1500;j++)specks.push((rng()-.5)*24,(rng()-.5)*17,(rng()-.55)*12)
particles.setAttribute('position',new T.Float32BufferAttribute(specks,3))
let cloud=new T.Points(particles,new T.PointsMaterial({color:0x9bc5f7,size:.016,opacity:.12,transparent:true,blending:T.AdditiveBlending,depthWrite:false}));stage.add(cloud)
let sceneRT=new T.WebGLRenderTarget(W,H,{samples:4,type:T.HalfFloatType,generateMipmaps:true,minFilter:T.LinearMipmapLinearFilter});sceneRT.depthTexture=new T.DepthTexture(W,H,T.UnsignedIntType)
let pass=new T.Scene(),ortho=new T.OrthographicCamera(-1,1,1,-1,0,1)
let lensFX={map:{value:sceneRT.texture},depth:{value:sceneRT.depthTexture},focus:{value:4},soft:{value:0},time:tick,gain:{value:1},bloom:{value:.3},beam:{value:0},lensTint:{value:new T.Color(0xccddff)}}
mesh(pass,new T.PlaneGeometry(2,2),new T.ShaderMaterial({uniforms:lensFX,vertexShader:`varying vec2 tx;void main(){tx=uv;gl_Position=vec4(position.xy,0.,1.);}`,fragmentShader:`
 varying vec2 tx;uniform sampler2D map;uniform sampler2D depth;uniform float focus;uniform float time;uniform float gain;uniform float soft;uniform float bloom;uniform float beam;uniform vec3 lensTint;
 float noise(vec2 p){return fract(52.982*fract(dot(p,vec2(.06711,.005837))));}
 void main(){
 vec2 a=tx-.5;vec2 uv=.5+a*(.983+.038*dot(a,a));
 float z=texture2D(depth,uv).x;float d=7./(70.-z*69.9);float defocus=min(4.5,soft+log2(1.+abs(d-focus)*2.)*1.36);
 vec2 shift=a*(.0008+.0027*dot(a,a));vec3 c=textureLod(map,uv,defocus).rgb;
 c.r=textureLod(map,uv-shift,defocus).r;c.b=textureLod(map,uv+shift,defocus).b;
 vec3 g=textureLod(map,uv,4.1).rgb*.16+textureLod(map,uv,5.8).rgb*.46+textureLod(map,uv,7.2).rgb*.48;
 c+=g*bloom;
 float haze=exp(-3.4*distance(tx,vec2(.25,.96)));c+=vec3(.007,.056,.114)*haze;
 c+=lensTint*beam*(.25+exp(-length(vec2(a.x*2.3,a.y*4.5))));
 c*=1.-1.17*dot(a,a);
 c=max(c-.0019,vec3(.0));c=pow(c/(vec3(.89)+c*.68),vec3(.56));c*=vec3(.94,1.,1.07);
 c=clamp(c+.022*(noise(gl_FragCoord.xy+time)-.5),0.,1.);
 gl_FragColor=vec4(c*gain,1.);
 }`}))
function aim(c,loc,target,roll,fov){c.fov=fov;c.position.set(...loc);c.lookAt(...target);c.rotateZ(roll);c.updateProjectionMatrix()}
const grade=q.get('grade')||'B'
const digits=grade==='S'?[0,1,2]:grade==='A'?[1,1,0]:[1,1,1]
const pulse=(x,c,w)=>Math.exp(-(((x-c)/w)**2))
// Width of the luminous glass, in units of picture height. These knots
// are screen-space measurements. Dollying linearly in metres would make
// the initial pull too steep and the last part drift for too long.
const sizes=[
  [.912,.815,.755,.708,.671,.653,.639,.625,.625],
  [.718,.630,.570,.519,.482,.467,.463,.462,.461],
  [.926,.806,.699,.630,.588,.560,.542,.523,.520]
]
function fitGlass(i,u) {
 const x=scale((u-.083)/(8/6))*8,j=Math.min(7,Math.floor(x)),a=x-j
 const k=sizes[i],m=j?(k[j+1]-k[j-1])*.5:k[1]-k[0],n=j===7?0:(k[j+2]-k[j])*.5
 const target=k[j]+(k[j+1]-k[j])*a*a*(3-2*a)+a*(1-a)*(m*(1-a)-n*a)
 const axis=camera.getWorldDirection(new T.Vector3())
 const l=new T.Vector3(),r=new T.Vector3()
 for(let j=0;j<4;j++){
   camera.updateMatrixWorld(true)
   l.set(-1.24,.02,.089).project(camera);r.set(1.24,.02,.089).project(camera)
   const width=Math.abs(r.x-l.x)*.5*camera.aspect
   camera.position.addScaledVector(axis,camera.position.dot(axis)*(width/target-1))
 }
}
function take(t){
 const a=t<1.77?0:t<3.48?1:t<5.18?2:3
 const u=t-[0,1.77,3.48,5.18][a],fast=a===3
 tick.value=t
 const e=fast?Math.min(2,Math.floor((u+.0001)/.285)):0
 const rank=digits[e]
 const gold=grade==='S' && a===2
 const cue=gold?pulse(u,.394,.154)+.81*pulse(u,.832,.112)+.26*pulse(u,1.22,.21):0
 const col=fast?[0xff35ee,0x459eff,0xff7c27][rank]:[0xb7edff,0x9ad3fa,0xbfeaff][a]
 lensFX.lensTint.value.set(col).lerp(new T.Color(0xff973f),Math.min(1,cue*1.6))
 // The end of each zoom coasts at just a fraction of its take-off speed.
 // The inner deck and outer TV move at different optical rates.
 const v=scale(u/[1.67,1.62,1.63,1][a])
 let out=1-Math.pow(1-v,[3.2,3.8,4.15,1][a])
 const f=.52*out+.48*ease(-.04,1.63,u)
 if(!fast)turntable.render(t,a,f,out,u,texRT,gold)
 activeMat.uniforms.screenMap.value=fast?pics[rank]:texRT.texture
 studio.rotation.set(0,0,0);shelves.visible=a===1||a===2;cables.visible=a===2;front.visible=a===2
 lamps[0].material.opacity=.5*ease(.02,.079,t);lamps[1].material.opacity=.5*ease(.06,.16,t)
 if(a===0)aim(camera,[1.99-.67*out,1.13-.63*f,3.17+2.61*out],[-.02-.04*f,.03-f*.22,0],.097-.057*f,36)
 if(a===1)aim(camera,[-2.41-1.85*out,.64-1.01*f,2.53+2.44*out],[.04+.222*f,.088*f,.1],-.083+.084*f,36)
 if(a===2)aim(camera,[.87-1.26*f,-.54+.71*f,2.70+3.54*out],[-.04-.29*out,.13-.139*f,0],-.046+.14*f,38)
 if(!fast)fitGlass(a,u)
 if(fast){
   const k=u-e*.285, fly=1-(1-scale(k/.35))**2.15
   aim(camera,[[1.12,-1.04,.54][e]-.29*fly,-.55+.17*fly,1.71+1.93*fly],[.11,-.03,.12],[.17,-.25,.115][e]-.106*fly,61)
   lensFX.soft.value=1.72+1.61*Math.exp(-k*13)+.31*Math.sin(k*21)
   lensFX.beam.value=.013+1.09*Math.exp(-k*22)
   lensFX.bloom.value=.62-.37*fly
   lensFX.gain.value=(1-.19*fly)*(1-.994*ease(.786,.853,u))
 }else{
   const end=[1.716,1.66,1.666][a]
   lensFX.gain.value=ease(0,.133,u)*(1-.994*ease(end-.113,end+.012,u))
   lensFX.soft.value=1.76*(1-ease(.03,.187,u))+.42*cue
   lensFX.beam.value=.19*Math.exp(-u*9)+.094*cue
   lensFX.bloom.value=.116+.22*Math.exp(-u*7)+.34*cue
 }
 power.value=fast?1.22:a===0?ease(.045,.161,t):1+.31*cue
 lensFX.focus.value=camera.position.distanceTo(new T.Vector3(0,.05,.21))
 crtLight.color.copy(lensFX.lensTint.value);crtLight.intensity=(.76+cue*2.17)*power.value
 fogB.material.opacity=.08+.018*Math.cos(t*3)
 cloud.position.y=t*.067;cloud.position.x=Math.sin(t*.465)*.43
 gl.setRenderTarget(sceneRT);gl.render(stage,camera);gl.setRenderTarget(null);gl.render(pass,ortho)
}
window.take=take;take(Number(q.get('t'))||.88);window.ready=true
