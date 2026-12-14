// The private viewer has an opaque origin and may lack IndexedDB. Keep the
// editable pool and the last draw in one small, atomic owner-only document.
// Media pages are immutable and content-addressed so editing a name, saving a
// new order, or replaying a draw doesn't rewrite the user's model or drawings.
// Standalone / static editions use IndexedDB directly, without these limits.
globalThis.PHASE_SHELF=(()=>{
  let db,doc,temporary=false,stored=new Map()
  const cached=new WeakMap()
  // Three raw bytes make four base64 characters. Leave room for JSON metadata.
  const span=189*1024
  const maxPages=Math.ceil(20*1024*1024/span)
  function page(hash,i){
    if(!/^[a-f0-9]{64}$/.test(hash)||!Number.isInteger(i)||i<0||i>=maxPages)throw Error('invalid id')
    return db.doc('phaseFM/current/parts/'+hash+'_'+i)
  }
  async function read({hash,count}){
    if(!Number.isInteger(count)||count<0||count>maxPages)throw Error('invalid file')
    const blocks=[]
    for(let j=0;j<count;j+=4){
      const pages=await Promise.all(Array.from({length:Math.min(4,count-j)},(_,k)=>page(hash,j+k).get()))
      for(const part of pages){
        if(!part.exists)throw Error('missing media')
        blocks.push(toBytes(part.data().bytes))
      }
    }
    const blob=new Blob(blocks)
    if(await digest(new Uint8Array(await blob.arrayBuffer()))!==hash)throw Error('bad media')
    return blob
  }
  const fromBytes=bytes=>{
    if(bytes.toBase64)return bytes.toBase64()
    let raw=''
    for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.subarray(i,i+32768))
    return btoa(raw)
  }
  const toBytes=src=>Uint8Array.fromBase64?Uint8Array.fromBase64(src):Uint8Array.from(atob(src),c=>c.charCodeAt(0))
  const digest=async bytes=>Array.from(new Uint8Array(await crypto.subtle.digest('SHA-256',bytes)),x=>x.toString(16).padStart(2,'0')).join('')
  async function release(map){
    for(const [hash,count] of map){
      for(let i=0;i<count;i++)await page(hash,i).delete().catch(()=>{})
    }
  }
  function warn(){
    temporary=true
    setTimeout(()=>{
      const n=document.querySelector('dialog[open] .dialog-toast')||document.querySelector('.toast')
      if(!n)return
      clearTimeout(n._timer)
      n.textContent='此预览无法保存当前素材，关闭页面会丢失更改。请先导出视频，长期使用请打开离线版。'
      n.classList.add('visible','warn')
      n._timer=setTimeout(()=>n.classList.remove('visible'),8500)
    },180)
  }
  return {
    async restore(profile){
      try{
        if(!['127.0.0.1','localhost'].includes(location.hostname)||!globalThis.claude?.use)throw Error('session')
        const [user,base]=await Promise.all([claude.use('user'),claude.use('db')])
        if(!base||!user||!await user.isOwner())throw Error('session')
        db=base
        doc=db.doc('phaseFM/current')
        const entry=await doc.get()
        if(!entry.exists)return {data:profile(),memory:false}
        const snap=entry.data()
        if(![1,2].includes(snap.version))throw Error('snapshot')
        const raw=[]
        if(snap.version===1)for(const s of snap.objects)raw.push(toBytes(s))
        else for(const item of snap.objects){
          raw.push(await read(item))
          stored.set(item.hash,item.count)
        }
        const files=snap.entries.map(({id,name,type,lastModified})=>{
          const f=name?new File([raw[id]],name,{type,lastModified}):new Blob([raw[id]],{type})
          if(snap.version===2)cached.set(f,snap.objects[id].hash)
          return f
        })
        const data=JSON.parse(snap.state,(k,v)=>v&&Number.isInteger(v.phaseBlob)?files[v.phaseBlob]:v)
        if(data?.config?.slots?.length!==10)throw Error('slots')
        return {data,memory:false}
      }catch{
        temporary=true
        return {data:profile(),memory:true}
      }
    },
    async persist(data){
      if(temporary||!doc)return false
      const files=[],index=new Map(),added=new Map()
      try{
        const state=JSON.stringify(data,(k,v)=>{
          if(!(v instanceof Blob))return v
          if(v.size>20*1024*1024)throw Error('large')
          if(!index.has(v)){index.set(v,files.length);files.push(v)}
          return {phaseBlob:index.get(v)}
        })
        const entries=[],objects=[],hashes=new Map(),keep=new Map()
        for(const file of files){
          let hash=cached.get(file),bytes
          if(!hash){
            bytes=new Uint8Array(await file.arrayBuffer())
            hash=await digest(bytes)
            cached.set(file,hash)
          }
          if(!hashes.has(hash)){
            const count=Math.ceil(file.size/span)
            if(!stored.has(hash)){
              bytes??=new Uint8Array(await file.arrayBuffer())
              for(let i=0;i<count;i++){
                await page(hash,i).set({bytes:fromBytes(bytes.subarray(i*span,(i+1)*span))})
                added.set(hash,i+1)
              }
            }
            hashes.set(hash,objects.length);objects.push({hash,count});keep.set(hash,count)
          }
          entries.push({id:hashes.get(hash),type:file.type,name:file.name||'',lastModified:file.lastModified||0})
        }
        await doc.set({version:2,state,entries,objects})
        const retired=new Map([...stored].filter(([hash])=>!keep.has(hash)))
        stored=keep
        await release(retired)
        return true
      }catch{await release(added);warn();return false}
    }
  }
})()
