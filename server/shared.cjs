'use strict'
// Events can enter the neutral reel only through overlapping sight.
// There is no neutral seat with full map access or private economic orders.
module.exports=(G,s)=>{
 const project=()=>{
  const counts=new Map(),view=new Set()
  for(let p=0;p<s.count;p++)if(!s.sides[p].dead){
   for(const i of G.sight(s,p)){const n=(counts.get(i)||0)+1;counts.set(i,n);if(n>=2)view.add(i)}
  }
  const units={},towns={},works={},taken={}
  for(const u of s.units)if(view.has(u.at)){
   const {id,at,p,r,hp,rank,might,ward,boat,evo,path,storm,deckPath}=u
   units[id]={id,at,p,r,hp,rank,might,ward,boat,evo,path,storm,deckPath,xp:0,moved:false,done:false}
  }
  for(const t of s.towns)if(view.has(t.at)){
   const {at,p,home,name,lvl,grow,wall,port,perk,charter}=t
   towns[at]={at,p,home,name,lvl,grow,wall,port:view.has(port)?port:-1,perk,charter,plots:t.plots.filter(i=>view.has(i)),types:[],deeds:[]}
  }
  for(const i of view){
   if(s.works[i])works[i]={...s.works[i],town:towns[s.works[i].town]?s.works[i].town:-1}
   if(s.taken[i])taken[i]=1
  }
  return {units,towns,works,taken,seen:[...view],met:Array(s.count).fill(true),learned:0,extra:[]}
 }
 const tape={round:s.round,opening:project(),events:[],neutral:true}
 let last=tape.opening
 function push(ev,next){
  let diff={}
  for(const k of ['units','towns','works','taken']){
   const obj={}
   for(const id in last[k])if(!next[k][id])obj[id]=null
   for(const id in next[k])if(JSON.stringify(next[k][id])!==JSON.stringify(last[k][id]))obj[id]=next[k][id]
   if(Object.keys(obj).length)diff[k]=obj
  }
  if(String(last.seen)!==String(next.seen))diff.mask=next.seen
  ev.diff=diff;last=next;tape.events.push(ev)
 }
 function observe(o,a,duel){
  const {k,i,j}=o.req
  if(!['go','hit','settle','port'].includes(k))return ()=>{}
  const before=project(),from=before.seen.includes(i)&&last.seen.includes(i),at=before.seen.includes(j)&&last.seen.includes(j)
  const who=G.peoples[G.clan(s,o.p)][0]+' '+o.name
  return ()=>{
   if(k==='hit'){
    if(!at)return
    const event={k,at:j,fire:!!a.fire,text:(from?who:'A strike')+' · '+(duel?'clash '+a.hit+' ↔ '+duel.hit:a.hit+(a.wall?' wall damage':' damage'))+(a.kill&&a.wall?' · captured':'')}
    if(from)event.from=i
    // Keep the exact visible start of a fight even if earlier orders were private.
    if(from&&!Object.values(last.units).some(u=>u.at===i))delete event.from
    push(event,project());return
   }
   const next=project(),arrived=next.seen.includes(j)
   if(k==='go'){
    if(!from&&!arrived)return
    const event={k,at:arrived?j:i,text:who+(!from?' came into view':!arrived?' left sight':' moved')}
    if(from&&arrived&&Object.values(last.units).some(u=>u.at===i)&&a.path.every(n=>last.seen.includes(n)&&before.seen.includes(n)&&next.seen.includes(n))){
     event.from=i;event.path=[...a.path]
    }
    push(event,next)
   }else if(arrived)push({k,at:j,text:k==='settle'?'A new settlement':'A new port'},next)
  }
 }
 return {observe,tape}
}
