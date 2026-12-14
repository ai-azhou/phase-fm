import {web} from './flow-lib.mjs'
import assert from 'node:assert/strict'
const mobile=process.env.MOBILE==='1'
const h=await web({mobile,name:mobile?'layouts-touch':'layouts'})
const {page,$,click,wait,view,snap,title,btn,ready,quit,bad,layout}=h
async function act(name){await snap(name,430);console.log(name,JSON.stringify(await layout()))}
try{
 if(mobile){
  await page.setViewportSize({width:390,height:844})
  await act('01-portrait')
  await click(title('使用说明','#phoneHead'))
  await act('02-help')
  await click(title('关闭工作台'))
  await btn('十连编排','#phoneControls')
 }else{
  await act('01-wide')
  await click('.hit-setup')
 }
 await act('03-setup')
 await btn('随机抽取')
 await act('04-random')
 await btn('自由编排')
 await click('nav[role="tablist"] button:nth-child(2)')
 await act('05-library')
 await btn('复制改编')
 await act('06-crew')
 await btn('试演')
 await $('.preview-screen').waitFor()
 await wait(1250)
 await btn('左侧')
 await act('07-portrait-shot')
 await btn('返回','footer.preview-footer')
 await act('08-after-preview')
 await click(title('关闭当前页'))
 await btn('制作新卡','.section-tools')
 await act('09-add')
 await btn('三人组合')
 await act('10-three')
 await click(title('关闭当前页'))
 await btn('放弃编辑')
 await click('.panel-head nav button:first-of-type')
 const sets=mobile?[[844,390],[667,375],[932,430],[360,780],[320,568],[768,1024]]:[[1366,768],[1152,664],[980,768],[1280,672],[1920,1080]]
 for(const [width,height]of sets){
  await page.setViewportSize({width,height})
  await act('11-'+width)
 }
 console.log('faults',bad)
 assert.equal(bad.length,0)
}catch(e){console.error(e);await snap('failed');process.exitCode=1}
finally{await quit()}
