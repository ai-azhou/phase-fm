import * as T from 'three'
import {ease, bell, expo, sharedGLSL, uniform} from './core.js'

// A square-cut display alphabet. The letters are composed on the same grid as
// the channel idents, then turned into closed bevelled meshes once, on startup.
const letters={
  A:[[0,100,24,0,73,0,100,100,68,100,65,83,34,83,30,100],[42,59,57,59,49,25]],
  B:[[0,0,85,0,97,12,97,38,88,48,100,58,100,88,88,100,0,100],[30,19,30,39,66,39,66,19],[30,60,30,80,68,80,68,60]],
  C:[[13,0,87,0,100,12,100,40,67,40,67,24,33,24,33,76,67,76,67,59,100,59,100,87,88,100,12,100,0,88,0,12]],
  D:[[0,0,82,0,100,17,100,83,82,100,0,100],[32,23,32,77,66,77,66,23]],
  E:[[0,0,100,0,100,23,33,23,33,38,91,38,91,61,33,61,33,77,100,77,100,100,0,100]],
  G:[[13,0,88,0,100,12,100,32,67,32,67,23,33,23,33,78,67,78,67,63,48,63,48,43,100,43,100,100,76,100,72,94,64,100,12,100,0,88,0,12]],
  I:[[0,0,100,0,100,100,0,100]],
  L:[[0,0,34,0,34,75,100,75,100,100,0,100]],
  N:[[0,0,33,0,70,52,70,0,100,0,100,100,68,100,30,48,30,100,0,100]],
  O:[[13,0,87,0,100,12,100,88,88,100,12,100,0,88,0,12],[33,24,33,76,67,76,67,24]],
  P:[[0,0,87,0,100,12,100,59,87,71,33,71,33,100,0,100],[33,22,33,48,67,48,67,22]],
  R:[[0,0,87,0,100,12,100,49,90,59,100,68,100,100,67,100,67,72,62,67,33,67,33,100,0,100],[33,21,33,46,67,46,67,21]],
  S:[[12,0,87,0,100,12,100,32,66,32,66,22,33,22,33,39,89,39,100,51,100,88,88,100,11,100,0,88,0,68,33,68,33,78,67,78,67,61,11,61,0,50,0,12]],
  T:[[0,0,100,0,100,26,67,26,67,100,33,100,33,26,0,26]],
  U:[[0,0,33,0,33,76,67,76,67,0,100,0,100,87,88,100,12,100,0,87]]
}

function polygon(vertices,w,h,x,y,width,height) {
  const path=[]
  for(let i=0;i<vertices.length;i+=2)path.push(new T.Vector2((x+width*vertices[i]/100)*w,(1-y-height*vertices[i+1]/100)*h))
  return path
}

function latin(text,w,h,x,y,width,height,gap=.078) {
  const chars=Array.from(text)
  const lengths=chars.map(l=>l==='I'?.37:l===' '?.31:l==='A'?1.117:1)
  const unit=width/(lengths.reduce((a,b)=>a+b,0)+gap*(chars.length-1))
  const out=[]
  chars.forEach((letter,j)=>{
    if(letter!==' '){
      const [body,...inside]=letters[letter].map(v=>polygon(v,w,h,x,y,unit*lengths[j],height))
      const shape=new T.Shape(body)
      for(const line of inside)shape.holes.push(new T.Path(line))
      out.push(shape)
    }
    x+=unit*(lengths[j]+gap)
  })
  return out
}

// The CJK lettering is constructed directly from angular outlines. The ornamental
// gaps between strokes also form the cut-outs of the actual extruded meshes.
const ideographs={
  '确':[
    [[1,5,36,5,36,20,27,20,23,34,36,34,36,92,6,92,6,61,1,66,1,43,11,20,1,20],[18,49,25,49,25,76,18,76]],
    [[52,1,68,1,66,6,94,6,94,16,87,26,99,26,99,98,77,98,77,86,85,86,85,77,76,77,76,94,64,94,64,77,54,77,50,98,36,98,42,70,42,37,38,40,38,20],
    [58,17,77,17,70,26,51,26],[55,38,64,38,64,47,55,47],[76,38,85,38,85,47,76,47],[55,57,64,57,64,66,55,66],[76,57,85,57,85,66,76,66]]
  ],
  '认':[
    [[4,1,20,1,34,23,17,23]],
    [[1,31,30,31,30,65,40,59,40,79,12,97,5,85,11,78,11,48,1,48]],
    [[55,1,75,1,75,27,82,55,99,78,99,99,79,83,65,61,56,80,38,99,29,86,44,66,52,43]]
  ],
  '合':[
    [[1,24,22,14,38,1,62,1,78,14,99,24,99,44,84,37,84,47,16,47,16,37,1,44],[25,32,50,14,75,32]],
    [[7,53,93,53,93,99,75,99,75,94,25,94,25,99,7,99],[25,68,75,68,75,80,25,80]]
  ],
  '作':[
    [[19,1,39,1,30,24,30,99,12,99,12,52,1,61,1,34]],
    [[51,1,69,1,66,13,99,13,99,30,75,30,75,40,96,40,96,56,75,56,75,67,99,67,99,83,75,83,75,99,56,99,56,35,44,56,33,43]]
  ],
  '特':[
    [[4,9,15,9,14,23,19,23,19,1,34,1,34,23,40,23,40,37,34,37,34,52,41,50,41,65,34,67,34,99,19,99,19,73,1,79,1,61,19,56,19,37,12,37,10,49,0,49]],
    [[46,9,63,9,63,1,79,1,79,9,96,9,96,23,79,23,79,29,99,29,99,42,93,42,93,49,99,49,99,63,93,63,93,99,67,99,67,84,77,84,77,63,44,63,44,49,77,49,77,42,43,42,43,29,63,29,63,23,46,23]],
    [[45,67,60,67,69,83,53,83]]
  ],
  '高':[
    [[2,9,40,9,37,1,57,1,61,9,98,9,98,21,2,21]],
    [[12,25,88,25,88,49,12,49],[29,34,71,34,71,40,29,40]],
    [[2,53,98,53,98,99,77,99,77,87,82,87,82,65,18,65,18,99,2,99]],
    [[24,69,76,69,76,94,24,94],[39,78,61,78,61,85,39,85]]
  ],
  '级':[
    [[17,1,34,1,18,29,25,29,32,18,44,18,20,58,37,53,37,67,3,75,1,62,15,42,1,42,1,32]],
    [[0,82,35,73,35,88,0,98]],
    [[40,4,94,4,88,31,99,31,96,54,83,76,99,85,99,99,84,96,71,87,56,98,45,98,45,85,61,76,57,69,49,83,37,98,37,76,45,55,49,18,40,18],[62,18,76,18,70,45,82,45,79,54,72,65,64,50]]
  ],
  '代':[
    [[20,1,38,1,30,23,30,99,12,99,12,52,1,60,1,36]],
    [[49,1,67,1,68,27,99,24,99,40,70,44,77,68,84,78,88,62,100,69,94,95,82,99,69,91,57,70,52,46,34,48,34,31,50,29]],
    [[73,2,88,2,98,19,82,21]]
  ],
  '理':[
    [[1,4,34,4,34,18,25,18,25,37,33,37,33,51,25,51,25,72,34,69,34,84,1,96,1,79,10,76,10,51,2,51,2,37,10,37,10,18,1,18]],
    [[38,3,97,3,97,60,75,60,75,67,96,67,96,79,75,79,75,85,99,85,99,98,35,98,35,85,60,85,60,79,39,79,39,67,60,67,60,60,38,60],
    [51,15,61,15,61,25,51,25],[74,15,84,15,84,25,74,25],[51,37,61,37,61,48,51,48],[74,37,84,37,84,48,74,48]]
  ],
  '人':[
    [[40,1,61,1,61,24,70,48,83,65,99,77,99,99,76,86,60,69,50,54,40,69,24,86,1,99,1,77,17,65,30,48,39,24]]
  ]
}

function han(text,w,h,x,y,width,height,gap=.052) {
  const out=[]
  const stride=width/(text.length-gap)
  for(let j=0;j<text.length;j++)for(const paths of ideographs[text[j]]) {
    const [outline,...holes]=paths.map(v=>polygon(v,w,h,x+stride*j,y,stride*(1-gap),height))
    const shape=new T.Shape(outline)
    for(const p of holes)shape.holes.push(new T.Path(p))
    out.push(shape)
  }
  return out
}

function shapesFor(key) {
  const w=key===3?1196:1000,h=key===3?245:537
  let shapes=[]
  if(key<=1)shapes=[
    ...latin(key===1?'SUPER':'ELITE',w,h,.016,.017,.968,.326),
    ...latin('AGENT',w,h,.026,.372,.958,.319),
    ...han(key===1?'特级代理人':'高级代理人',w,h,.254,.724,.705,.242,.051)
  ]
  if(key===2)shapes=[
    ...han('确认合作',w,h,.019,.027,.971,.606,.039),
    ...latin('CONTRACTED',w,h,.028,.691,.94,.264,.106)
  ]
  if(key===4)shapes=[
    ...latin('BASIC',w,h,.016,.017,.968,.326),
    ...latin('AGENT',w,h,.026,.372,.958,.319),
    ...han('代理人',w,h,.474,.724,.492,.242,.051)
  ]
  if(key===3)shapes=[
    ...latin('SOUND CORE',w,h,.017,.047,.78,.889,.102),
    ...latin('B',w,h,.818,.047,.167,.699),
    ...latin('BASIC',w,h,.823,.804,.16,.14,.121)
  ]
  return {shapes,w,h}
}

function buildCaption(key,uniforms) {
  const {shapes,w,h}=shapesFor(key)
  const depth=key<3?33:24
  const shape=new T.ExtrudeGeometry(shapes,{steps:1,depth,bevelEnabled:true,bevelSize:2.21,bevelThickness:2.9,bevelSegments:1,curveSegments:2})
  const side=key===2?1:key===3?0:-1
  const material=new T.ShaderMaterial({
    uniforms:{...uniforms,uDimensions:uniform(new T.Vector3(w,h,depth)),uSign:uniform(side)},
    vertexShader:`
      uniform vec3 uDimensions;
      uniform float uSign,uTitle,uKick,uAspect,uMulti;
      varying vec3 vCoordinates, vNormal;
      void main() {
        vec3 p=position/uDimensions;
        vec2 xy=vec2(p.x,1.-p.y);
        float z=clamp(1.-p.z,0.,1.);
        float signX=uSign;
        float x,y,w;
        if(abs(signX)>.5){
          float t=(signX>0.)?xy.x:1.-xy.x;
          float b=xy.y;
          w=mix(1.,.662,t)+z*.044;
          x=signX*mix(.251+.119*uMulti,.658,t);
          y=mix(.322,.509,t)-mix(.55,.615,t)*b-.047*z;
          // Fly in from the wings and settle on opposing perspective planes.
          float open=1.-uTitle;
          x+=signX*((.057-.223*t)*open+uKick*.018);
          y+=open*.19*(t-.26)+.027*uKick;
          y*=1.-.068*open;
          x*=mix(.976,.996,smoothstep(1.71,2.35,uAspect));
          w+=.033*uKick+.143*open;
        }else{
          x=(xy.x-.5)*1.015;
          y=-.374-.326*xy.y-.117*z;
          x-=.021*(xy.y-.5);
          w=1.+.055*z-.063*uKick+.038*xy.y;
          x*=mix(.58,1.,uTitle);
          y=mix(-.549*w,y,uTitle);
          x*=mix(1.096,.967,smoothstep(1.72,2.23,uAspect));
        }
        float zEye=abs(signX)>.5?3.06:1.83;
        vec4 clip=projectionMatrix*vec4(0.,0.,-w*zEye,1.);
        gl_Position=vec4(x*zEye,y*zEye,clip.zw);
        vCoordinates=vec3(xy,z);vNormal=normal;
      }`,
    fragmentShader:`
      ${sharedGLSL}
      uniform float uSign,uTitleTime,uDrop;
      varying vec3 vCoordinates,vNormal;
      void main(){
        // Sync loss at the ends of the title: only a few broken fields
        // return at lower energy. Do not flash the whole exposure.
        float row=floor(gl_FragCoord.y/4.);
        if(uDrop>0. && fract(52.982*fract(row*.0671))<uDrop)discard;
        vec3 n=normalize(vNormal);
        vec2 p=vCoordinates.xy;
        float z=vCoordinates.z;
        float metal=smoothstep(.01,.96,z);
        float line=exp(-pow(abs(p.x*.82+p.y*.279-uTitleTime*1.2+.085)*9.,2.));
        vec3 rim=mix(vec3(.91,.9,.966),uTint,.39);
        vec3 c;
        if(n.z>.96){
          float ramp=abs(uSign)>.5?1.-p.y:1.-p.y*.971;
          c=vec3(.011,.015,.028)+vec3(.047,.056,.069)*ramp;
          c+=rim*(.076*pow(ramp,2.)+.023+line*.12);
          c+=vec3(.014,.019,.022)*cos((p.x+p.y)*17.);
          if(abs(uSign)<.5&&p.x>.809) {
            c=mix(vec3(.107,.271,.868),vec3(.499,1.,1.),ramp);
          }
        }else if(n.z>.15){
          c=rim*(.677+max(0.,n.y)*.4+.25*line+.12*uBurst);
          if(abs(uSign)<.5&&p.x>.809)c=vec3(.38,.79,1.);
        }else{
          float lightSide=.65-.19*n.y+.038*n.x;
          c=rim*lightSide*(.39+.49*metal);
          c+=vec3(.048,.043,.063)*max(0.,n.x);
          if(abs(uSign)<.5&&p.x>.809) c*=vec3(.2,.49,1.);
        }
        c+=uTint*.058*uBurst;
        gl_FragColor=vec4(encodeScene(c*(1.-.53*uDrop)),1.);
        #include <colorspace_fragment>
      }`
  })
  const mesh=new T.Mesh(shape,material)
  mesh.frustumCulled=false;mesh.renderOrder=4
  return mesh
}

export function lettering(uniforms) {
  const root=new T.Group()
  const pp={...uniforms,uDrop:uniform(0),uTitle:uniform(0),uMulti:uniform(0),uKick:uniform(0),uTitleTime:uniform(0)}
  const titles=[]
  function ensure(id) {
    if(!titles[id]){titles[id]=buildCaption(id,pp);root.add(titles[id])}
    return titles[id]
  }
  function update(elapsed,grade,item,exit,count) {
    pp.uMulti.value=count>1?1:0
    const hold=grade===2?2.456:grade===1?1.327:1.399
    const retire=elapsed>hold||elapsed<0||exit>.19
    root.visible=!retire
    if(retire)return
    const start=expo(elapsed/[.151,.234,.278][grade])
    const tail=(elapsed-hold+.375)*24
    const fields=[.64,.81,.23,.63,.91,.44,.97,.69,1]
    const dropout=tail<0?0:fields[Math.min(8,Math.floor(tail))]
    pp.uDrop.value=Math.max(dropout,ease(0,.153,exit))
    pp.uTitle.value=start
    pp.uKick.value=bell([.082,.133,.156][grade],.071,elapsed)
    pp.uTitleTime.value=elapsed
    for(const child of root.children)child.visible=false
    if(!item){
      ensure(grade===2?1:grade===1?0:4).visible=true
      ensure(2).visible=true
    } else ensure(3).visible=true
  }
  return {root,update}
}
