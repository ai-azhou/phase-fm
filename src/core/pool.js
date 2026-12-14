// Keep the draw as a value. An edit can replace today's library without
// changing what yesterday's participants, order or camera anchors looked like.
export const grades = ['S','A','B']
export const rank = g => grades.indexOf(g)
export const byRank = cards => [...cards].sort((a,b)=>rank(a.grade)-rank(b.grade))
export const clone = value => structuredClone(value)
export const id = () => Array.from(crypto.getRandomValues(new Uint32Array(3)),n=>n.toString(36)).join('-')
export const MINIMUM = { A:'至少一张 A 或 S', S:'至少一张 S', none:'不设保底' }
export const defaults = () => ({
  mode:'manual', slots:['o0','nova','o1','o2','o3','o4','vinyl','bobo','crew','o3'],
  rates:{S:5,A:15,B:80}, guarantee:'A', excluded:[]
})
const presetVersion=2
export const profile = () => ({config:defaults(),cards:[],last:null,muted:false,presetVersion})
// Upgrade only the exact factory presets shipped before the solo mascot.
// Editing a deck back to an earlier order must survive subsequent reloads.
export function currentProfile(data){
  if(data.presetVersion!=null)return data
  const cfg=data.config, base=defaults()
  const previous=['o0','nova','o1','o2','o3','o4','vinyl','o5','crew','o3']
  const factory=cfg?.mode==='manual' && cfg.guarantee===base.guarantee &&
    cfg.excluded?.length===0 && grades.every(g=>cfg.rates?.[g]===base.rates[g]) &&
    cfg.slots?.length===10 && previous.every((id,i)=>cfg.slots[i]===id || (i===6&&cfg.slots[i]==='o1'))
  return {...data,presetVersion,config:factory?{...cfg,slots:base.slots}:cfg}
}
function actor(name,key,face,faceSize,portraitFace,portraitFaceSize) {
  const a={name,id:key,cel:key,kind:'image',src:'./cast/'+key+'.webp',face,faceSize,scale:1}
  if(portraitFace) Object.assign(a,{portrait:'./cast/'+key+'-face.webp',portraitFace,portraitFaceSize,eyelids:key})
  return a
}
// Draw artwork by default, including the NIX robot. A 3D variant only enters
// the stage when explicitly selected or when replaying a saved GLB card.
const versions=new Map()
function withModel(image,animations=['FM Idle']) {
  const {id,name}=image
  const model={id,name,kind:'model',src:'./actors/'+id+'.glb',thumb:'./actors/'+id+'.webp',
    animation:'auto',animations,rigged:true,scale:1}
  versions.set(id,{image,model})
  return image
}
const aya=withModel(actor('绫','aya',[.412,.108],.093,[.49,.304],.215))
const rix=withModel(actor('莉希','rix',[.508,.094],.10,[.559,.218],.214))
export function hasVersions(a) {
  if(!a || a.object || a.fileHash || typeof a.src!=='string')return false
  return versions.get(a.id)?.[a.kind]?.src===a.src
}
export function actorVersion(a,kind) {
  if(!hasVersions(a) || a.kind===kind || !['model','image'].includes(kind))return a
  // Keep just one inactive version. Its private layers, framing and animation
  // options survive editing and reopening, without entering the active render.
  const {alternate,...current}=a
  const saved=alternate?.id===a.id && alternate.kind===kind && hasVersions(alternate)
  const next=clone(saved?alternate:versions.get(a.id)[kind])
  return {...next,name:a.name,scale:a.scale,alternate:current}
}
const bobo=actor('奶蛙','bobo',[.49,.09],.157,[.496,.236],.502)
const jin=actor('烬','jin',[.56,.069],.095,[.5,.164],.171)
const nova=actor('诺瓦','nova',[.463,.096],.087)
const echo=actor('伊可','echo',[.48,.074],.082)
const nix=withModel({
  ...actor('NIX-08','nix',[.523,.176],.204),
  blink:'./cast/nix-blink.webp'
},['Idle · 待机','Pulse · 律动','Cue · 监听'])
const person=(id,grade,name,...actors)=>({id,grade,name,type:'person',actors,
  voice:grade==='S'?'./score/phase.mp3':grade==='A'?(id==='nix'?'./score/level.mp3':'./score/onair.mp3'):undefined})
const orbNames = ['深潜回声','日落汽水','炽热节拍','柠檬电波','白噪音','冰川脉冲']
export const builtins = [
  person('crew','S','夜航电台',aya,rix,jin),person('bobo','S','奶蛙',bobo),person('aya','S','绫',aya),person('rix','S','莉希',rix),
  person('jin','S','烬',jin),person('nova','A','诺瓦',nova),person('nix','A','NIX-08',nix),
  ...orbNames.map((name,variant)=>({id:'o'+variant,grade:'B',name,type:'item',
    actors:[{id:'orb-'+variant,kind:'orb',object:true,name,variant}]})),
  {id:'vinyl',grade:'B',name:'黄标唱机',type:'item',actors:[{id:'vinyl',name:'黄标唱机',kind:'model',object:true,
    src:'./actors/turntable.glb',thumb:'./actors/turntable.webp',animation:'auto',scale:1}]},
  person('echo','B','伊可',echo)
]
export const demoGrades=defaults().slots.map(id=>builtins.find(c=>c.id===id).grade)
export const library = data => [...data.cards,...builtins]
export function candidates(cards,config,g) {
  return cards.filter(c=>c.grade===g && !config.excluded.includes(c.id) && !badCard(c))
}
export function badCard(card) {
  if(!card || !grades.includes(card.grade))return '请选择等级'
  if(!['person','item'].includes(card.type)) return '请选择角色或物件'
  if(card.grade!=='B' && card.type!=='person')return 'S 和 A 只接受角色'
  if(!card.name?.trim())return '请给这张卡起个名字'
  if(!Array.isArray(card.actors)||!(card.actors.length===1 || (card.grade==='S' && card.actors.length===3)))return '请选择一人或三人'
  for(const a of card.actors){
    if(!a || !['image','model','orb'].includes(a.kind) || (a.kind!=='orb'&&!a.src))return '请补齐所有位置的素材'
    if((a.kind==='orb'||a.object)&&card.type!=='item')return '物件只可用于 B 级物件卡'
    if(a.kind==='orb'&&(!Number.isInteger(a.variant)||a.variant<0||a.variant>5))return '请更换有效的物件'
  }
  return ''
}
export const slotsFor = cfg => cfg.mode==='random' ? Array(10).fill(null) : cfg.slots
const meets = (c,g) => g==='none'||(!!c && rank(c.grade)<=rank(g))
export function checkPool(config,cards) {
  const {rates,guarantee}=config
  const errors=[],warnings=[]
  const slots=slotsFor(config)
  const fixed=slots.map(s=>s&&cards.find(c=>c.id===s))
  const free=slots.reduce((a,s,i)=>s?a:a.concat(i),[])
  const groups=Object.fromEntries(grades.map(g=>[g,candidates(cards,config,g)]))
  if(!Object.hasOwn(MINIMUM,guarantee) || !['random','manual'].includes(config.mode) || slots.length!==10)
    errors.push('请恢复十连设置')
  if(grades.some(g=>!Number.isFinite(rates[g]) || rates[g]<0 || rates[g]>100) ||
     Math.abs(grades.reduce((t,g)=>t+rates[g],0)-100)>1e-7)
    errors.push('三档概率合计须为 100%')
  slots.forEach((v,i)=>{
    if(v&&(!fixed[i]||badCard(fixed[i]))) errors.push('请重新选择第 '+(i+1)+' 抽的卡片')
  })
  for(const g of grades)if(free.length&&rates[g]>0&&!groups[g].length)errors.push(g+' 级没有候选卡，请在素材库启用至少一张')
  const covered=guarantee==='none'||fixed.some(c=>meets(c,guarantee))
  const guaranteed=grades.filter(g=>rank(g)<=rank(guarantee)&&groups[g].length)
  if(!covered) {
    if(!free.length)warnings.push('十个位置都已指定，本次保留编排，保底没有可调整的空位。')
    else if(!guaranteed.length)errors.push('保底需要候选卡，请先启用 '+(guarantee==='S'?'S':'A 或 S')+' 级卡片')
    else if(!guaranteed.some(g=>rates[g]>0))warnings.push('保底将额外触发，最后一个随机位置可抽出概率为 0% 的保底卡。')
  }
  return {fixed,free,groups,errors,warnings,guaranteed,covered}
}
const secureFloat = () => crypto.getRandomValues(new Uint32Array(1))[0]/4294967296
const choose=(xs,random)=>xs[Math.floor(random()*xs.length)]
function weighted(xs,rates,random) {
  const mass=xs.reduce((s,x)=>s+rates[x],0)
  if(!mass) return choose(xs,random)
  let v=random()*mass
  for(const x of xs)if((v-=rates[x])<0)return x
  return xs.find(x=>rates[x]>0)
}
export function draw(config,cards,random=secureFloat) {
  const {fixed,free,groups,errors,warnings,guaranteed}=checkPool(config,cards)
  if(errors.length)throw Error(errors[0])
  const pick=gs=>choose(groups[weighted(gs,config.rates,random)],random)
  const result=fixed.map(c=>c||pick(grades))
  let guaranteedAt=-1
  if(free.length && config.guarantee!=='none' && !result.some(c=>meets(c,config.guarantee))) {
    guaranteedAt=free.at(-1)
    result[guaranteedAt]=pick(guaranteed)
  }
  const cardsAtDraw=clone(result)
  return {id:id(),time:Date.now(),cards:cardsAtDraw,mode:config.mode,warnings,guaranteedAt,
    seeds:result.map(()=>Math.floor(random()*2147483647)) }
}
export function firstAppearance(config,cards,index) {
  const view=slotsFor(config).map(s=>cards.find(c=>c.id===s))
  const c=view[index]; if(!c||c.type!=='person')return []
  return c.actors.map(a=>({name:a.name||c.name,first:view.findIndex(b=>b?.actors.some(k=>k.id===a.id||
      (typeof k.src==='string'&&k.src&&k.src===a.src)||(k.fileHash&&k.fileHash===a.fileHash)))}))
}
