import {W,H,surface} from './paint.js'
import {stageComposite} from './effects.js'
import {createStage} from '../stage/index.js'
import {createActor} from '../actors/index.js'
import {getThumb} from './thumb.js'
import {Texture,LinearMipmapLinearFilter} from 'three'
import {hit} from '../core/timing.js'
// One WebGL stage is shared by live previews and exports. We never retain
// a copy of every frame. The live set and the incoming card may coexist.
export class Studio {
  constructor(width,height,mobile){
    this.gl=document.createElement('canvas')
    this.mobile=mobile
    this.stage=createStage({canvas:this.gl,width,height,mobile})
    this.cache=new Map()
    this.current=''
    this.version=0
    this.resize(width,height)
  }
  assertReady(){
    if(this.lost)throw Error('浏览器释放了图形资源，请关闭其他 3D 页面后重试')
  }
  resize(w,h){this.w=w;this.h=h;if(!this.lost)this.stage.resize(w,h)}
  clear(){
    this.version++
    this.stage.setActors([])
    this.current=''
    for(const entry of this.cache.values())entry.handles?.forEach(h=>h.dispose())
    this.cache.clear()
  }
  dispose(){this.clear();this.stage.dispose()}
  load(card){
    const key=card.id
    if(!this.cache.has(key)){
      const entry={handles:null}
      const revision=this.version
      const made=[]
      entry.ready=(async()=>{
        try{
          for(const spec of card.actors){
            if(revision!==this.version)throw new DOMException('场景已切换','AbortError')
            if(spec.kind!=='orb'){
              const performer=await createActor(spec)
              made.push(performer)
              // A custom prop or mesh supplies its own station ident. Reuse its
              // local poster, also used in the result grid. No render-to-DOM video.
              if(made.length===1&&(card.type==='item'||(spec.kind==='model'&&(spec.thumb||spec.id==='nix')))){
                const tv=new Texture(await getThumb(spec))
                tv.flipY=false;tv.premultiplyAlpha=true;tv.minFilter=LinearMipmapLinearFilter
                tv.needsUpdate=true
                performer.broadcast={full:tv,face:[.5,.40],faceSize:.153}
                const dispose=performer.dispose
                performer.dispose=()=>{tv.dispose();dispose()}
              }
            }
          }
          if(revision!==this.version)throw new DOMException('场景已切换','AbortError')
          entry.handles=made
        } catch(e){
          made.forEach(h=>h.dispose())
          if(this.cache.get(key)===entry)this.cache.delete(key)
          throw e
        }
      })()
      this.cache.set(key,entry)
    }
    return this.cache.get(key).ready
  }
  // Keep a small number of subjects resident, especially on mobile GPUs.
  select(card,deferCleanup=false){
    if(card.id===this.current)return
    const {handles}=this.cache.get(card.id)||{}
    if(!handles)throw Error('素材尚未就绪')
    this.stage.setActors(handles)
    this.current=card.id
    const rec=this.cache.get(card.id)
    this.cache.delete(card.id);this.cache.set(card.id,rec)
    if(!deferCleanup)this.trim()
  }
  trim(keep){
    const budget=this.mobile?5:7
    let total=[...this.cache.values()].reduce((sum,e)=>sum+(e.handles?.length||0),0)
    for(const [id,row] of this.cache){
      if(total<=budget)break
      if(!row.handles||id===this.current||id===keep)continue
      row.handles.forEach(h=>h.dispose());this.cache.delete(id);total-=row.handles.length
    }
  }
  // Disposal and new file decoding happen while the camera is still. A
  // click may wait for this promise, but never interrupts the moving set.
  async prepare(card){
    this.trim(card?.id)
    if(!card)return
    const revision=this.version
    await this.load(card)
    if(revision!==this.version)return
    const entry=this.cache.get(card.id)
    if(entry.warm||entry.handles.length===0)return
    await this.stage.prepare(entry.handles,()=>revision===this.version&&!this.lost)
    entry.warm=true
  }
  tower(grades){
    this.assertReady()
    this.stage.draw({mode:'tower',grades,t:4.82})
    const bg=surface(720,405,true);bg.drawImage(this.gl,0,0,720,405)
    return bg.canvas
  }
  async warm(run,grades){
    const bg=this.tower(grades)
    // Prime the most expensive material combinations before the first turn.
    const seen=new Set()
    let credits=this.mobile?5:7
    const priority=([index,c])=>index<2?index:c.grade==='S'?2:3
    const order=[...run.cards.entries()].sort((a,b)=>priority(a)-priority(b))
    for(const [index,card]of order){
      // Give each procedural prop its own warm-up. They share a shader but
      // build different cabinets and grilles when first placed in the scene.
      const subject=card.actors[0],orb=subject.kind==='orb'
      const cls=orb?'orb-'+subject.variant:card.id
      if(seen.has(cls)||(!orb&&credits<card.actors.length))continue
      seen.add(cls)
      await this.load(card)
      this.select(card)
      const frame={mode:'card',grades,index,card,seed:run.seeds[index],delta:1/60}
      this.stage.draw({...frame,t:hit(card)+.53})
      if(card.grade==='S')this.stage.draw({...frame,t:5.01})
      this.cache.get(card.id).warm=true
      credits-=this.cache.get(card.id).handles.length
    }
    await this.load(run.cards[0])
    this.select(run.cards[0])
    return bg
  }
  scene(c,params,live=false,accept=false){
    this.assertReady()
    if(params.mode==='card')this.select(params.card)
    this.stage.draw(params)
    stageComposite(c,this.gl,params,live,accept)
  }
}
