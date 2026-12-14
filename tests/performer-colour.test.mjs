import test from 'node:test'
import assert from 'node:assert/strict'
import {readFile} from 'node:fs/promises'

// Validate the checked-in binaries, including the streams most likely to
// disappear when a DCC package re-exports a character with default options.
for(const id of ['aya','rix']){
  test(id+' · 面部顶点色、独立材质遮罩和三条表情曲线随 GLB 一起交付',async()=>{
    const bytes=await readFile(new URL('../public/actors/'+id+'.glb',import.meta.url))
    assert.equal(bytes.toString('ascii',0,4),'glTF')
    assert.equal(bytes.readUInt32LE(8),bytes.length)
    const end=20+bytes.readUInt32LE(12)
    const model=JSON.parse(bytes.toString('utf8',20,end))
    assert.equal(model.asset.extras.phasePerformer,id)
    assert.ok(model.images.every(i=>Number.isInteger(i.bufferView)))
    const body=model.meshes.find(m=>m.name==='FM Wardrobe').primitives[0]
    const {POSITION,COLOR_0,_FM_SHADE}=body.attributes
    const vertexCount=model.accessors[POSITION].count
    const readRGBA=index=>{
      const acc=model.accessors[index]
      assert.equal(acc.count,vertexCount)
      assert.ok(acc.normalized && acc.componentType===5121 && acc.type==='VEC4')
      const view=model.bufferViews[acc.bufferView]
      const base=end+8+(view.byteOffset||0)+(acc.byteOffset||0)
      return (i,c)=>bytes[base+i*(view.byteStride||4)+c]
    }
    const color=readRGBA(COLOR_0),mask=readRGBA(_FM_SHADE)
    let castShadow=0,unlit=0
    for(let i=0;i<vertexCount;i++){
      assert.equal(color(i,3),255)
      assert.equal(mask(i,3),id==='rix'?255:0)
      if(mask(i,1)>160 && color(i,1)<225)castShadow++
      if(color(i,0)===255&&color(i,1)===255&&color(i,2)===255)unlit++
    }
    assert.ok(castShadow>20,'Lost the shadow colours on the head')
    assert.ok(unlit>vertexCount*.8,'Contact shading leaked beyond the head')
    const clip=model.animations.find(a=>a.name==='FM Idle')
    const ch=clip.channels.find(c=>c.target.path==='weights')
    const face=model.meshes[model.nodes[ch.target.node].mesh]
    assert.deepEqual(face.extras.targetNames,['Blink','Glance','Smile'])
    const prim=face.primitives[0]
    assert.equal(model.materials[prim.material].name,'FM Eyes')
    assert.equal(prim.targets.length,3)
    const {input,output}=clip.samplers[ch.sampler]
    assert.equal(model.accessors[output].count,model.accessors[input].count*3)
    assert.deepEqual(model.accessors[input].max,[8])
  })
}
