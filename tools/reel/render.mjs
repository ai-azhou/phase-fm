// node tools/reel/render.mjs [--test [--full]] [--stage] [--grade=S]
// Render each grade in an independent scene so shader and movie caches
// never share a stale S cue between passes.
// --test writes a contact sheet's source frames. --stage renders the full
// movie in REEL_OUT without replacing the currently bundled master.
import {chromium} from 'playwright'
import {createServer} from 'vite'
import {spawn} from 'node:child_process'
import {once} from 'node:events'
import fs from 'node:fs'

const grade=process.argv.find(a=>a.startsWith('--grade='))?.split('=')[1]
if(!grade){
  for(const key of ['B','A','S']){
    const child=spawn(process.execPath,[...process.argv.slice(1),'--grade='+key],{stdio:'inherit'})
    const [code]=await once(child,'exit')
    if(code!==0)throw Error('Render failed: '+key)
  }
  process.exit(0)
}
if(!['S','A','B'].includes(grade))throw Error('Unknown grade')
const clip=grade==='B'?'start.mp4':'start-'+grade.toLowerCase()+'.mp4'
const test=process.argv.includes('--test')
const stage=process.argv.includes('--stage')
const w=test&&!process.argv.includes('--full')?960:1920
const dir=(process.env.REEL_OUT||'release/reel')+'/'+grade
const fps=60,frames=366
const samples=[.19,.31,.68,1.06,1.47,1.91,2.03,2.24,2.56,3.21,3.61,3.75,3.92,4.06,4.21,4.34,4.59,4.79,4.99,5.10,5.21,5.33,5.57,5.82,5.93]
const seq=test?samples:Array.from({length:frames},(_,i)=>i/fps)
fs.mkdirSync(dir,{recursive:true})
const server=await createServer({
  cacheDir:dir+'/vite',server:{port:5424,hmr:false,host:'127.0.0.1'},
  logLevel:'error',optimizeDeps:{entries:['tools/reel/index.html']}
})
let browser,proc,fatal
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
  const page=await browser.newPage({viewport:{width:w,height:w*9/16}})
  page.on('pageerror',err=>{fatal=err;console.error(err)})
  page.on('console',msg=>{
    if(msg.type()==='error')fatal=new Error(msg.text())
    if(['error','warning'].includes(msg.type()))console.log(msg.text().slice(-1100))
  })
  await page.goto(server.resolvedUrls.local[0]+'tools/reel/index.html?w='+w+'&grade='+grade)
  await page.waitForFunction('window.ready',null,{timeout:30000})
  // Preserve the generated RGB raster up to the single conversion to BT.709.
  if(!test){
    proc=spawn('ffmpeg',[
      '-loglevel','error','-y','-f','image2pipe','-framerate',String(fps),
      '-vcodec','png','-i','pipe:0','-an','-c:v','libx264','-preset','fast',
      '-crf','17','-g','30','-bf','0','-pix_fmt','yuv420p','-movflags','+faststart',
      '-colorspace','bt709','-color_primaries','bt709','-color_trc','bt709',
      '-vf','scale=in_range=pc:out_range=tv:out_color_matrix=bt709',dir+'/'+clip
    ],{stdio:['pipe','inherit','inherit']})
    proc.on('error',err=>{fatal=err})
    proc.stdin.on('error',err=>{fatal=err})
  }
  const start=Date.now()
  for(const [i,time] of seq.entries()){
    if(fatal)throw fatal
    const data=await page.evaluate(({time,test})=>{
      window.take(time)
      return document.querySelector('canvas').toDataURL(test?'image/jpeg':'image/png',.991).split(',')[1]
    },{time,test})
    if(fatal)throw fatal
    const buf=Buffer.from(data,'base64')
    if(test)fs.writeFileSync(dir+'/s'+String(i).padStart(2,'0')+'.jpg',buf)
    else if(!proc.stdin.write(buf))await once(proc.stdin,'drain')
    if(i%30===0||i===seq.length-1)console.log('frame',i,'elapsed',((Date.now()-start)/1000).toFixed(1))
  }
  if(proc){
    proc.stdin.end()
    const [exit]=await once(proc,'close')
    if(exit!==0)throw new Error('FFmpeg '+exit)
    if(!stage){
      fs.mkdirSync('public/reel',{recursive:true})
      fs.copyFileSync(dir+'/'+clip,'public/reel/'+clip)
    }
  }
}finally{
  if(proc&&proc.exitCode===null)proc.kill()
  await browser?.close()
  await server.close()
}
