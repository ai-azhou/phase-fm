// Fixed fixture order exercises live meshes, the shot solver and all drawing layers.
import {chromium} from 'playwright'
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
const dir='tests/shots/'+(process.env.NAME||'studio')
const browser=await chromium.launch({channel:'chrome',headless:true})
await fs.mkdir(dir,{recursive:true})
const errors=[]
try {
 const page=await browser.newPage({viewport:{width:1280,height:720},acceptDownloads:true})
 page.on('pageerror',e=>errors.push(e.message))
 page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,300))})
 await page.goto('http://127.0.0.1:'+(process.env.PORT||5280)+'/tests/film.html')
 await page.waitForFunction(()=>!!window.config)
 const cards=await page.evaluate(async type=>{
   const {actorVersion,builtins}=await import('/src/core/pool.js')
   const card=(id,name,grade,actors,more={})=>({id,grade,type:'person',name,actors,...more})
   const base=id=>builtins.find(c=>id===c.id).actors[0]
   const fixture=(file,id,name,animation)=>({
     ...actorVersion(base('nix'),'model'),id,name,src:file,animation,thumb:undefined
   })
   const staticModel=fixture('/tests/actors-models/nix-static.glb','s0','定格','still')
   const rig=fixture('/tests/actors-models/nix-rig.glb','s1','骨骼','pose')
   const live=fixture('./actors/nix.glb','s2','演奏','auto')
   const custom=[
    card('mix1','合成信号','S',[live,staticModel,rig]),
    card('mix2','霓虹协奏','S',[live,base('rix'),base('jin')],{voice:'./score/phase.mp3'}),
    card('nixSolo','NIX-08','S',[live],{voice:'./score/level.mp3'}),
    card('solo','绫','S',[base('aya')],{voice:'./score/phase.mp3'}),
    card('blue','蓝色回响','B',[rig])
   ]
   return await config(type,['mix1','mix2','nixSolo','solo','blue','echo','nix','nova','aya','o0'],custom)
 },process.env.PROFILE||'test')
 console.log(cards)
 for (const [i,start] of cards.firstTimes.slice(0,8).entries()){
   const times=i<4?[1.428,2.87,4.99,6.65,10.2,13.61,15.86,18.8,21.6]:[2.39]
   for(let k=0;k<times.length;k++){
      const img=await page.evaluate(t=>window.frame(t),start+times[k])
      const bytes=Buffer.from(img,'base64')
      assert.ok(bytes.length>31000)
      await fs.writeFile(dir+'/t'+(i+1)+'-'+k+'.jpg',bytes)
   }
 }
 console.log('errors',errors)
 assert.equal(errors.length,0)
}finally{await browser.close()}
