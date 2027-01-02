// "Next races" strip at the top of the homepage.
// Shows the saved copy in next-races-data.js first, then the live list from the Team Hub script (?data=next).
// Only date, race or session, area, club, club code and captain are ever used. No meeting point, GPS, time or email.
(function(){
const box=document.getElementById('next-home');if(!box)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=n=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});   // yyyy-mm-dd in India
function when(d){const t=new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
 return(d===day(0)?'Today, ':d===day(1)?'Tomorrow, ':'')+t}
const line=x=>`<b class="nd">${esc(when(x.date))}</b><span class="nt ${x.type==='Session'?'s':''}">${x.type==='Session'?'Session':'Race'}</span><i class="br"></i><span class="nc">${esc(x.club)}</span>${x.code?`<span class="nk">${esc(x.code)}</span>`:''}${x.captain?`<i class="br"></i><span class="np">Captain: <b>${esc(x.captain)}</b></span>`:''}`;
const still=matchMedia('(prefers-reduced-motion:reduce)').matches;
let list=[],at=0,shown='';
function paint(){$('next-now').innerHTML=`<span class="in1">${line(list[at])}</span>`;box.dataset.tone=at%4}   // each activity gets its own light colour
function show(items){
 const today=day(0);
 list=(items||[]).filter(x=>x&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&x.date>=today&&x.club)
  .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:(a.type==='Session')-(b.type==='Session'));
 const key=JSON.stringify(list)+today;if(key===shown)return;shown=key;
 box.hidden=!list.length;if(!list.length)return;
 at=0;paint();
 $('next-more').textContent=list.length>1?`See all ${list.length}`:'Details';
 $('next-list').innerHTML=list.map(x=>`<li>${line(x)}${x.area?`<span class="na">${esc(x.area)}</span>`:''}</li>`).join('');
}
setInterval(()=>{if(still||document.hidden||list.length<2||box.querySelector('details').open||box.matches(':hover')||box.querySelector(':focus-visible'))return;at=(at+1)%list.length;paint()},4000);
let saved=(window.BB_NEXT||{}).items||[];show(saved);
async function live(){
 try{const r=await fetch(window.BB_API+'?data=next'),j=await r.json();if(j&&j.ok&&Array.isArray(j.result)){saved=j.result}}catch(e){}   // no answer: keep the last list
 show(saved)}
if(window.BB_API){live();setInterval(()=>{if(!document.hidden)live()},300000)}
})();
