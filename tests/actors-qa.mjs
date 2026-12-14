import { chromium } from 'playwright'
import { readFile } from 'node:fs/promises'
import { createRequire } from 'node:module'
import { DRACOExporter } from 'three/addons/exporters/DRACOExporter.js'
import { BufferGeometry, Float32BufferAttribute, Mesh } from 'three'
const js=await readFile('node_modules/three/examples/jsm/libs/draco/gltf/draco_encoder.js','utf8')
globalThis.DracoEncoderModule = new Function('require','__dirname',js+'\nreturn DracoEncoderModule;')(createRequire(import.meta.url),process.cwd())
const geo=new BufferGeometry()
geo.setAttribute('position',new Float32BufferAttribute([-.2,0,0,.2,0,0,0,1.8,0],3))
geo.setIndex([0,1,2])
const bytes=new DRACOExporter().parse(new Mesh(geo),{exportNormals:false,exportUvs:false})
const browser=await chromium.launch({channel:'chrome',headless:true,args:['--enable-unsafe-swiftshader']})
const page=await browser.newPage()
const foreign=[]
const url=process.argv[2]||'http://127.0.0.1:5292/tests/actors-qa.html'
const origin=new URL(url).origin
page.on('request',request=>{if(!/^(?:data:|blob:)/.test(request.url()) && !request.url().startsWith(origin+'/'))foreign.push(request.url())})
page.on('pageerror',e=>console.error(e))
page.on('console',m=>{if(['error','warning'].includes(m.type()))console.error(m.text())})
try{
 await page.goto(url)
 await page.waitForFunction(()=>window.ready,{},{timeout:15000})
 const tests=await page.evaluate(async bytes=>await Promise.race([window.check(bytes),new Promise((_,reject)=>setTimeout(()=>reject(new Error('Test timeout')),55000))]),Array.from(new Uint8Array(bytes.buffer)))
 console.log('Checks passed',tests.length,tests)
 if(foreign.length)throw new Error('Unauthorized requests '+foreign.join(' '))
 console.log('No nonlocal requests')
}catch(e){console.error('Passed before failure:',await page.evaluate(()=>window.tests));throw e}
finally{await browser.close()}
