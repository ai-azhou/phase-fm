import * as T from 'three'

export const PI = Math.PI, TAU = 2 * PI
export const V = (x=0,y=0,z=0) => new T.Vector3(x,y,z)
export const sat = v => Math.min(1, Math.max(0, v))
export const mix = (a,b,k) => a + (b-a)*k
export const ease = (a,b,t) => { const k=sat((t-a)/(b-a)); return k*k*(3-2*k) }
export const bell = (a,w,t) => Math.exp(-(((t-a)/w)**2))
export const expo = v => 1 - (1-sat(v))**4
export const gradeNum = grade => grade==='S' ? 2 : grade==='A' ? 1 : 0
export const tints = [0x66baff,0xf368ff,0xffb756]
export const srgb = c => new T.Color(c).convertLinearToSRGB()
export function random(seed) {
  return () => { seed = (Math.imul(seed, 1664525)+1013904223)>>>0; return seed / 4294967296 }
}
export const uniform = value => ({value})
export const palette = {
  black:0x0d1320, dark:0x151d2b, ink:0x15182a, plastic:0x252e41, casing:0x2d3647,
  trim:0x44526a, grey:0x69768d, glint:0xa3b4c9, rubber:0x0a101c, brass:0x92603c,
  amber:0xf99b39, red:0xf82b58, green:0x22f8a2, cyan:0x58d9ff, white:0xffefe4
}

// The shader uses display-referred colors for the painted scenery. Convert only once,
// before writing to the linear HDR scene buffer shared with the physically lit actors.
export const outputGLSL = `
  vec3 encodeScene(vec3 s) {
    s = max(s,vec3(0.0));
    return mix(s/12.92,pow((s+.055)/1.055,vec3(2.4)),step(.04045,s));
  }
`
export const sharedGLSL = `
  uniform float uTime, uPower, uBurst, uDark, uOrbit;
  uniform vec3 uTint;
  ${outputGLSL}
`
const metalVertex = `
  uniform float uTime;
  attribute vec4 paint;
  attribute vec2 surface;
  varying vec2 vSurface;
  attribute float light;
  varying vec4 vPaint;
  varying vec3 vNormal, vPosition;
  varying float vLight;
  void main() {
    vPaint=paint; vLight=light;vSurface=surface;
    vec4 p=modelMatrix*vec4(position,1.);
    vNormal=normalize(mat3(modelMatrix)*normal);
    if(light>4.5)p.xyz+=vNormal*.003*sin(uTime*19.45)*(.7-length(surface));
    vPosition=p.xyz;
    gl_Position=projectionMatrix*viewMatrix*p;
  }`
const metalFragment = `
  ${sharedGLSL}
  varying vec4 vPaint;
  varying vec3 vNormal, vPosition;
  varying float vLight;
  varying vec2 vSurface;
  void main() {
    vec3 n=normalize(vNormal);
    vec3 p=vPosition;
    vec3 e=normalize(cameraPosition-p);
    float g=vPaint.w;
    vec3 c=vPaint.rgb;
    float facing=abs(dot(e,n));
    vec3 r=reflect(-e,n);
    float rim=pow(1.-min(1.,facing),3.);
    vec3 key=normalize(vec3(-1.75,3.25,1.8-p.z*.75));
    vec3 bounce=normalize(vec3(-p.x*.68,2.9-p.y,-p.z-1.4));
    float kd=max(0.,dot(key,n)), fill=max(0.,dot(bounce,n));
    float floorAO=smoothstep(-.60,.72,p.y);
    float crown=smoothstep(1.2,2.9,p.y);
    float shadow=.574+.426*floorAO;
    float sweep=dot(r,normalize(vec3(.86*sin(uTime*.607),.748,.84*cos(uTime*.607))));
    float moving=pow(max(0.,sweep),39.);
    shadow*=.96+.04*sin(p.y*5.86+p.x*.74);
    vec3 tintLight=mix(vec3(.82,.82,1.),uTint,.35+.43*uBurst);
    vec3 albedo=c*(vec3(.38,.44,.59)+vec3(.46,.46,.46)*kd+.43*tintLight*fill);
    float s=pow(max(0.,dot(r,key)),24.)*.54+pow(max(0.,dot(r,bounce)),16.)*.45;
    // Two long, diffused softboxes and the elevated rim strip.
    float streak=pow(max(0.,dot(r,normalize(vec3(1.,1.9,-.2)))),8.)*.32;
    streak+=pow(max(0.,dot(r,normalize(vec3(-1.,.85,-1.2)))),28.)*.42;
    streak+=pow(clamp(abs(r.x)*.42+r.y*.68,0.,1.),9.)*.32;
    vec3 color=albedo+g*(s*vec3(.82,.86,1.)+streak*tintLight+rim*vec3(.23,.28,.39));
    color+=vec3(.008,.011,.025)+tintLight*(.053*crown+.032*g)*floorAO;
    color+=uTint*.19*uBurst*rim;
    color+=moving*vec3(.107,.153,.214)*g;
    float finish=fract(sin(dot(floor(p*178.),vec3(77.76,3.35,27.19)))*7311.09);
    color*=.973+.042*finish;
    color*=1.-.13*smoothstep(1.12,2.25,abs(p.x));
    float rear=1.-smoothstep(-3.1,-1.9,p.z);
    float bounceStrip=pow(max(0.,dot(r,normalize(vec3(-1.,.27,-.72)))),5.);
    color+=rear*vec3(.63,.64,.74)*bounceStrip*g*.65;
    color+=rear*vec3(.72,.76,.88)*g*(.25*max(0.,-r.z-.63));
    color*=1.-rear*.11;
    color*=shadow*mix(.18+.50*pow(fill,2.),1.,uPower);
    if(vLight>4.5) {
      // Radial fabric and lacquered ridges on the woofer diaphragms.
      float d=length(vSurface);
      vec2 axis=vSurface/max(.004,d);
      float spot=dot(axis,normalize(vec2(.437-.37*p.x,-1.)));
      float glint=pow(max(0.,spot),3.2)+.54*pow(max(0.,-spot),6.);
      float lip=smoothstep(.21,.71,d);
      float mid=smoothstep(.23,.61,d)*(1.-smoothstep(.59,.74,d));
      float ridges=.5+.5*sin(d*91.);
      float detail=clamp(1.-fwidth(d)*12.,0.,1.);
      float raking=.61+glint*.67;
      vec3 membrane;
      if(vLight<5.5) {
        membrane=vec3(.104,.121,.169)+vec3(.319,.326,.391)*lip*raking+vec3(.119,.098,.149)*mid*glint;
      }else if(vLight<6.5) {
        membrane=vec3(.042,.048,.082)+vec3(.075,.094,.153)*lip+vec3(.092,.097,.116)*mid*glint;
      }else {
        membrane=vec3(.048,.052,.079)+vec3(.127,.134,.19)*lip*raking;
        membrane+=vec3(.212,.222,.28)*pow(ridges,3.)*raking*detail;
        membrane+=glint*(.068+.139*mid);
      }
      color=membrane*(.123+.877*uPower)*shadow+vec3(.08,.1,.125)*moving;
    }else if(vLight>.5) {
      float pwr=.12+.88*uPower;
      if(vLight<1.5) color=c*pwr;
      else if(vLight<2.5) color=mix(vec3(.44,.46,.64),uTint,uPower)*(1.02+.6*uBurst)*pwr*c;
      else if(vLight<3.5) color=c*(.52+.53*uPower+.4*uBurst);
      else color=c*pwr*(.55+.45*step(0.,sin(uTime*8.+p.x*58.)));
    }
    gl_FragColor=vec4(encodeScene(color),0.);
    #include <colorspace_fragment>
  }`

export function metal(uniforms) {
  return new T.ShaderMaterial({vertexShader:metalVertex, fragmentShader:metalFragment, uniforms})
}

// A construction kit for batched, rigid scenery. Each node bakes local transforms
// into indexed buffers as it is assembled. A whole stack of gear is one draw call.
const I = new T.Matrix4()
function trs(x,y,z,ry=0,rz=0,rx=0) {
  return new T.Matrix4().makeRotationFromEuler(new T.Euler(rx,ry,rz,'YXZ')).setPosition(x,y,z)
}
function chamfered(w,h,d,r) {
  if (r<=0) return new T.BoxGeometry(w,h,d)
  r=Math.min(r, w*.47,h*.47,d*.47)
  const geo=new T.BoxGeometry(w,h,d,3,3,3), {position,normal}=geo.attributes
  const q=V(), n=V()
  for(let i=0;i<position.count;i++) {
    q.fromBufferAttribute(position,i)
    n.fromBufferAttribute(normal,i)
    // Corner vertices coincide on adjacent faces and carry an interpolated bevel normal.
    for(const [k,size] of [['x',w],['y',h],['z',d]]) {
      const edge=Math.abs(q[k])>size*.4, sign=Math.sign(q[k])
      q[k]=sign*(size*.5-r*(edge?.11:1))
      n[k]=edge?sign:0
    }
    const count=n.lengthSq()
    if(count>1) q.addScaledVector(n,-r*((1-1/Math.sqrt(count))-.11))
    else q.addScaledVector(n,.11*r)
    n.normalize()
    normal.setXYZ(i,n.x,n.y,n.z)
    position.setXYZ(i,q.x,q.y,q.z)
  }
  return geo
}
function buildBuffers(b, attribs) {
  const geo = new T.BufferGeometry()
  for(const [key,size] of Object.entries(attribs)) geo.setAttribute(key,new T.Float32BufferAttribute(b[key],size))
  geo.setIndex(b.index); geo.computeBoundingSphere()
  return geo
}
function appendIndices(target,geo,start) {
  if(geo.index) { const a=geo.index.array; for(let i=0;i<a.length;i++) target.push(a[i]+start) }
  else for(let i=0;i<geo.attributes.position.count;i++) target.push(i+start)
}

export class Kit {
  constructor(parent=null,matrix=I) {
    this.m=matrix
    this.root=parent ? parent.root : this
    if(!parent) {
      this.opaque={position:[],normal:[],paint:[],light:[],surface:[],index:[]}
      this.displays={position:[],normal:[],uv:[],cell:[],index:[]}
      this.glints=[]
      this.geos = new Map()
    }
  }
  at(x=0,y=0,z=0,ry=0,rz=0,rx=0) {return new Kit(this,this.m.clone().multiply(trs(x,y,z,ry,rz,rx)))}
  cache(k,fn) {
    const map=this.root.geos
    if(!map.has(k)) map.set(k,fn())
    return map.get(k)
  }
  piece(geo,mat,color=0x29344a,gloss=.36,light=0) {
    const m=this.m.clone().multiply(mat), nm=new T.Matrix3().getNormalMatrix(m)
    const b=this.root.opaque, start=b.position.length/3
    const {position,normal}=geo.attributes, p=V(), n=V(), c=srgb(color)
    for(let i=0;i<position.count;i++) {
      p.fromBufferAttribute(position,i).applyMatrix4(m)
      n.fromBufferAttribute(normal,i).applyMatrix3(nm)
      b.position.push(p.x,p.y,p.z)
      b.normal.push(n.x,n.y,n.z)
      b.paint.push(c.r,c.g,c.b,gloss)
      b.light.push(light)
      if(light>4.5)b.surface.push(position.getX(i),-position.getZ(i))
      else b.surface.push(0,0)
    }
    appendIndices(b.index,geo,start)
    return this
  }
  box(x,y,z,w,h,d,c,r=.009,g=.32,l=0) {
    return this.piece(this.cache([w,h,d,r].join(':'),()=>chamfered(w,h,d,r)),trs(x,y,z),c,g,l)
  }
  disc(x,y,z,rad,depth,c,g=.48,l=0,n=24,back=rad) {
    return this.piece(this.cache(['d',rad,back,depth,n].join(':'),()=>new T.CylinderGeometry(rad,back,depth,n)),trs(x,y,z,0,0,PI/2),c,g,l)
  }
  post(x,y,z,rad,h,c,g=.5,l=0,n=24,bottom=rad) {
    return this.piece(this.cache(['d',rad,bottom,h,n].join(':'),()=>new T.CylinderGeometry(rad,bottom,h,n)),trs(x,y,z),c,g,l)
  }
  ring(x,y,z,rad,tube,c,g=.5,l=0,n=32,k=6) {
    return this.piece(this.cache(['r',rad,tube,k,n].join(':'),()=>new T.TorusGeometry(rad,tube,k,n)),trs(x,y,z),c,g,l)
  }
  ball(x,y,z,rx,ry,rz,c,g=.58,l=0,n=16) {
    return this.piece(this.cache('b'+n,()=>new T.SphereGeometry(1,n,Math.max(6,n/2))),trs(x,y,z).scale(V(rx,ry,rz)),c,g,l)
  }
  bar(a,b,r,c,g=.48,l=0,n=8) {
    const p=V(...a), q=V(...b), dir=q.clone().sub(p)
    const m=new T.Matrix4().makeRotationFromQuaternion(new T.Quaternion().setFromUnitVectors(V(0,1,0),dir.clone().normalize()))
    m.setPosition(p.add(q).multiplyScalar(.5))
    return this.piece(this.cache('a'+n,()=>new T.CylinderGeometry(1,1,1,n,1,true)),m.scale(V(r,dir.length(),r)),c,g,l)
  }
  wire(points,r=.007,c=0x080a14,n=32,l=0) {
    const path=new T.CatmullRomCurve3(points.map(p=>V(...p)))
    return this.piece(new T.TubeGeometry(path,n,r,5,false),I,c,.36,l)
  }
  // kind 0 atlas print, 1 live CRT, 2 grade CRT, 3 rear banner, 4 transparent decal
  print(x,y,z,w,h,kind,frame,brightness=1,seed=0,curve=0) {
    const m=this.m.clone().multiply(trs(x,y,z)), nm=new T.Matrix3().getNormalMatrix(m)
    const b=this.root.displays, start=b.position.length/3
    const nx=curve?14:1, ny=curve?10:1, q=V(), normal=V()
    for(let j=0;j<=ny;j++) for(let i=0;i<=nx;i++) {
      const a=(i/nx-.5)*2, d=(j/ny-.5)*2, u=(a+1)*.5,v=(d+1)*.5
      q.set(a*w*.5*(1-curve*.28*d*d),d*h*.5*(1-curve*.28*a*a),curve*w*(1-a*a)*(1-d*d)).applyMatrix4(m)
      normal.set(curve*4*a,curve*4*d*w/h,1).normalize().applyMatrix3(nm)
      b.position.push(q.x,q.y,q.z)
      b.normal.push(normal.x,normal.y,normal.z)
      b.uv.push(u,v)
      b.cell.push(kind,frame,brightness,seed)
      if(i<nx&&j<ny) {
        const k=start+j*(nx+1)+i
        b.index.push(k,k+1,k+nx+1,k+1,k+nx+2,k+nx+1)
      }
    }
    return this
  }
  glow(x,y,z,size,color=0xffffff,power=1,kind=0) {
    this.root.glints.push({p:V(x,y,z).applyMatrix4(this.m),size,color,power,kind})
    return this
  }
  finish(material,displayMaterial,glowMaterial) {
    const o=new T.Group()
    if(this.opaque.position.length) {
      const g=buildBuffers(this.opaque,{position:3,normal:3,paint:4,light:1,surface:2})
      o.add(new T.Mesh(g,material))
    }
    if(this.displays.position.length) {
      const g=buildBuffers(this.displays,{position:3,normal:3,uv:2,cell:4})
      o.add(new T.Mesh(g,displayMaterial))
    }
    if(this.glints.length) {
      const b={position:[],uv:[],settings:[],index:[]}
      this.glints.forEach(({p,size,color,power,kind},i)=>{
        const c=srgb(color)
        for(let j=0;j<4;j++) {
          b.position.push(p.x,p.y,p.z)
          b.uv.push(j%2,Math.floor(j/2))
          b.settings.push(size,c.r*power,c.g*power,c.b*power,kind)
        }
        const k=i*4; b.index.push(k,k+1,k+2,k+1,k+3,k+2)
      })
      const g=buildBuffers({position:b.position,uv:b.uv,index:b.index},{position:3,uv:2})
      const inter=new T.InterleavedBuffer(new Float32Array(b.settings),5)
      g.setAttribute('flare',new T.InterleavedBufferAttribute(inter,4,0))
      g.setAttribute('kind',new T.InterleavedBufferAttribute(inter,1,4))
      g.boundingSphere.radius+=1
      const mesh=new T.Mesh(g,glowMaterial)
      mesh.renderOrder=3; o.add(mesh)
    }
    this.geos.forEach(g=>g.dispose());this.geos.clear()
    return o
  }
}

export function glows(uniforms) {
  return new T.ShaderMaterial({
    uniforms,transparent:true,depthWrite:false,depthTest:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      attribute vec4 flare;
      attribute float kind;
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vKind;
      void main() {
        vec4 p=modelViewMatrix*vec4(position,1.);
        p.xy+=(uv-.5)*flare.x;
        gl_Position=projectionMatrix*p;
        vUv=uv; vColor=flare.yzw; vKind=kind;
      }`,
    fragmentShader:`
      ${sharedGLSL}
      uniform vec4 uCodes[10];
      varying vec2 vUv;
      varying vec3 vColor;
      varying float vKind;
      vec3 hue(float v) {return v<.5?vec3(.11,.46,1.):v<1.5?vec3(.82,.04,1.):vec3(1.,.23,.035);}
      void main() {
        vec2 p=(vUv-.5)*2.;
        float r=length(p);
        float halo=exp(-r*r*6.)*.63+exp(-r*r*16.)*.34;
        vec3 c=vColor*uPower;
        if(vKind>.5&&vKind<1.5) c*=uTint*(1.+uBurst*1.2);
        if(vKind>1.5&&vKind<2.5) c*=uTint*uBurst;
        if(vKind>2.5&&vKind<3.5) c*=.2+.8*uPower;
        if(vKind>9.5&&vKind<19.5) {
          vec4 grade=uCodes[int(vKind-10.+.01)];
          c*=smoothstep(.22,.84,-cos(uOrbit))*mix(vec3(1.),hue(grade.x),.95)*grade.y*(.65+grade.x*.3+grade.z*1.6);
        }
        if(vKind>19.5) c*=uTint*(.48+uBurst);
        if(vKind<9.5||vKind>19.5)c*=smoothstep(-.21,.40,cos(uOrbit));
        gl_FragColor=vec4(c*halo,1.);
        #include <colorspace_fragment>
      }`
  })
}
