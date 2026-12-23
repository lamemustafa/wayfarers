'use strict'
const test=require('node:test')
const A=require('node:assert/strict')
const makeStore=require('../server/room-store.cjs')

class Bucket{
 constructor(){this.entries=new Map();this.serial=0;this.yield=false;this.dropNext=false}
 async wait(){if(this.yield)await new Promise(resolve=>setTimeout(resolve,0))}
 async get(key){await this.wait();const entry=this.entries.get(key);return entry&&{etag:entry.etag,json:async()=>JSON.parse(entry.body)} }
 async list({prefix,limit}){
  await this.wait()
  const all=[...this.entries].filter(([key])=>key.startsWith(prefix)).sort(([a],[b])=>a.localeCompare(b))
  return {objects:all.slice(0,limit).map(([key,value])=>({key,etag:value.etag,customMetadata:value.customMetadata})),truncated:all.length>limit}
 }
 async put(key,body,{onlyIf,customMetadata}){
  await this.wait()
  const old=this.entries.get(key)
  const absent=onlyIf instanceof Headers&&onlyIf.get('If-None-Match')==='*'
  if((absent&&old)||(!absent&&(!old||old.etag!==onlyIf.etagMatches)))return null
  if(this.dropNext){this.dropNext=false;return {key}}
  this.entries.set(key,{body,customMetadata,etag:'e'+(++this.serial)})
  return {key}
 }
 raw(key,body,revision){this.entries.set(key,{body:JSON.stringify(body),customMetadata:{revision:String(revision)},etag:'e'+(++this.serial)})}
}

const secure=(code,n=0)=>({code,secure:true,n})
const legacy=(code,n=0)=>({code,n})
const prefix=code=>'slots/v1/'+code+'/'

test('legacy rooms retain game/<code>.json and never acquire revision slots',async()=>{
 const bucket=new Bucket(),store=makeStore(bucket),code='legacy'
 A.equal(await store.save(legacy(code),null),true)
 const first=await store.load(code)
 A.equal(first.value.n,0)
 A.equal(await store.save(legacy(code,1),first.tag),true)
 A.equal((await store.load(code)).value.n,1)
 A(bucket.entries.has('game/'+code+'.json'))
 A.equal([...bucket.entries.keys()].filter(key=>key.startsWith(prefix(code))).length,0)
 A.equal(await store.save(secure(code),null),false,'a legacy code cannot become a second revision writer')
})

test('secure rooms rotate bounded revisions and read back their exact latest state',async()=>{
 const bucket=new Bucket(),store=makeStore(bucket),code='rotate'
 A.equal(await store.save(secure(code),null),true)
 for(let n=1;n<=21;n++){
  const current=await store.load(code)
  A.equal(await store.save(secure(code,n),current.tag),true)
 }
 const current=await store.load(code)
 A.equal(current.value.n,21)
 A.equal(current.value.revision,22)
 const objects=[...bucket.entries.entries()].filter(([key])=>key.startsWith(prefix(code)))
 A.equal(objects.length,8)
 A.deepEqual(objects.map(([,value])=>Number(value.customMetadata.revision)).sort((a,b)=>a-b),[15,16,17,18,19,20,21,22])
 A.equal(bucket.entries.has('game/'+code+'.json'),false)
})

test('a stale secure save is rejected rather than replacing the latest room',async()=>{
 const bucket=new Bucket(),store=makeStore(bucket),code='conflict'
 await store.save(secure(code),null)
 const left=await store.load(code),right=await store.load(code)
 A.equal(await store.save(secure(code,1),left.tag),true)
 A.equal(await store.save(secure(code,2),right.tag),false)
 const current=await store.load(code)
 A.equal(current.value.n,1)
 A.equal(current.value.revision,2)
})

test('malformed or incomplete revision listings fail closed',async()=>{
 const code='broken'
 const bad=[
  bucket=>{bucket.raw(prefix(code)+'1',{code,secure:true,revision:2},2)},
  bucket=>{bucket.raw(prefix(code)+'1',{code,secure:true,revision:1},1);bucket.raw(prefix(code)+'3',{code,secure:true,revision:3},3)}
 ]
 for(const populate of bad){
  const bucket=new Bucket();populate(bucket)
  await A.rejects(makeStore(bucket).load(code),/revision list|Incomplete/)
 }
 const bucket=new Bucket()
 bucket.list=async()=>({objects:[],truncated:true})
 await A.rejects(makeStore(bucket).load(code),/Incomplete/)
})

test('new-room conditional creation and read-after-write refuse missing data',async()=>{
 const bucket=new Bucket(),store=makeStore(bucket),code='new'
 const [a,b]=await Promise.all([store.save(secure(code),null),store.save(secure(code),null)])
 A.deepEqual([a,b].sort(),[false,true])
 const current=await store.load(code)
 bucket.dropNext=true
 A.equal(await store.save(secure(code,1),current.tag),false)
 A.equal((await store.load(code)).value.n,0)
})

test('fast concurrent secure updates preserve every accepted increment',async()=>{
 const bucket=new Bucket();bucket.yield=true
 const store=makeStore(bucket),code='pressure',workers=16,perWorker=16
 A.equal(await store.save(secure(code),null),true)
 async function increment(){
  for(;;){
   const current=await store.load(code)
   const next=secure(code,current.value.n+1)
   if(await store.save(next,current.tag))return
  }
 }
 await Promise.all(Array.from({length:workers},async()=>{
  for(let n=0;n<perWorker;n++)await increment()
 }))
 const current=await store.load(code)
 A.equal(current.value.n,workers*perWorker)
 A.equal(current.value.revision,workers*perWorker+1)
 A.equal([...bucket.entries.keys()].filter(key=>key.startsWith(prefix(code))).length,8)
})
