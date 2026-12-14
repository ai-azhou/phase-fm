// Native cancellation of the OS file chooser must not dismiss its parent editor.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const page=await browser.newPage({viewport:{width:1440,height:900}})
  await page.goto(process.argv[2]||'http://127.0.0.1:5288/')
  await page.locator('#boot').waitFor({state:'detached'})
  await page.locator('.hit-library').click()
  await page.getByRole('button',{name:'制作新卡',exact:true}).first().click()
  const input=page.locator('.maker input[type=file][data-field=src]')
  await input.waitFor({state:'visible'})
  page.on('console',msg=>console.log(msg.text()))
  await page.evaluate(()=>{
    document.addEventListener('cancel',e=>console.log('Native cancel event',e.target.tagName,e.target.type,e.isTrusted,e.bubbles),true)
  })
  console.log('Before cancel',await page.locator('#workbench h2').textContent())
  await input.click()
  await page.waitForTimeout(750)
  console.log('After cancel',await page.locator('#workbench h2').textContent())
  assert(await input.count(),'File chooser cancellation caused an unintended navigation')
  await page.keyboard.press('Escape')
  assert.equal(await page.locator('#workbench h2').textContent(),'卡池工作台')
  console.log('Escape works independently.')
}finally{await browser.close()}
