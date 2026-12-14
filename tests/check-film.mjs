import {chromium} from 'playwright'
import fs from 'node:fs'
const browser=await chromium.launch({channel:'chrome',headless:true})
const mobile=process.argv.includes('standard')
const profile=process.argv[2]||'test', output=process.argv[3]||'session'
const page=await browser.newPage({viewport:{width:1360,height:765},acceptDownloads:true,...mobile?{isMobile:true,hasTouch:true}:{}})
page.on('console',m=>{if(!['debug'].includes(m.type()))console.log(m.text().slice(0,420))})
page.on('pageerror',m=>console.log(m.message,m.stack?.slice(0,510)))
page.on('response',r=>{if(r.status()>=400)console.log(r.status(),r.url().slice(0,120))})
const dir='tests/shots/'+output
fs.mkdirSync(dir,{recursive:true})
try{
 await page.goto('http://127.0.0.1:'+(process.env.PORT||'5280')+'/tests/film.html')
 await page.waitForFunction('!!window.config')
 const start=performance.now()
 const timeline=await page.evaluate(([p,s])=>config(p,s),[profile,JSON.parse(process.env.SLOTS||'[]')])
 console.log(timeline)
 if(process.env.VIDEO){
  const timer=setInterval(async()=>{let p=await page.evaluate(()=>window.progress).catch(()=>0);console.log('export '+p,'elapsed',(performance.now()-start)/1000)},9000)
  try{
   const got=page.waitForEvent('download',{timeout:0})
   console.log(await page.evaluate((s)=>window.movie(s),process.env.VIDEO==='silent'))
   await (await got).saveAs(dir+'/'+profile+'.mp4')
  }finally{clearInterval(timer)}
 }else{
  const a=timeline.firstTimes[0],b=timeline.firstTimes[1],solo=timeline.firstTimes[7],s=timeline.firstTimes[8]
  const extra=timeline.grade[7]==='S'?[1.62,1.81,2.84,5.48,10.23,16.33,21.47].map(t=>solo+t):[]
  const times=process.env.TIMES?JSON.parse(process.env.TIMES):[.4,.856,1.8,6.9,7.15,7.53,7.55,7.67,7.92,9.3,11.4,12.65,a+.43,a+1.36,a+1.6,a+2.38,b+.59,b+1.72,b+2.4,...extra,s+.55,s+1.12,s+1.33,s+1.49,s+1.62,s+1.79,s+1.81,s+2.16,s+2.84,s+5.48,s+10.23,s+16.33,s+21.47,timeline.end+.73,timeline.end+2.46]
  let j=0
  for(const time of times){
    const base64=await page.evaluate(t=>window.frame(t),time)
    fs.writeFileSync(dir+'/'+String(j++).padStart(2,'0')+'.jpg',Buffer.from(base64,'base64'))
  }
  fs.writeFileSync(dir+'/timings.json',JSON.stringify(times))
 }
 console.log('elapsed',(performance.now()-start)/1000)
}finally{await browser.close()}
