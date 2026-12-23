'use strict'
const test=require('node:test'),A=require('node:assert/strict')
const E=require('../server/app/engine.cjs'),G=E.G
const lobby=require('../server/lobby.cjs'),views=require('../server/visibility.cjs')
const api=require('../server/api.cjs')
const key=()=>crypto.randomUUID().replaceAll('-','')
const wire=x=>JSON.parse(JSON.stringify(x))
function fixture(n=2,seed=44){
 let t=lobby.host(key(),key(),0,10)
 const run=(p,op,args)=>lobby.run(t,{op,ticket:t.players[p]?.ticket,version:t.version,...args},11,next=>t=next)
 for(let i=1;i<n;i++)run(i,'join',{clan:i,ticket:key()})
 run(0,'world',{config:{...t.config,size:0,land:seed%5,seed},policy:{quiet:0,pace:90}})
 run(0,'start')
 return t
}
function check(base,p,masked){
 const vis=G.sight(base,p),own=base.sides[p]
 A(!('seed' in masked)&&!('settings' in masked))
 A.equal(masked.turn,p)
 A.deepEqual(masked.units.map(u=>u.at),base.units.filter(u=>u.p===p||vis.has(u.at)).map(u=>u.at))
 A.deepEqual(G.sight(masked,p),vis)
 A.deepEqual(masked.sides[p].stock,own.stock)
 for(const [q,h] of masked.sides.entries())if(q!==p){
  A.deepEqual(h.stock,[0,0,0,0]);A.deepEqual(h.reports,{});A.deepEqual(h.seen,[])
  A.equal(masked.chart.spawns[q],-1)
  if(!own.seen[G.W(base).homes[q]])A.equal(masked.chart.homes[q],-1)
 }
 const w=G.W(base)
 for(let i=0;i<w.n;i++)A.equal(masked.chart.terrain[i],own.seen[i]||vis.has(i)?w.map[i]:null)
 for(const u of G.army(base,p)){
  const acts=G.field(masked,G.unit(masked,u.at))
  A.deepEqual(acts,wire(G.field(base,u)))
  for(const a of acts){
   if(a.k==='hit')A(vis.has(a.j))
   if(a.path)A(a.path.every(j=>vis.has(j)))
  }
 }
 for(const t of G.mine(base,p))A.deepEqual(G.city(masked,G.town(masked,t.at)),wire(G.city(base,t)))
}
test('Legacy and private rooms share a server without changing old worlds or saved drafts',async()=>{
 const t=fixture(),data=new Map(),origin='https://room.invalid'
 const db={load:k=>structuredClone(data.get(k)),save:(value,tag)=>{
  if((data.get(value.code)?.tag??null)!==tag)return false
  data.set(value.code,{value:wire(value),tag:key()});return true
 }}
 db.save(t,null)
 const post=async cmd=>{
  const res=await api(new Request(origin+'/table',{method:'POST',headers:{origin,'content-type':'application/json'},body:JSON.stringify(cmd)}),db)
  A.equal(res.status,200)
  return res.json()
 }
 const id={ticket:t.players[0].ticket,code:t.code,version:t.version}
 const orders=E.compile(t.s,0).map(o=>o.req),groups=[orders]
 await post({...id,op:'draft',groups})
 const legacy=await post({...id,op:'look'})
 A.equal(legacy.s.seed,t.s.seed);A.deepEqual(legacy.draft,groups)
 const before=db.load(t.code)
 const a=key(),b=key()
 const home=await post({op:'host',ticket:a,clan:1})
 A(home.secure);A(!('seed' in home.config))
 const joined=await post({op:'join',ticket:b,code:home.code,clan:2})
 const config=await post({op:'world',ticket:a,code:home.code,version:joined.version,policy:joined.policy,config:{...joined.config,spread:true}})
 const active=await post({op:'start',ticket:a,code:home.code,version:config.version})
 A(!JSON.stringify(active).includes('"seed"'))
 const room=db.load(home.code).value
 check({...room.s,turn:0},0,active.s)
 const who={code:home.code,ticket:a,version:active.version}
 const steps=E.compile(room.s,0).map(o=>[o.req])
 const ack=await post({...who,op:'draft',groups:steps})
 A.equal(ack.accepted,steps.length);A(ack.preview)
 const stored=db.load(home.code),again=await post({...who,op:'draft',groups:steps})
 A.deepEqual(again.preview,ack.preview);A.equal(db.load(home.code).tag,stored.tag)
 A.deepEqual((await post({...who,op:'look'})).preview,ack.preview)
 const other=await post({code:home.code,ticket:b,op:'look'})
 A.deepEqual(other.draft,[]);A.equal(other.preview,undefined)
 A.deepEqual(db.load(t.code),before)
})
test('Visible choices and their costs match the authoritative board as orders reveal new cells',()=>{
 let moves=0,attacks=0
 for(const [n,seed]of [[2,811],[3,912],[4,613]]){
  let t=fixture(n,seed);t.secure=true
  for(let lap=0;lap<8&&t.s.winner===null;lap++){
   const people=E.people(t.s)
   for(const p of people){
    const board=structuredClone(t.s);board.turn=p
    const list=E.compile(t.s,p).map(o=>o.req)
    const send=(op,args={})=>{
     const cmd={ticket:t.players[p].ticket,op,version:t.version,...args}
     const out=lobby.run(t,cmd,100,next=>t=next)
     return wire(views.response(t,cmd,out))
    }
    const current=send('look')
    A(!JSON.stringify(current).includes('"seed"'))
    check(board,p,current.s)
    const split=Math.min(2,list.length)
    if(split){
     const actions=list.slice(0,split)
     const ack=send('draft',{groups:[actions]})
     for(const a of actions)A(G.execute(board,a))
     check(board,p,ack.preview)
     A.deepEqual(send('look').preview,ack.preview)
    }
    moves+=list.length;attacks+=list.filter(a=>a.k==='hit').length
    const done=send('end',{moves:list})
    A(!JSON.stringify(done).includes('"seed"'))
   }
  }
 }
 A(moves>100);A(attacks>0)
})
test('Unseen rival changes never alter the opening board, map or inventory',()=>{
 const {s}=fixture();s.turn=0
 const before=wire(views.board(s,0))
 A(!before.units.some(v=>v.p===1))
 s.sides[1].stock=[111,122,133,144];s.sides[1].news.push('private')
 s.units=s.units.filter(u=>u.p===0)
 s.towns.find(t=>t.p===1).wall=4
 A.deepEqual(wire(views.board(s,0)),before)
})
test('Eliminated viewers get no world generator and may only see authorized historical terrain',()=>{
 const t=fixture(3);t.secure=true
 const p=0,s=t.s,h=s.sides[p],ticket=t.players[p].ticket
 h.dead=true;s.round=9
 t.losses={0:{round:1,opening:{seen:[]},events:[],lesson:{}}}
 const cells=G.W(s).C.map(c=>c.i).filter(i=>!h.seen[i])
 t.log=[{round:6,opening:{seen:[cells[0]]},events:[{diff:{mask:[cells[1]]}}]},{round:7,opening:{seen:[cells[2]]},events:[]}]
 const call=x=>views.response(t,{ticket,...x},lobby.run(t,{ticket,...x},11,()=>A.fail()))
 const m=call({op:'look'})
 A(!m.map.seed&&!m.s);A.equal(m.loss.lesson,null)
 A.deepEqual(m.card.map(c=>c.round),[6])
 A(m.map.chart.terrain[cells[0]]!==null&&m.map.chart.terrain[cells[1]]!==null)
 A.equal(m.map.chart.terrain[cells[2]],null)
 A(call({op:'watch',round:7}).unavailable)
 A.equal(call({op:'watch',round:6}).tape.round,6)
})

test('A protected battle reaches the same standings for the winner and defeated seat',()=>{
 let t=fixture(2,44)
 t.secure=true
 function issue(p,op,params={}){
  const x={op,version:t.version,ticket:t.players[p].ticket,...params}
  const out=lobby.run(t,x,100,r=>{t=r})
  const d=wire(views.response(t,x,out))
  A(!JSON.stringify(d).includes('"seed"'))
  return d
 }
 for(let r=0;r<90&&t.s.winner===null;r++){
  for(const p of E.people(t.s)){
   const moves=E.compile(t.s,p).map(o=>o.req)
   const state=issue(p,'look')
   A.equal(state.s.round,t.s.round)
   if(moves.length)A.equal(issue(p,'draft',{groups:[moves]}).accepted,moves.length)
   issue(p,'end',{moves})
  }
 }
 const winner=t.s.winner
 A([0,1].includes(winner))
 const won=issue(winner,'look'),dead=issue(1-winner,'look')
 A.equal(won.s.winner,winner)
 A.equal(dead.finished,true)
 A(!dead.s&&dead.watching)
 A.deepEqual(dead.final.table,won.report.table)
 A.equal(dead.final.table.rows[0].p,winner)
 A(dead.card.length)
 const movie=issue(1-winner,'watch',{round:dead.card.at(-1).round})
 A(movie.tape&&movie.map.chart)
})
