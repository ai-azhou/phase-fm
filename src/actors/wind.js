// Drawing coordinates on the original 1024 x 1536 sheets. Each strand is
// separate 3D geometry. A strap has a fixed root and fixed segment lengths.
// They can be sampled at any point in the shot without simulating earlier frames.
import { BufferGeometry, BufferAttribute, Color, DoubleSide, Mesh, ShaderMaterial } from 'three'

export const silhouettes={
  aya:{
    ink:[0x535088,0xa09acd,0xe3dfff],
    strands:[
      [413,59,301,112,319,174,246,160,2.3,1],
      [482,93,567,309,835,59,935,199,2.3,2],
      [510,148,679,230,821,19,958,258,2.8,1],
      [498,144,587,268,734,208,843,293,2.6,2],
      [482,170,763,381,729,82,928,256,2.9,0],
      [510,157,674,369,857,148,756,433,2.6,1],
      [475,184,613,366,951,88,887,391,2.2,2],
      [510,137,606,397,935,127,914,360,1.9,1],
      [494,174,595,344,862,292,677,359,2.9,1],
      [500,181,770,307,846,224,903,321,2.6,0],
      [477,186,630,421,822,143,769,383,1.7,2],
      [438,48,476,66,486,147,576,171,2.4,2]
    ],
    flares:[[356,259,65],[488,277,80],[398,179,19],[445,161,20],[311,572,63],[483,592,53],[604,782,61],[198,1295,51],[613,1306,43]],
    straps:[
      [0x2e39ae,0xb8d7ff,20,   502,634, 621,953, 870,770, 999,1056],
      [0x292054,0x917dff,10,   501,634, 624,881, 782,847, 965,1114],
      [0x262536,0x93b3ff,11,   197,578, 155,703, 90,760, 112,949]
    ]
  },
  rix:{
    ink:[0x7e1248,0xe1206e,0xff8ea4],
    strands:[
      [357,64,283,16,261,68,281,129,2.5,1],
      [354,65,264,53,328,162,363,169,2.5,2],
      [354,77,261,64,362,151,293,153,1.8,1],
      [378,82,334,14,234,27,229,104,2.4,2],
      [549,81,613,111,583,183,656,218,2.7,1],
      [559,73,679,96,556,146,641,235,1.9,2],
      [512,207,645,224,574,365,703,329,1.8,1]
    ],
    flares:[[368,117,84],[498,129,25],[547,151,23],[422,203,49],[494,263,53],[419,602,58],[480,567,58],[629,531,49],[313,1314,60]],
    straps:[
      [0xcd245d,0xff7196,19, 354,578, 218,764, 127,745, 103,939],
      [0x29233e,0xf54581,14, 673,546, 748,634, 844,744, 846,957]
    ]
  },
  jin:{
    ink:[0x2c2843,0xaea0ff,0xffdf16],
    strands:[
      [529,44,464,51,493,101,439,110,2.0,2],
      [531,32,469,26,476,126,421,120,1.9,0],
      [510,75,475,80,493,128,457,136,1.8,2],
      [617,56,666,86,634,116,687,132,2.2,0],
      [553,33,610,69,664,47,708,112,1.8,1],
      [625,63,679,91,645,111,697,112,1.8,1]
    ],
    flares:[[490,211,70],[606,219,68],[543,102,21],[589,89,18],[559,297,43],[675,250,64],[495,442,69],[425,526,63],[323,1371,36]],
    straps:[
      [0x36354b,0xffdc06,23, 407,493, 327,647, 49,646, 8,901],
      [0xb69f10,0xffed1e,9, 362,540, 329,774, 48,737, 6,987],
      [0x18182d,0xaea66d,17, 662,495, 680,688, 823,653, 812,877]
    ]
  },
  nova:{
    ink:[0x7d3038,0xe46620,0xffbc5c],
    strands:[
      [391,86,345,68,331,138,285,81,2.1,1],
      [551,146,583,225,742,169,820,260,2.3,1],
      [551,165,612,319,758,126,846,323,2.2,2],
      [545,160,599,280,783,153,879,341,2.1,1],
      [535,86,620,274,720,169,832,266,1.9,0],
      [548,157,622,376,772,163,844,373,1.9,1]
    ],
    flares:[[444,155,21],[495,133,19],[461,56,73],[357,244,68],[476,248,70],[364,573,69],[570,576,61],[243,1259,44],[627,1367,42]],
    straps:[
      [0x2b4142,0x59be88,18, 193,405, 178,551, 57,571, 62,743],
      [0x4e3c36,0xf78836,12, 605,502, 706,586, 728,540, 761,748]
    ]
  },
  echo:{
    ink:[0x165b77,0x2ebfbf,0xa9ffff],
    strands:[
      [441,78,412,102,362,117,393,179,2.1,1],
      [441,83,401,102,374,86,346,154,1.7,2],
      [519,63,569,57,604,80,592,145,2.1,1],
      [525,69,569,77,554,151,605,136,1.7,2]
    ],
    flares:[[522,37,54],[478,205,64],[467,115,19],[511,99,19],[417,381,44],[497,656,88],[557,773,43],[287,1334,48]],
    straps:[
      [0x15305f,0x66ebec,16, 568,592, 707,628, 733,751, 736,877]
    ]
  }
}

const steps=22
const vert=`
  attribute vec3 base;
  attribute vec3 foil;
  varying vec2 xy;
  varying vec3 ink;
  varying vec3 accent;
  void main(){
    xy=uv;ink=base;accent=foil;
    gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);
  }`
const frag=`
  varying vec2 xy;varying vec3 ink;varying vec3 accent;
  uniform float seconds,alpha;
  void main(){
    float s=xy.y;
    float fold=sin(10.2*s-2.87*seconds+cos(1.5*s+seconds));
    float g=1.-smoothstep(.49,.93,abs(xy.x));
    float edge=1.-smoothstep(.025,.26,abs(.705-xy.x));
    float weave=.825+.08*cos(s*187.);
    float stamp=step(.75,s)*step(s,.902)*smoothstep(.43,.58,cos(s*123.+.96*xy.x));
    float tape=step(.936,s);
    vec3 tone=mix(ink,accent,clamp(.63*edge+.97*stamp+.82*tape,0.,1.));
    vec3 cloth=tone*weave*(.67+.405*fold)+vec3(.43,.48,.64)*edge*pow(.5+.5*fold,4.)*.55;
    gl_FragColor=vec4(cloth,mix(.91,1.,g)*alpha);
    #include <colorspace_fragment>
  }`

export function straps(quad,key) {
  const profile=silhouettes[key]
  if(!profile?.straps)return
  const k=quad.geometry.parameters.height/1536
  const coord=[],index=[],tex=[],inks=[],foil=[],bones=[]
  for(const [i,line] of profile.straps.entries()){
    const [color,tip,width,...a]=line,col=new Color(color),trim=new Color(tip)
    const bone=[]
    let previous
    for(let j=0;j<=steps;j++){
      const s=j/steps,u=1-s
      const sample=d=>u*u*u*a[d]+3*u*u*s*a[d+2]+3*u*s*s*a[d+4]+s*s*s*a[d+6]
      const x=sample(0)-512,y=768-sample(1)
      const b=coord.length/3
      if(previous){
        const dx=x-previous.x,dy=y-previous.y
        previous.angle=Math.atan2(dy,dx)
        previous.length=Math.sqrt(dx*dx+dy*dy)
      }
      previous={x,y,b,s,w:width*.5}
      bone.push(previous)
      for(const d of [-1,1]){
        coord.push(0,0,0);tex.push(d,s)
        inks.push(col.r,col.g,col.b);foil.push(trim.r,trim.g,trim.b)
      }
      if(j)index.push(b-2,b-1,b,b,b-1,b+1)
    }
    bone[steps].angle=bone[steps-1].angle
    bone[steps].length=0
    bones.push(bone)
  }
  const uniforms={seconds:{value:0},alpha:{value:0}}
  const geo=new BufferGeometry()
  const position=new BufferAttribute(new Float32Array(coord),3)
  geo.setAttribute('position',position)
  for(const [name,list,n] of [['uv',tex,2],['base',inks,3],['foil',foil,3]])geo.setAttribute(name,new BufferAttribute(new Float32Array(list),n))
  geo.setIndex(index)
  const mesh=new Mesh(geo,new ShaderMaterial({
    uniforms, vertexShader:vert, fragmentShader:frag, transparent:true, depthWrite:false,side:DoubleSide,forceSinglePass:true
  }))
  mesh.renderOrder=-.2;mesh.frustumCulled=false
  quad.add(mesh)
  return {
    tick(time,alpha,order){
      uniforms.seconds.value=time
      uniforms.alpha.value=alpha
      mesh.visible=alpha>.01
      mesh.renderOrder=order-.18
      if(!mesh.visible)return
      for(let i=0;i<bones.length;i++){
        let {x,y}=bones[i][0],z=-4
        for(const {s,b,length,angle,w} of bones[i]){
          const phase=time*2.38-5.2*s+i*.81
          const lean=angle+s*(.37*Math.sin(phase)+.179*Math.cos(phase*1.43)+.11*Math.sin(.91*time+.7*i))
          const pitch=s*.24*Math.cos(.79*phase)
          const curl=(.14+.98*s)*Math.sin(phase*1.26+1)
          const dx=Math.cos(lean),dy=Math.sin(lean),fx=w*Math.cos(curl)
          const px=-dy*fx,py=dx*fx,pz=w*Math.sin(curl)
          position.setXYZ(b,(x-px)*k,(y-py)*k,(z-pz)*k)
          position.setXYZ(b+1,(x+px)*k,(y+py)*k,(z+pz)*k)
          x+=dx*length*Math.cos(pitch);y+=dy*length*Math.cos(pitch);z+=length*Math.sin(pitch)
        }
      }
      position.needsUpdate=true
    },
    dispose(){mesh.removeFromParent();mesh.material.dispose();geo.dispose()}
  }
}
