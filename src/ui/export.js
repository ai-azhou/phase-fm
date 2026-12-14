import {render,html,nothing} from 'lit'
import {ic,round,chip,seconds} from './icons.js'
import {PROFILES,score} from '../core/timing.js'
import {makeVideo} from '../core/film.js'
import {saveFile} from '../core/storage.js'
export class ExportPanel{
  constructor(app,dialog) {
    this.app=app
    this.el=dialog
    dialog.addEventListener('cancel',e=>{e.preventDefault();this.cancel()})
  }
  show(){
    this.game=this.app.player
    this.app.freeze(true)
    this.app.dj.stop()
    this.profile=this.app.mobile?'standard':'high'
    this.sound=true
    this.timeline=score(this.game.run)
    this.state='options';this.error=''
    this.refresh()
    this.el.showModal()
  }
  close(){
    if(this.state==='rendering')return
    this.el.querySelector('video')?.pause()
    if(this.url)URL.revokeObjectURL(this.url)
    this.file=this.url=null
    render(nothing,this.el)
    this.el.close()
    this.app.freeze(false)
  }
  cancel(){
    if(this.state==='rendering'){
      this.ac?.abort()
      return
    }
    this.close()
  }
  async start(){
    if(this.state==='rendering')return
    this.state='rendering';this.error=''
    this.ac=new AbortController()
    const {signal}=this.ac
    this.refresh()
    let lock
    const begin=performance.now()
    try{
      if(import.meta.env.MODE!=='viewer'){
        try{lock=await navigator.wakeLock?.request('screen')}catch{}
      }
      const output=await makeVideo({
        run:this.game.run,studio:this.game.init(),cover:this.game.cover,results:this.game.board,
        ...PROFILES[this.profile],silent:!this.sound,signal,onProgress:p=>{
          const percent=this.el.querySelector('#progress')
          if(!percent||signal.aborted)return
          percent.textContent=Math.floor(p*100)+'%'
          const meter=this.el.querySelector('progress')
          meter.value=p
          this.el.querySelector('#phase').textContent=p<.019?'正在准备画面与声音':p<.98?'正在逐帧渲染':'正在封装视频'
          this.el.querySelector('#elapsed').textContent=seconds((performance.now()-begin)/1000)
        }
      })
      if(signal.aborted)throw new DOMException('已取消','AbortError')
      this.file=output;this.url=URL.createObjectURL(output)
      const d=new Date(this.game.run.time)
      const stamp=[d.getFullYear(),d.getMonth()+1,d.getDate(),d.getHours(),d.getMinutes(),d.getSeconds()].map(v=>String(v).padStart(2,'0')).join('-')
      this.filename='午夜调频-'+stamp+'-'+PROFILES[this.profile].fps+'fps.mp4'
      this.state='done'
    }catch(e){
      this.state='options'
      if(e?.name!=='AbortError'){
        this.error=(e?.message||'视频编码失败')+'。本次结果已保留，可重新导出。'
        console.error(e,e?.cause)
      }
    }finally{
      lock?.release().catch(()=>{})
      this.refresh()
    }
  }
  async save(){
    try{await saveFile(this.filename,this.file)}
    catch(e){this.app.notice('视频已生成，请在播放器中保存或在独立窗口打开',true)}
  }
  canShare(){
    if(!this.file||!navigator.canShare)return false
    try{return navigator.canShare({files:[this.shareFile()]})}catch{return false}
  }
  shareFile(){return new File([this.file],this.filename,{type:'video/mp4'})}
  async share(){
    try{await navigator.share({files:[this.shareFile()]})}
    catch(e){if(e.name!=='AbortError')this.app.notice('系统未能分享，请使用保存视频。',true)}
  }
  refresh(){
    const active=this.state==='rendering',done=this.state==='done'
    const size=PROFILES[this.profile]
    const estimate=Math.round((Math.min(24e6,size.width*size.height*size.fps*.23)+(this.sound?192000:0))*this.timeline.duration/8388608)
    render(html`<div class="export-panel">
      <div class="row spread panel-head">
        <h2>${ic('Film',27)} ${done?'视频已生成':'导出 MP4'}</h2>
        ${!active?round('X','关闭导出',()=>this.close()):nothing}
      </div>
      <div class="export-content">
      ${active?html`<div class="progress-box">
        <strong id="progress">0%</strong>
        <progress max="1" value="0"></progress>
        <div class="row spread"><span id="phase">准备片段</span><b id="elapsed">0∶00</b></div>
        <p>请保持页面在前台，直到视频生成完毕。</p>
      </div>`:done?html`
        <video src=${this.url} controls playsinline preload="metadata"></video>
        <p>${size.width} × ${size.height}　·　${size.fps} FPS　·　${(this.file.size/1048576).toFixed(1)} MiB</p>
      `:html`
        <p>按本次抽取顺序完整播放十张卡，自动去掉等待点击的时间。预计片长 <strong>${seconds(this.timeline.duration)}</strong>，文件约 <strong>${estimate} MiB</strong>。</p>
        <div class="exports">
          ${Object.entries(PROFILES).map(([key,p])=>html`<button class="preset ${this.profile===key?'on':''}" aria-pressed=${String(this.profile===key)} @click=${()=>{this.profile=key;this.refresh()}}>
           ${ic(key==='high'?'Monitor':'Smartphone',28)}
           <strong>${p.label} · ${p.fps} FPS</strong><span>${p.width} × ${p.height}</span>
          </button>`)}
        </div>
        <button class="toggle" aria-checked=${String(this.sound)} role="switch" @click=${()=>{this.sound=!this.sound;this.refresh()}}><span>包含音乐、音效和登场声音</span><b></b></button>
        ${this.error?html`<p class="bad" role="alert">${this.error}</p>`:html`<p class="subtle">仅在本机生成。${this.timeline.duration>120?'长片需要更多内存，建议使用电脑。':'完成后可预览或保存视频。'}</p>`}
      `}
      </div>
      <footer class="panel-footer export-foot">
        ${active?chip('X','取消导出',()=>this.cancel(),'btn-neutral'):done?html`
          ${this.canShare()?chip('Share2','系统分享',()=>this.share()):nothing}
          ${chip('Download','保存视频',()=>this.save(),'primary')}
        `:html`${chip(null,'取消',()=>this.close())}${chip('Clapperboard','开始导出',()=>this.start(),'primary')}`}
      </footer>
      <div class="dialog-toast" aria-live="polite"></div>
    </div>`,this.el)
  }
}
