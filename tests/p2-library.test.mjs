import test from 'node:test'
import assert from 'node:assert/strict'
import {
  actorVersion,builtins,candidates,clone,defaults,draw,firstAppearance,hasVersions,library,profile
} from '../src/core/pool.js'
import {CardMaker} from '../src/ui/maker.js'

const card=id=>builtins.find(c=>c.id===id)
const solo=id=>card(id).actors[0]
const editor=(source,data=profile())=>new CardMaker({data,cards:library(data),refresh(){}},source)

test('两种造型共用演员和卡片，不增加候选数，保留原编排和排除名单',()=>{
  const cfg=defaults()
  const group=g=>candidates(builtins,cfg,g).map(c=>c.id)
  assert.deepEqual(group('S'),['crew','bobo','aya','rix','jin'])
  assert.deepEqual(group('A'),['nova','nix'])
  assert.deepEqual(group('B'),['o0','o1','o2','o3','o4','o5','vinyl','echo'])
  const cast=draw(cfg,builtins).cards[8].actors
  assert.deepEqual(cast.map(a=>[a.id,a.kind]),[['aya','image'],['rix','image'],['jin','image']])
  for(const c of builtins.filter(c=>c.type==='person')){
    for(const a of c.actors){
      assert.deepEqual(a,solo(a.id))
      assert.equal(a.kind,'image')
      assert.equal(a.src,'./cast/'+a.id+'.webp')
      assert.ok(!a.alternate&&!a.thumb&&!a.rigged)
    }
  }
  for(const a of [...cast.slice(0,2),solo('nix')]){
    const model=actorVersion(a,'model')
    assert.equal(model.src,'./actors/'+a.id+'.glb')
    assert.equal(model.thumb,'./actors/'+a.id+'.webp')
    assert.equal(model.animation,'auto')
    assert.deepEqual(model.animations,a.id==='nix'?['Idle · 待机','Pulse · 律动','Cue · 监听']:['FM Idle'])
    assert.equal(model.rigged,true)
  }
  cfg.excluded=['crew','rix','jin','bobo']
  cfg.mode='random';cfg.rates={S:100,A:0,B:0}
  assert.ok(draw(cfg,builtins).cards.every(c=>c.id==='aya'))
  cfg.excluded=['crew','aya','rix','jin']
  assert.ok(draw(cfg,builtins).cards.every(c=>c.id==='bobo'))
})

test('三人改编只切当前成员，两位的立绘取景和动画参数独立，右侧烬不变',()=>{
  const original=clone(card('crew')),form=editor(card('crew'))
  assert.notEqual(form.card.id,original.id)
  form.setVersion('image')
  assert.equal(form.dirty,false)
  form.setVersion('model')
  form.a.name='中场';form.a.scale=1.08;form.a.yaw=-23;form.a.animation='still'
  form.setVersion('image')
  assert.equal(form.dirty,true)
  assert.equal(form.a.name,'中场')
  assert.equal(form.a.scale,1.08)
  assert.deepEqual(form.a.face,[.412,.108])
  assert.deepEqual(form.a.portraitFace,[.49,.304])
  assert.equal(form.a.eyelids,'aya')
  assert.equal(form.a.thumb,undefined)
  form.a.face[0]=.45
  form.swapActor(1)
  assert.deepEqual(form.a,original.actors[1])
  form.setVersion('image')
  assert.deepEqual(form.a.portraitFace,[.559,.218])
  assert.equal(form.a.eyelids,'rix')
  form.swapActor(2)
  form.setVersion('model')
  assert.deepEqual(form.a,original.actors[2])
  form.swapActor(0)
  form.setVersion('model')
  assert.equal(form.a.animation,'still')
  assert.equal(form.a.yaw,-23)
  assert.equal(form.a.name,'中场')
  assert.equal(form.a.portrait,undefined)
  assert.equal(form.card.actors[1].kind,'image')
  assert.deepEqual(card('crew'),original)
  assert.deepEqual(actorVersion(solo('aya'),'image').face,[.412,.108])
})

test('旧立绘卡仍能编辑，反复切换和保存后保留原用户图层，不污染历史',async()=>{
  const old=clone(solo('aya'))
  delete old.alternate
  delete old.cel
  old.portrait=new Blob(['my-portrait'],{type:'image/png'})
  old.ownPortrait=true
  old.portraitFace=[.35,.24]
  old.hair=new Blob(['my-hair'],{type:'image/webp'})
  const data=profile()
  data.cards=[{...card('aya'),id:'custom',name:'原图',actors:[old]}]
  data.config.slots[0]='custom'
  data.last=draw(data.config,library(data))
  const form=editor(data.cards[0],data)
  assert.equal(form.a.kind,'image')
  assert.equal(form.personal,true)
  assert.equal(firstAppearance(data.config,library(data),8)[0].first,0)
  for(let i=0;i<31;i++){
    form.setVersion(i%2?'image':'model')
    assert.equal(form.a.alternate.alternate,undefined)
  }
  form.a.yaw=19
  form.a.animation='FM Idle'
  data.cards[0]=clone(form.result())
  assert.equal(data.cards[0].id,'custom')
  assert.equal(data.cards[0].name,'原图')
  const reopened=editor(data.cards[0],data)
  assert.equal(reopened.a.kind,'model')
  assert.equal(reopened.a.yaw,19)
  assert.equal(reopened.a.animation,'FM Idle')
  reopened.setVersion('image')
  assert.deepEqual(reopened.a.portraitFace,[.35,.24])
  assert.equal(await reopened.a.portrait.text(),'my-portrait')
  assert.equal(await reopened.a.hair.text(),'my-hair')
  reopened.a.portraitFace[0]=.68
  assert.deepEqual(data.last.cards[0].actors[0],old)
  assert.deepEqual(data.cards[0].actors[0].alternate.portraitFace,[.35,.24])
})

test('名字或文件名相同的私有上传、其他角色和 B 级物件不显示内置开关',async()=>{
  const local={id:'aya',name:'绫',src:new Blob(['mine']),kind:'image',scale:.9}
  for(const actor of [local,solo('jin'),solo('bobo'),solo('nova'),solo('echo'),solo('vinyl'),
    {...solo('aya'),id:'mine'}, {...solo('aya'),src:'blob:my-page/aya.glb'},
    {...solo('aya'),src:'./actors/rix.glb'}, {...solo('rix'),fileHash:'my-upload'}]){
    assert.equal(hasVersions(actor),false)
    assert.equal(actorVersion(actor,'image'),actor)
    assert.equal(actorVersion(actor,'model'),actor)
  }
  const data=profile()
  data.cards=[{...card('aya'),id:'private',actors:[local]}]
  const form=editor(card('crew'),data)
  const members=form.choices().filter(a=>a.id==='aya')
  assert.deepEqual(members,[local,solo('aya')])
  await form.chooseActor(members[0])
  form.setVersion('model')
  assert.equal(await form.a.src.text(),'mine')
  await form.chooseActor(members[1])
  assert.equal(form.a.kind,'image')
  form.setVersion('model')
  assert.equal(form.a.kind,'model')
  assert.equal(form.a.thumb,'./actors/aya.webp')
  form.setVersion('image')
  assert.equal(form.a.portrait,'./cast/aya-face.webp')
})

test('从三人切到单人或 B 级物件再返回仍保留每位角色的选择',()=>{
  const form=editor(card('crew'))
  form.swapActor(1)
  form.setVersion('image')
  form.a.portraitFaceSize=.26
  form.chooseGrade('B')
  assert.equal(form.a.id,'aya')
  form.setVersion('image')
  form.toggleObject(true)
  assert.equal(hasVersions(form.a),false)
  form.toggleObject(false)
  assert.equal(form.a.src,'./cast/aya.webp')
  form.chooseGrade('S');form.limit(3)
  assert.deepEqual(form.card.actors.map(a=>a.kind),['image','image','image'])
  assert.equal(form.card.actors[1].portraitFaceSize,.26)
  form.setVersion('model')
  assert.deepEqual(form.result().actors.map(a=>a.kind),['model','image','image'])
})
