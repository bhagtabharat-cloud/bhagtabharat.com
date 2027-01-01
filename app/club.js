/* "My club" for captains, shared by Team Hub and the captain app: see the club's kids and leaders, add one, or add many from a CSV file.
   All checks (own club only, duplicates, parent's agreement) are done again on the server. */
{
const css=document.createElement('style');
css.textContent=`.cl{display:grid;gap:16px}.cl h3{margin:0;font-size:22px}.cl p{margin:0}.cl .clF{display:grid;gap:12px;grid-template-columns:repeat(auto-fit,minmax(min(100%,190px),1fr));align-items:end}
.cl .clW{grid-column:1/-1}.cl .clC{display:flex;align-items:center;gap:10px;min-height:44px}.cl .clC input{width:24px;height:24px;min-height:24px;flex:none;accent-color:#0a8a3f}
.cl .clB{display:grid;gap:12px;border-top:1px solid var(--line);padding-top:16px}.cl .clR{display:flex;flex-wrap:wrap;gap:10px;align-items:center}
.cl .clN{display:flex;flex-wrap:wrap;gap:10px}.cl .clN b{font-size:30px;line-height:1}.cl .clN span{display:flex;align-items:baseline;gap:6px;padding:10px 16px;border:1px solid var(--line);border-radius:12px}
.cl .clT button[aria-pressed=true]{background:#05612b;border-color:#05612b;color:#fff}.cl .clT button{border:1px solid var(--line)}
.cl .clL{display:grid;gap:8px;grid-template-columns:repeat(auto-fill,minmax(min(100%,290px),1fr))}.cl .clP{border:1px solid var(--line);border-radius:12px;padding:10px 14px}.cl .clP b{display:block;font-size:17px;overflow-wrap:anywhere}
.cl small{font-size:14px;color:var(--mute)}.cl .clE{color:#b3261e;font-weight:700}.cl .clE:empty{display:none}.cl ul{margin:0;padding-inline-start:20px;font-size:15px}.cl li{margin:3px 0}.cl [hidden]{display:none!important}
.cl .clS{background:transparent;border:2px solid #0a8a3f}`;
document.head.append(css);
const esc=v=>String(v??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const ROLES=['Supporting Leader','Community Leader','Community Coach','Race Captain','Content Creator'];
const HEAD=['Role','Name','Club','Age','Gender','Parent name','Phone','Leader role','Parent agreed'];
const KEYS={type:['role','type','kid or leader','category'],name:['name','full name','kid name','child name','student name','leader name'],club:['club','club name'],age:['age','age (years)','age in years'],gender:['gender','sex','boy/girl','girl/boy'],
  parent:['parent name','parent','guardian','parent/guardian','father name','mother name'],phone:['phone','mobile','contact','phone number','mobile number','contact number','parent phone'],role:['leader role','position','designation'],agreed:['parent agreed','parent agree','consent','parent consent','agreed']};
function parseCsv(t){
  const first=t.slice(0,t.search(/\r?\n|$/)),d=[',',';','\t'].sort((a,b)=>first.split(b).length-first.split(a).length)[0],out=[];let row=[],c='',q=false;
  for(let i=0;i<t.length;i++){const x=t[i];
    if(q){if(x==='"'){if(t[i+1]==='"'){c+='"';i++}else q=false}else c+=x}
    else if(x==='"'&&!c)q=true;else if(x===d){row.push(c);c=''}
    else if(x==='\n'||x==='\r'){if(x==='\r'&&t[i+1]==='\n')i++;row.push(c);out.push(row);row=[];c=''}else c+=x}
  if(c||row.length){row.push(c);out.push(row)}
  return out.map(r=>r.map(v=>v.trim()));
}
/* o: root, call(action,body), me() -> {clubs}, main: class of the main button */
window.bbClub=o=>{
  let clubs=[],people=[],show='kid',rows=[],max=60,seq=0;
  o.root.innerHTML=`<div class="cl"><div class="clF"><label id="clClubL">Club<select id="clClub"></select></label></div>
   <div class="clN" id="clN" aria-live="polite"></div>
   <div class="clB"><h3>Add one person</h3><form id="clForm" class="clF" novalidate>
     <label>Kid or leader<select id="clType"><option value="kid">Kid</option><option value="volunteer">Leader</option></select></label>
     <label>Full name<input id="clName" maxlength="60" autocomplete="off" autocapitalize="words"></label>
     <label data-k="kid">Age<input id="clAge" inputmode="numeric" maxlength="2" autocomplete="off"></label>
     <label data-k="kid">Gender<select id="clGender"><option value="">Choose</option><option value="girl">Girl</option><option value="boy">Boy</option></select></label>
     <label data-k="kid">Parent name<input id="clParent" maxlength="60" autocomplete="off"></label>
     <label data-k="volunteer">Leader role<select id="clRole">${ROLES.map(r=>`<option>${r}</option>`).join('')}</select></label>
     <label><span id="clPhL">Parent’s phone</span><input id="clPhone" type="tel" inputmode="numeric" maxlength="16" autocomplete="off"></label>
     <label class="clC clW" data-k="kid"><input id="clAgree" type="checkbox">The parent agreed that we can keep these details</label>
     <p id="clErr" class="clE clW" role="alert"></p><div class="clW"><button class="${o.main}" type="submit">Add</button></div></form></div>
   <div class="clB"><h3>Add many from a CSV file</h3><p><small>1. Download the template. 2. Fill one person per row in Excel or Google Sheets. 3. Save it as CSV and upload it. You check the list before anyone is added.</small></p>
     <div class="clR"><button type="button" id="clTpl" class="clS">Download template</button><button type="button" id="clPick" class="${o.main}">Upload CSV</button><input id="clFile" type="file" accept=".csv,text/csv,text/comma-separated-values,text/plain,application/vnd.ms-excel" hidden></div><div id="clPrev" aria-live="polite"></div></div>
   <div class="clB"><h3>Club list</h3><div class="clR clT"><button type="button" data-s="kid" aria-pressed="true">Kids</button><button type="button" data-s="volunteer" aria-pressed="false">Leaders</button></div>
     <label>Search by name or ID<input id="clFind" type="search" autocomplete="off"></label><div class="clL" id="clL"></div><div><button type="button" id="clMore" class="clS" hidden>Show more</button></div></div></div>`;
  if(o.csvOnly){const B=o.root.querySelectorAll('.clB');B[0].remove();B[2].remove();o.root.querySelector('#clN').remove();B[1].querySelector('h3').after(o.root.querySelector('#clClubL'));o.root.querySelector('.clF').remove();o.root.querySelector('#clClubL').firstChild.textContent='Club, for rows where the Club column is empty'}
  const $=i=>o.root.querySelector('#'+i);
  const club=()=>$('clClub').value;
  const kind=()=>{const t=$('clType').value;o.root.querySelectorAll('[data-k]').forEach(e=>{e.hidden=e.dataset.k!==t});$('clPhL').textContent=t==='kid'?'Parent’s phone':'Phone'};
  function paint(){
    const k=people.filter(p=>p.type==='kid').length;$('clN').innerHTML=`<span><b>${k}</b> kid${k===1?'':'s'}</span><span><b>${people.length-k}</b> leader${people.length-k===1?'':'s'}</span>`;
    const q=$('clFind').value.trim().toLowerCase(),L=people.filter(p=>p.type===show&&(!q||(p.name+' '+p.id).toLowerCase().includes(q))).sort((a,b)=>a.name.localeCompare(b.name));
    $('clL').innerHTML=L.slice(0,max).map(p=>`<div class="clP"><b>${esc(p.name)}</b><small>${esc([p.id,p.type==='kid'?[p.age&&p.age+' yrs',p.gender&&p.gender[0].toUpperCase()+p.gender.slice(1)].filter(Boolean).join(', '):p.role,p.phone].filter(Boolean).join(' · '))}</small></div>`).join('')||`<p><small>${q?'No match.':show==='kid'?'No kids added yet.':'No leaders added yet.'}</small></p>`;
    $('clMore').hidden=L.length<=max;
  }
  async function refresh(){if(o.csvOnly)return o.done?.();const n=++seq,c=club();if(!c)return;$('clN').innerHTML='<small>Loading…</small>';
    try{const r=await o.call('clubPeople',{club:c});if(n===seq){people=r;paint()}}
    catch(e){if(n===seq){people=[];$('clL').innerHTML='';$('clN').innerHTML=`<p class="clE">${e.code==='bad_action'?'This tab starts working once the sheet’s script is updated.':esc(e.message)}</p>`}}}
  const resetForm=()=>{const t=$('clType').value;$('clForm').reset();$('clType').value=t;kind()};
  if(!o.csvOnly){$('clType').onchange=kind;$('clFind').oninput=()=>{max=60;paint()};$('clMore').onclick=()=>{max+=100;paint()};}
  $('clClub').onchange=()=>{people=[];rows=[];$('clPrev').replaceChildren();if(!o.csvOnly){$('clL').replaceChildren();refresh()}};
  if(!o.csvOnly)o.root.querySelector('.clT').onclick=e=>{const b=e.target.closest('button');if(!b)return;show=b.dataset.s;max=60;o.root.querySelectorAll('.clT button').forEach(x=>x.setAttribute('aria-pressed',x===b));paint()};
  if(!o.csvOnly)$('clForm').oninput=()=>{$('clErr').textContent=''};
  if(!o.csvOnly)$('clForm').onsubmit=async e=>{e.preventDefault();const type=$('clType').value,kid=type==='kid',er=$('clErr');er.textContent='';
    if(kid&&!$('clAgree').checked){er.textContent='Ask the parent first, then tick that they agreed.';return}
    const r={type,name:$('clName').value,club:club(),phone:$('clPhone').value,age:kid?$('clAge').value:'',gender:kid?$('clGender').value:'',parent:kid?$('clParent').value:'',role:kid?'':$('clRole').value,agreed:kid?'yes':''};
    try{const x=(await o.call('addPeople',{rows:[r]})).rows[0];if(!x.ok){er.textContent=x.issue;return}
      resetForm();show=type;o.root.querySelectorAll('.clT button').forEach(b=>b.setAttribute('aria-pressed',b.dataset.s===type));window.bbToast?.('ok',`Added ${x.name} · ${x.id}`);$('clName').focus({preventScroll:true});refresh()}
    catch(x){er.textContent=x.message}};
  $('clTpl').onclick=()=>{const c=club(),q=v=>/[",]/.test(v)?'"'+v.replace(/"/g,'""')+'"':v;
    const t=[HEAD,['Kid','Example Kid',c,'10','Girl','Example Parent','9800000000','','Yes'],['Leader','Example Leader',c,'','','','9800000001','Race Captain','']].map(r=>r.map(q).join(',')).join('\r\n');
    const u=URL.createObjectURL(new Blob(['\ufeff'+t],{type:'text/csv;charset=utf-8'})),a=document.createElement('a');a.href=u;a.download='BB-kids-and-leaders.csv';document.body.append(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),4000);window.bbToast?.('ok','Template downloaded')};
  $('clPick').onclick=()=>$('clFile').click();
  const say=t=>{$('clPrev').innerHTML=`<p class="clE">${esc(t)}</p>`};
  $('clFile').onchange=async e=>{const f=e.target.files[0];e.target.value='';if(!f)return;rows=[];
    const buf=await f.arrayBuffer(),b=new Uint8Array(buf);
    if((b[0]===0x50&&b[1]===0x4b)||(b[0]===0xd0&&b[1]===0xcf))return say('This is an Excel file. In Excel choose File > Save as > CSV. In Google Sheets choose File > Download > CSV. Then upload that file.');
    let t;try{t=new TextDecoder('utf-8',{fatal:true}).decode(buf)}catch{t=new TextDecoder(b[0]===0xff?'utf-16le':'windows-1252').decode(buf)}
    const g=parseCsv(t.replace(/^\ufeff/,'')),h=(g[0]||[]).map(x=>x.toLowerCase().replace(/\s+/g,' ')),col={};for(const k in KEYS)col[k]=h.findIndex(x=>KEYS[k].includes(x));
    if(col.name<0)return say('The first row must have the headings, such as Name. Download the template and use that.');
    g.slice(1).forEach((r,i)=>{const v=k=>col[k]<0?'':r[col[k]]||'';if(!v('name')&&!v('phone')&&!v('parent'))return;if(/^example /i.test(v('name')))return;
      const ty=v('type').toLowerCase();rows.push({line:i+2,type:/^(l|v|c)/.test(ty)||(!ty&&v('role'))?'volunteer':'kid',name:v('name'),club:v('club')||club(),phone:v('phone'),age:v('age'),gender:v('gender'),parent:v('parent'),role:v('role'),agreed:v('agreed')})});
    if(!rows.length)return say('No people found in this file.');
    if(rows.length>300){rows=[];return say('This file has more than 300 people. Split it into smaller files.')}
    $('clPrev').innerHTML=`<p>Checking ${rows.length} rows…</p>`;
    try{const res=(await o.call('addPeople',{rows,dry:true})).rows;res.forEach((x,i)=>{rows[i].issue=x.ok?'':x.issue});preview()}catch(x){rows=[];say(x.message)}};
  function preview(){const good=rows.filter(r=>!r.issue),bad=rows.filter(r=>r.issue);
    $('clPrev').innerHTML=`<div style="display:grid;gap:10px"><p><b>${good.length} ready to add.</b>${bad.length?` <b class="clE">${bad.length} will be skipped.</b>`:''}</p>
      ${bad.length?`<ul>${bad.slice(0,40).map(r=>`<li>Row ${r.line}${r.name?' · '+esc(r.name):''}: ${esc(r.issue)}</li>`).join('')}${bad.length>40?`<li>and ${bad.length-40} more</li>`:''}</ul>`:''}
      ${good.length?`<details><summary>See the ${good.length} ready</summary><ul>${good.map(r=>`<li>${esc(r.name)} · ${r.type==='kid'?'Kid':'Leader'} · ${esc(r.club)}</li>`).join('')}</ul></details>`:''}
      <div class="clR">${good.length?`<button type="button" id="clGo" class="${o.main}">Add ${good.length}</button>`:''}<button type="button" id="clNo" class="clS">Cancel</button></div></div>`;
    $('clNo').onclick=()=>{rows=[];$('clPrev').replaceChildren()};
    if(good.length)$('clGo').onclick=async()=>{try{const res=(await o.call('addPeople',{rows:good})).rows,ok=res.filter(x=>x.ok).length,miss=res.filter(x=>!x.ok);rows=[];
        $('clPrev').innerHTML=`<p><b>Added ${ok}.</b>${miss.length?` Skipped ${miss.length}: ${esc(miss.slice(0,5).map(x=>x.name+' ('+x.issue+')').join(', '))}`:''}</p>`;window.bbToast?.('ok',`Added ${ok} ${ok===1?'person':'people'}`);refresh()}
      catch(x){window.bbToast?.('err',x.message)}}}
  if(!o.csvOnly)kind();
  return{async open(){if(!clubs.length){try{const me=await o.me(),mine=(me.clubs||[]).map(c=>String(c).toLowerCase());
      clubs=(await o.call('list',{path:'venues'})).map(v=>v.data).filter(v=>!mine.length||mine.includes(String(v.name).toLowerCase())).sort((a,b)=>a.area.localeCompare(b.area)||a.name.localeCompare(b.name));
      $('clClub').replaceChildren(...clubs.map(v=>new Option(clubs.length>1?`${v.name} · ${v.area}`:v.name,v.name)));
      if(!clubs.length&&!o.csvOnly){$('clN').innerHTML='<p class="clE">No active club is linked to your email. Ask Bhagta Bharat.</p>';return}}
      catch(e){(o.csvOnly?$('clPrev'):$('clN')).innerHTML=`<p class="clE">${esc(e.message)}</p>`;return}}
    if(!o.csvOnly)refresh()}};
};
}
