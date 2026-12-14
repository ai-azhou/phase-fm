import test from 'node:test'
import assert from 'node:assert/strict'
import {builtins,currentProfile,defaults,demoGrades,draw,profile} from '../src/core/pool.js'
const old=()=>{
  const {presetVersion,...data}=profile()
  data.config.slots[7]='o5'
  data.last=draw(data.config,builtins)
  return data
}
test('未改编的旧预设进入双金，旧结算保留原来的一金',()=>{
  for(const slot of ['vinyl','o1']){
    const data=old()
    data.config.slots[6]=slot
    const updated=currentProfile(data)
    assert.deepEqual(updated.config,defaults())
    assert.equal(demoGrades.join(''),'BABBBBBSSB')
    assert.equal(data.config.slots[7],'o5')
    assert.equal(updated.last,data.last)
    assert.equal(updated.last.cards[7].id,'o5')
    assert.equal(updated.last.cards.filter(c=>c.grade==='S').length,1)
    assert.equal(currentProfile(updated),updated)
  }
})
test('已改位置、概率、保底或排除列表的卡池保持不变，不二次迁移',()=>{
  for(const edit of [
    c=>c.slots[1]='jin',c=>c.slots[8]=null,c=>c.mode='random',
    c=>c.guarantee='none',c=>c.rates={S:1,A:29,B:70},c=>c.excluded=['nix']
  ]){
    const data=old()
    edit(data.config)
    const saved=structuredClone(data.config)
    const next=currentProfile(data)
    assert.deepEqual(next.config,saved)
    assert.equal(next.last,data.last)
    assert.equal(next.cards,data.cards)
  }
  const back=profile()
  back.config.slots[7]='o5'
  assert.equal(currentProfile(back).config.slots[7],'o5')
})
