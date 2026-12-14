// A small procedural mesh builder for the NIX-08 demo. Authoring dimensions are millimetres.
import * as T from 'three'
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js'
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js'
import { Document, NodeIO } from '@gltf-transform/core'
import { decals, makeTextures } from './actors-textures.mjs'

export const V = a => a?.isVector3 ? a.clone() : new T.Vector3(...a)
export const Q = a => a?.isQuaternion ? a.clone() : new T.Quaternion().setFromEuler(new T.Euler(...a.map(v=>v*Math.PI/180)))
export const rot = (v, q) => V(v).applyQuaternion(Q(q))
export const add = (a,b) => V(a).add(V(b)).toArray()
export const sub = (a,b) => V(a).sub(V(b)).toArray()
export const mul = (a,n) => V(a).multiplyScalar(n).toArray()
export const mix = (a,b,f) => V(a).lerp(V(b),f).toArray()
const {sin,cos,PI} = Math
const origin = [0,0,0]
const channel = x=>Math.min(255,Math.max(0,Math.round(x*255)))

const presets = {
  shell: { name:'Ceramic lacquer', metal:.23, rough:.32, tex:'enamel' },
  vinyl: { name:'Matte vinyl', metal:.07, rough:.55 },
  steel: { name:'Brushed alloy', metal:.75, rough:.37, mr:'steel' },
  nylon: { name:'Ripstop nylon', metal:.065, rough:.52, tex:'weave', normal:'nylon', strength:.67 },
  cloth: { name:'Ballistic fabric', metal:.055, rough:.86, tex:'weave', normal:'nylon', strength:.91 },
  mesh: { name:'Acoustic grille', metal:.48, rough:.44, tex:'panel' },
  smoke: { name:'Smoked display', metal:.43, rough:.17 },
  cyan: { name:'Aqua phosphor', metal:.09, rough:.24, glow:[.034,.78,.78] },
  warm: { name:'Amber diode', metal:.08, rough:.3, glow:[.93,.19,.022] },
  pearl: { name:'Light guide', metal:.13, rough:.25, glow:[.64,.76,.77] },
  blue: { name:'Backlit buttons', metal:.16, rough:.31, glow:[.005,.18,.25] },
  ink: { name:'Transfer print', metal:.04, rough:.62, tex:'atlas', mask:true }
}
export const paint=(key,color)=>[key,color]

function ringGeometry(rows, segments, shape, warp) {
  const p=[],uv=[],indices=[]
  const spow=x=>Math.sign(x)*Math.pow(Math.abs(x),shape)
  const length=rows.length
  const stride=segments+1
  const vMin=rows[0][0], dy=rows[length-1][0]-vMin
  for (let j=0;j<length;j++) {
    const [y,rx,rz=rx,cx=0,cz=0]=rows[j]
    const v=(y-vMin)/(dy||1)
    for(let i=0;i<=segments;i++){
      const u=i/segments, angle=(u-.5)*2*PI, point=[cx+rx*spow(sin(angle)),y,cz+rz*spow(cos(angle))]
      p.push(...(warp ? warp(point,angle,v,j,i) : point))
      uv.push(u,v)
      if(i===segments || j===length-1)continue
      const a=j*stride+i
      indices.push(a,a+1,a+stride,a+1,a+stride+1,a+stride)
    }
  }
  const geo=new T.BufferGeometry()
  geo.setAttribute('position',new T.Float32BufferAttribute(p,3))
  geo.setAttribute('uv',new T.Float32BufferAttribute(uv,2))
  geo.setIndex(indices)
  geo.computeVertexNormals()
  const n=geo.attributes.normal
  const first=new T.Vector3(),last=new T.Vector3()
  for(let j=0;j<length;j++){
    const a=j*stride,b=a+segments
    first.fromBufferAttribute(n,a).add(last.fromBufferAttribute(n,b)).normalize()
    n.setXYZ(a,first.x,first.y,first.z)
    n.setXYZ(b,first.x,first.y,first.z)
  }
  return geo
}

function extruded(points, depth, bevel, corner=0) {
  const shape = new T.Shape()
  const points2 = points.map(p=>new T.Vector2(...p))
  for(let i=0;i<points2.length;i++) {
    const v = points2[i], before = points2[(i+points2.length-1)%points2.length], next = points2[(i+1)%points2.length]
    const enter=v.clone().lerp(before,Math.min(.45,corner/v.distanceTo(before)))
    const leave=v.clone().lerp(next,Math.min(.45,corner/v.distanceTo(next)))
    if (i===0) shape.moveTo(enter.x,enter.y)
    else shape.lineTo(enter.x,enter.y)
    if(corner) shape.quadraticCurveTo(v.x,v.y,leave.x,leave.y)
  }
  shape.closePath()
  const geo=new T.ExtrudeGeometry(shape,{depth,bevelEnabled:bevel>0,bevelSegments:2,bevelThickness:bevel,bevelSize:bevel,curveSegments:3})
  geo.translate(0,0,-depth/2)
  const positions=geo.attributes.position
  const uv=geo.attributes.uv
  for(let i=0;i<positions.count;i++)uv.setXY(i,positions.getX(i)/192+.5,positions.getY(i)/192+.5)
  return mergeVertices(geo,1e-4)
}

class Brush {
  constructor(model,joint='Hips',p=origin,r=origin,blend=null) {
    this.model=model
    this.joint=joint
    this.p=V(p)
    this.q=Q(r)
    this.blend=blend
  }
  world(x) { return V(x).applyQuaternion(this.q).add(this.p).toArray() }
  at(x=origin,rot=origin) { return new Brush(this.model,this.joint,this.world(x),this.q.clone().multiply(Q(rot)),this.blend) }
  bone(joint,blend=null){return new Brush(this.model,joint,this.p,this.q,blend)}
  segment(a,b){
    const y=V(b).sub(V(a)).normalize()
    const x=y.clone().cross(Math.abs(y.z)<.97 ? new T.Vector3(0,0,1) : new T.Vector3(1,0,0)).normalize()
    const z=x.clone().cross(y).normalize()
    const q=new T.Quaternion().setFromRotationMatrix(new T.Matrix4().makeBasis(x,y,z))
    const frame=this.at(mix(a,b,.5),q)
    frame.length=V(a).distanceTo(V(b))
    return frame
  }
  append(material,geo,options={}) {
    const [key, color] = material
    const m=this.model
    const mat=m.groups[key] ||= {key,p:[],n:[],uv:[],c:[],j:[],w:[],i:[]}
    const idx=m.order.indexOf(this.joint)
    if(idx===-1)throw new Error('Unknown joint '+this.joint)
    const second=this.blend?m.order.indexOf(this.blend[0]):0
    if(second<0)throw new Error('Unknown blend joint '+this.blend[0])
    const rgb=new T.Color(color)
    const {position,normal,uv}=geo.attributes
    const start=mat.p.length/3
    const pos=new T.Vector3(), norm=new T.Vector3(), white=new T.Color()
    const range=options.stamp?decals[options.stamp]:null
    if(options.stamp&&!range)throw new Error('Missing graphic '+options.stamp)
    for(let i=0;i<position.count;i++){
      pos.fromBufferAttribute(position,i).applyQuaternion(this.q).add(this.p)
      norm.fromBufferAttribute(normal,i).applyQuaternion(this.q).normalize()
      if(!norm.lengthSq())norm.set(0,1,0)
      let u=uv?.getX(i)||0, v=1-(uv?.getY(i)||0)
      if(range){
        const [x,y,w,h]=range
        u=(x+u*w)/1024
        v=(y+v*h)/1024
      }
      mat.p.push(pos.x,pos.y,pos.z)
      mat.n.push(norm.x,norm.y,norm.z)
      mat.uv.push(u,v)
      white.copy(rgb)
      if(options.shade)white.multiplyScalar(options.shade(pos,norm,u,v))
      mat.c.push(white.r,white.g,white.b)
      const blend=this.blend ? channel(this.blend[1](pos,u,v)) : 0
      mat.j.push(idx,second,0,0)
      mat.w.push(255-blend,blend,0,0)
    }
    const indices=geo.index?.array
    const count=indices?.length ?? position.count
    for(let i=0;i<count;i+=3) {
      const a=start+(indices?indices[i]:i), b=start+(indices?indices[i+1]:i+1), c=start+(indices?indices[i+2]:i+2)
      if(a!==b&&a!==c&&b!==c)mat.i.push(a,b,c)
    }
    geo.dispose()
    return this
  }
  box(material,center,size,r=2,rot=origin,segments=1){
    const geo = r>0 ? mergeVertices(new RoundedBoxGeometry(...size,segments,r),1e-4) : new T.BoxGeometry(...size)
    return this.at(center,rot).append(material,geo)
  }
  oval(material,center,radii,rot=origin,n=16) {
    const geo=new T.SphereGeometry(1,n,Math.max(5,Math.floor(n*.64)))
    geo.scale(...radii)
    return this.at(center,rot).append(material,geo)
  }
  profile(material,rows,{n=32,power=1,warp,shade}={}){
    return this.append(material,ringGeometry(rows,n,power,warp),{shade})
  }
  arc(material,center,r,t,rot=origin,start=0,length=360,n=32,sides=7){
    const geo=new T.TorusGeometry(r,t,sides,n,length*PI/180)
    geo.rotateZ(start*PI/180)
    return this.at(center,rot).append(material,geo)
  }
  circle(material,center,r,d,rot=origin,n=28,top=r){
    const geo=new T.CylinderGeometry(top,r,d,n)
    geo.rotateX(PI/2)
    return this.at(center,rot).append(material,geo)
  }
  cyl(material,center,r,d,rot=origin,n=22,top=r){
    return this.at(center,rot).append(material,new T.CylinderGeometry(top,r,d,n))
  }
  rope(material,points,r,n=Math.max(5,points.length*2),sides=6,loop=false){
    const curve=new T.CatmullRomCurve3(points.map(V),loop,'catmullrom',.47)
    return this.append(material,new T.TubeGeometry(curve,n,r,sides,loop))
  }
  rod(material,a,b,r,n=9,top=r){
    const f=this.segment(a,b)
    return f.cyl(material,origin,r,f.length,origin,n,top)
  }
  plate(material,center,xy,d,bevel=1,corner=2,rot=origin){
    return this.at(center,rot).append(material,extruded(xy,d,bevel,corner))
  }
  visor(material,center,xy,d,bevel,corner,cx=.0013,cy=.0011){
    const geo=extruded(xy,d,bevel,corner)
    const p=geo.attributes.position, n=geo.attributes.normal, v=new T.Vector3()
    for(let i=0;i<p.count;i++){
      const x=p.getX(i), y=p.getY(i), z=p.getZ(i)
      p.setXYZ(i,x,y,z-cx*x*x-cy*y*y)
      v.fromBufferAttribute(n,i)
      v.x+=2*cx*x*v.z
      v.y+=2*cy*y*v.z
      v.normalize()
      n.setXYZ(i,v.x,v.y,v.z)
    }
    return this.at(center).append(material,geo)
  }
  stamp(name,center,w,h,rot=origin,warp){
    const geo=new T.PlaneGeometry(w,h,warp?24:1,warp?8:1)
    if(warp) {
      const p=geo.attributes.position
      for(let i=0;i<p.count;i++)p.setXYZ(i,...warp(p.getX(i),p.getY(i)))
      geo.computeVertexNormals()
    }
    return this.at(center,rot).append(paint('ink',0xffffff),geo,{stamp:name})
  }
}

export class Model {
  constructor(){
    this.groups={}
    this.order=[]
    this.bones={}
    this.clips=[]
    this.draw=new Brush(this)
  }
  joint(name,parent,point) {
    const bone={name,parent,point}
    this.bones[name]=bone
    this.order.push(name)
    return bone
  }
  clip(name,duration,samples,fn) {
    const durationFrames=Math.round(duration*samples)
    const times=[],tracks={}
    for(let i=0;i<=durationFrames;i++){
      const f=i/durationFrames
      times.push(f*duration)
      for(const [key,values] of Object.entries(fn(f, f*duration))){
        const [name,property='rotation']=key.split('.')
        const node=this.bones[name]
        if(!node)throw new Error('Unknown clip target '+key)
        const track=tracks[key] ||= {node,property,data:[]}
        let array=values
        if(property==='rotation')array=Q(values).toArray()
        if(property==='translation'){
          const bind=node.parent ? sub(node.point,this.bones[node.parent].point) : node.point
          array=mul(add(bind,values),.001)
        }
        track.data.push(...array)
      }
    }
    this.clips.push({name,times,tracks:Object.values(tracks)})
  }
  async export(file,{skin=true,animated=true}={}) {
    const document=new Document()
    const scene=document.createScene('Phase FM / NIX-08')
    document.getRoot().setDefaultScene(scene)
    const buffer=document.createBuffer()
    const accessor=(type,data,normalized=false)=>document.createAccessor().setType(type).setArray(data).setNormalized(normalized).setBuffer(buffer)
    const mesh=document.createMesh('NIX-08')
    const frame=document.createNode('NIX_08').setMesh(mesh)
    scene.addChild(frame)
    if(skin){
      const rig=document.createSkin('Studio rig')
      const inv=[]
      for(const name of this.order) {
        const b=this.bones[name]
        const anchor=b.parent?this.bones[b.parent].point:origin
        const node=b.node=document.createNode('mixamorig'+name).setTranslation(mul(sub(b.point,anchor),.001))
        if(b.parent)this.bones[b.parent].node.addChild(node)
        else { scene.addChild(node); rig.setSkeleton(node) }
        rig.addJoint(node)
        inv.push(...new T.Matrix4().makeTranslation(...mul(b.point,-.001)).toArray())
      }
      rig.setInverseBindMatrices(accessor('MAT4',new Float32Array(inv)))
      frame.setSkin(rig)
      if(animated)for(const clip of this.clips){
        const anim=document.createAnimation(clip.name)
        const input=accessor('SCALAR',new Float32Array(clip.times))
        for(const track of clip.tracks) {
          const output=accessor(track.property==='rotation'?'VEC4':'VEC3',new Float32Array(track.data))
          const sam=document.createAnimationSampler().setInput(input).setOutput(output).setInterpolation('LINEAR')
          const channel=document.createAnimationChannel().setSampler(sam).setTargetNode(track.node.node).setTargetPath(track.property)
          anim.addSampler(sam).addChannel(channel)
        }
      }
    }
    const images=await makeTextures()
    const maps={}
    const texture=name=>maps[name] ||= document.createTexture(name).setImage(images[name]).setMimeType('image/png')
    let vertices=0,triangles=0
    for(const group of Object.values(this.groups)){
      const {p,n,uv,c,j,w,i,key}=group
      const spec=presets[key]
      if(!spec)throw new Error('Unknown finish '+key)
      const mat=document.createMaterial(spec.name).setMetallicFactor(spec.metal).setRoughnessFactor(spec.rough)
      if(spec.glow)mat.setEmissiveFactor(spec.glow)
      if(spec.tex)mat.setBaseColorTexture(texture(spec.tex))
      if(spec.normal)mat.setNormalTexture(texture(spec.normal)).setNormalScale(spec.strength)
      if(spec.mr)mat.setMetallicRoughnessTexture(texture(spec.mr))
      if(spec.mask)mat.setAlphaMode('MASK').setAlphaCutoff(.35).setDoubleSided(true)
      const prim=document.createPrimitive().setMaterial(mat)
      prim.setAttribute('POSITION',accessor('VEC3',new Float32Array(p.map(x=>x*.001))))
      prim.setAttribute('NORMAL',accessor('VEC3',new Float32Array(n)))
      prim.setAttribute('COLOR_0',accessor('VEC3',new Uint8Array(c.map(channel)),true))
      if(spec.tex||spec.mr) {
        const valid=uv.every(x=>x>=0&&x<=1)
        prim.setAttribute('TEXCOORD_0',accessor('VEC2',valid?new Uint16Array(uv.map(v=>Math.round(65535*v))):new Float32Array(uv),valid))
      }
      if(skin){
        prim.setAttribute('JOINTS_0',accessor('VEC4',new Uint8Array(j)))
        prim.setAttribute('WEIGHTS_0',accessor('VEC4',new Uint8Array(w),true))
      }
      const Idx=p.length/3>65534?Uint32Array:Uint16Array
      prim.setIndices(accessor('SCALAR',new Idx(i)))
      mesh.addPrimitive(prim)
      vertices+=p.length/3
      triangles+=i.length/3
    }
    const io=new NodeIO()
    await io.write(file,document)
    console.log(file, {vertices,triangles,materials:Object.keys(this.groups).length,bones:skin?this.order.length:0})
  }
}
