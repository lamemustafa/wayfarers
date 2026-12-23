const Table=(()=>{
 let ticker,tickId,latest,seenVersion,sequence=0,queue=Promise.resolve(),button,seenNotice,writing=0,offline=false,confirmed=0,unconfirmed=false,blocked=false
 const paceName=p=>p?(p===180?'3 min':p+' sec'):'No clock'
 const rules=c=>(c.quiet?c.quiet+' peaceful rounds':'Fight from the start')+' · '+paceName(c.pace)
 const pace=()=>room.policy.pace?room.policy.pace+Math.min(45,Math.floor((s.round-1)/6)*15):0
 const left=()=>room?.until?Math.max(0,Math.ceil((room.until-performance.now())/1000)):null
 const format=n=>Math.floor(n/60)+':'+String(n%60).padStart(2,'0')
 const summary=()=>room.total<2?'No timer. Lock to play against the bots.':!room.policy.pace?'No deadline. The round plays when everyone locks.':'First lock starts a '+pace()+' second clock for everyone still planning. Add 45 seconds once. At zero, the host plays your last saved orders, or waits in place if you have none.'
 const opening=()=>s.round<=s.quiet
 const offer=()=>room?.neighbors?.find(x=>x.offer===x.p)
 const name=q=>G.peoples[G.clan(s,q)][0]
 const brief=()=>opening()?'No attacks through round '+s.quiet+'. Scout, build and train.':'Agreements start next round. Orders already planned for this round still count.'
 const headline=()=>offer()?'Peace offer':opening()?'Truce · '+(s.quiet-s.round+1)+' left':room.neighbors?.find(x=>x.deal)?'Peace deals':'Diplomacy'
 function draw(){
  if(!button||Stands.active)return
  button.hidden=!room?.shared||!s||over()||v.busy||!!v.aim||document.body.classList.contains('onQuay')
  if(button.hidden)return
  const n=left(),timer=n==null?'':format(n)
  const count=history.reduce((n,h)=>n+(h.orders?.length||1),0)
  const saved=Math.min(count,confirmed),missing=count-saved
  const pending=offline||unconfirmed||blocked
  const label=blocked?'Review orders':offline?'Reconnecting':headline()
  const progress=missing||writing||pending?(saved+' of '+count+' saved'):count+' saved'
  const notice=room.sending?'Locking…':room.locked?'Locked':count?progress:''
  const secondary=[timer?timer+' left':'',notice].filter(Boolean).join(' · ')
  const html=ic('flag',16)+'<span>'+label+(secondary?'<small>'+secondary+'</small>':'')+'</span>'
  if(button.dataset.label!==label+secondary){button.innerHTML=html;button.dataset.label=label+secondary}
  button.setAttribute('aria-label','Diplomacy and turn clock. '+label+'. '+secondary)
  button.classList.toggle('urgent',blocked||offline||n!=null&&n<=15)
  button.classList.toggle('offered',!!offer())
  const status=room.locked?'Locked':room.sending?'Confirming lock…':blocked?'Another tab changed your orders. Check the saved plan.':
    (count?progress:'No orders yet')+(offline?' · Reconnecting':'')+(missing&&pending?' · Keep this tab open':missing?' · Saving…':'')
  for(const node of document.querySelectorAll('[data-trial-time]')){
   const text=(timer?timer+' left · ':'')+status
   if(node.textContent!==text)node.textContent=text
  }
  if($('filmTimer'))$('filmTimer').textContent=timer?'Time left '+timer:''
  if(n!=null&&n<=15&&n>0&&seenNotice!==room.version){
   seenNotice=room.version
   if(!panel.open&&!Film.active)toast('Time left · '+timer+' · Tap the flag for more time',3500)
  }
 }
 function activeData(d){
  if(!d||!room||d.version!==room.version||d.seq<(room.seq||0))return
  const old=offer(),former=room.until
  Object.assign(room,{seq:d.seq,policy:d.policy,sealed:d.sealed,total:d.total,neighbors:d.neighbors,extended:d.extended,
    until:d.deadline?performance.now()+Math.max(0,d.deadline-d.now):0})
  if(!former&&room.until&&!room.locked&&!panel.open&&!Film.active)toast('First plan locked · '+format(left())+' to finish',2600)
  if(!old&&offer()&&!panel.open&&!Film.active)toast(name(offer().p)+' offered peace. Tap the flag.',3300)
  draw()
 }
 function setup(d){
  if(!button){
   button=document.createElement('button');button.id='tableBtn';button.dataset.op='council'
   document.querySelector('main').append(button)
   document.addEventListener('visibilitychange',()=>{if(!document.hidden)follow(true)})
   window.addEventListener('online',()=>follow(true))
  }
  clearTimeout(tickId);clearInterval(ticker)
  latest=JSON.stringify(d.draft||[]);seenVersion=d.version;sequence++;writing=0;offline=false
  confirmed=d.accepted??d.draft?.flat().length??0;unconfirmed=false;blocked=false
  room.until=0;room.neighbors=[];room.seq=0
  activeData(d)
  if(!over()){ticker=setInterval(draw,350);follow()}
 }
 function update(d,r,version){
  if(room!==r||r.version!==version||!s)return
  if(d.s||d.watching){
   if(v.busy||r.sending){setTimeout(()=>update(d,r,version),120);return}
   if(Film.active)Film.stop(false)
   useTable(d)
  }else{
   const old=JSON.stringify([r.neighbors,r.extended,!!r.until,r.sealed])
   activeData(d)
   if(panel.open&&panel.dataset.kind==='council'&&JSON.stringify([r.neighbors,r.extended,!!r.until,r.sealed])!==old)talk(true)
  }
 }
 function follow(now=false){
  clearTimeout(tickId)
  if(!room||!s||over()||room.locked)return
  const r=room,version=room.version
  tickId=setTimeout(async()=>{
   if(room!==r||version!==r.version||r.locked||over())return
   if(!r.sending&&!r.trialReading)try{
    r.trialReading=true
    const d=await sendTable({op:'status',code:r.code,ticket:r.ticket,version,locked:false},4500)
    offline=false;update(d,r,version)
    if(latest===null&&r.version===version&&!r.sending&&!r.locked&&!writing&&!v.busy)Harbour.remember()
   }catch{offline=true;draw()}finally{r.trialReading=false}
   if(room===r&&version===r.version)follow()
  },now?0:document.hidden?3400:room.until?730:1550)
 }
 // The board is an optimistic preview restricted to already disclosed
 // cells. Only an acknowledgement for this prefix can lift the fog.
 function install(r,version,tag,preview){
  if(room!==r||r.version!==version||tag!==sequence||r.sending||r.locked||!preview)return
  if(v.busy||v.aim||Film.active||Tactics.active){
   setTimeout(()=>install(r,version,tag,preview),110)
   return
  }
  s=preview;w=G.W(s)
  if(v.mode==='unit'&&active()?.p!==me||v.mode==='town'&&seat()?.p!==me)choose()
  sync()
 }
 function draft(groups){
  if(!room||room.locked||room.sending||!s||over()||seenVersion!==room.version)return
  const encoded=JSON.stringify(groups)
  if(latest===encoded)return
  latest=encoded
  const r=room,version=r.version,tag=++sequence,n=groups.flat().length
  const current=()=>room===r&&r.version===version&&!r.sending&&!r.locked
  writing++;draw()
  queue=queue.catch(()=>{}).then(async()=>{
   if(!current()||tag!==sequence)return
   try{
    const d=await sendTable({op:'draft',code:r.code,ticket:r.ticket,version,groups},6500)
    if(!current())return
    if(d.s||d.watching){update(d,r,version);return}
    if(d.version!==version||d.accepted!==n)throw Error('Receipt mismatch')
    confirmed=Math.max(confirmed,d.accepted)
    offline=false;unconfirmed=false;blocked=false
    update(d,r,version)
    install(r,version,tag,d.preview)
   }catch(err){
    if(!current()||tag!==sequence)return
    latest=null;unconfirmed=true;offline=true
    if(err.message==='conflict')try{
     const fresh=await sendTable({op:'read',code:r.code,ticket:r.ticket},6500)
     if(!current()||tag!==sequence)return
     if(fresh.watching||fresh.locked||fresh.version!==version){update(fresh,r,version);return}
     const saved=fresh.draft?.flat()||[],mine=groups.flat()
     if(!saved.every((a,i)=>mine[i]&&G.same(a,mine[i]))){
      // Never silently discard a different device's accepted plan.
      blocked=true
      update(fresh,r,version)
      toast('Orders changed in another tab. Showing the saved plan.',4600)
     }
    }catch{}
   }
  }).finally(()=>{if(r===room&&r.version===version){writing=Math.max(0,writing-1);draw()}})
 }
 const extend=()=>room.until&&!room.extended&&left()>0?btn('moreTime','Add 45 seconds','wide'):''
 function neighbors(){
  if(!room.neighbors?.length)return '<p class="caption">No one to negotiate with yet. Both sides must have spotted each other in a resolved round.</p>'
  return room.neighbors.map(x=>{
   const p=x.p,act=(op,text,style='')=>btn('deal:'+p+':'+op,text,style)
   let message='',buttons=''
   if(x.deal)message=(x.deal.from>s.round?'Peace starts next round':'At peace')+' · through round '+x.deal.until
   else if(x.offer===p){message='Offers two rounds of peace';buttons=act('accept','Accept','main')+act('decline','Decline')}
   else if(x.offer===me){message='Waiting for an answer';buttons=act('withdraw','Withdraw')}
   else if(s.round<s.quiet)message='Talks open in round '+s.quiet
   else if(x.blockedUntil>=s.round)message=(x.decision==='declined'?'Declined. ':x.decision==='withdrawn'?'Withdrawn. ':'')+'Talk again in round '+(x.blockedUntil+1)
   else{message='Rounds '+(s.round+1)+' and '+(s.round+2);buttons=act('offer','Offer peace','main')}
   return '<section class="parley"><div>'+pic('roots'+G.clan(s,p))+'<div><strong>'+name(p)+(x.bot?' · Bot':'')+'</strong><small>'+message+'</small></div></div>'+(buttons?'<div class="pactActions">'+buttons+'</div>':'')+'</section>'
  }).join('')
 }
 function talk(keep=false){
  const scroll=keep?panel.scrollTop:0
  show('council','Diplomacy',`<div class="clockLine"><b data-trial-time></b><small>${room.sealed} of ${room.total} locked</small></div>`+extend()+
   '<p>'+brief()+'</p>'+neighbors()+
   '<details><summary>Peace and the clock</summary><p>No strikes, sieges or blockades between partners. Both can move and settle. A crew still occupies its tile. Offers expire when the round resolves. A deal lasts two rounds, then you must wait one round before renewing.</p><p>'+summary()+'</p></details>'+
   (room.feed.length?btn('replay','Replay round '+room.report.round,'wide main')+btn('turnEvents','Review locations','wide'):'')+btn('close','Back to map','wide'))
  panel.scrollTop=scroll;draw()
 }
 async function action(op,other,action){
  const r=room,version=r.version
  if(r.talking||!s||over())return
  r.talking=true
  try{
   const d=await sendTable({op,other,action,code:r.code,ticket:r.ticket,version,locked:r.locked},5500)
   if(room!==r||version!==r.version)return
   update(d,r,version)
   if(!d.s&&panel.open&&['council','sendPlan'].includes(panel.dataset.kind)){
    if(panel.dataset.kind==='sendPlan'){PlanDesk.review();draw()}else talk(true)
   }
  }catch{if(r===room&&r.version===version){close();toast('Could not confirm. Check Diplomacy for the latest terms.',3800);follow(true)}}
  finally{r.talking=false}
 }
 return {setup,draw,activeData,draft,talk,action,rules,brief,summary,extend,update,follow}
})()
