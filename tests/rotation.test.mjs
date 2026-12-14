import test from 'node:test'
import assert from 'node:assert/strict'
import {rotationAt} from '../src/stage/rotation.js'
import {score,at,resetTime,EXIT} from '../src/core/timing.js'
import {builtins,defaults,draw} from '../src/core/pool.js'

const near=(a,b,eps=1e-5)=>assert.ok(Math.abs(a-b)<eps, a+' ≠ '+b)
test('跨卡一整圈，过塔速度最高，转动中途没有停点或倒转',()=>{
 const peak=rotationAt(0)
 near(peak.degrees,180)
 near(peak.motion,1)
 near(peak.speed,1633)
 assert.equal(rotationAt(-EXIT).degrees,0)
 assert.equal(rotationAt(1.25).degrees,360)
 let prev=rotationAt(-EXIT)
 for(let i=-549;i<1250;i++){
   const t=i/1000
   const next=rotationAt(t)
   assert.ok(next.degrees>prev.degrees)
   assert.ok(next.speed>0)
   assert.ok(t<=0?next.speed>=prev.speed:next.speed<=prev.speed)
   assert.ok(next.speed<=peak.speed)
   const dt=.000002
   near((rotationAt(t+dt).degrees-rotationAt(t-dt).degrees)/(2*dt),next.speed,.00004)
   prev=next
 }
 for(const [t,degrees] of [[-.4,14.454],[-.31,32.31],[-.23,53.54],[-.19,65.756],[-.03,140.88],
   [.03,214.77],[.1,242.868],[.19,267.619],[.24,280.21],[.31,296.427],[.5,328.044],
   [.6,337.675],[.82,349.71],[1,356.196],[1.16,359.415]]) near(rotationAt(t).degrees,degrees,.001)
})
test('镜头交接两边的角度、速度、加速度和遮挡保持连续',()=>{
 const h=1e-8, a=rotationAt(-h), b=rotationAt(h)
 near(a.degrees+b.degrees,360)
 near(a.speed,b.speed)
 near(a.motion,b.motion)
 near((b.speed-rotationAt(0).speed)/h,0,.09)
 const dt=1e-6 // Step past the timeline’s 1e-7 rounding tolerance.
 const track=score(draw(defaults(),builtins))
 for(const card of track.cards.slice(0,-1)){
   const a=at(track,card.until-dt),b=at(track,card.until+dt)
   assert.equal(a.index+1,b.index)
   near(b.world-a.world,2*dt)
   near(rotationAt((a.exit-1)*EXIT).degrees,rotationAt(b.t-b.cross).degrees,.0033)
   near(rotationAt((a.exit-1)*EXIT).motion,rotationAt(b.t-b.cross).motion)
 }
})
test('在连续 S 卡和任意前后卡级别下，出场节拍与全景切点稳定',()=>{
 for(const set of [defaults().slots,['crew','aya','nova','echo','vinyl','rix','nix','aya','crew','jin']]){
   const track=score(draw({...defaults(),slots:set},builtins))
   for(const slot of track.cards){
     const lead=resetTime(slot.card)
     assert.equal(resetTime(slot.card,2.05),0)
     assert.equal(resetTime(slot.card,5.5),lead)
     if(slot.index)near(slot.impact-track.cards[slot.index-1].until,slot.card.grade==='S'?1.50:1.35)
     const t=slot.end-lead
     assert.ok(at(track,t-.001).leave<0)
     assert.ok(at(track,t).leave>=0)
     assert.equal(lead,slot.card.grade==='S'?.35:0)
     assert.equal(at(track,slot.end-.001).exit,0)
     near(at(track,slot.end+.275).exit,.5)
     if(slot.index===9)assert.equal(at(track,slot.until).mode,'result')
   }
   for(const fps of [24,30,60,120])for(const slot of track.cards.slice(0,-1)){
     let last=-.0001,center=0
     for(let i=Math.ceil(slot.end*fps);i<Math.floor((slot.until+1.24)*fps);i++){
       const p=at(track,i/fps)
       const turn=rotationAt(p.index===slot.index?(p.exit-1)*EXIT:p.t-p.cross)
       assert.ok(turn.degrees>last)
       if(Math.abs(turn.degrees-180)<31)center++
       last=turn.degrees
     }
     assert.ok(center>=1 && center<=Math.ceil(.08*fps))
   }
 }
})

test('物件滑杆改变实际画面尺寸，任意偏航下包围圆不穿入后排设备',async()=>{
 const {propScale}=await import('../src/stage/blocking.js')
 for(const [h,w,d] of [[1.8,.94,0],[1.8,2.25,1.34],[1.8,8.7,4.9],[1.8,.03,.2]]){
   let previous=0
   for(const scale of [.7,1,1.3]){
      const value=propScale(h*scale,w*scale,d*scale,scale)*scale
      assert.ok(value>previous)
      previous=value
      assert.ok(h*value<=1.198001)
      for(let i=0;i<360;i++){
        const a=i*Math.PI/180
        const span=Math.abs(w*Math.sin(a))+Math.abs(d*Math.cos(a))
        assert.ok(value*span<=1.691001)
      }
   }
 }
})
