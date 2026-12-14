// Coordinates are in pixels on the original drawings. A row is [x, top, bottom]
// or [y, left, right] for a vertical ribbon.
// Each panel starts with a welded edge at its root. The two long sides and the
// tip must pass through transparent pixels. Body and panels share a texture.
import { BufferGeometry, Float32BufferAttribute, Mesh, ShapeUtils, Vector2 } from 'three'

export const patterns={
  bobo:[
    {label:'satin',vertical:true,wave:2.21,drop:.24,twist:.21,phase:.74,
      rows:[[1015,784,859],[1036,780,879],[1076,776,938],[1114,774,978],[1196,768,1012],[1304,765,1013]]}
  ],
  aya:[
    {label:'ponytail',wave:2.52,drop:.124,twist:.104,phase:1.8,rows:[[689,93,470],[996,93,470]]},
    {label:'coat',wave:1.88,drop:.109,twist:.18,phase:3.1,rows:[[710,761,1170],[780,812,1230],[1010,844,1260]]}
  ],
  rix:[
    {label:'pigtail',wave:3.44,drop:.31,twist:.23,phase:.1,rows:[[365,6,181],[248,6,181]]}
  ],
  jin:[
    {label:'coat',wave:2.03,drop:.146,twist:.18,phase:.89,rows:[[287,560,1058],[264,570,1087],[218,595,1110],[16,585,1110]]},
    {label:'fringe',wave:3.18,drop:.195,twist:.14,phase:.59,rows:[[492,8,150],[485,8,149],[478,8,149],[417,8,137]]}
  ],
  nova:[
    {label:'braids',wave:2.68,drop:.151,twist:.11,phase:1.02,rows:[[611,155,244],[683,159,241],[710,158,251],[720,170,290],[773,170,342],[820,174,393],[883,192,403],[968,200,438]]}
  ],
  echo:[
    {label:'locks',wave:2.65,drop:.202,twist:.21,phase:.25,rows:[[410,23,176],[337,42,204]]}
  ],
  'rix-face':[
    {label:'pigtail',wave:3.44,drop:.244,twist:.17,phase:.1,rows:[[422,5,301],[246,5,307]]}
  ],
  'jin-face':[
    {label:'fringe',wave:3.18,drop:.181,twist:.13,phase:.59,rows:[[480,20,283],[464,26,284],[452,30,284],[429,32,278],[323,44,278]]}
  ]
}
function outline(rows,vertical=false) {
  const point=(x,y)=>vertical?new Vector2(y,x):new Vector2(x,y)
  return [...rows.map(([x,y])=>point(x,y)),...rows.map(([x,,y])=>point(x,y)).reverse()]
}

function subdivide(rows) {
  const stations=[rows[0]]
  for(let j=1;j<rows.length;j++){
    const a=rows[j-1],b=rows[j]
    const n=Math.ceil(Math.abs(a[0]-b[0])/12)
    for(let i=1;i<=n;i++)stations.push(a.map((v,k)=>v+(b[k]-v)*i/n))
  }
  return stations
}

// A strip is made of linked, equal-rest-length spans. Integrate their unit
// tangents from the pinned root and rotate the crossbars out of the drawing
// plane. No frame history is needed when scrubbing, replaying or exporting.
function panel(quad,spec,unit,width,height){
  const spans=subdivide(spec.rows)
  const vertical=spec.vertical
  if(vertical) [width,height]=[height,width]
  const [x0,top,bottom]=spans[0],y0=(top+bottom)*.5
  const position=new Float32BufferAttribute(new Float32Array(spans.length*6),3)
  const uv=[],faces=[]
  for(let i=0;i<spans.length;i++){
    const [x,lo,hi]=spans[i],v=i*2
    if(vertical)uv.push(lo/height,1-x/width,hi/height,1-x/width)
    else uv.push(x/width,1-lo/height,x/width,1-hi/height)
    if(i)faces.push(v-2,v-1,v,v-1,v+1,v)
  }
  const geo=new BufferGeometry()
  geo.setAttribute('position',position)
  geo.setAttribute('uv',new Float32BufferAttribute(uv,2))
  geo.setIndex(faces)
  const leaf=new Mesh(geo,quad.material)
  leaf.name='Cel · '+spec.label
  leaf.frustumCulled=false
  quad.add(leaf)
  const length=spans.at(-1)[0]-x0
  const {cos,sin}=Math
  function tick(t,energy,attack,order) {
    leaf.renderOrder=order
    const beat=t*spec.wave+spec.phase
    let x=x0-width*.5,y=height*.5-y0,z=0
    for(let i=0;i<spans.length;i++){
      const [pixel,lo,hi]=spans[i],s=(pixel-x0)/length
      const gust=energy*(.72+.24*cos(1.47*t+spec.phase))
      const bend=s*spec.drop*(gust*(sin(beat-s*2.94)+.27*sin(beat*1.96-s*4.18))-.82*attack)
      const twist=s*spec.twist*(gust*cos(.88*beat-1.74*s)+.46*attack)
      const yaw=.73*s*spec.twist*(gust*sin(.82*beat-2.24*s)+.38*attack)
      if(i){
        const step=pixel-spans[i-1][0]
        x+=step*cos(bend)*cos(yaw)
        y+=step*sin(bend)*cos(yaw)
        z+=step*sin(yaw)
      }
      const across=(j,delta)=>{
        const along=(x-delta*sin(yaw)*sin(twist))*unit, cross=(y+delta*cos(twist))*unit
        position.setXYZ(i*2+j,vertical?-cross:along,vertical?-along:cross,
          (z+delta*cos(yaw)*sin(twist))*unit)
      }
      across(0,y0-lo);across(1,y0-hi)
    }
    position.needsUpdate=true
  }
  tick(0,0,0,0)
  return {tick,dispose(){leaf.removeFromParent();geo.dispose()}}
}

export function cutCels(quad,key) {
  const pattern=patterns[key]
  if(!pattern)return
  const {width,height}=quad.material.uniforms.art.value.image
  const unit=quad.geometry.parameters.height/height
  const boundary=outline([[0,0,height],[width,0,height]])
  const holes=pattern.map(p=>outline(p.rows,p.vertical))
  const points=[...boundary,...holes.flat()]
  const geo=new BufferGeometry()
  geo.setAttribute('position',new Float32BufferAttribute(points.flatMap(p=>[(p.x-width/2)*unit,(height/2-p.y)*unit,0]),3))
  geo.setAttribute('uv',new Float32BufferAttribute(points.flatMap(p=>[p.x/width,1-p.y/height]),2))
  geo.setIndex(ShapeUtils.triangulateShape(boundary,holes).flat())
  geo.parameters=quad.geometry.parameters
  quad.geometry.dispose();quad.geometry=geo
  const pieces=pattern.map(p=>panel(quad,p,unit,width,height))
  return {
    tick(time,still,age,order){
      const attack=still||age<0?0:Math.exp(-4.9*age)*Math.sin(14.7*age)*2.3
      for(const piece of pieces)piece.tick(time,still?0:1,attack,order)
    },
    dispose(){for(const piece of pieces)piece.dispose()}
  }
}
