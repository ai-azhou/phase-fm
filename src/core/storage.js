import { inflateSync } from 'fflate'
import { profile } from './pool.js'
// Blobs, not base64 data URLs. One atomic object store transaction also
// preserves the last draw's original asset versions after a card is edited.
function openDB() {
  return new Promise((resolve,reject)=>{
    const req=indexedDB.open('phase-radio.fm',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('shelf')
    req.onsuccess=()=>resolve(req.result)
    req.onblocked=req.onerror=()=>reject(req.error||Error('本地存储已被其他标签页占用'))
  })
}
let db=null
export async function restore() {
  if(import.meta.env.MODE==='viewer'&&globalThis.PHASE_SHELF)return globalThis.PHASE_SHELF.restore(profile)
  try {
    db=await openDB()
    db.onversionchange=()=>{db?.close();db=null}
    const val=await new Promise((resolve,reject)=>{
      const q=db.transaction('shelf').objectStore('shelf').get('studio-v1')
      q.onsuccess=()=>resolve(q.result)
      q.onerror=()=>reject(q.error)
    })
    return {data:val?.config?.slots?.length===10?val:profile(),memory:false}
  } catch { return {data:profile(),memory:true} }
}
export function persist(data) {
  if(import.meta.env.MODE==='viewer'&&globalThis.PHASE_SHELF)return globalThis.PHASE_SHELF.persist(data)
  if(!db)return Promise.resolve(false)
  return new Promise((resolve,reject)=>{
    const tr=db.transaction('shelf','readwrite')
    tr.oncomplete=()=>resolve(true)
    tr.onabort=()=>reject(Error(tr.error?.name==='QuotaExceededError'?'本机存储空间不足，原有设置已保留':'无法写入本机存储，原有设置已保留'))
    tr.objectStore('shelf').put(data,'studio-v1')
  })
}
const raw=new Map()
const files=new Map()
export function asset(name) {
  if(!name)return ''
  if(name instanceof Blob){
    if(!files.has(name))files.set(name,URL.createObjectURL(name))
    return files.get(name)
  }
  const path=name.replace(/^\.\//,'')
  if(raw.has(path))return raw.get(path)
  const storage=globalThis.PHASE_PACK
  const item=storage?.[path]
  if(!item)return name
  const bytes=Uint8Array.fromBase64?Uint8Array.fromBase64(item[1]):Uint8Array.from(atob(item[1]),x=>x.charCodeAt(0))
  const data=import.meta.env.MODE==='viewer'&&item[2]==='deflate'?inflateSync(bytes):bytes
  const src=URL.createObjectURL(new Blob([data],{type:item[0]}))
  raw.set(path,src)
  delete storage[path]
  return src
}
export function cleanup(...keep) {
  const live=new Set()
  function visit(x) {
    if(x instanceof Blob)live.add(x)
    else if(x&&typeof x==='object')Object.values(x).forEach(visit)
  }
  keep.forEach(visit)
  for (const [x,url] of files)if(!live.has(x)){
    URL.revokeObjectURL(url);files.delete(x)
  }
}
export const layers=['src','hair','cloth','blink','portrait','portraitBlink','thumb']
export function resolveSpec(a) {
  const b={...a}
  for(const k of layers)if(a[k])b[k]=asset(a[k])
  return b
}
export const resolveCard=c=>({...c,actors:c.actors.map(resolveSpec),voice:asset(c.voice)})
export const resolveRun=run=>({...run,cards:run.cards.map(resolveCard)})
export const image=src=>new Promise((resolve,reject)=>{
  const img=new Image()
  img.onload=()=>resolve(img)
  img.onerror=()=>reject(Error('图片无法读取，请换用 PNG 或 WebP'))
  img.src=asset(src)
})
export async function saveFile(filename,data){
  if(globalThis.claude?.use&&data.size<=64*1024*1024){
    try{
      const gate=await globalThis.claude.use('downloads')
      if(gate){await gate.save({filename,data});return}
    }catch(e){if(e?.code==='declined')return;if(e?.code!=='unavailable')throw e}
  }
  const link=document.createElement('a')
  const href=URL.createObjectURL(data)
  link.href=href;link.download=filename;link.rel='noopener'
  document.body.appendChild(link);link.click();link.remove()
  setTimeout(()=>URL.revokeObjectURL(href),60000)
}
