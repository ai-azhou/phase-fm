import * as T from 'three'
import {PI, uniform, ease, bell, mix, srgb, gradeNum, tints, metal, glows} from './core.js'
import {broadcastAtlas, screens} from './prints.js'
import {assembleTower, towerZ} from './tower.js'
import {placeActors} from './blocking.js'
import {demoGrades as defaultGrades} from '../core/pool.js'
import {EXIT,hit,SHOTS} from '../core/timing.js'
import {firstTurn,revealCue,towerCue} from './direction.js'
import {rotationAt} from './rotation.js'
import {lettering} from './captions.js'
import {createOrbSet} from './orbs.js'
import {assemblePodium} from './podium.js'
import {surround, footprint, studio, motes, makeLens, lightShaft} from './lens.js'

const towerOrbit=3.13-towerZ*.5
const backlight=srgb(0xb8c9ff)
function rankScreens(grades) {
  const values=defaultGrades.map((_,i)=>gradeNum(grades?.[i]))
  const peak=Math.max(...values)
  if(peak>values[8]) {
    const first=values.indexOf(peak)
    ;[values[8],values[first]]=[values[first],values[8]]
  }
  const rest=values.slice()
  rest[8]=-1
  const next=rest.indexOf(Math.max(...rest))
  if(values[next]>values[1]) [values[next],values[1]]=[values[1],values[next]]
  return values
}
function disposeGraph(scene) {
  const objects=new Set()
  scene.traverse(n=>{if(n.geometry) objects.add(n.geometry); if(n.material)objects.add(n.material)})
  objects.forEach(o=>o.dispose())
}

export function createStage({canvas,width=1280,height=720,mobile=false}) {
  const renderer=new T.WebGLRenderer({canvas,antialias:false,alpha:false,powerPreference:'high-performance',preserveDrawingBuffer:false})
  renderer.setPixelRatio(1)
  renderer.setSize(width,height,false)
  const scene=new T.Scene(), camera=new T.PerspectiveCamera(55,width/height,.035,40)
  const env=studio(renderer)
  scene.environment=env.texture;scene.environmentIntensity=.38
  const u={}
  for (const key of ['Time','Power','Dark','Burst','Orbit','Grade','Aspect','Horizon','Focal','Stage','Blur','Focus','OrbitBlur','Haze','Size','Streak','Chase','Display','Performer','Prop','Variant','PortraitLight','Halo','Blackout'])u['u'+key]=uniform(0)
  u.uTint=uniform(srgb(tints[0]))
  u.uCodes=uniform(Array.from({length:10},()=>new T.Vector4(0,1,0,1)))
  const atlas=broadcastAtlas()
  u.uArt=uniform(atlas)
  u.uCrop=uniform(new T.Vector4(.5,.13,.103,1))
  const mats=[metal(u),screens(u,atlas),glows(u)]
  const sky=surround(u)
  const tower=assembleTower(mats)
  const concert=assemblePodium(mats), booth=assemblePodium(mats,true)
  const orbs=createOrbSet(renderer,u)
  const titles=lettering(u)
  const dust=motes(u), shaft=lightShaft(u,mobile)
  const lens=makeLens(renderer,u,width,height,mobile)
  scene.add(sky,tower,concert,booth,dust,shaft,orbs.set,titles.root)
  const spot=new T.DirectionalLight(0xfff5eb,2)
  spot.position.set(-2,4,3)
  const fill=new T.DirectionalLight(0x9ec5ff,.55);fill.position.set(3,2,1)
  const rim=new T.DirectionalLight(0xfbb545,1.1);rim.position.set(1.5,2,-2)
  const ambient=new T.HemisphereLight(0xe5edff,0x8d83a6,1.15)
  scene.add(spot,fill,rim,ambient)
  const handles=[], shadows=[]
  const greenroom=new T.Scene(),testCam=new T.PerspectiveCamera(53,16/9,.035,40)
  testCam.position.set(0,.84,3.4)
  greenroom.environment=scene.environment;greenroom.environmentIntensity=scene.environmentIntensity
  greenroom.add(spot.clone(),fill.clone(),rim.clone(),ambient.clone())
  function setActors(actors=[]) {
    for(const old of handles)scene.remove(old.root)
    for(const old of shadows) {scene.remove(old);disposeGraph(old)}
    handles.length=0;shadows.length=0
    broadcast(actors[0])
    for(const a of actors) {
      scene.add(a.root)
      handles.push(a)
      const size=(a.height||1.8)/1.8
      const shadow=footprint(1.6*size,.49*size,.91,a.info?.contacts,size)
      shadows.push(shadow);scene.add(shadow)
    }
  }
  function broadcast(actor) {
    const art=actor?.broadcast||actor?.artwork
    u.uArt.value=art?.full||atlas
    u.uPerformer.value=art?.full?1:0
    if(art?.full){
      const img=art.full.image
      u.uCrop.value.set(art.face[0],art.face[1],art.faceSize||.114,img.width/img.height)
    }
  }
  async function prepare(actors,valid){
    const textures=new Set()
    const remember=t=>{if(t?.isTexture&&t.image&&!t.isRenderTargetTexture)textures.add(t)}
    for(const actor of actors){
      remember(actor.broadcast?.full)
      remember(actor.artwork?.full)
      actor.root.traverse(node=>{
        if(!node.material)return
        for(const m of [].concat(node.material)){
          for(const property of Object.values(m))remember(property)
          if(m.uniforms)for(const uniform of Object.values(m.uniforms))remember(uniform?.value)
        }
      })
    }
    // Compile without putting the next cast in the live scene. Use the
    // actual stage lights and environment so Three selects the same variants.
    for(const actor of actors) {
      if(!valid())return
      await lens.prime(()=>renderer.compileAsync(actor.root,testCam,greenroom))
    }
    let since=performance.now()
    for(const texture of textures){
      if(!valid())return
      renderer.initTexture(texture)
      if(performance.now()-since>2.5){
        await new Promise(resolve=>requestAnimationFrame(resolve))
        since=performance.now()
      }
    }
    if(!valid())return
    // Some GPU backends specialize at the first actual draw even after
    // a successful compile. Resolve that pass on a tiny private target.
    const idle=actors.map(a=>a.root).filter(r=>!r.parent)
    if(!idle.length)return
    greenroom.add(...idle)
    try{lens.prime(()=>renderer.render(greenroom,testCam))}
    finally{greenroom.remove(...idle)}
  }
  function resize(w,h) {
    if(w!==width||h!==height) {
      width=w;height=h;camera.aspect=w/h
      renderer.setSize(w,h,false);lens.resize(w,h)
    }
  }
  function draw({mode='tower',t=0,delta=0,grades=defaultGrades,index=0,card={},exit=0,seed=1,world,leave=-1,cross=0,standalone=false}={}) {
    const onTower=mode==='tower'
    const code=onTower?0:gradeNum(card.grade)
    const peak=hit(card)
    const elapsed=t-peak
    // Relative time zero is the middle of a turn. Both cards use the same arc, with
    // identical pose, angular velocity, lighting and shutter at the handoff.
    const departing=leave>=0||exit>0
    const passing=!onTower&&(exit>0?index<9:index>0&&!standalone)
    const arc=passing?rotationAt(exit>0?(exit-1)*EXIT:t-cross):null
    const opening=onTower?0:firstTurn(t)
    const gradeSlots=rankScreens(grades)
    const forecast=gradeSlots[8]
    const cue=revealCue(code,elapsed)
    const stack=onTower?towerCue(t,forecast):null
    const angleIn=arc?(exit>0?1:arc.degrees/180-1):opening
    const angleOut=arc?(exit>0?arc.degrees/180:0):ease(.015,.986,exit)
    let orbit=PI*(1+angleIn+angleOut)
    const front=ease(.2,.877,angleIn)*(1-ease(.148,.811,angleOut))
    const fromCut=code===2&&departing&&t-Math.max(0,leave)>=SHOTS[0]
    const release=fromCut?1:ease(0,.39,exit)
    const pull=stack?.pull??1
    const power=onTower?1:1-front*Math.max((1-ease(-.011,.027,elapsed))*.851,release*(code===2?.43:.16))
    const dark=onTower?0:cue.mono*front
    const hold=onTower?0:front*(1-release)*cue.wash
    const burst=onTower?0:cue.burst*(1-release)*front
    // Defocus the outgoing edge briefly. The tower gets a short lateral
    // shutter but stays readable at the cut; it never has a focus stop.
    const blurred=onTower?stack.blur:cue.blur*front+1.87*bell(.084,.044,exit*EXIT)*ease(0,.042,exit)
    const motion=onTower?0:arc?arc.motion:(Math.sin(angleIn*PI)*(1-.64*ease(.266,.557,t))+Math.sin(angleOut*PI))
    const ride=onTower?0:front*(1-release)
    let distance=mix(mix(2.51,towerOrbit,pull),[4.68,4.58,4.39][code],front)
    let y=mix(-.138,[.071,.046,.126][code],front)
    let pitch=mix(stack?.pitch??.347,[.266,.298,.282][code],front)
    let fov=mix(mix(35,55.86,pull),[56.3,55.3,52.8][code],front)
    distance+=(passing?.174:.282)*motion-cue.punch*ride-(stack?.exposure??0)*.108
    pitch+=cue.nod*ride
    const settled=onTower?0:front*ease(.117,.731,elapsed)*(1-ease(0,.49,exit))
    distance+=settled*.029*Math.sin((t+.1)*.864+seed*.51)
    orbit+=settled*.021*Math.sin((t-.48)*.72)
    pitch+=passing?.005*motion:.023*motion

    const phase=exit>0?'exit':elapsed<0?'enter':'idle'
    camera.position.set(Math.sin(orbit)*distance,y,Math.cos(orbit)*distance+towerZ*.5)
    camera.rotation.set(pitch,orbit,0,'YXZ')
    camera.fov=fov
    const {shot,active,focus,cut}=placeActors(handles,shadows,{t,camera,front,orbit,exit,card,departing})
    broadcast(handles[Math.max(0,active)])
    camera.updateProjectionMatrix();camera.updateMatrixWorld()
    const clocks=[1.51,1.679,1.91,2.018,2.153,2.268,2.355,2.531,3.718,2.655]
    u.uCodes.value.forEach((c,i)=>{
      const last=i===8 && forecast===2
      const due=i===8&&!last?2.822:clocks[i]
      const dt=onTower?t-due:7
      const on=ease(-.059,.096,dt)
      const spark=last&&onTower?1.48*stack.exposure+.35*bell(3.88,.14,t):bell(.023,.075,dt)
      c.set(gradeSlots[i],on,spark,onTower?ease(.025+.058*i,.382+.062*i,t):1)
    })
    u.uTime.value=world??(onTower?t:t+5.25+index*3.45)
    u.uPower.value=power;u.uGrade.value=code
    u.uBlackout.value=ride*(cue.blackout??0)
    u.uHalo.value=ride*cue.halo*ease(-.04,.02,elapsed)
    u.uStage.value=hold;u.uDark.value=dark;u.uBurst.value=burst
    u.uChase.value=ease(1.286,1.621,t)
    u.uStreak.value=code===2?front*(bell(1.374,.093,t)+.47*bell(1.521,.05,t)):0
    u.uDisplay.value=front*cue.display*(1-release)
    u.uProp.value=!onTower&&card?.type==='item'?1:0
    u.uVariant.value=[3,4,5,1,2,0][card?.actors?.[0]?.variant]??0
    u.uOrbit.value=orbit;u.uSize.value=height
    u.uTint.value.copy(srgb(tints[code]))
    if(code===2)u.uTint.value.lerp(srgb(0xb3b7ff),.842*ease(.713,2.11,elapsed))
    u.uTint.value.lerp(backlight,1-front)
    u.uAspect.value=width/height;u.uFocal.value=.5/Math.tan(camera.fov*PI/360)
    u.uHorizon.value=.5-u.uFocal.value*Math.tan(pitch)-mix(-.011,.044,front)
    u.uBlur.value=blurred+.47*motion+cut
    u.uOrbitBlur.value=motion;u.uFocus.value=stack?.focus??focus
    u.uPortraitLight.value=!onTower&&handles.some(a=>a.framing&&a.root.visible)
      ? (1-ease(.14,.63,burst))*ease(-.18,.29,elapsed) : 0
    u.uHaze.value=onTower&&forecast===2?1-ease(.022,.781,t):0
    tower.visible=front<.94
    concert.visible=!onTower&&front>.02&&card.type!=='item'
    booth.visible=!onTower&&front>.02&&card.type==='item'
    shaft.visible=(concert.visible||booth.visible)&&shot==='wide'
    orbs.set.visible=booth.visible&&!handles.length
    if(orbs.set.visible)orbs.pose(card.actors?.[0]?.variant,t)
    const actorLight=mix(.42,1,power)*(elapsed<-.04?(code===2?.52:1):cue.key)
    spot.intensity=2*actorLight;fill.intensity=.55*actorLight
    ambient.intensity=1.15*actorLight;rim.intensity=1.17+burst*1.45
    rim.color.set(tints[code])
    for (const [i,a] of handles.entries()) {
      if(!a.root.visible)continue
      const start=(cross>0?[.591,.974,1.233]:[.41,.862,1.107])[i]??1.19
      const ghost=code===2?Math.max((1-ease(start+.179,start+.422,t))*(.925+.067*Math.sin(t*54.)),.41*(1-ease(1.484,1.646,t))):0
      const ghostColor=i===0?0x465bff:i===1?0x7645ff:0x3f82ff
      if(code===2&&t<start) {
        a.root.visible=false;shadows[i].visible=false
        continue
      }
      a.update({time:t,delta,posed:!!a.pose,grade:card.grade,phase,shot,active:active<0||active===i,zOrder:active===i?1.45:i===0?.65:0,camera,light:actorLight,ghost,ghostColor})
    }
    titles.update(onTower?-1:elapsed,code,card.type==='item',fromCut?1:exit,handles.length)
    lens.draw(scene,camera)
  }
  function dispose() {
    setActors([])
    disposeGraph(scene)
    env.dispose();atlas.dispose();lens.dispose();renderer.dispose()
  }
  const orbIcon=orbs.orbIcon
  return {resize,draw,setActors,dispose,orbIcon,prepare}
}
