import {AdditiveBlending, BufferAttribute, BufferGeometry, Color, DoubleSide, Mesh, ShaderMaterial} from 'three'

import {silhouettes} from './wind.js'

// Guide curves and polished metal contact points for the three in-house
// portraits, in source pixel space. A loose strand has its own narrow strip of
// geometry in front of the cutout. Roots are fixed. Separation increases down
// the length of the strand. The actual drawing's pixels never move.
const guides={
  aya:{
    ink:[0x514b81,0x9489ce,0xd5c8ff],
    strands:[
      [361,269, 286,282, 222,448, 165,415, 1.8,1],
      [409,229, 302,260, 315,427, 214,449, 1.2,2],
      [306,318, 265,356, 184,430, 171,371, 1.3,1],
      [466,232, 478,341, 535,421, 590,423, 1.3,0],
      [720,217, 795,332, 1021,257, 1037,366, 1.3,1],
      [702,243, 841,335, 985,364, 1036,443, 2.2,2],
      [714,322, 776,468, 1085,415, 1053,588, 1.6,0],
      [699,416, 751,564, 1011,510, 1020,673, 1.9,2],
      [758,568, 893,636, 1006,704, 1070,652, 1.5,1],
      [775,421, 854,504, 969,420, 1064,518, 1.1,1]
    ],
    flares:[[425,681,99],[551,717,75],[640,664,75],[672,478,58],[451,436,26],[580,387,26]]
  },
  rix:{
    ink:[0x80052e,0xf7336c,0xff95b5],
    strands:[
      [479,68, 345,54, 308,48, 277,151, 1.3,1],
      [425,50, 293,12, 222,157, 323,227, 1.4,1],
      [388,91, 279,118, 306,238, 256,313, 1.5,2],
      [343,176, 300,244, 325,309, 379,334, 1.7,1],
      [367,124, 273,186, 273,320, 327,339, 1.2,0],
      [539,271, 551,333, 441,372, 413,340, 1.2,1],
      [622,117, 582,221, 590,290, 648,308, 1.3,0],
      [638,131, 615,203, 645,249, 631,280, 1.0,1],
      [783,302, 829,330, 835,458, 749,453, 1.5,1],
      [800,261, 845,302, 786,429, 883,431, 1.2,0],
      [864,200, 908,139, 932,80, 1007,224, 1.2,1],
      [878,159, 940,90, 975,182, 983,205, 1.1,2]
    ],
    flares:[[493,187,67],[534,269,52],[585,335,59],[694,515,66],[686,541,36],[688,210,19],[777,257,18],[846,379,53]]
  },
  jin:{
    ink:[0x271f4d,0x4860bd,0xffea30],
    strands:[
      [573,17, 480,-13, 412,38, 396,110, 1.2,1],
      [528,31, 428,69, 387,138, 347,113, 1.5,2],
      [467,81, 414,89, 375,227, 396,262, 1.1,1],
      [511,83, 425,127, 388,223, 422,318, 1.3,1],
      [519,107, 455,155, 397,307, 370,269, 1.3,2],
      [552,94, 511,170, 505,239, 572,264, 1.3,0],
      [713,98, 752,135, 811,110, 846,220, 1.3,0],
      [754,128, 763,238, 905,228, 850,299, 1.4,1],
      [748,144, 785,251, 851,234, 839,315, 1.3,0]
    ],
    flares:[[541,349,75],[520,463,49],[733,233,39],[743,286,67],[580,196,19],[661,168,19],[736,396,62]]
  }
}
const vShader=`varying vec2 tex; varying vec3 ink; varying float wave;
attribute vec3 pigment;attribute float offset;
void main(){tex=uv;ink=pigment;wave=offset;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}`
const shaftShader=`varying vec2 tex; varying vec3 ink; varying float wave;
uniform float seconds; uniform float alpha;
void main(){
 float h=tex.y;
 float inside=1.-smoothstep(.57,1.,abs(tex.x));
 float shift=sin(seconds*2.93+wave+h*4.);
 float ridge=pow(max(0.,1.-abs(tex.x-.28*shift)),4.);
 float v=.27+.73*max(0.,cos(h*15.+.74*seconds+wave));
 vec3 c=ink*(.77+.15*v)+vec3(.5,.36,.39)*ridge*v*.58;
 gl_FragColor=vec4(c,alpha*.84*inside*smoothstep(0.,.145,h)*(1.-smoothstep(.78,1.,h)));
 #include <colorspace_fragment>
}`
const glintShader=`varying vec2 tex;varying vec3 ink;varying float wave;
uniform float seconds; uniform float alpha; uniform float eyes;
void main(){
 float q=pow(max(0.,cos(2.84*seconds+wave)),11.);
 vec2 p=mat2(.97,.24,-.24,.97)*tex;
 float core=pow(max(0.,1.-length(p)),9.);
 float ray=exp(-abs(p.y)*65.)*pow(max(0.,1.-abs(p.x)),3.)+.58*exp(-abs(p.x)*65.)*pow(max(0.,1.-abs(p.y)),4.);
 float mask=(core*1.48+ray)*q;
 if(ink.b<.6)mask*=eyes;
 gl_FragColor=vec4(vec3(.93,.96,1.),alpha*mask*.83);
 #include <colorspace_fragment>
}`
const seg=24
function make(quad,coords,uv,idx,pigment,offset,fragmentShader,uniforms){
  const geo=new BufferGeometry()
  geo.setAttribute('position',new BufferAttribute(new Float32Array(coords),3))
  geo.setAttribute('uv',new BufferAttribute(new Float32Array(uv),2))
  geo.setAttribute('pigment',new BufferAttribute(new Float32Array(pigment),3))
  geo.setAttribute('offset',new BufferAttribute(new Float32Array(offset),1))
  geo.setIndex(idx)
  const mat=new ShaderMaterial({uniforms,vertexShader:vShader,fragmentShader,side:DoubleSide,transparent:true,forceSinglePass:true,depthWrite:false})
  if(fragmentShader===glintShader)mat.blending=AdditiveBlending
  const mesh=new Mesh(geo,mat)
  mesh.renderOrder=3;mesh.frustumCulled=false
  quad.add(mesh)
  return mesh
}
export function hairCards(quad,key,full=false){
  const profile=(full?silhouettes:guides)[key]
  if(!profile)return
  const uniforms={seconds:{value:0},eyes:{value:1},alpha:{value:1}}
  const {width,height}=quad.material.uniforms.art.value.image
  const k=quad.geometry.parameters.height/height
  const s=profile.strands.length
  const n=2*(seg+1)
  const coord=[],pairs=[],index=[],ink=[],offs=[]
  const guide=[]
  for(let i=0;i<s;i++){
    const a=profile.strands[i],col=new Color(profile.ink[a[9]])
    for(let j=0;j<=seg;j++){
      const p=j/seg,u=1-p
      const sample=f=>u*u*u*a[f]+3*u*u*p*a[f+2]+3*u*p*p*a[f+4]+p*p*p*a[f+6]
      const x=sample(0),y=sample(1)
      const tan=f=>u*u*(a[f+2]-a[f])+2*u*p*(a[f+4]-a[f+2])+p*p*(a[f+6]-a[f+4])
      const dx=tan(0),dy=tan(1),f=a[8]*(1.2-.78*p)/Math.max(.1,Math.sqrt(dx*dx+dy*dy))
      const z=.7+7*Math.sin(p*2.52)
      guide.push([x-width*.5,height*.5-y,z,dy*f,dx*f,p,i])
      for(const d of [-1,1]){
        coord.push(0,0,0);ink.push(col.r,col.g,col.b);pairs.push(d,p);offs.push(i*2.33)
      }
      const base=i*n+2*j
      if(j)index.push(base-2,base-1,base,base,base-1,base+1)
    }
  }
  const strips=make(quad,coord,pairs,index,ink,offs,shaftShader,uniforms)
  const {position}=strips.geometry.attributes
  const points=[],tex=[],triangles=[],pigment=[],offset=[]
  for(const [i,[x,y,r]]of profile.flares.entries()){
    for(const [dx,dy] of [[-1,-1],[1,-1],[1,1],[-1,1]]){
      points.push((x-.5*width+dx*r*.65)*k,(.5*height-y+dy*r*.65)*k,.001)
      tex.push(dx,dy);pigment.push(1,1,Number(r>32));offset.push(5*i+2.24+(full?.067*x:0))
    }
    const b=i*4
    triangles.push(b,b+1,b+2,b,b+2,b+3)
  }
  const flares=make(quad,points,tex,triangles,pigment,offset,glintShader,uniforms)
  return {
    tick(time,eye,alpha=1,order=0){
      strips.renderOrder=order+.11;flares.renderOrder=order+.12
      strips.visible=flares.visible=alpha>.003
      uniforms.alpha.value=alpha
      if(!strips.visible)return
      uniforms.seconds.value=time;uniforms.eyes.value=eye
      const wind=(full?1.79:1)*(.71+.29*Math.cos(time*1.31))
      for(let j=0;j<guide.length;j++){
        const [x,y,z,ux,uy,p,i]=guide[j]
        const wave=time*2.59-p*3.1+i*.74
        const dx=p*p*(10.8*Math.sin(wave)+2.2*Math.sin(2.8*wave+1.7))*wind
        const dy=p*p*(5*Math.cos(.87*wave)+2.1*Math.sin(time*5+p*6.))*wind
        position.setXYZ(j*2,(x+dx-ux)*k,(y+dy-uy)*k,z*k)
        position.setXYZ(j*2+1,(x+dx+ux)*k,(y+dy+uy)*k,z*k)
      }
      position.needsUpdate=true
    },
    dispose(){for(const m of [strips,flares]){m.geometry.dispose();m.material.dispose();m.removeFromParent()}}
  }
}
