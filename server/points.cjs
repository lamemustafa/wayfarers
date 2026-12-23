'use strict'
// Score completed deeds, never orders in a private plan. No score affects play.
const empty=()=>({founded:0,growth:0,flags:0})
function before(G,s,o,a,report){
 const p=o.p,land=G.mine(s,p).map(t=>[t,t.lvl])
 const capital=a.wall&&a.kill&&G.town(s,a.j)?.home===G.town(s,a.j)?.p
 return ()=>{
  const row=report[p].earned??=empty()
  for(const [t,lvl] of land)if(t.p===p)row.growth+=Math.max(0,t.lvl-lvl)
  if(a.k==='settle'){
   row.founded++
   row.growth+=G.town(s,a.i).lvl
  }
  if(capital)row.flags++
 }
}
function finish(G,s,ledger){
 if(s.winner===null)return
 const partial=!ledger||ledger.partial
 const rows=s.sides.map((h,p)=>{
  const found=s.towns.filter(t=>t.home<0&&h.seen[t.at]).length
  const study=G.tech.filter((_,k)=>k!==G.clan(s,p)&&G.has(s,p,k)).length
  const {founded,growth,flags}=partial?empty():ledger.rows[p]
  const pts=found+study*2+founded*4+growth*2+flags*12
  return {p,clan:G.clan(s,p),bot:p>=s.humans,found,study,founded,growth,flags,pts,
    status:p===s.winner?'Winner':h.dead?'Fallen':'Standing'}
 })
 const tier=r=>r.status==='Winner'?2:r.status==='Standing'?1:0
 rows.sort((a,b)=>tier(b)-tier(a)||b.pts-a.pts||a.p-b.p)
 rows.forEach((r,i)=>r.rank=i&&r.pts===rows[i-1].pts&&r.status===rows[i-1].status?rows[i-1].rank:i+1)
 return {rows,partial:!!partial}
}
function capture(G,t,r){
 const past=t.merits
 const merits={partial:past?past.partial:t.s.round!==1,rows:r.s.sides.map((_,p)=>{
  const row={...(past?.rows[p]||empty())},pay=r.report[p].earned
  if(pay)for(const k of Object.keys(row))row[k]+=pay[k]||0
  delete r.report[p].earned
  return row
 })}
 const table=finish(G,r.s,merits)
 if(table)for(const item of r.report)item.table=table
 return merits
}
module.exports={before,finish,capture}
