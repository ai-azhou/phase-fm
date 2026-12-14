import test from 'node:test'
import assert from 'node:assert/strict'
import {fileURLToPath} from 'node:url'
import {NodeIO,Logger,Verbosity} from '@gltf-transform/core'
import {Box3,Euler,MathUtils,Matrix4,Quaternion,QuaternionKeyframeTrack,Vector3,VectorKeyframeTrack} from 'three'

// World targets from rig/animate.py, in degrees. Individual parent joints
// counter-rotate during the idle loop, so Head's local rotation is insufficient.
const poses={aya:[-.6,-16.25,19.3],rix:[-9.1,17.2,-26.46]}
// Width and height relative to the eye joint spacing, in camera order
// in the frontal bind pose. The far eye has its own contour.
const cornealSizes={aya:[[.506,.161],[.526,.159]],rix:[[.558,.194],[.492,.178]]}
const io=new NodeIO().setLogger(new Logger(Verbosity.ERROR))
const duration=8
const frames=duration*30
function interpolant(channel,Track){
  const sampler=channel.getSampler()
  assert.equal(sampler.getInterpolation(),'LINEAR')
  const times=sampler.getInput().getArray()
  assert.equal(times[0],0)
  assert.equal(times.at(-1),duration)
  return new Track(channel.getTargetPath(),times,sampler.getOutput().getArray()).createInterpolant()
}

for(const [id,target] of Object.entries(poses)){
  const path=fileURLToPath(new URL('../public/actors/'+id+'.glb',import.meta.url))
  const root=(await io.read(path)).getRoot()
  const channels=root.listAnimations().find(c=>c.getName()==='FM Idle').listChannels()
  const head=root.listNodes().find(n=>n.getName()==='Head')

  test(id+' · 头部随躯干连续运动，世界空间的俯仰、转向与侧倾保持角色姿态',()=>{
    const chain=[]
    for(let bone=head;bone;bone=bone.getParentNode()){
      const rotation=channels.find(c=>c.getTargetNode()===bone&&c.getTargetPath()==='rotation')
      const track=rotation&&interpolant(rotation,QuaternionKeyframeTrack)
      chain.unshift(t=>new Quaternion().fromArray(track?track.evaluate(t):bone.getRotation()))
    }
    const samples=Array.from({length:frames+1},(_,i)=>{
      const q=new Quaternion()
      for(const at of chain)q.multiply(at(i/30))
      return q.normalize()
    })
    assert.ok(samples[0].angleTo(samples.at(-1))<1e-4,'Head rotation jumps across the loop')
    for(let i=1;i<=frames;i++){
      assert.ok(samples[i].angleTo(samples[i-1])<MathUtils.degToRad(1),'Head jumps at frame '+i)
    }
    // SciPy's extrinsic xyz rotation is Three's intrinsic ZYX.
    const angles=samples.slice(0,-1).map(q=>new Euler().setFromQuaternion(q,'ZYX'))
    for(const [i,axis] of ['x','y','z'].entries()){
      const values=angles.map(e=>MathUtils.radToDeg(e[axis]))
      const mean=values.reduce((a,b)=>a+b,0)/frames
      assert.ok(Math.abs(mean-target[i])<=.25,`Head ${axis} averaged ${mean.toFixed(2)}°`)
      assert.ok(Math.max(...values)-Math.min(...values)>.5,'Frozen head axis '+axis)
    }
  })

  test(id+' · 下颌与发束着色所需的绑定法线完整',()=>{
    const required=new Set(['FM Wardrobe','FM Eyes'])
    const n=new Vector3()
    for(const mesh of root.listMeshes()){
      for(const prim of mesh.listPrimitives()){
        const material=prim.getMaterial()?.getName()
        if(!['FM Wardrobe','FM Eyes'].includes(material))continue
        required.delete(material)
        const normals=prim.getAttribute('NORMAL')
        assert.equal(normals?.getCount(),prim.getAttribute('POSITION').getCount())
        const array=normals.getArray()
        for(let i=0;i<array.length;i+=3){
          const length=n.fromArray(array,i).length()
          assert.ok(Math.abs(length-1)<.001,material+' invalid normal at vertex '+i/3)
        }
      }
    }
    assert.equal(required.size,0,'Missing surface '+[...required])
  })

  test(id+' · 五官跟随头骨，眨眼、转动视线和微笑作用在对应部位',()=>{
    const weights=channels.find(c=>c.getTargetPath()==='weights')
    const face=weights.getTargetNode()
    let ancestor=face
    while(ancestor&&ancestor!==head)ancestor=ancestor.getParentNode()
    assert.equal(ancestor,head,'Face detached from Head')
    const curve=interpolant(weights,VectorKeyframeTrack)
    const keys=Array.from({length:frames+1},(_,i)=>Array.from(curve.evaluate(i/30)))
    assert.deepEqual(keys[0],keys.at(-1))
    assert.ok(keys.some(([blink])=>blink>.98),'No fully closed blink at 30 fps')
    const mesh=face.getMesh(), prim=mesh.listPrimitives()[0]
    const points=prim.getAttribute('POSITION')
    const bind=new Matrix4().fromArray(face.getWorldMatrix())
    const eyes=['RightEye','LeftEye'].map(name=>{
      const bone=head.listChildren().find(n=>n.getName()===name)
      return new Vector3().fromArray(bone.getWorldTranslation())
    })
    // Check the moving regions relative to the eye markers, not vertex
    // indices. New topology and small edits to the lids or lips are fine.
    const distance=eyes[0].distanceTo(eyes[1])
    const middle=eyes[0].clone().lerp(eyes[1],.5)
    const corneas=[new Box3(),new Box3()],lips=new Box3()
    for(const name of ['Blink','Glance','Smile']){
      const index=mesh.getExtras().targetNames.indexOf(name)
      const levels=keys.map(k=>k[index])
      assert.ok(Math.max(...levels)-Math.min(...levels)>.1,'Flat curve '+name)
      const delta=prim.listTargets()[index].getAttribute('POSITION')
      const sides=[0,0]
      for(let i=0;i<points.getCount();i++){
        const [dx,dy]=delta.getElement(i,[])
        const p=new Vector3().fromArray(points.getElement(i,[])).applyMatrix4(bind)
        const side=Number(p.x>middle.x)
        if(name==='Smile'){
          const below=(middle.y-p.y)/distance
          if(below>.45&&below<1.1&&Math.abs(p.x-middle.x)<.46*distance&&dy>0){
            lips.expandByPoint(p)
            if(dy>.00003)sides[side]++
          }
        }else if(p.distanceTo(eyes[side])<.38*distance){
          if(name==='Glance'&&dx!==0)corneas[side].expandByPoint(p)
          if(name==='Blink' ? dy<-.002 : Math.abs(dx)>.0002)sides[side]++
        }
      }
      assert.ok(sides.every(n=>n>=10),`${name} missing on one side: ${sides}`)
    }
    // Use the underlying corneal surfaces, including the sliver under the
    // lids. These bounds are in units of the distance between the eye joints.
    for(const [i,side] of corneas.entries()){
      const {x,y}=side.getSize(new Vector3()).divideScalar(distance)
      const [w,h]=cornealSizes[id][i]
      assert.ok(Math.abs(x-w)<.009&&Math.abs(y-h)<.006,
        `Eye ${i} corneal dimensions ${x.toFixed(3)} × ${y.toFixed(3)}`)
    }
    const width=lips.getSize(new Vector3()).x/distance
    const drop=(middle.y-lips.getCenter(new Vector3()).y)/distance
    assert.ok(Math.abs(width-(id==='aya'?.55:.67))<.04,'Smile lost its characteristic width')
    assert.ok(drop>.69&&drop<.79,'Check the space between eyes and mouth')
  })
}
