import {hit} from '../core/timing.js'
import { Box3, Color, Group, Vector3 } from 'three'
import { centered, clamp, seed, targetHeight, targetYaw } from './common.js'
import { parseLocal, disposeModel } from './loader.js'
import { hologram, hologramUniforms, setHologram } from './hologram.js'
import { animateModel } from './rig.js'
import { performerShader } from './performer.js'

const accent = { B: new Color(0x70bfff), A: new Color(0xec79ff), S: new Color(0xffba66) }
const up = new Vector3(0, 1, 0)
const white = new Color(0xffffff)

function prepare(scene,performer) {
  const fmLight = { value: 1 }, stageInk = new Set()
  const materials = new Set(), emissive = [], unlit = []
  const rim = { value: new Color() }, ghostU = hologramUniforms()
  let meshCount = 0
  scene.traverse(object => {
    if (object.isLight || object.isCamera) object.visible = false
    if (!object.isMesh && !object.isPoints && !object.isLine) return
    meshCount++
    object.castShadow = !object.isPoints
    object.receiveShadow = false
    // A bind-pose bounding sphere can lie outside a close-up even when the face is on screen.
    if (object.isSkinnedMesh || object.morphTargetInfluences) object.frustumCulled = false
    for (const mat of [].concat(object.material || [])) {
      materials.add(mat)
      if (performer && (mat.name === 'FM Eyes' || (mat.name === 'FM Wardrobe' &&
        object.geometry?.getAttribute('_fm_shade')))) stageInk.add(mat)
    }
  })
  if (!meshCount) throw new Error('模型中没有可显示的网格。')
  for (const material of materials) {
    if (material.map) material.map.anisotropy = 4
    if (material.emissive) emissive.push([material, material.emissiveIntensity])
    if (material.isMeshBasicMaterial) {
      unlit.push([material, material.color.clone()])
      material.onBeforeCompile = shader => {
        Object.assign(shader.uniforms, ghostU)
        shader.vertexShader = 'varying vec3 phaseView;\n' + shader.vertexShader.replace(
          '#include <project_vertex>', '#include <project_vertex>\nphaseView = mvPosition.xyz;'
        )
        shader.fragmentShader = hologram + 'varying vec3 phaseView;\n' + shader.fragmentShader.replace(
          '#include <opaque_fragment>',
          `vec3 planeNormal = normalize(cross(dFdx(phaseView), dFdy(phaseView)));
           float edge = pow(1. - clamp(abs(dot(normalize(phaseView), planeNormal)), 0., 1.), 2.1);
           outgoingLight = phaseScan(outgoingLight, edge, phaseView.xy);
           #include <opaque_fragment>`
        )
      }
      material.customProgramCacheKey = () => 'phase-unlit-1'
    }
    if (!material.isMeshStandardMaterial) continue
    material.onBeforeCompile = shader => {
      shader.uniforms.phaseRim = rim
      Object.assign(shader.uniforms, ghostU)
      if (stageInk.has(material)) {
        performerShader(shader,fmLight,material.name==='FM Wardrobe',performer)
        shader.fragmentShader=hologram+shader.fragmentShader
        return
      }
      shader.fragmentShader = hologram + 'uniform vec3 phaseRim;\n' + shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        `float silhouette = pow(1. - clamp(dot(normalize(vViewPosition), normal), 0., 1.), 3.2);
         outgoingLight += phaseRim * silhouette * (.62 + .38 * max(0., normal.x));
         outgoingLight = phaseScan(outgoingLight, silhouette, -vViewPosition.xy);
         #include <opaque_fragment>`
      )
    }
    material.customProgramCacheKey = () => stageInk.has(material) ? 'phase-ink-2-'+performer+'-'+material.name : 'phase-rim-1'
  }
  return (t, grade, light, ghost, ghostColor) => {
    fmLight.value=light
    setHologram(ghostU, t, ghost, ghostColor)
    const pulse = Math.exp(-Math.pow((t - (hit({grade}))) * 5, 2))
    rim.value.copy(accent[grade] || accent.A).lerp(white, .16)
      .multiplyScalar(.095 + .08 * (1 - light) + .28 * pulse)
    for (const [mat, k] of emissive) mat.emissiveIntensity = k * (.52 + .48 * light + .3 * pulse)
    for (const [mat, color] of unlit) mat.color.copy(color).multiplyScalar(.19 + .81 * light)
  }
}

function pointInModel(node, frame, destination = new Vector3()) {
  destination.set(0, 0, 0)
  for (let n = node; n && n !== frame; n = n.parent) {
    if (n.matrixAutoUpdate) n.updateMatrix()
    destination.applyMatrix4(n.matrix)
  }
  return destination
}

// Project the lowest vertices once, in model space. The two contact patches
// follow the foot joints afterwards, even during a user's own animation.
function floorContacts(scene,feet,frame,anchor,h,scale,yaw){
  const v=new Vector3(),out=[],points=[[],[]]
  const initial=feet.map(node=>pointInModel(node,frame)).sort((l,r)=>l.x-r.x)
  const mid=initial.length===2?(initial[0].x+initial[1].x)*.5:anchor.x
  // scene and display still have their unnormalised world transforms here.
  scene.traverseVisible(m=>{
    if(!m.isMesh||m.isInstancedMesh||!m.geometry.attributes.position)return
    const count=m.geometry.attributes.position.count
    const step=Math.max(1,Math.floor(count/12500))
    for(let j=0;j<count;j+=step){
      m.getVertexPosition(j,v).applyMatrix4(m.matrixWorld)
      if(v.y-anchor.y>=.048*h||v.y<anchor.y-.003*h)continue
      points[+(v.x>mid)].push(v.x,v.z)
    }
  })
  const measure=points.map((flat,i)=>{
    const target=initial[i]
    const joint=target&&feet.find(f=>pointInModel(f,frame).distanceToSquared(target)<1e-10)
    let x=0,z=0,spread=h*.06
    if(flat.length>=6){
      let x0=Infinity,x1=-Infinity,z0=Infinity,z1=-Infinity
      for(let j=0;j<flat.length;j+=2){
        const a=flat[j],b=flat[j+1]
        x0=Math.min(x0,a);x1=Math.max(x1,a);z0=Math.min(z0,b);z1=Math.max(z1,b)
      }
      x=(x0+x1)*.5;z=(z0+z1)*.5
      spread=clamp((x1-x0)*.55,h*.031,h*.112)
    }else if(target){
      x=target.x;z=target.z
    }else return null
    out.push([0,spread*scale,1,0])
    return {x,z,joint,target}
  })
  if(measure.some(p=>!p))return null
  const local=new Vector3()
  function track(angle){
    for(let i=0;i<2;i++){
      const {x,z,joint,target}=measure[i]
      if(joint)pointInModel(joint,frame,local).sub(target)
      else local.set(0,0,0)
      local.x+=x+frame.position.x
      local.z+=z+frame.position.z
      local.y+=anchor.y+frame.position.y
      local.multiplyScalar(scale).applyAxisAngle(up,angle)
      out[i][0]=local.x;out[i][3]=local.z
      out[i][2]=clamp(1-Math.max(0,local.y-.015)*5.4,.08,1)
    }
  }
  track(yaw)
  return {out,track}
}

function faceLandmark(nodes, bounds, frame, center, h, object) {
  const p = n => pointInModel(n, frame)
  const { head, leftEye, rightEye } = nodes
  const eye = leftEye || rightEye
  let point, size
  if (!object && eye) {
    point = p(eye)
    if (leftEye && rightEye) {
      const b = p(rightEye)
      const spacing = point.distanceTo(b)
      size = spacing * (spacing / h > .066 ? 2.05 : 2.55)
      point.lerp(b, .5)
    }
    point.y -= h * .012
  } else if (!object && head) {
    point = p(head)
    point.y += Math.min((bounds.max.y - point.y) * .29, h * .052)
    size = (bounds.max.y - p(head).y) * .87
  } else {
    point = new Vector3(center.x, bounds.min.y + h * (object ? .5 : .882), center.z + (object ? 0 : .048 * h))
  }
  return { point, size: object ? h * .5 : clamp(size || .127 * h, .088 * h, .215 * h) }
}

export async function modelActor(spec) {
  const { gltf, warnings } = await parseLocal(spec.src)
  const root = new Group(), display = new Group(), frame = new Group()
  root.name = spec.id || 'Model'
  root.add(display)
  display.add(frame)
  frame.add(gltf.scene)
  let animation, disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    animation?.dispose()
    root.removeFromParent()
    disposeModel(gltf.scenes)
    frame.clear()
    root.clear()
  }

  try {
    const character = gltf.asset?.extras?.phasePerformer
    const lightModel = prepare(gltf.scene,['aya','rix'].includes(character) ? character : null)
    animation = animateModel(gltf, spec)
    animation.tick(0, 0, true)
    root.updateMatrixWorld(true)
    const bounds = new Box3().setFromObject(gltf.scene, true)
    const extent = bounds.getSize(new Vector3())
    const h = extent.y
    if (![extent.x, h, extent.z].every(Number.isFinite) || h < 1e-9) throw new Error('模型尺寸无效，请检查几何体和骨骼。')
    const { nodes, rigged, reverse } = animation.rig
    // Bind-space cue points on the two studio outfits are children of the
    // physical monitors and sample pad. A user's own file needs no markers.
    const cueNode = gltf.scene.getObjectByName('FM_Equipment')
    const framing = cueNode && ['aya','rix'].includes(character)
      ? { character, cue: new Vector3() } : null
    const center = bounds.getCenter(new Vector3())
    const origin = nodes.hips ? pointInModel(nodes.hips, frame) : center.clone()
    if (rigged) {
      center.x = origin.x
      center.z = origin.z
    }
    const height = targetHeight(spec)
    const scale = height / h
    const yaw = targetYaw(spec) + (reverse ? Math.PI : 0)
    display.scale.setScalar(scale)
    display.rotation.y = yaw
    const anchor = new Vector3(center.x, bounds.min.y, center.z)
    frame.position.copy(anchor).negate()
    const landmark = faceLandmark(nodes, bounds, frame, center, h, spec.object)
    const face = landmark.point.sub(anchor).multiplyScalar(scale).applyAxisAngle(up, yaw)
    const faceSize = landmark.size * scale
    const feet = [nodes.leftFoot, nodes.rightFoot].filter(Boolean)
    const minFoot = () => feet.length ? Math.min(...feet.map(n => pointInModel(n, frame, scratch).y)) : 0
    const scratch = new Vector3(), initialFeet = minFoot()
    const floor=spec.object?null:floorContacts(gltf.scene,feet,frame,anchor,h,scale,yaw)
    const restFace=face.clone()
    const drift = d => Math.sign(d) * Math.max(0, Math.abs(d) - h * .03)
    const offset = seed(spec.id) * 6.28
    if (!rigged && !animation.animations.length && !spec.object) warnings.push('未识别到人形骨骼或内置动作，保留模型原始姿势。')
    if (spec.animation && !['auto', 'still', 'pose', ...animation.animations].includes(spec.animation)) {
      warnings.push('找不到指定动作，已使用自动选择。')
    }
    const info = {
      animations: animation.animations, rigged, warnings, contacts:floor?.out,
      width: extent.x * scale, depth: extent.z * scale,
      center: centered((bounds.min.x + bounds.max.x) * scale / 2 - anchor.x * scale, height / 2,
        (bounds.min.z + bounds.max.z) * scale / 2 - anchor.z * scale, yaw).toArray()
    }

    function pose({time=0,grade='A',phase,active=true,animation:choice}={}){
      if (disposed) return
      const impact = hit({grade})
      const entry = phase === 'exit' ? 0 : Math.exp(-Math.pow((time - impact + .27) * 2.8, 2))
      animation.tick(time, entry, active, choice)
      const idle = animation.mode === 'pose' && !spec.object
      display.rotation.y = yaw + (idle ? Math.sin(time * .92 + offset) * .042 + entry * .19 : 0)
      if (nodes.hips) {
        // Keep a walking clip on its mark. Preserve vertical motion and airborne jumps.
        const hip = pointInModel(nodes.hips, frame, scratch)
        frame.position.x = -anchor.x - drift(hip.x - origin.x)
        frame.position.z = -anchor.z - drift(hip.z - origin.z)
        frame.position.y = -anchor.y - Math.min(0, minFoot() - initialFeet)
      }
      if (framing) {
        pointInModel(cueNode, frame, framing.cue)
          .add(frame.position).multiplyScalar(scale).applyAxisAngle(up, display.rotation.y)
      }
      floor?.track(display.rotation.y)
      if(rigged&&!spec.object) {
        const eye=faceLandmark(nodes,bounds,frame,center,h,false).point
        eye.add(frame.position).multiplyScalar(scale).applyAxisAngle(up,display.rotation.y)
        // Offset the framing only enough to keep the eyes in focus. Preserve
        // head movement relative to the camera instead of locking it in place.
        face.copy(eye).sub(restFace).clampLength(0,.27*height).multiplyScalar(.69).add(restFace)
      }
    }
    function update(opts={}) {
      if(disposed)return
      if(!opts.posed)pose(opts)
      const {time=0,grade='A',light=1,ghost,ghostColor}=opts
      lightModel(time, grade, clamp(light, 0, 1.4), ghost, ghostColor)
    }
    update()
    return {
      root, height, face, faceSize, flat: false, info, framing, pose, update, dispose,
      setAnimation: (name, duration = .25) => animation.select(name, duration)
    }
  } catch (error) {
    dispose()
    throw error
  }
}
