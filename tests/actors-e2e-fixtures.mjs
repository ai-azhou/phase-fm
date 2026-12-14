// Self-contained transparent PNG fixtures, with distinctive colours on each independently removable layer.
// Drawn on an isolated blank page. No application scripts or app database are touched.
import { mkdir, writeFile } from 'node:fs/promises'
import path from 'node:path'

export async function fixtures(page, folder) {
  const files = await page.evaluate(() => {
    const colors = {
      outline: '#111733', dark: '#232756', white: '#fff7d2', face: '#ffe56e',
      hair: '#3effcd', clothes: '#ff6533', eye: '#9625fc', lid: '#132441'
    }
    const out = {}
    for (const part of ['src','hair','cloth','blink','portrait','portraitBlink']) {
      const portrait = part.startsWith('portrait')
      const cv = document.createElement('canvas')
      cv.width = portrait ? 1120 : 640
      cv.height = portrait ? 980 : 960
      const c = cv.getContext('2d')
      if (portrait) c.setTransform(2.05, 0, 0, 2.05, 560 - 320 * 2.05, 408 - 204 * 2.05)
      c.lineCap = c.lineJoin = 'round'
      function fill(color, stroke = 8) {
        c.fillStyle = colors[color] || color
        c.fill()
        if (stroke) { c.strokeStyle=colors.outline;c.lineWidth=stroke;c.stroke() }
      }
      function box(x,y,w,h,r,color,stroke) {
        c.beginPath()
        c.roundRect(x,y,w,h,r)
        fill(color,stroke)
      }
      function poly(points,color,stroke) {
        c.beginPath()
        points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
        c.closePath();fill(color,stroke)
      }
      function oval(x,y,w,h,color,stroke) {
        c.beginPath()
        c.ellipse(x,y,w,h,0,0,2*Math.PI)
        fill(color,stroke)
      }
      function label(str,x,y,h,color) {
        c.fillStyle=colors[color]||color
        c.font='900 '+h+'px sans-serif'
        c.textAlign='center';c.textBaseline='middle';c.fillText(str,x,y)
      }
      if (part === 'src' || part === 'portrait') {
        for (const sign of [-1,1]) {
          const x = 320+sign*72
          box(x-51,600,102,280,44,'dark')
          box(x-50,726,100,52,18,'white',6)
          box(x-69,833,138,87,29,'face')
          box(x-70,883,140,38,17,'white',7)
          const shoulder=320+sign*147
          box(shoulder-38,380,76,204,36,'dark')
          box(shoulder-43,538,86,69,30,'white')
        }
        box(193,298,254,366,74,'dark')
        box(211,335,218,205,60,'white')
        box(258,421,124,57,17,'dark',0)
        label('M 7',320,451,39,'white')
        for(const sign of [-1,1]){
          const x=320+sign*123
          poly([[x-58,124],[x+27*sign,24],[x+58,140]],'dark')
          const side=320+sign*189
          box(side-44,144,88,136,41,'dark')
          box(side-19,168,38,89,17,'hair',0)
        }
        box(126,60,388,291,107,'dark')
        box(155,114,330,212,81,'face')
        for (const x of [248,392]){
          oval(x,204,25,38,'eye',6)
          oval(x-6,188,9,11,'white',0)
          oval(x+3,258,24,7,'#ffa772',0)
        }
        poly([[302,239],[338,239],[320,250]],'outline',0)
        box(298,278,44,11,5,'outline',0)
        if(portrait) {
          label('TRACK',321,314,13,'outline')
          for(const x of [190,450])oval(x,206,5,5,'outline',0)
        }
      }
      if (part === 'hair' || part === 'portrait'){
        poly([[142,138],[190,67],[315,50],[443,65],[488,135],[368,104],[330,149],[299,107],[210,143],[230,103]],'hair')
        poly([[443,77],[508,126],[498,259],[575,414],[506,387],[461,252],[477,155]],'hair')
        oval(464,103,13,13,'white',3)
      }
      if (part === 'cloth' || part === 'portrait'){
        poly([[202,515],[444,515],[473,665],[400,634],[356,694],[274,631],[170,679]],'clothes')
        box(208,512,231,43,17,'outline',0)
        box(265,510,112,48,16,'face')
        label('07',321,536,27,'outline')
      }
      if (part === 'blink' || part === 'portraitBlink'){
        for (const x of [248,392]) {
          box(x-34,157,68,94,16,'face',0)
          c.beginPath();c.moveTo(x-26,209);c.quadraticCurveTo(x,225,x+26,209)
          c.strokeStyle=colors.lid;c.lineWidth=10;c.stroke()
        }
      }
      out[part]=cv.toDataURL('image/png').split(',')[1]
    }
    return out
  })
  await mkdir(folder,{recursive:true})
  const paths={}
  for(const [k,b] of Object.entries(files)){
    paths[k]=path.join(folder,'M7-'+k+'.png')
    await writeFile(paths[k],Buffer.from(b,'base64'))
  }
  return paths
}

// Two independently detectable, gently faded 300 ms tones for an end-to-end audio check.
// Outside-cue rows in the exported audio verify that it plays once, and at the intended cut.
export async function shortCue(folder){
  const file=path.join(folder,'M7-cue.wav')
  const rate=48000,n=Math.round(.6*rate)
  const bytes=Buffer.alloc(44+n*2)
  bytes.write('RIFF',0);bytes.writeUInt32LE(bytes.length-8,4)
  bytes.write('WAVEfmt ',8);bytes.writeUInt32LE(16,16)
  bytes.writeUInt16LE(1,20);bytes.writeUInt16LE(1,22)
  bytes.writeUInt32LE(rate,24);bytes.writeUInt32LE(rate*2,28)
  bytes.writeUInt16LE(2,32);bytes.writeUInt16LE(16,34)
  bytes.write('data',36);bytes.writeUInt32LE(n*2,40)
  for(let i=0;i<n;i++){
    const t=(i%(n/2))/rate
    const f=i<n/2?1243:1979
    const gain=Math.min(1,t/.01,(.3-t)/.03)
    bytes.writeInt16LE(Math.round(7100*gain*Math.sin(2*Math.PI*t*f)),44+i*2)
  }
  await writeFile(file,bytes)
  return file
}
