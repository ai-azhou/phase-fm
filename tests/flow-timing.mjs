// Sample actual paint calls. No readbacks, video capture or screenshots in this
// run: they can easily introduce more jitter than the stage itself.
import assert from 'node:assert/strict'
import fs from 'node:fs'
import {web,goThrough} from './flow-lib.mjs'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,webkit:process.env.WEBKIT==='1',name:'motion'})
const {page,bad,cwd}=h
try{
 await page.evaluate(()=>{
   const native=CanvasRenderingContext2D.prototype.drawImage
   const sample=window.phaseTiming={starts:[],frames:[]}
   CanvasRenderingContext2D.prototype.drawImage=function(...args){
     const monitor=this.canvas.id==='film'&&args[0] instanceof HTMLCanvasElement&&args[0].width>480
     const a=performance.now()
     const out=native.apply(this,args)
     if(monitor&&document.querySelector('#radio').dataset.view==='card'){
       sample.frames.push([a,performance.now()-a])
     }
     return out
   }
   new MutationObserver(changes=>{
     if(changes.some(e=>e.oldValue===null)&&document.querySelector('#advance').hidden&&document.querySelector('#radio').dataset.view==='card')
       sample.starts.push(performance.now())
   }).observe(document.querySelector('#advance'),{attributes:true,attributeOldValue:true,attributeFilter:['hidden']})
 })
 const result=await goThrough(h,{holds:{7:3940,8:3940},spam:false})
 const {starts,frames}=await page.evaluate(()=>window.phaseTiming)
 const cuts=starts.filter((s,i)=>i===0||s-starts[i-1]>1000)
 const metric=x=>{const sorted=x.slice().sort((a,b)=>a-b);const q=p=>+sorted[Math.min(sorted.length-1,Math.floor(sorted.length*p))]?.toFixed(2);return {median:q(.5),p95:q(.95),max:q(1)}}
 const turns=cuts.slice(0,9).map((s,i)=>{
   // Both S actors have entered their individual close-up before the click.
   const center=s+550+(result[i].includes('S 级')?350:0)
   const entries=frames.filter(f=>f[0]>=center-550&&f[0]<center+890)
   assert.ok(entries.length>1,'未采集到画布帧，请核对测试目标和窗口状态')
   const gaps=entries.slice(1).map(([t],j)=>[t-center,t-entries[j][0]])
   return {number:i+1,start:s,count:entries.length,intervalMs:metric(gaps.map(g=>g[1])),
     apexMs:metric(gaps.filter(g=>Math.abs(g[0])<110).map(g=>g[1])),
     slowestAtMs:Math.round(gaps.sort((a,b)=>b[1]-a[1])[0][0])}
 })
 const report={browser:h.browser.version(),mobile,turns,drawMs:metric(frames.map(k=>k[1])),result}
 console.log(JSON.stringify(report))
 fs.writeFileSync(cwd+'/timing.json',JSON.stringify(report,null,2))
 assert.equal(result.length,10)
 assert.equal(cuts.length,10)
 assert.ok(turns.every(t=>t.count>5))
 assert.deepEqual(bad,[])
}finally{await h.quit()}
