// Test the private preview's lossless transport against the checked-in bytes.
import fs from 'node:fs/promises'
import assert from 'node:assert/strict'
import vm from 'node:vm'
import {inflateSync} from 'fflate'
const base='release/viewer/'
const html=await fs.readFile(base+'index.html','utf8')
const loaded={window:{}}
let total=Buffer.byteLength(html)+ (await fs.stat(base+'studio.js')).size
for(const [,name] of html.matchAll(/src="\.\/(pack-\d+\.js)"/g)){
  const script=await fs.readFile(base+name,'utf8')
  total+=Buffer.byteLength(script)
  vm.runInNewContext(script,loaded)
}
const packed=loaded.window.PHASE_PACK
for(const [key,[,data,codec]]of Object.entries(packed)){
  const bytes=Buffer.from(data,'base64')
  const asset=codec==='deflate'?inflateSync(bytes):bytes
  assert.ok((await fs.readFile('public/'+key)).equals(asset),key)
}
for(const f of await fs.readdir('public',{recursive:true})){
  if(/\.(mp4|glb|mp3|webp|woff2|ttf|png)$/.test(f))assert.ok(packed[f.replaceAll('\\','/')],f)
}
console.log(Object.keys(packed).length,'assets identical. Total',total,'bytes')
assert.ok(total<=64*1024*1024)
