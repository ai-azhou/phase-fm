import {movie,forecast} from './reel.js'
import {resolveRun} from './storage.js'
import {PRESS,REEL,BEGIN,EXIT,TOWER,clickTime,resetTime,crossAt} from './timing.js'
import {W,H,rect} from '../scene/paint.js'
import {makeResults} from '../scene/results.js'
import {Studio} from '../scene/studio.js'
const now=()=>performance.now()/1000
const tick=()=>new Promise(r=>requestAnimationFrame(r))
// Desktop mouse, keyboard, and touch all use this controller. A turn may own
// exactly one transition. It cannot borrow a click from its predecessor.
export class Player{
  constructor({canvas,cover,dj,mobile,state,onResult,onError,liveOptions}) {
    Object.assign(this,{canvas,cover,dj,mobile,state,onResult,onError,liveOptions})
    this.c=canvas.getContext('2d',{alpha:false,desynchronized:false})
    this.version=0
    this.hover=this.down=''
    this.phase='home'
    this.start=this.lastTime=now()
    this.freeze=false
    this.hiddenAt=0
    this._tick=()=>{
      if(!this.freeze&&!this.hiddenAt){
        try{this.paint(now())}catch(e){this.fail(e)}
      }
      requestAnimationFrame(this._tick)
    }
    document.addEventListener('visibilitychange',()=>this.visibility())
    this.resize()
    requestAnimationFrame(this._tick)
  }
  visibility(){
    if(document.hidden){
      this.hiddenAt=now()
      this.clip?.pause()
      this.dj.bus.ctx?.suspend().catch(()=>{})
    }else{
      if(this.hiddenAt)this.start+=now()-this.hiddenAt
      this.hiddenAt=0
      if(this.phase==='overture'&&this.reelStarted)this.clip?.play().catch(()=>{})
      this.dj.bus.ctx?.resume().catch(()=>{})
    }
  }
  resize(){
    if(this.freeze)return
    // clientWidth stays in stage coordinates when a portrait phone rotates in CSS.
    const viewWidth=this.canvas.clientWidth||this.canvas.getBoundingClientRect().width
    let max=this.mobile?1440:1920
    const width=Math.max(768,Math.min(max,Math.ceil(viewWidth*Math.min(2.5,devicePixelRatio)/32)*32))
    const height=width*9/16
    if(this.canvas.width!==width||this.canvas.height!==height){
      this.canvas.width=width;this.canvas.height=height
      this.c.setTransform(width/W,0,0,height/H,0,0)
      this.c.imageSmoothingEnabled=true;this.c.imageSmoothingQuality='high'
      this.lastTime=-1
    }
    this.liveSize=[width,height]
    if(this.studio)this.studio.resize(width,height)
  }
  init(){
    if(this.studio?.lost){
      try{this.studio.dispose()}catch{}
      this.studio=null
    }
    if(!this.studio){
      const stage=this.studio=new Studio(...this.liveSize,this.mobile)
      stage.gl.addEventListener('webglcontextlost',e=>{
        e.preventDefault()
        stage.lost=true
        if(this.studio===stage)this.onError(Error('浏览器释放了图形资源，请关闭其他 3D 页面后重试。已完成的十连会保留在本机。'))
      })
    }
    return this.studio
  }
  getClip(){
    const grade=forecast(this.grades)
    if(this.lastGrade!==grade){
      this.lastGrade=grade
      if(this.clip){
        this.clip.pause()
        this.clip.removeAttribute('src')
        this.clip.load()
        this.clip.remove()
        this.clip=null
      }
      this.clipPromise=null
      this.seekMode=false
    }
    return this.clipPromise??=movie(grade).then(video=>{
      if(this.lastGrade!==grade)return video
      video.className='tape';video.setAttribute('aria-hidden','true')
      video.tabIndex=-1
      document.body.append(video)
      this.clip=video
      return video
    }).catch(e=>{this.clipPromise=null;throw e})
  }
  home(){
    this.version++
    this.clip?.pause()
    this.studio?.clear()
    this.ready=this.locked=this.finished=false
    this.raw=this.run=this.board=null
    this.hover=this.down=''
    this.change('home')
  }
  fail(e) {
    if(e?.name==='AbortError')return
    console.error(e)
    this.dj.stop()
    this.home()
    this.onError(e)
  }
  change(phase,t=0) {
    this.phase=phase
    this.start=now()-t
    this.lastTime=-1
    this.state(phase,this)
  }
  async open(raw,onlyResult=false){
    if(this.phase==='busy')return
    const seq=++this.version
    this.dj.unlock()
    this.raw=raw
    this.run=resolveRun(raw)
    this.grades=this.run.cards.map(c=>c.grade)
    this.ready=this.locked=this.finished=false
    this.onlyResult=onlyResult
    this.down='start'
    this.change('busy')
    try{
      await tick()
      await tick()
      const studio=this.init()
      studio.clear()
      const art=onlyResult?studio.tower(this.grades):studio.warm(this.run,this.grades)
      const [board]=await Promise.all([
        Promise.resolve(art).then(bg=>makeResults(this.run,bg)),
        onlyResult?null:this.getClip(),
        this.dj.prime(this.run).catch(e=>this.onError(e))
      ])
      if(this.version!==seq)return
      this.board=board
      this.down=this.hover=''
      if(onlyResult) {
        this.dj.stop()
        this.finish(true)
        return
      }
      this.clip.pause()
      if(this.clip.currentTime>0)this.clip.currentTime=0
      this.reelStarted=false;this.reelDone=false
      this.change('overture')
      this.dj.enter()
    }catch(e){if(seq===this.version)this.fail(e)}
  }
  finish(instant=false){
    this.ready=false;this.locked=false
    if(!instant)this.dj.end()
    this.change('result',instant?2.3:0)
    this.onResult(this.raw,instant)
  }
  turn(index,at=0){
    this.cross=index?crossAt(this.run.cards[index]):0
    this.worldStart=index===0?TOWER:this.worldStart+this.exitAt+EXIT-this.cross
    this.index=index
    this.card=this.run.cards[index]
    this.exitAt=Infinity
    this.ready=this.locked=false
    this.reset=0
    this.repeatAt=23.75
    this.studio.select(this.card,true)
    this.change('card',at+this.cross)
    this.dj.card(this.card,at+this.cross)
    this.next=null;this.nextError=null
  }
  prepareNext(){
    if(this.next)return
    const next=this.run.cards[this.index+1]
    const seq=this.version
    this.next=this.studio.prepare(next).catch(e=>{
      if(seq===this.version)this.nextError=e
    })
  }
  async advance(){
    if(this.phase!=='card'||!this.ready||this.locked||this.freeze||this.hiddenAt)return false
    this.locked=true;this.ready=false
    this.state('leaving',this)
    const generation=this.version
    this.prepareNext()
    await this.next
    if(generation!==this.version)return false
    if(this.nextError){this.fail(this.nextError);return false}
    // If loading completed in a background tab, freeze departure at the
    // same clock as the picture. Visibility restoration unpauses the audio.
    const t=(this.hiddenAt||now())-this.start
    this.reset=resetTime(this.card,t)
    this.exitAt=t+this.reset
    this.dj.depart(this.reset)
    return true
  }
  paint(n){
    let delta=n-this.lastTime
    if(this.phase==='home'&&delta<1/32)return
    if(this.phase==='result'&&delta<1/33&&n-this.start>2)return
    if(this.phase==='busy'&&delta<1/24)return
    delta=Math.min(.1,Math.max(0,delta))
    this.lastTime=n
    const c=this.c,t=n-this.start
    if(this.phase==='home'||this.phase==='busy'){
      this.cover.draw(c,{...this.liveOptions(),hover:this.hover,down:this.down,t})
      return
    }
    if(this.phase==='overture'){
      if(t<PRESS){
        this.cover.draw(c,{...this.liveOptions(),t,mode:this.run.mode,pressed:t})
      }else if(t<PRESS+REEL){
        const vid=this.clip
        if(!this.reelStarted){
          this.reelStarted=true
          vid.play().catch(e=>{if(e.name!=='AbortError')this.seekMode=true})
        }
        const expected=t-PRESS
        if(Math.abs(vid.currentTime-expected)>.138&&!vid.seeking)vid.currentTime=expected
        if(this.seekMode&&!vid.seeking)vid.currentTime=expected
        if(vid.readyState>=2)c.drawImage(vid,0,0,W,H)
        else if(t<PRESS+.06)rect(c,0,0,W,H,0,'#010205')
      }else if(t<BEGIN) {
        if(!this.reelDone){this.clip.pause();this.reelDone=true}
        this.studio.scene(c,{mode:'tower',t:t-PRESS-REEL,delta,grades:this.grades})
      }else{
        this.turn(0,Math.min(.07,t-BEGIN))
        this.paint(now())
      }
      return
    }
    if(this.phase==='card') {
      const {card,index}=this
      const exit=Math.max(0,(t-this.exitAt)/EXIT)
      if(exit>=1){
        const spill=Math.min(.07,(exit-1)*EXIT)
        if(index<9)this.turn(index+1,spill)
        else this.finish()
        this.paint(now())
        return
      }
      if(!this.next&&t-this.cross>=.95)this.prepareNext()
      if(!this.locked&&card.grade==='S'&&t>=this.repeatAt){
        this.dj.repeatShots(this.repeatAt+.55-t)
        this.repeatAt+=20
      }
      if(!this.ready&&!this.locked&&t>=clickTime(card)){
        this.ready=true
        this.state('hold',this)
      }
      this.studio.scene(c,{mode:'card',t,delta,card,index,grades:this.grades,seed:this.run.seeds[index],exit,
        cross:this.cross,world:this.worldStart+t,leave:t-this.exitAt+this.reset},true,this.ready)
      return
    }
    if(this.phase==='result'){
      this.board.draw(c,t,false)
      if(!this.finished&&t>=1.68){
        this.finished=true
        this.state('settled',this)
      }
    }
  }
}
