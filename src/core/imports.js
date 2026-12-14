// Read the bytes while the picker still owns them. A File handed to us by a
// browser may otherwise stay backed by a path in Downloads. Renaming or
// replacing that path must not invalidate a saved cast member.
export async function snapshot(selected) {
  if(!selected?.size)throw Error('文件为空，请重新选择')
  try {
    const bytes=await selected.arrayBuffer()
    return new File([bytes],selected.name,{type:selected.type,lastModified:selected.lastModified})
  }catch {
    throw Error('无法读取这份本机文件，请重新选择')
  }
}
const cap=22.44
async function getDuration(file){
  const url=URL.createObjectURL(file)
  const audio=document.createElement('audio')
  try{
    audio.preload='metadata'
    return await new Promise(resolve=>{
      const timer=setTimeout(()=>resolve(0),5200)
      const finish=()=>{clearTimeout(timer);resolve(Number.isFinite(audio.duration)?audio.duration:0)}
      audio.onloadedmetadata=finish;audio.onerror=finish
      audio.src=url
    })
  }finally{
    audio.onloadedmetadata=audio.onerror=null
    audio.removeAttribute('src');audio.load();URL.revokeObjectURL(url)
  }
}
function wav(audio,ch,count){
  const bytes=44+2*ch*count
  const data=new DataView(new ArrayBuffer(bytes))
  const four=(n,str)=>{for(let i=0;i<str.length;i++)data.setUint8(n+i,str.charCodeAt(i))}
  four(0,'RIFF');data.setUint32(4,bytes-8,true);four(8,'WAVEfmt ')
  data.setUint32(16,16,true);data.setUint16(20,1,true);data.setUint16(22,ch,true)
  data.setUint32(24,48000,true);data.setUint32(28,48000*ch*2,true)
  data.setUint16(32,ch*2,true);data.setUint16(34,16,true);four(36,'data')
  data.setUint32(40,bytes-44,true)
  for(let i=0;i<ch;i++){
    const channel=audio.getChannelData(i)
    for(let j=0;j<count;j++){
      const v=Math.max(-1,Math.min(1,channel[j]))*Math.min(1,(count-j)/3840)
      data.setInt16(44+(j*ch+i)*2,Math.round(v*32767),true)
    }
  }
  return data.buffer
}
export async function voiceCopy(selected) {
  const duration=await getDuration(selected)
  if((duration>0&&duration<=cap+.001)||(!duration&&selected.size<1024*1024)){
    return {file:await snapshot(selected),trimmed:false}
  }
  const count=Math.round(cap*48000),mix=new OfflineAudioContext(2,count,48000)
  function add(buffer,time){
    const node=mix.createBufferSource();node.buffer=buffer;node.connect(mix.destination)
    node.start(time)
  }
  let input
  try{
    const {Input,BlobSource,ALL_FORMATS,AudioBufferSink}=await import('mediabunny')
    input=new Input({source:new BlobSource(selected),formats:ALL_FORMATS})
    const track=await input.getPrimaryAudioTrack()
    if(!track||!await track.canDecode())throw Error('decoder')
    let offset=null
    for await (const {timestamp,buffer} of new AudioBufferSink(track).buffers(0,cap+.2)) {
      offset??=timestamp
      if(timestamp-offset>=cap)break
      add(buffer,Math.max(0,timestamp-offset))
    }
    if(offset==null)throw Error('empty')
  }catch{
    // Bound decoding on legacy browsers that only implement whole-file WebAudio.
    if(duration>120||!duration||selected.size>32000000)throw Error('浏览器无法分段解码此文件，请先截取前 22 秒的 WAV、MP3 或 M4A')
    const fallback=new OfflineAudioContext(2,count,48000)
    let source
    try{source=await fallback.decodeAudioData(await selected.arrayBuffer())}
    catch{throw Error('声音无法解码，请换用 WAV、MP3 或 M4A')}
    const node=fallback.createBufferSource();node.buffer=source;node.connect(fallback.destination);node.start(0)
    const result=await fallback.startRendering()
    return finish(result)
  }finally{input?.dispose()}
  return finish(await mix.startRendering())
  function finish(buffer){
    const body=wav(buffer,2,count)
    return {file:new File([body],selected.name.replace(/\.[^.]+$/,'')+'-22s.wav',{type:'audio/wav'}),trimmed:true}
  }
}
