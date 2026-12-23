'use strict'
// One masked starting view and changed entities per visible event, never a global movie.
module.exports=(G,s,report)=>{
 const Merits=require('./points.cjs')
 const seats=Array.from({length:s.humans},(_,i)=>i).filter(p=>!s.sides[p].dead)
 function view(p){
  const h=s.sides[p],vis=G.sight(s,p)
  const towns={},units={},works={},taken={}
  for(const u of s.units)if(u.p===p||vis.has(u.at)){
   const entry=units[u.id]={...u}
   if(u.p!==p){
    delete entry.prev;delete entry.sky
    if(entry.patrol!=null)entry.patrol=-1
   }
  }
  for(const t of s.towns){
   const known=vis.has(t.at)||t.p===p?t:h.reports[t.at]
   if(known){
    const entry=towns[t.at]=structuredClone(known)
    if(entry.p!==p){
     entry.plots=entry.plots.filter(id=>h.seen[id])
     if(!h.seen[entry.port])entry.port=-1
    }
   }
  }
  for(const i of vis){
   if(s.works[i])works[i]={...s.works[i],town:towns[s.works[i].town]?s.works[i].town:-1}
   if(s.taken[i])taken[i]=1
  }
  return {towns,units,works,taken,seen:h.seen.flatMap((v,i)=>v?[i]:[]),met:[...h.met],learned:h.learned,extra:[...(h.extra||[])]}
 }
 const previous={}
 for(const p of seats)report[p].opening=previous[p]=view(p)
 function delta(old,next){
  const result={}
  for(const k of ['towns','units','works','taken']){
   const a=old[k],b=next[k],patch={}
   for(const id in a)if(!(id in b))patch[id]=null
   for(const id in b)if(JSON.stringify(a[id])!==JSON.stringify(b[id]))patch[id]=b[id]
   if(Object.keys(patch).length)result[k]=patch
  }
  for(const k of ['met','learned','extra'])if(String(old[k])!==String(next[k]))result[k]=next[k]
  if(next.seen.length>old.seen.length){
   const known=new Set(old.seen)
   result.add=next.seen.filter(i=>!known.has(i))
  }
  return result
 }
 function witness(o,a,duel){
  const r=o.req,k=r.k
  if(!['go','hit','settle','watch','train','build','port','upgrade','salvage','evolve','promote','project','repair','gather','signal','perk','charter'].includes(k))return ()=>{}
  const credit=Merits.before(G,s,o,a,report)
  const before=seats.map(p=>G.sight(s,p)),target=G.unit(s,r.j)?.p??G.town(s,r.j)?.p
  return ()=>{
   credit()
   for(const [i,p] of seats.entries()){
    const old=before[i],own=p===o.p,seen=G.sight(s,p)
    const start=old.has(r.i),end=seen.has(r.j),saw=old.has(r.j)
    if(!own&&!saw&&!end&&!(k==='go'&&start))continue
    let ev={at:r.j,k}
    if(k==='go'){
     if(!own&&!start&&!end)continue
     if(!own&&!end){ev.at=r.i;ev.text=o.name+' left sight'}
     else if(!own&&!start)ev.text=o.name+' came into view'
     else{
      ev.text=(own?'Your ':'Rival ')+o.name+' moved'
      if(own||a.path.every(j=>old.has(j)&&seen.has(j))){ev.from=r.i;ev.path=[...a.path]
       if(a.path.length>=2)ev.text+=' · '+a.path.length+' steps'+(a.stride?' · can still act':a.stop?' · action spent':'')}
     }
    }else if(k==='hit'){
     if(!saw&&!own)continue
     if(start||own)ev.from=r.i
     ev.text=(own?'You dealt ':target===p?'You took ':'Strike · ')+a.hit+(a.wall?' wall damage':' damage')
     if(duel)ev.text=own?'Clash · dealt '+a.hit+', took '+duel.hit:target===p?'Clash · dealt '+duel.hit+', took '+a.hit:'Clash · both hit'
     else if(a.back)ev.text+=own?' · took '+a.back:target===p?' · hit back for '+a.back:''
     if(a.kill)ev.text+=a.wall?' · captured':' · fell'
     ev.fire=!!a.fire
    }else{
     if(!own&&!end)continue
     const text={train:'Crew trained',watch:'Watch called',port:'Port built',settle:'Settlement founded',build:'Site built',project:'Project completed',repair:'Wall repaired',upgrade:'Site upgraded',promote:'Crew promoted',perk:'Town improved',charter:'Port upgraded',salvage:'Barrow searched',gather:'Resources taken',signal:'Scouting',evolve:'Crew evolved'}[k]
     if(!text||!own&&['gather','signal','salvage'].includes(k))continue
     ev.text=k==='watch'?'Town watch · can act now':k==='train'?
      (own?'Your ':'Rival ')+G.roles[a.v][0]+' trained · ready next round':text
    }
    const next=view(p)
    ev.diff=delta(previous[p],next);previous[p]=next
    report[p].events.push(ev)
   }
  }
 }
 // A volley can come from beyond sight. Show only damage to an observed wall.
 witness.dusk=()=>{
  if(!s.volleys?.length)return
  for(const p of seats){
   const visible=G.sight(s,p),hits=new Map()
   for(const [,,at,n] of s.volleys)if(visible.has(at))hits.set(at,(hits.get(at)||0)+n)
   for(const [at,n] of hits){
    const next=view(p)
    report[p].events.push({at,k:'volley',text:'Sunstone · '+n+' wall damage',diff:delta(previous[p],next)})
    previous[p]=next
   }
  }
 }
 witness.heal=(p,u,amount)=>{
  if(!previous[p])return
  const next=view(p),diff=delta(previous[p],next);previous[p]=next
  report[p].events.push({k:'care',at:u.at,text:G.title(s,u)+' recovered '+amount+' HP at round end',diff})
 }
 return witness
}
