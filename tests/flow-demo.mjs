// The demonstration has its own cast. Replacing both featured slots first
// catches accidental reuse of the personal arrangement in either direction.
import assert from 'node:assert/strict'
import {web,goThrough} from './flow-lib.mjs'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,webkit:process.env.WEBKIT==='1',name:mobile?'demo-touch':'demo'})
const {page,$,click,title,button,btn,ready,snap,bad}=h
const slot=i=>$('.slots .slot:nth-child('+i+')')
const personal=[[8,'冰川脉冲'],[9,'伊可']]
const checkSlots=async()=>{
  for(const [i,name] of personal)assert.equal(await slot(i).getAttribute('aria-label'),'第 '+i+' 抽 '+name)
}
try{
  await click('.hit-setup')
  for(const [i,name] of personal){
    await click(slot(i))
    await click('[aria-label="选用'+name+'"]')
  }
  await checkSlots()
  await btn('保存并返回')
  await $('#workbench').waitFor({state:'hidden'})
  await page.reload()
  await ready()
  if(mobile){
    await page.setViewportSize({width:390,height:844})
    await click(title('使用说明','#phoneHead'))
  }else await click('.hit-help')
  const demo=button('双金演示')
  await demo.waitFor()
  await snap('01-demo')
  if(mobile){
    await page.setViewportSize({width:844,height:390})
    await snap('02-landscape')
  }
  const observed=await goThrough(h,{startSelector:demo,shots:true,spam:true})
  assert.equal(observed.map(s=>s.match(/([SAB]) 级/)[1]).join(''),'BABBBBBSSB')
  assert.match(observed[7],/第 8 抽 · S 级 · 奶蛙。/)
  assert.match(observed[8],/第 9 抽 · S 级 · 夜航电台。/)
  const result=await $('#announce').textContent()
  await click('#tools .btn-home')
  await page.reload()
  await ready()
  await click('.hit-last')
  await $('#tools:not([hidden])').waitFor()
  assert.equal(await $('#announce').textContent(),result)
  await click('#tools .btn-home')
  await click('.hit-setup')
  await checkSlots()
  await snap('03-personal')
  assert.deepEqual(bad,[])
  console.log('PASS · demo restores both S cards, personal slots unchanged, history retained')
}catch(error){console.error(error);await snap('failed');process.exitCode=1}
finally{await h.quit()}
