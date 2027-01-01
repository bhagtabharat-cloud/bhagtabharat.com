/* Bhagta Bharat QR app: club captains sign in with email + 4-digit PIN, admins with an emailed code; data in the Drive sheet via Apps Script.
   Provides the same small API the app used on Claude (db, user, downloads). */
(function(){
const API=window.BB_API,TK='bb_qr_token',EM='bb_qr_email';
let token=localStorage.getItem(TK),meInfo=null,signedIn=null,waiting=null;
const QUIET={sync:1,checkMany:1,roster:1,me:1,listMany:1,allUpcoming:1,find:1,geocode:1};   // background loading: no spinner on the last tapped button
const OPEN={requestCode:1,verifyCode:1,captainSignIn:1};   // the only calls that work before signing in
async function call(action,body){
  if(!API||/PASTE_/.test(API))throw Object.assign(new Error('The app isn’t connected to the Drive sheet yet.'),{code:'not_set_up'});
  // Anything else waits for the sign-in, so a late "please sign in" reply can't wipe what someone is typing.
  if(!token&&!OPEN[action]){if(meInfo)throw Object.assign(new Error('Please sign in again.'),{code:'signed_out'});await ensureMe()}
  const used=token,done=QUIET[action]?null:window.bbBusy?.();
  try{
  let j;try{const r=await fetch(API,{method:'POST',headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({action,token,...body}),redirect:'follow'});j=await r.json()}
  catch{throw Object.assign(new Error('No connection. Check your internet and try again.'),{code:'offline'})}
  if(!j.ok){if((j.code==='signed_out'||j.code==='blocked')&&used&&used===token){localStorage.removeItem(TK);token=null;store.clear();showLogin(j.code==='blocked'?j.message:'You were signed out. Please sign in again.')}
    throw Object.assign(new Error(j.message||j.code),{code:j.code})}
  return j.result}finally{done?.()}}
window.bbCall=call;
/* Every list the page needs comes in one request. What this browser saw last time is shown at once meanwhile. */
const FIRST=['events','venues','races','approvals','people','upcoming'];
const store=window.bbStore({call,key:'hub',change:paths=>paths.forEach(p=>(subs.get(p)||[]).forEach(f=>f.ok(snap(store.docs(p)))))});
window.bbData=store;let synced=0;
async function sync(paths){paths=paths||[...new Set([...FIRST,...subs.keys()])];synced=Date.now();await store.sync(paths);const m=store.me;
  if(meInfo&&m&&(m.admin!==meInfo.admin||JSON.stringify(m.clubs||[])!==JSON.stringify(meInfo.clubs||[])))location.reload()}      // the person's role or clubs changed in the sheet
window.bbSync=sync;

/* ---------- sign-in screen ---------- */
const css=`#bbLogin{position:fixed;inset:0;z-index:999;background:var(--bg,#fff);display:flex;align-items:center;justify-content:center;padding:20px}
#bbLogin .box{max-width:380px;width:100%;display:grid;gap:12px}#bbLogin h2{margin:0;font:700 30px/1.1 'Barlow Condensed',system-ui,sans-serif}
#bbLogin input{font-size:18px;padding:12px;border:1px solid #bbb;border-radius:10px;width:100%;box-sizing:border-box}
#bbLogin button{min-height:48px;border:0;border-radius:10px;background:var(--saf,#f29d1f);color:#1b1300;font-weight:700;font-size:17px;cursor:pointer}
#bbLogin button.ln{background:none;color:inherit;text-decoration:underline;font-weight:500;min-height:36px}
#bbLogin .err{color:#b3261e;font-weight:600;min-height:1.2em;margin:0}#bbLogin p{margin:0}
#bbWho{font-size:13px;text-align:center;margin:8px 0}#bbWho button{background:none;border:0;text-decoration:underline;color:inherit;cursor:pointer;font-size:13px}`;
function el(h){const d=document.createElement('div');d.innerHTML=h;return d.firstElementChild}
function showLogin(msg){
  let w=document.getElementById('bbLogin');if(w)w.remove();
  if(!document.getElementById('bbCss')){const s=document.createElement('style');s.id='bbCss';s.textContent=css;document.head.appendChild(s)}
  w=el(`<div id="bbLogin" role="dialog" aria-modal="true" aria-labelledby="bbLt"><form class="box" novalidate>
    <img src="logo.png" alt="Bhagta Bharat" style="display:block;height:64px;margin:0 auto 10px">
    <h2 id="bbLt" style="text-align:center">Team Hub</h2>
    <p style="text-align:center;margin-top:0"><b>For Bhagta Bharat admins and club captains only.</b></p>
    <p id="bbInfo"></p>
    <label>Email<input id="bbEm" type="email" autocomplete="email" inputmode="email" required></label>
    <div id="bbPinRow"><label>4-digit PIN<input id="bbPin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="current-password" maxlength="4"></label></div>
    <div id="bbCodeRow" hidden><label>Code from the email<input id="bbCode" inputmode="numeric" autocomplete="one-time-code" maxlength="6"></label></div>
    <button id="bbGo" type="submit">Sign in</button>
    <button id="bbBack" type="button" class="ln">Admin sign in</button>
    <p class="err" id="bbErr" role="alert">${msg||''}</p></form></div>`);
  document.body.appendChild(w);
  const q=i=>w.querySelector(i),em=q('#bbEm'),pin=q('#bbPin'),cd=q('#bbCode'),go=q('#bbGo'),er=q('#bbErr'),back=q('#bbBack');
  /* pin = club captain (no email is sent), email = admin asks for a code, code = admin types the code */
  let stage='pin';
  const set=s=>{stage=s;q('#bbPinRow').hidden=s!=='pin';q('#bbCodeRow').hidden=s!=='code';em.disabled=s==='code';
    go.textContent=s==='email'?'Send me a code':'Sign in';back.textContent=s==='pin'?'Admin sign in':'Club captain sign in';
    q('#bbInfo').textContent=s==='pin'?'Club captains: enter your email and PIN.':s==='email'?'Admins: enter your email and we’ll send you a 6-digit code.':'We sent a code to '+em.value.trim()+'. It can take a minute, and may land in spam.';
    (s==='code'?cd:s==='pin'&&em.value?pin:em).focus()};
  em.value=localStorage.getItem(EM)||'';set('pin');
  back.onclick=()=>{er.textContent='';pin.value='';cd.value='';set(stage==='pin'?'email':'pin')};
  w.querySelector('form').onsubmit=async e=>{e.preventDefault();er.textContent='';const v=em.value.trim();
    if(!v){er.textContent='Please enter your email.';return}
    if(stage==='pin'&&!/^\d{4}$/.test(pin.value.trim())){er.textContent='Please enter your 4-digit PIN.';return}
    go.disabled=true;
    try{if(stage==='email'){await call('requestCode',{email:v});localStorage.setItem(EM,v.toLowerCase());set('code')}
      else{const r=stage==='pin'?await call('captainSignIn',{email:v.toLowerCase(),pin:pin.value.trim()}):await call('verifyCode',{email:v,code:cd.value.trim()});
        localStorage.setItem(EM,v.toLowerCase());token=r.token;localStorage.setItem(TK,token);store.use(token);meInfo={email:r.email,admin:r.admin,clubs:r.clubs||[]};w.remove();
        if(signedIn){signedIn();signedIn=null}else location.reload()}}
    catch(x){er.textContent=x.message}finally{go.disabled=false}}}
async function ensureMe(){
  if(meInfo)return meInfo;
  if(token){store.use(token);if(store.me)return meInfo=store.me;try{await sync();return meInfo=store.me}catch(x){if(x.code!=='signed_out'&&x.code!=='blocked')throw x}}
  waiting=waiting||new Promise(r=>{signedIn=()=>{waiting=null;r()};if(!document.getElementById('bbLogin'))showLogin()});
  await waiting;
  return meInfo}
function whoLine(){const main=document.querySelector('main');if(!main||document.getElementById('bbWho'))return;
  const p=el(`<p id="bbWho" class="mute">Signed in as <b></b>${meInfo.admin?' (admin)':' (club captain'+(meInfo.clubs&&meInfo.clubs.length?': '+meInfo.clubs.map(c=>c.replace(/[<>&]/g,'')).join(', '):'')+')'} · <button type="button">Sign out</button></p>`);p.querySelector('b').textContent=meInfo.email;
  p.querySelector('button').onclick=async()=>{try{await call('signOut',{})}catch{}localStorage.removeItem(TK);store.clear();location.reload()};main.appendChild(p)}

/* ---------- db: same calls the app already makes ---------- */
const subs=new Map();let pollT=null,first=null;
const snap=docs=>({docs:docs.map(d=>({id:d.id,exists:true,data:()=>d.data})),metadata:{fromCache:false},size:docs.length,empty:!docs.length});
const fail=(paths,x)=>paths.flatMap(p=>subs.get(p)||[]).forEach(f=>f.err&&f.err(x));
function schedule(){clearTimeout(pollT);pollT=setTimeout(async()=>{if(!document.hidden)await sync().catch(()=>{});schedule()},meInfo?.admin?30000:60000)}
const fresh=()=>[...new Set([...FIRST,...subs.keys()])];
const db={
  collection:path=>({
    onSnapshot(ok,err){if(!subs.has(path))subs.set(path,[]);const f={ok,err};subs.get(path).push(f);schedule();
      const had=store.docs(path);if(had)Promise.resolve().then(()=>ok(snap(had)));
      if(!had||Date.now()-synced>3000){first=first||setTimeout(()=>{first=null;const P=fresh();sync(P).catch(x=>fail(P.filter(p=>!store.docs(p)),x))},0)}
      return()=>{const a=subs.get(path)||[];a.splice(a.indexOf(f),1);if(!a.length)subs.delete(path)}},
    async get(){await store.sync([path]);return snap(store.docs(path)||[])}}),
  doc:path=>({
    async get(){const r=await call('get',{path});return{id:r.id,exists:r.exists,data:()=>r.data}},
    async set(data){await store.save('set',{path,data},fresh())},
    async update(data){await store.save('update',{path,data},fresh())},
    async delete(){await store.save('delete',{path},fresh())}})};
document.addEventListener('visibilitychange',()=>{if(!document.hidden&&meInfo&&Date.now()-synced>10000)sync().catch(()=>{})});

const user={id:async()=>(await ensureMe()).email,canEdit:async()=>(await ensureMe()).admin,clubs:async()=>(await ensureMe()).clubs||[]};
const downloads={async save({filename,data}){const u=URL.createObjectURL(data),a=document.createElement('a');a.href=u;a.download=filename;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000)}};

window.claude={async use(name){
  if(name==='db'){await ensureMe();whoLine();return db}
  if(name==='user'){await ensureMe();return user}
  if(name==='downloads')return downloads;
  return null}};
})();
