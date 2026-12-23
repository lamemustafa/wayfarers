'use strict'

// Legacy rooms keep their original single-object layout.  Secure rooms are
// append-by-revision over a bounded set of slots, so a stale writer can never
// replace a newer state after the slot wraps around.
const SLOTS=8
const legacyKey=code=>'game/'+code+'.json'
const revisionPrefix=code=>'slots/v1/'+code+'/'
const revisionKey=(code,revision)=>revisionPrefix(code)+(revision%SLOTS)
const pause=ms=>new Promise(resolve=>setTimeout(resolve,ms))
const retriable=error=>/429|rate|too.?many/i.test(String(error))

async function write(bucket,key,body,options){
 for(let attempt=0;;attempt++){
  try{return await bucket.put(key,body,options)}catch(error){
   if(attempt>=2||!retriable(error))throw error
   await pause(650+attempt*400+Math.random()*80)
  }
 }
}

function checkedListing(code,listing){
 if(!listing||!Array.isArray(listing.objects)||listing.truncated||listing.objects.length>SLOTS)throw Error('Incomplete revision list')
 const revisions=new Map()
 let newest=0
 for(const item of listing.objects){
  const revision=Number(item?.customMetadata?.revision)
  if(!Number.isSafeInteger(revision)||revision<1||revisionKey(code,revision)!==item.key||!item.etag||revisions.has(revision))throw Error('Invalid revision list')
  revisions.set(revision,item)
  newest=Math.max(newest,revision)
 }
 if(newest){
  const first=Math.max(1,newest-SLOTS+1)
  if(revisions.size!==newest-first+1)throw Error('Gapped revision list')
  for(let revision=first;revision<=newest;revision++)if(!revisions.has(revision))throw Error('Gapped revision list')
 }
 return {newest,revisions}
}

async function revisions(bucket,code){
 return checkedListing(code,await bucket.list({prefix:revisionPrefix(code),limit:SLOTS+1,include:['customMetadata']}))
}

function makeStore(bucket){
 return {
  async load(code){
   // A legacy object always wins.  This prevents an old room from being
   // silently migrated or from acquiring a second writer family.
   const legacy=await bucket.get(legacyKey(code))
   if(legacy){
    const value=await legacy.json()
    if(!value||value.code!==code)throw Error('Wrong room')
    return {value,tag:legacy.etag}
   }
   for(let attempt=0;attempt<4;attempt++){
    const {newest, revisions:known}=await revisions(bucket,code)
    if(!newest)return null
    const item=known.get(newest),object=await bucket.get(item.key)
    // The slot may have been replaced after list.  Retry rather than reading
    // a potentially stale state.
    if(!object||object.etag!==item.etag)continue
    const value=await object.json()
    if(!value||value.code!==code||value.secure!==true||value.revision!==newest)throw Error('Wrong room revision')
    const next=newest+1,overwrite=known.get(next-SLOTS)
    return {value,tag:{scheme:'revision',revision:newest,next,etag:overwrite?.etag||null}}
   }
   throw Error('Room busy')
  },
  async save(value,tag){
   if(!value||typeof value.code!=='string')throw Error('Invalid room')
   if(value.secure!==true){
    if(tag&&typeof tag!=='string')throw Error('Unexpected room scheme')
    const onlyIf=tag===null?new Headers({'If-None-Match':'*'}):{etagMatches:tag}
    return !!(await write(bucket,legacyKey(value.code),JSON.stringify(value),{onlyIf}))
   }

   let revision,etag
   if(tag===null){
    // A new secure room is refused if either layout already owns this code.
    if(await bucket.get(legacyKey(value.code)))return false
    if((await revisions(bucket,value.code)).newest)return false
    revision=1;etag=null
   }else{
    if(!tag||tag.scheme!=='revision'||!Number.isSafeInteger(tag.revision)||tag.next!==tag.revision+1)throw Error('Unexpected room scheme')
    revision=tag.next;etag=tag.etag||null
   }
   if(!Number.isSafeInteger(revision)||revision<1)throw Error('Invalid revision')
   const key=revisionKey(value.code,revision)
   const onlyIf=etag?{etagMatches:etag}:new Headers({'If-None-Match':'*'})
   const saved=await write(bucket,key,JSON.stringify({...value,revision}),{onlyIf,customMetadata:{revision:String(revision)}})
   if(!saved)return false

   // Do not report success until the exact revision can be read back.  A
   // wrapped slot changed by a fast competitor is a conflict, not success.
   const confirmed=await bucket.get(key)
   if(!confirmed)return false
   const body=await confirmed.json()
   return !!body&&body.code===value.code&&body.secure===true&&body.revision===revision
  }
 }
}

module.exports=makeStore
module.exports.SLOTS=SLOTS
module.exports._checkedListing=checkedListing
