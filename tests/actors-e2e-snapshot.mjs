// Import through the native file picker. Change only the generated disk fixtures after
// saving, reload the page and verify the card can still stage the original artwork.
import { chromium } from 'playwright'
import { preview } from 'vite'
import assert from 'node:assert/strict'
import { readFile,mkdir,writeFile,copyFile,utimes,unlink,appendFile } from 'node:fs/promises'
import path from 'node:path'
import { createHash } from 'node:crypto'
const folder=path.resolve(process.env.QA_DIR||'tests/shots/QA-actors')
const build=path.resolve(process.argv[2]||'dist')
const logPath=path.join('tests','actors-e2e-snapshot'+(process.env.QA_LABEL||'')+'.log')
const log=async(...v)=>{console.log(...v);await appendFile(logPath,v.join(' ')+'\n')}
const port=+(process.env.QA_PORT||5296)
const server=await preview({configFile:false,logLevel:'warn',build:{outDir:build},preview:{host:'127.0.0.1',port,strictPort:true}})
let browser
try {
 const dir=path.join(folder,'external-'+port)
 await mkdir(dir,{recursive:true})
 await writeFile(logPath,'')
 await log('SHA256',createHash('sha256').update(await readFile(path.join(build,'index.html'))).digest('hex'))
 browser=await chromium.launch({channel:'chrome',headless:true})
 const errors=[]
 for(const kind of ['image','model']){
   const name='外部更改-'+kind
   const src=kind==='image'?path.join(folder,'layers/M7-src.png'):path.join(build,'actors/nix.glb')
   const target=path.join(dir,path.basename(src))
   await copyFile(src,target)
   const page=await browser.newPage({viewport:{width:1366,height:850}})
   page.setDefaultTimeout(10000)
   page.on('console',m=>{if(m.type()==='error'){const message=m.text().slice(0,160);errors.push(message);log('console',kind,message)}})
   const panel=page.locator('#workbench')
   const btn=n=>panel.getByRole('button',{name:n,exact:true}).first()
   await page.goto('http://127.0.0.1:'+port+'/')
   await page.locator('#boot').waitFor({state:'detached'})
   await page.locator('.hit-library').click()
   await btn('制作新卡').click()
   await panel.getByLabel('卡片名称',{exact:true}).fill(name)
   const pending=page.waitForEvent('filechooser')
   await panel.locator('input[data-field=src]').click()
   await (await pending).setFiles(target)
   await panel.locator('.file-info').getByText(path.basename(src),{exact:true}).waitFor()
   await panel.locator('.working').waitFor({state:'detached'})
   await btn('保存到素材库').click()
   await panel.locator('.selection h3').filter({hasText:name}).waitFor()
   await panel.locator('.selected .pc-face img.loaded').waitFor()
   await log(kind,'saved and readable')
   if(kind==='image'){
     const different=new Date(Date.now()-3600000)
     await utimes(target,different,different)
     await log(kind,'disk modification timestamp changed; contents unchanged')
   }else{
     await unlink(target)
     await log(kind,'removed generated disk copy')
   }
   await page.reload()
   await page.locator('#boot').waitFor({state:'detached'})
   await page.locator('.hit-library').click()
   await btn('自制').click()
   await panel.locator('.pool-card').filter({hasText:name}).click()
   await btn('试演').click()
   const result=await Promise.race([
     panel.locator('.scrubber:not([inert])').waitFor().then(()=>'ready'),
     panel.locator('.dialog-toast.visible.warn').waitFor().then(()=>panel.locator('.dialog-toast').textContent())
   ]).catch(()=> 'rehearsal unavailable')
   await log(kind,'preview after refresh',result)
   if(result!=='ready')errors.push(result)
   await page.screenshot({path:path.join(dir,kind+'.jpg'),quality:85})
   await page.close()
 }
 assert.deepEqual(errors,[])
 await log('PASS. Both saved files remained readable.')
} finally {await browser?.close();await server.close()}
