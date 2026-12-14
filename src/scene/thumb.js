import {image,resolveSpec} from '../core/storage.js'
import {surface} from './paint.js'
// Turn the same pose / face anchors used by the close-up into an atlas entry.
// Images with hair, cloth layers are composited before we cut the portrait.
const cache=new Map()
export function trimThumbs() {cache.clear()}
export function getThumb(source) {
  const spec=resolveSpec(source)
  const key=JSON.stringify([spec.kind,spec.src,spec.portrait,spec.thumb,spec.variant,spec.face,spec.faceSize,spec.portraitFace,spec.portraitFaceSize,spec.hair,spec.cloth,spec.object])
  if(cache.has(key))return cache.get(key)
  const p=renderThumb(spec).catch(error=>{cache.delete(key);throw error})
  if(cache.size>=56)cache.delete(cache.keys().next().value)
  cache.set(key,p)
  return p
}
async function renderThumb(a) {
  if(a.kind==='orb')return image('./stage/orb'+a.variant+'.webp')
  if(a.kind==='model' && a.thumb)return image(a.thumb)
  if(a.kind==='model' && a.id==='nix')return image('./actors/nix.webp')
  if(a.kind==='model'){
    const {inspectModel}=await import('../actors/index.js')
    const info=await inspectModel(a)
    const url=URL.createObjectURL(info.thumbnail)
    try{return await image(url)}finally{URL.revokeObjectURL(url)}
  }
  const c=surface(440,440)
  const cam=!!a.portrait&&!a.object
  const img=await image(cam?a.portrait:a.src)
  const layers=cam?[]:await Promise.all([a.cloth,a.hair].filter(Boolean).map(image))
  const fs=cam?(a.portraitFaceSize||.26):(a.faceSize||.125)
  const face=cam?(a.portraitFace||[.5,.31]):(a.face||[.5,.135])
  const size=a.object?Math.max(img.width,img.height)*1.04:Math.max(36,fs*img.height*2.44)
  const left=a.object?(img.width-size)*.5:img.width*face[0]-.5*size
  const top=a.object?(img.height-size)*.5:img.height*face[1]-.43*size
  for(const p of [img,...layers])c.drawImage(p,left,top,size,size,0,0,440,440)
  return c.canvas
}
export async function dataThumb(a) {
  const im=await getThumb(a)
  if(im.src)return im.src
  return im.url??=im.toDataURL('image/webp',.93)
}
export function fillThumb(root,node='[data-thumb]',lookup) {
  for(const img of root.querySelectorAll(node)) {
    const a=lookup(img.dataset.thumb)
    if(!a)continue
    const token=img._job=(img._job||0)+1
    dataThumb(a).then(url=>{
      if(token===img._job&&img.isConnected){img.src=url;img.classList.add('loaded')}
    }).catch(()=>{if(img.isConnected)img.classList.add('noImage')})
  }
}
