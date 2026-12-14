import * as T from 'three'
import { TAU, random, sharedGLSL, uniform } from './core.js'

export const gradeLetters = [
  [[40,78,351,78,423,95,461,139,461,218,429,248,466,280,466,353,442,389,407,410,42,410,42,331,67,331,67,157,40,157],
   [199,149,199,207,304,207,316,195,316,162,306,149],[199,274,199,335,311,335,322,321,322,287,309,274]],
  [[29,410,144,79,362,79,488,410,338,410,322,363,190,363,175,410],[224,276,290,276,260,167]],
  [[52,237,52,128,96,82,410,82,455,122,455,184,307,184,307,151,205,151,205,205,411,205,460,241,460,360,419,407,101,407,51,365,51,304,204,304,204,339,307,339,307,278,98,278]]
]
function ctxTools(c) {
  function poly(points,fill,stroke,width=1) {
    c.beginPath()
    c.moveTo(points[0],points[1])
    for(let j=2;j<points.length;j+=2) c.lineTo(points[j],points[j+1])
    c.closePath()
    if(fill){c.fillStyle=fill; c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  function circle(x,y,r,fill,stroke,w=1) {
    c.beginPath(); c.arc(x,y,r,0,TAU)
    if(fill){c.fillStyle=fill;c.fill()}
    if(stroke){c.strokeStyle=stroke;c.lineWidth=w;c.stroke()}
  }
  function rect(x,y,w,h,color) {c.fillStyle=color;c.fillRect(x,y,w,h)}
  function gradient(stops,x0=0,y0=0,x1=0,y1=512) {
    const g=c.createLinearGradient(x0,y0,x1,y1)
    stops.forEach((color,i)=>g.addColorStop(i/(stops.length-1),color));return g
  }
  function line(a,b,col,w) { c.strokeStyle=col;c.lineWidth=w;c.beginPath();c.moveTo(...a);c.lineTo(...b);c.stroke() }
  function label(text,x,y,size,col,w=470,align='center') {
    c.textAlign=align;c.font='1000 '+size+'px "Arial Black", "PingFang SC", sans-serif'
    c.fillStyle=col;c.fillText(text,x,y,w)
    c.lineWidth=Math.max(1,size*.032);c.strokeStyle=col;c.strokeText(text,x,y,w)
  }
  return {poly,circle,rect,gradient,line,label}
}
export function drawGrade(c,i) {
  const {gradient}=ctxTools(c)
  const shapes=gradeLetters[i]
  function render(fill,y,stroke,width=1) {
    c.beginPath()
    shapes.forEach(p=>{
      c.moveTo(p[0],p[1]+y)
      for(let k=2;k<p.length;k+=2)c.lineTo(p[k],p[k+1]+y)
      c.closePath()
    })
    c.fillStyle=fill;c.fill('evenodd')
    if(stroke){c.strokeStyle=stroke;c.lineWidth=width;c.stroke()}
  }
  const bottoms=['#03206d','#520185','#b53500'], sides=['#2d64cc','#c013f0','#ff9718']
  const fronts=[['#c1fcff','#81e5ff','#66c9ff','#325ded'],['#ffdbff','#ff9eff','#f566ff','#ab1bff'],['#fffebb','#fff156','#ffbe22','#ff7714']]
  c.save();c.lineJoin='round';c.translate(0,-6)
  render(bottoms[i],48,bottoms[i],13)
  for(let j=48;j>=0;j-=3) render(gradient([sides[i],bottoms[i]],0,288,0,456),j)
  render(fronts[i][3],10,sides[i],7)
  render(gradient(fronts[i],0,80,0,411),0,gradient(['#fff',fronts[i][1],fronts[i][3]],0,85,0,386),7)
  c.restore()
}

// Broadcast ident for the two wall screens. The geometry is drawn here so it can
// repeat cleanly on both the large banners and the palm-sized side monitors.
function emblem(c,rank) {
  const {rect,poly,circle,gradient,line,label}=ctxTools(c)
  const cool=rank===2, bright=cool?'#71deff':'#fa82ab', face=cool?'#3150ab':'#b02650'
  const base=cool?'#101b48':'#4f162f', light=cool?'#fbd999':'#ffe7b9'
  rect(0,0,512,512,gradient([base,face,base],12,0,490,499))
  for(let j=-4;j<20;j++) {
    line([j*50,0],[j*50-170,512],'#e1efff12',18)
    line([0,j*32],[512,j*32],'#edfbff12',2)
  }
  circle(256,234,191,null,'#e6eeff2a',3)
  circle(256,234,183,null,'#e6eeff2a',1)
  for(let s of [1,-1]){
    c.save();c.translate(256,0);c.scale(s,1)
    for(let k=0;k<4;k++){
      let y=173+42*k
      poly([73,y,212-15*k,y-65,182-15*k,y+7,90,y+68],k%2?'#b4c4df':'#8390b2','#101c36',8)
    }
    c.restore()
  }
  const shield=[256,38,387,135,403,276,320,383,256,405,190,383,109,276,125,135]
  poly(shield,gradient(['#eeeeff','#63708c','#363450'],0,34,295,387),'#0a1430',14)
  poly([256,62,370,149,378,275,309,357,256,379,200,357,133,275,142,149],base,light,4)
  circle(256,226,111,face,'#111730',9)
  for(let j=0;j<5;j++) circle(256,226,106-9*j,null,'#cce0ff47',3)
  if(cool) {
    const points=[256,104,355,166,355,277,256,344,157,277,157,166]
    poly(points,gradient([bright,face,'#241946'],5,75,211,351),light,7)
    poly([256,224,355,166,355,277,256,344],base,light,4)
    poly([157,166,256,224,256,344,157,277],'#282b84',light,4)
    poly([289,126,213,213,247,213,216,286,304,186,264,186],'#fbf3e8','#101c48',6)
  } else {
    for(let s of [1,-1]) {
      c.save(); c.translate(256,0); c.scale(s,1)
      poly([0,153,117,86,91,180,130,226,67,316,0,337],face,'#261833',7)
      poly([13,207,84,195,54,231,35,233],light,'#221733',8)
      poly([68,276,23,254,48,306],light,'#231932',6)
      c.restore()
    }
    poly([256,120,275,155,256,215,237,155],light,'#2f1830',6)
    poly([218,249,256,241,294,249,256,311],base)
  }
  rect(0,426,512,86,'#dae4f5')
  rect(0,486,512,26,base)
  label(cool?'•  PHASE  /  NO. 01  •':'•  PHASE  /  NO. 07  •',256,473,37,face)
  label('P H A S E    F M      /     S T E R E O',256,508,16,'#badaff')
}

function graphic(c,i) {
  const {rect,poly,circle,gradient,line,label}=ctxTools(c)
  const colors=['#fd7a22','#fc304b','#53c9fb','#fabb30','#ecf4f3','#535ee2']
  const n=i%6, fg=colors[n], bg=colors[(n+3)%6]
  if(i===6){
    rect(0,0,512,512,'#ece8c6')
    c.save(); c.translate(255,253); c.rotate(.2)
    rect(-150,-163,300,326,'#1e222e')
    rect(-140,-154,280,282,'#ece7ce')
    rect(-105,-118,210,156,'#14bdae')
    for(let j=-84;j<100;j+=22) rect(j,73,13,15,'#252644')
    c.restore()
    label('ON  AIR',255,462,62,'#342848')
  } else if (i===7){
    for(let j=0;j<7;j++)rect(j*74,0,75,368,['#fffdb8','#76caeb','#85e4cf','#64cb3d','#bb29ff','#fb3725','#130a85'][j])
    rect(0,368,512,144,'#15163c')
    label('FM • 10',250,468,78,'#f5eefe')
  } else if(i===14) {
    rect(0,0,512,512,'#1c2132')
    for(let k=-2;k<11;k++) poly([k*70,0,k*70+36,0,k*70+153,512,k*70+117,512],'#eb9824')
    rect(138,65,236,382,'#12152d')
    label('⚡',257,347,238,'#ffbf25')
  } else if(i===15) {
    rect(0,0,512,512,'#1e2a45')
    for(let j=0;j<=24;j++) {
      rect(0,j*22,512,3,'#667088')
      rect(j*22,0,3,512,'#76819b')
    }
  } else if(i===3) {
    rect(0,0,512,512,'#ccbdce')
    for(let j=0;j<4;j++)rect(0,86+102*j,512,40,'#27219d')
    c.save();c.translate(256,240);c.rotate(-.28)
    rect(-170,-76,340,165,'#091227')
    label('PHASE',0,46,115,'#fffba7',338);c.restore()
    label('98.6 FM',256,447,57,'#12192d')
  } else {
    rect(0,0,512,512,gradient([bg,fg],40,1,430,492))
    for(let j=0;j<7;j++) poly([0,65*j,512,65*j-108,512,65*j-92,0,65*j+16],'#ffffff6a')
    c.save();c.translate(260,236);c.rotate((n-2.5)*.18)
    const g=c.createRadialGradient(-72,-94,6,-22,-25,208)
    g.addColorStop(0,'#ffffff');g.addColorStop(.24,fg);g.addColorStop(.65,fg);g.addColorStop(1,'#151331')
    circle(0,0,172,g,'#232338',8)
    circle(24,-31,98,'#1a1f38','#bdc9cd',7)
    circle(24,-31,71,gradient(['#206a82','#112742'],0,-102,0,45),'#151029',9)
    for(let j=0;j<3;j++)circle(24+35*Math.sin(TAU*j/3),-31-35*Math.cos(TAU*j/3),11,'#dbffff')
    circle(-68,-103,14,'#ffffff96')
    c.restore()
    rect(0,433,512,79,'#10152d')
    label('S O U N D   C O R E    '+(n+1),256,486,36,'#e5f6ff')
  }
}
export function broadcastAtlas() {
  const root=document.createElement('canvas')
  root.width=root.height=2048
  const c=root.getContext('2d')
  const rng=random(4790)
  for(let i=0;i<16;i++) {
    c.save();c.translate((i%4)*512,Math.floor(i/4)*512)
    c.beginPath(); c.rect(0,0,512,512); c.clip()
    if(i<3) drawGrade(c,i)
    else if(i===4||i===5) emblem(c,i-3)
    else graphic(c,i)
    if(i>=3) for(let j=0;j<1700;j++) {
      c.fillStyle=(j%2?'#00205718':'#fffcf517')
      c.fillRect(Math.floor(rng()*512),Math.floor(rng()*512),1+rng()*3,2)
    }
    c.restore()
  }
  const tex=new T.CanvasTexture(root)
  tex.colorSpace=T.NoColorSpace; tex.anisotropy=4
  return tex
}

export function screens(uniforms,atlas) {
  return new T.ShaderMaterial({
    uniforms:{...uniforms,uAtlas:uniform(atlas)},
    vertexShader:`
      attribute vec4 cell;
      varying vec4 vCell;
      varying vec2 vUv;
      varying vec3 vN,vP;
      void main(){
        vec4 p=modelMatrix*vec4(position,1.);
        vP=p.xyz; vN=normalize(mat3(modelMatrix)*normal);
        gl_Position=projectionMatrix*viewMatrix*p;
        vUv=uv; vCell=cell;
      }
    `,
    fragmentShader:`
      ${sharedGLSL}
      uniform sampler2D uAtlas;
      uniform vec4 uCodes[10];
      uniform float uGrade,uDisplay,uPerformer,uProp,uVariant;
      uniform vec4 uCrop;
      uniform sampler2D uArt;
      varying vec4 vCell;
      varying vec2 vUv;
      varying vec3 vN,vP;
      vec4 tile(vec2 uv,float id){
        vec2 base=vec2(mod(id,4.),3.-floor(id*.25));
        vec2 p=clamp(uv,.007,.993)*.986+.007;
        return textureGrad(uAtlas,(base+p)*.25,dFdx(vUv)*.25,dFdy(vUv)*.25);
      }
      vec3 tube(float grade) {
        return grade<.5?vec3(.15,.5,1.):grade<1.5?vec3(.85,.04,1.):vec3(1.,.33,.015);
      }
      vec3 channel(vec2 uv,float mirror) {
        float blue=1.-step(.5,uGrade)+step(1.5,uGrade);
        vec3 accent=mix(vec3(.96,.158,.396),vec3(.157,.378,.94),blue);
        vec3 shadow=mix(vec3(.129,.023,.124),vec3(.045,.092,.252),blue);
        vec3 paper=mix(vec3(1.,.67,.811),vec3(.701,.85,1.),blue);
        if(uGrade<.5){accent=vec3(.05,.642,.83);paper=vec3(.57,.958,1.);}
        float x=mix(uv.x,1.-uv.x,mirror);
        float sweep=sin(uTime*.824)*.039;
        float zoom=1.+.073*sin(uTime*.753);
        vec2 pos=vec2((x-.529-sweep)*1.54/uCrop.w,.626-uv.y)*clamp(uCrop.z*3.69,.24,.561)*zoom+uCrop.xy;
        vec4 art=texture2D(uArt,clamp(pos,.001,.999));
        art*=step(.0,min(pos.x,pos.y))*step(max(pos.x,pos.y),1.);
        float grey=dot(art.rgb/max(.001,art.a),vec3(.3,.55,.15));
        float tone=.25*step(.14,grey)+.4*step(.43,grey)+.35*step(.778,grey);
        vec3 poster=mix(shadow,paper,tone);
        vec3 bg=mix(accent,shadow,.276+.247*uv.y);
        float cut=fract((x-uv.y*.29)*8.);
        bg+=.065*step(.69,cut);

        vec4 letter=tile(vec2(x,uv.y),uGrade);
        bg=mix(bg,letter.rgb,letter.a*.45);
        vec3 c=mix(bg,poster,art.a*uPerformer);
        c+=.051*paper*step(.82,fract(uv.y*37.));
        return c;
      }
      float rnd(float i) {return fract(sin(i*479.21+72.7)*1982.32);}
      void main() {
        vec2 p=vUv-.5;
        float kind=floor(vCell.x+.5), frame=floor(vCell.y+.5), gain=vCell.z, seed=vCell.w;
        vec3 color=vec3(0.);
        if(kind<.5) {
          color=tile(vUv,frame).rgb*gain*(.25+.75*uPower);
        } else if(kind>2.5&&kind<3.5) {

          color=tile(vUv,uGrade<.5?5.:3.+uGrade).rgb;
          if(uGrade<.5)color=vec3(color.r*.731,color.g*1.47,color.b);
          float posterFade=.98*smoothstep(-.898,-.501,sin(uTime*.854+.27*frame));
          vec3 panel=channel(vUv,step(4.5,frame));
          if(vUv.y>.167)color=mix(color,panel,posterFade*uPerformer*uDisplay);
          color*=.7+.27*vUv.y+.12*cos(p.x*6.);
          color*=.042+.865*uDisplay;
          color*=.964+.036*sin(vUv.y*534.);
          color+=vec3(.045,.044,.085)+(.125+.085*uBurst)*max(0.,1.-length(p*1.7))*uTint*uPower;
        } else {
          vec2 d=abs(p)-vec2(.395);
          if(length(max(d,0.))>.104) discard;
          float r=dot(p,p);
          vec2 uv=.5+p*(.969+.145*r);
          float band=fract(uTime*.37+seed*1.41);
          float roll=fract(uTime*.043+seed*.17);
          float activity=smoothstep(.496,.5,abs(band-.5));
          uv.x+=activity*.025*cos(uv.y*125.);
          if(kind>1.5&&kind<2.5) {
            vec4 code=vec4(uGrade,uPower,uBurst,0.);
            if(frame<9.5) code=uCodes[int(frame+.01)];
            float grade=code.x,on=code.y,spark=code.z,spin=code.w;
            vec3 hue=tube(grade);
            vec3 base=hue*(.43+.58*(1.-smoothstep(.22,.76,length(p))))*(.89+.22*p.y);
            float motion=sin(uTime*.92+seed)*.15;
            vec2 z=uv-.5; z.x*=1.204; z.y*=1.00;
            float offset=motion+seed*.19+uTime*.36;
            if(frame>7.5&&frame<8.5){
              // Lock the hero letter in its bezel after the flash. Let the
              // scan roll again when the camera leaves the tower.
              float lag=uTime-4.396;
              float roll=smoothstep(.85,1.16,lag);
              offset=mix(.033*sin(2.28*lag),.34*lag,roll);
            }
            if(frame>9.5)offset=.19*sin(uTime*2.65);
            z.x+=offset;
            vec4 letter=tile(vec2(fract(z.x+.5),z.y+.5),grade);
            color=mix(base,letter.rgb,letter.a);
            color+=vec3(.02,.032,.067)+.043*hue;
            color*=.964+spark*.42;
            if(grade>1.5) {
              color=mix(color*vec3(1.,.724,.86),color+.102*vec3(1.,1.32,.35),letter.a);
            }
            float nonsense=floor((uTime+seed*.187)*7.);
            float test=floor((1.+uCodes[8].x)*rnd(nonsense));
            vec3 ground=mix(vec3(.06,.08,.12),vec3(.97,.92,.95),step(.51,rnd(nonsense*1.8)));
            if(rnd(nonsense*.74)>.59) ground=vec3(.84,.1,.225);
            vec4 lcd=tile((uv-.5)*mix(.62,1.49,rnd(nonsense*.49))+.5,test);
            vec3 lock=mix(ground,mix(lcd.rgb,vec3(1.),step(.43,rnd(nonsense*1.29))),lcd.a);
            lock=mix(lock,vec3(.93,.91,.97),clamp(spark*.53,0.,.97));
            color=mix(lock*spin,color,on);
            color+=spark*(.26+.29*hue);
          } else {
            float id=frame;
            if(frame>7.5&&frame<13.5) id=8.+mod(floor(uTime*2.45+seed*3.),6.);
            if(frame<3.5||frame>6.5) id=mod(floor(uTime*1.1+seed*2.),4.)<.7?3.:id;
            if(frame>15.5) {
              vec4 stamp=tile(uv,uGrade);
              vec3 badge=mix(tube(uGrade)*.52,stamp.rgb,stamp.a);
              color=frame>16.5&&frame<17.5?channel(uv,1.):badge;
              color*=.908*uDisplay;
            }else if(kind<1.5 && uProp>.5 && frame>7.5 && frame<13.5){
              // The booth announces this item on its own curved monitors.
              // Until the reveal, just the station graphics are on the air.
              vec3 ident=tile(uv,3.).rgb;
              if(uPerformer>.5){
                vec2 q=(uv-.5)*vec2(1.12,-.91);
                q+=vec2(.5+.029*sin(uTime*2.66+seed),.5);
                vec4 img=texture2D(uArt,clamp(q,.001,.999));
                img*=step(.0,min(q.x,q.y))*step(max(q.x,q.y),1.);
                vec3 rows=mix(vec3(.065,.255,.548),vec3(.35,.89,.93),uv.y);
                rows*=.9+.1*step(.61,fract((uv.x+.31*uv.y+uTime*.061)*16.));
                vec3 ad=img.rgb*1.17+rows*(1.-img.a);
                color=mix(ident,ad,uDisplay*(.82+.18*smoothstep(-.9,.2,sin(uTime+seed*1.813))));
              }else{
                vec3 own=tile(uv,8.+uVariant).rgb;
                color=mix(ident,own,uDisplay*step(.7,mod(floor(uTime*1.1+seed*2.),4.)));
              }
            }else color=tile(uv,id).rgb;
            color*=mix(.035,.91,uPower);
          }
          float vign=1.-.24*smoothstep(.095,.47,r);
          color*=gain*vign;
          float beam=exp(-pow(abs(vUv.y-band)*13.,2.));
          float lines=sin(uv.y*556.);
          float aa=clamp(1.-fwidth(uv.y)*81.,0.,1.);
          color*=.975+.053*lines*aa+.049*beam;
          float edge=smoothstep(.38,.55,max(abs(p.x),abs(p.y)));
          vec3 eye=normalize(cameraPosition-vP);
          vec3 R=reflect(-eye,normalize(vN));
          float glare=pow(max(0.,dot(R,normalize(vec3(.45,.83,.26)))),7.);
          float arc=exp(-pow((vUv.y-.94+.21*p.x*p.x)*21.,2.));
          color+=vec3(.66,.77,.98)*(.1*glare+.11*arc*(.5-p.x)+.082*edge+.036)*(uPower*.68+.32);
          color*=1.-edge*.115;
        }
        gl_FragColor=vec4(encodeScene(color),0.);
        #include <colorspace_fragment>
      }`
  })
}
