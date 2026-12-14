// Reproducible self-contained, offline HTML. All packed public assets are
// decoded to same-origin Blob URLs on first access. The static site build
// uses relative paths instead and can cache individual files.
import {build} from 'vite'
import {deflateRawSync} from 'node:zlib'
import fs from 'node:fs/promises'
import path from 'node:path'
const viewer=process.env.VIEWER==='1'
const {output}=await build({mode:viewer?'viewer':'production',configFile:false,base:'./',logLevel:'error',build:{
  target:'es2022',cssCodeSplit:false,copyPublicDir:false,modulePreload:false,assetsInlineLimit:1e7,
  write:false,reportCompressedSize:false,rollupOptions:{output:{inlineDynamicImports:true}}
}})
const files=Object.fromEntries(output.map(a=>[a.fileName,a]))
const types={'.webp':'image/webp','.png':'image/png','.mp3':'audio/mpeg','.ttf':'font/ttf','.woff2':'font/woff2','.mp4':'video/mp4','.glb':'model/gltf-binary','.bin':'application/octet-stream'}
const pack={}
const notes=[]
for(const f of await fs.readdir('public',{recursive:true})){
  const ext=path.extname(f)
  if(ext==='.txt')notes.push(f+'\n'+await fs.readFile('public/'+f,'utf8'))
  if(!types[ext])continue
  const raw=await fs.readFile('public/'+f)
  // The private viewer has a 64 MiB ceiling. Keep the original vertices,
  // textures and H.264 samples; do not transcode them for preview.
  const payload=viewer&&ext==='.glb'?deflateRawSync(raw,{level:9}):raw
  pack[f.replaceAll('\\','/')]=[types[ext],payload.toString('base64'),...(payload===raw?[]:['deflate'])]
}
const js=output.filter(p=>p.type==='chunk')
if(js.length!==1)throw Error('Unexpected external script')
const css=output.find(p=>p.fileName.endsWith('.css')).source
const jsSource=js[0].code.replace(/<\/script/ig,'<\\/script')
const escape=value=>value.replaceAll('&','&amp;').replaceAll('<','&lt;')
const styles='<style>'+css+'</style>'
let html=files['index.html'].source
  .replace(/<script[^>]+src=[^>]+><\/script>/g,'')
  .replace(/<link rel="stylesheet" [^>]+>/g,'')
  .replace('</head>',()=>styles+'</head>')
let script='<script>window.PHASE_PACK='+JSON.stringify(pack)+'</script>'
let body='<script type="module">'+jsSource+'</script>'
const text='<div hidden>'+escape(notes.join('\n\n'))+'</div>'
const dest=process.argv[2]||(viewer?'release/viewer/index.html':'release/PHASE-FM.html')
if(viewer){
  // The page is distributed with supporting files. All uploaded drawings,
  // model textures and music still resolve to same-origin object URLs.
  const viewerCSS=await fs.readFile('tools/viewer.css','utf8')
  html=html.replace('</head>',()=>'<style>'+viewerCSS+'</style></head>')
  const folder=path.dirname(dest)
  await fs.mkdir(folder,{recursive:true})
  const vectors=['window.PHASE_PACK = {};\n']
  // Store exact common blocks of the different grade masters once. All
  // references are resolved before the application can consume a URL.
  const blocks=new Map()
  for(const [key,[mime,data,codec]] of Object.entries(pack)){
    const item='window.PHASE_PACK['+JSON.stringify(key)+']'
    // 36 KiB of video per base64 block keeps the shared opening frames
    // reusable up to each grade's cut, with room for the new face meshes.
    const limit=mime==='video/mp4'?49152:6800000
    for(let start=0;start<data.length;start+=limit){
      const slice=data.slice(start,start+limit)
      const video=mime==='video/mp4'
      const value=(video&&blocks.get(slice))||JSON.stringify(slice)
      const header=JSON.stringify(mime)+','
      const tail=codec?','+JSON.stringify(codec):''
      const part=item+(start?'[1]+='+value:'=['+header+value+tail+']')+';\n'
      if(vectors.at(-1).length+part.length>7600000)vectors.push('')
      vectors[vectors.length-1]+=part
      if(video&&!blocks.has(slice))blocks.set(slice,item+'[1].slice('+start+','+(start+slice.length)+')')
    }
  }
  script=''
  for(const [i,part] of vectors.entries()){
    await fs.writeFile(folder+'/pack-'+i+'.js',part)
    script+='<script src="./pack-'+i+'.js"></script>'
  }
  await fs.writeFile(folder+'/studio.js',(await fs.readFile('tools/store-viewer.js','utf8'))+'\n;\n'+js[0].code)
  body='<script type="module" src="./studio.js"></script>'
}
html=html.replace('</body>',()=>text+script+body+'</body>')
await fs.mkdir(path.dirname(dest),{recursive:true})
await fs.writeFile(dest,html,'utf8')
console.log('HTML',dest,'packed',Object.keys(pack).length,'assets',Math.round(Buffer.byteLength(html)/10485.76)/100,'MiB')
