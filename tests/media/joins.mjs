// Compare independently rendered incoming and outgoing frames at every
// tower handoff. Exact times avoid confusing camera speed with a texture swap.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage()
const errors=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
try{
 await page.goto('http://127.0.0.1:'+(process.env.PORT||5280)+'/tests/film.html')
 await page.waitForFunction(()=>window.config)
 const report=await page.evaluate(async()=>{
   const {at}=await import('/src/core/timing.js')
   const runs=[]
   for(const slots of [[],['crew','aya','rix','jin','nix','vinyl','nova','echo','o2','crew']]){
     await config('test',slots)
     const times=film.track
     const grab=async t=>{
       const cv=await film.render(t)
       const c=cv.getContext('2d')
       return c.getImageData(0,0,cv.width,cv.height).data
     }
     const rgbDiff=(a,b)=>{
       let sum=0,n=0,peak=0
       for(let i=0;i<a.length;i+=4){
         const d=Math.max(Math.abs(a[i]-b[i]),Math.abs(a[i+1]-b[i+1]),Math.abs(a[i+2]-b[i+2]))
         peak=Math.max(peak,d)
         if(d>8)n++
         sum+=d
       }
       return {mad:+(sum*4/a.length).toFixed(6),changedPct:+(n*400/a.length).toFixed(5),peak}
     }
     const group=[]
     for(const k of times.cards.slice(0,9)){
       const t=k.until
       const frame1=await grab(t-1/60),frame2=await grab(t-.0000002),frame3=await grab(t),frame4=await grab(t+1/60)
       const {index}=at(times,t)
       group.push({pair:k.card.id+' > '+times.cards[index].card.id,index,time:+t.toFixed(4),before:rgbDiff(frame1,frame2),join:rgbDiff(frame2,frame3),after:rgbDiff(frame3,frame4)})
     }
     runs.push(group)
     await film.dispose()
   }
   return runs
 })
 const dest=process.env.JOIN_REPORT||'tests/shots'
 fs.mkdirSync(dest,{recursive:true})
 fs.writeFileSync(dest+'/joins.json',JSON.stringify(report,null,2))
 for(const slot of report.flat()){
   console.log(slot.pair,slot.time,slot.join.mad,slot.join.changedPct,slot.before.mad,slot.after.mad)
 }
 assert.equal(report.flat().length,18)
 assert.ok(report.flat().every(x=>x.join.changedPct<.1&&x.join.mad<.28))
 assert.ok(report.flat().every(x=>x.before.mad>3&&x.after.mad>3))
 assert.deepEqual(errors,[])
}finally{await browser.close()}
