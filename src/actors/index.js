import { imageActor } from './image.js'
export { inspectImage } from './image.js'

export async function createActor(spec) {
  if (spec.kind === 'image') return imageActor(spec)
  if (spec.kind === 'model') return (await import('./model.js')).modelActor(spec)
  throw new Error('仅支持角色立绘或 GLB 模型。')
}

export async function inspectModel(spec) {
  const { previewModel } = await import('./preview.js')
  return previewModel(spec)
}
