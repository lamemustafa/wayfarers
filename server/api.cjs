'use strict'
const lobby=require('./lobby.cjs')
const {response}=require('./visibility.cjs')
const valid=s=>typeof s==='string'&&/^[a-f0-9]{32}$/.test(s)
const fresh=()=>crypto.randomUUID().replaceAll('-','')
const answer=(d,status=200)=>Response.json(d,{status,headers:{'cache-control':'private, no-store','referrer-policy':'no-referrer','x-content-type-options':'nosniff'}})
const fail=n=>answer({error:n===409?'conflict':n===503?'retry':'invalid'},n)
const operations=new Set(['look','join','read','leave','bot','world','remove','start','status','watch','draft','end','extend','parley','cover','resign'])

// Each storage adapter compares the version read with the one still on disk.
// If another seat saved first, reevaluate the command against its result.
async function table(request,store,origin=new URL(request.url).origin){
 if(request.method!=='POST'||request.headers.get('origin')!==origin||request.headers.get('content-type')!=='application/json')return fail(403)
 if(!request.body||Number(request.headers.get('content-length'))>262144)return fail(413)
 let x
 try{
  let size=0,data=''
  const decoder=new TextDecoder(),reader=request.body.getReader()
  while(true){
   const {done,value}=await reader.read()
   if(done)break
   if((size+=value.byteLength)>262144){await reader.cancel();return fail(413)}
   data+=decoder.decode(value,{stream:true})
  }
  x=JSON.parse(data+decoder.decode())
 }catch{return fail(400)}
 if(!x||!valid(x.ticket))return fail(400)
 try{
  if(x.op==='host'){
   const now=Date.now(),room=lobby.host(fresh(),x.ticket,x.clan,now)
   if(!room)return fail(400)
   room.secure=true
   if(!await store.save(room,null))return fail(503)
   return answer(response(room,x,lobby.run(room,{op:'look',ticket:x.ticket},now)))
  }
  if(!operations.has(x.op)||!valid(x.code))return fail(400)
  let waited=false
  for(let attempt=0;attempt<9;attempt++){
   let current=await store.load(x.code)
   if(!current)return answer({error:'missing'})
   let changed,out
   try{out=lobby.run(current.value,x,Date.now(),room=>{changed=room})}catch{return fail(409)}
   if(!changed&&out?.same&&store.watch&&typeof x.cursor==='string'&&['look','status','read'].includes(x.op)){
    // Wait at most once. Authenticate and project again after a commit or a clock expiry.
    const pending=store.watch(current.value,x,out,request.signal,!waited)
    if(pending){
     current=null
     waited=true
     await pending
     if(request.signal?.aborted)return fail(503)
     attempt--
     continue
    }
   }
   // Never disclose scouting until the exact plan which earned it is durable.
   if(!changed||await store.save(changed,current.tag))return out?answer(response(changed||current.value,x,out)):fail(409)
   await new Promise(resolve=>setTimeout(resolve,15+Math.random()*100))
  }
 }catch{return fail(503)}
 return fail(409)
}
module.exports=table
