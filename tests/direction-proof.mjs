// Capture the exact decoded frames used by the offline exporter in an isolated browser.
// Run with a Vite development server listening on PORT (default 5280).
import fs from 'node:fs/promises'
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const out=process.env.PROOF||'tests/shots/direction'
const browser=await chromium.launch({channel:'chrome',headless:true})
const p=await browser.newPage()
const errors=[]
p.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(-460))})
p.on('pageerror',e=>errors.push(e.message))
try{
 await p.goto('http://127.0.0.1:'+(process.env.PORT||5280)+'/tests/film.html')
 await p.waitForFunction(()=>window.config)
 const track=await p.evaluate(async()=>{
    await window.config('test')
    return window.film.track.cards.map(({card,start,impact,until})=>({id:card.id,start,impact,until}))
 })
 const [first,a,b]=track
 const [solo,trio]=track.slice(7,9)
 assert.deepEqual([solo.id,trio.id],['bobo','crew'])
 const portrait=start=>[4.30,4.70,6.30,9.25,9.30,10.10,12.25,14.25,14.30,14.84,17.40,19.27,19.30,20.01,22.80,24.10].map(t=>start+t)
 const turn=middle=>[-.55,-.48,-.4,-.31,-.24,-.19,-.14,-.09,-.067,-.05,-.033,-.016,0,.016,.033,.05,.083,.14,.19,.23,.27,.31,.37,.45,.53,.63,.73,.83,.93,1.04,1.12,1.21].map(t=>middle+t)
 const cuts={
  tower:[0,.13,.29,.46,.64,.79,.96,1.25,1.54,1.83,2.14,2.43,2.71,2.89,3.05,3.24,3.36,3.53,3.7,3.92,4.25,4.56,5.08,5.24].map(t=>7.55+t),
  first:[0,.1,.216,.3,.45,.6,.8,1.19].map(t=>first.start+t),
  spin:turn(a.until),
  portrait:portrait(trio.start),
  double:turn(solo.until)
 }
 for(const [grade,t]of [['B',b.impact],['A',a.impact],['S',trio.impact],['bobo',solo.impact]]){
    cuts[grade]=[-1.16,-1.01,-.825,-.65,-.55,-.46,-.36,-.285,-.235,-.2,-.1667,-.131,-.083,-.041,0,.05,.085,.123,.165,.208,.25,.289,.349,.416,.54,.62,.74,.91,1.056,1.2,1.37,1.55].map(s=>s+t)
 }
 cuts.bobo.push(...portrait(solo.start))
 const select=process.argv.slice(2)
 for(const name of select)assert.ok(Object.hasOwn(cuts,name),'Unknown sample group '+name)
 for(const [name,times] of Object.entries(cuts)){
   if(select.length&&!select.includes(name))continue
   const dir=out+'/'+name
   await fs.mkdir(dir,{recursive:true})
   for(const [i,t]of times.entries()){
    const shot=await p.evaluate(t=>window.frame(t),t)
    assert.ok(shot.length>3800)
    await fs.writeFile(dir+'/'+String(i).padStart(2,'0')+'.jpg',Buffer.from(shot,'base64'))
    assert.deepEqual(errors,[])
   }
   await fs.writeFile(dir+'/timings.json',JSON.stringify(times.map(t=>Number(t.toFixed(6)))))
   console.log(name,times.length)
 }
 assert.deepEqual(errors,[])
}finally{console.log('faults',errors);await browser.close()}
