// Live data: when the page opens on claude.ai with the Google Sheets connector,
// it reads the Drive sheets directly and rebuilds window.BB_DATA and window.RACES.
// Without the connector it falls back to the copies in site-data.js and races-data.js.
// Only activity tabs are read. No expense, funding or budget tab is ever requested.
(function(){
const GS='Google Sheets';
const SRC={
 races:{id:'1NSwSzQiPWoaYmls_4MOyUiR7SRoB4FdYkHqPh_AcQU8',range:"'Form responses 2'!A1:M3000"},
 hisar:{id:'1FFrvdKclFqNn6ddZnuo5iftJ937DDmzTLvIlbkWo9VM',range:"'Hisar_Activities'!A4:H3000"},
 kasna:{id:'1NPPTt7Fw9RvDbPoi0THZWDuuOP0JwonGslSu3RjOM2Q',range:"'Activities'!A4:I3000"},
};
const MN=['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];
const num=x=>{const n=parseFloat(String(x??'').replace(/,/g,''));return isFinite(n)?Math.trunc(n):0};
const iso=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
function pdate(s){s=String(s??'').trim();let m;
 if(m=s.match(/^(\d{4})-(\d{1,2})-(\d{1,2})/))return new Date(+m[1],m[2]-1,+m[3]);
 if(m=s.match(/^(\d{1,2})[\/-](\d{1,2})[\/-](\d{4})/))return new Date(+m[3],m[2]-1,+m[1]);
 return null}

// ---- race report form (same rules as tools/sync_races.py) ----
const AREA={'uttar pardesh':'Amroha','amroha up':'Amroha','amroha':'Amroha','rajasthan':'Viratnagar','ramgarh nainital':'Ramgarh'};
const CLUB=[[/gandhi/,'Gandhi Nagar'],[/usman/,'Usmanpur'],[/karawal|karwal/,'Karawal Nagar'],[/jafarabad/,'New Jafarabad'],[/nand nagri|nand nagari/,'Nand Nagri'],
 [/seelam/,'Seelampur'],[/shas?h?tri/,'Shastri Park'],[/lal park/,'Lal Park'],[/loni/,'Loni'],[/st[ae]d/,'Noida Stadium'],[/fng/,'FNG Road'],[/63/,'Sector 63'],
 [/nat m/,'Nat Madhaiya'],[/modi/,'Modi Nagar'],[/kasna/,'Kasna'],[/sund[ae]r/,'Sunder Colony'],[/ambedkar|ambedakar/,'Ambedkar Nagar'],[/shiv c/,'Shiv Colony'],[/azad/,'Azad Nagar'],
 [/mahav/,'Mahavir Colony'],[/sec(tor)?[ -]?14/,'Sector 14'],[/model/,'Model Town'],[/arya|guru?kul/,'Arya Nagar'],[/surya/,'Surya Nagar'],[/bhp/,'BHP Colony'],
 [/sec(tor)?[ -]?10\b/,'Sector 10'],[/46/,'Sector 46'],[/45/,'Sector 45'],[/sector 04|sector 4\b/,'Sector 4'],[/katshila|takshila/,'Katshila Ground'],[/ravi/,'Ravi Nagar'],[/grover/,'Grover Farm'],
 [/kasan/,'Kasan'],[/panchga/,'Panchgaon'],[/phase/,'Phase 1'],[/virat/,'Viratnagar'],[/amroha/,'Amroha'],[/nathua/,'Nathuakhan'],[/satbunga/,'Satbunga Chipa'],
 [/talla/,'Talla Ramgarh'],[/anand vihar/,'Anand Vihar']];
// early reports typed only "Kasna": club per date from the Kasna project workbook
const KASNA={"2026-10-18": "Sunder Colony", "2026-10-25": "Sunder Colony", "2026-11-01": "Modi Nagar", "2026-11-22": "Sunder Colony", "2026-11-29": "Nat Madhaiya"};
const HOME={'Noida Stadium':'Noida','FNG Road':'Noida','Sector 63':'Noida','Gandhi Nagar':'East Delhi','Shastri Park':'North East Delhi','New Gurgaon':'Gurgaon'};
const title=s=>s.split(/\s+/).filter(Boolean).map(w=>/^(and|or)$/i.test(w)?w.toLowerCase():w[0].toUpperCase()+w.slice(1).toLowerCase()).join(' ');
const normArea=a=>{a=String(a??'').trim();return AREA[a.toLowerCase()]||a.replace('Old Gurgaon','Gurgaon').replace('New Gurgaon','Gurgaon')};
const normClub=c=>{const s=String(c??'').trim().toLowerCase();for(const[rx,n]of CLUB)if(rx.test(s))return n;return title(String(c??''))||'Unknown'};
const FIRST=new Set(['Rehan','Manish','Karan','Sumit','Sunit','Love','Vijay','Salman','Chandan','Sajid','Raja','Rajeev','Rajiv','Shivam','Arun','Riya','Priya']);
const normOwner=o=>{o=String(o??'').replace(/\uFEFF/g,'').trim().replace(/^(mr|mrs|ms)\.?\s+/i,'')
 .replace('Dharmender','Dharmendra').replace('Khasyap','Kashyap').replace('Parkash','Prakash').replace('Pream','Prem');o=title(o)||'Unknown';
 const t=o.split(' ');return t.length>1&&t.every(w=>FIRST.has(w))?t.join(' and '):o};   // two first names typed without "and"
function races(values){
 const h=values[0].map(x=>String(x).trim().toLowerCase()),col=p=>h.findIndex(x=>x.startsWith(p));
 const I={ts:col('timestamp'),date:col('date'),area:col('area'),club:col('club'),type:col('race type'),owner:col('owner'),tot:col('total participants'),boys:col('boys'),girls:col('girls'),lead:col('total leaders')};
 const seen=new Set(),out=[];let rows=0,dups=0;
 for(const r of values.slice(1)){if(!r||!r[I.ts])continue;rows++;const d=pdate(r[I.date]);if(!d)continue;
  let c=normClub(r[I.club]);if(c=='Kasna')c=KASNA[iso(d)]||c;const a=HOME[c]||normArea(r[I.area]);const n=num(r[I.tot]);const k=iso(d)+'|'+c+'|'+n;
  if(seen.has(k)){dups++;continue}seen.add(k);
  out.push({d:iso(d),a,c,t:String(r[I.type]||'Fun Run').trim(),o:normOwner(r[I.owner]),n,b:num(r[I.boys]),g:num(r[I.girls]),l:num(r[I.lead])})}
 out.sort((x,y)=>x.d<y.d?-1:x.d>y.d?1:0);
 return{races:out,meta:{updated:iso(new Date()),rows,races:out.length,dups,first:out[0]?.d,last:out.at(-1)?.d,live:true}}}

// ---- monthly numbers ----
const RA={'North East Delhi':'delhi','East Delhi':'delhi','Noida':'ncr','Ghaziabad':'ncr','Gurgaon':'gur','Gurgaon (Old)':'gur','Gurgaon (New)':'gur','Amroha':'amr','Viratnagar':'vir'};
function act(values){const h=(values[0]||[]).map(x=>String(x).trim());return values.slice(1).filter(r=>r&&r[1]).map(r=>Object.fromEntries(h.map((k,i)=>[k,r[i]])))}
function build(B,R,H,K){
 const first=B.MON_FROM||'2026-04',months=B.MON.map((m,i)=>{let y=+first.slice(0,4),mm=+first.slice(5,7)-1+i;y+=Math.floor(mm/12);mm%=12;return y+'-'+String(mm+1).padStart(2,'0')});
 const at=d=>months.indexOf(iso(d).slice(0,7));
 if(R){const D={};for(const k of['delhi','ncr','gur','amr','vir'])D[k]=months.map(()=>[0,0,0,0]);
  for(const r of R){const k=RA[r.a],i=at(pdate(r.d));if(!k||i<0)continue;const x=D[k][i];x[0]++;x[1]+=r.n;x[2]+=r.b;x[3]+=r.g}
  Object.assign(B.D,D);
  // club table: every club with a race in the last 6 months, newest owner as race captain
  const since=new Date();since.setMonth(since.getMonth()-6);const C={};
  for(const r of R){if(pdate(r.d)<since)continue;const c=C[r.c]||(C[r.c]={area:r.a,club:r.c,races:0,kids:0,last:'',owner:''});c.races++;c.kids+=r.n;if(r.d>=c.last){c.last=r.d;c.owner=r.o;c.area=r.a}}
  B.CLUBS=Object.values(C).sort((a,b)=>a.area.localeCompare(b.area)||b.races-a.races)}
 if(H){const T={'Sunday Race':'Sunday races','Club Session':'Club sessions','School Session':'School sessions','Info Drive':'Info drives and meet-ups','Meet-Up':'Info drives and meet-ups'};
  const CL={'azad nagar':'Azad Nagar','shiv colony':'Shiv Colony','arya nagar':'Arya Nagar (Gurukul)','surya nagar':'Surya Nagar','model town':'Model Town','sec 14':'Sector 14'};
  const m=months.map(()=>[0,0,0]),ty={},cl={};let n=0,p=0;
  for(const r of act(H)){const a=num(r['Actual Attendance']);n++;p+=a;const d=pdate(r['Date']);const i=d?at(d):-1;if(i<0)continue;
   const t=String(r['Activity Type']||'').trim();m[i][0]++;m[i][1]+=a;if(/race/i.test(t))m[i][2]++;
   const k=T[t]||'Other';(ty[k]||(ty[k]=[0,0]));ty[k][0]++;ty[k][1]+=a;const c=CL[String(r['Club Name']||'').trim().toLowerCase()];if(c)cl[c]=(cl[c]||0)+a}
  B.D.hisar=m;Object.assign(B.HISAR,{types:Object.entries(ty).map(([k,v])=>[k,v[0],v[1]]).sort((a,b)=>b[2]-a[2]),clubs:Object.entries(cl).sort((a,b)=>b[1]-a[1]),acts:n,part:p})}
 if(K){const gn=[],nx=[],today=iso(new Date());let prev=null;
  for(const r of act(K)){if(r['Club']!=null&&r['Club Name']==null)r['Club Name']=r['Club'];if(String(r['Activity Type']||'').trim()==='Sunday Race')r['Activity Type']='Race';let d=pdate(r['Date']);if(d&&prev&&d<prev&&d.getDate()<=12)d=new Date(d.getFullYear(),d.getDate()-1,d.getMonth()+1);if(d)prev=d;if(!d)continue;
   const club=String(r['Club Name']||'').trim().replace('Nat Mariya','Nat Madhaiya'),t=String(r['Activity Type']||'').trim(),st=String(r['Status']||'').trim().toLowerCase(),lab=d.getDate()+' '+MN[d.getMonth()];
   if(st.startsWith('scheduled')&&iso(d)>=today)nx.push(lab+': '+club+' '+t.toLowerCase());
   if(st==='completed')gn.push([lab,club,t,num(r['Actual Attendance']),iso(d)])}
  gn.sort((a,b)=>a[4]<b[4]?-1:1);B.GN=gn.map(x=>x.slice(0,4));B.GN_NEXT=nx}
}

// ---- public live read: the Team Hub's Google script sends only race columns (no comments, phones or emails) ----
// Resolves to {races,meta} or rejects; the page then keeps showing the saved copy in races-data.js.
window.bbLiveRaces=async function(){
 if(!window.BB_API)throw new Error('no api');
 const c=new AbortController(),t=setTimeout(()=>c.abort(),15000);
 try{const r=await fetch(window.BB_API+'?data=races',{signal:c.signal,cache:'no-store'}),j=await r.json();
  if(!j.ok||!Array.isArray(j.result?.values))throw new Error('bad answer');
  const p=races(j.result.values),saved=(window.RACES||[]).length;
  if(!p.races.length||p.races.length<saved/2)throw new Error('looks incomplete');   // half-empty sheet or renamed columns: keep the saved copy
  return p}finally{clearTimeout(t)}};

window.bbLive=async function(boot){
 let done=false;const go=src=>{if(done)return;done=true;window.BB_SOURCE=src;if(src!=='live')build(window.BB_DATA,window.RACES||null,null,null);boot()};
 setTimeout(()=>go('saved copy'),7000);
 try{const mcp=await window.claude?.use?.('mcp');if(!mcp)return go('saved copy');
  const get=s=>mcp.callTool(GS,'get_values',{spreadsheetId:s.id,range:s.range}).then(x=>x.payload?.values||null).catch(()=>null);
  const[R,H,K]=await Promise.all([get(SRC.races),get(SRC.hisar),get(SRC.kasna)]);
  if(done)return;
  let rs=null;if(R&&R.length>1){const p=races(R);rs=p.races;window.RACES=p.races;window.META=p.meta}
  build(window.BB_DATA,rs,H,K);
  go(R||H||K?'live':'saved copy')}catch(e){go('saved copy')}};
})();
