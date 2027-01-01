/* Shared by Team Hub and the captain app. Two things that make both quick:
   bbStore: opens with the last list this phone saw, then asks the sheet once for everything, and after that only for what changed.
   bbMarks: a scan is shown as present at once and sent in the background, in small groups. Without internet it waits on the phone and is sent later. */
{
const read=k=>{try{return JSON.parse(localStorage.getItem(k))}catch{return null}},write=(k,v)=>{try{v==null?localStorage.removeItem(k):localStorage.setItem(k,JSON.stringify(v));return true}catch{return false}};
/* Names and phone numbers of kids are never kept on the phone, only plans, clubs and report totals. */
const KEEP=/^(events|venues|races|approvals|upcoming)$/;
window.bbStore=({call,key,change})=>{
  const K='bb_fast_'+key;let who=null,me=null,data={},seq=0,done={},old=false;
  const keep=()=>{const d={};for(const p in data)if(KEEP.test(p))d[p]=data[p];write(K,{who,me,d})};
  const apply=(n,r)=>{const hit=[];if(r.me)me=r.me;for(const p in r.data||{}){if((done[p]||0)>n)continue;done[p]=n;const x=r.data[p];if(x.same||(data[p]&&data[p].h===x.h))continue;data[p]={h:x.h,docs:x.docs};hit.push(p)}keep();if(hit.length)change?.(hit);return hit};
  const have=paths=>Object.fromEntries(paths.filter(p=>data[p]).map(p=>[p,data[p].h]));
  async function older(paths){                                  // the sheet still has the script from before 1 Jan 2027
    const L=paths.filter(p=>p!=='upcoming'),m=me||await call('me',{}),r=await call('listMany',{paths:L}),out={};
    for(const p of L)out[p]={h:JSON.stringify(r[p]||[]),docs:r[p]||[]};
    if(paths.includes('upcoming'))out.upcoming=await call('allUpcoming',{}).then(a=>({h:JSON.stringify(a),docs:a.map((x,i)=>({id:String(i),data:x}))}));
    return{me:m,data:out}}
  const S={
    use(token){const t=String(token||'').slice(-8),c=read(K);if(who===t)return;who=t;me=null;data={};done={};if(c&&c.who===t&&c.me){me=c.me;data=c.d||{}}},
    clear(){who=null;me=null;data={};done={};write(K,null)},
    get me(){return me},
    docs:p=>data[p]?data[p].docs:null,
    async sync(paths){const n=++seq,w=who;let r;
      try{r=old?await older(paths):await call('sync',{paths,have:have(paths)})}catch(x){if(x.code!=='bad_action')throw x;old=true;r=await older(paths)}
      return w===who?apply(n,r):[]},
    /* saves something and brings the fresh lists back in the same request */
    async save(action,body,paths){const n=++seq,w=who,r=await call(action,{...body,paths,have:have(paths)});if(w===who&&r&&r.data)apply(n,r);else S.sync(paths).catch(()=>{});return r}};
  return S};

const LOST=/^(not_found|cancelled|rejected|not_open|forbidden)$/;
window.bbMarks=({call,key,email,warn,change})=>{
  const K=()=>`bb_marks_${key}_${email()}`;let mem=[],ros=null,sending=null,t=0,wait=0,off=false,old=false;
  const all=()=>email()?read(K())||mem:[],put=l=>{mem=write(K(),l.length?l:null)?[]:l;change?.(l.length,off)};
  const M={
    get left(){return all().length},get offline(){return off||navigator.onLine===false},
    pending:ev=>all().filter(x=>x.ev===ev),
    /* who belongs to this club and who is already in, so the phone can answer by itself */
    async open(ev,again){if(!ev||(!again&&ros?.ev===ev&&Date.now()-ros.at<60000))return;
      try{const r=await call('roster',{eventId:ev});ros={ev,at:Date.now(),people:new Map(r.people.map(p=>[p[0],{id:p[0],name:p[1],club:p[2]}])),here:new Set(r.present)}}
      catch(x){if(x.code==='bad_action')old=true}},
    ready:ev=>ros?.ev===ev,
    here:(ev,id)=>(ros?.ev===ev&&ros.here.has(id))||all().some(x=>x.ev===ev&&x.id===id),
    find(ev,q){if(ros?.ev!==ev)return null;q=q.toLowerCase();return[...ros.people.values()].filter(p=>p.name.toLowerCase().includes(q)||p.id.toLowerCase().includes(q)).slice(0,8).map(p=>({...p,checkedIn:M.here(ev,p.id)}))},
    add(ev,id,how){const l=all();if(!l.some(x=>x.ev===ev&&x.id===id)){l.push({ev,id,how,at:Date.now()});put(l)}M.flush()},
    async mark(ev,id,how){
      const p=ros?.ev===ev&&ros.people.get(id);
      if(M.here(ev,id))return{already:true,name:p?.name||id,club:p?.club};
      if(p){M.add(ev,id,how);return{name:p.name,club:p.club,later:M.offline}}
      try{const r=await one(ev,[{id,how}]),x=r.rows[0];if(!x.ok)throw Object.assign(new Error(x.issue),{code:'not_found'});if(ros?.ev===ev)ros.here.add(id);return x}      // a visitor from another club: ask the sheet
      catch(x){if(x.code&&x.code!=='offline'&&x.code!=='busy'&&x.code!=='error')throw x;M.add(ev,id,how);return{name:id,later:true}}},
    show(){change?.(all().length,M.offline)},
    flush(){clearTimeout(t);return sending=sending||run().finally(()=>{sending=null})}};
  async function one(ev,items){
    if(!old)try{return await call('checkMany',{eventId:ev,items})}catch(x){if(x.code!=='bad_action')throw x;old=true}
    const rows=[];for(const i of items)try{const r=await call('checkIn',{eventId:ev,personId:i.id,how:i.how});rows.push({...r,ok:true,id:i.id})}catch(x){if(!LOST.test(x.code))throw x;rows.push({id:i.id,ok:false,issue:x.message})}
    return{rows}}
  async function run(){
    for(let l=all();l.length;l=all()){
      const ev=l[0].ev,items=l.filter(x=>x.ev===ev).slice(0,100),ids=new Set(items.map(x=>x.id)),drop=()=>put(all().filter(x=>!(x.ev===ev&&ids.has(x.id))));
      try{const r=await one(ev,items);off=false;wait=0;if(ros?.ev===ev)r.rows.forEach(x=>x.ok&&ros.here.add(x.id));drop();r.rows.filter(x=>!x.ok).forEach(x=>warn?.(x.issue))}
      catch(x){
        if(LOST.test(x.code)){drop();warn?.(`${items.length} not saved: ${x.message}`);continue}
        if(x.code==='signed_out'||x.code==='blocked')return;
        off=x.code!=='busy';wait=Math.min(30000,wait?wait*2:4000);t=setTimeout(M.flush,wait);change?.(all().length,off);return}}}
  addEventListener('online',()=>{if(all().length)M.flush()});
  document.addEventListener('visibilitychange',()=>{if(!document.hidden&&all().length)M.flush()});
  return M};
/* one line both pages show while something is still waiting to be sent */
window.bbLeft=(n,off)=>n?`${n} check-in${n===1?'':'s'} ${off?'saved on this phone. They will be sent when the internet is back.':'being sent…'}`:'';
}
