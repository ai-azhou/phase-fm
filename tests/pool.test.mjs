import test from 'node:test'
import assert from 'node:assert/strict'
import {builtins,checkPool,defaults,draw,byRank,badCard,candidates,firstAppearance,clone} from '../src/core/pool.js'
import {score,at,hold,EXIT,SHOTS} from '../src/core/timing.js'
let seed=53
const rng=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296}
const cases=[
 ['默认十连固定双金，第八抽奶蛙单人、第九抽夜航电台三人，结算保留位置',()=>{
   const cfg=defaults()
   assert.deepEqual(cfg.slots,['o0','nova','o1','o2','o3','o4','vinyl','bobo','crew','o3'])
   assert.deepEqual(checkPool(cfg,builtins).free,[])
   const r=draw(cfg,builtins)
   assert.deepEqual(r.cards.map(c=>c.id),cfg.slots)
   assert.equal(r.cards.map(c=>c.grade).join(''),'BABBBBBSSB')
   assert.equal(r.guaranteedAt,-1)
   const solo=r.cards[7]
   assert.equal(solo.type,'person')
   assert.equal(solo.name,'奶蛙')
   assert.deepEqual(solo.actors.map(a=>[a.id,a.kind]),[['bobo','image']])
   assert.equal(r.cards[8].name,'夜航电台')
   assert.deepEqual(r.cards[8].actors.map(a=>a.id),['aya','rix','jin'])
   assert.equal(new Set(r.cards.filter(c=>c.grade==='B').map(c=>c.id)).size,6)
   assert.equal(r.cards[6].id,'vinyl')
   assert.equal(r.cards[6].actors[0].object,true)
   const sorted=byRank(r.cards)
   assert.equal(sorted.length,10)
   assert.deepEqual(sorted.slice(0,3).map(c=>c.id),['bobo','crew','nova'])
   assert.equal(r.cards[0].id,'o0')
 }],
 ['双金演出含连续两组独立 S 镜头，完整导出 93.6 秒',()=>{
   const track=score(draw(defaults(),builtins))
   const [solo,trio]=track.cards.slice(7,9)
   const seconds=t=>Number(t.toFixed(3))
   assert.equal(track.duration,93.6)
   assert.equal(seconds(track.results),90.1)
   assert.deepEqual([solo,trio].map(k=>seconds(k.impact)),[38.75,63.6])
   assert.deepEqual([solo,trio].map(k=>seconds(k.until)),[62.1,86.85])
   for(const fps of [30,60]){
     assert.equal(Math.round(track.duration*fps),fps===60?5616:2808)
     for(const card of [solo,trio]){
       for(const t of SHOTS){
         const frame=at(track,Math.ceil((card.start+t)*fps-1e-6)/fps)
         assert.equal(frame.index,card.index)
         assert.ok(frame.t>=t&&frame.t-t<1/fps)
       }
     }
   }
 }],
 ['全随机只从对应候选卡中抽出，允许重复',()=>{
   const cfg={...defaults(),mode:'random',rates:{B:100,A:0,S:0},guarantee:'none'}
   cfg.excluded=builtins.filter(c=>c.grade==='B'&&c.id!=='o1').map(c=>c.id)
   for(let i=0;i<100;i++)assert.ok(draw(cfg,builtins).cards.every(c=>c.id==='o1'))
 }],
 ['十张指定 B 不被保底改写，应出现警告',()=>{
   const cfg={...defaults(),slots:Array(10).fill('o4'),guarantee:'S'}
   assert.match(checkPool(cfg,builtins).warnings[0],/空位/)
   const out=draw(cfg,builtins)
   assert.ok(out.cards.every(c=>c.id==='o4'));assert.equal(out.guaranteedAt,-1)
 }],
 ['手动第九抽计入保底，候选数不影响等级',()=>{
   const cfg={...defaults(),guarantee:'S',rates:{S:0,A:0,B:100},slots:Array(10).fill(null)}
   cfg.slots[8]='crew'
   for(let j=0;j<100;j++){
     const res=draw(cfg,builtins)
     assert.equal(res.cards[8].id,'crew')
     assert.equal(res.cards.filter(c=>c.grade==='S').length,1)
     assert.equal(res.guaranteedAt,-1)
   }
 }],
 ['零概率保底只影响最后一个随机位置',()=>{
   const cfg={...defaults(),rates:{S:0,A:0,B:100},slots:[...Array(9).fill('o2'),null]}
   for(let j=0;j<100;j++){
     const r=draw(cfg,builtins,rng)
     assert.equal(r.guaranteedAt,9);assert.notEqual(r.cards[9].grade,'B')
     assert.equal(r.cards[8].id,'o2')
   }
   cfg.slots=[null,'o3',null,'o0',...Array(6).fill('o1')]
   cfg.guarantee='S'
   assert.match(checkPool(cfg,builtins).warnings[0],/额外/)
   const r=draw(cfg,builtins,rng);assert.equal(r.guaranteedAt,2);assert.equal(r.cards[2].grade,'S')
 }],
 ['无效概率与空候选拦截',()=>{
   const c={...defaults(),mode:'random'}
   for(const k of [-1,90,NaN,106]){
     c.rates.S=k;assert.throws(()=>draw(c,builtins),/100%/)
   }
   c.rates.S=5
   c.excluded=builtins.filter(c=>c.grade==='A').map(c=>c.id)
   assert.throws(()=>draw(c,builtins),/A 级没有/)
   c.rates={S:0,A:0,B:100};c.guarantee='A'
   c.excluded=builtins.filter(c=>c.grade!=='B').map(c=>c.id)
   assert.throws(()=>draw(c,builtins),/保底需要/)
 }],
 ['物件不会混入高级池，三人位置不对时拒绝',()=>{
   for(const g of ['S','A']){
     const a={...builtins.find(c=>c.type==='item'),grade:g}
     assert.match(badCard(a),/只接受角色/)
     assert.ok(candidates(builtins.concat(a),defaults(),g).every(c=>c.type==='person'))
     assert.match(badCard({...a,type:'person'}),/物件/)
   }
   const crew=builtins[0]
   assert.ok(badCard({...crew,grade:'B'}))
   assert.ok(badCard({...crew,actors:[crew.actors[0],crew.actors[1]]}))
   assert.ok(builtins.every(c=>!badCard(c)))
 }],
 ['保存快照含素材版本，修改原卡不影响本轮',()=>{
   const templates=clone(builtins)
   const r=draw(defaults(),templates)
   const who=r.cards[8].actors[0].name
   templates[0].actors[0].name='不同的名字'
   assert.equal(r.cards[8].actors[0].name,who)
   assert.notEqual(r.cards[8].actors[0],templates[0].actors[0])
 }],
 ['首秀提示识别同一角色进入不同卡片',()=>{
   const cfg=defaults();cfg.slots[4]='rix'
   assert.deepEqual(firstAppearance(cfg,builtins,8).map(x=>x.first),[8,4,8])
 }],
 ['100000 次样本在设定概率附近，所有等级均有候选',()=>{
   const cfg={...defaults(),mode:'random',guarantee:'none'},n={A:0,B:0,S:0}
   for(let j=0;j<10000;j++)for(const c of draw(cfg,builtins,rng).cards)n[c.grade]++
   console.log('10 万次分布',n)
   assert.ok(Object.keys(n).every(g=>Math.abs(n[g]/1e3-cfg.rates[g])<.5))
 }],
 ['零、单、双、三、十张 S 时两档输出的揭晓和切点相差至多一帧',()=>{
  for(const num of [0,1,2,3,10]){
    const cfg=defaults();cfg.slots=Array.from({length:10},(_,i)=>i<num?['aya','crew','aya'][i%3]:'o0')
    const time=score(draw(cfg,builtins))
    assert.equal(time.duration,Number((50.8+21.4*num).toFixed(2)))
    let items=[]
    for(const fps of [30,60]){
      const instants=[]
      let current=-1,found=[]
      for(let i=0;i<Math.round(time.duration*fps);i++){
        const x=at(time,i/fps)
        if(x.mode==='card'){
          if(x.index!==current){current=x.index;found.push(x.card.id);instants.push(i/fps)}
          const shots=x.card.grade==='S'?[1.59,1.8,...SHOTS]:[1.55]
          for(const k of shots)if(x.t>=k&&x.t<k+1/fps)instants.push(i/fps)
          assert.ok(x.exit>=0&&x.exit<1.00001)
        }
      }
      assert.deepEqual(found,cfg.slots)
      items.push(instants)
    }
    assert.equal(items[0].length,items[1].length)
    assert.ok(items[1].every((v,i)=>Math.abs(v-items[0][i])<.033))
  }
 }]
]
for(const [name,fn]of cases)test(name,fn)
