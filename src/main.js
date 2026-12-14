import './ui/global.css'
import './ui/workspace.css'
import { html,render,nothing } from 'lit'
import {ic,chip,round} from './ui/icons.js'
import {Workspace} from './ui/workspace.js'
import {ExportPanel} from './ui/export.js'
import {fonts,W,H} from './scene/paint.js'
import {createCover,zones,labels} from './scene/cover.js'
import {DJ} from './core/music.js'
import {Player} from './core/player.js'
import {draw,library,checkPool,currentProfile,defaults,builtins} from './core/pool.js'
import {persist,restore,cleanup} from './core/storage.js'
const $=query=>document.querySelector(query)
const radio=$('#radio'),screen=$('#screen'),advance=$('#advance')
const portrait=matchMedia('(max-aspect-ratio: 5/6)')
const phone=matchMedia('(pointer:coarse)').matches || /iPhone|iPad|Android|Mobile/i.test(navigator.userAgent) || (navigator.maxTouchPoints>1&&navigator.platform==='MacIntel')
const isPortrait=()=>portrait.matches&&!radio.classList.contains('turned')
const inFull=()=>!!(document.fullscreenElement||document.webkitFullscreenElement||radio.classList.contains('turned'))
const sleepFrame=()=>new Promise(resolve=>requestAnimationFrame(resolve))
class App{
  constructor(){this.mobile=phone;this.saves=Promise.resolve();this.temporary=false}
  notice(message,warn=false) {
    const n=$('dialog[open] .dialog-toast')||$('.toast')
    n.textContent=message;n.classList.toggle('warn',warn)
    n.classList.add('visible')
    clearTimeout(n._timer);n._timer=setTimeout(()=>n.classList.remove('visible'),warn?5800:2400)
  }
  update(patch){
    const save=async()=>{
      const next={...this.data,...patch}
      if(!this.temporary)await persist(next)
      this.data=next
    }
    const p=this.saves.then(save)
    this.saves=p.catch(()=>{})
    return p
  }
  async init(){
    const [{data,memory}]=await Promise.all([restore(),fonts()])
    this.data=currentProfile(data);this.temporary=memory
    this.dj=new DJ(e=>this.notice(e?.message||'当前浏览器无法播放声音',true))
    this.dj.mute(data.muted)
    const cover=await createCover()
    $('.ambient').style.backgroundImage='url("'+cover.pic.src+'")'
    this.player=new Player({
      canvas:$('#film'),cover,dj:this.dj,mobile:this.mobile,
      state:(event,g)=>this.state(event,g),
      onError:e=>this.notice(e.message||'无法载入演出，请检查本机素材',true),
      onResult:(run,past)=>this.remember(run,past),
      liveOptions:()=>({mode:this.data.config.mode,full:inFull(),muted:this.data.muted,bare:isPortrait(),hasLast:!!this.data.last})
    })
    this.ws=new Workspace(this,$('#workbench'))
    this.exporter=new ExportPanel(this,$('#mp4'))
    this.listen()
    this.refreshHome()
    this.player.paint(performance.now()/1000+.1)
    await sleepFrame()
    $('#boot').remove()
    if(memory)this.notice('浏览器未开放本机存储，本次更改仅在页面打开期间有效。',true)
  }
  remember(raw,past){
    if(past)return
    this.update({last:raw}).catch(()=>{
      this.data.last=raw
      this.notice('浏览器存储空间不足，请在离开前导出本轮结果。',true)
    })
  }
  freeze(value) {
    this.player.freeze=value
    if(!value){this.player.lastTime=-1;this.player.resize()}
  }
  listen(){
    advance.addEventListener('click',()=>this.player.advance())
    const handle=()=>{
      if(!portrait.matches)radio.classList.remove('turned')
      this.player.resize();this.phoneNav()
    }
    new ResizeObserver(()=>this.player.resize()).observe(screen)
    window.addEventListener('resize',handle)
    document.addEventListener('fullscreenchange',handle)
    document.addEventListener('keydown',e=>{
      if($('dialog[open]')||e.repeat||e.metaKey||e.ctrlKey||e.altKey)return
      if(e.key==='Escape'&&radio.classList.contains('turned')){this.toggleFull();return}
      if(e.code!=='Space'&&e.code!=='Enter')return
      if(e.target.closest('button,a,input,select'))return
      if(this.player.phase==='card'){e.preventDefault();this.player.advance()}
      else if(this.player.phase==='home'){e.preventDefault();this.handle('start')}
    })
    document.addEventListener('pointerdown',e=>{
      if(e.isPrimary)this.dj.unlock()
    },{passive:true})
    document.addEventListener('click',e=>{
      const btn=e.target.closest('dialog#workbench button')
      if(btn&&!this.ws.busy&&!this.ws.audition)this.dj.ui()
    })
  }
  async toggleFull(){
    try{
      if(radio.classList.contains('turned')){
        radio.classList.remove('turned')
        if(document.fullscreenElement)await document.exitFullscreen()
      }else if(document.fullscreenElement||document.webkitFullscreenElement){
        if(document.exitFullscreen)await document.exitFullscreen()
        else await document.webkitExitFullscreen()
      }else{
        if(document.documentElement.requestFullscreen)await document.documentElement.requestFullscreen({navigationUI:'hide'})
        else if(document.documentElement.webkitRequestFullscreen)await document.documentElement.webkitRequestFullscreen()
        else if(!isPortrait())throw Error('当前窗口未开放全屏')
        if(isPortrait())radio.classList.add('turned')
      }
    }catch(e){
      if(isPortrait())radio.classList.add('turned')
      else this.notice('当前窗口未开放全屏，可在独立浏览器中打开。')
    }
    this.player.resize();this.phoneNav()
  }
  handle(key){
    this.dj.unlock()
    const p=this.player
    if(key==='full'){this.toggleFull();return}
    if(key==='audio'){
      const muted=!this.data.muted
      this.data.muted=muted
      this.dj.mute(muted)
      if(!muted&&p.phase==='home')this.dj.menu()
      this.update({muted}).catch(()=>this.notice('声音偏好仅本次有效'))
      this.refreshHome();this.playNav()
      return
    }
    if(key==='next'){p.advance();return}
    if(p.phase==='busy')return
    if(key==='export'){this.exporter.show();return}
    if(key==='home'){
      this.dj.stop();this.dj.menu()
      p.home();cleanup(this.data)
      return
    }
    if(['setup','library','help'].includes(key)){
      this.dj.menu();this.dj.ui()
      p.hover=p.down=''
      this.ws.show(key);return
    }
    if(key==='last'&&this.data.last){p.open(this.data.last,true);return}
    if(key==='replay'&&p.raw){p.open(p.raw);return}
    if(key==='demo'){p.open(draw(defaults(),builtins));return}
    if(key==='start'){
      const cards=library(this.data),cfg=this.data.config
      const report=checkPool(cfg,cards)
      if(report.errors.length){
        if(p.phase==='result')p.home()
        this.ws.show('setup');this.notice(report.errors[0],true);return
      }
      if(report.warnings[0])this.notice(report.warnings[0])
      p.open(draw(cfg,cards))
    }
  }
  refreshHome(){
    const player=this.player
    render(html`${Object.entries(zones).filter(([k])=>k!=='last'||this.data.last).map(([k,[x,y,w,h]])=>
      html`<button class="hit hit-${k}" type="button" data-for=${k}
         style=${'left:'+100*x/W+'%;top:'+100*y/H+'%;width:'+100*w/W+'%;height:'+100*h/H+'%'}
         aria-label=${k==='audio'?(this.data.muted?'开启声音':'关闭声音'):labels[k]}
         @pointerenter=${e=>{if(e.pointerType==='mouse')player.hover=k}}
         @pointerleave=${()=>{player.hover=player.down=''}}
         @pointerdown=${()=>{player.down=k}}
         @pointerup=${()=>player.down=''}
         @pointercancel=${()=>player.down=''}
         @click=${()=>this.handle(k)}></button>`)}`,$('#hot'))
    this.phoneNav()
  }
  playNav(){
    const p=this.player
    const visible=p.phase==='overture'||p.phase==='card'
    render(visible?html`${round(this.data.muted?'VolumeX':'Volume2',this.data.muted?'开启声音':'关闭声音',()=>this.handle('audio'),'ghost')}
      ${this.mobile||inFull()?round(inFull()?'Minimize':'Maximize','切换全屏',()=>this.handle('full'),'ghost'):nothing}`:nothing,$('#play-controls'))
  }
  actions(){
    return html`
      ${chip('House','返回卡池',()=>this.handle('home'),'btn-home')}
      ${chip('RotateCcw','重播本轮',()=>this.handle('replay'),'btn-replay')}
      ${chip('Clapperboard','导出 MP4',()=>this.handle('export'),'primary btn-export')}
      ${chip('Disc3','再调频 10 次',()=>this.handle('start'),'btn-draw')}
    `
  }
  phoneNav(){
    if(!this.player)return
    const phase=this.player.phase
    const onHome=phase==='home'
    const settled=phase==='result'&&this.player.finished
    render(html`<div class="phonelogo">${ic('AudioLines',31)}<strong>PHASE<span>.FM</span></strong></div>
      <div class="row gap-small">
      ${onHome?round('CircleHelp','使用说明',()=>this.handle('help')):nothing}
      ${round(this.data.muted?'VolumeX':'Volume2',this.data.muted?'开启声音':'关闭声音',()=>this.handle('audio'))}
      ${round('Maximize','全屏',()=>this.handle('full'))}</div>`,$('#phoneHead'))
    render(onHome?html`
      <div class="portrait-heading"><span>神秘频道</span><b>${this.data.config.mode==='manual'?'自由编排':'随机抽取'}</b></div>
      <button type="button" class="chip primary mobile-start" @click=${()=>this.handle('start')}>${ic('Disc3',30)}调频 10 次 ${ic('ChevronRight',23)}</button>
      <div class="row mobile-actions">
      ${chip('Settings2','十连编排',()=>this.handle('setup'))}${chip('Images','素材库',()=>this.handle('library'))}
      </div>
      ${this.data.last?chip('History','上次结果',()=>this.handle('last'),'btn-neutral'):nothing}
      `:settled?html`<div class="mobile-result">${this.actions()}</div>`:
        phase==='card'&&this.player.ready?
        html`${chip('ChevronRight',this.player.index===9?'查看结果':'点击继续',()=>this.handle('next'),'primary mobile-start')}`:
        html`<div class="on-air">${ic('AudioLines')} ${phase==='busy'?'正在准备':'正在调频'}</div>`,$('#phoneControls'))
  }
  state(event,p){
    radio.dataset.view=p.phase
    $('#hot').hidden=p.phase!=='home'
    $('#tools').hidden=event!=='settled'
    $('#thinking').hidden=p.phase!=='busy'
    advance.hidden=event!=='hold'
    if(event==='hold'){
      const caption=p.index===9?'查看结果':'点击继续'
      $('#announce').textContent=`第 ${p.index+1} 抽 · ${p.card.grade} 级 · ${p.card.name}。${caption}`
      advance.setAttribute('aria-label',caption)
    }
    if(event==='settled'){
      render(this.actions(),$('#tools'))
      $('#announce').textContent='调频结果。'+p.board.items.map(({card,index})=>(index+1)+' '+card.grade+' '+card.name).join('，')
    }
    if(event==='home')this.refreshHome()
    this.playNav();this.phoneNav()
  }
}
const app=new App()
app.init().catch(e=>{
  console.error(e)
  $('#load').textContent=e.message||'未能打开，请刷新重试。'
  const retry=document.createElement('button')
  retry.className='chip primary';retry.textContent='重新加载';retry.onclick=()=>location.reload()
  $('#boot').append(retry)
})
