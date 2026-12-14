import {html,render,nothing} from 'lit'
import {ic,grade,chip,round} from './icons.js'
import {guide} from './help.js'
import {CardMaker} from './maker.js'
import {Rehearsal} from './rehearsal.js'
import {library,checkPool,firstAppearance,defaults,clone,MINIMUM,builtins,grades} from '../core/pool.js'
import {cleanup} from '../core/storage.js'
import {pad} from '../scene/paint.js'
import {fillThumb} from '../scene/thumb.js'
const tabs={setup:['十连编排','Settings2'],library:['素材库','Images'],help:['使用说明','CircleHelp']}
const selector=(choices,active,go,style='')=>html`<div class="switch ${style}">${choices.map(([v,l,icon])=>html`<button type="button" class="${active===v?'on':''}" aria-pressed=${String(active===v)} @click=${()=>go(v)}>${icon?ic(icon,17):''}${l}</button>`)}</div>`
export const cardCaption=c=>c.type==='item'?'物件':c.actors.length===3?'三人组合':c.actors[0]?.kind==='model'?'3D 角色':'单人立绘'
const listFilters=[['*','全部'],...grades.map(g=>[g,g+' 级']),['custom','自制']]
const labelSlot=index=>`第 ${index+1} 抽`
export class Workspace{
  constructor(app,dialog) {
    this.app=app;this.root=dialog
    dialog.addEventListener('cancel',e=>{if(e.target!==dialog)return;e.preventDefault();this.back()})
    dialog.addEventListener('click',e=>{
      if(e.target!==dialog)return
      const r=dialog.getBoundingClientRect()
      if(e.clientX<r.left||e.clientX>r.right||e.clientY<r.top||e.clientY>r.bottom)this.back()
    })
    this.busy=false
  }
  get cards(){return library(this.app.data)}
  card(id){return this.cards.find(c=>c.id===id)}
  get data(){return this.app.data}
  get focus(){return this.card(this.selected)||this.cards[0]}
  get assigned(){return this.card(this.cfg.slots[this.index])}
  get changed(){return JSON.stringify(this.cfg)!==JSON.stringify(this.data.config)}
  show(tab){
    this.cfg=clone(this.data.config)
    this.index=8;this.filter='*';this.selected=this.cfg.slots[8]||this.cards[0]?.id
    this.form=null;this.audition=null;this.confirm=null;this.busy=false
    this.app.freeze(true)
    this.setTab(tab)
    this.root.showModal()
    this.root.querySelector('[aria-selected="true"]')?.focus({preventScroll:true})
  }
  close(){
    this.audition?.stop();this.form?.dispose()
    this.root.close()
    render(nothing,this.root)
    this.app.freeze(false)
    this.app.refreshHome()
    cleanup(this.app.data)
  }
  setTab(tab){
    this.tab=tab;this.filter='*';this.confirm=null
    this.refresh();this.reset()
  }
  reset(){this.root.querySelector('.editor-body')?.scrollTo(0,0)}
  ask(title,detail,label,accept,danger=false) {
    this.confirm={title,detail,label,accept,danger}
    this.refresh()
    this.root.querySelector('.confirm .btn-neutral')?.focus()
  }
  back(){
    if(this.busy)return
    if(this.confirm){this.confirm=null;this.refresh();return}
    if(this.audition){this.audition.stop();this.audition=null;this.refresh();return}
    if(this.form){
      const go=()=>{this.form.dispose();this.form=null;this.refresh();cleanup(this.app.data)}
      if(this.form.dirty)this.ask('放弃这次编辑？','未保存的素材和改动会丢失。','放弃编辑',go,true)
      else go()
      return
    }
    if(this.changed){
      this.ask('放弃未保存的编排？','已制作的卡片仍在素材库中。','放弃编排',()=>this.close(),true)
    }else this.close()
  }
  async runTask(task){
    if(this.busy)return
    this.busy=true;this.refresh()
    try{await task()}catch(e){console.error(e);this.app.notice(e.message||'操作失败，请稍后再试',true)}
    finally{this.busy=false;if(this.root.open)this.refresh()}
  }
  save(){
    const bad=checkPool(this.cfg,this.cards).errors[0]
    if(bad){this.app.notice(bad,true);this.setTab('setup');return}
    this.runTask(async()=>{
      if(this.changed)await this.app.update({config:clone(this.cfg)})
      this.close();this.app.notice(this.data.config.mode==='random'?'已使用随机抽取':'十连编排已保存')
    })
  }
  edit(card=null,duplicate=false){
    this.form=new CardMaker(this,card,duplicate)
    this.refresh();this.reset()
  }
  async storeCard(card,use){
    const isNew=!this.data.cards.some(c=>c.id===card.id)
    const cards=isNew?[card,...this.data.cards]:this.data.cards.map(c=>c.id===card.id?card:c)
    const next=clone(this.cfg)
    if(use){next.mode='manual';next.slots[this.index]=card.id}
    const patch={cards}
    if(use&&!checkPool(next,[...cards,...builtins]).errors.length)patch.config=clone(next)
    await this.app.update(patch)
    this.cfg=next
    this.form.dispose();this.form=null
    this.selected=card.id
    this.setTab(use?'setup':'library')
    this.app.notice(use?'已放入'+labelSlot(this.index):'已保存到素材库')
    cleanup(this.app.data)
  }
  remove(c){
    this.ask('移除「'+c.name+'」？','这张卡所在的编排位置将改为随机。已完成的上次结果不受影响。','移除卡片',()=>{
      this.runTask(async()=>{
        const prune=cfg=>({...cfg,slots:cfg.slots.map(id=>id===c.id?null:id),excluded:cfg.excluded.filter(id=>id!==c.id)})
        await this.app.update({cards:this.data.cards.filter(k=>k.id!==c.id),config:prune(this.data.config)})
        this.cfg=prune(this.cfg);this.selected=this.cards[0]?.id
        this.filter='*';this.app.notice('已从素材库移除')
        cleanup(this.app.data)
      })
    },true)
  }
  preview(c){
    this.root.querySelector('.dialog-toast')?.classList.remove('visible')
    this.audition=new Rehearsal(this,c)
    this.refresh();this.reset();this.audition.mount()
  }
  refresh(){
    if(!this.cfg)return
    const depth=this.audition?'preview':this.form?'make':''
    const heading=this.audition?'舞台试演':this.form?this.form.title:'卡池工作台'
    render(html`
    <div class="studio-modal ${depth}" ?inert=${!!this.confirm}>
      <header class="panel-head">
        <div class="panel-brand">${depth?round('ArrowLeft','返回',()=>this.back()):html`<b class="signal">${ic('AudioLines',31)}</b>`}<h2>${heading}</h2></div>
        ${depth?html`<span class="mode-flag">${this.audition?'STAGE PREVIEW':'CARD EDITOR'}</span>`:html`<nav role="tablist" aria-label="卡池工作台">
        ${Object.entries(tabs).map(([key,[name,icon]])=>html`<button type="button" role="tab" aria-selected=${String(key===this.tab)} class="${this.tab===key?'active':''}" @click=${()=>this.setTab(key)}>${ic(icon)}${name}</button>`)}
        </nav>`}
        ${round('X',depth?'关闭当前页':'关闭工作台',()=>this.back(),'close')}
      </header>
      <div class="editor-body ${depth||this.tab}" ?inert=${this.busy}>
        ${this.audition?this.audition.view():this.form?this.form.view():this.tab==='setup'?this.arrange():this.tab==='library'?this.shelf():guide(this.changed?null:()=>{this.close();this.app.handle('demo')})}
      </div>
      ${this.audition?this.audition.footer():this.form?this.form.footer():this.footer()}
    </div>
    ${this.confirm?this.question():nothing}
    ${this.busy?html`<div class="working"><b class="spinning"></b>正在处理</div>`:nothing}
    <div class="dialog-toast" aria-live="polite"></div>`,this.root)
    fillThumb(this.root,'[data-thumb]',id=>this.card(id)?.actors[0])
    if(!depth&&this.tab==='library')for(const img of this.root.querySelectorAll('[data-member]')){
      img.dataset.thumbMember=img.dataset.member
      const a=this.focus.actors[Number(img.dataset.member)]
      fillThumb(img.parentElement,'[data-member]',()=>a)
    }
    this.form?.paintImages()
  }
  question(){
    const {title,detail,label,accept,danger}=this.confirm
    return html`<aside class="ask-layer"><section class="confirm"><h2>${title}</h2><p>${detail}</p><div class="row right">
    ${chip(null,'取消',()=>{this.confirm=null;this.refresh()},'btn-neutral')}
    ${chip(null,label,()=>{this.confirm=null;accept();if(this.root.open)this.refresh()},danger?'danger':'primary')}</div></section></aside>`
  }
  footer(){
    const {errors,warnings,free}=checkPool(this.cfg,this.cards)
    const msg=errors[0]||warnings[0]||(this.tab==='library'?'勾选纳入随机池的卡片，手动编排不受影响。':
      this.tab==='help'?'卡池和上次结果仅保存在当前浏览器。':`指定 ${10-free.length} 张　·　随机 ${free.length} 张　·　${MINIMUM[this.cfg.guarantee]}`)
    return html`<footer class="panel-footer">
      <div class="status-text ${errors[0]?'bad':warnings[0]?'warn':''}">${ic(errors[0]||warnings[0]?'TriangleAlert':'CheckCheck',18)}<span>${msg}</span></div>
      <div class="row">
      ${this.changed?chip(null,'取消',()=>this.back(),'btn-neutral'):nothing}
      ${chip(this.changed?'Save':'Check',this.changed?'保存并返回':'返回卡池',()=>this.changed?this.save():this.close(),'primary')}
      </div>
    </footer>`
  }
  swap(a,b){
    if(a<0||b<0||a>9||b>9||a===b)return
    const s=this.cfg.slots
    ;[s[a],s[b]]=[s[b],s[a]]
    this.index=b;this.refresh()
  }
  pick(id){
    this.cfg.slots[this.index]=id
    if(id)this.selected=id
    this.refresh()
  }
  changeFilter(v){
    this.filter=v;this.refresh()
    this.root.querySelector('.choices')?.scrollTo(0,0)
    this.root.querySelector('.allcards')?.scrollTo(0,0)
  }
  filtered(){
    return this.cards.filter(c=>this.filter==='*'||(this.filter==='custom'?this.data.cards.includes(c):this.filter===c.grade))
  }
  chooseTiles(assigned){
    return html`<div class="pick-row">
      <h3>${labelSlot(this.index)}</h3>
      ${selector(listFilters,this.filter,v=>this.changeFilter(v),'filters')}
      <button type="button" class="link" @click=${()=>this.edit()}>${ic('Plus',17)}制作新卡</button>
    </div>
    <div class="choices">
      <button class="choice random ${!assigned?'active':''}" title="随机补齐此位置" @click=${()=>this.pick(null)}>
        <span class="frame">${ic('Shuffle',28)}</span><span>随机</span>
      </button>
      ${this.filtered().map(c=>html`<button type="button" class="choice ${c.id===assigned?.id?'active':''} g${c.grade}" title=${c.name+' · '+cardCaption(c)} aria-label=${'选用'+c.name} @click=${()=>this.pick(c.id)}>
        <span class="frame"><img data-thumb=${c.id} alt="">${grade(c.grade)}</span>
        <span>${c.name}</span>
      </button>`)}
      ${this.filter==='custom'&&!this.data.cards.length?html`<p class="empty">点击「制作新卡」导入你的第一位角色。</p>`:nothing}
    </div>`
  }
  slot(id,i){
    const card=this.card(id)
    return html`<button type="button" class="slot ${card?'g'+card.grade:'blank'} ${this.index===i?'selected':''}" aria-pressed=${String(i===this.index)}
      aria-label=${labelSlot(i)+' '+(card?card.name:'随机')} draggable="true"
      @dragstart=${e=>{this.drag=i;e.dataTransfer.setData('text/plain',String(i));e.dataTransfer.effectAllowed='move'}}
      @dragover=${e=>e.preventDefault()} @drop=${e=>{e.preventDefault();if(this.drag!=null)this.swap(this.drag,i);this.drag=null}}
      @dragend=${()=>{this.drag=null}}
      @click=${()=>{this.index=i;this.refresh()}}>
      ${card?html`<img draggable="false" data-thumb=${id} alt=""><span class="shade"></span>${grade(card.grade)}`:ic('Shuffle',29)}
      <b class="order">${pad(i+1)}</b>
      <span class="slot-name">${card?.name||'随机'}</span>
    </button>`
  }
  arrange(){
    const {mode,slots}=this.cfg
    const manual=mode==='manual'
    const focus=this.assigned
    const appearances=firstAppearance(this.cfg,this.cards,this.index)
    const seen=appearances.filter(a=>a.first<this.index)
    const bad=checkPool(this.cfg,this.cards)
    return html`<div class="arrangement">
      <section class="program flexCol">
        <div class="section-tools">
        ${selector([['manual','自由编排','GalleryHorizontalEnd'],['random','随机抽取','Dices']],mode,v=>{this.cfg.mode=v;this.refresh()},'major')}
        <div class="row gap-small">
        ${manual?html`<button type="button" class="plain" @click=${()=>{this.cfg.slots=Array(10).fill(null);this.refresh()}} aria-label="十个位置全部设为随机">全部随机</button>`:nothing}
        <button type="button" class="plain" @click=${()=>{this.cfg=defaults();this.index=8;this.filter='*';this.refresh()}}>${ic('RotateCcw',16)}恢复预设</button>
        </div></div>
        ${manual?html`
        <div class="slots">${slots.map((v,k)=>this.slot(v,k))}</div>
        <div class="adjust-row">
          <div class="row gap-small">
            <button class="round mini" title="与上一抽交换" aria-label="与上一抽交换" ?disabled=${this.index===0} @click=${()=>this.swap(this.index,this.index-1)}>${ic('ArrowLeft',17)}</button>
            <button class="round mini" title="与下一抽交换" aria-label="与下一抽交换" ?disabled=${this.index===9} @click=${()=>this.swap(this.index,this.index+1)}>${ic('ArrowRight',17)}</button>
            <span class="subtle">${seen.length?html`<span class="warn">${seen[0].name}在第 ${seen[0].first+1} 抽已亮相</span>`:
              focus&&appearances.length?'首次登场 · '+labelSlot(this.index):'选卡替换，可拖动换位'}</span>
          </div>
          ${focus?html`<div class="slot-actions"><button type="button" class="link" title="复制当前卡片，替换角色" @click=${()=>this.edit(focus,true)}>${ic('Copy',16)}改编</button><button type="button" class="link" @click=${()=>this.preview(focus)}>${ic('Play',16)}试演</button></div>`:nothing}
        </div>
        ${this.chooseTiles(focus)}
        `:this.randomPanel()}
      </section>
      <aside class="probability flexCol">${this.rates()}</aside>
      ${bad.errors.length||bad.warnings.length?html`<p class="mobile-only status-text warn">${bad.errors[0]||bad.warnings[0]}</p>`:nothing}
    </div>`
  }
  randomPanel(){
    const {groups}=checkPool(this.cfg,this.cards)
    return html`<div class="rng-info">
      <h3>每次调频，重新抽取十张</h3>
      <p class="subtle">先抽等级，再从已启用的同级卡中等概率抽取。允许重复，编排的位置会保留到下次切换回来。</p>
      ${grades.map(g=>html`<div class="candidate-row g${g}">${grade(g)}
        <span class="candidate-list">${groups[g].slice(0,6).map(c=>html`<img data-thumb=${c.id} alt=${c.name} title=${c.name}>`)}</span>
        <strong>${groups[g].length} 张</strong></div>`)}
      <button type="button" class="link" @click=${()=>this.setTab('library')}>管理候选卡${ic('ChevronRight',17)}</button>
    </div>`
  }
  rates(){
    const {rates,guarantee}=this.cfg
    const sum=Math.round((rates.S+rates.A+rates.B)*1e7)/1e7
    const {free}=checkPool(this.cfg,this.cards)
    return html`
      <div class="row spread"><h3>随机概率</h3><span class="balance ${sum===100?'':'bad'}">合计 ${sum}%</span></div>
      <div class="strip">${grades.map(g=>html`<b class="g${g}" style=${'width:'+Math.min(100,Math.max(0,rates[g]))+'%'}></b>`)}</div>
      <div class="rate-inputs">${grades.map(g=>html`
        <label class="rate g${g}">${grade(g)}
          <input type="number" aria-label=${g+' 级概率'} inputmode="decimal" min="0" max="100" step="0.1" .value=${String(rates[g])}
          @input=${e=>{rates[g]=Number(e.target.value);this.refresh()}}
          @change=${e=>{if(e.target.value==='')e.target.value='0'}}><span>%</span>
        </label>`)}</div>
      <h3 class="floor-label">十连保底</h3>
      <div class="guarantees">${Object.entries(MINIMUM).map(([key,val])=>html`<button type="button" class="${guarantee===key?'selected':''}" aria-pressed=${String(guarantee===key)} @click=${()=>{this.cfg.guarantee=key;this.refresh()}}>
        <i></i>${val}
      </button>`)}</div>
      <p class="subtle">${free.length===0?'本次十张都已指定，概率设置只作用于随机位置。':
       guarantee==='none'?'关闭保底时，每张随机卡独立抽取。':'手动指定的位置也计入保底。不满足时，只重抽最后一个随机位。'}</p>
      <button class="plain" @click=${()=>{this.cfg.rates=defaults().rates;this.cfg.guarantee='A';this.refresh()}}>${ic('RotateCcw',15)}重置概率与保底</button>
    `
  }
  shelf(){
    const focus=this.focus, mine=this.data.cards.some(c=>c.id===focus.id)
    const rows=this.filtered()
    const allowed=!this.cfg.excluded.includes(focus.id)
    const opts=Array.from({length:10},(_,i)=>i)
    return html`<div class="shelf">
      <section>
        <div class="section-tools">
        ${selector(listFilters,this.filter,v=>this.changeFilter(v),'filters')}
        ${chip('Plus','制作新卡',()=>this.edit(),'primary small')}
        </div>
        <div class="allcards">
          ${rows.map(c=>html`<button class="pool-card g${c.grade} ${focus.id===c.id?'selected':''}" type="button" @click=${()=>{this.selected=c.id;this.refresh()}}>
            <div class="pc-face"><img data-thumb=${c.id} alt="">${grade(c.grade)}
              ${c.actors.length===3?html`<small>三人</small>`:nothing}
            </div>
            <span>${c.name}</span>
            <small>${this.cfg.excluded.includes(c.id)?'未入随机池':cardCaption(c)}</small>
          </button>`)}
          <button type="button" class="pool-card add-tile" @click=${()=>this.edit()}>${ic('Plus',28)}制作新卡</button>
        </div>
      </section>
      ${rows.length?html`<aside class="selection g${focus.grade}">
        <div class="focus-head">${grade(focus.grade)}<h3>${focus.name}</h3></div>
        <div class="subtle">${mine?'自制':'内置预设'}　·　${cardCaption(focus)}</div>
        <div class="focus-faces">
          ${(focus.actors.length===3?[1,0,2]:[0]).map(i=>html`<figure><img data-member=${i} alt=""><figcaption>${focus.actors[i].name||focus.name}</figcaption></figure>`)}
        </div>
        <button type="button" class="toggle" role="switch" aria-checked=${String(allowed)}
          @click=${()=>{this.cfg.excluded=allowed?[...this.cfg.excluded,focus.id]:this.cfg.excluded.filter(id=>id!==focus.id);this.refresh()}}>
          <span>参与随机抽取</span><b></b>
        </button>
        <div class="row">
          <select aria-label="放入编排的位置" .value=${String(this.index)} @change=${e=>{this.index=Number(e.target.value);this.refresh()}}>
            ${opts.map(i=>html`<option .selected=${this.index===i} value=${i}>${labelSlot(i)}</option>`)}
          </select>
          ${chip('Check','放入编排',()=>{this.cfg.mode='manual';this.pick(focus.id);this.setTab('setup')},'primary small')}
        </div>
        <div class="row actions">
          ${chip('Play','试演',()=>this.preview(focus),'small')}
          ${chip(mine?'PenLine':'Copy',mine?'编辑':'复制改编',()=>this.edit(focus),'small')}
          ${mine?round('Trash2','移除这张卡',()=>this.remove(focus),'danger'):nothing}
        </div>
      </aside>`:html`<div class="quiet-placeholder">${ic('ImagePlus',42)}<strong>还没有自制卡</strong><p>用一张透明立绘或 3D 模型，制作一张你自己的卡片。</p></div>`}
    </div>`
  }
}
