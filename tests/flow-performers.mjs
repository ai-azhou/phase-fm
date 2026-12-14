// End-to-end check in a new, temporary browser context. The desktop app's
// private preview and its owner's stored cards are not accessed by this test.
import {web} from './flow-lib.mjs'
import assert from 'node:assert/strict'
const mobile=process.env.MOBILE==='1', wk=process.env.WEBKIT==='1'
const h=await web({mobile,webkit:wk,name:'performers'+(mobile?'-mobile':''),size:mobile?{width:390,height:844}:undefined})
const {page,$,snap,title,btn,ready,wait,layout,click,quit,bad}=h
const group='[aria-label="角色版本"]'
const toggle=label=>btn(label,group)
const member=label=>btn(label,'.trio-picker')
async function version(expected){
  await $(group).waitFor({state:'visible'})
  assert.equal((await $(group+' [aria-pressed="true"]').innerText()).trim(),expected)
  assert.equal(await title('模型动作').count(),+(expected==='3D 模型'))
  const overlap=await $('.file-info.paired').evaluate(el=>({
    overflow:el.scrollWidth-el.clientWidth,
    // WebKit's transparent file input includes the unselected filename
    // in scrollWidth even when it fits the label. Check the visible text.
    cut:[...el.querySelectorAll('button,label')].filter(b=>{
      const bounds=b.getBoundingClientRect()
      const text=Array.from(b.childNodes).filter(n=>n.nodeType===3&&n.textContent.trim())
      for(const n of text){
        const r=document.createRange()
        r.selectNodeContents(n)
        const t=r.getBoundingClientRect()
        if(t.left<bounds.left-1||t.right>bounds.right+1||t.bottom>bounds.bottom+1||t.top<bounds.top-1)return true
      }
      const input=b.querySelector('input[type=file]')
      return input && Math.abs(input.getBoundingClientRect().width-b.clientWidth)>1
    }).map(b=>b.innerText)
  }))
  assert.ok(overlap.overflow<=2,JSON.stringify(overlap))
  assert.deepEqual(overlap.cut,[])
}
const setup=async()=>{
  if(mobile)await btn('十连编排','#phoneControls')
  else await click('.hit-setup')
  await btn('改编')
  await $('.trio-picker .selected').waitFor()
  assert.equal(await title('角色名').inputValue(),'绫')
}
try{
 await setup()
 await version('分层立绘')
 await snap('01-linked')
 await toggle('3D 模型')
 await version('3D 模型')
 await title('模型动作').selectOption('still')
 await toggle('分层立绘')
 await version('分层立绘')
 await snap('02-art')
 await member('左侧')
 assert.equal(await title('角色名').inputValue(),'莉希')
 await version('分层立绘')
 await toggle('3D 模型')
 await version('3D 模型')
 await member('右侧')
 assert.equal(await title('角色名').inputValue(),'烬')
 assert.equal(await $(group).count(),0)
 await member('中央')
 await version('分层立绘')
 await toggle('3D 模型')
 assert.equal(await title('模型动作').inputValue(),'still')
 await title('模型动作').selectOption('auto')
 const checkpoints=mobile?[[320,568],[360,780],[667,375],[844,390],[390,844]]:[[980,720],[1280,720],[1440,900]]
 for(const [width,height] of checkpoints) {
   await page.setViewportSize({width,height})
   await wait(150)
   await version('3D 模型')
   await $(group).scrollIntoViewIfNeeded()
   console.log('layout',width,height,JSON.stringify(await layout()))
   await snap('03-model-'+width)
 }
 await btn('试演')
 await $('.preview-screen').waitFor()
 await $('.working').waitFor({state:'detached'})
 await btn('左侧','footer.preview-footer')
 await snap('04-live',740)
 await btn('中景','footer.preview-footer')
 await snap('05-group',620)
 await btn('返回','footer.preview-footer')
 await member('左侧')
 await toggle('分层立绘')
 await version('分层立绘')
 await title('卡片名称').fill('午夜合奏')
 await btn('放入第 9 抽')
 await $('.slots .slot:nth-child(9)').waitFor()
 assert.match(await $('.slots .slot:nth-child(9)').innerText(),/午夜合奏/)
 await btn('返回卡池')
 await page.reload()
 await ready()
 await setup()
 await version('3D 模型')
 await member('左侧')
 await version('分层立绘')
 await toggle('3D 模型')
 await version('3D 模型')
 await snap('06-restored')
 assert.deepEqual(bad,[])
 console.log('PASS · two choices, three slots, independent controls, original illustration, reload and re-edit')
}catch(e){
 console.error(e);await snap('failed');process.exitCode=1
}finally{await quit()}
