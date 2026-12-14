import {chromium} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'
import {fileURLToPath,pathToFileURL} from 'node:url'
import {createHash} from 'node:crypto'
const dir=path.dirname(fileURLToPath(import.meta.url))
const html=process.env.TARGET?path.resolve(process.env.TARGET):path.resolve(dir,'../../release/PHASE-FM.html')
const actor=process.argv[2]||'rix'
assert.ok(['rix','jin'].includes(actor))
const output=path.resolve(dir,'../shots/close',actor)
await fs.mkdir(path.join(output,'frames'),{recursive:true})
const sourceHash=createHash('sha256').update(await fs.readFile(html)).digest('hex')
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run']})
const context=await browser.newContext({viewport:{width:1920,height:1080},deviceScaleFactor:1})
const page=await context.newPage(),errors=[]
page.setDefaultTimeout(40000)
page.on('pageerror',e=>{errors.push(e.message);console.error(e)})
page.on('console',m=>{if(['warning','error'].includes(m.type()))console.log('console',m.text().slice(0,120))})
page.on('request',r=>{if(!/^(file|data|blob):/.test(r.url()))errors.push('network: '+r.url())})
// Keep real browser time through eight keyboard advances. Only take manual
// control of RAF and performance.now upon reaching the 9th card's hold.
await page.addInitScript(()=>{
  let auto=true,scheduled=false,clock=0,id=0
  const frameQueue=new Map(),log=[]
  const nativeRAF=window.requestAnimationFrame.bind(window),real=performance.now.bind(performance)
  const now=()=>auto?real():clock
  Object.defineProperty(performance,'now',{value:now,configurable:true})
  const state=()=>{
    const a=document.querySelector('#advance'),v=document.querySelector('#radio')
    return {now:now(),phase:v?.dataset.view,ready:!!a&&!a.hidden,label:document.querySelector('#announce')?.textContent||''}
  }
  const dispatch=stamp=>{
    scheduled=false
    const pending=[...frameQueue.values()]
    frameQueue.clear()
    for(const f of pending)f(stamp)
    return pending.length
  }
  const runReal=stamp=>{
    if(!auto)return
    const before=real()
    dispatch(stamp)
    const s=state()
    if(s.ready&&s.label.includes('第 9 抽')){
      auto=false;clock=before
      log.push({event:'lock',...state()})
    }
  }
  window.requestAnimationFrame=f=>{
    if(auto&&!scheduled){scheduled=true;nativeRAF(runReal)}
    frameQueue.set(++id,f)
    return id
  }
  window.cancelAnimationFrame=i=>frameQueue.delete(i)
  const at=time=>{
    if(auto||time+1e-6<clock)throw Error('nonmonotonic clock '+time+' < '+clock)
    clock=time
  }
  const tick=time=>{
    at(time)
    const count=dispatch(clock)
    if(!count)throw Error('No page RAF listener')
    return {...state(),count}
  }
  document.addEventListener('click',e=>log.push({event:'click',target:e.target.id||e.target.className,trusted:e.isTrusted,...state()}),true)
  document.addEventListener('keydown',e=>log.push({event:e.code,trusted:e.isTrusted,...state()}),true)
  addEventListener('DOMContentLoaded',()=>{
    const elem=document.querySelector('#radio')
    if(elem)new MutationObserver(()=>log.push({event:'phase',...state()})).observe(elem,{attributes:true,attributeFilter:['data-view']})
  })
  window.recordTiming={at,tick,log,state,locked:()=>!auto}
})
try{
 await page.goto(pathToFileURL(html).href,{waitUntil:'domcontentloaded'})
 await page.locator('#boot').waitFor({state:'detached'})
 const size=await page.locator('#film').evaluate(c=>[c.width,c.height])
 assert.deepEqual(size,[1920,1080])
 console.log('Start',browser.version(),sourceHash,size,Date.now())
 await page.locator('.hit-start').click()
 await page.locator('#radio[data-view="overture"]').waitFor()
 for(let i=1;i<=8;i++){
   await page.waitForFunction(i=>{const s=recordTiming.state();return s.ready&&s.label.includes('第 '+i+' 抽')},i,{polling:60})
   console.log('advance',await page.evaluate(()=>recordTiming.state()))
   await page.keyboard.press('Space')
   await page.waitForFunction(()=>!recordTiming.state().ready,null,{polling:80})
 }
 await page.waitForFunction(()=>recordTiming.locked(),null,{polling:60})
 const hold=await page.evaluate(()=>recordTiming.state())
 assert.ok(hold.label.includes('第 9 抽 · S'))
 console.log('locked',hold)
 const mark=hold.now+(actor==='jin'?9248:4248)
 const first=mark-1300,fps=60
 const box=await page.locator('#advance').boundingBox()
 assert.ok(box.width>600)
 // Let the same page tick in sequence until the requested portrait pre-roll.
 for(let t=hold.now+1000/60;t<first-1e-7;t+=1000/60)await page.evaluate(t=>recordTiming.tick(t),t)
 console.log('capture',Date.now())
 const stamps=[]
 for(let i=0;i<294;i++){
   const t=first+i*1000/fps
   if(i===78){
    await page.evaluate(t=>recordTiming.at(t),t-.125)
    await page.mouse.click(box.x+box.width*.69,box.y+box.height*.7)
    const state=await page.evaluate(()=>recordTiming.state())
    assert.equal(state.ready,false)
    console.log('click',state)
   }
   const {img,...result}=await page.evaluate(t=>{
     const s=recordTiming.tick(t)
     const c=document.querySelector('#film')
     return {...s,img:c.toDataURL('image/png').slice(22)}
   },t)
   const png=Buffer.from(img,'base64')
   assert.equal(png.readUint32BE(16),1920);assert.equal(png.readUint32BE(20),1080)
   const name=String(i).padStart(4,'0')+'.png'
   await fs.writeFile(path.join(output,'frames',name),png)
   stamps.push({i,name,pts:i/fps,relativeToClick:(result.now-(mark-.125))/1000,...result,sha256:createHash('sha256').update(png).digest('hex')})
   if(i%30===0||[77,78,99,132,213].includes(i))console.log('frame',i,Date.now(),result.now,result.ready,result.label)
 }
 const events=await page.evaluate(()=>recordTiming.log)
 const hold10=stamps.find(r=>r.label.includes('第 10 抽')&&r.ready)
 assert.ok(hold10)
 assert.ok(events.find(e=>e.event==='click'&&e.target==='advance'&&e.trusted))
 assert.equal(events.filter(e=>e.event==='Space'&&e.trusted).length,8)
 const unique=new Set(stamps.map(s=>s.sha256)).size
 const stats={actor,sourceHash,chrome:browser.version(),size,first,fps,mark,clickAt:mark-.125,unique,hold10,events,stamps,errors}
 await fs.writeFile(path.join(output,'timing.json'),JSON.stringify(stats,null,2))
 assert.deepEqual(errors,[])
 assert.equal(hold10.i,228)
 assert.equal(unique,294)
 assert.ok(stamps[77].ready&&!stamps[78].ready)
 console.log('DONE',unique,'unique images, hold10 frame',hold10.i)
}catch(e){
 console.error(e)
 await page.screenshot({path:path.join(output,'failed.jpg'),timeout:2200}).catch(()=>{})
 await fs.writeFile(path.join(output,'error-log.json'),JSON.stringify(await page.evaluate(()=>recordTiming.log),null,2)).catch(()=>{})
 process.exitCode=1
}finally{await context.close();await browser.close()}
