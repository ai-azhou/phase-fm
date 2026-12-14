// Place four independent GLB models in a row, then cut to the three-person S.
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
const dir=path.resolve(process.env.QA_ARTWORK||'examples','随身设备')
const plan=[
  [6,'rix-pad','十键取样器'],
  [7,'jin-radio','调频接收机'],
  [8,'aya-dial','采样播放器']
]
try{
  await click('.hit-setup')
  await slot(5)
  await click('[aria-label="选用黄标唱机"]')
  for(const [p,id,label] of plan){
    await slot(p)
    // Position eight now starts as the solo S, so select a B item first.
    if(p===8)await click('[aria-label="选用冰川脉冲"]')
    await btn('改编')
    assert.equal(await $('.grade-selector .selected').innerText(),'B')
    await entry(path.join(dir,id+'.glb'))
    await use(p,label)
  }
  await snap('01-gear')
  await btn('返回卡池')
  await page.reload();await ready()
  const result=await goThrough(h,{spam:true,shots:true,action:async(_,i)=>{
    if(i>=4&&i<8)await snap('gear-'+i,450)
  }})
  assert.match(result[4],/B 级 · 黄标唱机/)
  for(const [p,id,label] of plan)assert.ok(result[p-1].includes('B 级 · '+label))
  assert.ok(result[8].includes('S 级 · 夜航电台'))
  if(process.env.VIDEO)await saveVideo(h,process.env.VIDEO,process.env.QUALITY||'high')
  assert.equal(bad.length,0)
  console.log('PASS',result)
}catch(e){console.error(e);await snap('failed');process.exitCode=1}
finally{await quit()}
