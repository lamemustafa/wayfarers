'use strict'
const protocol=require('./protocol.cjs')
const G=require('./app/round.cjs')
// Public settings describe the geography, never its random source. On
// demand, compare a few generated starts without revealing the capitals.
function privateCoast(config,tribes,options){
 let best,near=-1,pair=-1
 const seeds=crypto.getRandomValues(new Uint32Array(config.spread?4:1))
 for(const seed of seeds){
  const s=G.start(seed,config.size,config.land,tribes.length,tribes[0],config.first,options)
  const w=G.W(s)
  let closest=Infinity,human=Infinity
  for(const [i,a] of w.homes.entries())for(let j=0;j<i;j++){
   const n=w.dist(a,w.homes[j])
   closest=Math.min(closest,n)
   if(i<options.humans)human=Math.min(human,n)
  }
  if(options.humans<2)human=closest
  if(closest>=near&&human>=pair&&closest+human>near+pair){best=s;near=closest;pair=human}
 }
 return best
}
const id=x=>typeof x==='string'&&/^[a-f0-9]{32}$/.test(x)
const int=(n,lo,hi)=>Number.isInteger(n)&&lo<=n&&n<=hi
const err=error=>({error})
const tribe=x=>int(x,0,3)
const valid=c=>c&&int(c.size,0,4)&&int(c.land,0,4)&&int(c.seed,1,999999)&&['dominion','season','crown','wake'].includes(c.style)&&int(c.limit,5,99)&&int(c.first,-1,1)&&int(c.gift,0,5)&&typeof c.roam==='boolean'
const clean=c=>({seed:c.seed,land:c.land,size:c.size,style:c.style,limit:c.limit,first:c.first,gift:c.gift,roam:c.roam})

// No mutable cross-request state. The storage adapter commits only after validation.
function run(t,x,now,store){
 const active=(room,seat,cmd)=>protocol.request(room,seat,cmd,store,now)
 function view(t,ticket){
  const seat=t.players.findIndex(p=>p.ticket===ticket)
  const v={...summary(t),seat}
  if(seat>=0&&t.s&&!t.paused){v.s=t.s;if(t.s.turn===seat&&t.draft.length)v.draft=t.draft}
  if(t.paused&&seat===t.s?.turn)v.pending=t.draft.reduce((n,g)=>n+g.length,0)
  return v
 }
 function change(t,ticket,changes){
  const q={...t,...changes,version:t.version+1,updated:now,recovered:false}
  store(q)
  return view(q,ticket)
 }
 function summary(t){
  return {code:t.code,version:t.version,updated:t.updated,players:t.players.map(p=>p.clan),
   bots:t.bots,config:t.config,policy:t.policy,stage:'open'}
 }
  const {op,ticket}=x,seat=id(ticket)?t.players.findIndex(p=>p.ticket===ticket):-1
  if(t.s)return active(t,seat,x)
  if(op==='look'||op==='read'){
   if(op==='read'&&seat<0)return
   if(x.version===t.version){
    return {same:true,version:t.version}
   }
   return view(t,ticket)
  }
  if(!id(ticket))return
  if(!t.s){
   const {players,bots}=t
   if(op==='join'){
    if(!tribe(x.clan))return
    if(seat>=0&&players[seat].clan===x.clan)return view(t,ticket)
    if(players.some(p=>p.clan===x.clan)||bots.includes(x.clan))return err('taken')
    if(seat<0&&players.length+bots.length>=4)return err('full')
    const next=players.slice()
    next[seat<0?players.length:seat]={ticket,clan:x.clan}
    return change(t,ticket,{players:next})
   }
   if(seat<0||x.version!==t.version)return
   if(op==='leave'&&seat>0)return change(t,ticket,{players:players.filter((p,i)=>i!==seat)})
   if(seat!==0)return
   if(op==='remove'&&int(x.seat,1,players.length-1))return change(t,ticket,{players:players.filter((p,i)=>i!==x.seat)})
   if(op==='bot'&&tribe(x.clan)&&!players.some(p=>p.clan===x.clan)){
    return change(t,ticket,{bots:bots.includes(x.clan)?bots.filter(c=>c!==x.clan):[...bots,x.clan]})
   }
   if(op==='world'&&t.secure&&x.config)x={...x,config:{...x.config,seed:1}}
   if(op==='world'&&valid(x.config)&&x.config.style==='dominion'&&protocol.valid(x.policy))return change(t,ticket,{config:{...clean(x.config),...(t.secure?{spread:x.config.spread===true}:{})},policy:{quiet:x.policy.quiet,pace:x.policy.pace}})
   if(op!=='start'||players.length+bots.length<2)return
   const tribes=[...players.map(p=>p.clan),...bots],c=t.config
   const options={mode:'room',style:c.style,humans:players.length,tribes,limit:c.limit,roam:c.roam,gift:c.gift,rival:tribes[1],shufflePeople:false}
   const s=t.secure?privateCoast(c,tribes,options):G.start(c.seed,c.size,c.land,tribes.length,tribes[0],c.first,options)
   const n=protocol.open(t,s,now);store(n);return active(n,seat,{op:'look'})
  }

}
function host(code,ticket,clan,now){
 if(!id(ticket)||!tribe(clan)||!id(code))return
 return {schema:1,code,version:1,updated:now,players:[{ticket,clan}],bots:[],
  policy:{quiet:3,pace:90},config:{style:'dominion',limit:30,size:1,land:0,
  roam:true,first:0,gift:0,seed:1+Math.floor(Math.random()*999999)},s:null,paused:false,draft:[]}
}
module.exports={host,run}
