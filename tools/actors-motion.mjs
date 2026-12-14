import * as T from 'three'
import { V, Q, add, mix, sub } from './actors-build.mjs'

const { sin, cos, PI, exp } = Math
const TAU = 2 * PI
const smooth = (t,a,b) => T.MathUtils.smoothstep(t,a,b)
const hold = (t,a,b,c,d) => smooth(t,a,b) * (1-smooth(t,c,d))
const rotateAround = (p,origin,quaternion) => V(p).sub(V(origin)).applyQuaternion(quaternion).add(V(origin)).toArray()

// Analytic two-link inverse kinematics. The grounded heel and the fingers
// touching the earcup stay locked while hips, shoulders and head move.
function limb(a,b,c,goal,pole) {
  const start=V(a), pivot=V(b), end=V(c), aim=V(goal)
  const upper=pivot.distanceTo(start), lower=end.distanceTo(pivot)
  const length=T.MathUtils.clamp(start.distanceTo(aim),Math.abs(upper-lower)+.0001,upper+lower-.0001)
  const axis=aim.clone().sub(start).normalize()
  const effector=axis.clone().multiplyScalar(length).add(start)
  const side=V(pole).sub(start)
  side.addScaledVector(axis,-side.dot(axis)).normalize()
  const projection=(upper**2-lower**2+length**2)/(2*length)
  const radius=Math.sqrt(Math.max(0,upper**2-projection**2))
  const mid=start.clone().addScaledVector(axis,projection).addScaledVector(side,radius)
  const worldA=new T.Quaternion().setFromUnitVectors(pivot.clone().sub(start).normalize(),mid.clone().sub(start).normalize())
  const worldB=new T.Quaternion().setFromUnitVectors(end.clone().sub(pivot).normalize(),effector.sub(mid).normalize())
  return [worldA,worldA.clone().invert().multiply(worldB),worldB.clone().invert()]
}

export function animate(model) {
  const p = name => model.bones[name].point
  const modes = [
    ['Idle · 待机', 4.8, 30],
    ['Pulse · 律动', 3.2, 30],
    ['Cue · 监听', 5.6, 30]
  ]
  for (let index=0;index<modes.length;index++) {
    const [name, length, fps] = modes[index]
    const dance=index===1, listen=index===2
    model.clip(name,length,fps,(f,t)=>{
      const u=f*TAU, step=(dance?4:listen?3:2)*u, beat=step*2
      const tap=.5-.5*cos(beat), sway=sin(step), breathe=sin(u*2)
      const check=listen?hold(f,.065,.21,.68,.9):0
      const punch=dance?hold(f,.035,.18,.39,.55)+hold(f,.59,.68,.81,.985):0
      const greet=listen?hold(f,.27,.44,.77,.94):0
      const look=sin(u)*(dance?1.3:1)+check*.7
      const lean=dance?sin(step)*1.8:sin(u+.4)
      const bounce=dance?tap*42:listen?tap*7+check*17:(.5-.5*cos(2*u))*9+tap*3.5
      const shift=[(dance?23:10)*sin(step)-check*16,-bounce,(dance?11:4)*sin(2*step)]
      const tracks={
        'Hips.translation':shift,
        Spine: [1.1*breathe+1.6*check+1.6*tap, 3.7*look, 1.6*lean+2.1*check],
        Spine1: [.7*breathe+1.2*check, 2.8*look, .85*lean],
        Spine2: [1.55*tap+.75*check, 2.4*look+1.5*sway, -1.18*lean],
        Neck: [1.7+1.2*breathe+2*tap, -3.6*look, -1.2*lean],
        Head: [
          .9 + (dance?8.6:2.3)*sin(beat-.41)+4.3*check-2.7*greet,
          3.8*sin(u*2+.21) - 8.1*look - 4*check + 2.5*greet,
          2.8*cos(u) + 2.3*lean + 8.4*check - 2.6*greet
        ],
        LeftArm: [-4+2.8*cos(step)-14*punch-11*greet, 2*sin(u)-7*punch+2*greet, 4.5+3.3*sway+14*greet+4*punch],
        LeftForeArm: [
          -3.7+4.9*sin(beat+.16)-punch*(69+13*sin(step))-greet*(106+4*sin(beat)),
          -3-6*sway-17*punch+7*greet,
          2*cos(step+.41)+6*greet-7*punch
        ],
        LeftHand: [8*sin(step-.4)+punch*18-greet*31, 8*cos(u)-21*punch-17*greet, 4.5*sway+greet*(5+14*sin(beat))],
        Player: [2.35*sin(beat-.72), 2.1*sin(step-.28), 1.9*cos(step-.41)],
        Cable: [1.25*sin(beat-.5), 1.3*sin(u*2), (dance?3:1.6)*cos(step-.93)],
        Tail: [6*sin(beat-1.2)-5*tap, 8*cos(step), (dance?13:5)*sin(step-1.1)],
        LeftCord: [3*sin(beat-.9), 2*cos(step+.5), 3.1*sin(step-.8)],
        RightCord: [2.6*sin(beat-1.3), 2*cos(step+.2), 3.4*sin(step-.94)]
      }
      for(const [s,prefix] of [[1,'Left'],[-1,'Right']]){
        const upper=prefix+'UpLeg', lower=prefix+'Leg', foot=prefix+'Foot'
        const goal=sub(p(foot),shift)
        const pole=add(p(lower),[s*(3+7*tap),0,13])
        const [thigh,calf,ankle]=limb(p(upper),p(lower),p(foot),goal,pole)
        tracks[upper]=thigh
        tracks[lower]=calf
        tracks[foot]=ankle
      }
      const head=Q(tracks.Head), neck=Q(tracks.Neck)
      let wrist=rotateAround(p('RightHand'),p('Head'),head)
      wrist=rotateAround(wrist,p('Neck'),neck)
      wrist=add(wrist,[-4*sin(beat)-8*check, 4*check, 4*sin(step)])
      const [upper,lower,palm]=limb(p('RightArm'),p('RightForeArm'),p('RightHand'),wrist,add(p('RightForeArm'),[0,4*sway,16*sin(step+.22)]))
      tracks.RightArm=upper
      tracks.RightForeArm=lower
      tracks.RightHand=palm.multiply(neck).multiply(head).multiply(Q([3*sin(beat-.4),0,1.4*sin(u)]))
      const eyelids=hold(t,.94,1.01,1.055,1.19)+hold(t,length-.95,length-.88,length-.82,length-.72)
      const wink=listen?hold(f,.464,.486,.547,.58):0
      for(const [s,prefix] of [[1,'Left'],[-1,'Right']]){
        const blink=Math.max(eyelids,s>0?wink:0)
        const flash=exp(-(((f-(s>0?.32:.35))/.042)**2))
        tracks[prefix+'Eye.scale']=[1+.12*blink,Math.max(.095,1-.905*blink+.026*sin(beat)),1]
        tracks[prefix+'Eye.translation']=[4.5*sin(u*2+.31)+1.3*cos(beat), 2.1*cos(step-.5),0]
        tracks[prefix+'Ear']=[-1.25*sin(beat)+flash*3.4,2.1*s*cos(step),-s*(1.2*sin(step-.58)+flash*7.3+check*2)]
        for(const [i,finger] of ['Pinky','Ring','Middle','Index'].entries()){
          const flex=s>0 ? -10*punch+greet*(i<2?20:16) : -4*check
          tracks[prefix+'Hand'+finger+'1']=[2.6*sin(beat-i*.21)+flex, .8*cos(step), (1.5-i)*(greet*6+sin(u))]
        }
      }
      for(let i=0;i<7;i++){
        const height=.43+.47*(1+sin(beat*2+i*1.75))+.23*(1+cos(beat+i*.7))
        tracks['Meter'+i+'.scale']=[1,height*(dance?1.18:1),1]
      }
      return tracks
    })
  }
}
