import { chromium } from 'playwright'
import { mkdir, readFile, writeFile } from 'node:fs/promises'

const textureDir = 'tests/actors-images/'
export const decals = {
  word: [0, 0, 768, 192], id: [768, 0, 256, 192],
  label: [0, 192, 512, 160], radio: [512, 192, 512, 160],
  warning: [0, 352, 512, 128], fmDial: [512, 352, 512, 128],
  chevrons: [0, 480, 512, 128], sound: [512, 480, 512, 128],
  plate: [0, 608, 512, 176], serial: [512, 608, 512, 176],
  logo: [0, 784, 256, 240], cross: [256, 784, 256, 240], patch: [512, 784, 512, 240]
}

function drawTextures(parts) {
  const c = document.createElement('canvas')
  const g = c.getContext('2d')
  c.width = c.height = 1024
  let state = 743
  const random = () => ((state = (Math.imul(state, 1664525) + 1013904223) >>> 0) / 4294967296)
  function paint(name, callback) {
    const [x,y,w,h] = parts[name]
    g.save()
    g.translate(x+5,y+5)
    g.scale((w-10)/w, (h-10)/h)
    g.beginPath()
    g.rect(0,0,w,h)
    g.clip()
    callback(w,h)
    g.restore()
  }
  const white = '#fff8e9', red = '#ff4914', ink = '#141627', blue = '#71fff0', gold = '#ffbd38'
  function box(color,x,y,w,h) {
    g.fillStyle = color
    g.fillRect(x,y,w,h)
  }
  function text(label,color,x,y,height,width,font='Arial Black, Arial, sans-serif',italic=false) {
    g.save()
    g.translate(x,y)
    g.font = '900 '+height+'px '+font
    g.fillStyle = color
    g.textBaseline = 'alphabetic'
    if (italic) g.transform(1,0,-.17,1,0,0)
    g.scale(width / g.measureText(label).width,1)
    g.fillText(label,0,0)
    g.restore()
  }
  function poly(color,points) {
    g.beginPath()
    points.forEach(([x,y],i)=>i?g.lineTo(x,y):g.moveTo(x,y))
    g.closePath()
    g.fillStyle=color
    g.fill()
  }
  function stripes(x,y,w,h,fill,n=16) {
    const dw=w/n
    for(let i=0;i<n;i++) {
      const x0=x+i*dw
      poly(fill,[[x0,y],[x0+dw*.52,y],[x0+dw*.52-h*.5,y+h],[x0-h*.5,y+h]])
    }
  }
  paint('word',()=> {
    text('NIX', white, 4, 164, 214, 505, undefined, true)
    text('08', gold, 552, 155, 188, 183, undefined, true)
    box(red,531,171,198,16)
    box(white,16,178,434,6)
    for(let i=0;i<6;i++) box(red,40+i*88,97,28,8)
  })
  paint('id',()=> {
    text('08',white,4,169,213,212,undefined,true)
    box(white,7,179,210,9)
  })
  paint('label',(w,h)=> {
    box(white,0,0,w,h)
    box(ink,7,7,w-14,h-14)
    box(red,13,13,109,134)
    text('08',white,19,118,105,97)
    text('NIX',ink,29,46,29,74)
    text('PHASE FM',white,139,68,63,345,undefined,true)
    text('S T E R E O    //    4 8 k H z',white,138,104,24,347)
    stripes(143,119,352,18,white,21)
  })
  paint('radio',()=> {
    text('PHASE',white,0,102,129,476,undefined,true)
    text('FM',gold,378,157,60,104,undefined,true)
    text('0 8  /  M I X   S Y S T E M',white,8,147,28,344)
    box(white,5,112,354,6)
  })
  paint('warning',(w,h)=> {
    box(gold,0,0,w,h)
    box(ink,6,6,w-12,h-12)
    box(gold,10,10,w-20,h-20)
    poly(ink,[[20,109],[67,18],[114,109]])
    text('!',gold,57,100,73,19)
    text('HIGH GAIN',ink,128,67,57,352)
    text('AUDIO  /  MONITOR  OUT',ink,131,102,31,344,'monospace')
  })
  paint('fmDial',(w,h)=> {
    box(white,0,0,w,h)
    box(ink,5,5,w-10,h-10)
    text('FM',gold,16,92,91,108)
    box(red,143,20,6,88)
    text('98.6 MHz',white,170,66,61,316)
    text('PHASE   /   STEREO',blue,171,104,31,307)
  })
  paint('chevrons',(w,h)=>stripes(0,0,w*1.2,h,white,7))
  paint('sound',(w,h)=> {
    for(let i=0;i<40;i++) {
      const r=5+random()*55
      box(i<30?blue:gold,i*12.8,64-r,9,2*r)
    }
  })
  paint('plate',(w,h)=> {
    box(white,0,0,w,h)
    box(ink,9,9,w-18,h-18)
    text('NO.08',white,22,113,116,351,undefined,true)
    text('R',red,406,110,103,68)
    box(red,19,127,469,9)
    text('SOUND  ENGINEERING  DIVISION',white,25,159,22,458,'monospace')
  })
  paint('serial',(w,h)=> {
    box(white,0,0,w,h)
    for(let x=15;x<w-12;){
      const bar=1+Math.floor(random()*8)
      box(ink,x,13,bar,111)
      x+=bar+2+random()*6
    }
    text('7 - 0 8 0 8 - 4 2 ~ N I X',ink,16,160,32,476,'monospace')
  })
  paint('logo',()=> {
    poly(white,[[9,19],[90,84],[155,84],[239,19],[222,143],[164,212],[91,212],[28,143]])
    poly(ink,[[43,104],[103,138],[91,161],[51,138]])
    poly(ink,[[205,104],[145,138],[157,161],[197,138]])
    poly(red,[[110,178],[142,178],[125,194]])
    box(ink,119,43,12,68)
  })
  paint('cross',()=> {
    box(white,93,10,70,220)
    box(white,18,85,220,70)
    box(red,112,105,32,30)
  })
  paint('patch',(w,h)=> {
    box(ink,0,0,w,h)
    box(white,10,10,w-20,h-20)
    box(ink,20,20,w-40,h-40)
    text('08',gold,26,162,161,184,undefined,true)
    text('NIX',white,224,141,129,236,undefined,true)
    text('RADIO   /   LIVE  SESSION',white,42,207,39,425,'monospace')
    stripes(250,156,225,12,red,14)
  })
  const output = { atlas: c.toDataURL().split(',')[1] }
  c.width=c.height=256
  function tile(name,sampler) {
    const image=g.createImageData(256,256)
    for(let y=0;y<256;y++)for(let x=0;x<256;x++)image.data.set([...sampler(x,y),255],(y*256+x)*4)
    g.putImageData(image,0,0)
    output[name]=c.toDataURL().split(',')[1]
  }
  tile('nylon',(x,y)=>{
    const cross=((x>>2)+(y>>2))%2===0
    const u=cross ? x : y
    const ridge=Math.floor(123+11*Math.sin(Math.PI*.5*u)+(random()-.5)*5)
    return cross ? [ridge,128,254] : [128,ridge,254]
  })
  tile('weave',(x,y)=>{
    const val=218 + ((x+y)%4)*6+Math.floor(random()*14)
    const seam=(x%64<=1||y%64<=1)?10:0
    return [val-seam,val-seam,val-seam+3]
  })
  tile('steel',(x,y)=>{
    const n=(Math.sin(y*4)*4 + Math.sin(y*21)*8 + Math.sin(y*7+x*.12)*3) + (random()-.5)*9
    return [255,210+n,255]
  })
  tile('panel',(x,y)=>{
    const dx=x%8-3.5, dy=y%8-3.5
    const v=Math.hypot(dx,dy)<2.3 ? .23:.96
    return [255*v,255*v,255*v]
  })
  // Sparse enamel abrasions follow the panel margins, with finer hairline scuffs.
  box('#fff',0,0,256,256)
  for (let i=0;i<94;i++) {
    g.save()
    g.translate(128,128)
    g.rotate((i%4)*Math.PI*.5)
    g.translate(-128,-128)
    const x=256*random(), y=1+Math.pow(random(),3)*24
    const length=.6+random()*6
    g.globalAlpha=.08+.36*random()
    poly('#565864',[[x,y],[x+length*.7,y-.8],[x+length,y],[x+length*.4,y+1.3],[x+length*.28,y+.6]])
    g.restore()
  }
  for(let i=0;i<35;i++){
    const x=256*random(), y=256*random(), w=random()*21+2
    g.beginPath()
    g.moveTo(x,y)
    g.lineTo(x+w*.51,y-w*.35)
    g.lineTo(x+w,y-w*.72)
    g.lineWidth=.36+random()*.64
    g.strokeStyle='rgba(40,42,52,'+(.06+random()*.16)+')'
    g.stroke()
  }
  output.enamel=c.toDataURL().split(',')[1]
  return output
}

export async function makeTextures(force=false) {
  const names = ['atlas', 'nylon', 'weave', 'steel', 'panel', 'enamel']
  const filenames = names.map(name => textureDir+'material-'+name+'.png')
  await mkdir(textureDir,{recursive:true})
  if (!force) {
    try {
      const found = await Promise.all(filenames.map(name=>readFile(name)))
      return Object.fromEntries(names.map((key,i)=>[key,found[i]]))
    } catch { /* first build */ }
  }
  const browser = await chromium.launch({channel:'chrome',headless:true})
  try {
    const page = await browser.newPage()
    const output = await page.evaluate(drawTextures,decals)
    const result = {}
    for(const [i,name] of names.entries()) {
      result[name]=Buffer.from(output[name],'base64')
      await writeFile(filenames[i],result[name])
    }
    return result
  } finally { await browser.close() }
}
