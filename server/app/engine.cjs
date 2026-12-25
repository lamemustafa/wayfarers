'use strict';
// Only Domination. Project each plan in isolation with the unchanged legal lists.
const G=require('./round.cjs'),Captain=require('./captain.cjs')
function check(test){if(!test)throw Error('Invalid plan')}
const simple=({k,i,j,v})=>({k,i,j,v})
const changed=(a,o)=>!!a.reliefGuard!==!!o.reliefGuard||a.town!==o.town||a.cost.some((n,i)=>n!==o.cost[i])||o.path&&String(a.path)!==String(o.path)
const living=s=>s.sides.flatMap((x,i)=>x.dead?[]:[i])
const people=s=>living(s).filter(p=>p<s.humans)
const lead=s=>(s.first+s.round-1)%s.count
function open(source){
 const s=structuredClone(source)
 check(s.mode==='room'&&s.style==='dominion'&&s.winner===null&&s.first===s.turn&&!s.sides[s.turn].dead)
 // The normal host already opened the first player's turn, including their payment.
 for(const p of living(s))if(p!==s.turn)G.beginSeat(s,p)
 return s
}
function compile(s,p,orders){
 const x=structuredClone(s),out=[];x.turn=p
 check(!x.sides[p].dead&&x.winner===null)
 if(orders!==undefined)check(Array.isArray(orders)&&orders.length<=1024)
 for(const req of orders===undefined?Captain.plan(x):orders){
  check(req&&typeof req.k==='string'&&[req.i,req.j,req.v].every(Number.isSafeInteger))
  const a=G.legal(x,req)
  check(a)
  const u=['train','study','watch'].includes(a.k)?null:G.unit(x,a.i)
  const ref={p,req:simple(a),cost:a.cost,actor:u?.id,name:u?G.title(x,u):'',path:a.path,
    victim:a.k==='hit'?G.unit(x,a.j)?.id:undefined,wall:a.wall?G.town(x,a.j)?.p:undefined,
    // A normal Guard and the one-use gate defence can have the same price and tile.
    ...(a.reliefGuard?{reliefGuard:true}:{}),
    town:a.town,born:['train','watch'].includes(a.k)?x.next:undefined}
  check(G.execute(x,a))
  out.push(ref)
  if(x.winner!==null&&orders===undefined)break
 }
 return out
}
// Simultaneous direct exchanges never add a second counterattack or a free advance.
function exchange(s,pair,shots){
 const crew=pair.map(o=>G.unit(s,o.req.i))
 for(let k=0;k<2;k++){
  const a=shots[k],u=crew[k],v=crew[1-k],h=s.sides[u.p]
  h.met[v.p]=true;u.done=true;u.xp+=a.kill?2:1
  for(const i of a.splash){const bystander=G.unit(s,i);if(bystander&&!crew.includes(bystander))bystander.hp=Math.max(1,bystander.hp-a.splashPower)}
  if(a.haul){h.stock[1]+=2;h.stock[2]++}
  if(a.prize){h.stock[1]+=3;h.stock[3]+=2}
 }
 crew.forEach((u,i)=>{u.hp-=shots[1-i].hit})
 crew.forEach((u,i)=>{
  if(u.hp<=0){G.casualty(s,u);G.mark(s,crew[1-i].p,u.at,1)}
  else u.hp=Math.min(G.hp(u),u.hp+shots[i].heal)
 })
 for(const p of living(s))G.survey(s,p)
}
// Decide timing from each player's own plan before rivals affect it.
// Ordinary moves still precede combat. An order that needs an earlier
// strike must wait for that strike, then pass the full live check again.
function delayed(base,queues){
 const late=new Set()
 for(const q of queues){
  if(!q.some(o=>o.req.k==='hit'))continue
  const x=structuredClone(base),fired=new Set(),waiting=new Set()
  x.turn=q[0].p
  for(const o of q){
   const r=o.req
   if(r.k==='hit'){fired.add(o.actor);continue}
   const a=G.legal(x,r)
   // A later hire or arrival may not jump a crew still waiting to
   // cross that hex. Leave the path open until its original turn.
   const obstructs=(r.k==='go'||o.born!==undefined)&&waiting.has(r.j)
   if(!a||obstructs||fired.has(o.actor)||o.actor!==undefined&&G.unit(x,r.i)?.id!==o.actor||
      changed(a,o)){
    for(const j of o.path||[])waiting.add(j)
    late.add(o);continue
   }
   if(o.born!==undefined)x.next=o.born
   check(G.execute(x,a))
  }
 }
 return late
}
function resolve(base,plans){
 const first=lead(base),order=living(base).sort((a,b)=>(a-first+base.count)%base.count-(b-first+base.count)%base.count)
 const queues=order.map(p=>compile(base,p,p<base.humans?plans[p]:undefined)),all=[]
 // Interleave personal queues. Button timing and network order never choose priority.
 for(let i=0;i<Math.max(...queues.map(q=>q.length));i++)for(const q of queues)if(q[i])all.push(q[i])
 const late=delayed(base,queues),claims=new Set(all.filter(o=>o.req.k==='go'))
 // Two crews bound for one hex both stay put. A move that could not happen
 // anyway claims nothing, so withdraw it and settle the round again.
 for(;;){
  const run=settle(base,order,all,late,claims)
  if(!run.withdrawn.length)return run.result
  for(const o of run.withdrawn)claims.delete(o)
 }
}
function settle(base,order,all,late,claims){
 const s=structuredClone(base),withdrawn=[]
 const report=s.sides.map(()=>({round:s.round,done:0,notes:[],events:[],lost:0})),ids=s.sides.map(()=>new Map()),spent=new Set()
 const note=(o,msg)=>report[o.p].notes.push((o.name?o.name+' · ':'')+msg)
 const actual=o=>o.actor<base.next?o.actor:ids[o.p].get(o.actor)
 const skip=(o,msg)=>{note(o,msg);if(o.actor!==undefined)spent.add(o.p+':'+o.actor)}
 const ok=o=>report[o.p].done++
 const contested=o=>all.some(x=>x.p!==o.p&&x.req.j===o.req.j&&claims.has(x))
 function current(o){
  const {p,req:r}=o
  if(s.winner!==null||s.sides[p].dead||spent.has(p+':'+o.actor))return
  s.turn=p
  if(o.actor!==undefined&&(actual(o)===undefined||G.unit(s,r.i)?.id!==actual(o)))return
  if(r.k==='hit'&&(G.unit(s,r.j)?.id!==o.victim||o.wall!==undefined&&G.town(s,r.j)?.p!==o.wall))return
  const a=G.legal(s,r)
  if(!a||changed(a,o))return
  return a
 }
 const personal=require('../record.cjs')(G,s,report),shared=require('../shared.cjs')(G,s)
 const witness=(...args)=>{const a=personal(...args),b=shared.observe(...args);return ()=>{a();b()}}
 function apply(o){
  const r=o.req
  const a=current(o),rival=r.k==='go'&&contested(o)
  if(!a&&rival&&claims.has(o))withdrawn.push(o)
  if(a&&rival&&claims.has(o))return skip(o,'Same destination. Stayed put.')
  if(!a||rival)return skip(o,r.k==='hit'?'Strike skipped. Target or position changed.':'Order no longer possible. No cost.')
  if(o.born!==undefined)ids[o.p].set(o.born,s.next)
  const record=witness(o,a);check(G.execute(s,a));ok(o);record()
  if(a.k==='hit')note(o,'Dealt '+a.hit+(a.wall?' to the wall':' damage')+(a.back?', took '+a.back:'')+'.')
 }
 for(const o of all)if(o.req.k!=='hit'&&!late.has(o))apply(o)
 const hits=all.filter(o=>o.req.k==='hit'),traded=new Set()
 for(const a of hits){
  if(traded.has(a)||a.victim===undefined)continue
  const b=hits.find(b=>!traded.has(b)&&actual(b)===a.victim&&b.victim===actual(a))
  if(!b)continue
  const pair=[a,b],shots=pair.map(current)
  if(!shots.every(Boolean))continue
  const trade=witness(a,shots[0],shots[1])
  exchange(s,pair,shots);trade()
  pair.forEach((o,i)=>{traded.add(o);ok(o);note(o,'Traded blows. Dealt '+shots[i].hit+', took '+shots[1-i].hit+'.')})
 }
 for(const o of all)if(late.has(o)||o.req.k==='hit'&&!traded.has(o))apply(o)
 if(s.winner===null){
  for(const p of living(s)){s.turn=p;const hp=new Map(G.army(s,p).map(u=>[u.id,u.hp]))
   const support=G.relief(s,p).filter(d=>d.aid&&d.u.hp<G.hp(d.u)).map(d=>d.u.id)
   G.finishSeat(s,p)
   if(p<s.humans)for(const u of G.army(s,p)){
    const change=u.hp-hp.get(u.id)
    if(change>0&&support.includes(u.id))personal.heal(p,u,change)
   }}
  s.turn=s.first;G.dusk(s);personal.dusk()
 }
 for(const p of order){
  report[p].lost=G.army(base,p).filter(u=>u.patrol==null&&!s.units.some(v=>v.id===u.id)).length
 }
 if(s.winner===null)for(const p of living(s)){s.turn=p;G.beginSeat(s,p)}
 s.turn=living(s)[0]??0
 return {withdrawn,result:{s,report,shared:shared.tape}}
}
module.exports={open,compile,resolve,people,lead,simple,G}
