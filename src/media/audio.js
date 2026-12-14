// The live scheduler and the offline mixer share one timing contract. Times are seconds.
// The offline path produces small planar PCM blocks, never a clip-length render buffer.
export const SAMPLE_RATE = 48000

export function aborted(signal) {
  if (signal?.aborted) throw new DOMException('已取消导出', 'AbortError')
}

const positive = value => Number.isFinite(value) ? Math.max(0, value) : 0
const volume = value => value == null ? 1 : Math.min(1, positive(value))

function localURL(src) {
  if (!src || typeof src !== 'string') throw new Error('请先选择声音文件')
  let url
  try { url = new URL(src, document.baseURI) } catch { throw new Error('请导入有效的音频文件') }
  if (url.protocol !== 'blob:' && url.protocol !== 'data:' && url.origin !== location.origin)
    throw new Error('请导入本机音频文件')
  return url
}

// AudioBuffer from decodeAudioData has already been resampled to the context rate.
class AudioBank {
  buffers = new Map()
  bytes = 0
  constructor(budget = 64 * 1024 * 1024) {
    this.budget = budget
  }
  async load(src, signal) {
    aborted(signal)
    const hit = this.buffers.get(src)
    if (hit) {
      this.buffers.delete(src)
      this.buffers.set(src, hit)
      return hit.promise
    }
    const entry = { promise: this.decode(src, signal), size: 0 }
    this.buffers.set(src, entry)
    try {
      const audio = await entry.promise
      if (this.buffers.get(src) === entry) {
        entry.size = audio.length * audio.numberOfChannels * 4
        this.bytes += entry.size
        // Keep the newest clip even if it is large, without pinning every previously
        // imported voice file for the whole editing session.
        for (const [key, item] of this.buffers) {
          if (this.bytes <= this.budget) break
          if (item === entry || !item.size) continue
          this.buffers.delete(key)
          this.bytes -= item.size
        }
      }
      return audio
    } catch (error) {
      this.buffers.delete(src)
      throw error
    }
  }
  async decode(src, signal) {
    const url = localURL(src)
    const label = url.protocol === 'blob:' || url.protocol === 'data:' ? '导入的音频' : url.pathname.split('/').pop()
    let bytes
    try {
      const res = await fetch(url, { signal, mode: 'same-origin' })
      if (!res.ok) throw new Error(String(res.status))
      bytes = await res.arrayBuffer()
    } catch (error) {
      aborted(signal)
      throw new Error('无法读取“' + label + '”，请重新选择音频或刷新页面', { cause: error })
    }
    aborted(signal)
    try {
      this.decoder ??= new OfflineAudioContext(2, 1, SAMPLE_RATE)
      const result = await this.decoder.decodeAudioData(bytes)
      aborted(signal)
      return result
    } catch (error) {
      aborted(signal)
      throw new Error('无法解码“' + label + '”，请使用可播放的 WAV、MP3 或 M4A 文件', { cause: error })
    }
  }
  clear() {
    this.buffers.clear()
    this.bytes = 0
    this.decoder = null
  }
}

function timing(track, audio, end = Infinity) {
  const loop = Boolean(track.loop)
  const start = positive(track.start)
  const rawOffset = positive(track.offset)
  const offset = loop ? rawOffset % audio.duration : Math.min(rawOffset, audio.duration)
  const available = loop ? Infinity : audio.duration - offset
  const length = Math.min(available, track.duration == null ? Infinity : positive(track.duration), Math.max(0, end - start))
  let attack = positive(track.fadeIn)
  let release = positive(track.fadeOut)
  if (attack + release > length) {
    const ratio = length / (attack + release)
    attack *= ratio
    release *= ratio
  }
  return { loop, start, offset, length, attack, release, level: volume(track.volume) }
}

// Transparent at normal levels; round off peaks when a voice, sting and music coincide.
function limit(x) {
  const a = Math.abs(x)
  return a <= .84 ? x : Math.sign(x) * (.84 + .14 * Math.tanh((a - .84) / .14))
}

export async function prepareMixer(tracks, duration, signal) {
  const bank = new AudioBank(Infinity)
  const samples = time => Math.round(time * SAMPLE_RATE)
  const layers = []
  for (const track of tracks) {
    aborted(signal)
    if (!volume(track.volume) || track.duration === 0 || track.start >= duration) continue
    const audio = await bank.load(track.src, signal)
    const t = timing(track, audio, duration)
    if (!t.length) continue
    const left = audio.getChannelData(0)
    layers.push({
      left,
      right: audio.numberOfChannels >= 2 ? audio.getChannelData(1) : left,
      begin: samples(t.start),
      end: samples(t.start + t.length),
      offset: samples(t.offset),
      attack: samples(t.attack),
      release: samples(t.release),
      gain: t.level,
      loop: t.loop,
    })
  }
  bank.clear()
  if (!layers.length) return null
  return (first, count) => {
    const pcm = new Float32Array(count * 2)
    for (const layer of layers) {
      const from = Math.max(first, layer.begin)
      const until = Math.min(first + count, layer.end)
      if (from >= until) continue
      const { left, right, attack, release } = layer
      let pos = from - layer.begin + layer.offset
      if (layer.loop) pos %= left.length
      for (let i = from; i < until; i++) {
        if (pos >= left.length) {
          if (!layer.loop) break
          pos = 0
        }
        let gain = layer.gain
        if (i - layer.begin < attack) gain *= (i - layer.begin) / attack
        if (layer.end - i < release) gain *= (layer.end - i) / release
        pcm[i - first] += left[pos] * gain
        pcm[count + i - first] += right[pos] * gain
        pos++
      }
    }
    for (let i = 0; i < pcm.length; i++) pcm[i] = limit(pcm[i])
    return pcm
  }
}

export class Sound {
  constructor({ onError } = {}) {
    this.onError = onError
    this.bank = new AudioBank()
    this.items = new Set()
    this.muted = false
    this.disposed = false
    this.ctx = null
  }
  unlock() {
    if (this.disposed) return Promise.resolve(false)
    try {
      if (!this.ctx) {
        const ctx = this.ctx = new AudioContext({ sampleRate: SAMPLE_RATE, latencyHint: 'interactive' })
        const bus = this.bus = ctx.createGain()
        const shaper = ctx.createWaveShaper()
        const master = this.master = ctx.createGain()
        bus.gain.value = .25
        shaper.curve = Float32Array.from({ length: 8193 }, (_, i) => limit(4 * (i / 4096 - 1)))
        master.gain.value = this.muted ? 0 : 1
        bus.connect(shaper).connect(master).connect(ctx.destination)
        // Start an inaudible sample during the initial touch on mobile.
        const silent = ctx.createBufferSource()
        silent.buffer = ctx.createBuffer(1, 1, ctx.sampleRate)
        silent.connect(bus)
        silent.onended = () => silent.disconnect()
        silent.start()
      }
      if (this.ctx.state === 'running') return Promise.resolve(true)
      return this.ctx.resume().then(() => true, error => this.report(error))
    } catch (error) { return Promise.resolve(this.report(error)) }
  }
  report(error) {
    if (!this.disposed) this.onError?.(error)
    return false
  }
  async prepare(urls) {
    const unique = [...new Set(urls.filter(Boolean))]
    for (let i = 0; !this.disposed && i < unique.length; i += 4) {
      await Promise.all(unique.slice(i, i + 4).map(src => this.bank.load(src)))
    }
  }
  setMuted(muted) {
    this.muted = Boolean(muted)
    if (this.master) this.master.gain.setTargetAtTime(this.muted ? 0 : 1, this.ctx.currentTime, .008)
  }
  play(track, group = 'sfx') {
    if (this.disposed || !track?.src || !volume(track.volume) || track.duration === 0) return
    if (!this.ctx || this.ctx.state !== 'running') void this.unlock()
    const ctx = this.ctx
    if (!ctx) return
    const start = ctx.currentTime + positive(track.start)
    const item = { group, start }
    this.items.add(item)
    const finish = () => {
      item.node?.disconnect()
      item.envelope?.disconnect()
      item.control?.disconnect()
      this.items.delete(item)
    }
    item.stop = (fade = .035) => {
      if (item.stopped) return
      item.stopped = true
      if (!item.node) { finish(); return }
      const now = ctx.currentTime
      const release = start > now ? 0 : positive(fade)
      item.control.gain.setValueAtTime(1, now)
      item.control.gain.linearRampToValueAtTime(0, now + release)
      item.node.stop(now + release)
    }
    item.ready = this.bank.load(track.src).then(buffer => {
      if (item.stopped || this.disposed) return false
      const { offset, length, attack, release, level, loop } = timing(track, buffer)
      const now = Math.max(ctx.currentTime, start)
      const elapsed = now - start
      if (elapsed >= length) { finish(); return false }
      const node = item.node = ctx.createBufferSource()
      node.buffer = buffer
      node.loop = loop
      const envelope = item.envelope = ctx.createGain()
      const ctrl = item.control = ctx.createGain()
      const g = envelope.gain
      // A late decode starts at the intended playhead instead of delaying the next cue.
      let gain = level
      if (elapsed < attack) gain *= elapsed / attack
      if (length - elapsed < release) gain *= (length - elapsed) / release
      g.setValueAtTime(gain, now)
      if (attack > elapsed) g.linearRampToValueAtTime(level, start + attack)
      if (Number.isFinite(length) && release) {
        if (elapsed < length - release) g.setValueAtTime(level, start + length - release)
        g.linearRampToValueAtTime(0, start + length)
      }
      node.connect(envelope).connect(ctrl).connect(this.bus)
      node.onended = finish
      node.start(now, loop ? (offset + elapsed) % buffer.duration : offset + elapsed)
      if (Number.isFinite(length)) node.stop(start + length)
      return true
    }).catch(error => {
      finish()
      return item.stopped ? false : this.report(error)
    })
    return item
  }
  stop(group, fadeSeconds = .035) {
    for (const item of this.items) if (group == null || group === item.group) item.stop(fadeSeconds)
  }
  dispose() {
    if (this.disposed) return
    this.disposed = true
    this.stop(undefined, 0)
    this.items.clear()
    this.bank.clear()
    this.ctx?.close().catch(() => {})
    this.master = this.bus = this.ctx = null
  }
}
