import {hit} from '../core/timing.js'
import {
  Color, DoubleSide, Group, LinearFilter, LinearMipmapLinearFilter, Mesh, PlaneGeometry,
  ShaderMaterial, Texture, Vector2
} from 'three'
import { hologram, hologramUniforms, setHologram } from './hologram.js'
import { findHead } from './landmarks.js'
import { makeEyelids, eyeTiming } from './eyelids.js'
import { radioDJ } from './bobo.js'
import { cutCels } from './cels.js'
import { hairCards } from './filaments.js'
import { straps, silhouettes } from './wind.js'
import { blink, centered, clamp, localAsset, positive, seed, targetHeight, targetYaw } from './common.js'

const MAX_SIDE = 4096
const accent = { B: new Color(0x70bfff), A: new Color(0xec79ff), S: new Color(0xffba66) }
const vertexShader = /* glsl */`
  varying vec2 artUV;
  void main() {
    artUV = vec2(uv.x, 1. - uv.y);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
  }
`
const fragmentShader = /* glsl */`
  varying vec2 artUV;
  ${hologram}
  uniform sampler2D art;
  uniform vec3 tint;
  uniform float clock, light, pulse, sweep, dimEdge, aspect;
  #ifdef HAS_LIDS
    uniform sampler2D eyelidMap;
    uniform vec4 eyelidRect;
    uniform float eyelidFrame;
  #endif
  #ifdef HAS_BLINK
    uniform sampler2D blinkMap;
    uniform float blinkAmount;
  #endif
  #ifdef HAS_HAIR
    uniform sampler2D hairMap;
    uniform vec2 hairPivot, hairCS;
  #endif
  #ifdef HAS_CLOTH
    uniform sampler2D clothMap;
    uniform vec2 clothPivot, clothCS;
  #endif

  vec4 over(vec4 a, vec4 b) { return a * (1. - b.a) + b; }
  vec2 pivotUV(vec2 p, vec2 a, vec2 cs) {
    vec2 axes = vec2(aspect, 1.);
    return a + mat2(cs.x, -cs.y, cs.y, cs.x) * ((p - a) * axes) / axes;
  }
  float within(vec2 v) {
    return step(0., min(v.x, v.y)) * step(max(v.x, v.y), 1.);
  }
  vec4 sampleArt(vec2 p) {
    vec4 rgba = texture2D(art, p) * within(p);
    #ifdef HAS_CLOTH
      vec2 c = pivotUV(p, clothPivot, clothCS);
      rgba = over(rgba, texture2D(clothMap, c) * within(c));
    #endif
    #ifdef HAS_BLINK
      if (blinkAmount > 0.) rgba = over(rgba, texture2D(blinkMap, p) * within(p) * blinkAmount);
    #endif
    #ifdef HAS_HAIR
      vec2 h = pivotUV(p, hairPivot, hairCS);
      rgba = over(rgba, texture2D(hairMap, h) * within(h));
    #endif
    return rgba;
  }
  ${radioDJ}
  void main() {
    vec2 uv = artUV;
    vec2 stepSize = max(fwidth(uv) * 1.34, vec2(.0011));
    vec4 texel = sampleArt(uv);
    if (texel.a < .0035) discard;
    #ifdef HAS_LIDS
      if (eyelidFrame > .5) {
        vec2 p = (uv - eyelidRect.xy) / eyelidRect.zw;
        if (within(p) > 0.) {
          vec2 cell = vec2(mod(eyelidFrame, 4.), floor(eyelidFrame * .25));
          texel = over(texel, texture2D(eyelidMap, (cell + p) / vec2(4., 3.)));
        }
      }
    #endif
    // Premultiplied sRGB sampling keeps dark transparent pixels out of the mips.
    vec3 rgb = sRGBTransferEOTF(vec4(texel.rgb / texel.a, 1.)).rgb;
    #ifdef BOBO_DJ
      rgb=mascot(uv,rgb);
    #endif
    #ifdef NIX_DISPLAY
      // A seven-bar emissive display on NIX's visor. Locate it in sheet
      // pixels, then shade in linear space before the common hologram pass.
      vec2 d=uv*vec2(1024.,1536.)-vec2(533.,313.8);
      if(max(abs(d.x)/33.,abs(d.y)/22.)<1.){
        vec2 p=mat2(.999,-.046,.046,.999)*d;
        float col=clamp(floor(p.x/6.5+.5),-3.,3.);
        float envelope=.5+.34*sin(9.1*clock+col*1.84)+.16*sin(14.2*clock-.81*col);
        float height=1.+(1.-abs(col)*.139)*(11.*envelope+2.4*pulse);
        vec2 pixel=vec2(p.x-col*6.5,max(abs(p.y)-height,0.));
        float dist=length(pixel);
        float aa=clamp(stepSize.x*398.,.68,3.);
        float led=1.-smoothstep(1.62-aa,1.62+aa,dist);
        float plane=(1.-smoothstep(22.,30.,abs(p.x)))*(1.-smoothstep(13.,19.,abs(p.y)));
        vec3 display=vec3(.011,.014,.027)+vec3(.10,.91,1.25)*(led+.14*exp(-dist*.27));
        rgb=mix(rgb,display,plane);
      }
    #endif
    float left = 1. - sampleArt(uv - vec2(stepSize.x, 0.)).a;
    float right = 1. - sampleArt(uv + vec2(stepSize.x, 0.)).a;
    float top = 1. - sampleArt(uv - vec2(0., stepSize.y)).a;
    float base = 1. - sampleArt(uv + vec2(0., stepSize.y)).a;
    float key = clamp(.84 * left + .77 * top, 0., 1.);
    float edge = clamp(.91 * right + .60 * base + .24 * top, 0., 1.);
    float sheen = 1. - smoothstep(0., .075, abs(uv.y + uv.x * .17 - sweep));
    float bow = .5 + .5 * sin(3.4 * clock - uv.y * 9.);
    vec3 warmKey = vec3(1., .98, .96);
    vec3 fill = mix(vec3(.84, .91, 1.), warmKey, clamp(1.25 - uv.y * .56 - uv.x * .25, 0., 1.));
    vec3 rim = mix(tint, vec3(1.), .24) * edge + warmKey * key * .64;
    rgb *= fill * (.025 + .99 * light);
    rgb += (.025 + .16 * light + .13 * bow + .22 * pulse) * rim;
    rgb += mix(tint, warmKey, .55) * (sheen * .16 + .07 * pulse);
    // Opaque photos receive a restrained feather on their rectangular edge.
    vec2 border = min(uv, 1. - uv);
    float fade = smoothstep(0., .14, min(border.x, border.y));
    rgb = phaseScan(rgb, clamp(key + edge, 0., 1.), vec2(uv.x, 1. - uv.y));
    gl_FragColor = vec4(rgb, texel.a * mix(1., fade, dimEdge) * (1. - phaseGhost * .14));
    #include <tonemapping_fragment>
    #include <colorspace_fragment>
    #include <premultiplied_alpha_fragment>
  }
`

async function sourceImage(src) {
  const blob = await localAsset(src)
  if (/svg|html|xml/i.test(blob.type)) throw new Error('请选择 PNG、WebP 或 JPEG 图片。')
  let image
  if (typeof createImageBitmap === 'function') {
    try {
      image = await createImageBitmap(blob, { premultiplyAlpha: 'premultiply' })
    } catch { /* Some WebKit image formats need HTMLImageElement. */ }
  }
  if (!image) {
    const uri = URL.createObjectURL(blob)
    try {
      image = new Image()
      image.src = uri
      await image.decode()
    } finally {
      URL.revokeObjectURL(uri)
    }
  }
  const sourceSize = [image.width, image.height]
  if (Math.max(image.width, image.height) > MAX_SIDE) {
    const dst = document.createElement('canvas')
    const k = MAX_SIDE / Math.max(image.width, image.height)
    dst.width = Math.max(1, Math.round(image.width * k))
    dst.height = Math.max(1, Math.round(image.height * k))
    const context = dst.getContext('2d')
    context.imageSmoothingQuality = 'high'
    context.drawImage(image, 0, 0, dst.width, dst.height)
    image.close?.()
    image = dst
  }
  const texture = new Texture(image)
  texture.name = 'Phase FM · illustration'
  texture.userData.sourceSize = sourceSize
  texture.flipY = false
  texture.premultiplyAlpha = true
  texture.magFilter = LinearFilter
  texture.minFilter = LinearMipmapLinearFilter
  texture.anisotropy = 4
  texture.needsUpdate = true
  return texture
}

function centerOfMass(data, start = 0, end = data.length) {
  let x = 0, mass = 0
  for (let i = start; i < end; i++) {
    x += data[i] * (i + .5)
    mass += data[i]
  }
  return mass > 0 ? x / mass : .5 * (start + end)
}

function bounds(histogram, sum) {
  let a = 0, b = histogram.length, lo = 0, hi = 0
  // Ignore faint export dust, but retain fine tips and lifted shoes.
  while (a + 1 < b && (lo += histogram[a]) < sum * .00007) a++
  while (b > a + 1 && (hi += histogram[b - 1]) < sum * .00007) b--
  return [a, b]
}

// Two incidence lobes fitted to the bottom band. They can coalesce under a
// narrow stance, or separate when a pose has one skate raised off the floor.
function soleProfile(pixels,w,left,right,center,bottom,span){
  const weight=new Float32Array(w)
  const depth=Math.max(4,Math.round(span*.048))
  for(let y=Math.max(0,bottom-depth);y<bottom;y++){
    const falloff=Math.exp(-3.15*(bottom-1-y)/depth)
    for(let x=left;x<right;x++){
      const a=pixels[(y*w+x)*4+3]/255
      if(a>.15)weight[x]+=a*a*falloff
    }
  }
  const full=weight.reduce((a,v)=>a+v,0)
  if(!full)return null
  let middle=center,points=[]
  for(let pass=0;pass<6;pass++){
    const data=[[0,0,0],[0,0,0]]
    for(let x=left;x<right;x++){
      const v=weight[x],k=x+.5,d=data[+(k>middle)]
      d[0]+=v;d[1]+=v*k;d[2]+=v*k*k
    }
    if(data.some(d=>d[0]<.055*full)){middle=centerOfMass(weight,left,right);continue}
    points=data.map(([s,m,v])=>{
      const pos=m/s
      return {x:(pos-center)/span,spread:clamp(Math.sqrt(Math.max(0,v/s-pos*pos))*2.1/span,.029,.151),weight:clamp(3.1*s/full,.25,1)}
    })
    middle=(points[0].x+points[1].x)*span*.5+center
  }
  return points.length?points:null
}

function analyze(textures, portrait = false) {
  const base = textures.art.image
  const k = Math.min(1, 512 / Math.max(base.width, base.height))
  const canvas = document.createElement('canvas')
  const w = canvas.width = Math.max(1, Math.round(base.width * k))
  const h = canvas.height = Math.max(1, Math.round(base.height * k))
  const context = canvas.getContext('2d', { willReadFrequently: true })
  for (const t of [textures.art, textures.hair, textures.cloth]) {
    if (t) context.drawImage(t.image, 0, 0, w, h)
  }
  const pixels = context.getImageData(0, 0, w, h).data
  const rows = new Float32Array(h)
  const cols = new Float32Array(w)
  let total = 0, edgePixels = 0, solidEdge = 0
  for (let y = 0; y < h; y++) for (let x = 0; x < w; x++) {
    const a = pixels[(y * w + x) * 4 + 3] / 255
    const weight = a > .09 ? a * a : 0
    rows[y] += weight
    cols[x] += weight
    total += weight
    if (x === 0 || y === 0 || x === w - 1 || y === h - 1) {
      edgePixels++
      if (a > .97) solidEdge++
    }
  }
  if (total < .1) throw new Error('图片完全透明，请检查图层内容。')
  const [top, bottom] = bounds(rows, total)
  const [left, right] = bounds(cols, total)
  const span = bottom - top
  const faceY = top + span * (portrait ? .26 : .099)
  const head = new Float32Array(w), body = new Float32Array(w)
  for (let y = top; y < bottom; y++) {
    const weight = (y - top) / span
    const headWeight = Math.exp(-Math.pow((y - faceY) / (span * (portrait ? .16 : .055)), 2))
    const bodyWeight = .2 + Math.exp(-Math.pow((weight - .68) / .3, 2))
    for (let x = left; x < right; x++) {
      const a = pixels[(y * w + x) * 4 + 3] / 255
      head[x] += a * a * headWeight
      body[x] += a * a * bodyWeight
    }
  }
  // Emphasize the solid head silhouette over wisps of hair or a side accessory.
  for (let i = 0; i < w; i++) head[i] = Math.pow(head[i], 2.8)
  const x = centerOfMass(head, left, right)
  const feature = findHead(pixels, w, h, top, bottom, x, portrait)
  const center=.76*centerOfMass(body,left,right)+.24*(left+right)*.5
  return {
    top: top / h, bottom: bottom / h, span: span / h, left: left / w, right: right / w,
    center: center/w,
    contacts: portrait?null:soleProfile(pixels,w,left,right,center,bottom,span),
    face: feature?.face || [x / w, faceY / h], aspect: base.width / base.height,
    faceSize: feature?.faceSize || (portrait ? .23 : .103) * span / h,
    opaque: solidEdge > edgePixels * .85
  }
}

function makeLayer(textures, profile, face, x, y, h, lids, style) {
  const defines = style==='nix' ? {NIX_DISPLAY:1} : {}
  const uniforms = {
    ...hologramUniforms(),
    art: { value: textures.art }, tint: { value: accent.A }, aspect: { value: profile.aspect },
    clock: { value: 0 }, light: { value: 1 }, pulse: { value: 0 }, sweep: { value: 2 },
    dimEdge: { value: profile.opaque ? 1 : 0 }
  }
  if(style==='bobo' || style==='bobo-face'){
    defines.BOBO_DJ=1
    if(style==='bobo-face')defines.BOBO_PORTRAIT=1
    uniforms.closeEyes={value:0}
    uniforms.djTime={value:0}
  }
  for (const key of ['blink', 'hair', 'cloth']) if (textures[key]) {
    defines['HAS_' + key.toUpperCase()] = 1
    uniforms[key + 'Map'] = { value: textures[key] }
    if (key === 'blink') uniforms.blinkAmount = { value: 0 }
    else {
      uniforms[key + 'CS'] = { value: new Vector2(1, 0) }
      uniforms[key + 'Pivot'] = { value: new Vector2(face[0], key === 'hair' ? face[1] : profile.top + .5 * profile.span) }
    }
  }
  if (lids) {
    defines.HAS_LIDS = 1
    uniforms.eyelidMap = { value: lids.texture }
    uniforms.eyelidRect = { value: lids.rect }
    uniforms.eyelidFrame = { value: 0 }
  }
  const material = new ShaderMaterial({
    defines, uniforms, vertexShader, fragmentShader, side: DoubleSide, transparent: true,
    depthWrite: false, premultipliedAlpha: true, forceSinglePass: true
  })
  // Keep rotating hem and hair tips visible when a source layer reaches a canvas edge.
  const margin = textures.hair || textures.cloth ? .06 : 0
  const geometry = new PlaneGeometry(h * (profile.aspect + 2 * margin), h * (1 + 2 * margin))
  if (margin) {
    const uv = geometry.attributes.uv
    for (let i = 0; i < uv.count; i++) {
      const x = uv.getX(i), y = uv.getY(i)
      uv.setXY(i, x + (2*x - 1) * margin / profile.aspect, y + (2*y - 1) * margin)
    }
  }
  const quad = new Mesh(geometry, material)
  quad.position.set(x, y, 0)
  quad.frustumCulled = false
  return quad
}

function layerTime(quad, t, motion, grade, light, eventTime, still, key) {
  const u = quad.material.uniforms
  u.clock.value = t
  u.light.value = clamp(light, 0, 1.5)
  u.tint.value = accent[grade] || accent.A
  u.pulse.value = Math.exp(-Math.pow((t - eventTime) * 4.5, 2))
  u.sweep.value = .64 - (t - eventTime) * 2.1
  if(u.closeEyes){
    u.djTime.value=still?0:t
    u.closeEyes.value=still||u.blinkAmount?0:eyeTiming('bobo',t)
  }
  if (u.eyelidFrame) u.eyelidFrame.value = still ? 0 : Math.round(11 * eyeTiming(key, t))
  // A custom lid is a single opaque replacement cel. Dissolving it over
  // the open eye would draw two irises/lash lines in the in-between frames.
  // Native 12-frame eyelid art and skinned morphs have their own curves.
  if (u.blinkAmount) u.blinkAmount.value = !still && blink(motion) >= .5 ? 1 : 0
  const sin = Math.sin
  if (u.hairCS) {
    const angle = still ? 0 : .022 * sin(2.13 * motion) + .008 * sin(4.5 * motion + .6)
    u.hairCS.value.set(Math.cos(angle), sin(angle))
  }
  if (u.clothCS) {
    const angle = still ? 0 : .029 * sin(1.8 * motion - .8) + .013 * sin(3.08 * motion)
    u.clothCS.value.set(Math.cos(angle), sin(angle))
  }
}

function coords(candidate, fallback) {
  const valid = Array.isArray(candidate) && candidate.length === 2 && candidate.every(Number.isFinite)
  return valid ? candidate.map(n => clamp(n, 0, 1)) : fallback
}

const layerNames = { art: '主立绘', hair: '头发', cloth: '衣摆', blink: '眨眼', portrait: '特写', portraitBlink: '特写眨眼' }

async function readTextures(spec, textures, warnings) {
  for (const name of Object.keys(layerNames)) {
    const src = name === 'art' ? spec.src : spec[name]
    if (!src) continue
    let t
    try { t = await sourceImage(src) }
    catch (error) {
      if (name === 'art' || (name === 'portrait' && !spec.src)) throw error
      warnings.push(layerNames[name] + '图层无法读取。')
      continue
    }
    const parentName = name === 'portraitBlink' ? 'portrait' : 'art'
    if (!['art', 'portrait'].includes(name)) {
      const base = textures[parentName]
      if (!base || t.userData.sourceSize.some((n,i) => n !== base.userData.sourceSize[i])) {
        const reason = base ? '图层与' + layerNames[parentName] + '像素尺寸不同' : '缺少' + layerNames[parentName]
        warnings.push(layerNames[name] + reason + '，已停用此图层。')
        t.dispose()
        t.image?.close?.()
        continue
      }
    }
    textures[name] = t
  }
}
function releaseTextures(textures) {
  for (const t of Object.values(textures)) {
    t.dispose()
    t.image?.close?.()
  }
}

export async function inspectImage(spec) {
  const textures = {}, warnings = []
  try {
    await readTextures(spec, textures, warnings)
    const info = { animations: [], rigged: false, warnings }
    if (textures.art) {
      const p = analyze(textures)
      info.suggestedFace = p.face
      info.suggestedFaceSize = p.faceSize
      if (p.opaque) warnings.push('立绘边缘不透明。使用透明背景的 PNG 或 WebP 能更好地融入舞台。')
    }
    if (textures.portrait) {
      const p = analyze({ art: textures.portrait }, true)
      info.suggestedPortraitFace = p.face
      info.suggestedPortraitFaceSize = p.faceSize
    }
    return info
  } finally { releaseTextures(textures) }
}

// A broadcast monitor shows a still of the assembled outfit. It uses a
// separate small texture only when the subject has optional drawing layers.
function broadcastTexture(textures) {
  if(!textures.cloth&&!textures.hair)return textures.art
  const canvas=document.createElement('canvas')
  const base=textures.art.image
  const s=Math.min(1,1536/Math.max(base.width,base.height))
  canvas.width=Math.max(1,Math.round(base.width*s));canvas.height=Math.max(1,Math.round(base.height*s))
  const c=canvas.getContext('2d')
  c.imageSmoothingQuality='high'
  for(const layer of [textures.art,textures.cloth,textures.hair]){
    if(layer)c.drawImage(layer.image,0,0,canvas.width,canvas.height)
  }
  const tex=new Texture(canvas)
  tex.name='Phase FM · on-air composite'
  tex.flipY=false;tex.premultiplyAlpha=true;tex.minFilter=LinearMipmapLinearFilter
  tex.needsUpdate=true
  textures.broadcast=tex
  return tex
}

export async function imageActor(spec) {
  const textures = {}, warnings = [], meshes = []
  const root = new Group(), motionRoot = new Group()
  root.name = 'Illustration'
  root.add(motionRoot)
  let embellishment,fringe,belts,bodyPanels,closePanels
  let disposed = false
  function dispose() {
    if (disposed) return
    disposed = true
    embellishment?.dispose();fringe?.dispose();belts?.dispose()
    bodyPanels?.dispose();closePanels?.dispose()
    releaseTextures(textures)
    for (const mesh of meshes) {
      mesh.geometry.dispose()
      mesh.material.dispose()
    }
    root.removeFromParent()
    root.clear()
  }
  try {
    await readTextures(spec, textures, warnings)
    if (!textures.art) throw new Error('请先选择角色立绘。')
    const profile = analyze(textures)
    if (profile.opaque) warnings.push('立绘边缘不透明。使用透明背景的 PNG 或 WebP 能更好地融入舞台。')
    const xy = coords(spec.face, profile.face)
    const height = targetHeight(spec), h = height / profile.span
    const a = targetYaw(spec)
    const fx = (xy[0] - profile.center) * profile.aspect * h
    const fy = (profile.bottom - xy[1]) * h
    const face = centered(fx, fy, 0, a)
    const faceSize = clamp(positive(spec.faceSize, profile.faceSize), .025, 1) * h
    const lids = !textures.blink && makeEyelids(spec.eyelids, false, textures.art)
    if (lids) textures.fullLids = lids.texture
    const sheet=typeof spec.src==='string'&&!spec.fileHash&&!spec.object&&!spec.hair&&!spec.cloth&&
      textures.art.image.width===1024&&textures.art.image.height===1536
    const layered=sheet&&spec.cel===spec.id
    const full = makeLayer(textures, profile, xy, (.5 - profile.center) * profile.aspect * h, (profile.bottom - .5) * h, h, lids,layered&&spec.id)
    if(layered)bodyPanels=cutCels(full,spec.cel)
    if(sheet&&(layered||!('cel' in spec))&&silhouettes[spec.id]){
      fringe=hairCards(full,spec.id,true)
      belts=straps(full,spec.id)
    }
    meshes.push(full)
    motionRoot.add(full)
    motionRoot.rotation.y = a
    let portrait, profileP
    if (textures.portrait) {
      try {
        const tex = { art: textures.portrait, blink: textures.portraitBlink }
        profileP = analyze(tex, true)
        const fp = coords(spec.portraitFace, profileP.face)
        const hp = faceSize / clamp(positive(spec.portraitFaceSize, profileP.faceSize), .05, 1)
        const portraitLids = !tex.blink && !spec.ownPortrait && makeEyelids(spec.eyelids, true, tex.art)
        if (portraitLids) textures.portraitLids = portraitLids.texture
        const isBobo=layered&&spec.id==='bobo'&&!spec.ownPortrait&&tex.art.image.width===1536&&tex.art.image.height===1024
        portrait = makeLayer(tex, profileP, fp, fx + (.5 - fp[0]) * hp * profileP.aspect, fy + (fp[1] - .5) * hp, hp, portraitLids,isBobo&&'bobo-face')
        if(portraitLids){
          if(layered)closePanels=cutCels(portrait,spec.cel+'-face')
          embellishment=hairCards(portrait,spec.eyelids)
        }
        portrait.visible = false
        motionRoot.add(portrait)
        meshes.push(portrait)
      } catch { warnings.push('特写图层完全透明，已改用主立绘。') }
    }
    const offset = seed(spec.id) * 6
    const still = spec.animation === 'still' || spec.object
    const info = {
      animations: [], rigged: false, warnings,
      suggestedFace: profile.face, suggestedFaceSize: profile.faceSize,
      suggestedPortraitFace: profileP?.face, suggestedPortraitFaceSize: profileP?.faceSize,
      width: (profile.right - profile.left) * h * profile.aspect, depth: 0,
      contacts: profile.contacts?.map(p=>[p.x*height,p.spread*height,p.weight]),
      center: centered(((profile.left + profile.right) * .5 - profile.center) * profile.aspect * h, height * .5, 0, a).toArray()
    }
    function update({ time = 0, grade = 'A', shot = 'wide', active = true, light = 1, ghost, ghostColor, zOrder = 0 } = {}) {
      if (disposed) return
      const motion = time + offset
      const close = !!portrait && active && (shot === 'face' || shot === 'detail' ||
        (shot === 'accessory' && artwork.portraitFace[1] + artwork.portraitFaceSize * 2.84 < .985))
      full.visible = !close
      if (portrait) portrait.visible = close
      const displayed = close ? portrait : full
      displayed.renderOrder=zOrder
      const eventTime = hit({grade})
      const movement=still?0:time
      const panels=close?closePanels:bodyPanels
      panels?.tick(movement,still,time-eventTime,zOrder)
      if(close){
        embellishment?.tick(movement,still?1:1-eyeTiming(spec.eyelids,time),1,zOrder)
      }else if(fringe){
        const fade=clamp((time-eventTime+.016)/.19,0,1)
        const eyes=still?1:spec.eyelids?1-eyeTiming(spec.eyelids,time):1-blink(motion)
        fringe.tick(movement,eyes,fade,zOrder)
        belts?.tick(movement,fade,zOrder)
      }
      setHologram(displayed.material.uniforms, time, ghost, ghostColor)
      layerTime(displayed, time, motion, grade, light, eventTime, still, spec.eyelids)
      // The pose pivots about the sole. The independent panels inherit this motion.
      motionRoot.rotation.z = still ? 0 : .0034 * Math.sin(1.73 * motion) + .0017 * Math.sin(.98 * motion + .54)
    }
    const artwork = {
      full: broadcastTexture(textures), portrait: portrait && textures.portrait, face: xy,
      faceSize: faceSize / h,
      portraitFace: portrait && coords(spec.portraitFace, profileP.face),
      portraitFaceSize: portrait && clamp(positive(spec.portraitFaceSize, profileP.faceSize), .05, 1)
    }
    return { root, height, face, faceSize, flat: true, update, info, dispose, artwork }
  } catch (error) {
    dispose()
    throw error
  }
}
