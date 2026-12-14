import {html} from 'lit'
import {chip,round,grade} from './icons.js'
import {resolveCard} from '../core/storage.js'
import {demoGrades} from '../core/pool.js'
import {hold,hit} from '../core/timing.js'
import {W,H} from '../scene/paint.js'

export class Rehearsal{
  constructor(ws,card) {
    this.ws=ws;this.card=resolveCard(card)
    const a=this.card
    this.max=a.grade==='S'?hold(a):6.5
    this.shots=a.grade==='S'?[[.9,'显形'],[2.63,'登场'],[5.31,a.actors.length===1?'细节':'左侧'],[10.63,a.actors.length===1?'近景':'右侧'],[16.7,'中景'],[21.32,'全景']]:[[.79,'转台'],[1.42,'蓄光'],[2.4,'揭晓'],[4.26,'待机']]
    this.t=0;this.playing=true;this.loading=true;this.disposed=false
    this.grades=[...demoGrades]
    this.grades[8]=card.grade
  }
  async mount() {
    try{
      this.ws.form?.audio?.pause()
      this.dj=this.ws.app.dj
      this.dj.stop()
      const canvas=this.ws.root.querySelector('.preview-screen')
      this.ctx=canvas.getContext('2d',{alpha:false})
      this.studio=this.ws.app.player.init()
      this.studio.clear();this.studio.resize(1152,648)
      this.ctx.setTransform(1152/W,0,0,648/H,0,0)
      await this.studio.load(this.card)
      if(this.disposed)return
      this.studio.select(this.card)
      this.studio.scene(this.ctx,{mode:'card',t:2.8,grade:this.card.grade,grades:this.grades,index:8,standalone:true,seed:1763,card:this.card})
      this.loading=false;this.ws.refresh()
      this.go(0,true,true)
      this.frame()
    }catch(e){
      if(this.disposed)return
      this.ws.back()
      this.ws.app.notice(e.message,true)
    }
  }
  frame(){
    if(this.disposed)return
    if(this.studio?.lost){this.ws.back();return}
    if(this.playing||this.force){
      if(this.playing)this.t=(performance.now()-this.begin)/1000
      if(this.t>=this.max){
        this.t=this.max;this.playing=false
        this.dj.bus.stop('card')
        this.ws.refresh()
      }
      this.force=false
      this.studio.scene(this.ctx,{mode:'card',t:this.t,index:8,standalone:true,delta:1/60,grades:this.grades,seed:1763,card:this.card})
      const target=this.ws.root.querySelector('#scrub')
      if(target){
        target.value=String(this.t)
        this.ws.root.querySelector('#timecode').textContent=this.t.toFixed(2)+' s'
      }
    }
    this.raf=requestAnimationFrame(()=>this.frame())
  }
  stop(){
    this.disposed=true
    cancelAnimationFrame(this.raf)
    this.dj?.bus.stop('card')
    this.dj?.menu()
    if(this.studio){
      this.studio.clear()
      this.studio.resize(...this.ws.app.player.liveSize)
    }
  }
  go(value,playing=false,sound=false){
    this.t=value
    this.playing=playing
    this.begin=performance.now()-1000*value
    this.force=true
    this.dj?.bus.stop('card')
    if(sound)this.dj.card(this.card)
    this.ws.refresh()
  }
  view(){
    return html`<div class="stage-view">
      <canvas class="preview-screen" width="1152" height="648" aria-label="当前卡片试演"></canvas>
      ${this.loading?html`<div class="working"><i class="spinning"></i>准备舞台</div>`:''}
      </div>
      <div class="scrubber" ?inert=${this.loading}>
        ${round(this.playing?'Pause':'Play',this.playing?'暂停':'播放',()=>{
          const restart=this.t>=this.max
          this.go(restart?0:this.t,!this.playing,restart)
        })}
        <input aria-label="试演时间" id="scrub" type="range" min="0" max=${this.max} step=".01" .value=${String(this.t)} @input=${e=>this.go(+e.target.value)}>
        <span id="timecode" .textContent=${this.t.toFixed(2)+' s'}></span>
        ${round('RotateCcw','从头试演',()=>this.go(0,true,true))}
      </div>
    `
  }
  footer(){
    return html`<footer class="panel-footer preview-footer">
      <div class="focus-head">${grade(this.card.grade)}<h3>${this.card.name}</h3></div>
      <div class="row" ?inert=${this.loading}>${this.shots.map(([t,v])=>chip(null,v,()=>this.go(t),'small'))}</div>
      ${chip(null,'返回',()=>this.ws.back(),'primary')}
    </footer>`
  }
}
