import {web} from './flow-lib.mjs'
import assert from 'node:assert/strict'
import path from 'node:path'
const root=path.resolve(process.env.QA_ARTWORK||'examples')
const h=await web({name:'proof-assets'})
const {page,$,click,wait,ready,snap,btn,title,quit,bad}=h
const loaded=new Set()
const upload=async (file,key='src')=>{
  const fileChooser=page.waitForEvent('filechooser')
  await click('[data-field='+key+']')
  const model=file.startsWith('3D 模型/')&&!process.env.QA_ARTWORK
  const dir=/^nix-(rig|static)/.test(path.basename(file))?'tests/actors-models':'public/actors'
  const src=model?path.resolve(dir,path.basename(file)):path.resolve(root,file)
  await (await fileChooser).setFiles(src)
  const sel=key==='src'?'.file-info':key==='voice'?'.voice-file + small':'.layer-row'
  await page.locator(sel).filter({hasText:path.basename(file)}).first().waitFor({timeout:12000})
  await $('.working').waitFor({state:'detached'})
  loaded.add(file)
  console.log('load',file)
}
const locate=async(x,y,f)=>{
 const box=title('定位脸部中心')
 await $('img[alt="立绘取景底图"]').evaluate(i=>i.decode())
 await wait(110)
 const b=await box.boundingBox()
 await box.click({position:{x:x*b.width,y:y*b.height}})
 await title('脸部大小').fill(''+f)
}
const screen=async(s,arr)=>{
 await btn('试演')
 await $('.preview-screen').waitFor()
 await $('.working').waitFor({state:'detached'})
 for(const [i,k] of arr.entries()){await btn(k,'footer.preview-footer');await snap(s+'-'+i,290)}
 await btn('返回','footer.preview-footer')
 await $('.preview-screen').waitFor({state:'detached'})
}
const expand=async()=>{
 const b=$('.layers button[aria-expanded]')
 if(await b.getAttribute('aria-expanded')!=='true')await click(b)
}
try{
 await click('.hit-setup')
 await btn('改编')
 await btn('单人')
 const data=[
  ['aya',[.412,.108,9],[.49,.304,22]],['jin',[.56,.069,10],[.5,.164,17]],['rix',[.508,.094,10],[.559,.218,21]],
  ['bobo',[.49,.09,16],[.496,.236,50]],['nova',[.463,.096,9]],['echo',[.48,.074,8]]
 ]
 for(const [name,f,p] of data){
   await upload('透明立绘/'+name+'.png')
   await locate(...f)
   if(p){
      await expand()
      await upload('透明立绘/'+name+'-face.png','portrait')
      await locate(...p)
   }
   await screen(name,['近景','全景'])
 }
 await upload('M7 分层/M7-src.png')
 await locate(.5,204/960,27)
 await expand()
 for(const k of ['hair','cloth','blink','portrait','portraitBlink'])await upload('M7 分层/M7-'+k+'.png',k)
 await locate(.5,408/980,54)
 await upload('M7 分层/M7-cue.wav','voice')
 await screen('M7',['近景','全景'])
 for(const name of ['nix-static','nix-rig','nix']){
  await upload('3D 模型/'+name+'.glb')
  if(name==='nix')await title('模型动作').selectOption({label:'Cue · 监听'})
  if(name==='nix-rig')await title('模型动作').selectOption({label:'预设律动'})
  await screen(name,['近景','全景'])
 }
 for(const name of ['aya','rix']){
   await upload('3D 模型/'+name+'.glb')
   await title('模型动作').selectOption({label:'FM Idle'})
   assert.equal(await page.locator('.file-info [aria-label="角色版本"]').count(),0)
   await screen(name+'-3D',['近景','全景'])
 }
 await btn('B')
 await btn('物件')
 await upload('3D 模型/turntable.glb')
 await screen('turntable',['揭晓','待机'])
 for(const name of ['aya-dial','rix-pad','jin-radio']){
   await upload('随身设备/'+name+'.glb')
   await screen(name,['揭晓','待机'])
 }
 assert.equal(bad.length,0)
 assert.equal(loaded.size,26)
 assert.equal([...loaded].filter(p=>p.endsWith('.glb')).length,9)
 console.log(`PASS archived ${loaded.size} samples`)
}catch(e){
 console.log('editor',await $('.dialog-toast').textContent().catch(()=>''));console.error(e)
 await snap('failed')
 process.exitCode=1
}finally{await quit()}
