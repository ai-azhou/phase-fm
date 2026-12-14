import { chromium } from 'playwright'
import fs from 'node:fs/promises'
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage()
page.on('pageerror',e=>console.error(e))
page.on('console',m=>{if(m.type()==='error')console.error(m.text())})
try {
  await page.goto('http://127.0.0.1:'+(process.env.PORT||5292)+'/tests/actors.html')
  await page.waitForFunction(()=>window.ready)
  for(const mode of ['nix','nix-rig','nix-static','turntable']) {
    const {data,...result} = await page.evaluate(async mode=>{
      const {inspectModel}=await import('../src/actors/index.js')
      const blob=await (await fetch((['nix','turntable'].includes(mode)?'/actors/':'/tests/actors-models/')+mode+'.glb')).blob()
      const src=URL.createObjectURL(blob)
      const {thumbnail,...info}=await inspectModel({id:mode,src,kind:'model',object:mode==='turntable'})
      URL.revokeObjectURL(src)
      const image=await createImageBitmap(thumbnail)
      const reader=new FileReader()
      const uri=await new Promise(resolve=>{reader.onload=()=>resolve(reader.result);reader.readAsDataURL(thumbnail)})
      return {...info,data:uri.split(',')[1],width:image.width,height:image.height,mime:thumbnail.type}
    },mode)
    console.log(mode,result)
    await fs.writeFile((['nix','turntable'].includes(mode)?'public/actors/':'tests/actors-images/')+mode+'.webp',Buffer.from(data,'base64'))
  }
} finally { await browser.close() }
