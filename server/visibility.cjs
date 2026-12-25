'use strict'
// Only this module turns an authoritative board into a network board.
// No client selects the audience, the explored cells or the saved prefix.
const G=require('./app/round.cjs')
const pick=(o,keys)=>Object.fromEntries(keys.filter(k=>o[k]!==undefined).map(k=>[k,o[k]]))
const indexed=(o,test)=>Object.fromEntries(Object.entries(o||{}).filter(([i])=>test(+i)))
const roomKeys='size land count humans chosen first style mode roam limit frontier inland charters musterRule reliefRule round quiet winner reason'.split(' ')
const ownKeys='clan gift draft mustered reliefUsed met news paid stock learned study seen dead extra fresh older slip lostAfloat pendingLoss raised kiteReady missed watchUsed'.split(' ')
const foeKeys='at p id r hp rank ward might boat evo path deckPath storm moved done fast'.split(' ')
const townKeys='at p home name lvl grow wall perk charter'.split(' ')
function publicTown(t,knows){
 return {...pick(t,townKeys),port:knows(t.port)?t.port:-1,plots:t.plots.filter(knows),deeds:[],types:[]}
}
function geography(s,p,knows){
 const world=G.W(s)
 const privatePlaces=arr=>arr.map((i,q)=>q===p&&knows(i)?i:-1)
 return {
  terrain:world.map.map((k,i)=>knows(i)?k:null),
  homes:world.homes.map((i,q)=>q===p||knows(i)&&s.sides[p].reports?.[i]?.home===q?i:-1),
  spawns:privatePlaces(world.spawns),keepers:privatePlaces(world.keepers),bays:privatePlaces(world.bays)
 }
}
function board(s,p,finished=false){
 const me=s.sides[p],sight=G.sight(s,p),visible=i=>finished||sight.has(i)
 const knows=i=>i>=0&&(visible(i)||!!me.seen[i])
 const chart=geography(s,p,knows)
 chart.player=p
 chart.visible=Object.fromEntries([...sight].map(i=>[i,1]))
 const reports={}
 for(const [i,t]of Object.entries(me.reports||{}))if(knows(+i)){
  reports[i]=t.p===p?t:publicTown(t,knows)
  if(t.home>=0)chart.homes[t.home]=t.at
 }
 const sides=s.sides.map((h,q)=>q===p?{...pick(me,ownKeys),reports}:
  {clan:h.clan,dead:h.dead,met:[],news:[],paid:[0,0,0,0],stock:[0,0,0,0],seen:[],reports:{},learned:0,extra:[],draft:0})
 const towns=[]
 for(const t of s.towns){
  if(t.p===p)towns.push(t)
  else if(visible(t.at))towns.push(publicTown(t,knows))
  else if(reports[t.at])towns.push(reports[t.at])
 }
 const units=[]
 for(const u of s.units){
  if(u.p===p)units.push(u)
  else if(visible(u.at))units.push({...pick(u,foeKeys),xp:0,...(u.patrol!=null?{patrol:-1}:{}),shownRange:G.reach(s,u)})
 }
 // Keep the real paths, prices and forecasts for this exact accepted
 // position, including the reason a visible target has cover.
 if(!finished&&s.winner===null){
  const options=chart.options={field:{},city:{},watch:{},study:G.choices(s,p)}
  for(const u of G.army(s,p))options.field[u.at]=G.field(s,u)
  for(const t of G.mine(s,p)){
   options.city[t.at]=G.city(s,t)
   const watch=G.watch(s,t)
   if(watch)options.watch[t.at]=watch
  }
 }
 const ownSites=new Set(G.mine(s,p).flatMap(t=>t.plots))
 const mayWork=i=>visible(i)||ownSites.has(i)
 const works=indexed(s.works,mayWork)
 for(const [i,site]of Object.entries(works))if(!towns.some(t=>t.at===site.town))works[i]={...site,town:-1}
 const pacts=Object.fromEntries(Object.entries(s.pacts||{}).filter(([key])=>key.split('-').includes(String(p))))
 return {...pick(s,roomKeys),turn:p,chart,units,towns,sides,works,pacts,
  bonus:s.bonus.map((b,q)=>q===p?b:0),
  next:1+Math.max(-1,...units.map(u=>u.id)),cool:indexed(s.cool,mayWork),stamps:indexed(s.stamps,mayWork),
  taken:indexed(s.taken,mayWork),fires:indexed(s.fires,visible),
  volleys:s.volleys.filter(([i,,j])=>visible(i)&&visible(j)),
  ...(finished&&s.fall?{fall:s.fall}:{}),pending:[],last:[]}
}
function view(t,p,orders){
 const projected=structuredClone(t.s)
 projected.turn=p
 for(const a of orders)if(!G.execute(projected,a))throw Error('Inconsistent saved orders')
 return board(projected,p)
}
function scoutMap(t,p,out){
 const s=t.s
 // A spectator only receives terrain already seen at elimination or in
 // the delayed clips they can actually play. The original seed stays private.
 const seen=new Set(s.sides[p].seen.flatMap((v,i)=>v?[i]:[]))
 const add=tape=>{
  for(const i of tape?.opening?.seen||[])seen.add(i)
  for(const e of tape?.events||[])for(const i of e.diff?.mask||e.diff?.add||[])seen.add(i)
 }
 add(out.loss)
 for(const tape of t.log||[])if(s.winner!==null||tape.round<=s.round-3)add(tape)
 return {...pick(s,['land','size','count','chosen','roam','inland']),chart:geography(s,p,i=>seen.has(i))}
}
function response(t,x,out){
 if(!out)return out
 const p=t.players.findIndex(h=>h.ticket===x.ticket)
 if(!t.s){
  if(!t.secure||!out.config)return out
  const {seed,...config}=out.config
  return {...out,secure:true,config}
 }
 if(p<0)return out
 if(t.s.sides[p].dead){
  if(t.secure&&out.map)return {...out,map:scoutMap(t,p,out),loss:{...out.loss,lesson:null}}
  if(t.secure&&out.tape)return {...out,map:scoutMap(t,p,out)}
  return out
 }
 const drafts=t.drafts[p]||[],orders=t.plans[p]||drafts.flat()
 const result={...out,accepted:orders.length}
 if(!t.secure)return result
 result.secure=true
 if(out.s)result.s=board({...t.s,turn:p},p,t.s.winner!==null)
 if(!out.locked&&orders.length&&(out.s||x.op==='draft'))result.preview=view(t,p,orders)
 return result
}
module.exports={response,board}
