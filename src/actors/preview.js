import {
  DirectionalLight, HemisphereLight, PerspectiveCamera, PMREMGenerator, Scene,
  SRGBColorSpace, Vector3, WebGLRenderer
} from 'three'
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js'
import { modelActor } from './model.js'

export async function previewModel(spec) {
  const actor = await modelActor(spec)
  let renderer, environment, pmrem, room
  try {
    const scene = new Scene()
    renderer = new WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: true })
    renderer.outputColorSpace = SRGBColorSpace
    renderer.setSize(768, 768, false)
    renderer.setClearColor(0x000000, 0)
    room = new RoomEnvironment()
    pmrem = new PMREMGenerator(renderer)
    environment = pmrem.fromScene(room)
    scene.environment = environment.texture
    scene.environmentIntensity = .5
    scene.add(new HemisphereLight(0xe5efff, 0x8a7c9d, 1.4), actor.root)
    for (const [color, power, x, y, z] of [[0xfff6ec, 2.2, -2, 4, 3], [0xb3d9ff, .75, 3, 1, 2], [0xd18fff, 2, 1, 2, -2]]) {
      const lamp = new DirectionalLight(color, power)
      lamp.position.set(x, y, z)
      scene.add(lamp)
    }
    const camera = new PerspectiveCamera(27, 1, .01, 200)
    const { height, faceSize, face, info } = actor
    const full = spec.object || (!info.rigged && Math.max(info.width, info.depth) > height * .9)
    const target = full ? new Vector3(...info.center) : face.clone()
    if (!full) target.y = Math.min(face.y - faceSize * .59, height - height * .188)
    const stagePortrait = !full && actor.framing
    if (stagePortrait) {
      target.y = face.y - .031 * height
      target.x += height * (actor.framing.character === 'aya' ? -.016 : .013)
    }
    const extent = full ? Math.max(info.width, info.depth, height) * 1.1
      : stagePortrait ? height * .272 : Math.max(height * .48, faceSize * 3.24)
    const distance = extent * .5 / Math.tan(camera.fov * Math.PI / 360) + (full ? info.depth * .5 : .08)
    camera.position.copy(target)
    camera.position.z += distance
    camera.lookAt(target)
    actor.update({ time: 0, grade: 'B', shot: 'face', active: true, light: 1, camera })
    renderer.render(scene, camera)
    const preview = document.createElement('canvas')
    preview.width = preview.height = 384
    const ctx = preview.getContext('2d')
    ctx.imageSmoothingQuality = 'high'
    ctx.drawImage(renderer.domElement, 0, 0, 384, 384)
    const thumbnail = await new Promise((resolve, reject) => preview.toBlob(blob => {
      if (blob) resolve(blob)
      else reject(new Error('无法生成角色缩略图。'))
    }, 'image/webp', .94))
    return { ...actor.info, thumbnail }
  } finally {
    actor.dispose()
    environment?.dispose()
    room?.dispose()
    pmrem?.dispose()
    renderer?.dispose()
    renderer?.forceContextLoss()
  }
}
