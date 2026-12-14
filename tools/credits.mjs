import fs from 'node:fs/promises'
const names=['lit','lit-html','lit-element','@lit/reactive-element','lucide','fflate','three']
const rows=['PHASE FM　|　午夜调频\n\n界面、图标与图形库的第三方许可。音视频、解码器与字体另附说明。\n']
for (const name of names){
  const root='node_modules/'+name+'/'
  const {version}=JSON.parse(await fs.readFile(root+'package.json','utf8'))
  const license=await fs.readFile(root+'LICENSE','utf8')
  rows.push(name+' @ '+version+'\n\n'+license.trim())
}
await fs.writeFile('public/NOTICE.txt',rows.join('\n\n------------------------\n\n')+'\n')
