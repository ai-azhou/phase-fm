import { asset } from './storage.js'
// Never infer the opening from a slot number. In a shuffled draw the
// forecast comes from the resolved ten cards, including the guarantee.
export const forecast=grades=>grades.includes('S')?'S':grades.includes('A')?'A':'B'
const clips={S:'./reel/start-s.mp4',A:'./reel/start-a.mp4',B:'./reel/start.mp4'}
const masters=new Map()
function master(grade){
  if(!masters.has(grade))masters.set(grade,loadClip(grade).catch(e=>{masters.delete(grade);throw e}))
  return masters.get(grade)
}
async function loadClip(grade){
  const url=asset(clips[grade])
  if(url.startsWith('blob:'))return url
  const r=await fetch(url)
  if(!r.ok)throw Error('开场影片载入失败，请检查网页资源')
  return URL.createObjectURL(await r.blob())
}
function waitState(video,type,timeLimit=16000) {
  return new Promise((resolve,reject)=>{
    const clear=()=>{
      clearTimeout(timer);video.removeEventListener(type,ok);video.removeEventListener('error',fail)
    }
    const ok=()=>{clear();resolve()}
    const fail=()=>{clear();reject(Error('当前浏览器无法播放开场 MP4，请刷新或更换新版浏览器'))}
    const timer=setTimeout(fail,timeLimit)
    video.addEventListener(type,ok);video.addEventListener('error',fail)
  })
}
export async function movie(grade) {
  const src=await master(grade)
  const video=document.createElement('video')
  video.playsInline=true;video.setAttribute('playsinline','')
  video.defaultMuted=video.muted=true;video.preload='auto';video.disableRemotePlayback=true
  video.src=src
  video.load()
  if(video.readyState<2)await waitState(video,'loadeddata')
  return video
}
export async function seekVideo(video,t) {
  if(!video.seeking&&Math.abs(video.currentTime-t)<.001&&video.readyState>=2)return video
  const wait=waitState(video,'seeked')
  video.currentTime=t;await wait
  return video
}
// Sequential decoder, bounded storage. The fallback still seeks a specific
// frame for each export sample on platforms without WebCodecs video decode.
export async function reader(grades) {
  const grade=forecast(grades)
  let input,frames,last=-1,frame,element
  const closeFrames=async()=>{
    try{await frames?.return()}catch{}
    frames=null;input?.dispose();input=null
  }
  try{
    if(typeof VideoDecoder!=='undefined'){
      const {Input,BlobSource,CanvasSink,MP4}=await import('mediabunny')
      const src=await master(grade)
      const blob=await(await fetch(src)).blob()
      input=new Input({formats:[MP4],source:new BlobSource(blob)})
      const track=await input.getPrimaryVideoTrack()
      if(track&&await track.canDecode())frames=new CanvasSink(track,{poolSize:2}).canvases()
    }
  }catch{await closeFrames()}
  return {
    async get(t) {
      const idx=Math.min(365,Math.max(0,Math.floor(t*60+1e-5)))
      if(frames&&idx>=last) {
        try{
          while(last<idx){
            const {value,done}=await frames.next()
            if(done||!value)throw Error('开场画面读取中断')
            last++
            frame=value.canvas
          }
          return frame
        }catch{await closeFrames()}
      }
      element??=await movie(grade)
      return seekVideo(element,(idx+.25)/60)
    },
    async dispose(){
      await closeFrames()
      if(element){element.pause();element.removeAttribute('src');element.load();element=null}
      frame=null
    }
  }
}
