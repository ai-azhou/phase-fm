import {
  AudioSample, AudioSampleSource, EncodedVideoPacketSource, Mp4OutputFormat, Output,
  Quality, StreamTarget, VideoSample, VideoSampleSource, canEncodeAudio, canEncodeVideo,
} from 'mediabunny'
import { SAMPLE_RATE, aborted } from './audio.js'

// Stream encoded bytes into immutable blobs. Fast-start MP4 reserves space for its
// sample table, then patches the header once all packets have been written.
function movieStorage() {
  let parts = []
  let end = 0
  const writable = new WritableStream({
    write({ data, position }) {
      if (position === end) parts.push(new Blob([data]))
      else {
        if (position > end) throw new Error('视频数据写入不完整')
        const existing = new Blob(parts)
        parts = [existing.slice(0, position), new Blob([data]), existing.slice(position + data.byteLength)]
      }
      end = Math.max(end, position + data.byteLength)
    },
  })
  return {
    target: new StreamTarget(writable, { chunked: true, chunkSize: 2 * 1024 * 1024 }),
    file: () => new Blob(parts, { type: 'video/mp4' }),
  }
}

const audioQuality = new Quality({ bitrate: 192000 })
async function loadAAC() {
  // Native AAC pads the end by up to two packets on some systems. Prefer the same
  // AAC-LC encoder everywhere, with at most one partial packet of trailing silence.
  const native = await canEncodeAudio('aac', { numberOfChannels: 2, sampleRate: SAMPLE_RATE, quality: audioQuality })
  try {
    // i32.const 0 / i8x16.splat: the bundled AAC worker requires WebAssembly SIMD.
    const simd = new Uint8Array([0,97,115,109,1,0,0,0,1,5,1,96,0,1,123,3,2,1,0,10,8,1,6,0,65,0,253,15,11])
    if (typeof Worker === 'undefined' || !WebAssembly.validate(simd)) throw new Error('SIMD')
    const { registerAacEncoder } = await import('@mediabunny/aac-encoder')
    registerAacEncoder()
  } catch (cause) {
    if (!native) throw new Error('设备不支持 AAC 声音编码，请升级浏览器或关闭声音', { cause })
  }
}

async function writeAudio(track, mixer, first, count) {
  const sample = new AudioSample({
    format: 'f32-planar',
    sampleRate: SAMPLE_RATE,
    numberOfChannels: 2,
    timestamp: first / SAMPLE_RATE,
    data: mixer(first, count),
  })
  try { await track.add(sample) } finally { sample.close() }
}

function exportError(error, phase) {
  if (error?.name === 'AbortError') return error
  if (error?.name === 'SecurityError')
    return new Error('无法读取画面，请使用本机图片、模型和声音文件', { cause: error })
  if (phase === 'render' && /[\u3400-\u9fff]/.test(error?.message)) return error
  const messages = {
    render: '画面渲染失败，请检查角色素材后重试',
    audio: '无法编码声音，请更换音频或关闭声音后重试',
    video: '本机无法完成视频编码，请释放内存或换用新版浏览器重试',
    file: 'MP4 保存失败，请释放设备空间后重试',
  }
  return new Error(messages[phase], { cause: error })
}

// Browsers can suspend a pending video seek when the page goes into the
// background. Cancellation should still release the encoder immediately.
function pendingFrame(frame, signal) {
  if (!signal || !frame?.then) return frame
  return new Promise((resolve, reject) => {
    const abort = () => reject(new DOMException('已取消导出', 'AbortError'))
    if (signal.aborted) abort()
    else signal.addEventListener('abort', abort, { once: true })
    Promise.resolve(frame).then(resolve, reject)
      .finally(() => signal.removeEventListener('abort', abort))
  })
}

async function writeMovie(options, quality, software, progress) {
  const { fps, width, height, frames, render, signal, mixer } = options
  const store = movieStorage()
  const output = new Output({
    format: new Mp4OutputFormat({ fastStart: 'reserve' }), target: store.target,
  })
  const totalSamples = Math.round(frames * SAMPLE_RATE / fps)
  const video = software
    ? new EncodedVideoPacketSource('avc')
    : new VideoSampleSource({ codec: 'avc', quality, keyFrameInterval: 2, latencyMode: 'quality' })
  output.addVideoTrack(video, { frameRate: fps, maximumPacketCount: frames + 1 })
  const audio = mixer ? new AudioSampleSource({ codec: 'aac', quality: audioQuality }) : null
  if (audio) output.addAudioTrack(audio, { maximumPacketCount: Math.ceil(totalSamples / 1024) + 16 })
  let worker = null
  let phase = 'video'
  let completed = 0
  try {
    aborted(signal)
    if (software) {
      const { softwareEncoder } = await import('./compat.js')
      worker = await softwareEncoder({ width, height, fps, signal, track: video })
    }
    await output.start()
    let nextSample = 0
    let lastTick = performance.now()
    for (let index = 0; index < frames; index++) {
      aborted(signal)
      const time = index / fps
      phase = 'render'
      const canvas = await pendingFrame(render(time), signal)
      aborted(signal)
      if (!canvas || canvas.width !== width || canvas.height !== height)
        throw new Error('请提供 ' + width + ' × ' + height + ' 的画面后重试')
      phase = 'video'
      if (worker) {
        await worker.add(canvas, index, index === frames - 1)
      } else {
        const sample = new VideoSample(canvas, { timestamp: time, duration: 1 / fps })
        try { await video.add(sample) } finally { sample.close() }
      }
      completed = index + 1
      phase = 'audio'
      if (audio) {
        // Keep audio next to its matching video packets, even if rendering stalls.
        const until = Math.min(totalSamples, Math.round(completed * SAMPLE_RATE / fps))
        while (nextSample < until) {
          const count = Math.min(8192, totalSamples - nextSample)
          await writeAudio(audio, mixer, nextSample, count)
          nextSample += count
        }
      }
      if (performance.now() - lastTick > 70 || completed === frames) {
        progress(.02 + .96 * completed / frames)
        // Canvas-only render callbacks can otherwise monopolize the microtask queue.
        await new Promise(resolve => setTimeout(resolve, 0))
        lastTick = performance.now()
      }
    }
    aborted(signal)
    phase = 'file'
    await output.finalize()
    aborted(signal)
    const file = store.file()
    if (!file.size) throw new Error('导出文件为空')
    return file
  } catch (cause) {
    if (output.state === 'started') await output.cancel().catch(() => {})
    aborted(signal)
    const error = exportError(cause, phase)
    if (error.name !== 'AbortError' && completed < Math.min(frames, 24) &&
        (phase === 'video' || phase === 'audio') && cause?.name !== 'SecurityError')
      error.retryStage = phase
    throw error
  } finally {
    worker?.close()
  }
}

export async function encode(options) {
  const { width, height, fps, onProgress, signal, mixer } = options
  const bitrate = Math.round(Math.min(24000000, Math.max(2500000, width * height * fps * .23)))
  const quality = new Quality({ bitrate })
  let software = !await canEncodeVideo('avc', { width, height, frameRate: fps, quality })
  if (mixer) await loadAAC()
  let done = 0
  const progress = value => {
    if (value > done) {
      done = value
      onProgress?.(value)
    }
  }
  progress(.02)
  for (;;) {
    aborted(signal)
    try {
      const file = await writeMovie(options, quality, software, progress)
      progress(1)
      return file
    } catch (error) {
      // Some devices advertise an encoder that fails when the first frames arrive.
      if (error.retryStage === 'video' && !software) software = true
      else throw error
    }
  }
}
