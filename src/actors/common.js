import { MathUtils, Vector3 } from 'three'

export const clamp = MathUtils.clamp
export const radians = MathUtils.degToRad
export const positive = (n, fallback) => Number.isFinite(+n) && +n > 0 ? +n : fallback
export const targetHeight = spec => 1.8 * clamp(positive(spec.scale, 1), 0.7, 1.3)
export const targetYaw = spec => radians(Number.isFinite(+spec.yaw) ? +spec.yaw % 360 : 0)
export const centered = (x, y, z, angle) => new Vector3(x, y, z).applyAxisAngle(new Vector3(0, 1, 0), angle)

export function seed(text = '') {
  let n = 0
  for (const c of String(text)) n = (Math.imul(n, 31) + c.charCodeAt(0)) >>> 0
  return (n % 997) / 997
}

// Fixed absolute-time eyelid curves keep export and interactive playback alike.
export function blink(t) {
  const pulse = p => MathUtils.smoothstep(p, 0, .048) * (1 - MathUtils.smoothstep(p, .078, .165))
  const cycle = (t + 10.8) % 10.8
  return pulse(cycle - 1.19) + pulse(cycle - 4.68) + pulse(cycle - 4.96) + pulse(cycle - 8.56)
}

// Asset URLs come from same-origin packaged files or user-provided local blobs.
export function localURL(src) {
  const url = new URL(src, document.baseURI)
  if (url.protocol === 'data:' || (url.protocol === 'blob:' && (url.origin === location.origin || url.origin === 'null'))) return url.href
  if (url.origin === location.origin && ['http:', 'https:', 'file:'].includes(url.protocol)) return url.href
  throw new Error('仅能使用本地文件或随应用附带的资源。')
}

export async function localAsset(src) {
  if (src instanceof Blob) return src
  if (!src) throw new Error('请先选择角色文件。')
  const response = await fetch(localURL(src), { mode: 'same-origin', redirect: 'error' })
  if (!response.ok) throw new Error('角色文件读取失败（' + response.status + '）。')
  return response.blob()
}
