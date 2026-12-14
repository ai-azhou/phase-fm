import { CanvasTexture, LinearFilter, MathUtils, Vector4 } from 'three'

// Small independently drawn eyelid cels. Paths are in each illustration's original
// coordinate system, ordered from the outer canthus to the inner canthus.
const actors = {
  // 奶蛙 has circular eyelids rendered directly in the illustration shader.
  bobo: {beats:[3.01,6.56,9.95,12.53,12.91,16.89,19.21]},
  rix: {
    beats: [1.98, 5.54, 8.13, 8.44, 12.2, 16.5, 19.6],
    detail: [1312, 1199, 630, 168, 198, 126],
    full: [1024, 1536, 470, 90, 120, 76],
    eyes: [{
      open: [656,201, 670,194, 707,197, 723,232],
      closed: [655,203, 674,225, 697,225, 723,232],
      cover: [655,187, 671,179, 721,191, 724,232],
      corner: true,
      hue: ['#b96554','#f59981','#fbb699','#ffe3d4'],
      width: 6.7, wing: 11, lashes: 4, scale: [.55,126.3,0]
    }, {
      open: [807,272, 799,247, 775,245, 762,257],
      closed: [807,273, 791,282, 777,269, 762,257],
      cover: [813,264, 807,241, 776,234, 761.5,257],
      hue: ['#8c4a44','#d87461','#f29a83','#ffddc2'],
      width: 5.8, wing: 8, lashes: 4, scale: [.60,86.5,-15]
    }]
  },
  jin: {
    beats: [2.6, 6.11, 10.65, 13.22, 16.36, 19.07],
    detail: [1199, 1312, 538, 148, 168, 74],
    full: [1024, 1536, 522, 77, 90, 41],
    eyes: [{
      open: [551,206, 561,195, 583,186, 598,193],
      closed: [550,207, 566,210, 584,198, 598,193],
      cover: [545,204, 557,188, 584,181, 598,192],
      hue: ['#693326','#aa5e42','#d08760','#b05e43'],
      width: 3.9, wing: 4, lashes: 0, scale: [.475,271,10.7]
    }, {
      open: [690,162, 668,158, 643,166, 635,180],
      closed: [690,163, 679,176, 651,175, 635,180],
      cover: [695,159, 678,154, 645,155, 635,180],
      hue: ['#8d452f','#c2734c','#e89e72','#a45239'],
      width: 4.0, wing: 5, lashes: 1, scale: [.49,262.6,5.9]
    }]
  },
  aya: {
    beats: [2.42, 4.85, 9.32, 12.48, 15.66, 18.41],
    full: [1024, 1536, 366, 130, 114, 54],
    detail: [1086, 1448, 376, 340, 280, 136],
    detailEyes: [{
      open: [405,443, 430,425, 459,420, 481,434],
      closed: [405,443, 425,459, 452,441, 481,434],
      cover: [398,437, 421,411, 463,407, 481,434],
      hue: ['#753853','#b67672','#ebb9a6','#efa993'],
      width: 7.4, wing: 13, lashes: 6
    }, {
      open: [627,365, 604,370, 559,372, 543,409],
      closed: [627,366, 609,400, 576,396, 543,409],
      cover: [634,358, 599,354, 550,370, 543,409],
      hue: ['#984d4a','#dd9480','#f4c4b3','#df9e8d'],
      width: 7.9, wing: 12, lashes: 5
    }],
    eyes: [{
      open: [378,168, 386,160, 401,158, 407,166],
      closed: [378,168, 388,175, 398,170, 407,166],
      cover: [376,164, 382,157, 400,154, 407,166],
      hue: ['#754052','#c8827d','#edbfb1','#bb7a70'],
      width: 2.9, wing: 3, lashes: 3
    }, {
      open: [464,143, 452,143, 438,146, 433,158],
      closed: [464,143, 456,156, 449,155, 433,158],
      cover: [468,140, 454,137, 437,142, 433,158],
      hue: ['#8a5053','#cd9081','#f2c9bc','#cf8e89'],
      width: 2.9, wing: 4.5, lashes: 3
    }]
  }
}

export function eyeTiming(key, t) {
  const beat = actors[key]?.beats
  if (!beat) return 0
  const now = ((t % 20) + 20) % 20
  for (const start of beat) {
    const d = now - start
    if (d >= 0 && d <= .23) return MathUtils.smoothstep(d, 0, .069) * (1 - MathUtils.smoothstep(d, .115, .23))
  }
  return 0
}

function bezier(c,t) {
  const f = 1 - t
  const at = i => f*f*f*c[i] + 3*f*f*t*c[i+2] + 3*f*t*t*c[i+4] + t*t*t*c[i+6]
  return [at(0), at(1)]
}

function drawEye(g, eye, f, portrait) {
  const { open, closed, cover, hue, width, wing, lashes, scale } = eye
  const lid = open.map((n,i) => MathUtils.lerp(n,closed[i],f))
  const direction = Math.sign(open[6] - open[0])
  const hueGradient = g.createLinearGradient(open[0],open[1],open[6],open[7])
  hue.forEach((color,i)=>hueGradient.addColorStop(i/(hue.length-1),color))
  g.save()
  if (scale && !portrait) {
    const [s,x,y] = scale
    g.translate(x,y)
    g.scale(s,s)
  }
  // Curved skin plane conceals the iris before the liner and lashes descend.
  g.globalAlpha = Math.min(1,f*4)
  if (eye.corner) {
    const hair = g.createLinearGradient(645,186,660,192)
    hair.addColorStop(0,'#e8004e')
    hair.addColorStop(.64,'#ba174d')
    hair.addColorStop(1,'#9f3330')
    g.fillStyle = hair
    g.beginPath()
    g.moveTo(643,182)
    g.lineTo(660,191)
    g.lineTo(658,204)
    g.lineTo(650,197)
    g.closePath()
    g.fill()
  }
  g.beginPath()
  g.moveTo(cover[0],cover[1])
  g.bezierCurveTo(...cover.slice(2))
  g.lineTo(lid[6],lid[7]+.4)
  g.bezierCurveTo(lid[4],lid[5]+.7,lid[2],lid[3]+.7,lid[0],lid[1]+.7)
  g.closePath()
  g.fillStyle = hueGradient
  g.fill()
  g.save()
  g.clip()
  const top = bezier(cover,.5), low = bezier(closed,.5)
  const tint = g.createLinearGradient(...top,...low)
  tint.addColorStop(0,'rgba(102,31,33,.47)')
  tint.addColorStop(.61,'rgba(255,198,153,.12)')
  tint.addColorStop(.86,'rgba(255,183,140,.22)')
  tint.addColorStop(1,'rgba(139,43,40,.48)')
  g.fillStyle = tint
  g.fillRect(0,0,1800,1800)
  g.restore()
  // Feather the painted upper crease into the existing orbital shadow.
  g.save()
  g.beginPath()
  g.moveTo(cover[0], cover[1])
  g.bezierCurveTo(...cover.slice(2))
  g.globalCompositeOperation = 'destination-out'
  for (let i=5;i>=1;i--) {
    g.lineWidth = width * .53 * i
    g.globalAlpha = .065 + (5-i) * .11
    g.strokeStyle = '#fff'
    g.stroke()
  }
  g.restore()
  g.globalAlpha = Math.min(1,f*6)
  const edge = width*(1-.37*f)
  const extendX = lid[0]-direction*wing, extendY=lid[1]+wing*(-.89+1.08*f)
  g.beginPath()
  g.moveTo(extendX,extendY)
  g.quadraticCurveTo(lid[0]+direction*1.4,lid[1]-edge*1.06,lid[0]+direction*4,lid[1]-edge*.72)
  g.bezierCurveTo(lid[2],lid[3]-edge,lid[4],lid[5]-edge*.68,lid[6],lid[7])
  g.bezierCurveTo(lid[4],lid[5]+edge*.14,lid[2],lid[3]+edge*.29,lid[0],lid[1]+edge*.24)
  g.closePath()
  g.fillStyle = '#1a091a'
  g.fill()
  for (let i=0;i<lashes;i++) {
    const p=.05 + i*.082
    const [x,y] = bezier(lid,p), end = bezier(lid,p+.041)
    const length = edge*(1.37-i*.14)
    g.beginPath()
    g.moveTo(x,y)
    g.quadraticCurveTo(x-direction*length*.6,y-length*.27,x-direction*length,y+length*(-1.4+2.44*f))
    g.quadraticCurveTo(x-direction*length*.27, y-length*.14, ...end)
    g.closePath()
    g.fill()
  }
  g.restore()
}

export function makeEyelids(key, portrait, art) {
  const profile = actors[key], region = portrait ? profile?.detail : profile?.full
  if (!region) return null
  const [width, height, x, y, w, h] = region
  if (art.image.width !== width || art.image.height !== height) return null
  const canvas = document.createElement('canvas')
  const k = portrait ? 2 : 3
  canvas.width = w * k * 4
  canvas.height = h * k * 3
  const g = canvas.getContext('2d')
  g.scale(k,k)
  for (let i=1;i<12;i++) {
    g.save()
    g.translate((i%4)*w - x, Math.floor(i/4)*h - y)
    for (const eye of (portrait && profile.detailEyes) || profile.eyes) drawEye(g, eye, i/11, portrait)
    g.restore()
  }
  const softened = document.createElement('canvas')
  softened.width = canvas.width
  softened.height = canvas.height
  const composite = softened.getContext('2d')
  composite.filter = 'blur(' + (portrait ? 1.36 : 1.65) + 'px)'
  composite.drawImage(canvas,0,0)
  const texture = new CanvasTexture(softened)
  texture.name = key + ' · eyelids'
  texture.flipY = false
  texture.premultiplyAlpha = true
  texture.minFilter = LinearFilter
  texture.magFilter = LinearFilter
  texture.generateMipmaps = false
  return { texture, rect: new Vector4(x/width, y/height, w/width, h/height) }
}
