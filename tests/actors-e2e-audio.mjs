// End-to-end playback check for short and trimmed voice files imported by a native chooser.
import { chromium } from 'playwright'
import assert from 'node:assert/strict'
import { preview } from 'vite'
import { execFileSync } from 'node:child_process'
import { mkdtemp,unlink,rmdir,writeFile,appendFile } from 'node:fs/promises'
import { resolve,join } from 'node:path'
import { shortCue } from './actors-e2e-fixtures.mjs'
const folder=resolve(process.env.QA_DIR||'tests/shots/QA-actors')
const dir=await mkdtemp(join(folder,'voice-'))
const logPath='tests/actors-e2e-audio.log'
await writeFile(logPath,'')
async function log(line){console.log(line);await appendFile(logPath,line+'\n')}
const outDir=resolve(process.argv[2]||'dist')
const port=+(process.env.QA_PORT||5297)
const server=await preview({configFile:false,logLevel:'warn',build:{outDir},preview:{host:'127.0.0.1',port,strictPort:true}})
let browser
try {
 const input=await shortCue(dir)
 const medium=join(dir,'echo-1s.m4a')
 const long=join(dir,'echo-25s.mp3')
 for(const [file,t] of [[medium,1],[long,25]]){
   execFileSync('ffmpeg',['-v','error','-y','-nostdin','-f','lavfi','-i','sine=frequency=1220:duration='+t+':sample_rate=44100','-b:a','128k',file])
 }
 browser=await chromium.launch({channel:'chrome',headless:true})
 const page=await browser.newPage({viewport:{width:1440,height:900}})
 const errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text())})
 await page.goto('http://127.0.0.1:'+port+'/')
 await page.locator('#boot').waitFor({state:'detached'})
 await page.locator('.hit-library').click()
 const panel=page.locator('#workbench')
 const button=name=>panel.getByRole('button',{name,exact:true}).first()
 await button('制作新卡').click()
 const play=button('试听')
 for(const [file,name,target] of [[input,'M7-cue.wav',.60],[medium,'echo-1s.m4a',1],[long,'echo-25s-22s.wav',22.44]]) {
   const choose=page.waitForEvent('filechooser')
   await panel.locator('[data-field=voice]').click()
   await (await choose).setFiles(file)
   await panel.locator('.voice-file + small').filter({hasText:name}).waitFor()
   await panel.locator('.working').waitFor({state:'detached'})
   await unlink(file)
   await log('Imported '+name+' then removed its external source copy.')
   if(target>22){
     const text=await panel.locator('.dialog-toast').textContent()
     assert(text.includes('22.4'))
     await log('Observed trim message: '+text)
   }
   const before=await play.innerHTML()
   const start=Date.now()
   await play.click()
   await page.waitForFunction(before=>document.querySelector('button[aria-label=试听]')?.innerHTML!==before,before,{timeout:3000})
   await page.waitForFunction(before=>document.querySelector('button[aria-label=试听]')?.innerHTML===before,before,{timeout:28000})
   const actual=(Date.now()-start)/1000
   await log('Audition elapsed '+actual+' s (expected clip '+target+' s plus UI overhead).')
   assert(actual>=target-.1&&actual<=target+1.2)
 }
 assert.deepEqual(errors,[])
 await log('PASS. WAV/M4A and trimmed MP3 auditioned with no playback or decoding failures.')
 await rmdir(dir)
}finally {await browser?.close();await server.close()}
