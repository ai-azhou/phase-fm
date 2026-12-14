// Offline ambient occlusion. Orthographic depth rasters on an equal-area sphere
// produce soft, vertex-baked contact shadows without a realtime shadow pass.
export function bakeAO(model, samples = 44) {
  const groups=Object.values(model.groups)
  const total=groups.reduce((acc,g)=>acc+g.p.length/3,0)
  const p=new Float32Array(total*3), n=new Float32Array(total*3)
  const indices=[]
  let offset=0
  for(const group of groups){
    p.set(group.p,offset*3)
    n.set(group.n,offset*3)
    if(!['ink','cyan','warm','pearl','blue'].includes(group.key))for(const i of group.i)indices.push(i+offset)
    offset+=group.p.length/3
  }
  const proj=new Float32Array(total*3)
  const weight=new Float32Array(total), occluded=new Float32Array(total)
  const dim=1280
  const depth=new Float32Array(dim*dim)
  const scale=dim/2130
  for(let sample=0;sample<samples;sample++){
    const az=sample*Math.PI*(3-Math.sqrt(5))
    const dy=(sample+.5)*2/samples-1
    const radius=Math.sqrt(1-dy*dy), sin=Math.sin(az), cos=Math.cos(az), dx=cos*radius,dz=sin*radius
    depth.fill(-1e10)
    for(let k=0;k<total*3;k+=3){
      const x=p[k],y=p[k+1]-900,z=p[k+2]
      proj[k]=(x*sin-z*cos)*scale+dim*.5
      proj[k+1]=(-x*dy*cos+y*radius-z*dy*sin)*scale+dim*.5
      proj[k+2]=x*dx+y*dy+z*dz
    }
    for(let t=0;t<indices.length;t+=3){
      const a=indices[t]*3,b=indices[t+1]*3,c=indices[t+2]*3
      const x=proj[a],y=proj[a+1],z=proj[a+2], bx=proj[b]-x,by=proj[b+1]-y,bz=proj[b+2]-z,cx=proj[c]-x,cy=proj[c+1]-y,cz=proj[c+2]-z
      const det=bx*cy-by*cx
      if(det<.001)continue
      const xmin=Math.max(0,Math.ceil(x+Math.min(0,bx,cx))), xmax=Math.min(dim-1,Math.floor(x+Math.max(0,bx,cx)))
      const ymin=Math.max(0,Math.ceil(y+Math.min(0,by,cy))), ymax=Math.min(dim-1,Math.floor(y+Math.max(0,by,cy)))
      const du=cy/det,dv=-by/det
      for(let py=ymin;py<=ymax;py++){
        let u=((xmin-x)*cy-(py-y)*cx)/det,v=((py-y)*bx-(xmin-x)*by)/det
        for(let px=xmin;px<=xmax;px++,u+=du,v+=dv){
          if(u<0||v<0||u+v>1)continue
          const d=z+bz*u+cz*v, id=py*dim+px
          if(depth[id]<d)depth[id]=d
        }
      }
    }
    for(let i=0;i<total;i++){
      const k=i*3, dot=dx*n[k]+dy*n[k+1]+dz*n[k+2]
      if(dot<.03)continue
      const d=depth[Math.round(proj[k+1])*dim+Math.round(proj[k])]-proj[k+2]
      weight[i]+=dot
      if(d>3.2)occluded[i]+=dot*Math.min(1,(d-3.2)*.19)*(.56+.44/(1+(d/257)**2))
    }
  }
  offset=0
  for(const group of groups){
    const skip=['ink','cyan','pearl','warm','blue'].includes(group.key)
    if(!skip)for(let i=0;i<group.c.length;i+=3) {
      const v=offset+i/3
      const ratio=occluded[v]/Math.max(.01,weight[v])
      const gain=Math.max(.17,Math.pow(1-ratio*.91,1.65))
      group.c[i]*=gain
      group.c[i+1]*=gain
      group.c[i+2]*=gain*.95+.05
    }
    offset+=group.p.length/3
  }
}
