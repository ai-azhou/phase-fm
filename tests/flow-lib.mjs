import fs from 'node:fs'
import {chromium,webkit} from 'playwright'
import assert from 'node:assert/strict'
import {pathToFileURL} from 'node:url'
export async function web(options={}) {
 const mobile=!!options.mobile
 const target=process.env.TARGET||'http://127.0.0.1:5288/'
 const url=target.includes('://')?target:pathToFileURL(target).href
 const cwd='tests/shots/'+(process.env.NAME||options.name||'actual')
 fs.mkdirSync(cwd,{recursive:true})
 const browser=options.webkit?await webkit.launch({headless:true}):await chromium.launch({channel:'chrome',headless:true,args:[...(process.env.LAN?['--no-proxy-server','--host-resolver-rules=MAP phase-fm.test 127.0.0.1']:[]),'--disable-background-timer-throttling','--disable-renderer-backgrounding','--disable-backgrounding-occluded-windows','--no-first-run']})
 const options2={viewport:process.env.VIEWPORT?{width:+process.env.VIEWPORT.split("x")[0],height:+process.env.VIEWPORT.split("x")[1]}:options.size|| (mobile?{width:844,height:390}:{width:1440,height:900}),deviceScaleFactor:mobile?2:1,isMobile:mobile,hasTouch:mobile,acceptDownloads:true}
 const context=await browser.newContext(options2)
 const page=await context.newPage()
 const bad=[]
 page.setDefaultTimeout(22000)
 page.on('pageerror',e=>{bad.push(e.message);console.error('ERR',e.message,e.stack?.slice(0,470))})
 page.on('console',e=>{if(['warning','error'].includes(e.type()))console.log(e.type(),e.text().slice(0,390))})
 page.on('response',r=>{if(r.status()>=400)console.log('HTTP',r.status(),r.url().slice(0,180))})
 if(process.env.EMBED)page.on('response',async r=>{if(r.status()>=400)console.log('test response',r.status(),(await r.text().catch(()=>''))?.slice(0,230))})
 page.on('request',r=>{
  let dest=new URL(r.url())
  if(!['data:','blob:','file:'].includes(dest.protocol)&&dest.origin!==new URL(url).origin)bad.push('third-party '+dest.origin)
 })
 await page.goto(url,{waitUntil:'domcontentloaded'})
 console.log('browser',browser.version(),await page.evaluate(()=>({secure:isSecureContext,codecs:[typeof VideoEncoder,typeof VideoDecoder,typeof AudioEncoder],url:location.protocol})))
 if(process.env.LAN)assert.equal(await page.evaluate(()=>globalThis.isSecureContext),false)
 const scope=process.env.EMBED?page.frameLocator('iframe').first():page
 const $=s=>scope.locator(s).first()
 const snap=async(name,wait=220)=>{
  if(wait)await page.waitForTimeout(wait)
  await page.screenshot({path:cwd+'/'+name+'.jpg',quality:95,animations:'allow'})
 }
 const title=(str,container='')=>scope.locator((container?container+' ':'')+'[aria-label="'+str+'"]:visible').first()
 const click=async val=>{
  const el=typeof val==='string'?$(val):val
  if(mobile)await el.tap()
  else await el.click()
 }
 const button=(s,container='dialog[open]')=>scope.locator(container).getByRole('button',{name:s,exact:true}).first()
 const btn=(...x)=>click(button(...x))
 const view=()=>$('#radio').getAttribute('data-view')
 const wait=ms=>page.waitForTimeout(ms)
 const layout=async()=>
  page.evaluate(()=>[...document.querySelectorAll('dialog[open],.panel-head,.panel-footer,.editor-body,.slot,.maker,.shelf,.arrangement,.config-side,.anchor-side,.selection,.rate,.section-tools,#phoneControls')].filter(e=>e.offsetWidth&&e.scrollWidth>e.clientWidth+5).map(e=>[e.tagName,e.className,e.scrollWidth-e.clientWidth]))
 const ready=async()=>{
    await $('#radio').waitFor({state:'attached',timeout:30000})
    await $('#boot').waitFor({state:'detached',timeout:30000})
 }
 const quit=async()=>{
   try{if(!page.isClosed())await page.close({runBeforeUnload:false})}
   finally{try{await context.close()}finally{await browser.close()}}
 }
 try{await ready()}catch(e){await snap('startup-error');await quit();throw e}
 return {mobile,url,page,context,browser,cwd,bad,$,snap,title,btn,button,click,view,wait,layout,ready,quit}
}
export async function goThrough(h,opts={}){
 const {page,click,wait,view,snap,$}=h
 await click(opts.startSelector||'.hit-start')
 await $('#radio[data-view="overture"]').waitFor()
 console.log('overture',Date.now())
 if(opts.shots){
   await snap('05-vinyl',1950)
   await snap('06-tower',8770)
 }
 const result=[]
 for (let i=0;i<10;i++){
   await $('#advance:visible').waitFor({timeout:30000})
   let v=await $('#announce').textContent()
   console.log('hold',v)
   assert.ok(v.includes('第 '+(i+1)+' 抽'),v)
   if(opts.holds?.[i]){await wait(opts.holds[i]);assert.equal(await $('#announce').textContent(),v);console.log('held',i,opts.holds[i])}
   result.push(v)
   if(opts.shots&&[0,1,7,8,9].includes(i))await snap('07-card'+(i+1),420)
   if(opts.action)await opts.action(h,i)
   if(i%2||h.mobile)await click('#advance')
   else await page.keyboard.press('Space')
   if(i!==9&&opts.spam){await page.mouse.click(328,224);await page.keyboard.press('Space');await page.mouse.click(328,224)}
 }
 await $('#tools:not([hidden])').waitFor({state:'attached'})
 if(opts.shots)await snap('08-settled',320)
 const end=await $('#announce').textContent()
 console.log('result',end)
 assert.equal(await view(),'result')
 return result
}
export async function saveVideo(h,filename,profile=''){
 const {page,$,click,btn,snap,cwd}=h
 await click('#tools .btn-export:visible,#phoneControls .btn-export:visible')
 await snap('09-export')
 if(profile)await click('.preset:'+ (profile==='high'?'first-child':'last-child'))
 console.log('export preset',await $('.preset.on').innerText())
 await btn('开始导出')
 await $('#mp4 video,#mp4 p.bad').waitFor({timeout:900000})
 if(await $('#mp4 p.bad').count())throw Error(await $('#mp4 p.bad').innerText())
 await snap('10-done',440)
 const download=page.waitForEvent('download',{timeout:70000})
 await btn('保存视频')
 await (await download).saveAs(cwd+'/'+filename+'.mp4')
 console.log('saved',filename)
 await click('[aria-label="关闭导出"]')
}
