import { prepareMixer, aborted } from './audio.js'

export { Sound } from './audio.js'

export async function exportMP4(options) {
  const { width, height, fps, duration, signal, render, audio = [], onProgress } = options
  aborted(signal)
  if (![width, height].every(n => Number.isInteger(n) && n > 0 && n % 2 === 0))
    throw new Error('视频宽高必须是正偶数')
  if (!Number.isFinite(fps) || fps <= 0 || !Number.isFinite(duration) || duration <= 0)
    throw new Error('请设置有效的视频帧率和演出时长')
  if (typeof render !== 'function') throw new Error('画面尚未准备好，请稍后重试')
  const frames = Math.max(1, Math.ceil(fps * duration - 1e-7))
  onProgress?.(0)
  const [{ encode }, mixer] = await Promise.all([
    import('./mp4.js').catch(cause => {
      aborted(signal)
      throw new Error('未能载入视频模块，请刷新页面后重试', { cause })
    }),
    prepareMixer(audio ?? [], frames / fps, signal),
  ])
  aborted(signal)
  return encode({ ...options, mixer, frames })
}
