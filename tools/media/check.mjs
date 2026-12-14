// node tools/media/check.mjs [--build | --file] [--long] [--fallback]
import { build, createServer, preview } from 'vite'
import { chromium } from 'playwright'
import { execFileSync } from 'node:child_process'
import { fileURLToPath, pathToFileURL } from 'node:url'
import assert from 'node:assert/strict'
import fs from 'node:fs/promises'
import path from 'node:path'

const dir = fileURLToPath(new URL('../../tests/media/', import.meta.url))
const standalone = process.argv.includes('--file')
const production = standalone || process.argv.includes('--build')
const fallback = process.argv.includes('--fallback')
const long = process.argv.includes('--long')
const settings = {
  root: dir,
  configFile:false, cacheDir: path.join(dir, '.vite'), base:'./', publicDir:false, logLevel:'error',
  server:{ host:'127.0.0.1', port:5382, fs:{allow:[path.resolve(dir, '../..')]} },
  preview:{ host:'127.0.0.1', port:5382 },
  build:{
    outDir:path.join(dir, '.build'), emptyOutDir:true,
    rollupOptions:{output:{ inlineDynamicImports:standalone }},
  },
  optimizeDeps:{ include:['mediabunny','@mediabunny/aac-encoder'] },
}
if (production) await build(settings)
const server = standalone ? null : production ? await preview(settings) : await createServer(settings)
if (!production) await server.listen()
let entry = server?.resolvedUrls.local[0]
if (standalone) {
  const out = settings.build.outDir
  const html = await fs.readFile(path.join(out, 'index.html'), 'utf8')
  const tag = html.match(/<script[^>]*src="([^"]+)"[^>]*><\/script>/)
  const js = await fs.readFile(path.resolve(out, tag[1]), 'utf8')
  const single = html.replace(tag[0], () => '<script type="module">' + js.replace(/<\/script/gi, '<\\/script') + '</script>')
  const file = path.join(out, 'single.html')
  await fs.writeFile(file,single)
  entry = pathToFileURL(file).href
}
let browser
try {
  browser = await chromium.launch({ channel:'chrome', headless:true })
  const page = await browser.newPage({ acceptDownloads:true })
  const failures = []
  page.on('console', msg => { if (msg.type() !== 'debug') console.log(msg.type(), msg.text().slice(0, 600)) })
  page.on('pageerror', error => { failures.push(error); console.error(error) })
  if (fallback) await page.addInitScript(() => {
    delete window.VideoEncoder
    delete window.AudioEncoder
    delete window.AudioData
    delete window.VideoFrame
  })
  await page.goto(entry)
  await page.waitForFunction(() => !!window.run)
  console.log('codecs',await page.evaluate(() => [typeof VideoEncoder, typeof AudioEncoder]))
  await page.click('button')
  console.log('live', await page.evaluate(() => window.live))
  console.log('checks', await page.evaluate(() => window.checks()))
  const configs = [
    { width:640, height:360, fps:30, duration:2.18, silent:true },
    { width:1536, height:864, fps:30, duration:2.5 },
    { width:1920, height:1080, fps:60, duration:long ? 73.7 : 2.25 },
  ]
  for (const config of configs) {
    const gotDownload = page.waitForEvent('download', {timeout:0})
    gotDownload.catch(() => {})
    const result = await page.evaluate(async options => {
      try { return await window.run(options) }
      catch (e) { throw new Error([e.stack, e.cause?.stack, e.cause?.cause?.stack].filter(Boolean).join('\n')) }
    }, config)
    const download = await gotDownload
    const out = path.join(dir, '.' + (fallback ? 'wasm-' : 'native-') + config.width + '.mp4')
    await download.saveAs(out)
    console.log(config, result)
    const streams = JSON.parse(execFileSync('ffprobe', ['-v','error','-show_streams','-of','json',out])).streams
    const video = streams.find(s => s.codec_type === 'video')
    const audio = streams.find(s => s.codec_type === 'audio')
    assert.equal(video.codec_name, 'h264')
    assert.equal(video.width, config.width)
    assert.equal(video.height, config.height)
    assert.equal(video.avg_frame_rate, config.fps + '/1')
    assert.equal(+video.nb_frames, result.frameCount)
    assert.equal(Boolean(audio), !config.silent)
    const flash = result.flash / config.fps
    const flashFrames = "select='between(n," + (result.flash - 1) + ',' + (result.flash + 1) + ")'"
    const luminance = execFileSync('ffmpeg', [
      '-v', 'error', '-i', out, '-an', '-frames:v', '3',
      '-vf', flashFrames + ',scale=1:1:flags=area', '-fps_mode', 'passthrough', '-pix_fmt', 'gray', '-f', 'rawvideo', 'pipe:1',
    ])
    assert.ok(luminance[0] < 100 && luminance[1] > 220 && luminance[2] < 100, 'single-frame flash')
    if (audio) {
      console.log('audio', audio.duration, 'video', video.duration)
      assert.equal(audio.codec_name, 'aac')
      assert.equal(audio.channels, 2)
      assert.equal(+audio.sample_rate, 48000)
      assert.ok(Math.abs(+audio.duration - +video.duration) < .035)
      const raw = execFileSync('ffmpeg', ['-v','error','-i',out,'-t','0.8','-map','0:a:0','-f','f32le','pipe:1'])
      const data = new Float32Array(raw.buffer, raw.byteOffset, raw.length/4)
      const start = data.findIndex(v => Math.abs(v) > .02)/96000
      console.log('first audible sample', start)
      assert.ok(Math.abs(start - .25) < .02, 'audio timing')
      const endRaw = execFileSync('ffmpeg', [
        '-v','error','-i',out,'-ss',String(flash - .1),'-t','0.30','-map','0:a:0','-f','f32le','pipe:1',
      ])
      const tail = new Float32Array(endRaw.buffer, endRaw.byteOffset, endRaw.length/4)
      const drift = (tail.findIndex(v => Math.abs(v) > .02) / 96000 - .1) * 1000
      console.log('final click vs flash (ms)', drift.toFixed(3))
      assert.ok(Math.abs(drift) < 16.7, 'end-of-track audio sync')
    }
    execFileSync('ffmpeg', ['-v', 'error', '-xerror', '-i', out, '-f', 'null', '-'])
    if (!process.argv.includes('--keep')) await fs.unlink(out)
  }
  assert.equal(failures.length, 0)
} finally {
  await browser?.close()
  await server?.close()
}
