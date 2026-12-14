// Verify decoded pixels on the live and export paths in the same tab.
// Draws put their best card in a different slot from the default.
import {chromium} from 'playwright'
import assert from 'node:assert/strict'
const b=await chromium.launch({channel:'chrome',headless:true})
try{
 const page=await b.newPage(),errors=[]
 page.on('pageerror',e=>errors.push(e.message))
 await page.goto('http://127.0.0.1:'+(process.env.PORT||5280)+'/tests/film.html')
 await page.waitForFunction(()=>window.config)
 const frames=await page.evaluate(async()=>{
   const {Player}=await import('/src/core/player.js')
   const {seekVideo}=await import('/src/core/reel.js')
   const player=Object.create(Player.prototype)
   const surface=document.createElement('canvas')
   surface.width=320;surface.height=180
   const ctx=surface.getContext('2d',{willReadFrequently:true})
   function count(frame){
     ctx.drawImage(frame,0,0,320,180)
     const data=ctx.getImageData(0,0,320,180).data
     let gold=0,pink=0,blue=0
     for(let i=0;i<data.length;i+=4){
       const r=data[i],g=data[i+1],b=data[i+2]
       if(r>189&&g>108&&r-b>66&&g-b>29)gold++
       if(r>145&&b>144&&b-g>58&&r-g>46)pink++
       if(b>141&&b-r>71&&b-g>20)blue++
     }
     return {gold,pink,blue}
   }
   const samples=[]
   for(const [id,k]of [['aya',0],['o0',3],['nova',9],['crew',2]]){
     const slots=Array(10).fill('o0')
     slots[k]=id
     const {grade}=await config('test',slots)
     player.grades=grade
     const clip=await player.getClip()
     const seconds=3.88333334
     const live=count(await seekVideo(clip,seconds+.002))
     const third=count(await film.render(1.45+seconds))
     const sign=count(await film.render(1.45+5.876))
     const tower=count(await film.render(7.55+4.37))
     samples.push({id,live,third,sign,tower,videos:document.querySelectorAll('video.tape').length})
     await film.dispose()
   }
   return samples
 })
 console.log(JSON.stringify(frames))
 assert.deepEqual(errors,[])
 const [s,b1,a,s2]=frames
 for(const f of frames)assert.equal(f.videos,1)
 for(const x of [s,s2])for(const y of [a,b1]){
   for(const k of ['live','third','sign','tower'])assert.ok(x[k].gold>y[k].gold+300,k+' missing S contrast')
 }
 assert.ok(a.sign.pink>b1.sign.pink+300)
 assert.ok(b1.sign.blue>a.sign.blue+300)
}finally{await b.close()}
