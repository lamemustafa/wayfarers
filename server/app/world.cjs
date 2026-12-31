/* Tidemarch · pointy odd-row hex geography. Distances use cube coordinates. */
const origins=require('./rules/origins.cjs');
const Sea=(()=>{
const sizes=[['Small',17,13,15,24],['Medium',23,17,21,30],['Large',31,23,25,36],['XL',41,31,29,42],['Ultimate',55,41,33,48]];
const lands=['Estuary','Highlands','Archipelago','Continent','Riverlands'];
const peoples=[
 ['Veyra','At sixteen, Iri stole the admiral’s ferry and brought a whole village across the reef. They elected her admiral the next morning.', 'Sails • Build a port for 2 logs. It sends 1 food and 1 log each turn. Land a Guard to take the capital.', '#bd3727','#ff6d30','Seven Quays'],
 ['Keld','The mountain road ends at a single hearth. Every Keld family owes its keeper one winter on watch, even the royal house.', 'Masonry • Cross peaks from turn one. A working mine or quarry earns 1 extra insight per town per turn. Guards and Pikes can cross a ridge and strike.', '#244d9d','#65aff6','Watchfire'],
 ['Orra','Dara took a knife to the king’s last pear tree. A hundred cuttings left the palace that night. A hundred villages now bear its fruit.', 'Sowing • Gather 2 extra food on meadows and orchards. Build a farm, then learn Caravans to train troops with fewer logs.', '#aa5609','#ffb421','Pearward'],
 ['Neris','When the causeway went under, a courier climbed into the canopy. Her daughters still carry the mail without touching the ground.', 'Trails • Gather 2 extra logs in groves. The first active timber yard per town adds 1 food each turn. Ride through a grove and strike on the other side.', '#086645','#26c68a','Green Stair']
];
const names=['Hush','Rock','Brine','Thorn','Wren','Moss','Tern','Loam','Rush','Beech','Sun','Rose','Salt','Dusk','Oak','Hart','Wind','Rain','Lark','Blue','Elm','Ember','Low','High','Willow','Swift','Fenn','Stone','Bay','Sand','Pearl','Silk','Red','Gold','Moon','Fog','Spring','Seaglass','Black','Fire','Mist','Reed'];
const ends=['haven','lea','water','stead','mere','ford','wick','field','mill','end','ridge','bend','gate'];
const biomes=['Meadow','Grove','Peak','Orchard','Sea','Shoal','Sunstone','Foothill','Barrow','Open ground'];
const res=['Grain','Timber','Ore','Fruit','Sea','Fish','Sunstone','Stone','Relic','Vacant land'];
const good=[0,1,2,0,-1,0,-1,2,-1,-1],water=t=>t===4||t===5;
function rng(seed){let z=seed>>>0;return ()=>{z+=0x6D2B79F5;let n=z;n=Math.imul(n^n>>>15,n|1);n^=n+Math.imul(n^n>>>7,n|61);return ((n^n>>>14)>>>0)/4294967296}}
const cache=new Map();
// Most calls ask for the same world again. Compare the settings before building a key.
let recent=null;
const sameClans=(a,b)=>a===b||!!a&&!!b&&a.length===b.length&&a.every((x,i)=>x===b[i]);
function shape(seed=809,size=1,land=0,count=2,cl=0,clans=null,roam=false,frontier=false,inland=false,varied=false){
 const a=recent;
 if(a&&a.seed===seed&&a.size===size&&a.land===land&&a.count===count&&a.cl===cl&&a.roam===roam&&a.frontier===frontier&&a.inland===inland&&a.varied===varied&&sameClans(a.clans,clans))return a.world;
 const found=build(seed,size,land,count,cl,clans,roam,frontier,inland,varied);
 // Copy the peoples: the caller may change its own list later.
 recent={seed,size,land,count,cl,clans:clans&&[...clans],roam,frontier,inland,varied,world:found};
 return found
}
function build(seed,size,land,count,cl,clans,roam,frontier,inland,varied){
 const key=[seed,size,land,count,cl,clans?.join("")||"",Number(roam),Number(frontier),Number(inland)].join('-')+(varied?'-v1':'');if(cache.has(key))return cache.get(key);
 const [,w,h,goal,limit]=sizes[size],n=w*h,r=rng(seed+31*land+173*size),int=m=>Math.floor(r()*m),choose=arr=>arr[int(arr.length)];
 const id=(x,y)=>x<0||y<0||x>=w||y>=h?-1:y*w+x;
 const C=Array.from({length:n},(_,i)=>{const x=i%w,y=i/w|0,q=x-(y>>1);return {i,x,y,q,X:(x+.5*(y%2)+.5)*100,Y:(y+.65)*76,fl:int(9999)}});
 const dist=(i,j)=>{let a=C[i],b=C[j],x=a.q-b.q,y=a.y-b.y;return Math.max(Math.abs(x),Math.abs(y),Math.abs(x+y))};
 const near=C.map(({x,y})=>[[x-1,y],[x+1,y],[x-1+y%2,y-1],[x+y%2,y-1],[x-1+y%2,y+1],[x+y%2,y+1]].map(v=>id(...v)).filter(j=>j>=0));
 const disks=C.map(()=>[]);function disk(i,d){
  if(disks[i][d])return disks[i][d];const c=C[i],a=[];
  for(let y=Math.max(0,c.y-d);y<=Math.min(h-1,c.y+d);y++)for(let x=Math.max(0,c.x-d);x<=Math.min(w-1,c.x+d);x++)if(dist(i,id(x,y))<=d)a.push(id(x,y));
  return disks[i][d]=a
 }
 const shuffled=a=>{a=a.slice();for(let i=a.length-1;i>0;i--){let j=int(i+1);[a[i],a[j]]=[a[j],a[i]]}return a};
 const sin=Math.sin,cos=Math.cos,f=r()*8,k=r()*6,meander=land===2?1.3:.85;
 const river=y=>Math.floor(w/2+meander*sin(y*.72+f)+.55*cos(y*.31+k));
 const belt=x=>Math.floor(h/2+1.23*sin(x*.52+k));
 // Winding ocean channels. The center lines run edge to edge but need not share a period.
 const current=(x,y)=>{
  if(size<2)return false;
  for(let g=6;g<w-2;g+=9+(g%3)){
   const cut=g+Math.round(1.53*sin(y*.34+f+g*.73)+.83*cos(y*.192+k+g));
   if(x===cut)return true
  }
  for(let g=7;g<h-3;g+=10){
   const cut=g+Math.round(1.6*cos(x*.35+f+g*1.7)+1.14*sin(x*.137+k+g));
   if(y===cut)return true
  }
  return false
 };
 // Seeded island groups share a shore profile. Fixed bays retain the earlier three layouts.
 const waterline=rng(4187+seed*3+land*502+size),knolls=[];
 for(let j=0;j<Math.ceil(w*h/34);j++)knolls.push([waterline()*w,waterline()*h,1.8+waterline()*3.1,1.4+waterline()*2.5]);
 const map=C.map(c=>{
  const {x,y}=c,edge=Math.min(x,w-x-1,y,h-y-1),rx=Math.abs(x-river(y)),ry=Math.abs(y-belt(x));
  let ocean=edge===0||rx===0||edge===1&&r()<.27;
  const ridge=sin(.64*x+f)+cos(.87*y+k)+.43*sin(x+y*1.5+f);
  if(land===0)ocean||=(ry===0&&(x<w*.32||x>w*.65)&&size>0)||rx===1&&ridge>1.13;
  if(land===1&&edge>0)ocean=rx===0&&(y<h*.37||y>h*.74)||edge===1&&r()<.11;
  if(land===2)ocean||=ry===0||ridge>1.19||current(x,y);
  if(land===2&&roam){
   ocean=edge===0||!knolls.some(([a,b,u,v])=>((a-x)/u)**2+((b-y)/v)**2+.20*sin(y*.95+x*.69+f)<1)
  }
  if(land===3){
   const dx=(x-w*.5)/(.49*w),dy=(y-h*.5)/(.47*h);
   ocean=edge===0||dx*dx+dy*dy+.12*ridge+.09*sin(.6*x*y+f)>1
  }
  if(land===4){
   const tributary=Math.round(w*(.19+.62*y/h)+1.3*sin(y*.52+f));
   const fork=Math.round(w*(.81-.6*y/h)+1.8*sin(y*.33+k));
   ocean=edge===0||x===tributary||x===fork||y===belt(x)&&x>w*.35&&x<w*.68
  }
  if(ocean)return r()<.19?5:4;
  const v=r()+.11*ridge;
  return v<(land===1?.24:.103)?2:v<.27?7:v<.55?1:v<.735?3:0
 });
 const mid=h>>1,inward=[0,0,2,5,9][size],left=3+inward,top=3+Math.floor(inward*.83),e=w-1-left,bot=h-1-top;
 let homes=(count===2?[[left,mid],[e,mid]]:count===3?[[left,mid],[e,top],[e,bot]]:[[left,top],[e,bot],[e,top],[left,bot]]).map(v=>id(...v));
 const trench=y=>Math.floor(w*.5+Math.sin(y*.36+f)*Math.max(1,.045*w)),channel=new Set();
 if(roam&&land===2)for(const c of C)if(Math.abs(c.x-trench(c.y))<=1){channel.add(c.i);map[c.i]=4}
 const directions=[];
 if(varied){
  const roll=rng(seed+size*771+count*769+land*963);
  const group=origins.choose({C,w,h,id,near,dist,disk,water,map,trench,channel,inland,count,roll});
  homes=group.map(o=>o.i);
  directions.push(...group.map(o=>o.direction))
 }else if(roam){
  const rnd=rng(seed+size*771+count*769+land*963),core=id(w>>1,h>>1);
  const interior=C.filter(({x,y,i})=>x>=2&&y>=2&&x<w-2&&y<h-2&&dist(i,core)>=3&&(!channel.size||Math.abs(x-trench(y))>=4));
  const pool=interior.map(({i})=>{
   const faces=near[i].map((j,direction)=>{
    const out=near[j][direction];
    const front=near[i][[1,0,5,4,3,2][direction]];
    const margin=Math.min(C[front].x,C[front].y,w-C[front].x-1,h-C[front].y-1);
    const score=(inland?Number(!water(map[i]))*2+Number(!water(map[j]))*2:0)+(margin<2?-30:0)+Number(water(map[j]))*(inland?0:3)+Number(water(map[out]))*(inland?1:4)+Number(!water(map[front]))*2+Number(!water(map[i]))*2+rnd();
    return {direction,score}
   }).sort((a,b)=>b.score-a.score);
   return {i,...faces[0],luck:rnd()}
  });
  homes=[];
  while(homes.length<count){
   const distance=o=>homes.length?Math.min(...homes.map(j=>dist(j,o.i))):0;
   let eligible=pool.filter(o=>!homes.length||distance(o)>=Math.max(6,Math.floor(h*(count===2?.64:.44))));
   if(!eligible.length){const max=Math.max(...pool.map(distance));eligible=pool.filter(o=>distance(o)===max)}
   if(channel.size&&homes.length===1){
    const bank=i=>C[i].x<trench(C[i].y);
    const opposite=eligible.filter(o=>bank(o.i)!==bank(homes[0]));
    if(opposite.length)eligible=opposite
   }
   const value=o=>o.score+o.luck*7+Math.min(h*.7,distance(o))*.35;
   const pick=eligible.reduce((a,b)=>value(a)>value(b)?a:b);
   homes.push(pick.i);directions.push(pick.direction)
  }
 }
 const spawns=[],keepers=[],sites=[],locked=new Set(channel),bays=[];
 const set=(i,t)=>{if(i>=0){map[i]=t;locked.add(i)}};
 const add=(i,home=-1)=>{set(i,0);sites.push({at:i,home,name:home>=0?'Seat':names[(sites.length*17+seed)%names.length]+ends[(sites.length*5+seed+Math.floor(sites.length/names.length))%ends.length]})};
 for(const [p,i] of homes.entries()){
  const c=C[i],dir=c.x<w/2?1:-1,front=roam?near[i][[1,0,5,4,3,2][directions[p]]]:id(c.x+dir,c.y),coast=roam?near[i][directions[p]]:id(c.x-dir,c.y);
  add(i,p);set(front,0);spawns.push(front);bays.push(coast);
  if(inland){
   // Leave a strip of solid ground between the capital and its first port.
   const bay=near[coast][directions[p]];
   bays[p]=bay;set(coast,land===1?7:1);set(bay,5)
  }else if(roam)set(coast,5);else for(let x=c.x-dir;x<w&&x>=0;x-=dir){
   let y=c.y+(Math.abs(x-c.x)<3?0:Math.round(Math.sin(.64*Math.abs(x-c.x))*1.18));
   set(id(x,y),x===c.x-dir?5:4);
   if(Math.abs(x-c.x)>2)set(id(x,c.y),4)
  }
  const ring=near[i].filter(j=>j!==front&&j!==coast),kinds=shuffled(land===1?[2,7,1,0]:land===2?[1,3,5,7]:[0,1,3,7]);
  const house=clans?.[p]??(cl+p)%4;
  const homeKinds=[[1,0,7,5],[1,0,2,7],[1,0,3,3],[1,0,7,1]][house];
  const materials=shuffled(homeKinds);
  for(let j=0;j<ring.length;j++)set(ring[j],inland&&materials[j]===5?3:materials[j]);
  const startTile=[5,2,3,1][house];keepers.push(house===0?(inland?coast:bays[p]):ring.find(j=>map[j]===startTile));
  // A navigable entrance and a local resource outside the capital ring.
  if(roam)continue;
  const passage=id(c.x-dir*2,c.y);set(passage,4);
  const outcrop=id(c.x-dir*2,c.y+(c.y<=mid?1:-1));if(!locked.has(outcrop))set(outcrop,[5,2,3,1][house]);
 }
 if(roam)for(const [p,a] of spawns.entries()){
  const candidates=shuffled(near[a]).filter(j=>!locked.has(j)&&near[j].length===6&&sites.every(t=>dist(j,t.at)>=2));
  if(candidates.length)add(candidates[0])
 }
 if(varied)origins.approaches({homes,spawns,bays,disk,near,dist,water,map,locked,set});
 // Connect each outer harbor to the same ocean with the least dredging.
 if(roam)for(const [p,i] of bays.entries()){
  const queue=[i],cost=new Int32Array(n).fill(99999),parent=new Int32Array(n).fill(-1),inQueue=new Set([i]);
  cost[i]=0;let best=-1;
  for(let k=0;k<queue.length;k++){
   const j=queue[k];inQueue.delete(j);
   if(best>=0&&cost[j]>=cost[best])continue;
   if(near[j].length<6){best=j;continue}
   for(const a of near[j]){
    if((locked.has(a)&&map[a]!==4)||a===id(w>>1,h>>1))continue;
    const val=cost[j]+(water(map[a])?1:15);
    if(val<cost[a]){cost[a]=val;parent[a]=j;if(!inQueue.has(a)){queue.push(a);inQueue.add(a)}}
   }
  }
  for(let j=best;j!==i&&j>=0;j=parent[j])set(j,4)
 }
 // Each rider gets a reachable inland option even on a dense mountain seed.
 for(const [p,i] of homes.entries()){
  const front=spawns[p],d=C[i].x<w/2?1:-1;
  for(let sign of (C[i].y<=mid?[1,-1]:[-1,1])){
   if(roam&&sites.filter(t=>t.home<0&&dist(t.at,front)<=2).length>=2)break;
   const cand=shuffled(disk(front,2)).filter(j=>!locked.has(j)&&C[j].y*sign>C[i].y*sign&&C[j].x>0&&C[j].x<w-1&&C[j].y>0&&C[j].y<h-1&&dist(i,j)>=2&&sites.every(t=>dist(t.at,j)>=2));
   cand.sort((a,b)=>(C[b].x-C[a].x)*d+2*(Math.abs(C[b].y-C[i].y)-Math.abs(C[a].y-C[i].y)));
   const path=j=>near[front].find(l=>near[j].includes(l)&&!locked.has(l));
   const options=cand.filter(j=>dist(front,j)===1||path(j)!==undefined);
   const j=options[int(Math.min(options.length,3))];
   if(j!==undefined){if(dist(front,j)>1)set(path(j),0);add(j)}
  }
 }
 // Stone promontories are worth holding. A forest map has a land pass.
 const center=id(w>>1,h>>1),monuments=roam&&locked.has(center)?[]:[center];
 if(land!==2&&!roam)for(let x=C[center].x-2;x<=C[center].x+2;x++){const j=id(x,mid);if(!locked.has(j))set(j,0)}
 const total=[3,3,5,6,7][size];
 const inner=shuffled(C.filter(c=>c.x>0&&c.y>0&&c.x<w-1&&c.y<h-1).map(c=>c.i));
 for(const i of inner){
  if(monuments.length>=total)break;
  if(size>=1&&(Math.abs(C[i].x-w/2)>w*.128||Math.abs(C[i].y-h/2)>h*.29))continue;
  if(!locked.has(i)&&!water(map[i])&&monuments.every(j=>dist(i,j)>=(size>=2?5:3))&&homes.every(j=>dist(i,j)>=3))monuments.push(i)
 }
 if(!monuments.length)monuments.push(inner.find(j=>!locked.has(j)&&homes.every(i=>dist(i,j)>=3)));
 for(let i of monuments)if(!sites.some(t=>t.at===i)&&!spawns.includes(i))set(i,6);
 for(let i of inner){
  if(sites.length>=[13,19,34,58,90][size])break;
  if(locked.has(i)||water(map[i])||sites.some(t=>dist(t.at,i)<(size?3:2))||map[i]===2)continue;add(i)
 }
 for(let i of inner)if(!locked.has(i)&&!water(map[i])&&r()<.058)set(i,8);
 // A port can never open into a stranded one-hex lake at a capital.
 // Separate stream keeps every legacy save, town, starting supply and channel intact.
 if(frontier){
  const random=rng(seed+831627),protectedLand=new Set([...homes,...spawns,...keepers,...bays,...sites.map(t=>t.at)]);
  for(const c of C)if(!protectedLand.has(c.i)&&[0,3,7].includes(map[c.i])&&homes.every(j=>dist(j,c.i)>1)&&random()<(map[c.i]===0?.32:.11))map[c.i]=9;
  for(const j of homes)if(!disk(j,2).some(i=>map[i]===9)){
   const space=disk(j,2).find(i=>map[i]===0&&!protectedLand.has(i)&&homes.every(x=>dist(i,x)>1));
   if(space!=null)map[space]=9
  }
 }
 if(varied)origins.foothills({homes,keepers,disk,near,dist,map,sites,water});
 const W={key,w,h,n,goal,limit,land,seed,size,count,C,near,disk,dist,map,homes,sites,bays,spawns,keepers,stones:C.filter(c=>map[c.i]===6).map(c=>c.i),width:w*100+50,height:h*76+30};
 cache.set(key,W);if(cache.size>12)cache.delete(cache.keys().next().value);return W
}
// The client's online board has no generation seed. Reuse only the
// coordinate geometry. Never mutate the cached world used by solo saves.
const masked=new WeakMap()
let revision=0
function projected(s){
 const chart=s.chart
 if(masked.has(chart))return masked.get(chart)
 const base=shape(809,s.size,s.land,s.count,0)
 const map=chart.terrain.map(k=>k??4)
 const w={...base,seed:809,key:'chart-'+(++revision),map,
  homes:chart.homes,spawns:chart.spawns,keepers:chart.keepers,bays:chart.bays,
  sites:s.towns.map(({at,home,name})=>({at,home,name})),
  stones:base.C.filter(c=>map[c.i]===6).map(c=>c.i)}
 masked.set(chart,w)
 return w
}
const world=s=>s.chart?projected(s):shape(s.seed,s.size,s.land,s.count,s.sides[0].clan,s.chosen,s.roam,s.frontier,s.inland,s.startLayout===1);
return {sizes,lands,peoples,names,biomes,res,good,water,rng,shape,world}
})();
module.exports=Sea;
