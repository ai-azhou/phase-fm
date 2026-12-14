import { LoadingManager } from 'three'
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js'
import { localAsset } from './common.js'

const embedded = /^data:(?:application\/(?:octet-stream|gltf-buffer)|image\/(?:png|jpe?g|webp|avif|ktx2|gif))?(?:;[^,]*)?,/i

function preflight(data) {
  const view = new DataView(data)
  if (view.byteLength < 20 || view.getUint32(0, true) !== 0x46546c67 || view.getUint32(4, true) !== 2) {
    throw new Error('请选择二进制 glTF 2.0 模型（.glb 或 .vrm）。')
  }
  const bytes = view.getUint32(12, true)
  if (view.getUint32(8, true) !== data.byteLength || view.getUint32(16, true) !== 0x4e4f534a || bytes + 20 > data.byteLength) {
    throw new Error('模型数据不完整，请检查文件。')
  }
  let manifest
  try { manifest = JSON.parse(new TextDecoder().decode(new Uint8Array(data, 20, bytes))) }
  catch { throw new Error('无法解析模型描述。') }
  if (manifest?.asset?.version !== '2.0') throw new Error('请导出 glTF 2.0 格式的 GLB。')
  // Fail before invoking GLTFLoader. It can otherwise render a missing texture as white.
  for (const record of [...(manifest.images || []), ...(manifest.buffers || [])]) {
    if (record.uri !== undefined && (typeof record.uri !== 'string' || !embedded.test(record.uri))) {
      throw new Error('模型引用了外部文件，请把纹理与网格全部嵌入 GLB 后重试。')
    }
    if (record.mimeType && /svg|html|xml/i.test(record.mimeType)) {
      throw new Error('请将模型的矢量贴图转为 PNG 或 WebP。')
    }
  }
  return manifest.extensionsUsed || []
}

export async function parseLocal(src) {
  const bytes = src instanceof ArrayBuffer ? src : await (await localAsset(src)).arrayBuffer()
  const extensions = preflight(bytes)
  const manager = new LoadingManager().setURLModifier(url => {
    if (url.startsWith('blob:') || embedded.test(url)) return url
    throw new Error('模型仅能读取内嵌资源。')
  })
  const loader = new GLTFLoader(manager)
  const warnings = []
  manager.onError = () => {
    if (!warnings.length) warnings.push('部分模型贴图无法读取，已保留可显示的材质。')
  }
  let disposeCodecs
  try {
    if (extensions.some(x => ['KHR_draco_mesh_compression', 'KHR_texture_basisu', 'EXT_meshopt_compression'].includes(x))) {
      const { configure } = await import('./codecs.js')
      disposeCodecs = configure(loader, extensions)
    }
    const gltf = await loader.parseAsync(bytes, '')
    return { gltf, warnings }
  } finally { disposeCodecs?.() }
}

export function disposeModel(scenes) {
  const geometries = new Set(), skeletons = new Set(), materials = new Set(), textures = new Set(), images = new Set()
  for (const scene of scenes) scene.traverse(node => {
    if (node.geometry) geometries.add(node.geometry)
    if (node.skeleton) skeletons.add(node.skeleton)
    if (Array.isArray(node.material)) node.material.forEach(m => materials.add(m))
    else if (node.material) materials.add(node.material)
  })
  for (const material of materials) {
    for (const value of Object.values(material)) if (value?.isTexture) textures.add(value)
    material.dispose()
  }
  for (const texture of textures) {
    images.add(texture.image)
    texture.dispose()
  }
  for (const img of images) img?.close?.()
  for (const geometry of geometries) geometry.dispose()
  for (const skeleton of skeletons) skeleton.dispose()
}
