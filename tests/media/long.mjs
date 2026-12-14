// Run the repository film fixture with extra memory telemetry. The fixture
// itself stays untouched, including its actual download and audio code.
import { createServer } from 'vite'
import { spawn } from 'node:child_process'
import fs from 'node:fs'
import path from 'node:path'
import { setTimeout as sleep } from 'node:timers/promises'

const dir = path.resolve('tests/shots/QA-long', process.env.RECHECK === '1' ? 'recheck' : '')
const slots = ['crew', 'aya', 'rix', 'jin', 'crew', 'crew', 'rix', 'aya', 'jin', 'crew']
const server = await createServer({
  server: { port: 5293, host: '127.0.0.1', strictPort: true, hmr: false, watch: null },
  cacheDir: path.join(dir, 'vite'), logLevel: 'error', optimizeDeps: { entries: ['tests/film.html'] },
})
const temp = 'tests/media/.long-driver.mjs'
fs.mkdirSync(dir,{recursive:true})
const setup = `
const dir = process.env.QA_LONG
const trace = dir + '/' + profile + '.jsonl'
const cdp = await page.context().newCDPSession(page)
const root = await browser.newBrowserCDPSession()
await page.addInitScript(() => {
  const make = URL.createObjectURL.bind(URL)
  window.__downloads = []
  URL.createObjectURL = blob => {
    const result = make(blob)
    if (blob?.type === 'video/mp4' && blob.size > 15e6) window.__downloads.push(result)
    return result
  }
})
const {execFileSync} = await import('node:child_process')
const started = performance.now()
let measuring = false
const mem = async (label, gc = false) => {
  if (measuring && !gc) return
  measuring = true
  try {
    if (gc) await cdp.send('HeapProfiler.collectGarbage')
    const heap = await cdp.send('Runtime.getHeapUsage')
    const dom = await cdp.send('Memory.getDOMCounters')
    const p = await page.evaluate(()=>window.progress || 0)
    const {processInfo} = await root.send('SystemInfo.getProcessInfo')
    const types = Object.fromEntries(processInfo.map(v=>[v.id,v.type]))
    const rows = execFileSync('ps',['-p',Object.keys(types).join(','),'-o','pid=,rss='], {encoding:'utf8'}).trim().split(String.fromCharCode(10))
    const rss = {}
    for(const line of rows) {
      const [pid,kib]=line.trim().split(/ +/).map(Number)
      if(pid && kib && types[pid]) rss[types[pid]]=(rss[types[pid]]||0)+kib
    }
    const observation={ label, seconds:+((performance.now()-started)/1000).toFixed(2),progress:p, heap, dom, rssKiB:rss }
    fs.appendFileSync(trace,JSON.stringify(observation)+'\\n')
    const mb=x=>Math.round(x/(1<<20))
    console.log(label,observation.seconds,p.toFixed(4),'heap',mb(heap.usedSize),'backing',mb(heap.backingStorageSize),'rss',Math.round(Object.values(rss).reduce((a,b)=>a+b,0)/1024))
  } finally { measuring=false }
}
fs.writeFileSync(trace,'')
console.log('browser',browser.version(),'profile',profile)
`
const end = `
   await mem('downloaded')
   await page.evaluate(async()=> {
      for(const url of window.__downloads) URL.revokeObjectURL(url)
      window.__downloads.length = 0
      await window.film?.dispose()
      window.film=null
   })
   await page.waitForTimeout(1250)
   await mem('revoked-gc', true)
   await page.waitForTimeout(2800)
   await mem('settled-gc',true)
   await page.goto('about:blank')
   await page.waitForTimeout(1250)
   await mem('blank-gc',true)
   await cdp.detach(); await root.detach()
   await page.context().close()`
const driver=fs.readFileSync('tests/check-film.mjs','utf8')
  .replace("}finally{await browser.close()}", "}finally{await browser.close()} process.exit(0)")
  .replace("const dir='tests/shots/'+output",setup)
  .replace('const start=performance.now()', "await mem('loaded',true);const start=performance.now()")
  .replace('console.log(timeline)', `
 console.log(timeline)
 const ids=await page.evaluate(()=>window.film.track.cards.map(s=>s.card.id))
 if (JSON.stringify(ids)!==process.env.SLOTS || timeline.duration!==264.8 || timeline.grade.some(g=>g!=='S')) throw Error('Unexpected draw')
 await mem('configured',true)`)
  .replace(/const timer=setInterval\(async.*9000\)/,"const timer=setInterval(()=>mem('rendering').catch(console.error),2500)")
  .replace("await (await got).saveAs(dir+'/'+profile+'.mp4')", "await (await got).saveAs(dir+'/'+profile+'.mp4');clearInterval(timer);"+end)
fs.writeFileSync(temp,driver)
try {
  await server.listen()
  const profiles=process.argv.length>2?process.argv.slice(2):['standard','high']
  for (const p of profiles) {
    console.log(new Date().toISOString(),p,slots)
    const child=spawn(process.execPath,[temp,p],{stdio:'inherit',env:{...process.env, QA_LONG:dir,PORT:'5293',VIDEO:'audio',SLOTS:JSON.stringify(slots)}})
    const code=await new Promise(resolve=>child.on('close',resolve))
    if(code!==0) throw Error(p+' run returned code '+code)
    await sleep(1700)
  }
} finally {
  await server.close()
  fs.unlinkSync(temp)
}
