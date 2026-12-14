import { Sound, exportMP4 } from '../../src/media/index.js'
import { prepareMixer } from '../../src/media/audio.js'

const wait = ms => new Promise(r => setTimeout(r, ms))
const check = (value, label) => { if (!value) throw new Error(label) }
const canvas = document.querySelector('canvas')
const g = canvas.getContext('2d', { alpha: false })
const rate = 48000

// Stereo sine-pair fixture, exact loop period, channels deliberately different.
function fixtureAudio() {
  const frames = rate / 4
  const data = new ArrayBuffer(44 + frames * 4)
  const raw = new DataView(data)
  const ascii = (i, text) => Array.from(text).forEach((ch, j) => raw.setUint8(i + j, ch.charCodeAt(0)))
  const u32 = (i, v) => raw.setUint32(i, v, true)
  const u16 = (i, v) => raw.setUint16(i, v, true)
  ascii(0, 'RIFF'); u32(4, data.byteLength - 8); ascii(8,'WAVEfmt '); u32(16,16)
  u16(20,1); u16(22,2); u32(24,rate); u32(28,4 * rate); u16(32,4); u16(34,16)
  ascii(36, 'data'); u32(40, frames * 4)
  for (let i = 0; i < frames; i++) {
    u16(44 + i * 4, 13500 * Math.sin(2 * Math.PI * 440 * i / rate))
    u16(46 + i * 4, 9000 * Math.sin(2 * Math.PI * 660 * i / rate))
  }
  return URL.createObjectURL(new Blob([data], {type:'audio/wav'}))
}
const src = fixtureAudio()
const audio = [
  { src, start: .25, duration: .3, fadeIn: .008, fadeOut: .08, loop: true, volume: .55, offset: .05 },
  { src, start: .4, duration: .05, volume: .2, offset: .15 },
  { src, start: 1, loop: true, volume: .28, fadeOut: .1 },
]
document.querySelector('button').onclick = () => {
  window.live = (async () => {
    const errors = []
    const sound = new Sound({ onError: err => errors.push(err.message) })
    const unlocked = await sound.unlock()
    check(unlocked && sound.ctx.state === 'running', 'unlock')
    const pending = sound.play({ src, start: .3 }, 'voice')
    sound.stop('voice')
    check(!(await pending.ready), 'cancel unprepared')
    await sound.prepare([src, src])
    const music = sound.play({ src, loop: true, fadeIn: .07 }, 'music')
    const impact = sound.play({ src, start: .02, duration: .08, fadeOut: .02 })
    check(await music.ready && await impact.ready, 'play')
    sound.setMuted(true); await wait(80); sound.setMuted(false)
    await wait(280)
    check(sound.items.size === 1 && sound.items.has(music), 'hold')
    sound.stop('music', .025)
    await wait(120)
    check(!sound.items.size && !errors.length, 'stop')
    sound.dispose()
    return 'ok'
  })()
}
function paint(t) {
  const { width:w, height:h } = canvas
  g.fillStyle = '#12213a'
  g.fillRect(0,0,w,h)
  g.fillStyle = '#83f9f4'
  g.fillRect((t * 1500) % w, h * .04, w / 10, h / 3)
  g.fillStyle = '#ff755c'
  g.beginPath()
  g.arc(w * (.45 + Math.sin(t * 2) * .31),h * .63,h * .15,0,2 * Math.PI)
  g.fill()
  g.fillStyle = 'white'
  g.font = 'bold 52px sans-serif'
  g.fillText(t.toFixed(3), 24, h - 25)
  return canvas
}
window.checks = async () => {
  const config = { width:640, height:360, fps:30, duration:1, render:paint, audio }
  canvas.width = config.width
  canvas.height = config.height
  const mixer = await prepareMixer(audio, 1.5)
  const all = mixer(0, 72000)
  for (let start = 0; start < 72000; start += 8192) {
    const size = Math.min(8192, 72000 - start)
    const chunk = mixer(start, size)
    for (let i = 0; i < size; i++) {
      check(all[start + i] === chunk[i], 'left channel discontinuity')
      check(all[72000 + start + i] === chunk[i + size], 'right channel discontinuity')
    }
  }
  check(all.slice(0,12000).every(v => !v) && all.slice(30000,48000).every(v => !v), 'silence')
  const errors = []
  for (const overrides of [
    {width:615}, {duration:0}, {audio:[{src:'data:audio/wav;base64,AAAA'}]},
    {render:async () => null}, {render:async () => { throw new Error('测试渲染异常') }},
  ]) {
    try { await exportMP4({ ...config, ...overrides }) } catch (err) { errors.push(err.message) }
  }
  check(errors.length === 5 && errors.every(msg => /[\u3400-\u9fff]/.test(msg)), 'localized errors')
  const controller = new AbortController()
  try {
    await exportMP4({ ...config, signal:controller.signal, onProgress(p) { if (p > .03) controller.abort() } })
    throw new Error('cancel failed')
  } catch (err) { check(err.name === 'AbortError', err.message) }
  const stalled = new AbortController()
  try {
    await exportMP4({
      ...config,
      signal: stalled.signal,
      render: () => {
        setTimeout(() => stalled.abort(), 30)
        return new Promise(() => {})
      },
    })
    throw new Error('cancel during async render failed')
  } catch (err) { check(err.name === 'AbortError', err.message) }
  return errors
}
window.run = async ({width, height, fps, duration, silent}) => {
  canvas.width = width
  canvas.height = height
  let n = 0
  let last = -1
  const begin = performance.now()
  // A one-frame white flash and a simultaneous sound near the end expose cumulative drift.
  const flash = Math.round((duration - .35) * fps)
  const cues = [
    ...audio.slice(0, 2),
    { ...audio[2], duration: flash / fps - 1.15 },
    { src, start: flash / fps, fadeIn: .004, fadeOut:.03, volume:.6 },
  ]
  const result = await exportMP4({
    width, height, fps, duration, audio: silent ? [] : cues,
    async render(t) {
      check(Math.abs(t - n / fps) < 1e-8, 'frame timing at ' + n)
      paint(t)
      if (n === flash) {
        g.fillStyle = '#fff'
        g.fillRect(0, 0, width, height)
      }
      n++
      return canvas
    },
    onProgress(p) {
      check(p >= last && p >= 0 && p <= 1, 'nonmonotonic progress')
      last = p
    },
  })
  check(last === 1 && n === Math.ceil(duration * fps - 1e-7), 'frame count')
  check(result.type === 'video/mp4' && result.size > 2000, 'mp4 stream')
  const url = URL.createObjectURL(result)
  const video = document.createElement('video')
  video.src = url
  video.muted = true
  await new Promise((resolve,reject) => {
    video.onloadeddata = resolve
    video.onerror = () => reject(new Error(video.error.message))
    video.load()
  })
  check(video.videoWidth === width && video.videoHeight === height, 'browser playback')
  const link = document.createElement('a')
  link.download = 'test.mp4'
  link.href = url
  document.body.append(link)
  link.click()
  link.remove()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return { size:result.size, frameCount:n, flash, elapsed: (performance.now() - begin) / 1000 }
}
