// Exercise transparent overlays through the UI and compare actual preview pixels.
// Run against a fresh preview URL or use the default local production host.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { fixtures } from './actors-e2e-fixtures.mjs'
import { resolve,join } from 'node:path'
import { mkdir } from 'node:fs/promises'
const folder=resolve(process.env.QA_DIR||'tests/shots/QA-actors')
const ui=join(folder,'layer-ui')
await mkdir(ui,{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  const page=await browser.newPage({viewport:{width:1440,height:900},locale:'zh-CN'})
  const errors=[]
  page.on('pageerror',e=>{console.error(e);errors.push(e.message)})
  const files=await fixtures(page,join(folder,'layer-fixtures'))
  await page.goto(process.argv[2]||'http://127.0.0.1:5288/')
  await page.locator('#boot').waitFor({state:'detached'})
  const panel=page.locator('#workbench')
  const click=name=>panel.getByRole('button',{name,exact:typeof name==='string'}).first().click()
  const input=selector=>panel.locator(selector)
  const step=()=>page.evaluate(()=>new Promise(r=>requestAnimationFrame(()=>requestAnimationFrame(()=>r()))))
  async function file(k){
    const pending=page.waitForEvent('filechooser')
    await input('input[type=file][data-field='+k+']').click()
    await (await pending).setFiles(files[k])
    await panel.getByText('M7-'+k+'.png',{exact:true}).waitFor()
    await input('.working').waitFor({state:'detached'})
  }
  async function face(y,size) {
    await input('img[alt=立绘取景底图]').evaluate(im=>im.decode())
    await step()
    const marker=input('.face-target')
    const r=await marker.boundingBox()
    await marker.click({position:{x:r.width*.5,y:r.height*y}})
    await panel.getByLabel('脸部大小',{exact:true}).fill(''+size)
  }
  async function open(){
    await click('试演')
    await input('.preview-screen').waitFor()
    await input('.stage-view .working').waitFor({state:'detached'})
    await click('登场')
  }
  async function frame(t,shot=''){
    await input('#scrub').fill(String(t))
    await page.waitForFunction(t=>document.querySelector('#timecode').textContent===t.toFixed(2)+' s',t)
    await step()
    const color=await input('.preview-screen').evaluate((cv,t)=>{
      const image=cv.getContext('2d').getImageData(0,0,cv.width,cv.height).data
      let eye=0,mint=0,orange=0,yellow=0
      // Purple pupils stay near frame centre during the close shot. Hair is mint, cloth orange.
      for(let y=36;y<540;y++)for(let x=310;x<842;x++){
        const p=(y*cv.width+x)*4, r=image[p],g=image[p+1],b=image[p+2]
        if(y>100&&y<393&&x>350&&x<806&&b>185&&r>96&&b>r+28&&r>g+37)eye++
        if(y>154&&y<340&&x>385&&x<765&&r>240&&g>225&&b<182)yellow++
        if(g>209&&b>155&&r+58<g&&b>r+40)mint++
        if(x>456&&x<696&&y>296&&r>214&&g>53&&g<175&&b<105&&r>g+84)orange++
      }
      return {t,eye,mint,orange,yellow}
    },t)
    if(shot)await page.screenshot({path:join(ui,shot+'.jpg'),quality:92})
    return color
  }
  const back=()=>panel.locator('footer').getByRole('button',{name:'返回',exact:true}).click()
  await page.locator('.hit-library').click()
  await click('制作新卡')
  await panel.getByLabel('卡片名称',{exact:true}).fill('分层验证')
  await file('src')
  await face(204/960,27)
  await click(/精细立绘/)
  for(const k of ['cloth','hair','blink','portrait','portraitBlink'])await file(k)
  await face(408/980,54)
  await open()
  const full=await frame(21.32,'full')
  console.log('Layered body',full)
  // Use 50 ms steps over the native solo face shot. Seek the real slider, and leave the timeline
  // untouched between samples. The eyelid phase intentionally varies per character.
  let openEyes=null,closedEyes=null
  for(let tick=193;tick<282;tick++){
    const seconds=tick/20
    const sample=await frame(seconds)
    if(sample.eye>3500 && (!openEyes||sample.eye>openEyes.eye))openEyes=sample
    if(sample.eye<450 && sample.mint>12000 && (!closedEyes||sample.eye<closedEyes.eye))closedEyes=sample
    if(openEyes&&closedEyes)break
  }
  assert(openEyes&&closedEyes)
  // Locate maximum closure around the initial low-pupil reading to avoid sampling only a transition.
  const centre=Math.round(closedEyes.t*100)
  for(let tick=centre-6;tick<=centre+6;tick++){
    const sample=await frame(tick/100)
    if(sample.eye<450 && sample.yellow>closedEyes.yellow)closedEyes=sample
  }
  // The single custom closed-eye cel must replace the open one, including
  // on the samples immediately before and after closure.
  const near=[]
  for(let tick=centre-14;tick<=centre+14;tick++){
    if(tick<937||tick>1424)continue
    near.push(await frame(tick/100))
  }
  const closed=near.filter(x=>x.eye<450)
  const opened=near.filter(x=>x.eye>openEyes.eye*.79)
  assert(closed.length && opened.length && near.length===closed.length+opened.length)
  console.log('Opaque cel at 10ms intervals',near.length,'total',closed.length,'closed',opened.length,'open')
  console.log('Portrait open and closed',openEyes,closedEyes)
  await frame(openEyes.t,'portrait-open')
  await frame(closedEyes.t,'portrait-closed')
  await back()
  await click('移除近景闭眼')
  await open()
  const restored=await frame(closedEyes.t,'portrait-without-lids')
  console.log('Same instant without portrait eyelids',restored)
  assert(restored.eye>closedEyes.eye+1500)
  await back()
  await click('移除高清近景')
  await open()
  const fallback=await frame(closedEyes.t,'full-close')
  console.log('Full artwork fallback using its own eyelids',fallback)
  await back()
  await click('移除闭眼')
  await click('移除头发')
  await click('移除衣摆')
  await open()
  const bare=await frame(21.32,'full-without-layers')
  const bareEyes=await frame(closedEyes.t,'full-without-lids')
  console.log('Same instants without body layers',bare,bareEyes)
  assert(bareEyes.eye>fallback.eye+1500)
  assert(full.mint>bare.mint+1500 && full.orange>bare.orange+900)
  assert.deepEqual(errors,[])
  console.log('PASS. Both eyelid maps verified independently. Hair and clothing pixels present only on layered body.')
} finally {await browser.close()}
