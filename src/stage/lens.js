import * as T from 'three'
import { PI, random, uniform, sharedGLSL } from './core.js'

const quadVertex=`
  varying vec2 vUv;
  void main() {
    vUv=uv;
    gl_Position=vec4(position.xy,1.,1.);
  }`

export function surround(uniforms) {
  const material=new T.ShaderMaterial({
    uniforms,depthWrite:false,depthTest:false,
    vertexShader:quadVertex,
    fragmentShader:`
      varying vec2 vUv;
      ${sharedGLSL}
      uniform float uAspect,uHorizon,uFocal,uStage,uGrade;
      float fall(float x,float w) {return exp(-(x*x)/(w*w));}
      float wall(vec2 p) {
        vec2 q=fract(p)-.5;
        vec2 b=abs(q);
        vec2 box=b-vec2(.462,.435);
        float edge=length(max(box,0.))+min(max(box.x,box.y),0.);
        float r=length(q);
        float outer=smoothstep(.025,.044,edge);
        float face=1.-smoothstep(.32,.37,r);
        float l=.64*(1.-outer)-.15*outer;
        l+=fall(edge-.006,.017)*(.51-sign(q.y)*.79);
        l+=fall(edge+.029,.011)*.25;
        l-=.67*face;
        l+=fall(r-.348,.024)*(.46-q.y*1.32);
        l+=fall(r-.228,.065)*(.24-q.y*.5);
        l+=fall(r-.084,.048)*(.63+q.y*1.74);
        l-=fall(length(b-vec2(.404,.366)),.039)*.67;
        return l;
      }
      void main() {
        vec2 q=vec2((vUv.x-.5)*uAspect,vUv.y);
        float x=q.x/uFocal;
        float y=q.y-uHorizon+.016*x*x;
        float curve=sqrt(1.+x*x);
        float h=y/curve/uFocal;
        float theta=atan(x);
        float key=exp(-2.58*length(vec2(q.x,(q.y-.964)*1.47)));
        vec3 base=vec3(.002,.018,.079)+vec3(.296,.281,.32)*key;
        // The room stays still while the equipment turns on its spindle.
        float drift=.021*sin(uTime*.109);
        float wave=.89+.11*cos(theta*6.+drift*3.15);
        float led=fall(h-.103,.249);
        if(y>-.003){
          float boxes=wall(vec2((theta+drift)*16.,h*13.9));
          float fade=1.-smoothstep(.23,.636,h);
          base+=vec3(.019,.064,.123)*fade;
          base+=vec3(.023,.034,.052)*boxes*fade;
          base+=vec3(.055,.068,.078)*led;
          base+=vec3(.017,.024,.032)*fall(h,.065);
          float beamX=(theta+drift)*10.2;
          float j=fract(beamX+sign(theta)*h*5.15)-.5;
          float w=.11+2.15*max(0.,h);
          float cone=fall(j,w)*fall(max(.0,h-.022),.112);
          vec3 haze=mix(vec3(.51,.55,.66),uTint,.61*uStage);
          base+=haze*cone*.25*wave;
          float wash=fall(h,.216)*.62+fall(h,.085)*.35+fall(h,.016)*.37+fall(h,.006)*.33;
          float gold=step(1.5,uGrade)*clamp(uStage*1.064,0.,1.);
          base+=uTint*wash*uStage*uPower*(.49+.84*uBurst)*wave*(1.-gold);
          vec3 sunset=vec3(1.05,.565,.303)*fall(h,.207)+vec3(.128,.458,.117)*fall(h,.102)+vec3(.09,.121,.131)*fall(h,.035);
          sunset+=vec3(.08,.075,.015)*fall(h,.248)*wave;
          base=mix(base,sunset+base*.216,gold*(.95+.05*wave));
          vec2 lamp=vec2((fract(beamX)-.5)*.105,h-.014);
          lamp.x+=sign(theta)*.01;
          lamp.x+=sign(theta)*lamp.y*.77;
          float gl=1.-smoothstep(.006,.008,length(lamp*vec2(1.19,1.12)));
          if(abs(lamp.x)<.008&&lamp.y<.004&&lamp.y>-.026) base*=.067;
          base+=gl*mix(vec3(.47,.46,.55),vec3(1.),uStage*.35);
        } else {
          float depth=-h;
          base=vec3(.004,.009,.032);
          base+=vec3(.016,.027,.07)*(1.-smoothstep(.11,.247,depth));
          base+=uTint*uStage*.048*fall(depth-.102,.089)*wave;
          base+=vec3(.04,.06,.12)*fall(depth-.139,.034)*fall(q.x,.86);
          float ripple=sin(845.*depth+x*2.)*.0026;
          base+=vec3(ripple);
        }
        base*=.32+.68*uPower;
        base*=mix(1.,.64,smoothstep(.35,1.14,abs(q.x)));
        gl_FragColor=vec4(encodeScene(base),0.);
        #include <colorspace_fragment>
      }
    `
  })
  const mesh=new T.Mesh(new T.PlaneGeometry(2,2),material)
  mesh.frustumCulled=false; mesh.renderOrder=-200
  return mesh
}

// The ground light is separated into the sole imprint, a short penumbra
// under each foot, and ambient occlusion from the body. The deck is a diamond.
export function footprint(width,depth,opacity=.8,contacts,size=1) {
  const [l,r]=contacts?.length?contacts:[[-.215*size,.127*size,1],[.215*size,.127*size,1]]
  const set=(v,p)=>v.set(p[0]/width,Math.max(.019,p[1]/width),p[2],-(p[3]||0)/depth)
  const foot=p=>uniform(set(new T.Vector4(),p))
  const mat=new T.ShaderMaterial({
    uniforms:{opacity:uniform(opacity),left:foot(l),right:foot(r)}, transparent:true,depthWrite:false,
    vertexShader:`
      varying vec2 vUv; varying vec2 deck;
      void main(){
        vUv=uv; vec4 src=modelMatrix*vec4(position,1.);
        deck=src.xz-vec2(0.,.006); gl_Position=projectionMatrix*viewMatrix*src;
      }`,
    fragmentShader:`
      varying vec2 vUv; varying vec2 deck;
      uniform float opacity; uniform vec4 left, right;
      float contact(vec2 p,vec4 mark){
        vec2 q=vec2((p.x-mark.x)/mark.y,p.y-mark.w);
        float core=exp(-.98*q.x*q.x*q.x*q.x-93.*q.y*q.y);
        float penumbra=exp(-.55*q.x*q.x-21.*q.y*q.y);
        return (.59*core+.62*penumbra)*mark.z;
      }
      void main(){
        vec2 p=vUv-.5;
        float body=exp(-19.*p.x*p.x-9.5*p.y*p.y);
        float feet=contact(p,left)+contact(p,right);
        float limit=1.-smoothstep(1.178,1.205,abs(deck.x)+abs(deck.y));
        limit*=1.-smoothstep(.38,.5,max(abs(p.x),abs(p.y)));
        gl_FragColor=vec4(.001,.0016,.007,opacity*limit*clamp(.51*body+feet,0.,1.));
        #include <colorspace_fragment>
      }`
  })
  const plane=new T.Mesh(new T.PlaneGeometry(width,depth),mat)
  plane.rotation.x=-PI/2;plane.renderOrder=-3
  if(contacts)plane.userData.sync=()=>{set(mat.uniforms.left.value,l);set(mat.uniforms.right.value,r)}
  return plane
}

export function motes(uniforms) {
  const rng=random(28439),pts=[],motion=[]
  for(let i=0;i<240;i++){
    pts.push((rng()-.5)*8.2,rng()*4.3-.48,(rng()-.56)*3.3)
    motion.push(rng(),rng(),rng())
  }
  const g=new T.BufferGeometry()
  g.setAttribute('position',new T.Float32BufferAttribute(pts,3))
  g.setAttribute('drift',new T.Float32BufferAttribute(motion,3))
  const m=new T.ShaderMaterial({
    uniforms, transparent:true, depthWrite:false,
    blending:T.CustomBlending, blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      ${sharedGLSL}
      uniform float uSize;
      attribute vec3 drift;
      varying float intensity, angle;
      void main(){
        vec3 p=position;
        angle=drift.x*9.+uTime*(.81+drift.z);
        p.x+=sin(drift.y*12.+uTime*.64)*.14+uBurst*p.x*.2;
        p.y=mod(p.y+.5+uTime*(.045+.09*drift.z),4.3)-.5;
        vec4 mv=modelViewMatrix*vec4(p,1.);
        float focus=smoothstep(1.25,3.,-mv.z);
        gl_Position=projectionMatrix*mv;
        gl_PointSize=clamp(uSize*(.002+drift.x*.011)*(1.+uBurst*.65)/max(1.,-mv.z),1.2,11.);
        intensity=uPower*(.09+.17*uBurst)*drift.y*focus*(.64+.36*sin(angle));
      }`,
    fragmentShader:`
      ${sharedGLSL}
      varying float intensity, angle;
      void main(){
        vec2 p=gl_PointCoord-.5;
        float c=cos(angle), s=sin(angle);
        p=mat2(c,-s,s,c)*p;
        float fade=1.-smoothstep(.10,.49,length(p*vec2(.8,1.65)));
        gl_FragColor=vec4(mix(vec3(.62,.74,.98),uTint,.85)*fade*intensity,1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Points(g,m);mesh.renderOrder=7;mesh.frustumCulled=false
  return mesh
}

// One mip chain feeds the optical bloom, focus pulls and chromatic fringe. The
// expensive full-resolution pass over the scene is shared by all three effects.
export function makeLens(renderer,uniforms,w,h,mobile) {
  const half=!mobile&&renderer.extensions.has('EXT_color_buffer_float')
  // On mobile, hardware sRGB storage keeps shadow gradients smooth at 8 bits.
  // Only enable MSAA when the selected renderbuffer is multisample-capable.
  const gl=renderer.getContext()
  const supported=gl.getInternalformatParameter(gl.RENDERBUFFER,half?gl.RGBA16F:gl.SRGB8_ALPHA8,gl.SAMPLES)
  const samples=supported?.some(n=>n>=2)?2:0
  const target=new T.WebGLRenderTarget(w,h,{
    colorSpace:half?T.LinearSRGBColorSpace:T.SRGBColorSpace,
    type:half?T.HalfFloatType:T.UnsignedByteType,
    minFilter:T.LinearMipmapLinearFilter,magFilter:T.LinearFilter,
    generateMipmaps:true,depthBuffer:true,samples
  })
  const preview=new T.WebGLRenderTarget(64,36,{
    colorSpace:target.texture.colorSpace,type:target.texture.type,depthBuffer:true,samples
  })
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,uImage:uniform(target.texture),uSize:uniform(h)},
    depthTest:false,depthWrite:false,
    vertexShader:quadVertex,
    fragmentShader:`
      varying vec2 vUv;
      uniform sampler2D uImage;
      uniform float uAspect,uSize,uBlur,uDark,uBurst,uOrbitBlur,uHaze,uFocus,uTime,uStreak,uChase,uPortraitLight,uGrade,uHalo,uBlackout;
      vec3 readAt(vec2 uv,float l){return textureLod(uImage,uv,max(l,0.)).rgb;}
      float hash(vec2 p) {
        vec3 i=fract(vec3(p.xyx)*.1031);
        i+=dot(i,i.yzx+33.33);
        return fract((i.x+i.y)*i.z);
      }
      void main(){
        vec2 p=vUv-.5;
        float radius=dot(p,p);
        float scale=log2(max(.25,uSize/864.));
        vec2 uv=vUv+p*radius*(.012+.008*uBurst);
        // Alpha marks sharp subjects. Reading a wider mip protects their silhouette
        // and lets the backdrop fall out of focus without blurring fine hair.
        float protectedEdge=smoothstep(.005,.41,textureLod(uImage,uv,1.39).a);
        float defocus=(1.-protectedEdge)*(.26+1.68*smoothstep(.53,1.69,uFocus));
        float f=max(.087,uBlur+scale*.48)+defocus+smoothstep(.12,.48,radius)*.38+uFocus*smoothstep(.054,.39,radius)*.63;
        vec3 base=readAt(uv,f);
        if(uOrbitBlur>.02) {
          // Centre-weighted horizontal shutter. Keep vertical scanlines and
          // the silhouette legible, even when the CRT bank races by.
          vec2 slide=vec2(1.,p.x*p.y*.34)*uOrbitBlur*.0078;
          base*=.2;
          for(int k=1;k<=5;k++){
            float s=float(k);
            vec2 tap=slide*s;
            float weight=(6.-s)*.026666667;
            base+=weight*(readAt(uv+tap,f+.09*s)+readAt(uv-tap,f+.09*s));
          }
        }
        vec2 shift=p*radius*(.001+.007*uBurst+.008*uOrbitBlur);
        base.r=mix(base.r,readAt(uv+shift,f).r,.66);
        base.b=mix(base.b,readAt(uv-shift,f).b,.66);
        vec3 closeLight=readAt(uv,3.15+scale);
        vec3 farLight=readAt(uv,5.36+scale);
        vec3 mist=readAt(uv,6.26+scale);
        vec3 glow=max(closeLight-.19,vec3(0.))*.165+max(farLight-.048,vec3(0.))*.158+mist*.047;
        // Preserve contrast in the pupils and fine metalwork while letting
        // the back wall, CRTs and ramp lights continue to bloom normally.
        float ink=uPortraitLight*protectedEdge;
        glow*=1.-.57*ink;
        if(ink>.001){
          vec3 detail=base-readAt(uv,max(f+.88,.92));
          base=max(vec3(0.),base+detail*(.27*ink));
        }
        float level=uGrade>1.5?1.:uGrade>.5?.72:.49;
        // A dark lash or pupil bordered by sclera picks up too much of the
        // wide glow. Protect the dark pigment only on the two stage models.
        float darkInk=ink*(1.-smoothstep(.003,.053,max(max(base.r,base.g),base.b)));
        vec3 scatter=glow*(.81+level*.95*uBurst)+farLight*(.019+.32*uHaze);
        vec3 col=base+scatter*(1.-.85*darkInk);
        // Wide lens scatter follows the emissive scenery, separate from the
        // instantaneous impact. Protect ink and faces from the second pulse.
        if(uHalo>0.) {
          vec3 tint=uGrade>1.5?vec3(1.,.673,.288):vec3(.865,.246,.98);
          float energy=dot(.44*farLight+.56*mist,vec3(.30,.57,.13));
          float falloff=exp(-4.1*abs(p.y+.06));
          col+=uHalo*tint*(.069*falloff+.53*energy)*(1.-.74*ink);
        }else{
          col*=1.+1.75*uHalo;
        }
        col*=1.-uBlackout;
        if(uStreak>.001) {
          vec2 k=(uv-vec2(.535+.089*uChase,.681-.218*uChase))*vec2(uAspect,1.);
          float flare=exp(-length(k)*16.)*.495;
          flare+=exp(-abs(k.y)*362.-abs(k.x)*5.6)*.892;
          flare+=exp(-abs(k.x*.977+k.y*.25)*235.-length(k)*14.)*.718;
          flare+=exp(-length(k)*107.)*4.39;
          col+=vec3(.319,.476,1.123)*flare*uStreak;
        }
        float value=dot(col,vec3(.239,.646,.115));
        col=mix(col,vec3(value),uDark);
        col=mix(col,vec3(.141,.028,.024),uHaze*.46);
        col*=1.-smoothstep(.131,.536,radius)*.28;
        col=max(vec3(0.),col-.0012);
        gl_FragColor=vec4(col,1.);
        #include <colorspace_fragment>
        gl_FragColor.rgb+=(hash(gl_FragCoord.xy+floor(uTime*24.))-.5)*.0054;
      }`
  })
  const scene=new T.Scene(), camera=new T.OrthographicCamera(-1,1,1,-1,.1,2)
  const screen=new T.Mesh(new T.PlaneGeometry(2,2),material);screen.frustumCulled=false
  scene.add(screen)
  return {
    resize(w,h){ target.setSize(w,h);material.uniforms.uSize.value=h },
    prime(task){
      const before=renderer.getRenderTarget()
      try{renderer.setRenderTarget(preview);return task()}
      finally{renderer.setRenderTarget(before)}
    },
    draw(world,cam) {
      renderer.setRenderTarget(target)
      renderer.render(world,cam)
      renderer.setRenderTarget(null)
      renderer.render(scene,camera)
    },
    dispose(){preview.dispose();target.dispose();screen.geometry.dispose();material.dispose()}
  }
}

// The metal props and imported models share a small procedural studio environment.
export function studio(renderer) {
  const c=document.createElement('canvas');c.width=512;c.height=256
  const ctx=c.getContext('2d')
  const g=ctx.createLinearGradient(0,0,0,256)
  for(const [i,s] of [[0,'#d9e8ff'],[.23,'#96aad6'],[.48,'#233451'],[.67,'#355480'],[1,'#120f1f']])g.addColorStop(i,s)
  ctx.fillStyle=g;ctx.fillRect(0,0,512,256)
  for(let i=0;i<12;i++) {
    ctx.fillStyle=i%3?'#f7fafc':'#f6edda'
    ctx.fillRect(i*43+2,49+(i%3)*16,i%2?10:23,i%2?76:24)
  }
  const tex=new T.CanvasTexture(c);tex.mapping=T.EquirectangularReflectionMapping;tex.colorSpace=T.SRGBColorSpace
  const pmrem=new T.PMREMGenerator(renderer)
  const result=pmrem.fromEquirectangular(tex)
  pmrem.dispose();tex.dispose()
  return result
}

// A softly lit cone under the overhead diffuser. Only the back surface is drawn
// and it participates in depth testing, so cabinets and the floating object cut
// the light cleanly. The additive pass leaves the focus mask untouched.
export function lightShaft(uniforms, mobile=false) {
  const geometry=new T.CylinderGeometry(.16,1.062,2.427,mobile?20:36,1,true)
  const material=new T.ShaderMaterial({
    uniforms,side:T.BackSide,transparent:true,depthWrite:false,
    blending:T.CustomBlending,blendSrc:T.OneFactor,blendDst:T.OneFactor,
    blendSrcAlpha:T.ZeroFactor,blendDstAlpha:T.OneFactor,
    vertexShader:`
      varying vec3 vN,vP;
      varying float vH;
      void main() {
        vN=normalize(mat3(modelMatrix)*normal);
        vec4 p=modelMatrix*vec4(position,1.);
        vP=p.xyz;
        vH=uv.y;
        gl_Position=projectionMatrix*viewMatrix*p;
      }`,
    fragmentShader:`
      ${sharedGLSL}
      varying vec3 vN,vP;
      varying float vH;
      void main(){
        vec3 eye=normalize(cameraPosition-vP);
        float path=smoothstep(.05,.93,abs(dot(normalize(vN),eye)));
        float origin=pow(vH,3.);
        float fog=(.62+.38*sin(vP.x*6.1-vP.y*1.94+uTime*.58));
        fog*=.74+.26*cos(vP.z*4.6+vP.y*.39-uTime*.365);
        float power=.007+.008*uPower+.046*uBurst;
        power*=.46+.54*fog;
        power*=smoothstep(0.,.19,vH)*(1.+1.35*origin);
        power*=smoothstep(-.2,.72,cos(uOrbit));
        vec3 hue=mix(vec3(.559,.674,1.),uTint,.69*uPower);
        gl_FragColor=vec4(hue*power*path,0.);
      }`
  })
  const mesh=new T.Mesh(geometry,material)
  mesh.position.set(0,1.213,-.306)
  mesh.renderOrder=-2
  return mesh
}
