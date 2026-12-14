// Exercise the ordinary controls on the production page. Replace one member,
// place an animated prop and two consecutive S cards, recall the recorded cast.
import assert from 'node:assert/strict'
import {web,goThrough,saveVideo} from './flow-lib.mjs'
import path from 'node:path'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,webkit:process.env.WEBKIT==='1',name:'custom'})
const {page,$,click,wait,ready,snap,btn,title,quit,bad}=h
const entry=async f=>{
 const field=$('input[data-field=src]')
 if(process.env.EMBED||process.env.CHOOSER){
   const pending=page.waitForEvent('filechooser')
   await click(field)
   await (await pending).setFiles(f)
 }else await field.setInputFiles(f)
 await $('.file-info').filter({hasText:path.basename(f)}).waitFor({timeout:30000})
 await $('.working').waitFor({state:'detached'})
}
const use=async(i,name)=>{
 await title('卡片名称').fill(name)
 await btn('放入第 '+i+' 抽')
 await $('.slots .slot:nth-child('+i+')').waitFor()
 assert.ok((await $('.slots .slot:nth-child('+i+')').innerText()).includes(name))
 console.log('placed',i,name)
}
const slot=i=>click('.slots .slot:nth-child('+i+')')
try{
  await click('.hit-setup')
  await btn('改编')
  assert.equal(await $('.trio-picker .selected').innerText(),'中央')
  await entry('public/actors/nix.glb')
  await title('角色名').fill('NIX-08')
  await title('模型动作').selectOption('Pulse · 律动')
  await title('卡片名称').fill('霓虹协奏')
  await snap('01-mix')
  await btn('试演')
  if(process.env.EMBED){
    await wait(1450)
    console.log('preview',await $('.studio-modal').getAttribute('class'),await $('.dialog-toast').textContent())
  }
  await $('.working').waitFor({state:'detached'})
  await btn('中景','footer.preview-footer')
  await snap('02-medium',460)
  await btn('返回','footer.preview-footer')
  await use(9,'霓虹协奏')
  await slot(7)
  await click('[aria-label="选用伊可"]')
  await slot(8)
  await click('[aria-label="选用绫"]')
  await slot(1)
  await btn('改编')
  assert.equal(await $('.grade-selector .selected').innerText(),'B')
  await entry('tests/actors-models/turntable.glb')
  await title('卡片名称').fill('午夜唱盘')
  await snap('03-vinyl')
  await btn('试演')
  if(process.env.EMBED){
    await wait(1450)
    console.log('preview',await $('.studio-modal').getAttribute('class'),await $('.dialog-toast').textContent())
  }
  await $('.working').waitFor({state:'detached'})
  await btn('揭晓','footer.preview-footer')
  await snap('04-turntable',470)
  await btn('返回','footer.preview-footer')
  await use(1,'午夜唱盘')
  await slot(9)
  await snap('05-program')
  await btn('返回卡池')
  await page.reload();await ready()
  await click('.hit-setup')
  assert.match(await $('.slots .slot:nth-child(8)').innerText(),/绫/)
  assert.match(await $('.slots .slot:nth-child(9)').innerText(),/霓虹协奏/)
  await btn('返回卡池')
  const result=await goThrough(h,{spam:true,shots:true})
  assert.match(result[0],/B 级 · 午夜唱盘/)
  assert.match(result[6],/B 级 · 伊可/)
  assert.match(result[7],/S 级 · 绫/)
  assert.match(result[8],/S 级 · 霓虹协奏/)
  if(process.env.VIDEO)await saveVideo(h,process.env.VIDEO,process.env.QUALITY||'standard')
  await click('#tools .btn-home')
  // Subsequent edits must not affect the recorded result.
  await click('.hit-library')
  await $('.pool-card:has-text("霓虹协奏")').click()
  await btn('编辑','.selection')
  await title('卡片名称').fill('后来的版本')
  await btn('保存到素材库')
  await $('.shelf').waitFor()
  await btn('返回卡池')
  await page.reload()
  await ready()
  await click('.hit-last')
  await $('#tools:not([hidden])').waitFor()
  const history=await $('#announce').textContent()
  assert.ok(history.includes('霓虹协奏')&&!history.includes('后来的版本'))
  await snap('13-history')
  assert.equal(bad.length,0)
  console.log('PASS',history)
}catch(e){
 console.error(e);await snap('failed')
 process.exitCode=1
}finally{await quit()}
