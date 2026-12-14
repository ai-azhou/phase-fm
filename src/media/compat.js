import {
  BufferSource, EncodedPacket, EncodedPacketSink, Input, MP4,
} from 'mediabunny'
import library from 'h264-mp4-encoder/embuild/dist/h264-mp4-encoder.web.js?raw'
import workerCode from './h264-worker.js?raw'

// Keep only the current GOP in the fallback encoder's virtual filesystem.
// Timestamps are always derived from the original frame number, not segment length.
export async function softwareEncoder({ width, height, fps, signal, track }) {
  // A classic worker (including its WASM payload) works in a self-contained
  // file:// build. No importScripts, CDN, network request or eval is needed.
  const url = URL.createObjectURL(new Blob([library, '\n;\n', workerCode], { type: 'text/javascript' }))
  let worker
  try { worker = new Worker(url) }
  finally { URL.revokeObjectURL(url) }
  const canvas = document.createElement('canvas')
  canvas.width = width
  canvas.height = height
  const ctx = canvas.getContext('2d', { alpha: false, willReadFrequently: true })
  const period = Math.max(1, Math.round(fps * 2))
  let queued = 0
  function close() {
    worker.terminate()
    canvas.width = canvas.height = 1
  }
  function send(message, transfer = []) {
    if (signal?.aborted) return Promise.reject(new DOMException('已取消导出', 'AbortError'))
    return new Promise((resolve, reject) => {
      const cleanup = () => {
        clearTimeout(timer)
        signal?.removeEventListener('abort', abort)
        worker.onerror = worker.onmessage = null
      }
      const fail = error => { cleanup(); reject(error) }
      const abort = () => fail(new DOMException('已取消导出', 'AbortError'))
      const timer = setTimeout(() => fail(new Error('软件编码器响应超时，请重新尝试')), 30000)
      signal?.addEventListener('abort', abort, { once: true })
      worker.onerror = event => fail(new Error(event.message || '软件编码器启动失败'))
      worker.onmessage = ({ data }) => {
        cleanup()
        if (data?.error) reject(new Error(data.error))
        else resolve(data?.bytes)
      }
      try { worker.postMessage(message, transfer) } catch (err) { fail(err) }
    })
  }
  try {
    await send({
      settings: {
        width, height, frameRate: fps, groupOfPictures: period, speed: 6, quantizationParameter: 21,
      },
    })
  } catch (error) {
    close()
    throw error
  }
  return {
    close,
    async add(frame, index, last) {
      ctx.drawImage(frame, 0, 0, width, height)
      const pixels = ctx.getImageData(0, 0, width, height).data
      const flush = last || (index + 1) % period === 0
      const bytes = await send({ pixels, flush }, [pixels.buffer])
      if (!flush) return
      const input = new Input({ source: new BufferSource(bytes), formats: [MP4] })
      try {
        const video = await input.getPrimaryVideoTrack()
        if (!video) throw new Error('软件编码器未返回视频轨道')
        const decoderConfig = queued === 0 ? await video.getDecoderConfig() : null
        // minih264 sometimes omits stss. Inspect the actual H.264 slices so
        // seeking jumps to a decodable IDR instead of an inter-predicted frame.
        const stream = new EncodedPacketSink(video).packets(undefined, undefined, { verifyKeyPackets: true })
        for await (const packet of stream) {
          const sample = new EncodedPacket(packet.data, packet.type, queued / fps, 1 / fps)
          await track.add(sample, queued === 0 ? { decoderConfig } : undefined)
          queued++
        }
        if (queued !== index + 1) throw new Error('软件编码器返回的帧数不完整，请重试')
      } finally { input.dispose() }
    },
  }
}
