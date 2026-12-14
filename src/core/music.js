import {Sound} from '../media/index.js'
import {asset} from './storage.js'
import {hit,hold,LEAD,SHOTS,resetTime} from './timing.js'
const levels={ui:.7,menu:.68,intro:1,beat:.85,b:1,a:1,s:1,exit:.90,shot:.85,end:1}
export const stem=name=>asset('./score/'+name+'.mp3')
function cue(name,start=0,opts={}){return {src:stem(name),start,volume:levels[name],...opts}}
function cardSound(card,when=0,live=false,offset=0) {
  const list=[cue(card.grade.toLowerCase(),when+offset,{offset,fadeIn:offset?.027:0})]
  if(card.voice)list.push({src:card.voice,start:when+hit(card)+.06,volume:1,
    duration:live?undefined:hold(card)-hit(card)-.06,fadeIn:.014,fadeOut:.08})
  if(card.grade==='S')for(const cut of SHOTS)list.push(cue('shot',when+cut-.11))
  return list
}
export function soundtrack(timeline){
  const out=[cue('intro',LEAD),cue('beat',LEAD+6.65,{loop:true,duration:timeline.results-LEAD-6.65+.24,fadeOut:.56}),
    cue('end',timeline.results,{duration:timeline.duration-timeline.results,fadeOut:.35})]
  for(const slot of timeline.cards){
    const lead=resetTime(slot.card)
    out.push(...cardSound(slot.card,slot.start,false,slot.cross),cue('exit',slot.end))
    if(lead>0)out.push(cue('ui',slot.end-lead,{volume:.37}))
  }
  return out
}
export class DJ{
  constructor(onError) {this.bus=new Sound({onError});this.menuOn=false}
  prime(run) {return this.bus.prepare([...Object.keys(levels).map(stem),...(run?.cards||[]).map(c=>c.voice).filter(Boolean)])}
  unlock(){return this.bus.unlock()}
  mute(muted){this.bus.setMuted(muted)}
  ui(){this.bus.play(cue('ui'),'ui')}
  menu(){
    if(!this.menuOn){this.bus.play(cue('menu',0,{loop:true,fadeIn:.7}),'menu');this.menuOn=true}
  }
  stop(){this.bus.stop(undefined,.08);this.menuOn=false}
  enter(){
    this.stop()
    this.bus.play(cue('intro'),'start')
    this.bus.play(cue('beat',6.65,{loop:true}),'beat')
  }
  repeatShots(delay){
    for(const cut of SHOTS)this.bus.play(cue('shot',delay+cut-SHOTS[0]-.11),'card')
  }
  card(card,offset=0){
    this.bus.stop('card',.025)
    for(const sound of cardSound(card,-offset,true,offset))this.bus.play(sound,'card')
  }
  depart(lead=0){
    this.bus.stop('card',.065)
    if(lead>0)this.bus.play(cue('ui',0,{volume:.37}),'flip')
    this.bus.play(cue('exit',lead),'flip')
  }
  end(){
    this.bus.stop('beat',.36);this.bus.stop('card')
    this.bus.play(cue('end'),'results')
  }
}
