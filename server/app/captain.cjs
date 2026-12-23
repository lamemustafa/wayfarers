/* The four captains use the same legal orders and costs as the player. */
const Captain=(()=>{
const G=typeof Game==='undefined'?require('./round.cjs'):Game,S=G.S;
const rank=(list,f,minimum=0)=>{
 let best,value=minimum;for(const x of list){let v=f(x);if(v>value){best=x;value=v}}return best
};
const styles=['sail','siege','grow','scout'];
function research(s,style,intent){
 const p=s.turn,h=s.sides[p];
 const path={sail:[0,3,2,6,4,1,5,8,7,11,10,9],grow:[2,6,3,10,1,5,0,4,7,11,9,8],siege:[1,5,3,9,7,2,6,0,4,11,10,8],scout:[3,7,2,6,11,1,5,0,4,9,10,8]}[style];
 if(G.wake(s)){
  const sequence=style==='siege'?[0,1,5,4,9,8,3,7,2,6,12,13,10,11,14,15]:style==='grow'?[0,2,4,6,3,1,5,8,10,7,11,9,12,13,14,15]:style==='scout'?[0,3,4,7,1,5,8,12,2,6,11,15,9,10,14,13]:[0,4,1,5,8,12,3,2,6,7,9,10,11,13,14,15];
  const n=sequence.find(k=>!G.has(s,p,k));
  return G.choices(s).find(a=>a.v===n&&G.afford(s,a))
 }
 if(s.style==='dominion'){
  // Secure a port, choose a tradition, then commit to a land or naval breakthrough.
  const paths={
   sail:[0,16,4,24,1,5,8,20,32,3,2,6,28,36,12,9,7,13,11,15,10,14],
   siege:[0,1,17,5,4,9,21,3,2,8,13,7,29,25,37,6,11,12,15,10,14],
   grow:[2,0,18,6,4,3,10,22,1,5,26,30,7,15,25,33,38,8,11,31,34,9,12,13,14],
   scout:[0,3,19,27,7,4,1,5,35,2,6,11,23,8,31,39,9,15,12,13,10,14]
  };
  const p=s.turn,h=s.sides[p],w=G.W(s),land=s.land,folk=G.clan(s,p),bank=paths[style];
  const inland=land===1||land===3;
  if(inland&&style!=='sail'){
   const lanes={grow:[2,18,6,3,1,5,10,22,7,11,26,25,9,0,4],siege:[1,5,17,9,21,25,3,2,7,29,37,0,4],scout:[3,19,27,7,1,5,35,2,6,11,23,0,4]};
   bank.unshift(...lanes[style])
  }
  const priority=land===2?[0,4,24]:land===1?[1,5]:land===4?[0,4]:land===3?[3]:[];
  if(s.round<=5&&!inland)bank.splice(1,0,...priority);
  if(style==='scout')bank.unshift(...(land===2?[0,4,3,27,19,7,1,5,8,2,6,11,15]:land===0?[0,3,27,19,4,7,2,6,11,1,5,8]:[3,27,19,7,1,5,35,2,6,11,23]));
  if(folk===3&&style!=='sail'&&s.round<4&&land!==2)bank.unshift(3,27);
  if(folk===1&&style!=='sail'&&s.round<4&&land!==2)bank.unshift(1,5);
  if(style==='grow'&&inland)bank.unshift(2,18,6,3,1,5,7);
  if(style==='siege'&&land===1)bank.unshift(1,5,17,25,9);

  if(style==='siege'&&land===2)bank.unshift(0,4,1,17,5,9,21,8);
  if(land===4&&style==='scout')bank.unshift(3,0,27,4,19);
  if(land===2&&style==='grow')bank.unshift(2,0,18,6,4,3,10,22);
  if(style==='scout'&&land===2)bank.unshift(0,4,3,19,27,1,5,8);
  if(style==='siege'&&inland&&folk===1)bank.unshift(1,5,17,9,21);
  if(s.round>=6&&s.round<14&&style!=='scout')bank.splice(4,0,...[[24],[25],[26],[27]][folk]);
  if(s.round>=17&&style!=='grow'&&h.seen.some((x,i)=>x&&w.map[i]===9&&G.loc(s,p,i))&&G.mine(s).length>=3)bank.splice(9,0,26,30);
  if(intent&&intent.mode!=='grow'){
   const reserve=[2,18,6];
   if(intent.mode==='guard'&&intent.atSea)bank.unshift(7,11,15);
   else if(intent.mode==='guard')bank.unshift(1,25,5);
   else if(inland)bank.unshift(...reserve,3,27,1,5,10,22,35);
   else if(intent.contact&&intent.water&&intent.route)bank.unshift(...reserve,0,4,3,27,1,5,8,10,22,32);
  }
  // Shared island doctrine. Any tradition can buy an escort. Only a
  // sighting or an actual pair at sea justifies diverting the research.
  if(land===2&&s.size>=2&&G.has(s,p,4)){
   const crews=G.army(s,p).filter(u=>u.boat&&G.melee(u.r));
   const targets=Object.values(h.reports).filter(t=>t.home===t.p&&t.p>=0&&t.p!==p&&!s.sides[t.p].dead);
   if(crews.length&&targets.length){
    if(style!=='sail'&&G.has(s,p,5)&&G.has(s,p,8))bank.unshift(24,32);
    if(!G.has(s,p,8)&&targets.some(t=>w.dist(w.homes[p],t.at)>10))bank.unshift(1,5,8)
   }
   if(!G.has(s,p,24)){
    const vis=G.sight(s,p),raiders=s.units.filter(u=>u.p!==p&&u.boat&&vis.has(u.at));
    if(crews.length>=2||G.mine(s,p).some(t=>t.port>=0)&&(raiders.length>=2||raiders.some(u=>u.r===9)))bank.unshift(24)
   }
  }
  // When the transports have outrun the home coast, buy sight for the
  // search. Keep the captain's oath and don't divert an active home defence.
  if(land===2&&s.size>=3&&G.has(s,p,4)&&G.oath(s,p)!=null&&!G.has(s,p,16)&&
     intent?.mode!=='guard'&&G.army(s,p).some(v=>v.boat&&G.melee(v.r)&&w.dist(w.homes[p],v.at)>5)){
   const known=Object.values(h.reports).some(t=>t.p>=0&&t.p!==p&&t.home===t.p&&!s.sides[t.p].dead);
   if(!known)bank.unshift(1,5,8,12);
   else bank.unshift(1,5,8,24,32,9,13)
  }
  bank.push(24,25,26,27,28,29,30,31,32,33,34,35,36,37,38,39);
  const allowed=G.choices(s);
  const n=paths[style].find(k=>allowed.some(a=>a.v===k));
  return allowed.find(a=>a.v===n&&G.afford(s,a))
 }
 path.push(12,13,14,15);
 return rank(G.choices(s).filter(a=>G.afford(s,a)),a=>100-5*path.indexOf(a.v)+(s.land===2&&[0,4].includes(a.v)?48:0)+(s.land===1&&[1,5].includes(a.v)?30:0))
}
// Distance to a reported capital through the known coast. Unknown tiles are
// tentatively open. Defer to the rules for legal moves and boarding.
function campaign(s,u,target){
 const w=G.W(s),h=s.sides[u.p],wet=S.water,dist=new Int16Array(w.n).fill(-1);
 const queue=[target];dist[target]=0;
 const afloat=u.boat,climb=G.clan(s,u.p)===1||G.has(s,u.p,5),shoal=G.has(s,u.p,0);
 for(let n=0;n<queue.length;n++){
  const i=queue[n];
  for(const j of w.near[i]){
   if(dist[j]>=0)continue;
   if(h.seen[j]){
    const k=w.map[j];
    if(k===2&&!climb||wet(k)&&!afloat&&!(k===5&&shoal))continue
   }
   dist[j]=dist[i]+1;queue.push(j)
  }
 }
 return dist
}
// Rank actual training orders with information available to this crew.
// A known coast is useful, an unseen enemy formation is not a reason to train.
function studyPaths(s,u,style,choices){
 const opts=choices.filter(a=>a.k==='evolve'&&G.afford(s,a));
 if(!opts.length)return [];
 const p=u.p,w=G.W(s),d=w.dist,vis=G.sight(s,p),k=w.map[u.at],cl=G.clan(s,p);
 const ring=w.disk(u.at,4).filter(i=>vis.has(i));
 const available=j=>G.has(s,p,j),any=f=>ring.some(i=>f(w.map[i],i));
 const home=G.native(s,u),hill=G.high(k),trees=any(t=>t===1),wet=any(t=>S.water(t)),rocks=any(t=>G.high(t));
 const fleet=G.army(s,p),allies=fleet.filter(v=>v!==u&&d(v.at,u.at)<=3),forces=allies.filter(v=>!v.boat&&v.r!==4);
 const foes=s.units.filter(e=>e.p!==p&&vis.has(e.at)&&d(e.at,u.at)<=6);
 const is=r=>foes.some(e=>G.kind(s,e)===r),water=foes.some(e=>e.boat),melee=foes.some(e=>G.melee(G.kind(s,e))),bow=is(2)||is(6);
 const pressure=foes.length>0,own=G.mine(s,p),village=any((_,i)=>G.town(s,i)?.p===-1);
 const station=G.town(s,u.at)?.p===p,breach=own.some(t=>t.wall<G.maxwall(t)&&d(t.at,u.at)<5);
 const rival=Object.values(s.sides[p].reports).filter(t=>t.p>=0&&t.p!==p),wall=rival.some(t=>d(t.at,u.at)<8);
 const port=rival.some(t=>t.port>=0),cross=wet&&(s.land===2||own.some(t=>t.port>=0&&d(u.at,t.port)<5));
 const loss=G.hp(u)-u.hp,escort=allies.some(e=>e.boat),need=allies.some(v=>v.hp<G.hp(v));
 const open=any((t,i)=>t===9&&!s.works[i]),food=any(t=>t===0||t===3),crops=any(t=>t===0||t===3||t===1);
 const values=[
  available(19)?11:7+6*village,10+6*wall,9+5*(foes.length>1),7+5*water,8+6*own.some(t=>t.lvl<2),
  7+6*melee,wall?17:8,10+4*pressure,6+7*need,8+6*water,
  8+4*(!pressure)+3*home,7+8*wall,5+9*(hill||home)+2*available(11),8+5*water+3*(cl===0),5+6*food+4*(cl===2),
  5+6*rocks+3*home,available(37)?10:14,3+7*(is(2)||is(5))+6*(trees&&cl===3),3+4*Math.min(3,forces.length),4+7*rocks+3*available(36),
  4+8*melee+4*is(5),5+8*bow+4*station,4+9*(home||!!s.works[u.at]),3+6*water+5*Number(forces.length>0),
  3+9*breach+4*station,4+4*(forces.length>0)+7*(is(0)||is(7)||cl===1&&hill),5+6*is(2)+4*wall,5+9*(melee&&loss===0),4+5*bow+4*(forces.length>1),4+6*water+5*is(2),
  wet||home?6+4*pressure+4*home:0,cross?14+3*wall:0,water?18:cross?7:0,water?14+3*available(28):4,
  any(t=>t===5)&&own.some(t=>t.port<0)?15:0,water?16:cross?5:0,wet?6+6*water+4*G.shore(w,u.at):0,port&&wet?14:wet&&pressure?7:0,escort?12+3*need:0,port&&escort?17:4,
  village?15:4,breach?12+3*station:pressure&&station?7:loss>=4?6:0,food?8+3*(cl===2):4,6+3*Math.min(3,loss),crops&&forces.length?9+6*need:5,
  5+6*(home||hill||k===6),allies.some(v=>v.boat||v.r===6)?14:4,open?13:5,8+6*(forces.length>2),forces.length?13:5
 ];
 return opts.map(a=>{
  const spec=Math.floor(a.v/10),same=allies.filter(v=>G.skill(s,v)===a.v).length;
  const taste=[style==='siege',style==='scout',pressure&&style==='siege',style==='sail',style==='grow'][spec];
  const spare=Math.min(...a.cost.map((v,i)=>v?s.sides[p].stock[i]-v:100));
  const value=values[a.v]+2*Number(taste)+Number(spec===4)*Math.min(4,loss)-4*same-2*Number(spare===0);
  return {a,value}
 }).sort((x,y)=>y.value-x.value||x.a.v-y.a.v)
}

function orders(s,u,style,preference=0){
 const war=s.style==='dominion',p=s.turn,w=G.W(s),h=s.sides[p],vis=G.sight(s,p),stock=h.stock;
 const force=G.army(s,p),homes=G.mine(s,p),enemies=s.units.filter(e=>e.p!==p&&vis.has(e.at));
 const foes=Object.values(h.reports).filter(t=>t.p>=0&&t.p!==p),vacant=Object.values(h.reports).filter(t=>t.p<0);
 const near=(a,b)=>w.dist(a,b),stone=G.stones(s,p),points=G.points(s,p),needStone=(!stone&&points>=w.goal*.45);
 const worker=u.r===4&&!u.boat,rider=u.r===0,archer=u.r===2,eco=style==='grow',sea=style==='sail'||s.land===2;
 const scarcity=k=>k===2?stock[2]===0?14:stock[2]<3?5:-11:stock[k]<3?27:stock[k]<6?14:stock[k]>17?-24:0;
 const dues=G.fare(s,p),canSettle=dues.every((n,i)=>stock[i]>=n);
 const threat=homes.some(t=>enemies.some(e=>near(t.at,e.at)<=3));
 // Pressure a visible supply line, or race for the public stone charge.
 const plots=foes.flatMap(t=>t.plots.filter(i=>vis.has(i)&&s.works[i]&&G.town(s,s.works[i].town)?.p!==p));
 const challengers=s.sides.some((q,id)=>id!==p&&h.met[id]&&!q.dead&&(s.pending.includes(id)||G.points(s,id)>=w.goal-5));
 const current=w.map[u.at],fresh=G.loc(s,p,u.at),hold=current===6&&(war||stone<2&&points>=w.goal*.45);
 const opts=G.field(s,u).filter(a=>G.afford(s,a));
 const march=war&&stone&&!worker&&!hold&&foes.filter(t=>t.home===t.p&&t.wall<=4).sort((a,b)=>near(u.at,a.at)-near(u.at,b.at))[0];
 const paths=march&&campaign(s,u,march.at);
 const target=i=>{
  const k=w.map[i],boat=S.water(k)&&(u.boat||G.port(s,i)?.p===p),r=boat||archer?2:1;
  const D=near(u.at,i);let score=0;
  const c=G.loc(s,p,i);
  if(worker&&c){
   if(k===9&&!s.works[i]&&G.has(s,p,26)&&stock[1]>=3)score=Math.max(score,eco?78:58);
   let site=s.works[i],ind=G.industries[k];
   if(ind?.length&&(!site||site.level<2)&&!G.town(s,i)&&!G.port(s,i)&&G.has(s,p,ind[site?3:2])&&(site?stock[0]>=2&&stock[1]>=3&&stock[2]>=1:stock[S.good[k]===1?0:1]>=2)){
    score=Math.max(score,(site?52:60)+scarcity(S.good[k])+(c.lvl<2?12:0))
   }
   const y=G.yieldAt(s,u,i);
   if(y)score=Math.max(score,23+scarcity(S.good[k])+y*2+(c.lvl<2&&!s.stamps[i]?17:0)+(s.works[i]?10:0));
   if(i===c.at&&c.lvl>=2&&!c.perk)score=Math.max(score,79);
   if(k===5&&c.port<0&&G.has(s,p,0)&&near(c.at,i)<=2&&sea&&stock[1]>=2)score=Math.max(score,71)
  }
  if(k===8&&!s.taken[i])score=Math.max(score,worker?48:29);
  const unseen=w.disk(i,2).reduce((n,j)=>n+(!h.seen[j]?1:0),0);
  if(!worker||homes.length<2){
   if(!archer&&canSettle)for(const t of vacant){
    const d=near(i,t.at),claimed=force.some(v=>v!==u&&v.r!==2&&near(v.at,t.at)<d);
    score=Math.max(score,(eco?66:57)-d*4-(claimed?18:0)+(d===0?19:0))
   }
   for(const j of w.stones){
    const d=near(i,j);
    const hostile=enemies.some(e=>e.at===j)||war&&vis.has(j)&&s.fires[j]!=null&&s.fires[j]!==p;
    if(hostile)score=Math.max(score,(war?162:challengers?120:93)-4*Math.abs(d-r));
    if(!war&&challengers&&style!=='grow')score=Math.max(score,98-d*3.5);
    if(force.some(v=>v!==u&&v.at===j))continue;
    score=Math.max(score,(war?s.round<G.fireAt(s)-4&&stone?90:164:needStone?99:points>=w.goal-4?72:style==='scout'?48:35)-d*3.25+(d===0?13:0))
   }
   if(!worker)for(const at of plots){
    const d=near(i,at);
    if(d<6)score=Math.max(score,(style==='siege'?91:73)+(s.works[at].level===2?9:0)-d*5)
   }
   for(const t of foes){
    if(war&&t.home===t.p){
     const push=stone&&t.wall<=4&&s.round<w.limit;
     const d=march===t&&paths[i]>=0?paths[i]:near(i,t.at);
     score=Math.max(score,(push?195:143)-3*Math.abs(d-Math.min(2,r)))
    }
    score=Math.max(score,(style==='siege'?71:53)+(t.wall<4?12:0)-4*Math.abs(near(i,t.at)-r))
   }
   for(const e of enemies){
    const risk=homes.some(t=>near(t.at,e.at)<=2);
    score=Math.max(score,(risk?108:w.map[e.at]===6?106:style==='siege'?85:70)-7*Math.abs(near(i,e.at)-r))
   }
   const mid=(w.n-1)/2;
   score=Math.max(score,(homes.length>=3?53:38)-1.52*near(i,mid)+unseen*(boat||rider?1.45:1.2));
   if(!stone&&force.length>=4&&!archer&&rider&&u.id===Math.min(...force.filter(v=>v.r===0).map(v=>v.id)))
    score=Math.max(score,93-2.9*near(i,mid));
   if(boat&&!u.boat&&!worker&&sea&&!force.some(e=>e.boat))score+=17;
   if(boat&&u.boat&&D>1&&unseen>0)score+=4;
   if(boat&&u.boat&&G.port(s,i))score-=6;
   if(archer&&enemies.some(e=>near(e.at,i)===1))score-=9;
  }
  if(!worker&&c&&G.yieldAt(s,u,i)>0&&stock[S.good[k]]<=1)score=Math.max(score,38);
  return score+(worker?0:unseen*.31)+([1,7,2].includes(k)?1:0)
 };
 const base=target(u.at),ratings=war?studyPaths(s,u,style,opts):[];
 return rank(opts,a=>{
  if(a.k==='promote')return 190+Number(a.v===(u.hp<=3||u.r===1&&u.rank===0?2:1));
  if(a.k==='hit'){
   if(hold&&a.advance&&(war||points>=w.goal-2)&&!a.wall)return -1;
   return 80+a.hit*6-a.back*4+(a.kill?42:0)+(a.wall?8:0)+(w.map[a.j]===6?31:0)-(a.left?0:45)
  }
  if(a.k==='settle')return 139;
  if(a.k==='evolve'){
   // Keep a first settlement affordable and avoid upgrades the crew cannot use.
   if(homes.length<2&&a.cost.some((k,j)=>stock[j]-k<dues[j])&&!threat)return 0;
   if(u.r===4&&!u.boat&&homes.every(t=>t.lvl===3))return 0;
   const bias=war?(ratings.find(x=>x.a===a)?.value||0)-9:0;
   if(bias< -5)return 0;
   return (u.r===4?58:u.r===2?80:threat?47:60)+bias
  }
  if(a.k==='project')return 81;
  if(a.k==='salvage')return 83;
  if(a.k==='perk')return 83+Number(a.v===(threat?1:2));
  if(a.k==='repair')return G.town(s,u.at).wall<4?76:18;
  if(a.k==='charter'){
   const store=opts.find(o=>o.k==='charter'&&o.v===1),landing=opts.find(o=>o.k==='charter'&&o.v===2);


   const pick=preference||(landing&&(!store.sites||style==='scout'||style==='sail'&&store.sites<2)?2:store.sites?1:0);
   if(a.v!==pick)return 0;
   return threat?29:71
  }
  if(a.k==='port'){
   // Don't sacrifice the only food gatherer before the first claim.
   if(worker&&homes.length===1&&!s.stamps[u.at])return 1;
   return (sea?62:stock[1]>6?32:5)+(worker?6:0)+(style==='sail'?9:0)
  }
  if(a.k==='gather'){

   return (worker?32:16)+scarcity(a.stock)+a.growth*6+a.amount+(a.level?5:0)-(u.boat&&a.level===0?12:0)
  }
  if(a.k==='build'||a.k==='upgrade'){
   if(!worker&&!(u.boat&&a.tile===5))return !threat&&stock[a.stock]<7?43:eco&&fresh?.lvl<2?21:5;
   const want=scarcity(a.stock);
   return (a.k==='upgrade'?52:48)+(eco?9:0)+(a.stock===2? -9:0)+(want<0?want:0)+(fresh?.lvl<2?9:0)
  }
  if(a.k==='go'){
   if(hold)return -1;
   if(a.pilot){const gain=G.yieldAt(s,u,a.j);return 62+gain+Math.min(10,scarcity(S.good[w.map[a.j]]))}
   const delta=target(a.j)-base;if(delta<.15)return 0;
   return Math.min(75,delta+21+(!worker&&G.town(s,a.j)?.p===-1?20:0))
  }
  return 0
 },1)
}
function build(s,t,style){
 const army=G.army(s),w=G.W(s),count=G.mine(s).length,vis=G.sight(s,t.p),stock=s.sides[t.p].stock;
 const danger=s.units.some(u=>u.p!==t.p&&vis.has(u.at)&&w.dist(t.at,u.at)<=3);
 const workers=army.filter(u=>u.r===4&&!u.boat).length;
 const desired=Math.min(G.cap(s),count+(style==='siege'?4:style==='scout'?3:2)+Number(danger)*2+Number(style!=='siege'&&G.mine(s).some(t=>t.lvl>=2)));
 if(army.length>=desired)return;
 const list=G.city(s,t).filter(a=>G.afford(s,a));
 const need=(!workers||workers<Math.min(style==='grow'?3:2,count)&&!danger&&(style==='grow'||style==='scout'))?4:!army.some(u=>u.r===0)?0:!army.some(u=>u.r===1)?1:G.has(s,t.p,7)&&army.filter(u=>u.r===2).length*3<army.length?2:style==='scout'||army.filter(u=>u.r===0).length<2?0:1;
 if(s.round===1&&!danger&&army.length>=2&&style==='grow')return;
 if(count<2&&!danger&&army.length>=3&&stock[0]<7)return;
 if(!danger&&army.length>=3&&G.fare(s,t.p)[0]>stock[0]-4&&Object.values(s.sides[t.p].reports).some(t=>t.p<0&&army.some(u=>u.r!==2&&w.dist(u.at,t.at)<=1)))return;
 return rank(list,a=>a.v===need?100:a.v===4?(!workers?70:0):a.v===0?14:18)
}
// Operational planning is rebuilt per turn. Targets come from crew sight and persistent reports.
// Distances use uncharted cells as guesses. The final step is always a real legal order.
// Reassess before each Growth turn. The plan uses our chart and current sight only.
// No opponent stock, unrevealed home, hidden unit or persistent player history.
function posture(s,p=s.turn){
 const h=s.sides[p],w=G.W(s),home=w.homes[p],d=w.dist,vis=G.sight(s,p);
 const towns=G.mine(s,p),us=G.army(s,p),fighters=us.filter(u=>u.r!==4&&u.r!==8),fit=fighters.filter(u=>u.hp>=3),melee=fit.filter(u=>G.melee(u.r));
 const enemy=s.units.filter(e=>e.p!==p&&vis.has(e.at)),near=enemy.filter(e=>d(home,e.at)<=(e.boat?5:4));
 const ports=towns.filter(t=>t.port>=0&&!G.blockaded(s,t)),known=Object.values(h.reports).filter(t=>t.p>=0&&t.p!==p&&!s.sides[t.p].dead);
 const capital=known.filter(t=>t.home===t.p).sort((a,b)=>d(a.at,home)-d(b.at,home))[0];
 const target=capital||known.sort((a,b)=>d(a.at,home)-d(b.at,home))[0];
 const forward=target?melee.filter(u=>d(u.at,target.at)<=5):[];
 const defenders=fit.filter(u=>!u.boat&&d(u.at,home)<=4);
 const danger=near.some(e=>d(home,e.at)<=2)||near.length>defenders.length||near.length&&G.town(s,home).wall<=4;
 const started=G.cityBuilt(s,p)||towns.length>=2&&G.chartered(s,p)&&fighters.length>=2;
 const contact=enemy.length>0||h.met.some((met,i)=>met&&i!==p&&!s.sides[i].dead);
 const water=!!ports.length&&([2,4].includes(s.land)||!!target&&melee.some(u=>u.boat));
 const road=target&&melee.length?campaign(s,{p,boat:false},target.at):null;
 const route=!!target&&melee.some(u=>u.boat?d(u.at,target.at)<=6||!!ports.length:road&&road[u.at]>=0&&road[u.at]<=1.8*d(u.at,target.at)+3);
 const ready=fit.length>=3&&melee.length>=2;
 const close=forward.length&&capital&&capital.wall<=4;
 const mode=danger?'guard':!started&&!contact?'grow':close||ready&&route?'press':contact&&(!melee.length||fit.length<2)?'recover':started||contact?'scout':'grow';
 return {mode,water,route,ready,home,threats:near.length,atSea:near.some(u=>u.boat),forward:forward.length,capital:capital?.at,contact}
}
function pilot(s,p,intent){
 const w=G.W(s),h=s.sides[p],d=w.dist,home=w.homes[p],inland=s.style==='dominion'&&[1,3].includes(s.land),atSea=!inland&&(s.land===2||s.land===4||s.size>=2);
 const owned=G.mine(s,p),fleet=G.army(s,p),ports=owned.filter(t=>t.port>=0);
 const visible=G.sight(s,p),foes=s.units.filter(u=>u.p!==p&&visible.has(u.at));
 // In a long continental war keep an exploring pair in the field. A distant
 // outpost is no substitute for locating the last capital. Use scouted tiles only.
 const relief=G.lastWatch(s);
 const longSearch=s.style==='dominion'&&fleet.length>=5&&s.round>=w.limit*.66;
 const overland=inland&&(s.count>2&&s.round>w.limit||longSearch);
 const reports=Object.values(h.reports),enemy=reports.filter(t=>t.p>=0&&t.p!==p&&!s.sides[t.p].dead);
 const capital=enemy.filter(t=>t.home===t.p).sort((a,b)=>d(a.at,home)-d(b.at,home))[0];
 const finish=!!capital&&s.style==='dominion'&&s.round>w.limit*.8&&fleet.length>=4&&!foes.some(e=>d(e.at,home)<=2);
 const focus=capital||enemy.sort((a,b)=>d(home,a.at)-d(home,b.at))[0];
 const civilians=fleet.filter(u=>u.r===4&&!u.boat),workers=civilians.sort((a,b)=>d(a.at,home)-d(b.at,home));
 const bay=G.mine(s,p).some(t=>t.at===home&&t.port<0)?w.bays[p]:null;
 const builder=bay!=null&&ports.length===0?fleet.filter(u=>!u.boat).sort((a,b)=>d(a.at,bay)-d(b.at,bay)||(b.r-a.r))[0]:null;
 const shared={scout:[],field:new Map(),actors:new Set([...fleet,...foes].map(u=>u.at)),coast:new Set(ports.map(t=>t.port))};
 // A known destination across the islands changes the value of boarding.
 const crossing=s.style==='dominion'&&s.land===2&&s.size>=2&&capital;
 const rim=[];
 for(let j=0;j<w.n;j++)if(!h.seen[j]&&w.near[j].some(i=>h.seen[i]))rim.push(j);
 const enemyReach=foes.filter(u=>owned.some(t=>d(t.at,u.at)<=4)).sort((a,b)=>d(a.at,home)-d(b.at,home));
 // Find cut-off detachments on the known coast. A port on another island
 // cannot collect them. Only a crew on a legal shoal can pay to open a quay.
 const rescue=new Map();
 const detached=s.count===2&&s.style==='dominion'&&s.size>=3&&capital&&s.round>=w.limit*.75;
 if((relief||detached)&&s.land===2&&s.size>=2&&G.has(s,p,0)&&owned.some(t=>t.port<0)){
  const tagged=new Set(),mountain=G.clan(s,p)===1||G.has(s,p,5);
  const stranded=fleet.filter(v=>!v.boat&&!v.voyager&&G.melee(v.r)&&
   !(G.has(s,p,19)&&G.has(s,p,4)&&[0,7].includes(v.r))&&(!capital||d(v.at,capital.at)>5));
  for(const u of stranded){
   if(tagged.has(u.at))continue;
   const region=new Set([u.at]);
   for(const i of region){
    tagged.add(i);
    for(const j of w.near[i])if(h.seen[j]&&w.map[j]!==4&&(mountain||w.map[j]!==2))region.add(j)
   }
   if(ports.some(t=>region.has(t.port))||capital&&region.has(capital.at))continue;
   const waiting=stranded.filter(v=>region.has(v.at));
   const shores=owned.filter(t=>t.port<0).flatMap(t=>w.disk(t.at,2).filter(i=>region.has(i)&&visible.has(i)&&
    w.map[i]===5&&!G.port(s,i)&&!s.works[i]&&G.loc(s,p,i)===t&&!foes.some(v=>d(i,v.at)<=3)));
   if(!shores.length)continue;
   const jobs=waiting.flatMap(v=>shores.filter(i=>v.at===i||!shared.actors.has(i)).map(i=>({v,i})));
   const job=rank(jobs,({v,i})=>-d(v.at,i)*4-(capital?d(i,capital.at):0),-Infinity);
   if(job)rescue.set(job.v,job.i)
  }
 }

 // An attack on the only launch can pin an army forever. When the
 // other side is in sight, put one local crew to work on another coast.
 const alternate=new Map();
 if(s.land===2&&s.size>=2&&s.style==='dominion'&&ports.length&&s.round>=w.limit&&h.stock[1]>=8&&!fleet.some(u=>u.boat)){
  const jobs=G.outlets(s,p).flatMap(i=>fleet.filter(u=>!u.boat&&!u.done&&u.patrol==null&&!u.moved&&
   (i===u.at||!shared.actors.has(i))&&d(u.at,i)<=4&&!foes.some(e=>d(u.at,e.at)<=2)&&
   (!capital||d(u.at,capital.at)>5)).map(u=>({u,i})));
  const next=rank(jobs,({u,i})=>-4*d(u.at,i)+(u.r===4?3:0)+(u.at===i?8:0),-Infinity);
  if(next)alternate.set(next.u,next.i)
 }

 const mobilize=intent&&intent.mode!=='grow';
 const fronts=mobilize&&intent.contact&&intent.mode!=='scout';
 const fieldArmy=fleet.filter(v=>v.r!==4&&v.r!==8);
 const mustRaise=guardWanted();
 function guardWanted(){
  if(!mobilize)return false;
  const floor=intent.mode==='guard'?Math.min(6,intent.threats+2):intent.contact?4:2;
  return fieldArmy.length<floor&&h.draft>0&&fleet.length<G.cap(s,p)
 }
 const guard=intent?.mode==='guard',push=intent?.mode==='press';
 const screen=guard?fleet.filter(u=>u.r!==4&&d(u.at,home)<=7&&(!capital||d(u.at,capital.at)>3)).sort((a,b)=>d(a.at,home)-d(b.at,home)).slice(0,intent.threats+1):[];
 const expedition=!capital&&fleet.filter(u=>u.r!==9&&u.r!==4&&(u.voyager||u.r===7||u.r===0||overland&&G.melee(u.r))).sort((a,b)=>Number(b.r===7)-Number(a.r===7)||Number(b.boat)-Number(a.boat)||a.id-b.id).slice(0,Math.min(3,Math.ceil(fleet.length/3)));
 const fleetCount=fleet.filter(u=>u.voyager&&u.r!==4).length;
 function distance(to,u){
  const deck=u.boat||u.voyager&&G.has(s,p,4),flank=s.style==='dominion'&&(deck||overland&&G.melee(u.r))&&s.round>w.limit*.7&&u.r!==9&&d(u.at,to)>7,
   key=to+'-'+Number(deck)+'-'+Number(flank);
  if(shared.field.has(key))return shared.field.get(key);
  const cost=new Int32Array(w.n).fill(1e6),open=[to],queued=new Uint8Array(w.n);
  const pass=G.clan(s,p)===1||G.has(s,p,5);
  cost[to]=0;
  // A port changes the movement rules. Price the remaining leg as a voyage
  // from the berth instead of walking all the way around open water.
  if(crossing&&to===capital.at&&!deck&&ports.length){
   const afloat=distance(to,{at:u.at,boat:true,r:1});
   for(const t of ports){
    const i=t.port;
    cost[i]=afloat[i]+3+(shared.actors.has(i)?5:0);open.push(i);queued[i]=1
   }
  }
  for(let n=0;n<open.length;n++){
   const i=open[n];queued[i]=0;
   const known=h.seen[i],tile=known?w.map[i]:-1,sea=known&&S.water(tile);
   let step=!known?2:sea?2:[2,1,7].includes(tile)?6:4;
   if(i!==to){
    if(shared.actors.has(i))step+=7;
    if(flank&&d(i,to)>4&&foes.some(e=>d(e.at,i)<=2))step+=21;
    if(sea&&!deck&&!shared.coast.has(i))step+=tile===5?8:300;
    if(tile===2&&!pass)step+=300
   }
   for(const j of w.near[i]){
    const next=cost[i]+step+(known&&h.seen[j]&&sea!==S.water(w.map[j])?3:0);
    if(next<cost[j]){cost[j]=next;if(!queued[j]){open.push(j);queued[j]=1}}
   }
  }
  shared.field.set(key,cost);return cost
 }
 // Galleys never disembark. Once the route matters, price the voyage
 // along water, with only a short inland leg for a coastal firing position.
 function passage(u,list){
  const goal=capital.at,key='water'+goal,inf=1e6;
  if(!shared.field.has(key)){
   const cost=new Int32Array(w.n).fill(inf),queue=[],queued=new Set();
   for(const i of w.disk(goal,4))if(!h.seen[i]||S.water(w.map[i])){
    cost[i]=d(goal,i)*5;queue.push(i);queued.add(i)
   }
   for(const i of queue){
    queued.delete(i);
    const step=2+Number(!h.seen[i])+Number(shared.actors.has(i))*4;
    for(const j of w.near[i]){
     if(h.seen[j]&&!S.water(w.map[j]))continue;
     if(cost[i]+step>=cost[j])continue;
     cost[j]=cost[i]+step;
     if(!queued.has(j)){queue.push(j);queued.add(j)}
    }
   }
   shared.field.set(key,cost)
  }
  const dist=shared.field.get(key);
  return rank(list.filter(a=>a.k==='go'&&a.wet&&dist[a.j]<inf),
    a=>dist[u.at]-dist[a.j]-Number(a.j===u.prev)*3,-1)
 }
 function scout(u){
  const here=w.C[u.at],base=w.C[home],centre=w.C[(w.n-1)>>1];
  const heading=Math.atan2(centre.Y-base.Y,centre.X-base.X)+((u.id*7+3)%5-2)*.34;
  const searching=longSearch&&!capital&&enemy.length;
  const xx=Math.cos(heading),yy=Math.sin(heading);
  const i=rank(rim,j=>{
   const c=w.C[j],away=d(j,home),dist=d(u.at,j);
   const spread=reports.filter(t=>t.p>=0&&t.p!==p).reduce((v,t)=>Math.min(v,d(j,t.at)),24);
   const forward=(c.X-base.X)*xx/100+(c.Y-base.Y)*yy/76;
   const margin=Math.min(c.x,w.w-1-c.x,c.y,w.h-1-c.y);
   const sea=w.near[j].some(a=>h.seen[a]&&S.water(w.map[a]));
   const company=shared.scout.reduce((value,k)=>value+Math.max(0,7-d(k,j)),0);
   return (enemy.length?-spread*(searching?.35:.85):0)+away*(searching?1.04:.87)+forward*.95-dist*1.52+Math.min(3,margin)*2.3-company*1.4+Number(u.boat===sea)*4
  },-Infinity);
  if(i!==undefined)shared.scout.push(i);
  return i
 }
 function move(u,list,to,hold=0,beach=false){
  const choices=list.filter(a=>a.k==='go');if(!choices.length||to==null)return;
  const dist=distance(to,u),base=dist[u.at];
  const score=a=>{
   const i=a.j,j=d(i,to),k=w.map[i];
   let val=base-dist[i]+(i===to?50:0)+(i===u.prev?-5:0);
   if(hold&&j===hold)val+=10;
   if(beach){
    if(!a.wet&&j<=1&&u.r<2)val+=35;
    if(a.land&&j<=2&&u.r<2)val+=19;
    if(a.wet&&j<=2&&u.r<2)val-=6;
    if(a.stop&&j<=1)val-=5;
   }else if(u.boat&&a.land&&j>1)val-=G.has(s,p,4)?3:11;
   if(a.board)val+=2;
   if(j<=2&&!a.stop)val+=2;
   const k0=G.skill(s,u);
   if(!a.stop&&a.special>=0&&j<=G.reach(s,u))val+=3;
   if([12,22,45].includes(k0)&&!a.board&&j<=G.reach(s,u)+1&&
      (G.native(s,u,i)||k0!==22&&G.high(k)||k0===22&&s.works[i]&&visible.has(i)&&G.town(s,s.works[i].town)?.p===p))val+=2;
   if(k0===36&&G.shore(w,i)&&j<=4)val+=2;
   if(!a.wet&&[1,2,7].includes(k))val+=1;
   return val
  };
  return rank(choices,score,-Infinity)
 }
 // Target only public positions, sites we have seen, and crews in current view.
 const assigned=new Set(),special=G.wake(s);
 function lantern(u,style){
  const opts=G.field(s,u).filter(a=>G.afford(s,a));if(!opts.length)return;
  const get=(k,v)=>opts.find(a=>a.k===k&&(v===undefined||a.v===v)),at=G.lamp(s,u.at);
  if(get('promote'))return get('promote',u.hp<5?2:1);
  const strike=opts.find(a=>a.raid);if(strike&&!G.claim(s,p))return strike;
  if(get('perk'))return get('perk',style==='grow'||style==='sail'?2:1);
  const shot=rank(opts.filter(a=>a.k==='hit'),a=>a.hit*5-a.back*2+Number(a.kill)*30+Number(!!G.lamp(s,a.j))*70+Number(a.wall)*10);
  const build=G.cityBuilt(s,p),spark=G.working(s,p);
  if(get('light')){
   const gate=style==='sail'&&!G.breeze(s,p).length&&d(home,u.at)>4||!get('light',1)||s.sides[p].stock[1]<3&&get('light',2);
   return get('light',gate?2:1)||get('light')
  }
  if(shot?.kill||shot&&G.lamp(s,shot.j))return shot;
  if(u===builder&&G.has(s,p,0)&&!ports.length&&s.round<=8){
   if(get('port'))return get('port');
   if(u.at!==bay)return move(u,opts,bay);
   return get('gather')
  }
  if(shot&&(!u.boat||shot.wall||shot.hit>=3||enemyReach.length))return shot;
  if(get('settle')&&owned.length<3&&h.stock[1]>=3)return get('settle');
  if(get('salvage'))return get('salvage');
  if(get('repair')&&enemyReach.length)return get('repair');
  const active=G.lamp(s,u.at);
  if(active&&active.p===p&&foes.some(e=>d(e.at,u.at)<=2))return shot;
  if(u.at===home&&enemyReach.length&&G.town(s,home).wall<5)return shot;
  if(build&&!G.crowned(s,p)&&!u.boat&&!active){
   const city=owned.find(t=>t.lvl>=2);
   if(city&&d(u.at,city.at)<=3&&!G.unit(s,city.at)){
    const step=move(u,opts,city.at);if(step)return step
   }
  }
  if(u.r===4&&!u.boat&&d(home,u.at)<=3&&!active&&(!build||G.income(s,p)[1]<2)){
   const local=orders(s,u,style);
   if(local&&!['evolve','fly'].includes(local.k))return local
  }
  if(!build&&!u.boat&&d(u.at,home)<=2&&!u.voyager){
   if(get('perk'))return get('perk',2);
   const g=get('gather'),b=get('build');
   if(g&&(g.growth||h.stock[g.stock]<4))return g;
   if(b&&h.stock[1]>=4)return b;
   const site=rank(opts.filter(a=>a.k==='go'&&!a.stop&&G.loc(s,p,a.j)?.at===home&&!s.stamps[a.j]&&G.yieldAt(s,u,a.j)),a=>10+Number(!owned[0].types.includes(w.map[a.j]))*6+Number(w.map[a.j]===1&&h.stock[1]<4)*9);
   if(site)return site
  }
  if(!u.boat&&u.r===4&&get('build')&&h.stock[1]>=5)return get('build');
  if(u.moved)return shot||get('gather')||get('upgrade')||get('build');
  if(G.claim(s,p)&&at?.p===p)return shot;
  if(enemyReach.length&&d(home,u.at)<4&&!u.voyager&&enemyReach.some(x=>d(home,x.at)<=2))return move(u,opts,enemyReach[0].at,1,true)||shot;
  const target=rank(s.lights.filter(b=>b.p!==p),b=>{
   const owner=visible.has(b.at)?b.p:-1,block=visible.has(b.at)?G.unit(s,b.at):null;
   const urgent=owner>=0&&s.pending.includes(owner);
   const taken=block?.p===p&&block!==u;
   return 160-d(u.at,b.at)*6-Number(taken)*145-Number(assigned.has(b.at))*24+Number(owner>=0)*10+Number(urgent)*55+Number(style==='scout')*d(b.at,home)*.4
  },-Infinity);
  if(!target)return shot||get('gather');
  const dest=target.at,dist=d(u.at,dest);
  if(get('fly')){
   const best=rank(opts.filter(a=>a.k==='fly'),a=>dist-d(a.j,dest)+Number(foes.some(e=>d(e.at,a.j)<=3))*5,2);
   if(best)return best
  }
  if(!u.boat&&!u.voyager&&ports.length&&dist>3){
   const berth=ports.filter(t=>!G.unit(s,t.port)).sort((a,b)=>d(u.at,a.port)-d(u.at,b.port))[0];
   if(berth&&d(berth.port,u.at)<5)return move(u,opts,berth.port)
  }
  const approach=move(u,opts,dest,0,false);
  if(approach&&approach.j!==dest&&shot)return shot;
  if(approach&&d(approach.j,dest)<dist)assigned.add(dest);
  return approach||get('gather')
 }


 function order(u,style){
  if(special)return lantern(u,style);
  const list=G.field(s,u).filter(a=>G.afford(s,a));if(!list.length)return;
  const school=studyPaths(s,u,style,list)[0];
  const grab=k=>k==='evolve'?(school?.value>=5?school.a:null):list.find(a=>a.k===k),up=grab('promote');
  if(up)return list.find(a=>a.k==='promote'&&a.v===(u.hp<4||u.r===1&&u.rank===0?2:1))||up;
  const attack=rank(list.filter(a=>a.k==='hit'),a=>{
   const t=G.town(s,a.j),e=G.unit(s,a.j);
   return (a.wall?95:70)+(t?.home===t?.p&&t?18:0)+a.hit*7-a.back*4+(a.kill?(a.wall?160:55):0)+(e?.boat?6:0)+(a.splash?.length||0)*9
  });
  const far=focus?d(u.at,focus.at):Infinity;
  // A damaged gate is a job. Don't drag a front-line soldier across the
  // country for it, or surrender a capture just to add one wall point.
  if(alternate.has(u)&&!attack){
   const site=alternate.get(u);
   if(u.at===site&&grab('port'))return grab('port');
   if(!u.moved){
    const step=move(u,list,site);
    if(step&&!step.board&&d(step.j,site)<d(u.at,site))return step
   }
  }
  const craft=G.skill(s,u);
  if(craft===41&&!attack&&!grab('perk')&&!grab('settle')&&far>4){
   const gate=owned.find(t=>t.wall<G.maxwall(t)&&t.at===u.at);
   if(gate)return gate.wall<4?grab('repair'):undefined;
   const square=rank(list.filter(a=>a.k==='go'&&!a.wet&&owned.some(t=>t.at===a.j&&t.wall<G.maxwall(t))),a=>{
    const t=G.town(s,a.j);return G.maxwall(t)-t.wall+Number(t.home===p)*3
   });
   if(square)return square
  }
  if(!attack&&school?.value>=11&&s.round>=7&&fleet.length>=4&&!enemyReach.some(e=>d(e.at,u.at)<3)&&
     [6,8,9].includes(G.kind(s,u))&&h.stock[0]>=school.a.cost[0]+3&&h.stock[1]>=school.a.cost[1]+2&&far>4)return school.a;
  if(!attack&&!u.moved&&[8,44,46,48,49].includes(craft)&&!grab('gather')&&far>3){
   const care=i=>{
    if(craft===44&&!G.native(s,u,i)&&![1,3].includes(w.map[i]))return 0;
    return fleet.reduce((n,x)=>{
     if(x===u||craft===46&&!(x.boat||x.r===6)||(craft===44||craft===49)&&x.boat)return n;
     const range=d(x.at,i),points=range===1?3:range===2&&craft===48&&!x.boat?1:0;
     return n+Math.min(G.hp(x)-x.hp,points)
    },0)
   };
   const now=care(u.at),where=rank(list.filter(a=>a.k==='go'&&!a.board&&!a.land),a=>care(a.j)-2*foes.filter(e=>d(e.at,a.j)<=1).length,Math.max(1,now));
   if(where)return where
  }

  // Leave a stranded inland scout on the explored side of a channel
  // if the next order would just send them around the same patch again.
  if(s.count===2&&s.land===2&&s.size>=2&&longSearch&&!capital&&!u.moved&&rim.length&&expedition.includes(u)&&!attack&&!u.boat&&!u.voyager&&
     !foes.some(e=>d(u.at,e.at)<=4)&&(!guard||!screen.includes(u))&&!grab('settle')&&!grab('port')&&!grab('salvage')){
   const goal=scout(u),step=move(u,list,goal);
   if(step&&(step.board||d(step.j,goal)<d(u.at,goal)))return step;
   const open=rank(list.filter(a=>a.k==='go'&&a.j!==u.prev),a=>w.disk(a.j,3).filter(j=>!h.seen[j]).length,0);
   if(open)return open;
   const line=campaign(s,u,goal);
   if(line[u.at]>=0)return rank(list.filter(a=>a.k==='go'&&line[a.j]>=0),a=>line[u.at]-line[a.j]);
   return
  }
  if(longSearch&&expedition&&expedition.includes(u)&&rim.length&&u.hp>=3&&!u.moved&&!attack?.kill&&d(u.at,home)>4&&(!guard||!screen.includes(u))){
   const goal=scout(u),step=move(u,list,goal);
   if(step&&d(step.j,goal)<d(u.at,goal)&&(!u.boat||step.wet||d(u.at,goal)<=4))return step
  }
  if(mobilize&&u.r!==4&&!u.moved&&!attack&&u.hp<=2&&u.hp<G.hp(u)&&far>3&&
     owned.some(t=>d(u.at,t.at)<=1)&&!foes.some(e=>d(u.at,e.at)<=3))return;
  if(rescue.has(u)&&!attack&&!foes.some(e=>d(e.at,u.at)<=3)&&(!guard||!screen.includes(u))){
   if(grab('port'))return grab('port');
   const to=rescue.get(u);
   if(u.at!==to&&!u.moved)return move(u,list,to);
   if(!u.moved)return
  }
  if(crossing&&!u.boat&&!u.voyager&&u.r!==4&&!u.moved&&!attack&&far>6&&
     ports.length&&!foes.some(v=>d(v.at,u.at)<=4)&&(!guard||!screen.includes(u))){
   const fast=G.has(s,p,19)&&[0,7].includes(u.r)&&G.has(s,p,4);
   const next=move(u,list,capital.at);
   const line=distance(capital.at,u);
   if(!next||!fast&&!next.board&&line[next.j]>=line[u.at])return;
   return next
  }
  if(crossing&&u.boat&&G.melee(u.r)&&far<=6&&!u.moved){
   // Use the last water step to set up a strike if the beach is exposed.
   const shores=list.filter(a=>a.land&&d(a.j,capital.at)<=2);
   const danger=i=>foes.filter(e=>d(i,e.at)<=G.reach(s,e)).length;
   const step=rank(shores,a=>60-14*d(a.j,capital.at)+Number(!a.stop)*15+
     Number([1,2,7].includes(w.map[a.j]))*4-6*danger(a.j),-Infinity);
   if(step&&d(step.j,capital.at)===1&&!step.stop)return step;
   if(attack?.kill)return attack;
   if(s.size>=3&&far>=3&&!attack){
    // Approach a free, defended gate by sea so the crew can strike on arrival.
    const gates=w.near[capital.at].filter(i=>visible.has(i)&&!S.water(w.map[i])&&
      !G.unit(s,i)&&!G.town(s,i)&&(w.map[i]!==2||G.clan(s,p)===1||G.has(s,p,5)));
    const stride=G.has(s,p,16)||G.has(s,p,32);
    const watch=rank(list.filter(a=>a.wet&&d(a.j,capital.at)<far&&gates.some(i=>
     d(a.j,i)===1||stride&&d(a.j,i)===2&&w.near[i].some(k=>d(k,a.j)===1&&visible.has(k)&&S.water(w.map[k])&&!G.unit(s,k)))),
     a=>30-6*danger(a.j)-2*d(a.j,capital.at)-Number(a.j===u.prev)*6);
    if(watch&&(!step||d(step.j,capital.at)>1||danger(step.j)>danger(watch.j)))return watch
   }
   if(step&&step.stop&&danger(step.j)&&!attack&&far>=3&&u.hp<=6){
    const stage=rank(list.filter(a=>a.wet&&d(a.j,step.j)<=2&&d(a.j,capital.at)<far),
     a=>20-6*danger(a.j)-4*d(a.j,step.j));
    if(stage&&danger(stage.j)<danger(step.j))return stage
   }
  }
  if(u.r===9){
   if(attack)return attack;
   const target=foes.filter(e=>e.boat).sort((a,b)=>d(u.at,a.at)-d(u.at,b.at))[0];
   if(crossing&&far>5&&s.round>=w.limit*.75&&(!target||d(target.at,u.at)>4)){
    const course=passage(u,list);if(course)return course
   }
   if(target&&d(u.at,target.at)<=7)return move(u,list,target.at,2);
   const port=enemy.filter(t=>t.port>=0).sort((a,b)=>d(u.at,a.port)-d(u.at,b.port))[0];
   if(port&&d(u.at,port.port)<=1&&!capital)return;
   return move(u,list,capital?.at??port?.port??focus?.at??scout(u),port?1:2)
  }
  if(u.r===8&&!u.boat){
   const lead=G.army(s,p).filter(v=>v!==u&&!v.boat&&G.melee(v.r)).sort((a,b)=>a.hp-b.hp)[0];
   if(lead&&d(lead.at,u.at)>1)return move(u,list,lead.at,1)||attack;
   return attack
  }
  if(u.r===7&&!u.boat&&far<6&&!u.moved&&!attack?.kill){
   const ambush=rank(list.filter(a=>a.k==='go'&&!a.stop&&[2,7,1].includes(w.map[a.j])&&d(a.j,focus.at)===1),a=>30+(w.map[a.j]===2?5:0));
   if(ambush)return ambush
  }
  if(capital&&capital.wall===1&&far<=2&&!u.boat&&!G.melee(u.r)&&!attack){
   const step=rank(list.filter(a=>a.k==='go'&&d(a.j,capital.at)>1),a=>15-Math.abs(d(a.j,capital.at)-G.reach(s,u)));
   return step
  }
  if(capital&&capital.wall===1&&far<=4&&G.melee(u.r)&&!u.moved){
   const breach=rank(list.filter(a=>a.k==='go'&&!a.wet&&d(a.j,capital.at)===1),a=>a.stop?2:10);
   if(breach&&!attack?.kill)return breach
  }
  if(attack?.wall&&attack.kill)return attack;
  // With the route mapped, let a healthy pair pass through to threaten the
  // capital instead of taking a low-value trade with a rear guard every round.
  if(finish&&G.melee(u.r)&&u.hp>=3&&!u.moved&&far>1&&d(u.at,home)>3&&
    (u.voyager||u.r===7||u.r===0||inland)&&(!attack?.kill||far<=4)){
   const step=move(u,list,capital.at,1,far<=5);
   if(step&&d(step.j,capital.at)<far&&(!u.boat||step.wet||far<=6)&&(!step.stop||far>2||u.hp>4))return step
  }
  // A column on one front can leave the skirmish to its escort.
  if(capital&&(push||s.style==='dominion'&&s.round>w.limit*.76)&&far>4&&u.hp>=4&&!u.moved&&G.melee(u.r)&&
     !attack?.kill&&(!guard||!screen.includes(u))&&(!enemyReach.length||d(u.at,home)>5)&&
     (u.boat||!atSea||u.voyager||!ports.length)&&u.id%3!==0){
   const pass=move(u,list,capital.at);
   if(pass&&d(pass.j,capital.at)<far&&(!u.boat||pass.wet||far<7))return pass
  }
  if(!crossing&&s.land===2&&s.round>=w.limit&&u.r!==4&&!u.boat&&!u.voyager&&ports.length&&far>6&&!attack&&!enemyReach.some(e=>d(e.at,u.at)<4)){
   const berth=ports.filter(t=>!G.unit(s,t.port)).sort((a,b)=>d(a.port,u.at)-d(b.port,u.at))[0];
   if(berth)return move(u,list,berth.port)
  }
  if(!u.boat&&capital&&far<5&&G.melee(u.r)&&!u.moved&&far>1&&!attack?.kill){
   const gate=rank(list.filter(a=>a.k==='go'&&!a.wet&&d(a.j,capital.at)===1&&!a.stop),a=>10+Number([1,2,7].includes(w.map[a.j]))*2);
   if(gate)return gate
  }
  if(!u.boat&&u.r===7&&capital&&far<=4&&!u.moved&&(!attack||!attack.kill||attack.wall)){
   const flank=rank(list.filter(a=>a.k==='go'&&!a.stop&&!a.wet&&d(a.j,capital.at)===1),a=>10+Number([1,2,7].includes(w.map[a.j]))*8);
   if(flank&&!attack)return flank
  }
  if(capital&&u.boat&&G.melee(u.r)&&far>6&&s.round>w.limit*.7&&!u.moved&&!enemyReach.some(v=>d(home,v.at)<=2)){
   const slip=move(u,list,capital.at);
   if(slip&&slip.wet&&d(slip.j,capital.at)+1<far)return slip
  }
  if(relief&&capital&&far>6&&!u.moved&&!attack&&u.hp>=3&&u.r!==4&&!foes.some(e=>d(u.at,e.at)<=3)){
   const step=move(u,list,capital.at);
   if(step&&d(step.j,capital.at)<far&&(!u.boat||step.wet))return step
  }
  if(overland&&!u.moved&&G.melee(u.r)&&d(u.at,home)>4&&far>5&&u.hp>=5&&!attack?.kill){
   const route=capital?.at??(expedition&&expedition.includes(u)&&rim.length?scout(u):null);
   if(route!=null){const slip=move(u,list,route);if(slip&&d(slip.j,route)<d(u.at,route))return slip}
  }
  if(attack?.kill||attack&&!attack.wall&&(far>4||!u.boat&&d(attack.j,focus.at)<2||u.r>1)||attack?.wall&&(!u.boat||u.r>1))return attack;
  // Respond locally. The force already fighting at the rival gate stays there.
  if(guard&&screen.includes(u)&&!u.moved&&enemyReach.length){
   const e=enemyReach[0];
   return attack||move(u,list,e.at,u.r===2?2:1,true)
  }
  if(grab('perk'))return list.find(a=>a.k==='perk'&&a.v===(enemyReach.length||style==='siege'?1:2));
  const quayCost=G.clan(s,p)===0?2:4;
  const dockPlan=(!inland||style==='sail'||s.round>15&&(!focus||far>8))&&(style!=='scout'||!inland);
  const harbor=(atSea||style==='sail')&&G.has(s,p,0)&&bay!=null&&!owned.some(t=>t.port>=0)&&s.round<=10;
  if(harbor&&h.stock[1]<quayCost&&!u.voyager){
   const wood=grab('gather');
   if(wood?.stock===1)return wood;
   const forest=rank([...G.sight(s,p)].filter(j=>w.map[j]===1&&!G.unit(s,j)&&!G.town(s,j)&&!s.works[j]&&!(s.cool[j]>s.round)),j=>12-d(u.at,j));
   if(forest!=null)return move(u,list,forest)||wood
  }
  if(dockPlan&&G.has(s,p,0)&&u===builder&&!owned.some(t=>t.port>=0)&&s.round<=10){
   if(grab('port'))return grab('port');
   if(u.at!==bay)return move(u,list,bay);
   return grab('gather')
  }
  if(u.boat&&u.r===4&&d(u.at,home)<=2){
   const leave=rank(list.filter(a=>a.land),a=>25-d(a.j,home)*4+Number(w.map[a.j]===0)*3+Number(!a.stop)*5,-Infinity);
   if(leave)return leave
  }
  if(grab('repair')&&G.town(s,u.at)?.wall<5&&enemyReach.length)return grab('repair');
  if(mustRaise&&u.r===4&&!u.boat&&
     (h.stock[0]<7||h.stock[1]<6)){
   const g=grab('gather');
   if(g&&h.stock[g.stock]<7)return g;
   if(grab('build')&&!grab('build').cost.some(Boolean))return grab('build');
   const k=h.stock[1]<3?1:0;
   const job=rank([...visible].filter(j=>S.good[w.map[j]]===k&&G.yieldAt(s,u,j)&&!G.unit(s,j)&&!foes.some(e=>d(j,e.at)<3)&&d(u.at,j)<=5),j=>20-d(u.at,j));
   return job!=null?move(u,list,job)||g:g
  }
  if(grab('settle')&&(!mustRaise||!guard&&h.stock[1]>=grab('settle').cost[1]+2)&&(!harbor||h.stock[1]>=quayCost+grab('settle').cost[1])&&(far>2||u.r===4)&&(!u.voyager||d(u.at,home)>5||owned.length<3))return grab('settle');
  if(grab('salvage')&&far>3)return grab('salvage');
  if(u.r===4&&!u.boat){
   if(s.round>6&&fleet.every(v=>G.kind(s,v)===4)){
    const k=h.stock[0]<4?0:1,crop=grab('gather');
    if(crop?.stock===k)return crop;
    const supply=rank(w.disk(u.at,10).filter(i=>h.seen[i]&&S.good[w.map[i]]===k&&G.yieldAt(s,u,i)>0&&visible.has(i)&&!G.unit(s,i)),i=>20-d(i,u.at));
    if(supply!=null)return move(u,list,supply)
   }
   if(dockPlan&&grab('port')&&!owned.some(t=>t.port>=0))return grab('port');
   if(far<6&&workers.length>=2&&grab('build')&&!enemyReach.length)return grab('build');
   if(grab('perk'))return list.find(a=>a.k==='perk'&&a.v===(enemyReach.length?1:2));
   const g=grab('gather'),b=grab('build');
   if(grab('project')&&(style!=='grow'||G.harvest(s,p)||h.stock[1]>=5))return rank(list.filter(a=>a.k==='project'),a=>[33,49,enemyReach.length?60:22,70][a.v]);
   if(g&&h.stock[g.stock]<4)return g;
   if(grab('upgrade')&&style==='grow'&&grab('upgrade').stock===0&&!G.harvest(s,p))return grab('upgrade');
   if(grab('evolve')&&G.has(s,p,22))return grab('evolve');
   if(b&&b.stock!==2&&G.income(s,p)[b.stock]<5)return b;
   if(b&&G.clan(s,p)===1&&b.stock===2&&h.stock[1]>=3&&!G.income(s,p)[2])return b;
   if(s.round>=12&&h.stock[0]>=7&&h.stock[1]>=6&&h.stock[2]>=1&&G.income(s,p)[0]>=2&&G.income(s,p)[1]>=1)return;
   if(s.round>10&&G.income(s,p)[0]>=4&&G.income(s,p)[1]>=3&&h.stock[0]>=10&&h.stock[1]>=8&&!enemyReach.length)return;
   const labor=orders(s,u,style);
   if(labor?.k!=='evolve'||s.round>10)return labor;
   return g
  }
  if(!fronts&&style==='grow'&&(!capital||owned.length<3&&!enemyReach.length)&&s.round<=16&&!harbor&&!u.boat&&far>5&&!enemyReach.length&&owned.length<4){
   const spot=rank(reports.filter(t=>t.p<0&&d(u.at,t.at)<5),t=>10-d(u.at,t.at));
   if(spot&&u.r<2&&(!fleet.some(e=>e!==u&&!e.boat&&e.r<2&&d(e.at,spot.at)<d(u.at,spot.at)))&&G.fare(s,p).every((n,i)=>n<=h.stock[i]))return move(u,list,spot.at)
  }
  if(!u.voyager&&u.r===0&&s.round<=3){
   if(s.round===1&&grab('gather'))return grab('gather');
   const town=reports.find(t=>t.p===-1&&d(u.at,t.at)<=2);
   if(town&&owned.length===1&&G.fare(s,p).every((a,j)=>a<=h.stock[j]))return move(u,list,town.at)
  }
  if((!mustRaise||!guard&&h.stock[1]>=5)&&grab('evolve')&&(!capital||s.round<=16||u.hp>4&&far>5&&school.value>=12)&&far>2&&s.round>6&&fleet.length>=4&&h.stock[0]>=4){
   return school.a
  }
  if(u.moved){
   const crop=grab('gather');
   return attack||(crop&&(s.round<10&&!capital||h.stock[crop.stock]<6)?crop:undefined)
  }
  // Keep a defender by home when a landing is imminent. Let a distant column finish its siege.
  if((!mobilize||!guard&&(!push||enemyReach.length>=2))&&enemyReach.length&&d(u.at,home)<=6&&(!capital||s.round<G.fireAt(s)||!u.voyager||u.id%3===0||enemyReach.some(e=>d(e.at,home)<=1))&&far>2&&(!u.voyager||d(enemyReach[0].at,home)<3&&u.id%3===0)){
   return move(u,list,enemyReach[0].at,1,true)||attack
  }
  // One pair keeps looking for the capital. Enemy outposts can otherwise absorb every fleet.
  if(expedition&&expedition.includes(u)&&rim.length&&!u.moved&&(!attack||attack.wall)){
   const course=scout(u);
   if(course!=null)return move(u,list,course)||attack
  }
  if(far<=4){
   if(u.boat&&G.melee(u.r)&&focus.wall<=5){
    const beach=rank(list.filter(a=>a.land),a=>40-6*d(a.j,focus.at)+Number(!a.stop)*5,-Infinity);
    if(beach&&d(beach.j,focus.at)<=2)return beach
   }
   if(u.r<2&&u.boat&&attack?.wall&&focus.wall>4&&d(attack.j,focus.at)===0)return attack;
   const landing=move(u,list,focus.at,1,true);
   if(attack&&u.boat&&(!landing?.land||d(landing.j,focus.at)>1||focus.wall>4&&u.id%2))return attack;
   if(landing)return landing
  }
  if(attack&&!(u.voyager&&far>4&&focus&&u.hp>=6&&u.id%2&&!attack.kill))return attack;
  if(!crossing&&!u.voyager&&ports.length&&G.melee(u.r)&&atSea&&far>6&&fleetCount<5&&(!relief||!capital||ports.some(t=>d(u.at,t.port)<=3&&d(t.port,capital.at)<far))){
   const port=ports.filter(t=>!G.unit(s,t.port)).sort((a,b)=>d(u.at,a.port)-d(u.at,b.port))[0];
   if(port&&(d(u.at,port.port)<=4||s.round>8&&d(u.at,port.port)<=12))return move(u,list,port.port)
  }
  if(focus){
   if(!u.boat&&u.r===2&&far<=G.reach(s,u)&&attack)return attack;
   return move(u,list,focus.at,1,true)
  }
  const target=foes.sort((a,b)=>d(u.at,a.at)-d(u.at,b.at))[0];
  if(target&&d(u.at,target.at)<=5)return move(u,list,target.at,1,true);
  if(!u.boat&&!u.voyager&&w.map[u.at]===6&&fleet.length>=6&&s.round<14)return;
  const goal=scout(u);
  return move(u,list,goal)||grab('gather')
 }
 function train(t,style){
  let candidates=G.city(s,t).filter(a=>G.afford(s,a));
  if(!special&&s.land===2&&s.size>=3&&t.port>=0){
   // A launched crew cannot fire this turn. Do not feed an exposed berth
   // to a visible Galley that can already cover it. Keep training on land.
   const guns=foes.filter(e=>e.r===9&&d(e.at,t.port)<=G.reach(s,{...e,moved:false}));
   if(guns.length)candidates=candidates.filter(a=>!a.launch||a.v===9&&guns.length===1&&!guns[0].might)
  }
  const army=G.army(s),crews=army.filter(x=>x.voyager&&x.r!==4),work=army.filter(x=>x.r===4);
  const field=k=>k===2&&!special&&atSea&&army.filter(u=>u.r===2).length>=2?undefined:candidates.find(a=>a.v===k);
  const danger=enemyReach.some(u=>d(u.at,t.at)<=3);
  if(special){
   if(!ports.length&&s.round<5||army.length>=5||army.length>=4&&h.stock[1]<5&&G.working(s,p).length<2)return;
   if(field(3)&&crews.length<3&&(army.length<=2||h.stock[1]>=4))return field(3);
   if(!work.length&&!G.cityBuilt(s,p))return field(4);
   if(danger&&field(2))return field(2);
   if(ports.length&&army.length>=3&&!danger&&crews.length<2)return;
   return field(1)||field(0)
  }
  if(s.land===2&&s.size>=2&&field(9)&&army.length>=3&&!army.some(u=>u.r===9)&&
     (foes.filter(v=>v.boat).length>=2||foes.some(v=>v.r===9)))return field(9);
  if(s.round>6&&army.every(u=>G.kind(s,u)===4)&&field(0))return field(0);
  if(relief&&!danger&&capital&&army.length>=6&&d(t.at,capital.at)>10&&owned.some(o=>d(o.at,capital.at)+5<d(t.at,capital.at)&&!G.siege(s,o)))return;
  if(relief&&!danger&&army.length>=8&&army.filter(u=>G.melee(u.r)).length>=4)return;
  if(finish&&!danger&&army.length<10){
   const line=army.filter(u=>G.melee(u.r)&&d(u.at,capital.at)<=6);
   if(line.length>=2&&field(6)&&d(t.at,capital.at)<=9&&!army.some(u=>u.r===6))return field(6);
   if(line.length<2){
    if(field(3)&&!inland&&d(t.at,capital.at)>5)return field(3);
    if(field(7)&&(!atSea||d(t.at,capital.at)<=6)&&d(t.at,capital.at)>3)return field(7);
   }
  }
  if(mobilize){
   const battle=army.filter(u=>u.r!==4&&u.r!==8);

   if(guard&&d(t.at,home)<=6&&army.length<10){
    if(intent.atSea&&field(2)&&!army.some(u=>u.r===2&&d(u.at,home)<=4))return field(2);
    return field(5)||field(1)||field(7)||field(0)||field(2)
   }
   if(battle.length<(intent.contact?6:3)&&!danger){
    if(push&&!atSea&&battle.length>=4&&field(6)&&!army.some(v=>v.r===6))return field(6);
    if(atSea&&ports.length&&crews.length<1&&field(3))return field(3);
    if((inland||!atSea||crews.length>=1)&&field(7)&&army.filter(u=>u.r===7).length<(intent.contact?2:1))return field(7);
    if(intent.mode==='recover')return field(1)||field(0)||field(5)||field(3)
   }
  }
  if(mobilize&&army.length>=Math.min(10,7+Math.ceil(s.size/2)+Number(danger)*2)&&battleCount()>=6&&!danger)return;
  function battleCount(){return army.filter(u=>u.r!==4).length}
  if(mobilize&&intent.ready&&army.length>=8&&!danger&&capital&&battleCount()>=6&&
    !army.some(e=>e.hp>=4&&G.melee(e.r)&&d(e.at,capital.at)<5)&&field(7)&&army.filter(e=>e.r===7).length<2)return field(7);
  if(!work.length&&!capital)return field(4);
  if(overland&&!danger&&army.length<10&&army.filter(u=>u.r===7||u.r===0).length<3){
   const fast=field(7)||field(0);if(fast)return fast
  }
  if(s.land===2&&s.round>=w.limit&&ports.length&&(!capital||d(t.at,capital.at)>6)&&!enemyReach.some(v=>d(home,v.at)<=2)){
   if(army.length>=11)return;
   if(field(9)&&army.some(u=>u.boat&&u.r!==9)&&army.filter(u=>u.r===9).length<2&&s.round%4<2)return field(9);
   return field(3)
  }
  if(danger&&foes.some(v=>[0,7].includes(v.r)&&!v.boat&&d(v.at,t.at)<4)&&field(5)&&!army.some(u=>u.r===5&&d(u.at,t.at)<3))return field(5);
  if(!danger&&army.length>5&&capital&&s.round>14&&d(capital.at,t.at)>9&&owned.some(o=>o!==t&&d(o.at,capital.at)+4<d(t.at,capital.at)&&!G.siege(s,o)&&!o.used&&G.city(s,o).some(a=>G.afford(s,a))))return;
  if(!mobilize&&!danger&&army.length>=4&&style==='grow'&&work.length>1&&!capital&&owned.length<3&&s.round<11)return;
  if(!danger&&(inland||crews.length>=1)&&style==='scout'&&field(7)&&army.filter(u=>u.r===7).length<2)return field(7);
  if(!fronts&&inland&&style==='grow'&&!danger&&army.length>=3&&work.length<2&&owned.length>=2&&s.round<10)return field(4);
  if(atSea&&capital&&s.round>w.limit&&d(capital.at,t.at)>6&&ports.length&&!danger){
   if(army.length>=11)return;
   if(field(9)&&crews.length>=2&&!army.some(u=>u.r===9))return field(9);
   return field(3)
  }
  // A bow can pin a garrison forever but never capture it. Reserve food and
  // the next slot for a boarding party once the last wall is in sight.
  if(capital&&capital.wall<=4&&!army.some(u=>G.melee(u.r)&&d(u.at,capital.at)<=5)){
   if(d(t.at,capital.at)<=7)return field(7)||field(1)||field(5)||field(0);
   if(atSea&&ports.length)return field(3);
   return field(7)||field(1)||field(5)||field(0)
  }
  const coast=s.land===2||s.land===4||style==='sail',how=k=>army.filter(u=>u.r===k).length;
  if(army.length>=Math.min(10,7+Math.ceil(s.size/2)+Number(danger)*2))return;

  if(field(9)&&crews.length>=1&&!how(9)&&(style==='sail'||!danger)&&(coast||foes.some(e=>e.boat)))return field(9);
  if(field(5)&&!how(5)&&(danger||s.land===1||style==='grow'&&army.length>=3))return field(5);
  if(field(6)&&!how(6)&&focus&&d(t.at,focus.at)<10&&!danger)return field(6);
  if(field(8)&&!how(8)&&army.length>=5&&!danger&&(!atSea||army.filter(v=>v.boat).length>=3&&army.some(v=>v.boat&&v.hp<G.hp(v))))return field(8);
  if(field(7)&&how(7)<2&&!danger&&(!atSea||crews.length>=1)&&style==='scout')return field(7);
  if(focus&&d(t.at,focus.at)<=8&&field(1)){
   if(field(2)&&G.has(s,p,11)&&!army.some(u=>u.r===2&&d(t.at,u.at)<6))return field(2);
   if(atSea&&field(3)&&d(t.at,focus.at)>3&&crews.length<3)return field(3);
   return field(1)
  }
  if((!inland||style==='sail')&&!ports.length&&s.round<=4&&h.stock[1]<6)return;
  if(atSea&&ports.length&&!danger&&crews.length<2&&!field(3)&&s.round<=10)return;
  if(style==='scout'&&field(2)&&!army.some(u=>u.r===2)&&(!focus||army.length>=4)&&(!atSea||crews.length>=1))return field(2);
  if(!inland&&style==='grow'&&(!atSea||crews.length>=1)&&work.length<2&&army.length>=3&&h.stock[1]>=3&&!danger)return field(4);
  if(style==='siege'&&field(1)&&!atSea&&crews.length&&army.filter(u=>u.r===1&&!u.boat).length<2)return field(1);
  if(field(2)&&style==='scout'&&how(2)<2&&!atSea&&!capital)return field(2);
  if((!inland||style==='sail'||s.round>18&&(!focus||d(focus.at,t.at)>7))&&field(3)&&(!danger||crews.length===0||atSea)&&crews.length<(atSea?6:3))return field(3);
  if(!fronts&&!inland&&!danger&&(!atSea||crews.length>=1)&&work.length<2&&army.length>=4&&army.length<7&&h.stock[0]>=3)return field(4);
  if(!danger&&t.port>=0&&crews.length<2&&army.length>=3&&!G.unit(s,t.port))return;
  if(danger&&field(2))return field(2);
  return field(1)||field(0)||field(2)
 }
 function supply(a,b){
  if(special)return 0;
  if(guard)return d(a.at,home)-d(b.at,home);
  if(finish||push&&capital&&intent.route)return d(a.at,capital.at)-d(b.at,capital.at);
  // Replacement crews train at a beachhead or a threatened town. Rear ports send cutters.
  const value=t=>(enemyReach.some(u=>d(u.at,t.at)<=3)?-12:0)+(focus?d(t.at,focus.at):0)+(t.port>=0?-4:0);
  return value(a)-value(b)
 }
 return {order,train,supply}
}


function approach(s,p){
 const origin=G.clan(s,p);
 if(s.style!=='dominion')return styles[origin];
 const played=G.oath(s,p);
 if(played!=null)return styles[played-16];
 // A fertile mountain basin can supply the march before we invest in
 // the Guard line. Count only arable ground already on our own chart.
 if(origin===1&&s.land===1){
  const w=G.W(s),here=w.homes[p];
  const fields=w.disk(here,2).filter(i=>s.sides[p].seen[i]&&[0,3].includes(w.map[i]));
  if(fields.length>=6)return 'grow'
 }
 // Keep a consistent opening elsewhere. Local waters can entice a land clan.
 const pick=S.rng(s.seed*31+p*703+origin*61)();
 if([1,3].includes(s.land)&&pick<.53)return s.land===1?['scout','siege','grow','scout'][origin]:['grow','siege','grow','scout'][origin];
 if(pick<.63)return styles[origin];
 if(pick<.83)return ['grow','scout','sail','siege','sail'][s.land];
 return styles[(origin+1+(s.seed+p)%3)%4]
}
// Choose an observer by unexplored area and cost of giving up its ordinary turn.
// The candidate score does not sample units, settlements or terrain in fog.
function lookout(s,p=s.turn){
 if(!G.lastWatch(s)||s.sides[p].raised||s.sides[p].stock[1]<2)return;
 const h=s.sides[p],w=G.W(s);
 const target=Object.values(h.reports).find(t=>t.home===t.p&&t.p>=0&&t.p!==p&&!s.sides[t.p].dead);
 const line=G.army(s,p).filter(u=>u.r!==4&&!u.moved&&!u.done&&(!target||w.dist(u.at,target.at)>5));
 if(target&&(h.stock[1]<4||line.length<3))return;
 const sight=G.sight(s,p),foes=s.units.filter(u=>u.p!==p&&sight.has(u.at));
 const offers=G.army(s,p).flatMap(u=>G.winds(s,u));
 return rank(offers,a=>{
  const u=G.unit(s,a.i);
  if(foes.some(v=>w.dist(v.at,a.i)<=Math.max(2,G.reach(s,u))))return -1;
  const c=w.C[a.aim],edge=Math.min(c.x,c.y,w.w-c.x-1,w.h-c.y-1,4);
  const origin=Math.min(w.dist(w.homes[p],a.aim),...Object.values(h.reports).filter(t=>t.home>=0&&s.sides[t.home].dead).map(t=>w.dist(t.at,a.aim)));
  const near=Math.min(15,...foes.map(v=>w.dist(v.at,a.aim)),...Object.values(h.reports).filter(t=>t.p>=0&&t.p!==p&&!s.sides[t.p].dead).map(t=>w.dist(t.at,a.aim)));
  const group=line.filter(v=>v!==u&&w.dist(v.at,a.aim)<=a.range&&(!target||w.dist(v.at,target.at)>=w.dist(a.aim,target.at)-1)).length;
  if(target)return group>=4?group*12+(u.r===4?6:0)-Math.min(20,w.dist(a.aim,target.at)):-1;
  if(a.count<8)return -1;
  return group*2+a.count*.52+edge*3+Math.min(origin,w.h*.52)*2.8+(u.r===4?6:0)-Number(G.melee(u.r))*6+(15-near)*1.25
 },Math.max(8,3*s.size))
}
function* plan(s,request,preference=0){
 if(request==='idle'||s.winner!==null)return;
 const p=s.turn,style=request||approach(s,p);
 const kite=lookout(s,p);if(kite)yield kite;
 const intent=s.style==='dominion'&&style==='grow'?posture(s,p):null;
 const a=research(s,style,intent);if(a)yield a;
 const navy=s.style==='dominion'||G.wake(s)?pilot(s,p,intent):null;
 const troops=G.army(s,p).sort((a,b)=>Number(b.r===4)-Number(a.r===4)||Number(b.r===2)-Number(a.r===2));
 if(s.style==='dominion'&&s.land===2&&s.size>=2){
  // Empty a berth before crews waiting on land try to board.
  const priority=u=>u.r===9?4:u.boat?3:u.r===4?2:u.r===2?1:0;
  troops.sort((a,b)=>priority(b)-priority(a))
 }
 if(G.wake(s)){
  const score=u=>{
   const b=G.lamp(s,u.at),ops=G.field(s,u),shot=ops.some(a=>a.k==='hit');
   if(ops.some(a=>a.raid&&G.afford(s,a)))return u.r===1?150:120;
   if(ops.some(a=>a.k==='perk'))return 140;
   if(b&&b.p!==p&&ops.some(a=>a.k==='light'&&G.afford(s,a)))return 110;
   if(!u.boat&&!G.crowned(s,p)&&G.mine(s,p).some(t=>t.lvl>=2&&G.W(s).dist(u.at,t.at)<=2))return 90;
   if(shot)return 91;
   if(b&&b.p===p&&G.claim(s,p))return -20;
   if(u.r===4&&!u.boat&&!G.cityBuilt(s,p))return 70;
   return (u.boat?54:u.voyager?49:35)-Math.min(...s.lights.filter(t=>t.p!==p).map(t=>G.W(s).dist(u.at,t.at)),29)+((u.id+s.round)%3)*6
  };
  const pri=troops.map(u=>[u,score(u)]);pri.sort((a,b)=>b[1]-a[1]);troops.splice(0,troops.length,...pri.map(row=>row[0]))
 }
 for(const u of troops)for(let n=0;n<4;n++){
  if(s.winner!==null||s.turn!==p||!s.units.includes(u))break;
  const action=navy?navy.order(u,style):orders(s,u,style,preference);if(!action)break;yield action
 }
 if(s.winner!==null)return;
 for(const t of G.mine(s,p).sort((a,b)=>Number(G.siege(s,b))-Number(G.siege(s,a))||(navy?navy.supply(a,b):0))){
  if(s.style==='dominion'){
   const r=G.alarm(s,t),call=r&&G.watch(s,t,r);
   if(call&&G.afford(s,call)&&G.regular(s,p)>1){
    const w=G.W(s),targets=r.foes.length?r.foes:r.missed;
    const d=i=>Math.min(...targets.map(k=>w.dist(i,k)));
    const probe={at:call.j,p,id:s.next,r:1,hp:8,rank:0,xp:0,ward:0,might:0,boat:false,moved:false,done:false,patrol:t.at};
    const vis=G.sight(s,p),ghost={...s,units:[...s.units.filter(u=>u.p===p||vis.has(u.at)),probe]};
    // A provisional order may use known ground, never new sight gained by a hypothetical unit.
    const approach=G.field(ghost,probe).some(a=>a.k==='go'&&a.path.every(i=>vis.has(i))&&d(a.j)<=1);
    // Don't strip the training turn from a defended post to
    // scratch a passing army. Break occupations, finish wounded
    // raiders, or cover a district without a fighting garrison.
    const garrison=G.army(s,p).some(v=>!v.boat&&v.r!==4&&v.r!==8&&d(v.at)<=2);
    const rescue=!garrison || r.foes.some(j=>G.unit(s,j).hp<=3);
    if(rescue&&(d(call.j)<=1||approach||r.missed.length&&d(call.j)<=2)){
     yield call;
     const u=G.unit(s,call.j);
     for(let k=0;u&&k<2;k++){
      const ops=G.field(s,u),hit=ops.filter(a=>a.k==='hit').sort((a,b)=>Number(b.kill)-Number(a.kill)||b.hit-a.hit)[0];
      if(hit){yield hit;break}
      const go=ops.filter(a=>a.k==='go'&&d(a.j)<d(u.at)).sort((a,b)=>d(a.j)-d(b.j))[0];
      if(!go)break;
      yield go
     }
     continue
    }
   }
  }
  const a=navy?navy.train(t,style):build(s,t,style);if(a){
   yield a;
   if(t.second&&G.vacancies(s.sides[p])){const extra=navy.train(t,style);if(extra)yield extra}
  }
 }
}
return {studyPaths,lookout,posture,plan,orders,build,research,approach}
})();
if(typeof module!=='undefined')module.exports=Captain;
