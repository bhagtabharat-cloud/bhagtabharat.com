// "Next races" panel on the left of the homepage's first screen; "See all" slides out the full list.
// Shows the saved copy in next-races-data.js first, then the live list from the Team Hub script (?data=next).
// Only date, race or session, area, club, club code and captain are ever used. No meeting point, GPS, time or email.
(function(){
const box=document.getElementById('next-home');if(!box)return;
const $=id=>document.getElementById(id);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const day=n=>new Date(Date.now()+n*864e5).toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'});   // yyyy-mm-dd in India
function when(d){const t=new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'UTC'});
 return(d===day(0)?'Today, ':d===day(1)?'Tomorrow, ':'')+t}
const S=x=>x.type==='Session';
const card=(x,tag,dated)=>`<${tag}${tag==='button'?' type="button" data-next-all':''} class="ncard${S(x)?' s':''}"><span class="nr"><b>${esc(dated?when(x.date):x.area||'')}</b><span class="nt">${S(x)?'Session':'Race'}</span></span><span class="nr"><span class="nc">${esc(x.club)}</span>${x.code?`<span class="nk">${esc(x.code)}</span>`:''}</span>${x.captain?`<span class="nr"><span>Captain: <b>${esc(x.captain)}</b></span></span>`:''}</${tag}>`;
let list=[],shown='';
function show(items){
 const today=day(0);
 list=(items||[]).filter(x=>x&&/^\d{4}-\d\d-\d\d$/.test(x.date)&&x.date>=today&&x.club)
  .sort((a,b)=>a.date<b.date?-1:a.date>b.date?1:S(a)-S(b));
 const key=JSON.stringify(list)+today;if(key===shown)return;shown=key;
 box.hidden=!list.length;box.parentNode.classList.toggle('has-next',!!list.length);
 if(!list.length){if(draw.open)draw.close();return}
 $('next-cards').innerHTML=list.slice(0,3).map(x=>card(x,'button',true)).join('');
 for(const b of box.querySelectorAll('.nall'))b.textContent=list.length>1?`See all ${list.length}`:'See details';
 $('next-list').innerHTML=[...new Set(list.map(x=>x.date))].map(d=>`<h3>${esc(when(d))}</h3>`+list.filter(x=>x.date===d).map(x=>card(x,'div',false)).join('')).join('');
}
const draw=$('next-drawer');
const shut=()=>{draw.classList.add('bye');setTimeout(()=>{draw.close();draw.classList.remove('bye')},220)};
box.addEventListener('click',e=>{if(e.target.closest('[data-next-all]')&&!draw.open)draw.showModal()});
draw.addEventListener('click',e=>{if(e.target===draw||e.target.closest('[data-next-close]'))shut()});   // the dimmed page counts as the drawer itself
let saved=(window.BB_NEXT||{}).items||[];show(saved);
async function live(){
 try{const r=await fetch(window.BB_API+'?data=next'),j=await r.json();if(j&&j.ok&&Array.isArray(j.result)){saved=j.result}}catch(e){}   // no answer: keep the last list
 show(saved)}
if(window.BB_API){live();setInterval(()=>{if(!document.hidden)live()},300000)}
})();
