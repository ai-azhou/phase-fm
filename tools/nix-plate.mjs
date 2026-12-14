// Bake a default layered illustration from our own optional NIX rig.
// From the project root run node tools/nix-plate.mjs after building nix.glb.
import {createServer} from 'vite'
import {chromium} from 'playwright'
import {writeFile} from 'node:fs/promises'
import assert from 'node:assert/strict'
const server=await createServer({configFile:false,logLevel:'error',server:{host:'127.0.0.1',port:5375,strictPort:true,hmr:false,watch:null}})
let browser
try{
  await server.listen()
  browser=await chromium.launch({channel:'chrome',headless:true})
  const page=await browser.newPage({viewport:{width:1024,height:1536}})
  const template=await server.transformIndexHtml('/nix.html',`<html><body><script type="module">
    import * as T from 'three'
    import {RoomEnvironment} from 'three/addons/environments/RoomEnvironment.js'
    import {createActor} from '/src/actors/index.js'
    Object.assign(window,{T,RoomEnvironment,createActor})
  </script></body></html>`)
  await page.route('**/nix.html',route=>route.fulfill({contentType:'text/html',body:template}))
  await page.goto('http://127.0.0.1:5375/nix.html')
  await page.waitForFunction(()=>window.createActor)
  const result=await page.evaluate(async()=>{
    const painter=new T.WebGLRenderer({antialias:true,alpha:true,preserveDrawingBuffer:true})
    painter.setSize(2048,3072)
    const scene=new T.Scene(),box=new T.PMREMGenerator(painter),room=new RoomEnvironment()
    scene.environment=box.fromScene(room).texture
    box.dispose();room.dispose()
    scene.environmentIntensity=.52
    const robot=await createActor({kind:'model',id:'nix',src:'/actors/nix.glb'})
    scene.add(robot.root)
    scene.add(new T.HemisphereLight(0xb3ccff,0xd5baff,1.12))
    for (const [color,k,x,y,z] of [[0xffe5c9,2.35,-3,3,2],[0xc4c7ff,.7,3,2,1],[0x76cbff,3,-2,1,-2],[0xff3586,5,2,2,-3]]){
      const l=new T.DirectionalLight(color,k)
      l.position.set(x,y,z)
      scene.add(l)
    }
    const camera=new T.OrthographicCamera(-.633,.633,.95,-.95,.01,100)
    camera.position.set(0,1.1,3.9)
    camera.lookAt(0,.91,0)
    robot.root.rotation.y=.12
    robot.update({grade:'A',time:2.3,animation:'Idle · 待机',active:true})
    const eyes=[]
    robot.root.traverse(n=>{if(n.isBone&&/Eye$/.test(n.name))eyes.push(n)})
    if(eyes.length!==2)throw Error('NIX requires two eye nodes')
    const canvas=document.createElement('canvas')
    canvas.width=1024;canvas.height=1536
    const g=canvas.getContext('2d',{willReadFrequently:true})
    function draw(){
      painter.render(scene,camera)
      g.clearRect(0,0,1024,1536)
      g.imageSmoothingQuality='high'
      g.drawImage(painter.domElement,0,0,1024,1536)
      return g.getImageData(0,0,1024,1536)
    }
    const art=draw(),base=canvas.toDataURL('image/webp',.975)
    for(const eye of eyes)eye.scale.set(1.12,.094,1)
    const closed=draw()
    // Slice just the lit face display into an independent, opaque blink layer.
    let xmin=1024,xmax=0,ymin=1536,ymax=0
    for(let i=0;i<art.data.length;i+=4){
      if(Math.max(...[0,1,2].map(j=>Math.abs(art.data[i+j]-closed.data[i+j])))<16)continue
      const x=i/4%1024,y=Math.floor(i/4096)
      xmin=Math.min(x,xmin);ymin=Math.min(y,ymin)
      xmax=Math.max(x,xmax);ymax=Math.max(y,ymax)
    }
    g.clearRect(0,0,1024,1536)
    g.putImageData(closed,0,0,xmin-3,ymin-3,xmax+7-xmin,ymax+7-ymin)
    robot.dispose();painter.dispose()
    return {base,blink:canvas.toDataURL('image/webp',.99),bounds:[xmin,ymin,xmax,ymax]}
  })
  const [x,y,r,b]=result.bounds
  assert(x>200&&y>45&&r<800&&b<460&&r-x>100&&b-y>32)
  for(const [key,suffix] of [['base',''],['blink','-blink']]){
    const file='public/cast/nix'+suffix+'.webp'
    await writeFile(file,Buffer.from(result[key].split(',')[1],'base64'))
    console.log(file,result.bounds)
  }
}finally{await browser?.close();await server.close()}
