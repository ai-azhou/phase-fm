import * as T from 'three'
import {Kit, PI, TAU, sharedGLSL, uniform, ease, palette as C} from './core.js'

const shellColors = [0x286de6,0xfa631f,0xe12240,0xffb816,0xd5d5d9,0x93d5ec]
const faceColors = [0x163678,0x0aa281,0xd1ced0,0x298fdf,0xc7c7ca,0x303345]
const steel=0x949cad, ink=0x171b2b, trim=0x444957, chrome=0xd9e4e9
const identity=new T.Matrix4()

function orbSurface(uniforms) {
  return new T.ShaderMaterial({
    uniforms,
    vertexShader:`
      attribute vec4 paint;
      attribute float light;
      varying vec4 vPaint;
      varying vec3 vN,vP,vLocal;
      varying float vLight;
      void main(){
        vPaint=paint;vLight=light;vLocal=position;
        vN=normalize(mat3(modelMatrix)*normal);
        vec4 p=modelMatrix*vec4(position,1.);
        vP=p.xyz; gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      ${sharedGLSL}
      uniform float uIcon;
      varying vec4 vPaint;
      varying vec3 vN,vP,vLocal;
      varying float vLight;
      float shine(vec3 r,vec3 d,float k){return pow(max(0.,dot(r,normalize(d))),k);}
      float box(vec2 z,vec2 b,float w){
        vec2 o=abs(z)-b;
        return 1.-smoothstep(-w,w,max(o.x,o.y));
      }
      void main(){
        vec3 n=normalize(vN);
        vec3 e=normalize(cameraPosition-vP);
        vec3 r=reflect(-e,n);
        vec3 base=vPaint.rgb;
        float gloss=vPaint.w;
        float edge=pow(1.-clamp(dot(e,n),0.,1.),2.65);
        float diffuse=dot(n,normalize(vec3(-.81,.85,1.32)));
        float facing=dot(n,e);
        float arc=dot(r,normalize(vec3(-.18,.94,.49)));
        float envLine=pow(max(0.,arc),38.)*.33;
        envLine+=pow(max(0.,dot(r,normalize(vec3(.714,.78,-.29)))),89.)*.51;
        float fleck=fract(sin(dot(floor(vLocal*167.),vec3(11.33,61.07,2.53)))*17459.6);
        float tangent=abs(dot(normalize(vLocal),n));
        float seam=smoothstep(.23,.83,tangent);
        float sky=smoothstep(-.58,.99,n.y);
        float fill=max(0.,dot(n,normalize(vec3(1.21,-.28,.43))));
        float blue=max(0.,dot(n,normalize(vec3(-.47,-.78,-.66))));
        vec3 c=base*(.39+.219*sky+.366*max(0.,diffuse)+.23*fill);
        c*=.97+.039*fleck;
        c*=.87+.13*seam;
        c+=vec3(.85,.886,1.)*envLine*gloss;
        c+=vec3(.16,.241,.431)*pow(max(0.,r.y),6.)*gloss;
        c+=base*vec3(.068,.035,.014)*smoothstep(.52,.85,-n.y);
        c+=vec3(.046,.079,.18)*blue;
        c+=vec3(.083,.118,.167)*gloss*sky;
        c+=vec3(.17,.192,.271)*edge;
        c+=vec3(.63,.76,1.)*shine(n,vec3(-.52,.78,-.48),7.)*.39;
        c+=vec3(.29,.35,.43)*gloss*shine(r,vec3(.41,.87,-1.03),17.);
        float spec=shine(r,vec3(-.61,1.05,.74),5.+22.*gloss);
        spec+=.44*shine(r,vec3(1.22,.17,1.07),34.);
        spec+=.84*shine(r,vec3(-.76,.28,-1.16),26.);
        c+=vec3(.9,.93,1.)*spec*gloss*.54;
        c+=vec3(.97,.98,1.)*gloss*gloss*box(r.xy-vec2(-.29,.61),vec2(.29,.035),.064)*max(0.,r.z);
        c+=vec3(.98,.92,.81)*gloss*gloss*box(r.xy-vec2(.62,.28),vec2(.065,.27),.054)*max(0.,r.z)*.66;
        c+=vec3(.64,.78,1.)*gloss*gloss*box(r.xy-vec2(-.55,-.53),vec2(.072,.087),.085)*max(0.,r.z)*.6;
        float faceLight=1.-smoothstep(.045,.91,1.-dot(e,n));
        c+=base*.061*faceLight;
        // Film-style highlight rolloff preserves the enamel on the silver variant.
        c=mix(c,.809+.19*(1.-exp(-max(c-.809,vec3(0.))*4.3)),step(.809,c));
        float power=mix(.64+.36*uPower,1.,uIcon);
        c*=power;
        c+=vec3(.11,.24,.35)*uBurst*edge*(1.-uIcon);
        if(vLight>.5)c=mix(base,vec3(1.28),.37);
        gl_FragColor=vec4(encodeScene(c),1.);
        #include <colorspace_fragment>
      }`
  })
}

function sector(k,c,gloss,r,theta0,theta1,phi=0,span=TAU,n=48,m=12) {
  const geo=new T.SphereGeometry(r,n,m,phi,span,theta0,theta1-theta0)
  return k.piece(geo,new T.Matrix4().makeRotationX(PI*.5),c,gloss)
}
function radial(k,angle,latitude,radius=1) {
  return k.at(0,0,0,0,angle).at(0,0,0,latitude).at(0,0,radius)
}

// Project a bevelled inset polygon onto the spherical shell. Subdivision is radial,
// so broad panels follow the surface just as accurately as the fine engraved arrows.
function shellPlate(k,xy,height,c,gloss=.45,emissive=0) {
  let cx=0,cy=0,area=0
  for(let j=0;j<xy.length;j++){
    const [x,y]=xy[j], [u,v]=xy[(j+1)%xy.length]
    area+=x*v-u*y;cx+=x;cy+=y
  }
  cx/=xy.length;cy/=xy.length
  if(area<0)xy=xy.slice().reverse()
  const edge=[]
  for(let j=0;j<xy.length;j++){
    const [x,y]=xy[j],[u,v]=xy[(j+1)%xy.length]
    const steps=Math.max(2,Math.ceil(Math.hypot(u-x,v-y)/.06))
    for(let m=0;m<steps;m++)edge.push([x+(u-x)*m/steps,y+(v-y)*m/steps])
  }
  const indices=[], verts=[], len=edge.length
  const steps=8
  for(let j=0;j<=steps+2;j++) {
    const q=j===0?1:j===1?.999:.96*(steps+2-j)/steps
    const r=j===0?height-.016:j===1?height-.006:height
    for(let i=0;i<len;i++){
      const x=cx+(edge[i][0]-cx)*q,y=cy+(edge[i][1]-cy)*q
      verts.push(x*r,y*r,r*Math.sqrt(1-x*x-y*y))
      if(j>0) {
        const a=(j-1)*len+i, b=(j-1)*len+(i+1)%len
        indices.push(a,b,a+len,b,b+len,a+len)
      }
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(verts,3))
  geo.setIndex(indices);geo.computeVertexNormals()
  k.piece(geo,identity,c,gloss,emissive)
}

function screws(k,r,z,count,angle=0) {
  for(let j=0;j<count;j++){
    const a=k.at(0,0,0,0,j*TAU/count+angle)
    a.disc(0,r,z,.019,.017,trim,.75,0,10)
    a.box(0,r,z+.011,.019,.004,.006,ink,0,.24)
  }
}
function buildCabinet(k,index) {
  const circular=index===0||index===1||index===5
  const c=shellColors[index]
  // Inner isolator and segmented, enamelled housing.
  sector(k,ink,.23,.991,0,PI,0,TAU,64,36)
  const offset=circular?PI/2:PI/6
  for(let j=0;j<3;j++) {
    const p=offset+j*TAU/3
    sector(k,c,.282,1,circular?.62:.003,1.596,p+.006,TAU/3-.012,26,20)
    sector(k,c,.36,1.003,1.607,2.607,p+.006,TAU/3-.012,28,15)
    for(let i=0;i<5;i++){
      const vent=radial(k,p+PI+.204+i*.054,1.814)
      vent.box(0,0,0,.17,.022,.016,trim,.004,.52)
    }
    for(let q=0;q<2;q++) {
      const tab=radial(k,p+PI+(q===0?.065:-.065),1.173,1.)
      tab.box(0,0,.002,.102,.018,.012,steel,.004,.58)
      tab.disc(.11,.001,.004,.013,.016,trim,.43,0,8)
    }
    const bevel=radial(k,p+PI,1.392,1.001)
    bevel.box(0,0,0,.078,.023,.013,trim,.003,.65)
    const lock=radial(k,p+PI,1.487,1.005)
    lock.box(0,0,.011,.139,.109,.031,steel,.019,.71)
    lock.box(.005,0,.026,.082,.046,.014,trim,.004,.4)
    lock.disc(-.046,0,.027,.016,.014,ink,.52,0,10)
  }
  const back=k.at(0,0,0,PI)
  sector(back,steel,.78,1.005,.455,.541)
  sector(back,trim,.54,1.007,.302,.462)
  sector(back,ink,.44,1.012,0,.295)
  back.ring(0,0,.953,.316,.024,steel,.84,0,44)
  for(let i=0;i<6;i++){
    const p=back.at(0,0,.983,0,i*PI/3)
    p.box(0,.179,.009,.052,.132,.017,C.grey,.008,.67)
  }
  screws(back,.368,.941,6)
}

function sapphire(k) {
  sector(k,chrome,.78,1.004,.521,.621)
  sector(k,trim,.68,1.02,.452,.525)
  sector(k,0x101c35,.92,1.018,0,.455)
  k.ring(0,0,.908,.466,.016,ink,.71,0,56)
  for(let j=0;j<3;j++) {
    const a=k.at(0,0,0,0,j*TAU/3)
    shellPlate(a,[[-.148,-.442],[.148,-.442],[.035,-.693],[-.035,-.693]],1.036,trim,.83)
    shellPlate(a,[[-.067,-.49],[.067,-.49],[.052,-.515],[-.052,-.515]],1.042,ink,.38)
    sector(a,0x20ace7,.69,1.036,.414,.441,PI/2-.511,1.022,18,3)
  }
  for(let j=0;j<12;j++) {
    const point=radial(k,TAU*j/12,.369,1.021)
    point.box(0,0,.002,.045,.009,.014,0x5e7890,.003,.84)
  }
  const triangle=[[-.247,-.132],[-.026,.254],[.021,.254],[.247,-.132],[.224,-.177],[-.227,-.177]]
  shellPlate(k,triangle,1.041,0x0b1120,.86)
  shellPlate(k,triangle.map(([x,y])=>[x*.673,y*.673]),1.064,0xf7ffff,.76,1)
  for(let j=0;j<8;j++) {
    const s=radial(k,j*PI/4,1.289,.901)
    s.disc(0,0,.101,.159,.069,0x2040a0,.57,0,24,.17)
    s.disc(0,0,.176,.052,.172,0x234fd8,.55,0,24,.165)
    s.disc(0,0,.256,.051,.029,0x335be3,.58,0,16)
  }
}
function dome(k,index) {
  const face=faceColors[index]
  sector(k,trim,.58,1.012,.56,.625)
  sector(k,ink,.51,1.023,.496,.567)
  sector(k,face,.62,1.045,0,.548,0,TAU,64,20)
  for(let j=0;j<3;j++) {
    const a=k.at(0,0,0,0,j*TAU/3)
    a.disc(0,.162,1.032,.081,.032,ink,.59,0,26)
    a.disc(0,.162,1.054,.049,.021,0xfff1d7,.35,1,24)
    const p=radial(k,j*TAU/3-PI*.5,2.147)
    p.disc(0,0,.029,.111,.069,trim,.68,0,18)
    p.disc(0,0,.091,.052,.112,shellColors[index],.51,0,18,.082)
  }
  shellPlate(k,[[0,.209],[.19,-.113],[-.19,-.113]],1.051,ink,.43)
  k.box(0,.047,1.056,.181,.018,.009,steel,0,.76)
  screws(k,.469,.932,6,PI*.5)
  // Enamel logo immediately below the three indicators.
  for(let j=0;j<3;j++){
    const logo=k.at(0,-.261,1.009,0,.138,.267)
    logo.box((j-1)*.016,.034*(j-1),.009,.104,.022,.011,chrome,.003,.65)
  }
  for(let j=0;j<11;j++) {
    const n=radial(k,(j-5)*.032-PI/2,.674,1.002)
    n.box(0,0,0,.026,.018,.009,trim,0,.42)
  }
}

function triad(k,index) {
  const front=faceColors[index], blue=index===3
  const base=[[-.071,.747],[.071,.747],[.694,-.331],[.648,-.455],[-.648,-.455],[-.694,-.331]]
  shellPlate(k,base,1.014,0x171b2a,.58)
  shellPlate(k,base.map(([x,y])=>[x*.947,y*.947]),1.024,0x212438,.38)
  for(let j=0;j<3;j++) {
    const q=k.at(0,0,0,0,j*TAU/3)
    const blade=[[-.447,-.341],[-.134,-.341],[-.039,-.199],[-.086,-.08],[-.267,.053],[-.426,-.027],[-.546,-.246]]
    shellPlate(q,blade,1.052,front,.59)
    shellPlate(q,[[-.375,-.184],[-.221,-.226],[-.28,-.076]],1.066,blue?chrome:0x373847,.78)
    q.disc(0,.728,.711,.017,.025,steel,.81,0,10)
    const l=radial(k,j*TAU/3-PI/2,1.285,1.008)
    l.box(0,0,0,.143,.162,.031,ink,.01,.54)
    l.box(-.043,0,.011,.083,.19,.029,trim,.016,.6)
    l.box(-.045,0,.031,.021,.066,.013,chrome,0,.73)
    const hinge=radial(k,j*TAU/3+PI/2,.984,1.002)
    hinge.box(0,0,0,.155,.024,.012,0x646772,.003,.44)
    for (const s of [-1,1])hinge.disc(.042,.051*s,.002,.013,.014,trim,.6,0,10)
    const port=radial(k,j*TAU/3+PI/2,1.618,.986)
    port.disc(0,0,.005,.178,.046,trim,.67,0,26)
    port.disc(0,0,.041,.151,.043,steel,.69,0,26)
    port.disc(0,0,.068,.094,.028,ink,.53,0,20)
    port.disc(0,0,.087,.071,.026,0xdde5ec,.69,0,16)
  }
  const rotor=[[-.043,.201],[.041,.201],[.078,.058],[.196,-.085],[.169,-.14],[0,-.099],[-.169,-.14],[-.196,-.085],[-.078,.058]]
  shellPlate(k,rotor,1.063,index===2?0xe73344:blue?0xc6d1e2:trim,.76)
  k.disc(0,0,1.064,.043,.028,chrome,.8,0,12)
  k.disc(0,0,1.084,.018,.012,ink,.6,0,10)
}
function buildOrb(index,material) {
  const k=new Kit()
  buildCabinet(k,index)
  if(index===0)sapphire(k)
  else if(index===1||index===5)dome(k,index)
  else triad(k,index)
  return k.finish(material)
}

export function createOrbSet(renderer,u) {
  const icon=uniform(0)
  const material=orbSurface({...u,uIcon:icon})
  const set=new T.Group(), cache=[], icons=[]
  function ensure(index) {
    if(!cache[index]){
      cache[index]=buildOrb(index,material)
      set.add(cache[index])
    }
    return cache[index]
  }
  function pose(variant,t) {
    const i=Math.min(5,Math.max(0,Math.floor(variant||0)))
    const active=ensure(i)
    for(const group of cache)if(group)group.visible=group===active
    const tri=i>=2&&i<=4
    active.position.set(0,1.375+.023*Math.sin(t*2.06+i*.33),.022)
    const phase=.71*i+t*.868
    const speed=(1-ease(.425,1.346,t))*3.25
    active.rotation.set((tri?.049:.004)+.052*Math.sin(phase),(tri?.311:.036)+.122*Math.sin(phase*.73)+speed,(tri?-.235:.017)+.091*Math.sin(phase)*.63+speed*.115,'YXZ')
    active.scale.setScalar(.427)
  }
  function orbIcon(variant) {
    const i=Math.min(5,Math.max(0,Math.floor(variant||0)))
    if(icons[i])return icons[i]
    const item=ensure(i).clone()
    item.visible=true;item.position.set(0,0,0);item.scale.setScalar(1)
    item.rotation.set(-.425,.566,-.223,'YXZ')
    const view=new T.Scene(), camera=new T.PerspectiveCamera(29,1,.1,15)
    camera.position.z=4.54;view.add(item)
    const size=384
    const target=new T.WebGLRenderTarget(size,size,{samples:4,colorSpace:T.SRGBColorSpace})
    const previous=renderer.getRenderTarget(), background=renderer.getClearColor(new T.Color()), alpha=renderer.getClearAlpha()
    const data=new Uint8Array(size*size*4)
    try {
      icon.value=1
      renderer.setClearColor(0,0)
      renderer.setRenderTarget(target);renderer.render(view,camera)
      renderer.readRenderTargetPixels(target,0,0,size,size,data)
    } finally {
      renderer.setRenderTarget(previous)
      renderer.setClearColor(background,alpha)
      icon.value=0;target.dispose()
    }
    const canvas=document.createElement('canvas');canvas.width=canvas.height=size
    const ctx=canvas.getContext('2d')
    const result=ctx.createImageData(size,size)
    for(let y=0;y<size;y++)result.data.set(data.subarray((size-1-y)*size*4,(size-y)*size*4),y*size*4)
    ctx.putImageData(result,0,0)
    return icons[i]=canvas.toDataURL('image/png')
  }
  return {set,pose,orbIcon,material}
}
