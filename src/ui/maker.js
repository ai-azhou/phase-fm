import {html,nothing} from 'lit'
import {ic,grade,round,chip} from './icons.js'
import {snapshot,voiceCopy} from '../core/imports.js'
import {id,grades,badCard,clone,hasVersions,actorVersion} from '../core/pool.js'
import {asset,resolveSpec,image} from '../core/storage.js'
import {inspectImage,inspectModel} from '../actors/index.js'
import {fillThumb,getThumb} from '../scene/thumb.js'
import {clamp} from '../scene/paint.js'
const parts={
  portrait:['高清近景','透明半身图，可独立定位眼睛'],
  hair:['头发','全身图同尺寸的发束图层'],
  cloth:['衣摆','全身图同尺寸的衣物图层'],
  blink:['闭眼','覆盖原图双眼，尺寸同全身图'],
  portraitBlink:['近景闭眼','与高清近景图尺寸相同']
}
const PIC='image/png,image/webp,.png,.webp',MODEL='.glb,.vrm',VOICE='.m4a,.wav,.mp3,.aac,audio/mpeg,audio/mp4,audio/wav'
const empty=(object=false)=>({id:id(),kind:'image',name:'',scale:1,object})
const size=bytes=>bytes<1048576?Math.round(bytes/1024)+' KB':(bytes/1048576).toFixed(1)+' MB'
const place=['中央','左侧','右侧']
const copyName=s=>(s||'').replace(/\.[^./]+$/,'').trim().slice(0,16)
const nameOf=file=>file?file.name||(typeof file==='string'?'内置图层':'已添加'):'未添加'
async function hash(file){
  if(!crypto.subtle)return [file.size,file.lastModified,file.name].join(':')
  const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',await file.arrayBuffer()))
  return [...digest].map(n=>n.toString(16).padStart(2,'0')).join('')
}
export class CardMaker{
  constructor(ws,original,duplicate=false){
    this.ws=ws
    this.personal=!duplicate&&original&&ws.data.cards.includes(original)
    this.title=this.personal?'编辑卡片':original?'复制改编':'制作新卡'
    this.card=original?clone(original):{name:'',grade:'S',type:'person',actors:[empty()]}
    if(!this.personal)this.card.id=id()
    this.who=0;this.advanced=false;this.dirty=false;this.faceMode='src'
    this.spares=[];this.tmp={};this.busy=false
  }
  dispose(){
    this.audio?.pause()
    this.audio=null;this.tmp={}
  }
  get a(){return this.card.actors[this.who]}
  get item(){return this.card.type==='item'}
  get trio(){return this.card.actors.length===3}
  get anchors(){return this.faceMode==='portrait'&&this.a.portrait?['portrait','portraitFace','portraitFaceSize']:['src','face','faceSize']}
  update(){this.dirty=true;this.ws.refresh()}
  swapActor(i){
    this.who=i
    this.faceMode='src';this.useExisting=false;this.advanced=!!this.a.portrait||!!this.a.hair||!!this.a.blink
    this.ws.refresh()
  }
  apply(a){
    const old=this.a
    this.card.actors[this.who]=a
    if((!this.card.name||old?.name===this.card.name)&&!this.trio&&a.name)this.card.name=a.name
    this.dirty=true;this.swapActor(this.who)
  }
  setVersion(kind){
    const next=actorVersion(this.a,kind)
    if(next===this.a)return
    this.card.actors[this.who]=next
    this.faceMode='src';this.useExisting=false
    this.update()
  }
  chooseGrade(g){
    if(g===this.card.grade)return
    if(g!=='B'&&this.item){this.ws.app.notice('物件只支持 B 级。请先切换为角色。',true);return}
    if(g!=='S'&&this.trio)this.limit(1)
    this.card.grade=g;this.update()
  }
  limit(n){
    const a=this.card.actors
    if(n===1&&this.trio)this.spares=a.splice(1)
    if(n===3&&!this.trio)a.push(...(this.spares.length===2?this.spares:[empty(),empty()]))
    if(n===1)this.who=0
    this.swapActor(this.who);this.update()
  }
  toggleObject(object){
    if(this.item===object)return
    this.tmp[this.card.type]=this.a
    this.card.type=object?'item':'person'
    this.apply(this.tmp[this.card.type]||empty(object))
  }
  async fileInput(e,key){
    const selected=e.target.files?.[0]
    if(!selected)return
    e.target.value=''
    let slot=this.a
    await this.ws.runTask(async()=>{
      if(key==='voice'){
        const {file,trimmed}=await voiceCopy(selected)
        await this.ws.app.dj.bus.prepare([asset(file)])
        this.audio?.pause()
        this.card.voice=file
        if(trimmed)this.ws.app.notice("已截取声音开头的 22.4 秒，原文件未改动。")
        this.update()
        return
      }
      const file=await snapshot(selected)
      const model=/\.(glb|vrm)$/i.test(file.name)
      if(!model&&!/\.(png|webp)$/i.test(file.name)&&!['image/png','image/webp'].includes(file.type))throw Error('请选择 PNG、WebP 或 GLB 文件')
      if(key!=='src'&&model)throw Error('分层素材须为 PNG 或 WebP')
      if(key==='src'){
        const a={...empty(this.item),src:file,name:copyName(file.name)||'未命名',fileHash:await hash(file)}
        if(model){
          a.kind='model';a.yaw=0;a.animation='auto'
          const {thumbnail,animations,rigged,warnings}=await inspectModel(resolveSpec(a))
          Object.assign(a,{thumb:thumbnail,animations,rigged,warnings})
        }else{
          await this.analyze(a,key,file)
        }
        this.apply(a)
        return
      }
      if(slot.kind!=='image'||!slot.src)throw Error('请先添加一张全身立绘')
      const a={...slot,[key]:file}
      await this.analyze(a,key,file)
      if(key==='portrait')this.faceMode='portrait'
      this.card.actors[this.who]=a
      this.update()
    })
  }
  async analyze(a,key,file) {
    const pic=await image(file)
    const w=pic.naturalWidth,h=pic.naturalHeight
    if(w>8192||h>8192||w*h>24000000)throw Error('图片过大，请缩小到 4096 像素长边后重试')
    const measured=key==='src'||key==='portrait'
    if(!measured){
      const target=key==='portraitBlink'?a.portrait:a.src
      if(!target)throw Error('请先添加高清近景')
      const canvas=await image(target)
      if(w!==canvas.naturalWidth||h!==canvas.naturalHeight)throw Error('图层尺寸应为 '+canvas.naturalWidth+' × '+canvas.naturalHeight+' 像素，旧图已保留')
    }
    const info=await inspectImage(resolveSpec(a))
    if(key==='src'){
      a.dim=[w,h]
      a.face=info.suggestedFace;a.faceSize=info.suggestedFaceSize
    }else if(key==='portrait'){
      a.portDim=[w,h];a.ownPortrait=true
      a.portraitFace=info.suggestedPortraitFace;a.portraitFaceSize=info.suggestedPortraitFaceSize
      if(!a.portraitFace)throw Error('无法为这张近景取景，请检查透明区域')
    }
    a.warnings=info.warnings||[]
  }
  resetImg(key){
    if(key==='portrait'){
      for(const f of ['portrait','portraitBlink','portraitFace','portraitFaceSize','portDim'])delete this.a[f]
      this.faceMode='src'
    }else delete this.a[key]
    this.update()
  }
  async chooseActor(a){
    const member=clone(a)
    if(member.kind==='model'&&!member.animations){
      const {thumbnail,animations,rigged,warnings}=await inspectModel(resolveSpec(member))
      Object.assign(member,{thumb:thumbnail,animations,rigged,warnings})
    }
    this.apply(member)
  }
  locate(e) {
    if(this.item)return
    const b=e.currentTarget.getBoundingClientRect()
    this.a[this.anchors[1]]=[clamp((e.clientX-b.left)/b.width,.01,.99),clamp((e.clientY-b.top)/b.height,.01,.99)]
    this.update()
  }
  result(fallback=false){
    const card={...this.card,name:this.card.name.trim()||(fallback?'试演':'')}
    if(badCard(card))throw Error(badCard(card))
    return {...card,actors:card.actors.map((a,i)=>({...a,name:a.name?.trim()||card.name+(this.trio?' · '+place[i]:'')}))}
  }
  preview(){
    try{this.audio?.pause();this.ws.preview(this.result(true))}catch(e){this.ws.app.notice(e.message,true)}
  }
  save(use){
    this.ws.runTask(async()=>{
      const card=this.result()
      await Promise.all(card.actors.map(getThumb))
      await this.ws.storeCard(card,use)
    })
  }
  playVoice(){
    if(this.audio&&!this.audio.paused){this.audio.pause();this.ws.refresh();return}
    this.audio=new Audio(asset(this.card.voice))
    this.audio.onended=()=>{if(this===this.ws.form)this.ws.refresh()}
    this.audio.play().then(()=>this.ws.refresh()).catch(()=>this.ws.app.notice('无法播放该音频',true))
  }
  file(key,accept,inside,style=''){
    return html`<label class="upload ${style}">
      <input type="file" data-field=${key} aria-label=${key==='src'?'导入角色或物件':key==='voice'?'添加登场语音':parts[key]?.[0]} accept=${accept} @change=${e=>this.fileInput(e,key)}>
      ${inside}
    </label>`
  }
  actorPicker(){
    const choices=this.choices()
    const paired=!this.item&&hasVersions(this.a)
    const format=paired?(this.a.kind==='model'?'GLB':'WebP')
      :this.a.kind==='model'?'3D 模型':this.a.dim?this.a.dim.join(' × '):'透明立绘'
    return html`<div class="row spread">
      <h3>${this.trio?place[this.who]+'角色':this.item?'物件素材':'角色素材'}</h3>
      ${!this.item?html`<button type="button" class="link" @click=${()=>{this.useExisting=!this.useExisting;this.ws.refresh()}}>${ic(this.useExisting?'X':'Images',17)}${this.useExisting?'收起':'从已有角色选择'}</button>`:nothing}
    </div>
    ${this.useExisting?html`<div class="choices actor-choices">${choices.map((a,i)=>html`<button type="button" class="choice" @click=${()=>this.ws.runTask(()=>this.chooseActor(a))}>
      <span class="frame"><img data-source=${i} alt=""></span><span>${a.name}</span>
    </button>`)}</div>`:nothing}
    ${this.a.src?html`<div class="file-info ${paired?'paired':''}">
      ${ic(this.a.kind==='model'?'Box':'Images',25)}
      <div><strong>${this.a.src?.name||this.a.name}</strong>
      <small>${format}${this.a.src?.size?' · '+size(this.a.src.size):''}</small></div>
      ${paired?html`<span class="switch compact" role="group" aria-label="角色版本">
        ${[['image','分层立绘'],['model','3D 模型']].map(([kind,label])=>html`<button type="button"
          class="${this.a.kind===kind?'on':''}" aria-pressed=${String(this.a.kind===kind)}
          @click=${()=>this.setVersion(kind)}>${label}</button>`)}
      </span>`:nothing}
      ${this.file('src',PIC+','+MODEL,html`${ic('Replace',16)}替换`,'link')}
    </div>`:this.file('src',PIC+','+MODEL,html`${ic('FileUp',34)}<strong>导入立绘或 3D 模型</strong>
       <span>透明 PNG / WebP 或内嵌贴图的 GLB</span>`,'drop')}
    `
  }
  choices(){
    const actors=this.ws.cards.filter(c=>c.type==='person').flatMap(c=>c.actors)
    return [...new Map(actors.map(a=>[a.fileHash||a.src instanceof Blob?'file:'+a.id:a.id,a])).values()]
  }
  advancedInputs(){
    return html`<div class="layers">
      <button class="plain spread" type="button" aria-expanded=${String(this.advanced)} @click=${()=>{this.advanced=!this.advanced;this.ws.refresh()}}>
        <span class="row">${ic('Layers',18)}精细立绘　<small>选填</small></span>${ic(this.advanced?'ChevronUp':'ChevronDown',17)}
      </button>
      ${this.advanced?html`
        <p class="subtle">近景单独取景。发束、衣摆和闭眼图层与底图对齐，请在底图补齐被遮住的部分。</p>
        ${Object.entries(parts).map(([key,[name,sub]])=>key==='portraitBlink'&&!this.a.portrait?nothing:html`<div class="layer-row">
          <div><strong>${name}</strong><small>${this.a[key]?nameOf(this.a[key]):sub}</small></div>
          <div class="row gap-small">
           ${this.file(key,PIC,this.a[key]?'替换':'添加','link')}
           ${this.a[key]?round('X','移除'+name,()=>this.resetImg(key),'mini'):nothing}
          </div>
        </div>`)}
      `:nothing}
    </div>`
  }
  modelControls(){
    const a=this.a
    const animations=a.animations||['Idle · 待机','Pulse · 律动','Cue · 监听']
    const rig=a.rigged??true
    return html`<section class="model-controls">
      <label class="row spread">模型动作
        <select aria-label="模型动作" .value=${a.animation||'auto'} @change=${e=>{a.animation=e.target.value;this.update()}}>
          <option value="auto">自动选择</option>
          <option value="still">静态姿势</option>
          ${rig?html`<option value="pose">预设律动</option>`:nothing}
          ${animations.map(n=>html`<option .selected=${a.animation===n} value=${n}>${n}</option>`)}
        </select>
      </label>
      <p class="subtle">${rig?'已识别人形骨骼':'未识别人形骨骼'} · ${animations.length?'含 '+animations.length+' 段内置动作':rig?'可使用预设律动':'保留导入姿势'}</p>
    </section>`
  }
  range(label,field,min,max,step=1,unit='%',scale=100,def=1){
    const value=Math.round((this.a[field]??def)*scale)
    return html`<label class="slider"><span>${label}</span>
      <input type="range" aria-label=${label} min=${min} max=${max} step=${step} .value=${String(value)} @input=${e=>{this.a[field]=Number(e.target.value)/scale;this.update()}}>
      <strong>${value}${unit}</strong>
    </label>`
  }
  view(){
    const a=this.a,card=this.card
    const [key,face,size]=this.anchors
    const tuple=a[face]
    const isImage=a.kind==='image'&&a.src
    const precision=key==='portrait'?a.portDim:a.dim
    const safety=precision&&!this.item&&precision[1]*(a[size]||.12)<228&&!a.portrait
    const clips=[['src',this.item?'物件':'全身'],['portrait','高清近景']]
    return html`<div class="maker">
      <section class="config-side flexCol">
        <div class="form-head">
          <label>卡片名称<input aria-label="卡片名称" class="title-value" maxlength="16" .value=${card.name} placeholder="例如　夜航电台" @input=${e=>{card.name=e.target.value;this.dirty=true}}></label>
          <div class="grade-selector" role="group" aria-label="卡片等级">${grades.map(g=>html`<button type="button" class="g${g} ${card.grade===g?'selected':''}" aria-pressed=${String(card.grade===g)} @click=${()=>this.chooseGrade(g)}>${grade(g)}</button>`)}</div>
        </div>
        <div class="row spread">
          ${card.grade==='S'?html`<div class="switch"><button class="${!this.trio?'on':''}" @click=${()=>this.limit(1)}>${ic('UserRound',16)}单人</button><button class="${this.trio?'on':''}" @click=${()=>this.limit(3)}>${ic('UsersRound',18)}三人组合</button></div>`:
            card.grade==='B'?html`<div class="switch"><button class="${!this.item?'on':''}" @click=${()=>this.toggleObject(false)}>${ic('UserRound',16)}角色</button><button class="${this.item?'on':''}" @click=${()=>this.toggleObject(true)}>${ic('Box',16)}物件</button></div>`:
            html`<span class="subtle">A级 · 单人角色</span>`}
          ${card.grade==='S'?html`<span class="subtle">${this.trio?'三人共占一格':'五段登场镜头'}</span>`:nothing}
        </div>
        ${this.trio?html`<div class="trio-picker">
          ${[1,0,2].map(i=>html`<button class="person-slot ${i===this.who?'selected':''}" type="button" @click=${()=>this.swapActor(i)}>
            ${card.actors[i].src?html`<img data-role=${i} alt="">`:ic('Plus',23)}
            <span>${place[i]}</span></button>`)}
        </div>`:nothing}
        ${this.actorPicker()}
        ${this.trio&&a.src?html`<label class="row spread">角色名<input aria-label="角色名" class="title-value role-name" maxlength="16" .value=${a.name||''} @input=${e=>{a.name=e.target.value;this.dirty=true}}></label>`:nothing}
        ${a.src&&a.kind==='model'?this.modelControls():nothing}
        ${isImage&&!this.item?this.advancedInputs():nothing}
        <div class="voice-file"><span>${ic('Mic',17)}登场声音</span>
          ${card.voice?html`<div class="row gap-small">
            ${round(this.audio&&!this.audio.paused?'Pause':'Play','试听',()=>this.playVoice(),'mini')}
            ${this.file('voice',VOICE,'替换','link')}
            ${round('X','移除声音',()=>{this.audio?.pause();delete card.voice;this.update()},'mini')}</div>`:this.file('voice',VOICE,'添加声音','link')}
        </div>
        <small class="subtle">${card.voice?nameOf(card.voice)+' · ':''}选填 MP3、M4A 或 WAV。保留开头 22.4 秒以内的声音，揭晓时播放一次。成片最长 ${card.grade==='S'?'22.4':'1.2'} 秒。</small>
      </section>
      <section class="anchor-side flexCol">
        <div class="row spread">
          <h3>取景预览</h3>
          ${a.portrait?html`<div class="switch compact">${clips.map(([k,text])=>html`<button type="button" class="${key===k?'on':''}" @click=${()=>{this.faceMode=k;this.ws.refresh()}}>${text}</button>`)}</div>`:nothing}
        </div>
        <div class="locator ${a.kind==='model'?'is-model':''}">
          ${isImage?html`<div class="asset-anchor">
            <img alt="立绘取景底图" .src=${asset(a[key])} draggable="false">
            ${key==='src'?[a.cloth,a.hair].filter(Boolean).map(f=>html`<img class="layered" alt="" .src=${asset(f)} draggable="false">`):nothing}
            ${!this.item?html`<button type="button" class="face-target" title="点击双眼之间，校正特写取景" aria-label="定位脸部中心" @click=${e=>this.locate(e)}>
              <b style=${'left:'+((tuple?.[0]??.5)*100)+'%;top:'+((tuple?.[1]??.15)*100)+'%;height:'+((a[size]??.12)*100)+'%'}></b>
            </button>`:nothing}
          </div>`:
            a.kind==='model'?html`<img alt="模型缩略图" data-role=${this.who} class="preview-model">`:
            html`<div class="quiet-placeholder">${ic('Focus',54)}<strong>等待素材</strong><p>请添加${this.trio?place[this.who]+'角色':this.item?'物件':'角色'}，或从已有角色中选择。</p></div>`}
          ${isImage&&!this.item?html`<div class="face-sample"><img data-crop="current" alt="头像取景"></div>`:nothing}
        </div>
        ${a.src?html`
          <p class="subtle">${isImage?(this.item?'物件会在展台上方悬浮。':'在图上点双眼之间，拖动滑杆让圆圈贴合脸部。'):'点「试演」检查模型的全身、朝向和动作。'}</p>
          ${isImage&&!this.item?this.range('脸部大小',size,3,key==='portrait'?80:50,1,'%',100,.12):nothing}
          ${this.range('舞台大小','scale',70,130)}
          ${a.kind==='model'?this.range('角色朝向','yaw',-180,180,1,'°',1,0):nothing}
          ${safety?html`<small class="warn">脸部像素较少。可在「精细立绘」补一张高清近景。</small>`:nothing}
          ${a.warnings?.map(message=>html`<small class="warn">${message}</small>`)}
        `:nothing}
      </section>
    </div>`
  }
  paintImages(){
    if(this.ws.audition)return
    const root=this.ws.root
    for(const [key,arr] of [['data-role',this.card.actors],['data-source',this.choices()]]){
      for(const img of root.querySelectorAll('['+key+']'))fillThumb(img.parentElement,'['+key+']',()=>arr[Number(img.getAttribute(key))])
    }
    const sample=root.querySelector('[data-crop]')
    if(sample){
      let a=this.a
      if(this.anchors[0]==='src'&&a.portrait)a={...a,portrait:null}
      fillThumb(sample.parentElement,'[data-crop]',()=>a)
    }
  }
  footer(){
    const slot=this.ws.index+1
    return html`<footer class="panel-footer maker-footer">
      ${chip('Play','试演',()=>this.preview(),'btn-neutral')}
      <div class="row">
        ${chip('Save','保存到素材库',()=>this.save(false),'btn-neutral')}
        ${chip('Check','放入第 '+slot+' 抽',()=>this.save(true),'primary')}
      </div>
    </footer>`
  }
}
