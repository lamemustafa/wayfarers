'use strict'
// A single local drill, computed only at elimination. The caller keeps the losing
// player's existing view. Never send rival orders, new coordinates or a second map.
function lesson(E,base,plans,seat,report){
 const G=E.G,s={...base,turn:seat},w=G.W(s),at=w.homes[seat],t=G.town(s,at)
 if(!t||t.p!==seat||!report.opening?.towns?.[at])return null
 const options=[],vis=G.sight(s,seat),tried=new Set()
 function add(a,text,why,rank){
  if(!a||!G.legal(s,a)||!vis.has(a.i)||!vis.has(a.j))return
  if(tried.has(text))return
  tried.add(text);options.push({a:E.simple(a),text,why,rank})
 }
 const guard=G.unit(s,at)
 for(const u of G.army(s,seat)){
  if(w.dist(u.at,at)>5)continue
  const n=G.title(s,u)
  for(const a of G.field(s,u)){
   if(a.k==='hit'&&G.unit(s,a.j)&&vis.has(a.j)&&w.dist(a.j,at)<=3){
    const target=G.title(s,G.unit(s,a.j))
    add(a,'Hit the '+target,n+' · '+a.hit+' predicted damage',a.kill?7:2)
   }
   if(a.k==='repair'&&a.i===at)add(a,'Repair the wall',n+' · +'+a.restore+' wall',8)
   if(a.k==='go'&&a.j===at)add(a,'Guard with '+n,u.hp+' health · move onto the gate',9)
  }
 }
 const watch=G.watch(s,t)
 if(watch)add(watch,'Call the town watch','Bring help to the capital',5)
 for(const a of G.city(s,t))if(a.k==='train'&&a.j===at){add(a,'Train a '+G.roles[a.v][0],'Raise a defender at the gate',4);if(options.length>5)break}
 const choices=[]
 if(guard?.p===seat)options.push({text:'Hold the gate',why:G.title(s,guard)+' stays · no orders',rank:6})
 for(const c of options.sort((a,b)=>b.rank-a.rank)){
  const orders=c.a?[c.a]:[]
  if(JSON.stringify(orders)===JSON.stringify(plans[seat]))continue
  const result=E.resolve(base,{...plans,[seat]:orders}),after=result.s
  const city=G.town(after,at),held=city?.p===seat&&!after.sides[seat].dead
  const points=c.a?[c.a.i,c.a.j]:[at]
  const choice={text:c.text,why:c.why,held:!!held,wall:held?city.wall:0,points}
  const defender=G.unit(after,at)
  if(held&&c.a?.k==='go'&&defender?.p===seat&&defender.id===G.unit(s,c.a.i)?.id)
   choice.garrison={id:defender.id,hp:defender.hp}
  if(c.a?.k==='hit'&&result.report[seat].done===0)choice.skipped=true
  choices.push(choice)
  if(choices.length===3)break
 }
 return {at,name:t.name,round:s.round,wall:t.wall,choices}
}
module.exports=lesson
