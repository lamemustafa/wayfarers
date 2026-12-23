async function sendTable(input,timeout=0){
 const reply=await fetch(planEndpoint,{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify(input),cache:'no-store',signal:timeout&&typeof AbortSignal.timeout==='function'?AbortSignal.timeout(timeout):undefined});
 if(!reply.ok)throw Error(reply.status===409?'conflict':'offline');
 return await reply.json()
}
function useTable(data){
 if(data.watching)return Stands.arrive(data,room.code,room.ticket)
 Tactics.dismiss()
 if(Film.active)Film.stop(false)
 if(data.stage&&!data.s)return Harbour.receive(data)
 checkStep=false;const handoff=room.version!=null&&data.s.turn===data.seat&&!room.sending;
 const prior=room.received?s:null,wasLooking=prior&&looking(),arrived=!!(wasLooking&&handoff&&data.s.winner===null)
 const savedCam={...v.cam},wasMode=v.mode,wasSel=v.sel,selected=wasLooking&&wasMode==='unit'&&active()?.p===me?active().id:null
 if(wasLooking){clearTimeout(pressTimer);if(pointers.size)dragged=true}
 CatchUp.reset()
 if(planning)room.feed=data.report?.events||[]
 else if(wasLooking&&prior&&prior.seed===data.s.seed){
  const rows=seenChanges(G,prior,data.s,me)
  room.feed=(room.feed||[]).concat(rows).slice(-100)
 }else room.feed=[]
 if(planning)Object.assign(room,{secure:!!data.secure,locked:data.locked,sealed:data.sealed,total:data.total,report:data.report})
 const nextRound=s?.round!==data.s.round;s=data.s;room.received=true;room.lost=false;room.announce=arrived;room.version=data.version;room.seat=data.seat;room.sending=false;
 w=G.W(s);me=room.seat<0?s.turn:room.seat;history=[];notes=[];parked=[];pins={};routes={};rejected=null;clearLesson();v.aim=v.target=v.motion=v.fx=null;v.busy=false;
 if(watching()){v.mode='land';v.sel=w.homes[s.turn];v.cam={fit:true};if(nextRound)v.arrival=performance.now()}
 else if(looking()){
  const own=army(),same=own.find(u=>u.id===selected),first=same||own[0],town=G.mine(s,me)[0]
  if(wasLooking&&w.C[wasSel]&&wasMode!=='unit'){
   v.sel=wasSel;v.mode=wasMode==='town'&&G.town(s,wasSel)?.p===me?'town':'land';v.cam=savedCam
  }else{
   v.sel=first?.at??town?.at??w.homes[me];v.mode=first?'unit':town?'town':'land'
   if(wasLooking)v.cam=savedCam
   else{home(false);if(w.dist(v.sel,w.homes[me])>2){v.cam.x=w.C[v.sel].X;v.cam.y=w.C[v.sel].Y}}
  }
 }else{
  v.mode='unit';v.sel=w.spawns[me];if(canAct())choose();home(!room.shared)
  if(arrived){
   const focus=army().find(u=>u.id===room.first)
   if(focus){v.sel=focus.at;v.mode='unit';v.cam.x=w.C[focus.at].X;v.cam.y=w.C[focus.at].Y}
   room.first=null
  }
 }
 if(planning){Table.setup(data);FirstPlay.restore();FirstPlay.record()}
 const restored=Harbour.restoreDraft(data)
 if(planning&&restored>0)Harbour.remember()
 if(restored>0&&w.C[v.sel]){v.cam.x=w.C[v.sel].X;v.cam.y=w.C[v.sel].Y}
 sync();if(planning&&nextRound&&canAct()&&v.mode==='unit'&&w.C[v.sel])center(v.sel)
 if(over()){finish();if(planning&&room.feed.length&&prior)Film.start(true);return}
 if(!watching())$('menu').setAttribute('aria-label',(room.shared?'Save, room link and menu · Player ':'Room links and menu · Player ')+(me+1));
 if(planning){
  if(panel.open)close()
  if(!canAct())pollRoom()
  if(restored)toast(restored>0?'Your orders were restored.':'Could not restore this plan.',2600)
  PlanDesk.receive(data,prior,restored)
  return
 }
 if(room.shared&&!prior)openingSignal()
 if(arrived&&!over()){
  const change=turnReport(prior,s,me)
  const msg='Your turn · '+folk(me)[0]+(change?' · '+change:' · Round '+s.round)
  if(change)add(change)
  if(panel.open)close()
  toast(msg,change?4400:2350);bell.ring()
  return
 }
 if(!canAct()){
  if(wasLooking&&panel.open&&!['sound','guide','sharedRoom','invite'].includes(panel.dataset.kind)){
   const kind=panel.dataset.kind
   if(kind==='tree')research(focusTech)
   else if(kind==='unit'&&viewUnit(active()))unitInfo()
   else if(kind==='crews')waitCrews()
   else if(kind==='towns')waitTowns()
   else if(kind==='ground'||kind==='lookTown')lookInfo()
   else close()
  }

  pollRoom()
 }else{if(panel.open&&!['invite','guide','sound'].includes(panel.dataset.kind))close();if(restored)toast(restored>0?'Saved orders restored · Orders are final.':'Couldn’t restore these orders. Check the map before playing.',3600);else if(!room.shared||s.round!==1)incomeToast();if(handoff&&!panel.open&&$('toast').hidden)toast('Your turn · Player '+(me+1)+' · '+folk(me)[0],2450)}
}
// Read only committed snapshots from the room server. One request at
// a time per device. Poll promptly on returning to a sleeping tab.
function pollRoom(now=false){
 const r=room
 if(!r||r.reading||!s||over()||canAct()||Stands.active)return
 clearTimeout(roomWait)
 const interval=r.lost?Math.min(8000,800*2**Math.min(r.failures,4)):document.hidden?(bell.on()?1200:3800):looking()?440:1200
 roomWait=setTimeout(async()=>{
  if(!s||r!==room||r.reading||over()||canAct())return
  const version=r.version
  r.reading=true
  try{
   const d=await sendTable({op:'read',code:r.code,ticket:r.ticket,version,locked:r.locked},6500)
   r.reading=false
   if(r!==room||version!==r.version)return
   if(r.lost){r.lost=false;r.failures=0;waitStatus();toast('Connected to the room')}
   if(d.watching)return Stands.arrive(d,r.code,r.ticket)
   if(planning&&d.same){Table.update(d,r,version);waitStatus()}
   if(!d.s&&!d.stage)pollRoom();else useTable(d)
  }catch{
   r.reading=false
   if(r!==room)return
   r.failures=(r.failures||0)+1
   if(!r.lost){r.lost=true;waitStatus();toast('Reconnecting · Showing the last saved turn',3300)}
   pollRoom()
  }
 },now?0:interval)
}
for(const e of ['online','focus','pageshow'])window.addEventListener(e,()=>pollRoom(true))
document.addEventListener('visibilitychange',()=>{if(!document.hidden)pollRoom(true)})
function acknowledgeTurn(){
 if(room?.announce){
  room.announce=false;$('activation').classList.remove('turnArrived')
  if(planning&&canAct())return PlanDesk.hud()
  if(s&&canAct())put('activation','P'+(me+1)+' · '+ready().length+' ready')
 }
}
document.addEventListener('pointerdown',acknowledgeTurn,true)
document.addEventListener('keydown',acknowledgeTurn,true)

async function createRoom(){location.href='game.html#host';location.reload()}
async function joinRoom(code,ticket){
 try{
  const d=await sendTable({op:'read',code,ticket});
  stopStage();document.body.classList.remove('covered');close();room={code,ticket,links:d.seat===0?d.links:null};useTable(d)
 }catch{show('guide','Room unavailable','<p>Check the address or ask the host for a new seat link.</p>'+btn('new','Play locally','wide main'))}
}
// A lost acknowledgement is ambiguous. Read the committed version before
// resending, and never submit orders from one round to a later one.
async function lockPlan(r,moves){
 const id={code:r.code,ticket:r.ticket},version=r.version
 for(let attempt=0;attempt<3;attempt++){
  try{return await sendTable({...id,op:'end',version,moves},9000)}
  catch(err){
   if(r!==room||r.version!==version)throw err
   const d=await sendTable({...id,op:'read'},6500)
   if(d.watching||d.version!==version||d.locked)return d
   if(!d.draft?.flat().every((a,i)=>moves[i]&&G.same(a,moves[i]))){
    d.conflictingDevice=true
    return d
   }
   if(attempt===2)throw err
   await new Promise(done=>setTimeout(done,450+attempt*600))
  }
 }
}
async function submitTurn(){
 if(!room||room.sending||watching())return;
 Guide.submitting();Guide.finish();const r=room;r.sending=true;close();sync();
 try{
  const moves=history.flatMap(h=>h.orders||[h.order])
  const d=await lockPlan(r,moves)
  if(r===room){
   useTable(d)
   if(d.conflictingDevice)toast('Another tab saved different orders. Check the saved plan before locking.',5000)
  }
 }catch(err){
  if(r!==room)return;
  if(!planning&&err.message==='conflict'){
   try{
    const fresh=await sendTable({op:'read',code:r.code,ticket:r.ticket});
    if(r!==room)return;
    if(fresh.watching||fresh.version!==r.version||fresh.locked||fresh.draft){useTable(fresh);if(fresh.s&&!over())toast(fresh.locked?'Already locked. Showing the latest map.':'Restored the host’s accepted orders.',3400);return}
   }catch{}
  }
  if(r!==room)return;
  r.sending=false;sync();if(planning){Table.follow(true);Harbour.remember()}show('retry','Lock not confirmed',(r.shared?'<p>Keep this tab open. Check your connection, then retry.</p>':'<p>Keep this page open and retry after reconnecting. Reloading will discard unsubmitted orders.</p>')+btn('retry','Retry turn','wide main')+btn('recover','Reload table','wide'))
 }
}
