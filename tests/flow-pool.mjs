import {web,saveVideo,goThrough} from './flow-lib.mjs'
import assert from 'node:assert/strict'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,name:mobile?'chance-m':'chance'})
const {page,context,url,$,wait,click,snap,view,btn,title,ready,quit,bad}=h
const setRates=async (s,a,b)=>{
   for(const [g,v] of [['S',s],['A',a],['B',b]])await title(g+' 级概率').fill(String(v))
}
try {
  await click('.hit-setup')
  await btn('随机抽取')
  await setRates(0,0,99)
  await snap('01-invalid')
  await btn('保存并返回')
  assert.ok(await $('#workbench').isVisible())
  assert.match(await $('.status-text').innerText(),/100%/)
  await setRates(0,0,100)
  assert.match(await $('.status-text').innerText(),/额外/)
  await btn('不设保底')
  await btn('保存并返回')
  await $('#workbench').waitFor({state:'hidden'})
  await wait(290)
  await page.reload()
  await ready()
  await click('.hit-setup')
  assert.equal(await title('B 级概率').inputValue(),'100')
  await snap('02-all-B')
  await btn('返回卡池')
  const other=await h.browser.newContext()
  const otherPage=await other.newPage()
  await otherPage.goto(url)
  await otherPage.locator('.hit-setup').click()
  assert.equal(await otherPage.locator('[aria-label="B 级概率"]').inputValue(),'80')
  await other.close()
  const out=await goThrough(h,{spam:true})
  console.log('NO S',out)
  assert.ok(out.every(x=>x.includes(' B 级')))
  await snap('03-settlement')
  if(process.env.VIDEO){
    await saveVideo(h,'test-B','standard')
    await saveVideo(h,'test-B-2','standard')
  }
  await click('#tools .btn-home')
  await click('.hit-setup')
  await btn('自由编排')
  await click('.slots .slot:nth-child(9)')
  await click('[aria-label="选用绫"]')
  await click('.slots .slot:nth-child(8)')
  await click('[aria-label="选用夜航电台"]')
  await click('.slots .slot:nth-child(7)')
  await click('[aria-label="选用绫"]')
  await click('.slots .slot:nth-child(9)')
  await wait(300)
  await snap('04-repeat-warning')
  assert.match(await $('.adjust-row').textContent(),/第 7 抽/)
  await btn('保存并返回')
  await click('.hit-last')
  await $('#tools:not([hidden])').waitFor()
  assert.ok(!(await $('#announce').textContent()).includes('夜航电台'))
  await click('#tools .btn-home')
  if(process.env.REPEAT){
     const arr=await goThrough(h,{spam:true,shots:false,action:async(_,i)=>{if([6,7,8].includes(i))await snap('05-repeat-'+i,820)}})
     assert.ok(arr[6].includes('绫'));assert.ok(arr[7].includes('夜航电台'));assert.ok(arr[8].includes('绫'))
     await snap('06-triple')
  }
  assert.equal(bad.length,0)
  console.log('PASS',bad)
} catch(e){console.error(e);await snap('failed');process.exitCode=1}
finally{await quit()}
