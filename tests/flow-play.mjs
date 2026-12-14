import {web,goThrough,saveVideo} from './flow-lib.mjs'
import assert from 'node:assert/strict'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,webkit:process.env.WEBKIT==="1",name:mobile?'touch':'click'})
const {page,$,click,wait,view,snap,title,btn,ready,quit,bad}=h
try{
 console.log('loaded',await view())
 await snap('00-home')
 const holds=process.env.WAIT==='long'?{0:60000,1:60000,7:10000,8:61000}:process.env.WAIT==='short'?{7:10000,8:22250}:{}
 const observed=await goThrough(h,{shots:true,holds,spam:true})
 assert.equal(observed.map(s=>s.match(/([SAB]) 级/)[1]).join(''),'BABBBBBSSB')
 assert.match(observed[7],/第 8 抽 · S 级 · 奶蛙。/)
 assert.match(observed[8],/第 9 抽 · S 级 · 夜航电台。/)
 const report=await $('#announce').textContent()
 assert.match(report,/^调频结果。8 S 奶蛙，9 S 夜航电台，2 A 诺瓦，/)
 if(process.env.CANCEL==='1'){
  await click('#tools .btn-export')
  await btn('开始导出');await wait(3100);await btn('取消导出')
  await $('dialog#mp4 .exports').waitFor()
  await click('[aria-label="关闭导出"]')
 }
 if(process.env.VIDEO)await saveVideo(h,process.env.VIDEO)
 await click('#tools .btn-home')
 await wait(270)
 await page.reload()
 await ready()
 await $('.hit-last').waitFor()
 await snap('11-history')
 await click('.hit-last')
 await $('#tools:not([hidden])').waitFor()
 await snap('12-recall')
 assert.equal(await $('#announce').textContent(),report)
 await click('#tools .btn-home')
 console.log('reload ok, faults',bad)
 assert.equal(bad.length,0)
}catch(e){console.error(e);await snap('failed');process.exitCode=1}
finally{await quit()}
