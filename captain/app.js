/* Bhagta Bharat captain app: sign in and mark attendance, nothing else.
   Uses the same Apps Script service as Team Hub (/app/), so every check-in lands in the
   same Google Sheet. Team Hub uses the same email and PIN, but each keeps its own sign-in. */
{
const $=i=>document.getElementById(i);
const TK='bb_cap_token',EM='bb_cap_email',EV='bb_cap_ev';
const load=k=>{try{return localStorage.getItem(k)}catch{return null}};
const save=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,v)}catch{}};
let token=load(TK),me=null,events=[],cur=null,busy=false;

/* ---------- server ---------- */
async function call(action,body={}){
  let j;
  try{
    const r=await fetch(window.BB_API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...body}),redirect:'follow'});
    j=await r.json();
  }catch{throw Object.assign(new Error('No connection. Check your internet and try again.'),{code:'offline'})}
  if(j.ok)return j.result;
  if(j.code==='signed_out'||j.code==='blocked'){save(TK,null);token=null;me=null;showLogin(j.code==='blocked'?j.message:'Please sign in again.')}
  throw Object.assign(new Error(j.message||'Something went wrong. Try again.'),{code:j.code});
}

/* ---------- sign in: email and 4-digit PIN (last 4 digits of the captain's mobile) must match the same club captain in the sheet. No code is sent. ---------- */
function showLogin(msg){
  stopCam();hidePop();cur=null;$('app').hidden=true;$('login').hidden=false;
  $('lEm').value=load(EM)||'';$('lPin').value='';$('lErr').textContent=msg||'';($('lEm').value?$('lPin'):$('lEm')).focus();
}
document.querySelector('#login form').addEventListener('submit',async e=>{
  e.preventDefault();$('lErr').textContent='';
  const email=$('lEm').value.trim().toLowerCase(),pin=$('lPin').value.trim();
  if(!/^\S+@\S+\.\S+$/.test(email)){$('lErr').textContent='Enter your email.';$('lEm').focus();return}
  if(!/^\d{4}$/.test(pin)){$('lErr').textContent='Enter your 4-digit PIN.';$('lPin').focus();return}
  $('lGo').disabled=true;$('lGo').textContent='Checking…';
  try{const r=await call('captainSignIn',{email,pin});token=r.token;save(TK,token);save(EM,email);me=r;$('login').hidden=true;start()}
  catch(x){$('lErr').textContent=x.message}
  finally{$('lGo').disabled=false;$('lGo').textContent='Sign in'}
});

/* ---------- today's race or session ---------- */
const today=()=>{const d=new Date(),p=n=>String(n).padStart(2,'0');return `${d.getFullYear()}-${p(d.getMonth()+1)}-${p(d.getDate())}`};
const niceDay=()=>new Date().toLocaleDateString('en-IN',{weekday:'long',day:'numeric',month:'long'});
function message(title,text,retry){
  stopCam();$('ev').hidden=$('mark').hidden=true;$('msgBox').hidden=false;
  $('mTitle').textContent=title;$('mText').textContent=text||'';$('mTry').hidden=!retry;$('mTry').textContent=retry||'';
}
function pick(id){
  if(cur&&cur.id!==id){$('find').value='';$('hits').replaceChildren()}
  cur=events.find(e=>e.id===id)||null;if(cur)save(EV,cur.id);
  $('evWhat').textContent=`${cur.type==='race'?'Sunday race':'Session'} · ${niceDay()}`;
  $('evClub').textContent=cur.venue;
}
async function loadEvents(){
  const day=today(),list=await call('list',{path:'events'});
  events=list.map(d=>({...d.data,id:d.id})).filter(e=>e.date===day&&e.status!=='cancelled'&&e.status!=='rejected')
    .sort((a,b)=>String(a.venue).localeCompare(String(b.venue)));
  if(!events.length){cur=null;message('No race or session today','Attendance opens here on the day of your club’s race or session.','Check again');return}
  const mine=(me?.clubs||[]).map(c=>String(c).toLowerCase()),saved=load(EV);
  const want=events.find(e=>e.id===cur?.id)||events.find(e=>e.id===saved)||events.find(e=>mine.includes(String(e.venue).toLowerCase()))||events[0];
  const sel=$('evSel'),many=events.length>1;
  sel.replaceChildren(...events.map(e=>new Option(`${e.venue} · ${e.type==='race'?'Race':'Session'}`,e.id)));
  sel.hidden=!many;$('evClub').hidden=many;
  pick(want.id);sel.value=want.id;
  $('msgBox').hidden=true;$('ev').hidden=$('mark').hidden=false;
}
$('evSel').addEventListener('change',e=>pick(e.target.value));
async function start(){
  $('app').hidden=false;if(!cur)message('Loading…');
  try{if(!me)me=await call('me');await loadEvents()}
  catch(x){if(token&&!cur)message('Can’t connect',x.message,'Try again')}
}
$('mTry').addEventListener('click',start);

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
  popT=setTimeout(hidePop,kind==='ok'?1500:kind==='warn'?2200:4000);
}
$('pop').addEventListener('click',()=>{if(!busy)hidePop()});
const cardId=raw=>String(raw||'').trim().replace(/^BB:/i,'').toUpperCase().replace(/\s+/g,'');
async function mark(id,how,name){
  if(busy||!cur)return;
  if(cur.date!==today()){cur=null;start();return}
  busy=true;pop('busy','Saving…',name||id);
  try{
    const r=await call('checkIn',{eventId:cur.id,personId:id,how});
    if(!name){try{name=(await call('find',{q:r.id||id,eventId:cur.id})).find(x=>x.id===(r.id||id))?.name}catch{}}
    r.already?pop('warn','Already marked',name||id):pop('ok','Present',name||id);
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
  try{if(v.readyState>=2&&!busy&&$('pop').hidden){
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
  findT=setTimeout(async()=>{
    try{const l=await call('find',{q,eventId:cur?.id||''});if($('find').value.trim()!==q)return;
      l.length?$('hits').replaceChildren(...l.map(row)):note('No one found with that name.')}
    catch(x){if($('find').value.trim()===q)note(x.message)}
  },350);
});
$('find').addEventListener('focus',stopCam);

document.addEventListener('visibilitychange',()=>{if(document.hidden)stopCam();else if(token&&!busy&&!$('app').hidden)start()});
if('serviceWorker' in navigator&&!window.BB_PREVIEW)navigator.serviceWorker.register('sw.js').catch(()=>{});
token?start():showLogin();
}
