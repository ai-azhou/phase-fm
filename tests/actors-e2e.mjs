// Run from app/ after npm run build. Uses real production UI, a temporary browser profile,
// and a disposable Vite preview, without injecting application state or changing clocks.
import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { mkdir, cp, copyFile, mkdtemp, readFile, stat, unlink, rmdir } from 'node:fs/promises'
import { createHash } from 'node:crypto'
import path from 'node:path'
import { appendFileSync, writeFileSync } from 'node:fs'
import { fixtures,shortCue } from './actors-e2e-fixtures.mjs'

const folder=path.resolve(process.env.QA_DIR||'tests/shots/QA-actors')
const build=path.join(folder,'build')
const images=path.join(folder,'ui')
await mkdir(images,{recursive:true})
if(!process.env.KEEP_SNAPSHOT) await cp('dist',build,{recursive:true,force:true})
const port=+(process.env.QA_PORT||5294)
const logPath=path.join(folder,'actors-e2e'+(process.env.QA_LABEL||'')+'.log')
writeFileSync(logPath,'')
const t0=Date.now()
function log(...items){
  const line=[((Date.now()-t0)/1000).toFixed(2),...items.map(item=>typeof item==='string'?item:JSON.stringify(item))].join(' ')
  appendFileSync(logPath,line+'\n')
  console.log(line)
}
const digest=createHash('sha256').update(await readFile(path.join(build,'index.html'))).digest('hex')
log('Build SHA256',digest,'on',new Date().toISOString())
const server=await preview({configFile:false,logLevel:'warn',build:{outDir:build},preview:{host:'127.0.0.1',port,strictPort:true}})
const base='http://127.0.0.1:'+port+'/'
let browser,page
const unexpected=[],requests=[]
const triple='NIX 三重频率'
const layers='M7 分层测试'
const modelFiles={
  static:path.resolve('tests/actors-models/nix-static.glb'),
  rig:path.resolve('tests/actors-models/nix-rig.glb'),
  clips:path.join(build,'actors/nix.glb')
}
const cue='Cue · 监听'
let voicePath=path.join(build,'score/level.mp3')
const originals=[]
let tempOriginals
async function copyOriginals(files) {
  if(!process.env.QA_SNAPSHOT)return
  // Only disposable copies are removed. Packaged and source files stay intact.
  tempOriginals=await mkdtemp(path.join(folder,'ui-import-'))
  const copy=async filename=>{
    const dest=path.join(tempOriginals,path.basename(filename))
    await copyFile(filename,dest)
    originals.push(dest)
    return dest
  }
  for(const group of [modelFiles,files])for(const [name,filename]of Object.entries(group)){
    group[name]=await copy(filename)
  }
  voicePath=await copy(voicePath)
}
async function discardOriginals(){
  if(!tempOriginals)return
  for(const name of originals)await unlink(name)
  await rmdir(tempOriginals)
  tempOriginals=null
  log('Removed all',originals.length,'temporary source files, including GLBs, voice, art and layers.')
}
const drawer=()=>page.locator('#workbench')
const btn=(scope,name)=>scope.getByRole('button',{name,exact:typeof name==='string'})
const field=(name)=>drawer().getByLabel(name,{exact:true})
const step=async()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
const shot=async(name)=>{
  await step()
  await page.screenshot({path:path.join(images,name+'.jpg'),quality:89})
}
const workBtn=async(name)=>btn(drawer(),name).first().click()
async function refresh() {
  await page.reload({waitUntil:'domcontentloaded'})
  await page.locator('#boot').waitFor({state:'detached'})
  await page.locator('.hit-library').waitFor()
  log('Full page reload')
}
async function library(){
  await page.locator('.hit-library').click()
  await drawer().locator('.shelf').waitFor()
  assert.equal(await drawer().getByRole('tab',{name:'素材库'}).getAttribute('aria-selected'),'true')
}
async function custom(name){
  await workBtn('自制')
  await drawer().locator('.pool-card').filter({hasText:name}).click()
  assert.equal(await drawer().locator('.selection h3').innerText(),name)
}
async function create(name,trio=false){
  await workBtn('制作新卡')
  await field('卡片名称').fill(name)
  if(trio)await workBtn('三人组合')
}
async function file(key,filename,{invalid=false}={}){
  const input=drawer().locator('input[type=file][data-field="'+key+'"]')
  const pending=page.waitForEvent('filechooser')
  await input.click()
  const picker=await pending
  await picker.setFiles(filename)
  const basename=path.basename(filename)
  if(invalid) {
    await drawer().getByText(/图层尺寸应为/).waitFor()
    log('Expected rejection',await drawer().locator('.dialog-toast').textContent())
  } else {
    const group=key==='src'?'.file-info':key==='voice'?'.voice-file + small':'.layer-row'
    await drawer().locator(group).filter({hasText:basename}).first().waitFor()
    log('Imported',key,basename,(await stat(filename)).size)
  }
  await drawer().locator('.working').waitFor({state:'detached'})
}
async function slider(name,value){
  const el=field(name)
  await el.fill(''+value)
  assert.equal(+(await el.inputValue()),value)
}
async function setModel(slot,fileType,name,animation,scale,yaw) {
  await workBtn(slot)
  await file('src',modelFiles[fileType])
  await field('角色名').fill(name)
  const picker=field('模型动作')
  const available=await picker.locator('option').allTextContents()
  assert.deepEqual(available,['自动选择','静态姿势',...(fileType!=='static'?['预设律动']:[]),...(fileType==='clips'?['Idle · 待机','Pulse · 律动',cue]:[])])
  await picker.selectOption(animation)
  assert.equal(await picker.inputValue(),animation)
  await slider('舞台大小',scale)
  await slider('角色朝向',yaw)
  await drawer().locator('.preview-model.loaded').waitFor()
  log('Configured',slot,name,{available,animation,scale,yaw})
}
async function inspectSlot(slot,name,animation,scale,yaw) {
  await workBtn(slot)
  const actual=await Promise.all(['角色名','模型动作','舞台大小','角色朝向'].map(k=>field(k).inputValue()))
  log('Reopened',slot,actual)
  assert.deepEqual(actual,[name,animation,''+scale,''+yaw])
  await drawer().locator('.preview-model.loaded').waitFor()
}
async function saveCard(){
  await workBtn('保存到素材库')
  await drawer().locator('.shelf').waitFor()
  log('Saved',await drawer().locator('.selection h3').textContent())
}
async function rehearse(prefix,steps){
  await workBtn('试演')
  const screen=drawer().locator('.preview-screen')
  await screen.waitFor()
  await drawer().locator('.stage-view .working').waitFor({state:'detached'})
  const movieFrames=[]
  for(const [name,t] of steps) {
    await workBtn(name)
    await page.waitForFunction(t=>document.querySelector('#timecode')?.textContent===t.toFixed(2)+' s',t)
    await step()
    const stamp=await screen.evaluate(el=>{
      const g=el.getContext('2d')
      const pix=g.getImageData(0,0,el.width,el.height).data
      let s=0,n=0,k=0
      for(let j=0;j<pix.length;j+=120){
        const b=pix[j]+pix[j+1]+pix[j+2]
        s+=b;n++;if(b>156)k++
      }
      return [el.width,el.height,Math.round(s/n/3),Math.round(k*1000/n)]
    })
    assert.deepEqual(stamp.slice(0,2),[1152,648])
    assert(stamp[2]>3 && stamp[3]>1,'Empty rehearsal '+name)
    await shot(prefix+'-'+t.toFixed(2))
    movieFrames.push([name,t,stamp[2],stamp[3]])
  }
  await btn(drawer().locator('footer'),'返回').click()
  await screen.waitFor({state:'detached'})
  log('Rehearsal',prefix,movieFrames)
}
const sShots=[['显形',.9],['登场',2.63],['左侧',5.31],['右侧',10.63],['中景',16.7],['全景',21.32]]
async function anchor(x,y,radius){
  const target=field('定位脸部中心')
  await drawer().locator('img[alt="立绘取景底图"]').evaluate(im=>im.decode())
  await step()
  const rect=await target.boundingBox()
  await target.click({position:{x:rect.width*x,y:rect.height*y}})
  await slider('脸部大小',radius)
  const dot=await target.locator('b').evaluate(el=>[el.style.left,el.style.top,el.style.height])
  assert(Math.abs(parseFloat(dot[0])-x*100)<1 && Math.abs(parseFloat(dot[1])-y*100)<1)
  log('Set face target',dot)
}
async function place(i,card){
  await drawer().locator('.slot').nth(i-1).click()
  await workBtn('选用'+card)
  assert.equal(await drawer().locator('.slot').nth(i-1).getAttribute('aria-label'),'第 '+i+' 抽 '+card)
}
async function draw() {
  await page.locator('.hit-start').click()
  await page.locator('#radio[data-view=overture]').waitFor()
  const actual=[]
  for(let i=1;i<=10;i++){
    const advance=page.locator('#advance')
    await advance.waitFor({state:'visible',timeout:60000})
    const caption=await page.locator('#announce').textContent()
    assert(caption.startsWith('第 '+i+' 抽 · '),caption)
    log('Draw',caption)
    actual.push(caption)
    if(i===8) {
      assert(caption.includes('S 级 · 奶蛙'))
      await page.waitForTimeout(700)
      await shot('live-Bobo')
    }
    if(i===9) {
      assert(caption.includes(triple))
      await page.waitForTimeout(700)
      await shot('live-NIX')
    }
    if(i===2) {
      assert(caption.includes(layers))
      await page.waitForTimeout(460)
      await shot('live-M7')
    }
    await advance.click()
    await advance.waitFor({state:'hidden'})
  }
  await page.locator('#tools .btn-export').waitFor()
  const result=await page.locator('#announce').textContent()
  assert.equal(actual.map(c=>c.match(/([SAB]) 级/)[1]).join(''),'BABBBBBSSB')
  assert(result.includes('8 S 奶蛙，9 S '+triple)&&result.includes('2 A '+layers))
  log('Completed',result)
  await shot('results')
  return result
}
async function exportVideo(){
  await page.locator('#tools .btn-export').click()
  const panel=page.locator('#mp4')
  await btn(panel,/标准/).click()
  assert.equal(await btn(panel,/标准/).getAttribute('aria-pressed'),'true')
  assert.equal(await panel.getByRole('switch').getAttribute('aria-checked'),'true')
  log('Start MP4',await panel.locator('.export-content').innerText())
  await btn(panel,'开始导出').click()
  await panel.locator('#progress').waitFor()
  const start=Date.now()
  let last=-1,active=Date.now()
  while(await panel.locator('#progress').count()){
    const p=await panel.evaluate(el=>el.querySelector('#progress')?.textContent)
    if(!p)break
    const num=parseInt(p)
    if(num!==last){
      if(num<=3 || num%5===0 || num>=97) log('MP4',p)
      active=Date.now()
      last=num
    }
    if(Date.now()-active>300000)throw Error('No export progress in five minutes')
    await page.waitForTimeout(650)
  }
  if(await panel.getByRole('alert').count())throw Error(await panel.getByRole('alert').textContent())
  await btn(panel,'保存视频').waitFor()
  const video=panel.locator('video')
  await page.waitForFunction(()=>document.querySelector('#mp4 video')?.readyState>0)
  const m=await video.evaluate(v=>[v.videoWidth,v.videoHeight,v.duration,v.error?.message])
  assert.equal(m[0],1536)
  assert.equal(m[1],864)
  assert(Math.abs(m[2]-93.6)<.08)
  await shot('export-complete')
  const pending=page.waitForEvent('download')
  await btn(panel,'保存视频').click()
  const download=await pending
  const filename=path.join(folder,'actors-10x.mp4')
  await download.saveAs(filename)
  assert.equal(await download.failure(),null)
  log('Saved MP4',download.suggestedFilename(),m,(await stat(filename)).size,'bytes in',(Date.now()-start)/1000,'seconds')
}
try{
  browser=await chromium.launch({channel:'chrome',headless:true})
  const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true,locale:'zh-CN'})
  page=await context.newPage()
  page.setDefaultTimeout(30000)
  page.on('request',r=>{if(!/^(blob|data):/.test(r.url())&&!r.url().startsWith(base))requests.push(r.url())})
  page.on('response',r=>{if(r.status()>=400){log('HTTP',r.status(),r.url());unexpected.push(r.url())}})
  page.on('pageerror',e=>{log('Page error',e.stack);unexpected.push(e.message)})
  page.on('console',m=>{
    if(!['warning','error'].includes(m.type()))return
    log('Console',m.type(),m.text().slice(0,350))
    if(m.type()==='error'&&!m.text().includes('图层尺寸应为'))unexpected.push(m.text().slice(0,400))
  })
  const f=await fixtures(page,path.join(folder,'layers'))
  voicePath=await shortCue(path.join(folder,'layers'))
  await copyOriginals(f)
  log('Browser',browser.version())
  await page.goto(base,{waitUntil:'domcontentloaded'})
  await page.locator('#boot').waitFor({state:'detached'})
  await shot('home')
  await library()
  await create(triple,true)
  await setModel('左侧','static','NIX 静态','still',93,13)
  await setModel('中央','clips','NIX 待机','Idle · 待机',103,0)
  await setModel('右侧','rig','NIX 骨骼','pose',95,-13)
  await file('voice',voicePath)
  const audition=btn(drawer(),'试听')
  const before=await audition.innerHTML()
  await audition.click()
  await page.waitForFunction(before=>document.querySelector('button[aria-label=试听]')?.innerHTML!==before,before,{timeout:3000})
  await page.waitForFunction(before=>document.querySelector('button[aria-label=试听]')?.innerHTML===before,before,{timeout:3000})
  log('Short WAV audition played and ended')
  await shot('trio-initial')
  await rehearse('trio-before',[sShots[1],sShots[4]])
  await saveCard()
  await refresh()
  await library()
  await custom(triple)
  await workBtn('编辑')
  await inspectSlot('左侧','NIX 静态','still',93,13)
  await inspectSlot('中央','NIX 待机','Idle · 待机',103,0)
  await inspectSlot('右侧','NIX 骨骼','pose',95,-13)
  // Replace the centre performer first with a static copy, then with the multi-clip GLB.
  // This checks that actions and options cannot leak between files of different kinds.
  await setModel('中央','static','NIX 替换','still',100,0)
  await setModel('中央','clips','NIX 监听',cue,105,4)
  await shot('trio-replaced')
  await saveCard()
  await refresh()
  await library()
  await custom(triple)
  const captions=await drawer().locator('.focus-faces figcaption').allTextContents()
  assert.deepEqual(captions,['NIX 静态','NIX 监听','NIX 骨骼'])
  await shot('shelf-NIX')
  await workBtn('编辑')
  await inspectSlot('中央','NIX 监听',cue,105,4)
  assert((await drawer().locator('.voice-file + small').innerText()).includes(path.basename(voicePath)))
  await rehearse('trio',sShots)
  await saveCard()
  await create(layers)
  await file('src',f.src)
  await anchor(.5,204/960,27)
  await workBtn(/精细立绘/)
  for(const part of ['hair','cloth','blink','portrait','portraitBlink'])await file(part,f[part])
  await file('portraitBlink',f.blink,{invalid:true})
  assert((await drawer().locator('.layers').innerText()).includes('M7-portraitBlink.png'))
  await anchor(.5,408/980,54)
  await shot('layers-editor')
  await rehearse('layers-S',[['登场',2.63],['细节',5.31],['近景',10.63],['全景',21.32]])
  await workBtn('A')
  await saveCard()
  await discardOriginals()
  await refresh()
  await library()
  await custom(layers)
  await workBtn('编辑')
  if(await drawer().locator('.layers button[aria-expanded=false]').count())await workBtn(/精细立绘/)
  const reopened=await drawer().locator('.layers').innerText()
  for(const part of ['hair','cloth','blink','portrait','portraitBlink'])assert(reopened.includes(path.basename(f[part])))
  await btn(drawer().locator('.anchor-side'),'全身').click()
  assert.equal(await field('脸部大小').inputValue(),'27')
  await shot('layers-reload')
  await btn(drawer().locator('.anchor-side'),'高清近景').click()
  await shot('layers-portrait-reload')
  assert.equal(await field('脸部大小').inputValue(),'54')
  log('Restored all five overlays and independent face positions')
  await rehearse('layers-A',[['揭晓',2.4],['待机',4.26]])
  await saveCard()
  await drawer().getByRole('tab',{name:'十连编排'}).click()
  await place(9,triple)
  await place(2,layers)
  await shot('arrangement')
  await workBtn('保存并返回')
  await drawer().waitFor({state:'hidden'})
  await refresh()
  await page.locator('.hit-setup').click()
  const slots=await drawer().locator('.slot').evaluateAll(a=>a.map(v=>v.getAttribute('aria-label')))
  assert(slots[1].includes(layers)&&slots[7].includes('奶蛙')&&slots[8].includes(triple))
  log('Saved positions after reload',slots)
  await workBtn('返回卡池')
  const result=await draw()
  if(!process.env.PREVIEW_ONLY)await exportVideo()
  await refresh()
  await page.locator('.hit-last').click()
  await page.locator('#tools .btn-export').waitFor()
  assert.equal(await page.locator('#announce').textContent(),result)
  log('Restored same ten results after reload')
  await shot('results-reloaded')
  assert.deepEqual(requests,[])
  assert.deepEqual(unexpected,[])
  log('PASS. No external requests or unexpected errors.')
} catch(e) {
  log('FAILED',e.stack)
  if(page&&!page.isClosed()){
    await page.screenshot({path:path.join(images,'failure.jpg'),quality:90,timeout:6000}).catch(()=>{})
    log('Visible UI at failure',(await page.locator('body').innerText({timeout:3000}).catch(()=>'?')).slice(-1400))
  }
  process.exitCode=1
} finally {
  await browser?.close()
  await server.close()
}
