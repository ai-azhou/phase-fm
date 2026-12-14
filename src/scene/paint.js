import {asset} from '../core/storage.js'
export const W=1920,H=1080,PI=Math.PI,TAU=PI*2,INK='#07080e',ICE='#fbfcff',GOLD='#fff000',BLUE='#4165ff'
export const colors={S:'#ffba24',A:'#ec69ff',B:'#43bfff'}
export const clamp=(v,a=0,b=1)=>Math.max(a,Math.min(b,v))
export const lerp=(a,b,x)=>a+(b-a)*x
export const ease=(a,b,x)=>{const p=clamp((x-a)/(b-a));return p*p*(3-2*p)}
export const mixOut=v=>1-(1-clamp(v))**3
export const pad=n=>String(n).padStart(2,'0')
export function surface(w=W,h=H,opaque=false){
  const c=document.createElement('canvas');c.width=w;c.height=h
  const ctx=c.getContext('2d',{alpha:!opaque})
  ctx.imageSmoothingEnabled=true
  ctx.imageSmoothingQuality='high'
  return ctx
}
export async function fonts() {
  await Promise.all(Object.entries({'PH':'NotoBlack.woff2','FM':'Barlow-BlackItalic.ttf', 'Tune':'Smiley.woff2'}).map(async ([name,path])=>{
    const file=asset('./fonts/'+path)
    try{
      const font=new FontFace(name,'url("'+file+'")')
      await font.load()
      document.fonts.add(font)
    } catch(e){console.warn('字体未载入',name,e)}
  }))
}
export function txt(c,str,x,y,h,color=ICE,family='PH',align='left',max=4000,outline=null,sw=0){
  c.font=h+'px '+family+',"PingFang SC","Microsoft YaHei",sans-serif'
  c.textAlign=align;c.textBaseline='middle'
  if(outline&&sw){c.lineJoin='round';c.strokeStyle=outline;c.lineWidth=sw;c.strokeText(str,x,y,max)}
  c.fillStyle=color;c.fillText(str,x,y,max)
}
export function rect(c,x,y,w,h,r=0,fill=INK,stroke=null,sw=1){
  c.beginPath();if(r)c.roundRect(x,y,w,h,r);else c.rect(x,y,w,h)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.lineWidth=sw;c.strokeStyle=stroke;c.stroke()}
}
export function line(c,x0,y0,x1,y1,w,color) {
  c.beginPath();c.moveTo(x0,y0);c.lineTo(x1,y1);c.lineWidth=w;c.strokeStyle=color;c.stroke()
}
export function poly(c,pts,fill=INK,stroke=null,sw=1) {
  c.beginPath();c.moveTo(pts[0],pts[1]);for(let i=2;i<pts.length;i+=2)c.lineTo(pts[i],pts[i+1]);c.closePath()
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
}
export function dot(c,x,y,r,fill=INK,stroke=null,sw=1){
  c.beginPath();c.arc(x,y,r,0,TAU)
  if(fill){c.fillStyle=fill;c.fill()}
  if(stroke){c.strokeStyle=stroke;c.lineWidth=sw;c.stroke()}
}
export function gradient(c,p,stops) {
  const g=p.length===4?c.createLinearGradient(...p):c.createRadialGradient(...p)
  stops.forEach((s,i)=>Array.isArray(s)?g.addColorStop(...s):g.addColorStop(i/(stops.length-1),s));return g
}
export function shine(c,x,y,r,col='255,252,226',opacity=1,stretch=1) {
  if(r<1||opacity<=0)return
  c.save();c.translate(x,y);c.scale(stretch,1);c.globalAlpha*=clamp(opacity)
  c.globalCompositeOperation='lighter'
  dot(c,0,0,r,gradient(c,[0,0,0,0,0,r],[0,.16,.44,1].map((t,i)=>[t,'rgba('+col+','+[.95,.57,.15,0][i]+')'])))
  c.restore()
}
export function star(c,x,y,r,color,turn=0,aspect=1) {
  if(r<.01)return
  c.save();c.translate(x,y);c.rotate(turn);c.scale(r,r*aspect)
  c.beginPath();c.moveTo(0,-1);for(let i=0;i<4;i++){c.quadraticCurveTo(.07,-.06,1,0);c.rotate(1.5707963)}
  c.fillStyle=color;c.fill();c.restore()
}
export function capsule(c,x,y,w,h,fill,stroke=INK,sw=5){rect(c,x,y,w,h,h*.5,fill,stroke,sw)}
export function rnd(seed){
  return ()=>{seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
}
export function stripes(c,x,y,width,height,color,spacing,thickness=4) {
  c.save();c.beginPath();c.rect(x,y,width,height);c.clip()
  for(let i=x-height;i<x+width+height;i+=spacing)line(c,i,y+height,i+height*.54,y,thickness,color)
  c.restore()
}
export function arrow(c,x,y,r,col,wide=1){
  poly(c,[x-r*.52,y-r,x+.13*r,y-r,x+.78*r*wide,y,x+.05*r,y+r,x-r*.62,y+r,x,y],col)
}
export function local(c,x,y,fn,s=1,angle=0){
  c.save();c.translate(x,y);if(angle)c.rotate(angle);if(s!==1)c.scale(s,s);fn();c.restore()
}
export function eq(c,x,y,n,amplitude,thick,gap,t=0,color=ICE) {
  for(let i=0;i<n;i++){
    const v=(.61+.3*Math.sin(.43*i+1.8*t)+.09*Math.cos(i*.934-t*5))*(.67+.34*Math.sin(2*i-5*t)*Math.sin(i*.66+t))
    const h=Math.max(thick,v*amplitude)
    rect(c,x+(thick+gap)*i,y-h/2,thick,h,thick*.3,color)
  }
}
export function logo(c,x,y,s=1) {
  local(c,x,y,()=>{
    c.lineJoin='round';c.lineCap='round'
    c.save();c.transform(1,0,-.19,1,0,0)
    const a=[24,49,67,38,53,24]
    a.forEach((h,i)=>line(c,8+i*12,-h/2,8+i*12,h/2,8.2,GOLD))
    c.restore()
    txt(c,'PHASE',97,-1,65,ICE,'FM','left',162)
    txt(c,'FM',266,-1,65,GOLD,'FM','left',75)
    dot(c,257,17,4,ICE)
  },s)
}
