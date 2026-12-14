import {PI,TAU,V,ease,mix,bell} from './core.js'
import {hit,SHOTS} from '../core/timing.js'

const clamp=(v,a,b)=>Math.min(b,Math.max(a,v))
export function propScale(h,width,depth,scale=1){
  const sweep=Math.hypot(width,depth)
  const fit=Math.min(.991/Math.max(.03,h),1.512/Math.max(.03,sweep))
  const requested=clamp(Number(scale)||1,.7,1.3)
  // The object floats at y=1.384 between the console and the lamp. Prevent
  // the rear corner from sweeping through equipment at the largest setting.
  return Math.min(fit*requested,1.198/Math.max(.03,h),1.691/Math.max(.03,sweep))
}
export function placeActors(actors,shadows,options) {
  const {t,camera,front,orbit,exit,card,departing}=options
  const item=card.type==='item', special=card.grade==='S'&&!item
  const count=actors.length
  // A portrait is a separate camera. Cut directly to the wide on release,
  // before moving the stage, so a near plane never flies through a character.
  const local=Math.max(0,t-SHOTS[0])
  const part=special&&!departing&&t>=SHOTS[0]?Math.floor(local/5)%4:-1
  const accessory=count===1&&part===0
  const shot=part<0?'wide':accessory?'accessory':['detail','face','mid','full'][part]
  const progress=(local%5)/5
  const active=part===0&&count>1?1:part===1&&count>2?2:0
  const closeup=part===0||part===1
  const dolly=.77*progress+.23*ease(0,1,progress)-.5
  const hemi=part===0?1:-1
  let yaw=closeup?hemi*(.198+dolly*.165):part===2?-.122+dolly*.135:part===3?.119-.032*dolly:0
  if(count===1&&part===0) yaw+=.145
  if(part===1)yaw-=.108
  const wideYaw=orbit-TAU
  const clock=hit(card)
  for (const [i,a] of actors.entries()) {
    const root=a.root,primary=i===0
    // Isolate the featured soloist. A raised arm on a neighbouring 3D
    // performer can enter the extreme foreground of a side close-up.
    root.visible=front>.045&&(!closeup||active===i||front<.88)
    shadows[i].visible=root.visible&&!item
    if(!root.visible)continue
    if(a.pose) {
      a.pose({time:t,grade:card.grade,phase:exit>0?'exit':t<clock?'enter':'idle',active:!closeup||active===i})
      shadows[i].userData.sync?.()
    }
    const enter=1-ease(.546+.079*i,clock-.221+.065*i,t)
    const spread=count===2?.579:.747
    const direction=i===1?-1:1
    const sx=count===2?(i===0?.437:-.509):primary?0:direction*spread
    const size=primary?1:count===2?.943:.815
    const h=a.height||1.8
    const width=a.info?.width||h, depth=a.info?.depth||0
    // Width and depth count too: a horizontal imported object must stay inside
    // the booth during its rotation, not just when viewed exactly from the front.
    // Use the horizontal bounding circle for every yaw, including the
    // spin-in. Apply the requested multiplier *after* normalization.
    const fit=propScale(h,width,depth,card.actors?.[i]?.scale)
    const scale=item?fit:Math.min(size,(count===1?2.67:primary?1.83:1.27)/Math.max(.03,width))
    root.scale.setScalar(scale)
    root.position.set(item?0:sx+(primary?-.08:.22*direction)*enter,item?.923+.023*Math.sin(2.05*t):.000,primary?.081:-.127)
    if(count===2&&!item)root.position.z=primary?.036:-.071
    const follow=part<0?wideYaw:yaw
    let spin=a.flat?follow*(closeup?.942:.672):0
    if(!a.flat&&item)spin=(1-ease(.421,1.32,t))*3.47+.148*Math.sin(t*.89)
    if(!a.flat&&!item)spin+=direction*(primary?-.177:.321)*enter
    root.rotation.set(0,spin,0)
    if(item){
      const middle=a.info?.center||[0,h*.5,0]
      const rotated=V(...middle).multiplyScalar(scale).applyEuler(root.rotation)
      root.position.set(0,1.384+.024*Math.sin(2.05*t),.027).sub(rotated)
    }
    shadows[i].position.set(root.position.x,.002,root.position.z)
    shadows[i].scale.setScalar(scale)
    shadows[i].rotation.z=spin
  }
  if(!count||part<0||front<.88)return {shot:'wide',active:-1,focus:.286,cut:0}
  const subject=actors[active], root=subject.root
  root.updateMatrixWorld(true)
  const face=(subject.face?.clone()||V(0,subject.height*.9,0)).applyMatrix4(root.matrixWorld)
  const height=subject.height*root.scale.y
  const allHeight=Math.max(...actors.map(a=>a.height*a.root.scale.y))
  const allWidth=2*Math.max(...actors.map(a=>Math.abs(a.root.position.x)+.51*(a.info?.width||.67)*a.root.scale.y))
  const wholeFrame=Math.max(allHeight,allWidth/(camera.aspect*1.087))
  const facial=clamp((subject.faceSize||.202)*root.scale.y,.112,.374)
  const target=face.clone()
  let fov=28,span=.417,tilt=.044,roll=0
  const framing=subject.framing
  if(accessory && framing){
    // The handset is animated at the wrist. Track its true world position,
    // with a deliberately slow drift towards the necklace at the cut.
    const cue=framing.cue.clone().applyMatrix4(root.matrixWorld)
    const glide=ease(-.11,1.1,progress)
    target.copy(cue)
    if(framing.character==='aya'){
      target.x+=height*mix(.026,-.005,glide)
      target.y+=height*mix(-.013,-.006,glide)
      span=height*mix(.156,.132,glide)
      yaw=mix(.725,.292,glide)
      roll=mix(-.089,-.015,glide)
      tilt=mix(.041,-.052,glide)
      fov=26.6
    }else{
      target.lerp(face,.012+.324*glide)
      target.x+=height*mix(-.012,.017,glide)
      target.y+=height*.002
      span=height*mix(.145,.238,glide)
      yaw=mix(-.361,.09,glide)
      roll=mix(.069,-.048,glide)
      tilt=mix(.153,.026,glide)
      fov=27.3
    }
  }else if(accessory){
    // Solo only. Start on the collar and equipment and track up along
    // the shoulder. Save the eyes for the cut that follows.
    const rise=ease(-.12,1.12,progress)
    const unit=clamp(facial,.091*height,.151*height)
    const shoulder=subject.flat?unit:Math.max(.137*height,unit)
    const key=card.actors?.[0]?.ownPortrait ? null : card.actors?.[0]?.eyelids
    const marks={
      bobo:[-.748,1.163,.166,1.04,1.38],
      aya:[-.88,.98,.11,.726,1.42],
      rix:[-1.26,-.23,-.64,.13,1.61],
      jin:[-.90,1.04,.23,.75,1.59]
    }[key]
    if(marks && subject.artwork?.portrait){
      // Real world-space positions relative to each earcup. A lateral move
      // changes the background angle before cutting back to the eye line.
      target.x+=facial*mix(marks[0],marks[2],rise)
      target.y-=facial*mix(marks[1],marks[3],rise)
      span=facial*(marks[4]-.12*rise)
    }else{
      span=Math.max(subject.flat?.237*height:.328*height,shoulder*(2.12-.09*rise))
      target.y-=shoulder*(1.14-.45*rise)
      target.y=clamp(target.y,height*.45,height*.852)
      target.x=mix(face.x,root.position.x,.32)+shoulder*mix(-.61,.187,rise)
    }
    tilt=-.074+.049*rise
    roll=mix(-.135,-.04,rise)
    fov=31.5
  }else if(closeup) {
    // Frame from the actual face anchor of the user-supplied art, not the centre
    // of its canvas. The close ups glide a few degrees within a five-second shot.
    span=clamp(facial*(subject.flat?(part===0?2.029:2.251):(part===0?2.32:2.59)),.301,.843)*(1-.041*dolly)
    target.y-=span*(subject.flat?(part===0?.046:.073):(part===0?.081:.069))
    target.x+=span*(part===0?.016:.055)+.009*dolly
    tilt=part===0?.017+.017*dolly:.112-.035*dolly
    roll=part===0?-.018-.018*dolly:.058+.012*dolly
    fov=part===0?28:31
    if(card.actors?.[active]?.cel==='bobo' && !card.actors[active].ownPortrait && subject.artwork?.portrait){
      // Broad, low-set eyes and an oversized collar. Keep the bottom edge
      // of the portrait just outside the frame throughout the push-in.
      const step=ease(-.13,1.12,progress)
      span=facial*mix(1.96,1.768,step)
      target.y=face.y-span*.132
      target.x=face.x+span*mix(.049,-.048,step)
      tilt=mix(.043,-.032,step)
      roll=mix(.059,-.021,step)
    }
    if(framing){
      // Match the look direction without pinning both pupils to the same
      // pixel. The camera moves in the opposite direction to the insert.
      const beat=ease(-.32,1.32,progress)
      if(framing.character==='aya'){
        yaw=mix(.079,-.096,beat)
        span*=mix(.97,.869,beat)
        tilt=mix(.041,-.012,beat)
        roll=mix(.026,.048,beat)
        target.x+=height*mix(.007,-.013,beat)
      }else{
        yaw=part===0?mix(.006,-.096,beat):mix(-.103,.019,beat)
        span*=part===0?mix(1.051,.97,beat):mix(1.025,.942,beat)
        target.x+=height*mix(.002,.026,beat)
        tilt=mix(-.014,.025,beat)
        roll=mix(.055,.067,beat)
      }
    }
  } else if (part===2) {
    fov=38
    span=Math.max(height*(.619+.024*dolly),allHeight*.581)
    target.x=face.x*.43+(subject.flat?.043*height:0)
    target.y=Math.max(height,allHeight*.995)*(.701-.012*dolly)
    tilt=-.11+.021*dolly
  } else {
    fov=42
    span=wholeFrame*((actors.every(a=>a.flat)?1.172:1.247)-.016*dolly)
    target.set(0,allHeight*.467,.036)
    tilt=-.153-.008*dolly
  }
  const d=span/(2*Math.tan(fov*PI/360))
  const eye=target.clone().add(V(Math.sin(yaw)*Math.cos(tilt),Math.sin(tilt),Math.cos(yaw)*Math.cos(tilt)).multiplyScalar(d))
  camera.position.copy(eye)
  camera.lookAt(target);camera.rotateZ(roll)
  camera.fov=fov
  const focus=closeup?1.74:part===2?.89:.39
  const cut=.26*bell(.009,.036,progress*5)
  return {shot,active:closeup?active:-1,focus,cut}
}
