// Decode and inspect the saved file produced by tests/actors-e2e.mjs.
import { execFileSync } from 'node:child_process'
import { mkdir, writeFile } from 'node:fs/promises'
import { writeFileSync,appendFileSync } from 'node:fs'
import { join,resolve } from 'node:path'
import assert from 'node:assert/strict'
const folder = resolve(process.env.QA_DIR || 'tests/shots/QA-actors')
const file = join(folder,'actors-10x.mp4')
const frames = join(folder,'video')
const logPath = join(folder,'actors-e2e-verify'+(process.env.QA_LABEL||'')+'.log')
await mkdir(frames,{recursive:true})
writeFileSync(logPath,'')
const run=(program,args)=>execFileSync(program,args,{encoding:'utf8',maxBuffer:8*1024*1024})
const log=(...msg)=>{console.log(...msg);appendFileSync(logPath,msg.map(s=>typeof s==='string'?s:JSON.stringify(s)).join(' ')+'\n')}
const meta=JSON.parse(run('ffprobe',['-v','error','-show_streams','-show_format','-of','json',file]))
const v=meta.streams.find(s=>s.codec_type==='video')
const a=meta.streams.find(s=>s.codec_type==='audio')
const metadata=[v.codec_name,v.width,v.height,v.avg_frame_rate,+v.nb_frames,a.codec_name,+a.sample_rate,a.channels]
log('Video and audio streams',metadata)
assert.deepEqual(metadata,['h264',1536,864,'30/1',2808,'aac',48000,2])
log('Duration',+v.duration,+a.duration,'bytes',+meta.format.size)
assert(Math.abs(+v.duration-93.6)<.01)
assert(Math.abs(+v.duration-+a.duration)<.06)
await writeFile(join(folder,'metadata.json'),JSON.stringify(meta,null,2))
run('ffmpeg',['-y','-nostdin','-hide_banner','-v','error','-xerror','-i',file,'-map','0:v','-map','0:a','-f','null','-'])
log('Decoded all audio & video without error')
const sound=execFileSync('ffmpeg',['-v','error','-nostdin','-i',file,'-vn','-ac','1','-ar','16000','-f','s16le','-'],{maxBuffer:4*1024*1024})
for (const [name,start,end] of [['intro',0,12],['M7-card',16.25,19.15],['奶蛙',36.95,61.25],['NIX-3',61.8,86.1],['results',90.1,93.6]]){
  const values=new Int16Array(sound.buffer,sound.byteOffset,sound.byteLength/2).slice(Math.round(start*16000),Math.round(end*16000))
  const rms=Math.sqrt(values.reduce((sum,x)=>sum+x*x,0)/values.length)/32768
  log(name,'audio RMS (dBFS)',+(20*Math.log10(rms)).toFixed(2))
  assert(rms>.001)
}
// Sample each card at its pose, with both S sequences and their tower passes.
const times=[.33,5.1,10.22,15.2,18.65,22.1,25.55,29,32.45,35.9,
  37.25,39.35,42.26,47.58,53.65,58.27,62.10,64.43,67.11,72.43,78.50,83.12,89.05,92.33]
for(const [index,t] of times.entries()){
 const frame=join(frames,'shot-'+String(index).padStart(2,'0')+'.jpg')
 run('ffmpeg',['-y','-nostdin','-v','error','-ss',String(t),'-i',file,'-frames:v','1','-q:v','2',frame])
}
run('ffmpeg',['-y','-nostdin','-v','error','-i',join(frames,'shot-%02d.jpg'),'-vf','scale=512:288,tile=4x6:padding=3:margin=3:color=0x202020','-frames:v','1','-q:v','2',join(folder,'verification.jpg')])
log('Saved',times.length,'sample frames for visual inspection at',times,'seconds')
// Scan the entire mono downmix for exactly one custom two-tone cue.
// Slot nine starts its voice 60 ms after the trio's impact at 63.60 s.
const pcm=new Int16Array(sound.buffer,sound.byteOffset,sound.byteLength/2)
function magnitude(t,f,n=640){
  const first=Math.max(0,Math.round(t*16000)-n/2)
  let k1=0,k2=0
  const w=2*Math.PI*f/16000,coeff=2*Math.cos(w)
  for(let i=0;i<n;i++){
    const k=(pcm[first+i]||0)/32768+coeff*k1-k2
    k2=k1;k1=k
  }
  return 2*Math.sqrt(Math.max(0,k1*k1+k2*k2-coeff*k1*k2))/n
}
for(const [f,expectedStart] of [[1243,63.66],[1979,63.96]]){
  const found=[]
  let ambientPeak=0
  for(let i=5;i<Math.floor(pcm.length/80)-5;i++){
    const t=i/200,x=magnitude(t,f)
    if(t<expectedStart-.08||t>expectedStart+.38)ambientPeak=Math.max(ambientPeak,x)
    if(x>.12)found.push(t)
  }
  const peak=magnitude(expectedStart+.13,f,1920)
  log('Custom WAV',f,'Hz, expected',expectedStart,'s. Observed',found[0],'to',found.at(-1),'s. Tone magnitude',+peak.toFixed(3),'peak elsewhere',+ambientPeak.toFixed(3))
  assert(peak>.15&&ambientPeak<.12)
  assert(Math.abs(found[0]-expectedStart)<.06)
  assert(Math.abs(found.at(-1)-(expectedStart+.3))<.09)
  assert(found.length>=38)
}
log('PASS. Both custom tones present once at their intended cue times.')
