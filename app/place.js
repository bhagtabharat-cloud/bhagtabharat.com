/* Place search shared by Team Hub and the captain app.
   Type an address -> Google finds it (through our Apps Script) -> GPS fills in by itself and the map shows the pin. */
{
const css=document.createElement('style');
css.textContent=`.plList{display:grid;gap:6px;grid-column:1/-1}.plList:empty{display:none}.plList p{margin:0;font-size:14px;opacity:.85}
.plList button{text-align:start;white-space:normal;line-height:1.3;padding:10px 12px;min-height:44px;border:1px solid #c5cfca;border-radius:10px;background:#fff;color:#141a38;font-weight:500;width:100%}
.plList button[aria-pressed=true]{border:2px solid #0a8a3f;background:#e9f7ee;font-weight:700}
.plKeep{margin:6px 0 10px;font-size:14px;grid-column:1/-1}.plKeep:empty{display:none}.plKeep label{display:flex;gap:10px;align-items:center;min-height:44px;font-weight:700;margin:0}.plKeep input{width:22px;height:22px;min-height:0;margin:0;flex:none}
.plMap{grid-column:1/-1}.plMap:empty{display:none}.plMap iframe{display:block;width:100%;height:240px;border:0;border-radius:12px;background:#e6ebe8}`;
document.head.append(css);
const gps=t=>{t=String(t||'');const m=t.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/)||t.match(/[?&](?:q|query|ll|destination)=(-?\d+\.\d+)(?:,|%2C)\s*(-?\d+\.\d+)/i)||t.match(/@(-?\d+\.\d+),\s*(-?\d+\.\d+)/)||t.match(/^\s*\(?(-?\d{1,2}\.\d+)\s*[, ]\s*(-?\d{1,3}\.\d+)\)?\s*$/);
  if(!m)return null;const lat=+m[1],lng=+m[2];return Math.abs(lat)<=90&&Math.abs(lng)<=180?{lat,lng}:null};
/* o: addr, gps, out (elements), call(action,body), area() */
window.bbPlace=o=>{
  const list=document.createElement('div'),map=document.createElement('div'),keep=document.createElement('div');keep.className='plKeep';list.className='plList';map.className='plMap';list.setAttribute('aria-live','polite');
  (o.addr.closest('label')||o.addr).after(list);o.out.after(keep,map);
  let auto=true,hits=[],seq=0,t=0,lastQ='',shown='',off=false,saved=null,tick=null;   // auto: the GPS came from the address (or the last activity), so a new address may replace it
  const say=s=>{const p=document.createElement('p');p.textContent=s;return p};
  function draw(){
    const raw=o.gps.value.trim(),g=gps(raw),key=g?g.lat.toFixed(6)+','+g.lng.toFixed(6):'';
    if(key!==shown){shown=key;map.replaceChildren();if(g){const f=document.createElement('iframe');f.title='Map of the place';f.loading='lazy';f.referrerPolicy='no-referrer-when-downgrade';f.src='https://www.google.com/maps?q='+key+'&z=17&output=embed';map.append(f)}}
    /* the club's usual place: saved by itself the first time, replaced only when ticked */
    const same=g&&saved&&saved.lat!=null&&Math.abs(saved.lat-g.lat)<.0001&&Math.abs(saved.lng-g.lng)<.0001;
    if(!g||!saved){keep.replaceChildren();tick=null}else if(same){keep.textContent='This is the club’s usual place. Change it above if you are somewhere else this time.';tick=null}
    else if(saved.lat==null){keep.textContent='This will be saved as the club’s usual place and filled in next time.';tick=null}
    else if(!tick){const l=document.createElement('label');tick=document.createElement('input');tick.type='checkbox';l.append(tick,'Use this as the club’s usual place from now on');keep.replaceChildren(l)}
    o.out.replaceChildren();
    if(g){const a=document.createElement('a');a.href='https://www.google.com/maps?q='+key;a.target='_blank';a.rel='noopener';a.textContent='open in Google Maps';o.out.append('Check the pin is on the right spot, or ',a,'.')}
    else o.out.textContent=raw?'That doesn’t look like a location. In Google Maps, long-press the spot and copy the numbers that appear.':off?'In Google Maps, long-press the spot and copy the numbers that appear.':'This fills in by itself when the address is found.';
  }
  function paint(){
    if(!hits.length){list.replaceChildren();return}
    const on=o.gps.value;
    list.replaceChildren(say(hits.some(h=>h.exact)?'Places found. Tap to change:':'Only a nearby match was found. Tap the closest, then check the pin:'),
      ...hits.map(h=>{const b=document.createElement('button');b.type='button';b.textContent=h.address;b.setAttribute('aria-pressed',on===h.lat+', '+h.lng);b.onclick=()=>use(h);return b}));
  }
  function use(h){o.gps.value=h.lat+', '+h.lng;auto=true;draw();paint()}
  async function find(){
    const q=o.addr.value.trim();if(off||q.length<4||q===lastQ||(!auto&&o.gps.value.trim()))return;
    lastQ=q;const n=++seq;list.replaceChildren(say('Searching the map…'));
    try{const r=await o.call('geocode',{q,area:o.area()});if(n!==seq)return;hits=r||[];
      if(!hits.length){list.replaceChildren(say('Not found on the map. Try a nearby school, road or landmark, or use “Use my location” at the ground.'));return}
      if(hits[0].exact&&!o.gps.value.trim())use(hits[0]);else paint()}
    catch(e){if(n!==seq)return;hits=[];lastQ='';if(e.code==='bad_action'){off=true;list.replaceChildren();draw()}else list.replaceChildren(say(e.message||'The map search didn’t work. Try again.'))}
  }
  o.addr.addEventListener('input',()=>{clearTimeout(t);seq++;hits=[];list.replaceChildren();if(auto&&o.gps.value){o.gps.value='';draw()}t=setTimeout(find,900)});
  o.addr.addEventListener('change',()=>{clearTimeout(t);find()});
  o.gps.addEventListener('input',()=>{auto=!o.gps.value.trim();seq++;hits=[];list.replaceChildren();draw()});
  draw();
  return{draw,
    /* v: the club, with its saved address, lat and lng if it has them */
    usual(v){saved=v&&'address' in v?v:null;draw()},get keep(){return!!tick?.checked},
    set(address,lat,lng){clearTimeout(t);seq++;hits=[];lastQ=(address||'').trim();o.addr.value=address||'';o.gps.value=lat!=null&&lat!==''&&lng!=null&&lng!==''?lat+', '+lng:'';auto=true;list.replaceChildren();draw()},
    manual(lat,lng){seq++;hits=[];list.replaceChildren();o.gps.value=lat+', '+lng;auto=false;draw()}};
};
window.bbPlace.gps=gps;
/* phone's own GPS */
window.bbPlace.here=(place,out)=>{
  if(!navigator.geolocation){out.textContent='This phone can’t share its location here.';return}
  out.textContent='Finding your location…';
  navigator.geolocation.getCurrentPosition(p=>place.manual(p.coords.latitude.toFixed(6),p.coords.longitude.toFixed(6)),
    e=>{out.textContent=e.code===1?'Location is blocked. Allow location for this site in your phone settings.':'Couldn’t get your location. Try again outdoors.'},{enableHighAccuracy:true,timeout:15000});
};
}
