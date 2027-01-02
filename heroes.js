// "Our champions" on the homepage, and a small version in the green top of the race dashboard (bbChampsMini): three cards at a time, in sets that take turns.
// Worked out from window.RACES each time the page opens, so the leaders update with the race reports.
// Captain = the name in the race report's Owner column. Name spellings follow the club captains' report.
(function(){
const REG={'East Delhi':'Delhi','North East Delhi':'Delhi'};
const FIX={'Hisar|Sumit':'Sumit Kumar','Hisar|Neelam':'Neelam Saini','Hisar|Nandani':'Nandini','Hisar|Sandeep':'Sandeep Kumar','Gurgaon|Gulsan':'Gulshan','Gurgaon|Nishant Raj':'Nishant',
 'Noida|Karan':'Karan Sharma','Delhi|Anand':'Anand Shukla','Delhi|Aansh':'Anas Khan','Delhi|Shiwam':'Shivam','Delhi|Love':'Love Kumar','Delhi|Manish':'Manish Kumar','Greater Noida|Deepanshu':'Dipanshu Singh',
 'Greater Noida|Dipanshu':'Dipanshu Singh','Amroha|Dharmendra':'Dharmendra Singh','Ghaziabad|Vishal Singh':'Vishal Kashyap','Ghaziabad|Vishal Kumar':'Vishal Kashyap'};
const MIN={q:4,y:8};   // races needed before a girls' share is ranked
const EVERY=8000;
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const fmt=n=>Number(n).toLocaleString('en-IN'),races=n=>n+(n==1?' race':' races');
const day=d=>new Date(d+'T00:00:00Z').toLocaleDateString('en-GB',{day:'numeric',month:'long',year:'numeric',timeZone:'UTC'});
function captains(r){
 if(r.o=='All'||r.o=='Unknown')return[];
 return r.o.split(' and ').map(n=>{let g=REG[r.a]||r.a;n=FIX[g+'|'+n]||n;
  if(n.toLowerCase()=='love kumar'){n='Love Kumar';g='Delhi'}   // also led a Noida race
  if(n.startsWith('Rahul')){n='Rahul Gupta';g='Delhi'}
  return[n,g]})}
function group(rs,keys){const m=new Map();
 for(const r of rs)for(const[n,a]of keys(r)){const k=a+'|'+n,c=m.get(k)||{n,a,r:0,k:0,b:0,g:0};m.set(k,c);c.r++;c.k+=r.n;c.b+=r.b;c.g+=r.g}
 return[...m.values()].map(c=>({...c,s:c.b+c.g?c.g/(c.b+c.g)*100:0}))}
const club=r=>/^(New|Old) Gurgaon$/.test(r.c)?[]:[[r.c,r.a]];   // three reports have no club name
const by=(...f)=>(x,y)=>{for(const g of f){const d=g(y)-g(x);if(d)return d}return x.n.localeCompare(y.n)};
// kind: club or capt. Rows: name, area, value, and the words after the value
const kids=l=>l.sort(by(c=>c.k)).map(c=>({...c,v:fmt(c.k),x:'kids participated in '+races(c.r),m:fmt(c.k)+' kids'}));
const led=l=>l.sort(by(c=>c.r,c=>c.k)).map(c=>({...c,v:c.r,x:(c.r==1?'race':'races')+' led, with '+fmt(c.k)+' kids',m:races(c.r)+' led'}));
const girls=(l,min)=>l.filter(c=>c.r>=min&&c.g).sort(by(c=>c.s,c=>c.g)).map(c=>({...c,v:Math.round(c.s)+'%',x:'girls: '+fmt(c.g)+' girls in '+races(c.r),m:Math.round(c.s)+'% girls'}));
function sets(R,today){
 const t=new Date(today+'T00:00:00Z');t.setUTCMonth(t.getUTCMonth()-3);
 const from=t.toISOString().slice(0,10),yr=String(today.slice(5,7)<'04'?today.slice(0,4)-1:+today.slice(0,4));   // last year stays up until March ends
 const q=R.filter(r=>r.d>=from&&r.d<=today),y=R.filter(r=>r.d.startsWith(yr)&&r.d<=today);
 const big=y.filter(r=>club(r).length).sort((a,b)=>b.n-a.n).filter((r,i,a)=>a.findIndex(z=>z.c==r.c&&z.a==r.a)==i).map(r=>({n:r.c,a:r.a,v:fmt(r.n),x:'kids on '+day(r.d),m:fmt(r.n)+' kids on '+day(r.d),dated:1}));
 const yn=yr==today.slice(0,4)?'since 1 January '+yr:'from January to December '+yr;
 const out=[
  {t:'Last 3 months',p:'in the last 3 months',note:`Races from ${day(from)} to ${day(today)}. Girls' share counts clubs with at least ${MIN.q} races.`,c:[
   ['club','Club with the most kids',kids(group(q,club))],['club',"Girls' champion club",girls(group(q,club),MIN.q)],['capt','Captain with the most races',led(group(q,captains))]]},
  {t:'Year '+yr,p:'in '+yr,note:`Races ${yn}. Girls' share counts clubs with at least ${MIN.y} races.`,c:[
   ['club','Club with the most kids',kids(group(y,club))],['club',"Girls' champion club",girls(group(y,club),MIN.y)],['capt','Captain with the most races',led(group(y,captains))]]},
  {t:'Special champions',p:'in '+yr,note:`Races ${yn}. Girls' share counts captains who led at least ${MIN.y} races.`,c:[
   ['capt','Captain with the most kids',kids(group(y,captains))],['capt',"Girls' champion captain",girls(group(y,captains),MIN.y)],['club','Biggest race day',big]]}];
 return out.map(s=>({...s,c:s.c.filter(c=>c[2].length)})).filter(s=>s.c.length==3)}
const where=x=>x.n==x.a?'':esc(x.a);
function card([kind,title,l]){
 const w=l[0],place=i=>l.findIndex(z=>z.v==l[i].v)+1;
 return`<article class="hc ${kind}"><div class="ht"><h3>${esc(title)}</h3><p class="hn">${esc(w.n)}</p><p class="ha">${where(w)||'&nbsp;'}</p><p class="hv"><b>${w.v}</b> ${w.x}</p></div>`+
  `<ol>${l.slice(1,3).map((x,i)=>`<li><i>${place(i+1)}</i><span><b>${esc(x.n)}</b>${where(x)?`<small>${where(x)}</small>`:''}</span><strong>${x.v}</strong></li>`).join('')}</ol></article>`}
// The captain who has led the most races since the records began. Stays on screen while the cards change; a tie shows every name.
function no1(R){
 const l=group(R,captains).sort(by(c=>c.r)),top=l.filter(c=>c.r==l[0].r);if(!top.length)return'';
 const first=R.reduce((m,r)=>r.d<m?r.d:m,R[0].d),since=new Date(first+'T00:00:00Z').toLocaleDateString('en-GB',{month:'long',year:'numeric',timeZone:'UTC'});
 return`<span>No. 1 captain${top.length>1?'s':''}</span> ${top.map(c=>`<b>${esc(c.n)}</b> <span>${esc(c.a)}</span>`).join(' <span>and</span> ')} <span class="n1r">${races(top[0].r)} led${top.length>1?' each':''} since ${since}</span>`}
let timer=0;const mouse=matchMedia('(hover:hover)').matches;   // a tap on a phone must not hold the cards still
window.bbHeroes=function(){
 const box=document.getElementById('heroes');if(!box)return;
 const S=sets(window.RACES||[],new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'}));
 box.hidden=!S.length;clearInterval(timer);if(!S.length)return;
 const one=box.querySelector('.no1');one.innerHTML=no1(window.RACES);
 const tabs=box.querySelector('.htabs'),stage=box.querySelector('.hstage'),stop=box.querySelector('.hstop');
 tabs.innerHTML=S.map((s,i)=>`<button type="button" aria-controls="hs${i}">${esc(s.t)}</button>`).join('');
 stage.innerHTML=S.map((s,i)=>`<div class="hset" id="hs${i}"><div class="hcards">${s.c.map(card).join('')}</div><p class="note">${esc(s.note)}</p></div>`).join('');
 let at=0,play=!matchMedia('(prefers-reduced-motion:reduce)').matches&&S.length>1;
 const show=i=>{at=i;[...stage.children].forEach((e,j)=>e.classList.toggle('on',j==i));[...tabs.children].forEach((e,j)=>e.setAttribute('aria-pressed',j==i))};
 const label=()=>{stop.hidden=S.length<2;stop.textContent=play?'Pause':'Play'};
 [...tabs.children].forEach((b,i)=>b.onclick=()=>{play=false;label();show(i)});
 stop.onclick=()=>{play=!play;one.classList.toggle('still',!play);label();if(play)show((at+1)%S.length)};
 timer=setInterval(()=>{if(play&&!document.hidden&&!(mouse&&stage.matches(':hover')))show((at+1)%S.length)},EVERY);
 label();show(0)};
window.bbCaptains=captains;   // [name, region] pairs for a race; the Compare tab uses the same names
// Small version: winners only, three at a time (one on phones). The period is part of every line, so it can't be mixed up with the dashboard's own filter.
let mini=0,last='',playing=!matchMedia('(prefers-reduced-motion:reduce)').matches;const wide=matchMedia('(min-width:700px)');
window.bbChampsMini=function(){
 const box=document.getElementById('champs');if(!box)return;
 const all=sets(window.RACES||[],new Date().toLocaleDateString('en-CA',{timeZone:'Asia/Kolkata'})).flatMap(s=>s.c.map(([kind,title,l])=>({kind,title,w:l[0],p:s.p})));
 const size=wide.matches?3:1,key=size+JSON.stringify(all)+no1(window.RACES||[]);if(key===last)return;last=key;   // same champions after a live check: don't jump back to the first card
 box.hidden=!all.length;clearInterval(mini);if(!all.length)return;
 const g=[];for(let i=0;i<all.length;i+=size)g.push(all.slice(i,i+size));
 const one=box.querySelector('.no1');one.innerHTML=no1(window.RACES);
 const stage=box.querySelector('.cstage'),stop=box.querySelector('.cstop');
 stage.innerHTML=g.map(x=>`<div class="cset">${x.map(({kind,title,w,p})=>`<div class="cm ${kind}"><small>${esc(title)}</small><b>${esc(w.n)}</b><span>${where(w)?where(w)+'<br>':''}${esc(w.m)}${w.dated?'':' '+p}</span></div>`).join('')}</div>`).join('');
 let at=0;const show=i=>{at=i;[...stage.children].forEach((e,j)=>e.classList.toggle('on',j==i))};
 const label=()=>{stop.textContent=playing?'Pause':'Play'};
 stop.onclick=()=>{playing=!playing;one.classList.toggle('still',!playing);label();if(playing)show((at+1)%g.length)};
 mini=setInterval(()=>{if(playing&&!document.hidden&&!(mouse&&stage.matches(':hover')))show((at+1)%g.length)},size==3?EVERY:5000);
 label();show(0)};
wide.addEventListener('change',()=>window.bbChampsMini());
})();
