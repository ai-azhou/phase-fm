import {at,score,LEAD} from './timing.js'
import {W,H,surface} from '../scene/paint.js'
import {reader} from './reel.js'
import {makeResults} from '../scene/results.js'
import {soundtrack} from './music.js'
import {exportMP4} from '../media/index.js'

export async function makeFilm({run,cover,studio,width,height,fps,signal,results}){
  const track=score(run)
  const c=surface(width,height,true)
  c.scale(width/W,height/H)
  const before=[studio.w,studio.h]
  studio.resize(width,height)
  const done=results||await makeResults(run,studio.tower(track.grades))
  let tape,closed=false
  const render=async time=>{
    if(signal?.aborted||closed)throw new DOMException('已取消','AbortError')
    const p=at(track,time)
    if(p.mode!=='reel'&&tape){await tape.dispose();tape=null}
    if(p.mode==='cover') {
      cover.draw(c,{...p,pressed:p.pressed,mode:run.mode,exporting:true})
    } else if(p.mode==='reel') {
      if(!tape)tape=await reader(track.grades)
      c.drawImage(await tape.get(p.t),0,0,W,H)
    } else if(p.mode==='result') {
      done.draw(c,p.t,true)
    } else {
      if(p.card)await studio.load(p.card)
      studio.scene(c,{...p,delta:1/fps})
    }
    return c.canvas
  }
  const dispose=async()=>{
    closed=true
    if(tape)await tape.dispose()
    c.canvas.width=c.canvas.height=1
    studio.resize(...before)
  }
  return {render,track,dispose}
}
export async function makeVideo(options) {
  const {width,height,fps,signal,onProgress,silent}=options
  const film=await makeFilm(options)
  try{
    if(signal?.aborted)throw new DOMException('已取消','AbortError')
    return await exportMP4({
      width,height,fps,signal,onProgress,
      duration:film.track.duration,render:film.render,
      audio:silent?[]:soundtrack(film.track)
    })
  }finally{await film.dispose()}
}
