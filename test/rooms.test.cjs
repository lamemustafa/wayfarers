'use strict'
const test=require('node:test'), A=require('node:assert/strict')
const {mkdtempSync,rmSync}=require('node:fs'),{join}=require('node:path'),{tmpdir}=require('node:os')
const api=require('../server/api.cjs'),{disk}=require('../serve.cjs')
const base='http://127.0.0.1:8472'
const ticket=()=>crypto.randomUUID().replaceAll('-','')
const request=(store,cmd,origin=base)=>api(new Request(base+'/table',{method:'POST',body:JSON.stringify(cmd),headers:{origin,'content-type':'application/json'}}),store)
async function scenario(store){
 const a=ticket(),b=ticket(),c=ticket()
 async function call(x){
  const res=await request(store,x)
  A.equal(res.status,200,x.op)
  const json=await res.text()
  for(const t of [a,b,c])A(!json.includes(t),'exposed seat key')
  return JSON.parse(json)
 }
 const home=await call({op:'host',ticket:a,clan:0})
 const {code}=home
 const cmd=(ticket,op,options={})=>({code,ticket,op,...options})
 const own=(op,options)=>cmd(a,op,options)
 A.equal(home.seat,0)
 A.equal((await request(store,own('look'),'https://example.invalid')).status,403)
 A.equal((await request(store,own('rooms'))).status,400)
 A.equal((await request(store,{...own('look'),code:'../invalid'})).status,400)
 const sibling=await call({op:'host',ticket:c,clan:2})
 A.notEqual(code,sibling.code)
 const [u,v]=await Promise.all([call(cmd(b,'join',{clan:1})),call(cmd(c,'join',{clan:1}))])
 A.equal([u,v].filter(x=>x.error==='taken').length,1)
 const guest=u.seat===1?b:c,visitor=guest===b?c:b
 const lobby=await call(own('look'))
 A.deepEqual(lobby.players,[0,1])
 A.equal((await request(store,cmd(guest,'start',{version:lobby.version}))).status,409)
 const bots=await call(own('bot',{clan:2,version:lobby.version}))
 A.equal((await request(store,own('start',{version:lobby.version}))).status,409)
 const started=await call(own('start',{version:bots.version}))
 A.equal(started.s.count,3);A.equal(started.s.humans,2)
 A.deepEqual(await call(cmd(visitor,'look')),{stage:'live',seat:-1})
 const {version}=started
 const G=require('../server/app/round.cjs')
 const s=started.s,u0=G.army(s,0)[0],action=G.field(s,u0).find(x=>x.k==='go'&&x.path.length===1)
 A(action)
 const move={k:action.k,i:action.i,j:action.j,v:action.v}
 await call(own('draft',{version,groups:[[move]]}))
 A.deepEqual((await call(cmd(guest,'look'))).draft,[])
 A.deepEqual((await call(own('look'))).draft,[[move]])
 await Promise.all([call(own('end',{version,moves:[move]})),call(cmd(guest,'end',{version,moves:[]}))])
 const after=await call(own('look'))
 A.equal(after.s.round,2);A.equal(after.version,version+1)
 A.equal((await call(own('end',{version,moves:[move]}))).s.round,2)
 A.equal((await call({op:'look',code:sibling.code,ticket:c})).stage,'open')
 return own('look')
}
test('Joining, private drafts, stale writes, concurrent locks, two rooms and restart',async()=>{
 const dir=mkdtempSync(join(tmpdir(),'wayfarers-'))
 try{
  const read=await scenario(disk(dir))
  A.equal((await(await request(disk(dir),read)).json()).s.round,2)
 }finally{rmSync(dir,{recursive:true,force:true})}
})
test('An overlapping save must recheck the latest plans',async()=>{
 const saves=new Map()
 let retries=0
 await scenario({
  load(k){return structuredClone(saves.get(k))},
  async save(v,tag){
   await new Promise(r=>setTimeout(r,7))
   if((saves.get(v.code)?.tag??null)!==tag){retries++;return false}
   saves.set(v.code,{value:structuredClone(v),tag:ticket()});return true
  }
 })
 A(retries>=2)
})
