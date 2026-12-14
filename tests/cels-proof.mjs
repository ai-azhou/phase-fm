// Exercise the shipped illustrations in an isolated renderer without loading
// the optional GLB files or touching a user's card library.
import assert from 'node:assert/strict'
import {mkdir,writeFile} from 'node:fs/promises'
import {chromium} from 'playwright'
const browser=await chromium.launch({channel:'chrome',headless:true})
const out='tests/shots/'+(process.env.NAME||'cels')
const page=await browser.newPage({viewport:{width:1366,height:768}})
const errors=[],models=[]
page.on('pageerror',e=>errors.push(e.message))
page.on('console',m=>{if(m.type()==='error')errors.push(m.text().slice(0,220))})
page.on('request',r=>{if(r.url().endsWith('.glb'))models.push(r.url())})
try{
  await mkdir(out,{recursive:true})
  await page.goto('http://127.0.0.1:'+(process.env.PORT||5280)+'/tests/actors.html')
  await page.waitForFunction(()=>window.ready)
  const checks={}
  for(const id of ['aya','rix','jin','nova','echo','nix','bobo']){
    const proof=await page.evaluate(async id=>{
      const {builtins}=await import('../src/core/pool.js')
      const {patterns}=await import('../src/actors/cels.js')
      const member=builtins.find(c=>c.id===id).actors[0]
      const spec={...member,src:'/'+member.src.slice(2)}
      for(const key of ['portrait','blink'])if(member[key])spec[key]='/'+member[key].slice(2)
      const report=await window.loadActor(id,spec)
      const stages=[]
      const cuts=member.portrait?['full','face']:['full']
      const image=key=>window.capture({w:key==='face'?1200:768,h:key==='face'?675:1060,light:1,shot:key,depth:key==='face'?1.12:.92,time:5.31,grade:'S'})
      for(const shot of cuts){
        const key=shot==='face'?id+'-face':id
        const art=window.actor.root.children[0].children[+(shot==='face')]
        const panels=art.children.filter(c=>c.name.startsWith('Cel · '))
        const strands=art.children.find(m=>m.geometry.hasAttribute('pigment')&&m.geometry.attributes.position.count>=50)
        const verts=()=>[...panels,...(strands?[strands]:[])].map(p=>Array.from(p.geometry.attributes.position.array))
        let coverage=0
        for(const mesh of [art,...panels]){
          const attr=mesh.geometry.attributes.uv,idx=mesh.geometry.index.array
          for(let j=0;j<idx.length;j+=3){
            const [a,b,c]=idx.subarray(j,j+3)
            const du=v=>attr.getX(v)-attr.getX(a),dv=v=>attr.getY(v)-attr.getY(a)
            coverage+=Math.abs(du(b)*dv(c)-du(c)*dv(b))*.5
          }
        }
        const tick=time=>window.actor.update({time,shot,grade:'S',zOrder:4})
        tick(3.16)
        const first=verts()
        let movement=0,depth=0,rootShift=0
        for(let j=0;j<=120;j++){
          tick(j/10)
          verts().forEach((frame,k)=>frame.forEach((v,i)=>{
            // Each hair strip has 25 pairs of 3D vertices. Check every root.
            if(k<panels.length?i<6:i%(25*2*3)<6)rootShift=Math.max(rootShift,Math.abs(v-first[k][i]))
            movement=Math.max(movement,Math.abs(v-first[k][i]))
            if(i%3===2)depth=Math.max(depth,Math.abs(v))
          }))
        }
        tick(3.16)
        const restored=JSON.stringify(verts())===JSON.stringify(first)
        // Sample each free edge at source resolution. Opaque pixels here
        // would detach from another piece of clothing or the character.
        const img=art.material.uniforms.art.value.image
        const cv=document.createElement('canvas')
        cv.width=img.width;cv.height=img.height
        const g=cv.getContext('2d')
        g.drawImage(img,0,0)
        const rgba=g.getImageData(0,0,cv.width,cv.height).data
        let maxBorder=0
        function measure([x,y],[x2,y2]){
          const n=Math.ceil(Math.hypot(x2-x,y2-y))
          for(let i=0;i<=n;i++){
            const u=Math.round(x+(x2-x)*i/n),v=Math.round(y+(y2-y)*i/n)
            maxBorder=Math.max(maxBorder,rgba[(v*cv.width+u)*4+3])
          }
        }
        for(const {rows,vertical} of patterns[key]||[]){
          const point=(x,y)=>vertical?[y,x]:[x,y]
          for(let i=1;i<rows.length;i++){
            const [x,y,z]=rows[i-1],[u,v,w]=rows[i]
            measure(point(x,y),point(u,v));measure(point(x,z),point(u,w))
          }
          const [x,y,z]=rows.at(-1)
          measure(point(x,y),point(x,z))
        }
        let mascot=false
        if(id==='bobo'){
          const u=art.material.uniforms
          tick(10.04)
          const shut=u.closeEyes.value
          tick(10.54)
          mascot=art.material.defines.BOBO_DJ===1&&shut===1&&u.closeEyes.value===0&&u.djTime.value===10.54
        }
        stages.push({key,mascot,panels:panels.length,strands:!!strands,coverage,restored,maxBorder,movement,depth,rootShift,light:!!art.material.defines.NIX_DISPLAY,blink:!!art.material.defines.HAS_BLINK,still:image(shot)})
      }
      return {report,stages}
    },id)
    assert.ok(proof.report.flat)
    assert.deepEqual(proof.report.info.warnings,[])
    for(const {key,still,...result} of proof.stages){
      if(key==='nix')assert.ok(result.light&&result.blink)
      else if(key.startsWith('bobo')){
        assert.ok(result.mascot,key+' DJ and blink')
        if(key==='bobo')assert.ok(result.panels===1&&result.movement>.001&&result.depth>.0001)
      }
      else assert.ok(result.strands&&(key==='aya-face'||result.panels>0)&&result.movement>.001&&result.depth>.0001,key)
      assert.ok(Math.abs(1-result.coverage)<1e-6,key+' drawing coverage')
      assert.ok(result.restored&&result.rootShift===0&&result.maxBorder<=10,key)
      checks[key]=result
      console.log(key,result.panels,'pieces, max motion',result.movement.toFixed(4),'alpha at free edge',result.maxBorder)
      await writeFile(out+'/'+key+'.png',Buffer.from(still.split(',')[1],'base64'))
    }
  }
  await writeFile(out+'/report.json',JSON.stringify(checks,null,2))
  assert.deepEqual(models,[])
  assert.deepEqual(errors,[])
  console.log('PASS 7 default illustrations, 4 close-ups, no model requests')
}finally{if(errors.length)console.error(errors);await browser.close()}
