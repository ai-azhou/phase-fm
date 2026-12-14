// Rerun the targeted cancellation and layer tests when the production build changes.
import { preview,build } from 'vite'
import { execFile } from 'node:child_process'
import { promisify } from 'node:util'
import { resolve,join } from 'node:path'
import { readFile,writeFile } from 'node:fs/promises'
import { createHash } from 'node:crypto'
const folder=resolve(process.env.QA_DIR || 'tests/shots/QA-actors')
const outDir=join(folder,'review-build')
const opt={configFile:false,base:'./',logLevel:'error',build:{outDir,emptyOutDir:true}}
const port=+(process.env.QA_PORT||5295)
await build(opt)
const server=await preview({...opt,preview:{host:'127.0.0.1',port,strictPort:true}})
try {
  const digest=createHash('sha256').update(await readFile(join(outDir,'index.html'))).digest('hex')
  for(const test of ['cancel','layers']){
    const path='tests/actors-e2e-'+test
    const {stdout,stderr}=await promisify(execFile)(process.execPath,[path+'.mjs','http://127.0.0.1:'+port+'/'])
    console.log(stdout,stderr)
    await writeFile(path+'.log','Index SHA256 '+digest+'\n'+stdout+stderr)
  }
} finally {await server.close()}
