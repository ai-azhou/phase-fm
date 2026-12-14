import test from 'node:test'
import assert from 'node:assert/strict'
import {forecast} from '../src/core/reel.js'
import {builtins,defaults,draw} from '../src/core/pool.js'
import {firstTurn,revealCue,towerCue} from '../src/stage/direction.js'
import {score} from '../src/core/timing.js'

test('预示按十连实际结果，包括保底生成的卡片',()=>{
  for(const [card,expected]of [['o0','B'],['echo','B'],['nova','A'],['nix','A'],['crew','S'],['jin','S'],['bobo','S']]){
    for(let i=0;i<10;i++){
      const cfg=defaults()
      cfg.slots=Array(10).fill('o0')
      cfg.slots[i]=card
      assert.equal(forecast(score(draw(cfg,builtins)).grades),expected)
    }
  }
  for(const [guarantee,grade]of [['none','B'],['A','A'],['S','S']]){
    const run=draw({...defaults(),mode:'random',guarantee},builtins,()=>.99)
    assert.equal(forecast(score(run).grades),grade)
  }
})
test('塔顶俯摇、锁屏金光、第一张入场的时间窗独立',()=>{
  assert.equal(towerCue(0,2).pull,0)
  assert.ok(towerCue(1,2).pull>.74)
  assert.equal(towerCue(2,2).pull,1)
  assert.ok(towerCue(3.456,2).exposure>1)
  for(const r of [0,1])assert.equal(towerCue(3.456,r).exposure,0)
  assert.equal(firstTurn(0),0)
  assert.ok(firstTurn(.5)>.79)
  assert.equal(firstTurn(1.4),1)
})
test('B 短促冷光，A 延迟面光，S 蓝影、反白、暖光及长焦点过渡',()=>{
  const at=(p)=>[0,1,2].map(g=>revealCue(g,p))
  const [b,a,s]=at(.1)
  assert.ok(b.punch<a.punch&&a.punch<s.punch)
  assert.ok(b.key>a.key&&a.key<s.key)
  assert.ok(at(.4)[2].halo>at(.4)[1].halo&&at(.4)[1].halo>at(.4)[0].halo)
  assert.ok(at(-.54)[2].blackout>.7)
  assert.equal(at(-.24)[2].blackout,0)
  assert.equal(at(-.18)[2].mono,1)
  assert.ok(at(-.18)[2].blur<.18)
  assert.ok(at(-.075)[2].blur>3.3)
  for(const cue of at(1.56))assert.equal(cue.key,1)
})
