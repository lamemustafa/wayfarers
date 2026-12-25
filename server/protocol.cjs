'use strict'
const E=require('./app/engine.cjs'),G=E.G,Stand=require('./stands.cjs')
const valid=c=>c&&[0,2,3,5].includes(c.quiet)&&[0,45,90,180].includes(c.pace)
const COVER=3600000
const empty=()=>({plans:{},drafts:{},deadlines:{},extended:{},expired:{},offers:{},decisions:{},since:0})
// `away` and `resigned` outlive a round and are missing from older rooms.
// Bots play both. Anything but a background status poll brings an away seat back; a resigned seat stays out.
const people=(t,s=t.s)=>E.people(s).filter(p=>!t.resigned?.[p])
const present=t=>people(t).filter(p=>!t.away?.[p])
const bot=(t,p)=>p>=t.s.humans||!!t.resigned?.[p]
// Without a clock, a locked player may stop waiting an hour after the first lock.
const coverAt=(t,p)=>t.plans[p]&&!t.policy.pace&&t.s.winner===null?(t.since||t.updated)+COVER:0
function open(t,s,now){
 if(!valid(t.policy))throw Error('Invalid room rules')
 s.quiet=t.policy.quiet;s.pacts={}
 return {...t,s:E.open(s),version:t.version+1,seq:1,updated:now,report:[],cool:{},...empty()}
}
function know(s,p,q){return p!==q&&s.sides[q]&&!s.sides[q].dead&&s.sides[p].met[q]&&s.sides[q].met[p]}
function counterparty(t,p){
 const s=t.s
 if(s.sides[p].dead)return []
 const items=[]
 for(let q=0;q<s.count;q++){
  if(!know(s,p,q))continue
  const k=G.pairKey(p,q),deal=s.pacts[k]
  items.push({p:q,bot:bot(t,q),blockedUntil:t.cool[k]||0,
   deal:deal?.until>=s.round?deal:undefined,
   offer:t.offers[k],decision:t.decisions[k]})
 }
 return items
}
function accept(t,p,q){
 const s=t.s,k=G.pairKey(p,q)
 s.pacts[k]={from:s.round+1,until:s.round+2}
 delete t.offers[k];t.cool[k]=s.round+3
}
function diplomacy(t,p,x){
 const {s}=t,q=x.other
 if(!Number.isInteger(q)||!know(s,p,q)||s.sides[p].dead||s.round<s.quiet)return false
 const k=G.pairKey(p,q)
 if(t.cool[k]>=s.round)return false
 if(x.action==='offer'){
  if(t.offers[k]!=null)return false
  if(!bot(t,q))t.offers[k]=p
  else{
   // A captain with a credible immediate breach declines. No use of hidden troops or plans.
   const visible=G.sight(s,q),threat=G.mine(s,p).some(town=>visible.has(town.at)&&town.wall<=4&&
    G.army(s,q).some(u=>G.W(s).dist(u.at,town.at)<=2&&G.melee(u.r)))
   if(threat){t.decisions[k]='declined';t.cool[k]=s.round+1}
   else accept(t,p,q)
  }
 }else if(x.action==='accept'&&t.offers[k]===q)accept(t,p,q)
 else if(x.action==='decline'&&t.offers[k]===q||x.action==='withdraw'&&t.offers[k]===p){
  t.decisions[k]=x.action==='decline'?'declined':'withdrawn';delete t.offers[k];t.cool[k]=s.round
 }else return false
 return true
}
function groups(s,p,g){
 if(!Array.isArray(g)||g.length>1024||g.some(list=>!Array.isArray(list)||!list.length||list.length>1024))return
 try{
  const orders=E.compile(s,p,g.flat()).map(o=>o.req)
  let pos=0;return g.map(list=>orders.slice(pos,pos+=list.length))
 }catch{return}
}
function finish(t,now){
 const here=present(t)
 if(!here.every(p=>t.plans[p])||!here.length&&people(t).length)return
 const r=E.resolve(t.s,t.plans)
 for(let p=0;p<t.s.humans;p++){
  r.report[p].timedOut=!!t.expired[p]
  if(t.away?.[p])r.report[p].notes.unshift(t.plans[p]?'You were away. Your saved orders were played.':'You were away. A bot played this round.')
  if(t.expired[p])r.report[p].notes.unshift('Time ran out. Used the last saved plan.')
  if(t.s.round===t.s.quiet)r.report[p].notes.push('Opening truce over. Check the map before you move.')
  for(const item of counterparty(t,p)){
   if(item.offer!=null)r.report[p].notes.push('An unanswered offer expired.')
   if(item.deal?.until===t.s.round)r.report[p].notes.push(G.peoples[G.clan(t.s,item.p)][0]+' truce ended.')
  }
 }
 if(r.s.winner===null&&!people(t,r.s).length){r.s.winner=-1;r.s.reason='noHumans'}
 const archive=Stand.capture(t,r)
 r.s.crewSearch=true
 Object.assign(t,empty(),archive,r,{version:t.version+1,updated:now})
}
// A request only settles one expired round. No unattended chain of idle turns.
function request(input,p,x,store,now){
 if(p<0)return x.op==='look'?{stage:'live',seat:-1}:undefined
 if(input.s.sides[p].dead){
  return ['look','read','watch','status','draft','end','parley','extend'].includes(x.op)?Stand.screen(input,p,x):undefined
 }
 const gone={stage:'live',seat:-1,resigned:true}
 if(input.resigned?.[p])return ['look','read','status','resign'].includes(x.op)?gone:undefined
 const read=['look','read','status'].includes(x.op)
 if(!read&&!['draft','end','extend','parley','cover','resign'].includes(x.op))return
 let t=input
 const change=()=>{
  if(t!==input)return
  t={...t,updated:now,seq:t.seq+1,plans:{...t.plans},drafts:{...t.drafts},deadlines:{...t.deadlines},
   extended:{...t.extended},expired:{...t.expired},cool:{...t.cool},offers:{...t.offers},decisions:{...t.decisions},
   away:{...t.away},resigned:{...t.resigned}}
 }
 const save=()=>{if(t!==input)store(t)}
 if(input.away?.[p]&&x.op!=='status'){change();delete t.away[p]}
 if(t.s.winner===null)for(const i of people(t)){
  if(!t.plans[i]&&t.deadlines[i]&&now>=t.deadlines[i]){
   change();t.plans[i]=t.drafts[i]?.flat()||[];t.expired[i]=true
  }
 }
 if(t!==input)finish(t,now)
 if(t.s.sides[p].dead){save();return Stand.screen(t,p,x)}
 if(x.op==='resign'&&t.s.winner===null){
  change();t.resigned[p]=true;delete t.deadlines[p]
  finish(t,now);save()
  return gone
 }
 const eligible=x.version===t.version&&!t.s.sides[p].dead&&t.s.winner===null
 const active=eligible&&!t.plans[p]
 let conflict=false
 if(!read&&eligible){
  if(x.op==='parley'){
   change();t.s={...t.s,pacts:{...t.s.pacts}}
   if(!diplomacy(t,p,x)){save();return}
  }else if(x.op==='cover'){
   if(!coverAt(t,p)||now<coverAt(t,p)){save();return}
   change()
   for(const i of present(t))if(!t.plans[i]){
    t.away[i]=true
    if(t.drafts[i]?.length)t.plans[i]=t.drafts[i].flat()
   }
   finish(t,now)
  }else if(active&&x.op==='extend'){
   if(!t.deadlines[p]||t.extended[p]){save();return}
   change();t.deadlines[p]+=45000;t.extended[p]=true
  }else if(active&&x.op==='draft'){
   const g=groups(t.s,p,x.groups)
   if(!g||!Stand.includes(t.drafts[p],g.flat())){save();return}
   // Lost acknowledgements and retries must not create new revisions.
   if((t.drafts[p]?.flat().length||0)!==g.flat().length){change();t.drafts[p]=g}
  }else if(x.op==='end'&&!active){
   conflict=!Array.isArray(x.moves)||x.moves.length!==t.plans[p].length||!t.plans[p].every((a,i)=>G.same(a,x.moves[i]))
  }else if(x.op==='end'){
   if(!Array.isArray(x.moves)){save();return}
   let orders
   try{orders=E.compile(t.s,p,x.moves).map(o=>o.req)}catch{save();return}
   if(!Stand.includes(t.drafts[p],orders)){save();return}
   change();const first=!Object.keys(t.plans).length
   t.plans[p]=orders
   if(first)t.since=now
   if(first&&t.policy.pace)for(const i of present(t)){
    if(i!==p)t.deadlines[i]=now+1000*(t.policy.pace+Math.min(45,Math.floor((t.s.round-1)/6)*15))
   }
   finish(t,now)
  }
 }
 save()
 if(t.s.sides[p].dead)return Stand.screen(t,p,x)
 const locked=!!t.plans[p]||t.s.sides[p].dead
 const status={seq:t.seq,seat:p,version:t.version,total:present(t).length,sealed:present(t).filter(i=>t.plans[i]).length,
  policy:t.policy,locked,now,deadline:locked?0:t.deadlines[p]||0,extended:!!t.extended[p],cover:coverAt(t,p),
  neighbors:counterparty(t,p),...(conflict?{conflictingDevice:true}:{})}
 if(['status','read','draft','parley','extend','cover'].includes(x.op)&&x.version===t.version&&
    (x.locked??false)===locked)return {...status,same:true}
 if(t.s.winner!==null&&!t.report[p]?.table){
  const table=require('./points.cjs').finish(G,t.s,t.merits)
  return {...status,stage:'live',s:{...t.s,turn:p},report:{...t.report[p],table},draft:[]}
 }
 return {...status,stage:'live',s:{...t.s,turn:p},report:t.report[p]||null,draft:locked?[]:t.drafts[p]||[]}
}
module.exports={open,request,valid}
