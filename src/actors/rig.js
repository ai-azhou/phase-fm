import { AnimationMixer, Euler, MathUtils, Quaternion, Vector3 } from 'three'
import { blink, seed } from './common.js'

const normalize = value => String(value || '')
  .toLowerCase().replace(/[^a-z0-9]/g, '')
  .replace(/^(?:armature|skeleton|rig)?(?:mixamorig\d*|jbip|bip0*1|bip|def|org|rigify|armature|skeleton|rig(?!ht))/, '')

const aliases = new Map()
const alias = (slot, names) => names.forEach(name => aliases.set(normalize(name), slot))
for (const [slot, names] of Object.entries({
  hips: ['hips', 'pelvis', 'rootcenter'],
  spine: ['spine', 'spine0', 'spine01', 'waist'],
  chest: ['chest', 'spine1', 'spine02', 'upperbody'],
  upperChest: ['upperchest', 'spine2', 'spine3', 'spine03', 'spine04'],
  neck: ['neck', 'neck1', 'neck01'],
  head: ['head', 'head1', 'head01']
})) alias(slot, names.flatMap(name => [name, 'c' + name]))
for (const side of ['left', 'right']) {
  for (const [slot, names] of Object.entries({
    Shoulder: ['shoulder', 'clavicle', 'collar'],
    UpperArm: ['arm', 'upperarm', 'uparm'],
    LowerArm: ['forearm', 'lowerarm', 'elbow'],
    Hand: ['hand', 'wrist'],
    Eye: ['eye', 'eyeball'],
    UpperLeg: ['upleg', 'upperleg', 'thigh'],
    LowerLeg: ['leg', 'lowerleg', 'shin', 'calf', 'knee'],
    Foot: ['foot', 'ankle']
  })) alias(side + slot, names.flatMap(name => [side + name, side[0] + name, name + side, name + side[0]]))
}

function identify(gltf) {
  const json = gltf.parser.json
  const vrm0 = json.extensions?.VRM
  const vrm1 = json.extensions?.VRMC_vrm
  const named = new Map()
  for (const x of vrm0?.humanoid?.humanBones || []) named.set(x.node, x.bone)
  for (const [bone, x] of Object.entries(vrm1?.humanoid?.humanBones || {})) named.set(x.node, bone)
  const links = gltf.parser.associations
  const nodes = {}, weights = {}, eyelids = [], shapes = []
  const blinkRefs = new Map()
  for (const bind of vrm1?.expressions?.preset?.blink?.morphTargetBinds || []) {
    blinkRefs.set('node:' + bind.node, [bind.index, bind.weight ?? 1])
  }
  for (const group of vrm0?.blendShapeMaster?.blendShapeGroups || []) {
    if (group.presetName !== 'blink') continue
    for (const bind of group.binds || []) blinkRefs.set('mesh:' + bind.mesh, [bind.index, (bind.weight ?? 100) / 100])
  }
  gltf.scene.traverse(node => {
    const a = links.get(node) || {}
    const canonical = named.get(a.nodes)
    const name = normalize(node.userData.name || node.name)
    const slot = canonical || aliases.get(name)
    if (slot && (canonical || node.isBone || (!node.isMesh && !node.isLight && !node.isCamera))) {
      const confidence = canonical ? 3 : node.isBone ? 2 : 1
      if (!nodes[slot] || confidence > weights[slot]) {
        nodes[slot] = node
        weights[slot] = confidence
      }
    }
    if (node.morphTargetInfluences && node.morphTargetDictionary) {
      shapes.push(node)
      const match = blinkRefs.get('node:' + a.nodes) || blinkRefs.get('mesh:' + a.meshes)
      if (match && match[0] < node.morphTargetInfluences.length) eyelids.push([node, ...match])
      else {
        const entries = Object.entries(node.morphTargetDictionary)
        const both = entries.find(([name]) => /^(?:fcl|eye)?(?:eye)?(?:blink|eyesclosed|closeeyes)$/i.test(normalize(name)) || name === 'まばたき')
        if (both) eyelids.push([node, both[1], 1])
        else for (const [name, i] of entries) {
          if (/(?:blink|eyeclose|closeeye)/.test(normalize(name)) && !/(?:happy|sad|look|brow)/.test(normalize(name))) eyelids.push([node, i, 1])
        }
      }
    }
  })
  const rigged = !!(nodes.head && (nodes.chest || nodes.spine || nodes.neck || nodes.hips))
  return { nodes, rigged, eyelids, shapes, reverse: !!vrm0 && !vrm1 }
}

// Poses are defined in model space, then transformed through each joint's bind frame.
// This works with upright VRM joints as well as pre-rotated Mixamo/Blender armatures.
function poseController(rig, spec) {
  const rotation = new Quaternion(), angles = new Euler(), axis = new Vector3(), target = new Vector3()
  const offset = seed(spec.id) * 6.28
  const parts = {}, { nodes } = rig
  for (const [name, node] of Object.entries(nodes)) {
    const parent = new Quaternion()
    node.parent?.getWorldQuaternion(parent)
    parts[name] = { node, parent, inverse: parent.clone().invert(), base: node.quaternion.clone() }
  }
  const restArms = new Set()
  for (const [side, sign] of [['left', 1], ['right', -1]]) {
    const upper = nodes[side + 'UpperArm'], lower = nodes[side + 'LowerArm'], hand = nodes[side + 'Hand']
    if (!upper || !lower || !hand) continue
    const a = upper.getWorldPosition(new Vector3()), b = lower.getWorldPosition(new Vector3()), c = hand.getWorldPosition(new Vector3())
    const up = b.clone().sub(a).normalize(), fore = c.clone().sub(b).normalize()
    // Lower obvious straight T and A poses. Preserve hand-to-ear and other authored gestures.
    if (Math.abs(up.x) < .56 || up.y < -.74 || up.y > .36 || up.dot(fore) < .76) continue
    const part = parts[side + 'UpperArm']
    axis.copy(up).applyQuaternion(part.inverse)
    target.set(Math.sign(up.x) * .22, -.97, rig.reverse ? -.1 : .1).normalize().applyQuaternion(part.inverse)
    part.base.premultiply(rotation.setFromUnitVectors(axis, target))
    restArms.add(sign)
  }
  function turn(name, x, y, z) {
    const b = parts[name]
    if (!b) return
    rotation.setFromEuler(angles.set(rig.reverse ? -x : x, y, rig.reverse ? -z : z))
    b.node.quaternion.copy(b.inverse).multiply(rotation).multiply(b.parent).multiply(b.base)
  }
  const chest = nodes.upperChest ? 'upperChest' : 'chest'
  const sin = Math.sin
  return function pose(t, entry, active) {
    const f = t + offset
    const breathe = sin(1.96 * f), beat = sin(3.92 * f + .3)
    const glance = sin(f * .94) * .82 + sin(f * 2.03 + .36) * .18
    const tilt = sin(f * 1.37 - .5)
    const attention = active ? 1 : .6
    const sway = .042 * glance + entry * .18
    if (rig.rigged) {
      turn('spine', -.012 * breathe + .016 * entry, sway * .51, .018 * tilt)
      turn(chest, -.018 * breathe, .42 * sway, -.022 * tilt - .036 * entry)
      turn('neck', .023 * beat + .035 * entry, .064 * glance * attention, .016 * breathe)
      turn('head', .04 * sin(2.32 * f + .64) - .08 * entry, .108 * glance * attention - .26 * entry, -.05 * tilt + .07 * entry)
      for (const [side, sign] of [['left', 1], ['right', -1]]) {
        const drop = restArms.has(sign)
        const raise = (drop && sign === 1 ? .105 * (.5 + .5 * sin(f * 1.3)) : 0) + .1 * entry
        turn(side + 'Shoulder', 0, .012 * sign * beat, sign * (.015 * breathe + .16 * raise))
        turn(side + 'UpperArm', .036 * sin(f * 1.82 + sign) - raise, sign * .022 * tilt, sign * (.027 * breathe + .54 * raise))
        turn(side + 'LowerArm', (drop ? -.24 : 0) + .04 * sin(f * 1.92 + sign) - .75 * raise, 0, -.027 * tilt)
        turn(side + 'Hand', .046 * beat, .08 * sin(f * 1.4 + sign), .036 * glance)
        turn(side + 'Eye', .015 * beat, -.066 * glance + .02 * Math.tanh(6 * sin(1.61 * f)), 0)
      }
    }
    for (const [node, i, weight] of rig.eyelids) node.morphTargetInfluences[i] = blink(f) * weight
  }
}

function freeze(nodes) {
  return nodes.map(node => ({
    node, p: node.position.clone(), q: node.quaternion.clone(), s: node.scale.clone(),
    weights: node.morphTargetInfluences?.slice()
  }))
}

function restore(state, blend = 0) {
  for (const { node, p, q, s, weights } of state) {
    if (blend === 0) {
      node.position.copy(p)
      node.quaternion.copy(q)
      node.scale.copy(s)
    } else {
      node.position.lerp(p, 1 - blend)
      node.quaternion.slerp(q, 1 - blend)
      node.scale.lerp(s, 1 - blend)
    }
    if (weights) for (let i = 0; i < weights.length; i++) {
      node.morphTargetInfluences[i] = MathUtils.lerp(weights[i], node.morphTargetInfluences[i], blend)
    }
  }
}

export function animateModel(gltf, spec) {
  const scene = gltf.scene
  scene.updateMatrixWorld(true)
  const rig = identify(gltf)
  const clips = new Map()
  for (const clip of gltf.animations || []) {
    if (!clip.tracks.length || !Number.isFinite(clip.duration)) continue
    let base = clip.name?.trim() || '动作 ' + (clips.size + 1), name = base, suffix = 2
    while (clips.has(name) || ['still', 'pose', 'auto'].includes(name)) name = base + ' (' + suffix++ + ')'
    clips.set(name, clip)
  }
  const animations = [...clips.keys()]
  const autoClip = animations.find(name => /idle|stand|breath|待机|待機|静止|静立/i.test(name)) ||
    animations.find(name => !/^(?:[ta][-_ ]?pose|bind|rest)/i.test(name)) || animations[0]
  const procedural = poseController(rig, spec)
  const mixer = new AnimationMixer(scene)
  const nodes = []
  scene.traverse(node => nodes.push(node))
  const bind = freeze(nodes)
  let mode = '', action, transition, lastTime = 0
  function select(request, duration = .25, at = lastTime) {
    const name = ['pose', 'still'].includes(request) || clips.has(request) ? request : autoClip || (spec.object ? 'still' : 'pose')
    if (name === mode) return
    transition = mode && duration > 0 ? { pose: freeze(nodes), start: at, duration } : null
    mixer.stopAllAction()
    restore(bind)
    mode = name
    action = null
    if (clips.has(name)) {
      action = mixer.clipAction(clips.get(name)).reset().play()
      action.paused = true
    }
  }
  select(spec.animation, 0)
  function tick(t, entry, active, requested) {
    if (requested !== undefined) select(requested, .25, t)
    if (transition) restore(transition.next || bind)
    if (action) {
      const duration = action.getClip().duration
      action.time = duration > 0 ? ((t % duration) + duration) % duration : 0
      mixer.update(0)
    } else if (mode === 'pose') procedural(t, entry, active)
    if (transition) {
      const amount = MathUtils.smoothstep(t - transition.start, 0, transition.duration)
      if (amount >= 1 || t < transition.start) transition = null
      else {
        transition.next = freeze(nodes)
        restore(transition.pose, amount)
      }
    }
    lastTime = t
  }
  return {
    rig, tick, select, animations,
    get mode() { return mode },
    dispose() { mixer.stopAllAction(); mixer.uncacheRoot(scene) }
  }
}
