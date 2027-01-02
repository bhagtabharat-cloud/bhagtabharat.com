/* Bhagta Bharat captain app: sign in, mark attendance, plan activities, the club's kids and leaders, and reports, nothing else.
   Uses the same Apps Script service as Team Hub (/app/), so every check-in lands in the
   same Google Sheet. Team Hub uses the same email and PIN, but each keeps its own sign-in. */
{
const $=i=>document.getElementById(i);
const TK='bb_cap_token',EM='bb_cap_email',EV='bb_cap_ev';
const load=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
let token=load(TK),me=null,events=[],cur=null,busy=false;
const QUIET={sync:1,checkMany:1,roster:1,listMany:1,allUpcoming:1,me:1,find:1};      // background work: no spinner on the last tapped button

/* ---------- server ---------- */
async function call(action,body={}){
  let j;const used=token,done=QUIET[action]?null:window.bbBusy?.();
  try{
    const r=await fetch(window.BB_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...body}),redirect:'follow'});
    j=await r.json();
  }catch{throw Object.assign(new Error('No connection. Check your internet and try again.'),{code:'offline'})}finally{done?.()}
  if(j.ok)return j.result;
  if((j.code==='signed_out'||j.code==='blocked')&&used&&used===token){save(TK,null);token=null;me=null;data.clear();showLogin(j.code==='blocked'?j.message:'Please sign in again.')}
  throw Object.assign(new Error(j.message||'Something went wrong. Try again.'),{code:j.code});
}

/* everything the app shows comes in one request; what the phone saw last time is shown at once meanwhile */
const LISTS=['events','venues','races','approvals'];
const data=window.bbStore({call,key:'cap',change:()=>{if(!$('plan').hidden){usePlans();plannedList()}if(!$('rep').hidden){useReports();repPaint()}}});
const docs=p=>data.docs(p)||[];let synced=0;
async function sync(){synced=Date.now();await data.sync(LISTS);me=data.me||me}
const need=async()=>{if(!data.docs('events')||!data.docs('races'))await sync();else if(Date.now()-synced>15000)sync().catch(()=>{})};
const marks=window.bbMarks({call,key:'cap',email:()=>me?.email||load(EM)||'',warn:t=>window.bbToast('err',t),change:(n,off)=>{$('left').textContent=window.bbLeft(n,off);$('left').hidden=!n}});

/* ---------- sign in: email and 4-digit PIN (last 4 digits of the captain's mobile) must match the same club captain in the sheet. No code is sent. ---------- */
function showLogin(msg){
  stopCam();hidePop();cur=null;clubUi=null;$('clubHere').replaceChildren();PANELS.forEach(p=>{$(p).hidden=true});$('app').hidden=true;$('login').hidden=false;
  $('lEm').value=load(EM)||'';$('lPin').value='';$('lErr').textContent=msg||'';($('lEm').value?$('lPin'):$('lEm')).focus();
}
document.querySelector('#login form').addEventListener('submit',async e=>{
  e.preventDefault();$('lErr').textContent='';
  const email=$('lEm').value.trim().toLowerCase(),pin=$('lPin').value.trim();
  if(!/^\S+@\S+\.\S+$/.test(email)){$('lErr').textContent='Enter your email.';$('lEm').focus();return}
  if(!/^\d{4}$/.test(pin)){$('lErr').textContent='Enter your 4-digit PIN.';$('lPin').focus();return}
  $('lGo').disabled=true;$('lGo').textContent='Checking…';
  try{const r=await call('captainSignIn',{email,pin});token=r.token;save(TK,token);save(EM,email);data.use(token);me=r;$('login').hidden=true;start()}
  catch(x){$('lErr').textContent=x.message}
  finally{$('lGo').disabled=false;$('lGo').textContent='Sign in'}
});

/* ---------- today's race or session ---------- */
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const niceDay=()=>new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
const PANELS=['plan','club','rep'],panelOpen=()=>PANELS.some(p=>!$(p).hidden);
const stOf=s=>s==='pending'?['p','Pending approval']:s==='rejected'?['r','Not approved']:s==='cancelled'?['r','Cancelled']:['a','Approved'];
function badge(s){const b=document.createElement('span');b.className='bbSt '+stOf(s)[0];b.textContent=stOf(s)[1];return b}
function message(title,text,retry){
  if(panelOpen())return;$('more').hidden=retry!=='Check again';
  stopCam();$('ev').hidden=$('mark').hidden=true;$('msgBox').hidden=false;
  $('mTitle').textContent=title;$('mText').textContent=text||'';$('mTry').hidden=!retry;$('mTry').textContent=retry||'';
}
function pick(id){
  if(cur&&cur.id!==id){$('find').value='';$('hits').replaceChildren()}
  cur=events.find(e=>e.id===id)||null;if(cur)save(EV,cur.id);
  $('evWhat').textContent=`${cur.type==='race'?'Sunday race':'Session'} · ${niceDay()}`;
  $('evClub').textContent=cur.venue;$('evSt').replaceChildren(badge(cur.status));
}
function loadEvents(){
  const day=today();
  events=docs('events').map(d=>({...d.data,id:d.id})).filter(e=>e.date===day&&e.status!=='cancelled'&&e.status!=='rejected')
    .sort((a,b)=>String(a.venue).localeCompare(String(b.venue)));
  if(!events.length){cur=null;message('No race or session today','Attendance opens here on the day of your club’s race or session.','Check again');return}
  const mine=(me?.clubs||[]).map(c=>String(c).toLowerCase()),saved=load(EV);
  const want=events.find(e=>e.id===cur?.id)||events.find(e=>e.id===saved)||events.find(e=>mine.includes(String(e.venue).toLowerCase()))||events[0];
  const sel=$('evSel'),many=events.length>1;
  sel.replaceChildren(...events.map(e=>new Option(`${e.venue} · ${e.type==='race'?'Race':'Session'}`,e.id)));
  sel.hidden=!many;$('evClub').hidden=many;
  pick(want.id);sel.value=want.id;marks.open(want.id);
  if(panelOpen())return;$('msgBox').hidden=true;$('ev').hidden=$('mark').hidden=$('more').hidden=false;
}
$('evSel').addEventListener('change',e=>{pick(e.target.value);marks.open(e.target.value)});
async function start(){
  $('app').hidden=false;data.use(token);me=me||data.me;
  if(data.docs('events'))loadEvents();else if(!cur)message('Loading…');
  marks.show();
  try{await sync();loadEvents();marks.flush()}
  catch(x){if(token&&!cur)message('Can’t connect',x.message,'Try again')}
}
$('mTry').addEventListener('click',start);

/* ---------- plan activity ---------- */
let venues=[],planned=[],kindPicked=false,placeFor='';
const plusDays=n=>{const d=new Date();d.setDate(d.getDate()+n);const p=x=>String(x).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const slug=s=>s.toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-|-$/g,'').slice(0,40)||'venue';
const clubOf=()=>venues.find(v=>v.name===$('pClub').value);
const place=window.bbPlace({addr:$('pAddr'),gps:$('pGps'),out:$('pGpsOut'),call,area:()=>clubOf()?.area||''});
function kind(){const race=$('pType').value==='race';$('pCats').hidden=!race;$('pTopicL').hidden=race;$('pTopicOL').hidden=race||$('pTopic').value!=='__other'}
function kindFromDate(){const d=$('pDate').value;if(d&&!kindPicked)$('pType').value=new Date(d+'T12:00').getDay()===0?'race':'session';kind()}
function lastPlace(){const c=$('pClub').value;if(c===placeFor)return;placeFor=c;const v=clubOf(),e=v?.lat!=null?v:planned.find(x=>x.venue===c&&x.status!=='rejected'&&(x.address||x.lat!=null));place.set(e?.address,e?.lat,e?.lng);place.usual(v)}
$('pType').addEventListener('change',()=>{kindPicked=true;kind()});$('pTopic').addEventListener('change',kind);$('pDate').addEventListener('change',kindFromDate);$('pClub').addEventListener('change',lastPlace);
$('here').addEventListener('click',()=>window.bbPlace.here(place,$('pGpsOut')));
function showPanel(id){stopCam();$('ev').hidden=$('mark').hidden=$('msgBox').hidden=$('more').hidden=true;PANELS.forEach(p=>{$(p).hidden=p!==id});scrollTo(0,0)}
/* the club's coming activities: orange = pending, green = approved */
function plannedList(){
  const L=planned.filter(e=>e.date>=today()&&e.status!=='cancelled'&&e.status!=='rejected').reverse(),h=document.createElement('h2');h.textContent='Planned activities';
  $('plList').replaceChildren(...(L.length?[h,...L.map(e=>{const d=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');d.className='pl bbStrap '+stOf(e.status)[0];
    b.textContent=new Date(e.date+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'})+(e.time?', '+new Date('2000-01-01T'+e.time).toLocaleTimeString('en-IN',{hour:'numeric',minute:'2-digit'}):'');
    s.textContent=`${e.type==='race'?'Sunday race':'Session'} · ${e.venue}`;d.append(b,s,badge(e.status));return d})]:[]));
}
let clubUi=null;
$('toClub').addEventListener('click',()=>{showPanel('club');clubUi=clubUi||window.bbClub({root:$('clubHere'),call:(a,b)=>a==='list'&&data.docs(b.path)?Promise.resolve(data.docs(b.path)):call(a,b),me:async()=>me||(me=await call('me')),main:'main'});clubUi.open()});
function closePlan(){PANELS.forEach(p=>{$(p).hidden=true});cur=null;$('msgBox').hidden=false;message('Loading…');start()}
document.querySelectorAll('.back').forEach(b=>b.addEventListener('click',closePlan));
function usePlans(){const mine=(me?.clubs||[]).map(c=>String(c).toLowerCase());
  venues=docs('venues').map(v=>v.data).filter(v=>!mine.length||mine.includes(String(v.name).toLowerCase())).sort((a,b)=>a.area.localeCompare(b.area)||a.name.localeCompare(b.name));
  planned=docs('events').map(e=>({...e.data,id:e.id})).sort((a,b)=>String(b.date).localeCompare(String(a.date)))}
$('toPlan').addEventListener('click',async()=>{
  try{
    await need();usePlans();
    document.querySelector('#plan form').reset();kindPicked=false;placeFor='';$('pErr').textContent='';
    $('pClub').replaceChildren(...venues.map(v=>new Option(venues.length>1?`${v.name} · ${v.area}`:v.name,v.name)));
    $('pDate').value=$('pDate').min=today();$('pDate').max=plusDays(60);kindFromDate();lastPlace();
    plannedList();showPanel('plan');
  }catch(x){if(token)pop('err','Can’t open',null,x.message)}
});
document.querySelector('#plan form').addEventListener('input',()=>{$('pErr').textContent=''});
document.querySelector('#plan form').addEventListener('submit',async e=>{
  e.preventDefault();const bad=t=>{$('pErr').textContent=t};bad('');
  const c=clubOf(),date=$('pDate').value,type=$('pType').value,race=type==='race',raw=$('pGps').value.trim(),g=window.bbPlace.gps(raw);
  const categories=race?[...$('pCats').querySelectorAll('input:checked')].map(i=>i.value):[],topic=race?'':$('pTopic').value==='__other'?$('pTopicO').value.trim():$('pTopic').value;
  if(!c)return bad('Pick a club.');
  if(!date||date<today()||date>plusDays(60))return bad('Pick a date from today up to 60 days ahead.');
  if(race&&!categories.length)return bad('Tick at least one race category.');
  if(!race&&!topic)return bad('Say what the session will be.');
  if(raw&&!g)return bad('The GPS location isn’t readable. Use numbers like 28.47, 77.53, or clear it.');
  const id=`${date}-${type}-${slug(c.name)}`,path='events/'+id;$('pGo').disabled=true;$('pGo').textContent='Saving…';
  try{
    usePlans();const old=planned.find(e=>e.id===id);
    if(old){bad(['cancelled','rejected'].includes(old.status)?`This ${race?'race':'session'} was ${old.status}. Ask an admin to open it again.`:`This ${race?'race':'session'} is already planned. To change it, use Team Hub.`);return}
    await data.save('set',{path,data:{date,type,venue:c.name,area:c.area,time:$('pTime').value,categories,topic,address:$('pAddr').value.trim(),lat:g?.lat??null,lng:g?.lng??null,keepPlace:place.keep}},LISTS);
    closePlan();pop('ok',race?'Race planned':'Session planned',c.name,new Date(date+'T12:00').toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'})+(me?.admin?'':'. An admin will approve it.'));
  }catch(x){if(token)bad(x.message)}
  finally{$('pGo').disabled=false;$('pGo').textContent='Save activity'}
});

/* ---------- submit report: Sunday race or session ---------- */
const RTYPES=['Fun Run','Mini Race','Activities','BB Event'],TOPICS=['Running practice','Fitness and games','Health and hygiene talk','Life skills talk','Sports day practice'],OTHER='Other (type it)';
const WORDS={race:['All good','Great energy','Low turnout','Rain affected','New club launch','Parents joined in'],session:['All good','Great energy','Low turnout','Rain affected','New kids joined','Parents joined in']};
const repKind=x=>x.kind||(/-session-/.test(x.eventId||'')?'session':'race'),rid=e=>e.id+'_'+slug(e.venue);
let R={kind:'race',type:RTYPES[0],topic:'',words:'All good',evs:[],sent:new Map(),appr:new Map(),venues:[],n:null,ev:null},rseq=0;
const num=i=>Math.max(0,Math.min(500,parseInt($(i).value)||0));
function seg(id,list,cur){$(id).replaceChildren(...list.map(v=>{const b=document.createElement('button');b.type='button';b.textContent=v;b.dataset.v=v;b.setAttribute('aria-pressed',v===cur);return b}))}
function repLine(d,text,status){const c=document.createElement('div'),b=document.createElement('b'),s=document.createElement('span');c.className='pl bbStrap '+stOf(status)[0];b.textContent=d;s.textContent=text;c.append(b,s,badge(status));return c}
const shortDay=d=>new Date(d+'T12:00').toLocaleDateString('en-IN',{weekday:'short',day:'numeric',month:'short'});
function repTotals(){const n=R.n,nb=num('rNB'),ng=num('rNG');
  $('rNums').replaceChildren(...[['Kids','total'],['Boys','boys'],['Girls','girls'],['Leaders','leaders']].map(([l,k])=>{const d=document.createElement('div'),b=document.createElement('b');b.textContent=n?n[k]:'…';d.append(b,l);return d}));
  $('rUnset').textContent=n?.unset?`${n.unset} of these kids have no gender saved, so they count only in the total.`:'';$('rTot').textContent=n?`Total kids: ${n.total} + ${nb+ng} = ${n.total+nb+ng}`:''}
async function repCounts(){const k=++rseq;R.n=null;repTotals();if(!R.ev)return;try{if(marks.left)await marks.flush();const n=await call('raceCounts',{eventId:R.ev.id});if(k===rseq){R.n=n;repTotals()}}catch(x){if(k===rseq)$('rErr').textContent=x.message}}
function repPick(id){const L=R.evs.filter(e=>(e.type==='session'?'session':'race')===R.kind);R.ev=L.find(e=>e.id===id)||L.find(e=>!R.sent.has(rid(e)))||L[0]||null;
  $('rEv').replaceChildren(...L.map(e=>new Option(`${shortDay(e.date)} · ${e.venue}${R.sent.has(rid(e))?' · report sent':''}`,e.id)));if(R.ev)$('rEv').value=R.ev.id;
  const ses=R.kind==='session';R.topic=ses?R.ev?.topic||'':'';$('rNB').value=$('rNG').value='';$('rErr').textContent='';
  $('rBody').hidden=!R.ev;$('rNone').hidden=!!R.ev;$('rNone').textContent=`There is no ${ses?'session':'Sunday race'} of your club to report from the last 30 days. Plan it in Plan activity first.`;
  const caps=String(R.venues.find(v=>v.name===R.ev?.venue)?.captain||'').split(/\s*,\s*/).filter(Boolean);$('rOwner').replaceChildren(...caps.map(c=>new Option(c,c)));
  repPaint();repCounts()}
function repPaint(){const ses=R.kind==='session',other=ses&&!!R.topic&&!TOPICS.includes(R.topic);
  $('rKind').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.v===R.kind));$('rEvT').textContent=ses?'Your session':'Your race';
  $('rRace').hidden=$('rWinL').hidden=ses;$('rSes').hidden=!ses;seg('rType',RTYPES,R.type);seg('rTopic',[...TOPICS,OTHER],other?OTHER:R.topic);
  $('rTopicOL').hidden=!other;if(other)$('rTopicO').value=R.topic===OTHER?'':R.topic;if(!WORDS[R.kind].includes(R.words))R.words='All good';seg('rWords',WORDS[R.kind],R.words);
  const L=[...R.sent.values()].filter(x=>repKind(x)===R.kind).sort((a,b)=>b.date.localeCompare(a.date)).slice(0,10),h=document.createElement('h2');h.textContent=ses?'Session reports':'Sunday race reports';
  $('rList').replaceChildren(...(L.length?[h,...L.map(x=>repLine(`${shortDay(x.date)} · ${x.club}`,`${ses?x.topic||'Session':x.type} · ${x.total} kids · ${x.leaders} leaders`,R.appr.get(x.id)?.status||'pending'))]:[]))}
function useReports(){const from=plusDays(-30);
  R.venues=docs('venues').map(v=>v.data);R.sent=new Map(docs('races').map(x=>[x.id,{...x.data,id:x.id}]));R.appr=new Map(docs('approvals').map(x=>[x.id,x.data]));
  R.evs=docs('events').map(e=>({...e.data,id:e.id})).filter(e=>e.date<=today()&&e.date>=from&&e.status!=='cancelled'&&e.status!=='rejected').sort((a,b)=>b.date.localeCompare(a.date))}
$('toRep').addEventListener('click',async()=>{try{await need();useReports();const f=R.evs.find(e=>!R.sent.has(rid(e)))||R.evs[0];R.kind=f?.type==='session'?'session':'race';showPanel('rep');repPick(f?.id)}catch(x){if(token)pop('err','Can’t open',null,x.message)}});
const onSeg=(id,f)=>$(id).addEventListener('click',e=>{const b=e.target.closest('button');if(b){$('rErr').textContent='';f(b.dataset.v)}});
onSeg('rKind',v=>{if(v!==R.kind){R.kind=v;repPick()}});onSeg('rType',v=>{R.type=v;repPaint()});onSeg('rWords',v=>{R.words=v;repPaint()});onSeg('rTopic',v=>{R.topic=v;repPaint();if(v===OTHER)$('rTopicO').focus()});
$('rTopicO').addEventListener('input',()=>{R.topic=$('rTopicO').value.trim()||OTHER});$('rEv').addEventListener('change',()=>repPick($('rEv').value));['rNB','rNG'].forEach(i=>$(i).addEventListener('input',repTotals));
$('rGo').addEventListener('click',async()=>{const er=$('rErr'),ses=R.kind==='session',e=R.ev;er.textContent='';if(!e)return;
  if(ses&&(!R.topic||R.topic===OTHER)){er.textContent='Say what the session was.';return}
  const id=rid(e);if(R.appr.get(id)?.status==='approved'){er.textContent='This report is already approved.';return}
  if(R.n&&!R.n.total&&!num('rNB')&&!num('rNG')){er.textContent='Nobody is checked in yet. Scan the cards, or type the kids without a QR card.';return}
  if(marks.left)await marks.flush();if(marks.left){er.textContent=`${marks.left} check-ins are still on this phone. Connect to the internet first, then send the report.`;return}
  try{await data.save('set',{path:'races/'+id,data:{eventId:e.id,type:ses?'Session':R.type,topic:ses?R.topic:'',owner:$('rOwner').value,newBoys:num('rNB'),newGirls:num('rNG'),winners:ses?0:num('rWin'),words:R.words}},LISTS);
    pop('ok',ses?'Session report sent':'Race report sent',e.venue,'An admin will approve it.');useReports();repPick(e.id)}
  catch(x){if(token)er.textContent=x.message}});

/* ---------- marking ---------- */
let audio=null,popT=0;
const ICON={ok:'M4 12.5l5.5 5.5L20 7',warn:'M12 5v9M12 18.5v.01',err:'M6 6l12 12M18 6L6 18',busy:'M6 12h.01M12 12h.01M18 12h.01'};
function beep(kind){try{
  audio=audio||new (window.AudioContext||window.webkitAudioContext)();audio.resume?.();const t=audio.currentTime;
  (kind==='ok'?[[880,0],[1320,.12]]:kind==='warn'?[[660,0]]:[[220,0],[180,.18]]).forEach(([f,d])=>{
    const o=audio.createOscillator(),g=audio.createGain();o.frequency.value=f;g.gain.setValueAtTime(.25,t+d);g.gain.exponentialRampToValueAtTime(.001,t+d+.16);
    o.connect(g).connect(audio.destination);o.start(t+d);o.stop(t+d+.17)});
}catch{}}
function hidePop(){clearTimeout(popT);$('pop').hidden=true}
function pop(kind,title,name,sub){
  clearTimeout(popT);const p=$('pop');p.className=kind;p.hidden=false;
  $('pIcon').setAttribute('d',ICON[kind]);$('pTitle').textContent=title;$('pName').textContent=name||'';$('pSub').textContent=sub||'';
  if(kind==='busy')return;
  beep(kind);try{navigator.vibrate?.(kind==='ok'?120:kind==='warn'?[60,60,60]:[200,80,200])}catch{}
  popT=setTimeout(hidePop,kind==='ok'?1100:kind==='warn'?2200:4000);
}
$('pop').addEventListener('click',()=>{if(!busy)hidePop()});
const cardId=raw=>String(raw||'').trim().replace(/^BB:/i,'').toUpperCase().replace(/\s+/g,'');
async function mark(id,how,name){
  if(busy||!cur)return;
  if(cur.date!==today()){cur=null;start();return}
  const ev=cur.id;if(!marks.ready(ev)){busy=true;pop('busy','Saving…',name||id)}
  try{
    const r=await marks.mark(ev,id,how),n=name||r.name||id;
    r.already?pop('warn','Already marked',n):pop('ok','Present',n,r.later?'Saved on this phone. It will be sent when the internet is back.':'');
    return true;
  }catch(x){if(token)pop('err','Not marked',name||id,x.message)}
  finally{busy=false}
}

/* ---------- camera ---------- */
let stream=null,loopT=0,det=null,lastId='',lastAt=0;
const cv=document.createElement('canvas'),cx=cv.getContext('2d',{willReadFrequently:true});
function camError(t){$('camErr').hidden=!t;$('camErr').textContent=t||''}
function stopCam(){
  clearTimeout(loopT);if(stream)stream.getTracks().forEach(t=>t.stop());stream=null;$('vid').srcObject=null;
  $('cam').hidden=true;$('scan').hidden=false;
}
$('scan').addEventListener('click',async()=>{
  camError();$('scan').disabled=true;
  try{
    if(!navigator.mediaDevices?.getUserMedia)throw 0;
    stream=await navigator.mediaDevices.getUserMedia({video:{facingMode:{ideal:'environment'},width:{ideal:1280},height:{ideal:1280}},audio:false});
    try{if('BarcodeDetector' in window&&(await BarcodeDetector.getSupportedFormats()).includes('qr_code'))det=new BarcodeDetector({formats:['qr_code']})}catch{det=null}
    lastId='';$('vid').srcObject=stream;$('cam').hidden=false;$('scan').hidden=true;
    try{await $('vid').play()}catch{}
    loop();
  }catch(x){stopCam();camError(x?.name==='NotAllowedError'?'The camera is blocked. Allow the camera for this app in your phone settings, or search by name below.':'The camera didn’t open. Search by name below.')}
  finally{$('scan').disabled=false}
});
$('stop').addEventListener('click',stopCam);
async function loop(){
  if(!stream)return;const v=$('vid');let raw=null;
  try{if(v.readyState>=2&&!busy&&($('pop').hidden||$('pop').className==='ok')){
    if(det)raw=(await det.detect(v))[0]?.rawValue;
    if(!raw&&window.jsQR){
      const w=v.videoWidth,h=v.videoHeight,sq=Math.min(w,h),n=Math.min(640,sq);cv.width=cv.height=n;
      cx.drawImage(v,(w-sq)/2,(h-sq)/2,sq,sq,0,0,n,n);raw=jsQR(cx.getImageData(0,0,n,n).data,n,n,{inversionAttempts:'dontInvert'})?.data;
    }}}catch{}
  if(raw&&stream){
    const id=cardId(raw),now=Date.now();
    if(id!==lastId||now-lastAt>4000){
      if(/^[A-Z0-9]+-[KV]-\d+$/.test(id))await mark(id,'qr');else pop('err','Not a Bhagta Bharat card');
      lastId=id;lastAt=Date.now();
    }}
  loopT=setTimeout(loop,120);
}

/* ---------- search ---------- */
let findT=0;
function row(p){
  const d=document.createElement('div'),s=document.createElement('span'),b=document.createElement('b'),c=document.createElement('span');
  d.className='hit';b.textContent=p.name;c.textContent=p.club;s.append(b,c);
  const done=()=>{const e=document.createElement('em');e.textContent='Present';return e};
  if(p.checkedIn){d.append(s,done());return d}
  const a=document.createElement('button');a.type='button';a.className='main';a.textContent='Mark present';
  a.addEventListener('click',async()=>{if(await mark(p.id,'manual',p.name))a.replaceWith(done())});
  d.append(s,a);return d;
}
function note(t){const p=document.createElement('p');p.className='note';p.textContent=t;$('hits').replaceChildren(p)}
$('find').addEventListener('input',()=>{
  clearTimeout(findT);const q=$('find').value.trim();if(q.length<2){$('hits').replaceChildren();return}
  const here=cur&&marks.find(cur.id,q);if(here){here.length?$('hits').replaceChildren(...here.map(row)):note('No one found with that name.');return}
  findT=setTimeout(async()=>{
    try{const l=await call('find',{q,eventId:cur?.id||''});if($('find').value.trim()!==q)return;
      l.length?$('hits').replaceChildren(...l.map(row)):note('No one found with that name.')}
    catch(x){if($('find').value.trim()===q)note(x.message)}
  },350);
});
$('find').addEventListener('focus',stopCam);

document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam();else if(token&&!busy&&!$('app').hidden&&!panelOpen())start()});
if('serviceWorker' in navigator&&!window.BB_PREVIEW)navigator.serviceWorker.register('sw.js').catch(()=>{});
token?start():showLogin();
}
