// Prepare the LAN launcher and an allowlist of the production web files.
import fs from 'node:fs/promises'
import path from 'node:path'
import {createHash} from 'node:crypto'
const out=process.argv[2]||'release/PHASE-FM'
await fs.mkdir(out+'/server',{recursive:true})
const manifest={}
for(const file of (await fs.readdir('dist',{recursive:true})).sort()){
  const name=file.replaceAll('\\','/')
  if(!(await fs.stat('dist/'+file)).isFile() || name.split('/').some(s=>s.startsWith('.')))continue
  const data=await fs.readFile('dist/'+file)
  manifest[name]=createHash('sha256').update(data).digest('hex')
  await fs.mkdir(out+'/site/'+path.dirname(name),{recursive:true})
  await fs.writeFile(out+'/site/'+name,data)
}
for (const f of ['qrcodegen.py','serve.py'])await fs.copyFile('tools/lan/'+f,out+'/server/'+f)
await fs.copyFile('tools/lan/open.command',out+'/手机打开.command')
await fs.chmod(out+'/手机打开.command',0o755)
await fs.writeFile(out+'/server/files.json',JSON.stringify(manifest,null,2))
console.log('Static bundle',out,Object.keys(manifest).length,'files')
