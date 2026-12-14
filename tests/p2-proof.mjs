// Isolated visual regression screen for the two shipped model actors.
import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const root='http://127.0.0.1:'+(process.env.PORT||5280)
const out='tests/shots/'+(process.env.NAME||'cast-proof')
const browser=await chromium.launch({channel:'chrome',headless:true})
const page=await browser.newPage({viewport:{width:1280,height:720}})
const faults=[]
page.on('pageerror',e=>faults.push(String(e)))
page.on('console',m=>{if(m.type()==='error')faults.push(m.text().slice(0,500))})
const write=async(file,url)=>fs.writeFile(file,Buffer.from(url.split(',')[1],'base64'))
try{
 await fs.mkdir(out,{recursive:true})
 await page.goto(root+'/tests/actors.html')
 await page.waitForFunction(()=>window.ready)
 for (const key of ['aya','rix']) {
   const info=await page.evaluate(async key=>{
     const {actorVersion,builtins}=await import('../src/core/pool.js')
     const spec=actorVersion(builtins.find(c=>c.id===key).actors[0],'model')
     const src='/actors/'+key+'.glb'
     const actors=await import('../src/actors/index.js')
     const model=await actors.inspectModel({...spec,src})
     const data=await new Promise(resolve=>{
       const file=new FileReader()
       file.onload=()=>resolve(file.result)
       file.readAsDataURL(model.thumbnail)
     })
     const measured=await window.loadActor(key,{...spec,src})
     const current=window.actor
     const tree=[]
     current.root.traverse(x=>{if(x.isMesh)tree.push({name:x.name,targets:x.morphTargetDictionary,m:x.material.name})})
     return {data,measured,tree}
   },key)
   const {data,measured,tree}=info
   console.log(key,measured,tree.filter(q=>q.targets))
   assert.ok(measured.info.rigged)
   assert.ok(measured.info.animations.includes('FM Idle'))
   assert.deepEqual(measured.info.warnings,[])
   await write(out+'/'+key+'.webp',data)
   if(process.env.QUICK)continue
   const moments=[]
   for(const [label,shot,angle,depth,time]of [
    ['full','full',0,.99,0],['pose','full',0,.98,3.6],['mid','mid',-13,.87,4.62],['face','face',0,.97,2.0],
    ['lean','face',17,.98,5.35],['right','face',-23,.83,3.13],['turn','full',53,1,7.12],['back','full',164,1,6.37],
    ['close','face',0,.66,1.74],['other','mid',28,.84,1.74],['late','mid',0,.97,7.33],
    ['bind','full',0,.98,0],['preset','full',0,.98,1.5]]){
    const opts={time,angle,depth,shot,w:1600,h:900,grade:'S',animation:label==='bind'?'still':label==='preset'?'pose':'auto'}
    const {stats,grab}=await page.evaluate(opts=>({stats:window.frame(opts),grab:window.capture(opts)}),opts)
    moments.push({label,...stats})
    await write(out+'/'+key+'-'+label+'.png',grab)
   }
   const stats=await page.evaluate(()=>{
     const samples=[]
     for(let i=0;i<=48;i++){
       const time=8*i/48
       const {ground,top,tri,draws}=window.frame({time,animation:'auto',shot:'wide',w:320,h:180})
       samples.push({time,ground,top,tri,draws,face:window.actor.face.toArray()})
     }
     return samples
   })
   for(const step of stats){
     assert.ok(Math.abs(step.ground)<.0001,JSON.stringify(step))
     assert.ok(step.top>1.60&&step.top<1.98,JSON.stringify(step))
     assert.ok(step.tri>50000&&step.tri<100000,JSON.stringify(step))
     assert.ok(step.draws<60)
     assert.ok(step.face.every(Number.isFinite))
   }
   const move=Math.max(...stats.map(s=>s.face[0]))-Math.min(...stats.map(s=>s.face[0]))
   assert.ok(move>.001,'Expected the camera anchor to follow head movement')
   assert.deepEqual(tree.find(q=>q.targets)?.targets,{Blink:0,Glance:1,Smile:2})
   await fs.writeFile(out+'/'+key+'.json',JSON.stringify({measured,tree,moments,stats},null,2))
   console.log(key,'floor range',Math.min(...stats.map(s=>s.ground)),Math.max(...stats.map(s=>s.ground)),moments[1])
 }
 assert.deepEqual(faults,[])
}finally{if(faults.length)console.error(faults);await browser.close()}
