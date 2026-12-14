// One lacquer, three pressings. The paper label and runout marks turn on
// the disc, but the broad bands of reflected light stay under the lamps.
import {PI,TAU,surface,gradient,star,dot,line,shine,txt,rnd,poly} from './paint.js'

const R=384, diameter=R*2
function sheet() {
  const g=surface(diameter,diameter)
  g.translate(R,R)
  return g
}
function ring(g,r,begin,end,width,color) {
  g.beginPath();g.arc(0,0,r,begin,end)
  g.strokeStyle=color;g.lineWidth=width;g.stroke()
}
function grooves() {
  const g=sheet()
  const dice=rnd(6402)
  dot(g,0,0,R,'#080813')
  // Concentric cut grooves and quiet lead-ins between four songs. Keep a
  // minimum projected pitch so the distant discs do not acquire moiré.
  for(let r=140;r<374;r+=4.8){
    if([181,229,305,348].some(v=>Math.abs(v-r)<3))continue
    dot(g,0,0,r,null,dice()>.45?'#292946':'#24203e',1.4)
    dot(g,0,0,r+1.6,null,'#010109',1.7)
  }
  const lights=g.createConicGradient?.(0,0,0)??g.createLinearGradient(-R,0,R,0)
  const navy='#03041100'
  for(const [u,color] of [
    [0,'#dadcff'],[.006,'#b7c9ff91'],[.022,'#8e9fff33'],[.075,navy],
    [.117,navy],[.167,'#b497fe37'],[.19,'#d3cfffaf'],[.202,'#fdfcff'],
    [.21,'#b3b8ffd0'],[.246,'#aaa9ff2e'],[.293,navy],
    [.41,navy],[.459,'#252ffa27'],[.476,'#0f3affbb'],[.493,'#0975ff'],
    [.50,'#ffffff'],[.507,'#008fff'],[.523,'#244bffbd'],[.563,navy],
    [.613,navy],[.654,'#7765c633'],[.670,'#baaeff87'],[.697,'#f4f3ff'],
    [.731,'#a2a7ff61'],[.749,navy],[.871,navy],[.944,'#6c5fdf16'],
    [.983,'#9c99ff52'],[.993,'#adbeffb5'],[1,'#dadcff']
  ])lights.addColorStop(u,color)
  dot(g,0,0,R-8,lights)
  for(let r=139;r<373;r+=4.8){
    dot(g,0,0,r,null,'#05021553',1.8)
    dot(g,0,0,r+1.2,null,'#00011438',.9)
  }
  // Reflected energy is strongest at a grazing angle near the outer lip.
  dot(g,0,0,R-7,gradient(g,[0,0,123,0,0,R-6],['#04041061','#07091b18','#05051100']))
  for(const a of [0,PI,.4*PI,1.4*PI]){
    for(let r=140;r<370;r+=4.8){
      const arc=.006+.02*dice()
      ring(g,r+2,a-arc,a+arc*.7,1.3,'#fffefbd6')
    }
  }
  dot(g,0,0,R-3,null,gradient(g,[-260,-240,260,240],['#ffffff','#a6b2ff','#4a4667','#faf1ff']),4)
  dot(g,0,0,135,'#060711','#c8dcfc75',1.9)
  return g.canvas
}

function pressing() {
  const g=sheet(),dice=rnd(7341)
  dot(g,0,0,125,'#fff112','#ffd305',3)
  dot(g,0,0,115,null,'#211818',1.2)
  dot(g,0,0,109,null,'#120c124f',.9)
  txt(g,'PHASE.FM',0,-60,42,'#0a0a17','FM','center',132)
  txt(g,'SIDE A',0,76,23,'#131121','FM','center',88)
  for(let i=0;i<5;i++){
    const h=[7,13,16,10,6][i],x=7*i-14
    line(g,x,43-h,x,43+h,4.2,'#0c1220')
  }
  star(g,-83,0,14,'#0c1220',.04,1.5)
  poly(g,[72,-9,92,0,72,9],'#0b1014')
  for(let i=0;i<40;i++){
    g.rotate(TAU/40)
    line(g,0,109,0,i%5===0?99:106,i%5===0?3:1.5,'#090a0e')
  }
  // A few broken silver arcs and specular pits make rotation visible even
  // when the spindle graphic is edge-on. No per-frame texture noise.
  for(let i=0;i<146;i++){
    const angle=dice()*TAU
    const outer=i<95
    const r=outer?375+dice()*6:145+220*dice()
    ring(g,r,angle,angle+dice()*(outer?.03:.085),outer?2.2:1.2,outer?'#e9deffa5':'#cdcdf82e')
  }
  ring(g,131,.26,1.92,2,'#9997c3')
  ring(g,131,3.74,3.92,2,'#cdcdf8')
  return g.canvas
}

// Explicit mipmaps also work in Canvas implementations that only give
// bilinear filtering when an image is both rotated and foreshortened.
function mipChain(source) {
  const levels=[source]
  for(let n=1;n<=4;n++) {
    const w=diameter>>n,g=surface(w,w)
    g.imageSmoothingQuality='low'
    g.drawImage(levels[n-1],0,0,w,w)
    levels.push(g.canvas)
  }
  return levels
}
export function vinyl() {
  const lacquer=mipChain(grooves()),print=mipChain(pressing())
  return function spin(c,x,y,r,angle,tilt,phase,light) {
    // Orthographic projection of a cylinder. Its depth, label, lit grooves
    // and bevel all follow the same disc normal.
    const width=c.canvas.width
    const mip=r>200?(width<1100?1:0):width<1100?4:3
    c.save()
    c.imageSmoothingQuality='medium'
    c.translate(x,y)
    c.rotate(angle)
    const pitch=Math.cos(tilt),depth=r*.041*Math.sin(tilt)
    c.scale(r/R,r/R)
    const edge=depth*R/r
    c.beginPath()
    c.ellipse(0,0,R,R*pitch,0,PI,TAU)
    c.ellipse(0,edge,R,R*pitch,0,0,PI)
    c.closePath()
    c.fillStyle=gradient(c,[-R,0,R,0],['#433967','#02020c','#151224','#080811','#8876a3','#131022','#02020e'])
    c.fill();c.lineWidth=2.3;c.strokeStyle='#020829';c.stroke()
    c.scale(1,pitch)
    c.save()
    c.rotate(light)
    c.drawImage(lacquer[mip],-R,-R,diameter,diameter)
    c.restore()
    c.save()
    c.rotate(phase)
    c.drawImage(print[mip],-R,-R,diameter,diameter)
    c.restore()
    dot(c,0,0,9,'#0a0c18','#fffdd0',2.4)
    // Keep the tiny glint in screen space, on the leading bevel.
    c.restore()
    const a=PI*1.395+light
    const px=r*Math.cos(a),py=r*pitch*Math.sin(a)
    const gx=x+px*Math.cos(angle)-py*Math.sin(angle),gy=y+py*Math.cos(angle)+px*Math.sin(angle)
    const lum=.32+.66*Math.max(0,Math.cos(phase-.8))**8
    shine(c,gx,gy,r*.125,'155,195,255',lum,1.45)
    star(c,gx,gy,r*.056*lum,'#fcffff',angle+.12,1.3)
  }
}
