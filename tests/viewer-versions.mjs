// Isolated viewer test. All requests are fulfilled in-process from the local
// build. A synthetic old-format collection stands in for the owner document.
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import path from 'node:path'
import {chromium} from 'playwright'
import {builtins,draw,profile,actorVersion} from '../src/core/pool.js'
const base='http://127.0.0.1:5962/'
const dir=process.env.VIEWER_DIR||'release/viewer/'
const shots='tests/shots/'+(process.env.NAME||'validate-viewer')
const files=await fs.readdir(dir)
// An unversioned profile from the former single-S demo must keep its
// original draw while the stock arrangement gains the new solo card.
const fixture=profile()
delete fixture.presetVersion
fixture.config.slots[7]='o5'
const original=draw(fixture.config,builtins,()=>.71)
const oldCrew=original.cards[8]
oldCrew.actors=oldCrew.actors.map(a=>{
 const {alternate,cel,...legacy}=actorVersion(a,'model')
 return legacy
})
fixture.last=original
fixture.cards.push({...structuredClone(oldCrew),id:'existing',name:'既有测试组合'})
const rows=new Map([['phaseFM/current',{version:2,entries:[],objects:[],state:JSON.stringify(fixture)}]])
const errs=[],writes=[]
const browser=await chromium.launch({channel:'chrome',headless:true})
try{
  await fs.mkdir(shots,{recursive:true})
  const p=await browser.newPage({viewport:{width:1360,height:812}})
  p.setDefaultTimeout(18000)
  p.on('pageerror',e=>errs.push(e.message.slice(0,186)))
  p.on('console',m=>{if(m.type()==='error')errs.push(m.text().slice(0,172))})
  await p.exposeFunction('readTestRow',key=>rows.get(key)??null)
  await p.exposeFunction('writeTestRow',(key,row)=>{writes.push(key);rows.set(key,row)})
  await p.addInitScript(()=>{
    globalThis.claude={use:async function(service){
      if(service==='user')return {isOwner:async()=>true}
      if(service!=='db')throw Error('Unexpected call')
      return {doc(key){return {
        async get(){const v=await readTestRow(key);return {exists:!!v,data:()=>v}},
        async set(value){await writeTestRow(key,value)}
      }}}
    }}
  })
  const loaded=new Set()
  await p.route('**/*',async route=>{
    const url=route.request().url()
    const opts={headers:{'Access-Control-Allow-Origin':'*'}}
    if(url===base)return route.fulfill({...opts,contentType:'text/html',body:'<!doctype html><body style="margin:0"><iframe src="/game/index.html" style="border:none;width:100vw;height:100vh" sandbox="allow-scripts allow-downloads"></iframe>'})
    if(url===base+'favicon.ico')return route.fulfill({status:204})
    const file=url.slice((base+'game/').length)
    if(!url.startsWith(base+'game/')||!files.includes(file)){
      errs.push('unexpected URL '+url.slice(0,86))
      return route.abort()
    }
    loaded.add(file)
    return route.fulfill({...opts,path:path.join(dir,file),contentType:file.endsWith('.js')?'application/javascript':'text/html'})
  })
  await p.goto(base)
  const f=p.frameLocator('iframe'),$=sel=>f.locator(sel).first()
  const press=(name,scope='dialog[open]')=>f.locator(scope).getByRole('button',{name,exact:true}).first().click()
  const snap=async n=>{await p.waitForTimeout(315);await p.screenshot({path:shots+'/'+n+'.jpg',quality:91})}
  const open=async()=>{
    await $('.hit-last').waitFor()
    await $('.hit-setup').click()
    assert.equal(await $('.slots .slot:nth-child(8)').getAttribute('aria-label'),'第 8 抽 奶蛙')
    await press('改编')
    await $('.file-info.paired').waitFor()
  }
  await open()
  assert.equal(await $('[aria-label="角色版本"] .on').innerText(),'分层立绘')
  assert.equal(writes.length,0)
  await snap('01-migrated')
  await press('试演')
  await $('.preview-screen').waitFor()
  await press('中景','footer.preview-footer')
  await snap('02-group')
  await press('返回','footer.preview-footer')
  await press('3D 模型','[aria-label="角色版本"]')
  await $('[aria-label="卡片名称"]').fill('测试副本')
  await press('放入第 9 抽')
  await $('.slots .slot:nth-child(9)').waitFor()
  await press('返回卡池')
  await p.waitForTimeout(950)
  const updated=JSON.parse(rows.get('phaseFM/current').state)
  assert.ok(writes.includes('phaseFM/current'))
  assert.deepEqual(updated.last,JSON.parse(JSON.stringify(original)))
  assert.equal(updated.last.cards[7].id,'o5')
  assert.equal(updated.config.slots[7],'bobo')
  assert.equal(updated.presetVersion,profile().presetVersion)
  assert.deepEqual(updated.cards.find(c=>c.id==='existing'),fixture.cards[0])
  const chosen=updated.cards.find(c=>c.name==='测试副本')
  assert.equal(updated.config.slots[8],chosen.id)
  assert.deepEqual(chosen.actors.map(a=>a.kind),['model','image','image'])
  await p.reload()
  await open()
  assert.equal(await $('[aria-label="角色版本"] .on').innerText(),'3D 模型')
  await press('分层立绘','[aria-label="角色版本"]')
  await snap('03-edit')
  assert.deepEqual([...loaded].sort(),files.sort())
  assert.deepEqual(errs,[])
  console.log('PASS',loaded.size,'files, double-S upgrade, legacy model snapshot, local draft switch, retained history, frame preview')
}finally{if(errs.length)console.error(errs.slice(0,3));await browser.close()}
