'use strict'
// A round becomes public after two additional completed rounds. This is the
// complete wire format for eliminated seats. It never includes the live world.
const E=require('./app/engine.cjs'),G=E.G
const Merits=require('./points.cjs')
const lesson=require('./stand.cjs')
function capture(t,r){
 const fallen=E.people(t.s).filter(p=>r.s.sides[p].dead)
 const losses={...t.losses}
 for(const p of fallen){
  const report=r.report[p]
  let trial
  try{trial=lesson(E,t.s,t.plans,p,report)}catch{trial=null}
  losses[p]={round:report.round,opening:report.opening,events:report.events,lesson:trial}
 }
 const log=[...(t.log||[]),r.shared].slice(-6)
 delete r.shared
 return {log,losses,merits:Merits.capture(G,t,r)}
}
function screen(t,p,x){
 const finished=t.s.winner!==null
 const limit=finished?Infinity:t.s.round-3
 const shelf=(t.log||[]).filter(e=>e.round<=limit)
 const card=shelf.map(e=>({round:e.round,count:e.events.length,clashes:e.events.filter(f=>f.k==='hit').length}))
 const latest=shelf.at(-1)
 if(x.op==='watch'){
  const clip=shelf.find(e=>e.round===x.round)
  return clip?{round:clip.round,tape:clip}:{unavailable:true}
 }
 const loss=t.losses[p]
 if(x.op==='read'&&x.version===t.version)return {same:true,watching:true,version:t.version}
 const out={watching:true,seat:p,version:t.version,round:t.s.round,card,finished}
 if(finished)out.final={winner:t.s.winner,reason:t.s.reason,table:Merits.finish(G,t.s,t.merits)}
 if(x.op!=='read'||!x.onStand){
  const {seed,land,size,count,chosen,roam,inland}=t.s
  out.map={seed,land,size,count,chosen,roam,inland}
  out.loss=loss
 }
 return out
}
// Check append-only orders on both draft and lock. Re-reading the room on
// reconnect returns a player's own accepted prefix.
function includes(old,orders){
 const list=(old||[]).flat()
 // Grandfather only the exact orders already acknowledged by the host.
 return orders.length>=list.length&&!orders.slice(list.length).some(a=>a.k==='signal')&&list.every((a,i)=>G.same(a,orders[i]))
}
module.exports={capture,screen,includes}
