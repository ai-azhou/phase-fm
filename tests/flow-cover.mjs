// Run against "npm run dev". Browser contexts and the result snapshot are
// disposable. No requests to the private viewer or an existing user profile.
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'

const origin='http://127.0.0.1:'+(process.env.PORT||5280)
const mobile=process.env.MOBILE==='1'
const wk=process.env.WEBKIT==='1'
const browser=wk?await webkit.launch({headless:true}):await chromium.launch({headless:true,channel:'chrome'})
const shots='tests/shots/cover-'+(wk?'webkit':'chrome')+(mobile?'-touch':'')
const errors=[]
try {
  await fs.mkdir(shots,{recursive:true})
  const page=await browser.newPage({
    viewport:mobile?{width:390,height:844}:{width:1440,height:900},
    hasTouch:mobile,isMobile:mobile,deviceScaleFactor:mobile?2:1,
    reducedMotion:'no-preference'
  })
  page.setDefaultTimeout(20000)
  page.on('pageerror',event=>errors.push(event.message))
  page.on('console',event=>{if(event.type()==='error')errors.push(event.text().slice(0,180))})
  const snap=async name=>{
    await page.waitForTimeout(350)
    await page.screenshot({path:shots+'/'+name+'.jpg',quality:94})
  }
  const activeButton=(selector,name)=>mobile?
    page.locator('#phoneControls').getByRole('button',{name,exact:true}):page.locator(selector)
  const last=activeButton('.hit-last','上次结果')
  const start=activeButton('.hit-start','调频 10 次')
  const ready=async()=>{
    await page.locator('#boot').waitFor({state:'detached'})
    await start.waitFor()
  }
  await page.goto(origin+'/')
  await ready()
  await snap('01-empty')
  assert.equal(await last.count(),0)
  // Read exactly what the player displays, including the physical hit areas.
  const sample=()=>page.locator('#film').evaluate(canvas=>canvas.toDataURL('image/jpeg',.75))
  const before=await sample()
  await page.waitForTimeout(390)
  const after=await sample()
  assert.ok(before!==after,'The cover must animate before input')
  await page.emulateMedia({reducedMotion:'reduce'})
  await page.waitForFunction(()=>matchMedia('(prefers-reduced-motion:reduce)').matches)
  await page.waitForTimeout(180)
  const held=await sample()
  await page.waitForTimeout(460)
  assert.ok(held===await sample(),'Reduced motion should freeze the idle artwork')
  const report=await page.evaluate(async()=>{
    const {createCover}=await import('/src/scene/cover.js')
    // Repeated getImageData can switch Chromium from GPU to CPU halfway
    // through the readbacks. Keep the same rasterizer for these comparisons.
    const cover=await createCover(),canvas=document.createElement('canvas')
    canvas.width=1920;canvas.height=1080
    const ctx=canvas.getContext('2d',{alpha:false,willReadFrequently:true})
    ctx.imageSmoothingQuality='high'
    function grab(t){
      cover.draw(ctx,{t,pressed:t-.8,exporting:true})
      return ctx.getImageData(0,0,1920,1080).data
    }
    // The first scaled draw has no sampling cache on some GPUs. Check
    // the cold deviation separately before testing exact repeatability.
    const cold=grab(.054)
    grab(.518);grab(1.080)
    const a=grab(.054),b=grab(.518)
    grab(1.080)
    const again=grab(.054)
    const measure=(x,y,w,h)=>{
      let sum=0
      for(let j=y;j<y+h;j+=2)for(let i=x;i<x+w;i+=2){
        const o=(j*1920+i)*4
        for(let k=o;k<o+3;k++)sum+=Math.abs(a[k]-b[k])
      }
      return Math.round(sum*4/(3*w*h)*100)/100
    }
    let total=0
    for(let i=0;i<a.length;i++)total+=Math.abs(a[i]-cold[i])
    return {
      coldError:total/(1920*1080*3),
      same:a.every((n,i)=>n===again[i]),
      headset:measure(1160,145,206,198),vinyl:measure(1460,482,412,290),
      title:measure(113,227,549,402),city:measure(10,713,326,151),
      controls:measure(150,918,422,44)
    }
  })
  console.log('Poster change per channel',report)
  assert.ok(report.coldError<.25,'Unexpected change between cold and warmed frame')
  assert.equal(report.same,true,'Export samples must be independent of render order')
  for(const key of ['city','title','headset','vinyl'])assert.ok(report[key]>.5,key)
  assert.ok(report.controls<report.title,'Controls must stay anchored during parallax')
  await page.emulateMedia({reducedMotion:'no-preference'})
  await page.evaluate(async()=>{
    const {profile,builtins,draw}=await import('/src/core/pool.js')
    const {restore,persist}=await import('/src/core/storage.js')
    await restore()
    const fixture=profile()
    fixture.last=draw(fixture.config,builtins,()=>.26)
    if(!await persist(fixture))throw Error('Could not seed local history fixture')
  })
  await page.reload()
  await ready()
  await last.waitFor()
  if(!mobile)await last.hover()
  await snap('02-history')
  await last.click()
  const home=activeButton('#tools .btn-home','返回卡池')
  await home.waitFor()
  assert.match(await page.locator('#announce').textContent(),/调频结果/)
  await home.click()
  await last.waitFor()
  if(mobile) {
    for(const [width,height]of [[320,568],[390,844]]){
      await page.setViewportSize({width,height})
      await snap('03-phone-'+width)
      const over=await page.locator('#radio').evaluate(r=>[r.scrollWidth-r.clientWidth,r.scrollHeight-r.clientHeight])
      assert.deepEqual(over,[0,0])
    }
  }else {
    await start.hover()
    await snap('03-start')
  }
  await start.click()
  await page.locator('#radio[data-view=overture]').waitFor()
  assert.deepEqual(errors,[])
  console.log('PASS · idle motion, reduced motion, export sampling, prior result and start')
}finally{await browser.close()}
