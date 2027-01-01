/* Shared by Team Hub and the captain app: every tap shows at once that it worked, and a button shows it is busy until the server answers. */
{
const s=document.createElement('style');
s.textContent=`button,nav a,summary,[role=button]{touch-action:manipulation;-webkit-tap-highlight-color:transparent;transition:transform .08s,filter .08s,box-shadow .08s}
button:not(:disabled):active,nav a:active,summary:active,[role=button]:active,.bbTap{transform:scale(.96);filter:brightness(.8);box-shadow:inset 0 0 0 3px rgba(0,0,0,.28)}
@media(hover:hover){button:not(:disabled):hover,[role=button]:hover{filter:brightness(.94)}}
.bbBusy{pointer-events:none;opacity:.75;cursor:progress}
.bbBusy::after{content:"";display:inline-block;width:1em;height:1em;margin-inline-start:.55em;vertical-align:-.15em;border:3px solid currentColor;border-inline-end-color:transparent;border-radius:50%;animation:bbSpin .7s linear infinite}
@keyframes bbSpin{to{transform:rotate(1turn)}}
#bbToast{position:fixed;left:50%;bottom:calc(18px + env(safe-area-inset-bottom));transform:translateX(-50%);z-index:998;width:max-content;max-width:min(92vw,520px);padding:14px 18px;border-radius:12px;font-weight:700;font-size:16px;line-height:1.35;color:#fff;background:#05612b;box-shadow:0 6px 24px rgba(0,0,0,.35)}
#bbToast.warn{background:#f07d16;color:#241600}#bbToast.err{background:#b3261e}#bbToast[hidden]{display:none}
.bbSt{display:inline-block;font-size:13px;font-weight:700;line-height:1.3;padding:3px 12px;border-radius:99px;white-space:nowrap;background:#dfe2ef;color:#141a38}
.bbSt.p{background:#f07d16;color:#241600}.bbSt.a{background:#0a7a38;color:#fff}.bbSt.r{background:#b3261e;color:#fff}
.bbStrap{border-inline-start:8px solid #c5cfca!important}.bbStrap.p{border-inline-start-color:#f07d16!important}.bbStrap.a{border-inline-start-color:#0a8a3f!important}.bbStrap.r{border-inline-start-color:#b3261e!important}
tr.bbStrap{border-inline-start:0!important}tr.bbStrap>td:first-child{border-inline-start:8px solid #c5cfca}tr.bbStrap.p>td:first-child{border-inline-start-color:#f07d16}tr.bbStrap.a>td:first-child{border-inline-start-color:#0a8a3f}tr.bbStrap.r>td:first-child{border-inline-start-color:#b3261e}
tr.bbStrap>td:first-child{padding-inline-start:10px}
@media(max-width:600px){.stack tr.bbStrap{border-inline-start:8px solid #c5cfca!important;padding-inline-start:10px}.stack tr.bbStrap.p{border-inline-start-color:#f07d16!important}.stack tr.bbStrap.a{border-inline-start-color:#0a8a3f!important}.stack tr.bbStrap.r{border-inline-start-color:#b3261e!important}.stack tr.bbStrap>td:first-child{border-inline-start:0;padding-inline-start:7em}}`;
document.head.append(s);
const BTN='button,nav a,summary,[role=button]';
document.addEventListener('touchstart',()=>{},{passive:true});   // lets iPhones show the pressed look
let last=null,at=0;
addEventListener('click',e=>{
  const b=e.target.closest?.(BTN);if(!b)return;
  if(b.classList.contains('bbBusy')){e.preventDefault();e.stopImmediatePropagation();return}   // already working: a second tap does nothing
  last=b;at=Date.now();b.classList.add('bbTap');setTimeout(()=>b.classList.remove('bbTap'),220);
},true);
const busy=new Map();
/* call when a server request starts; call the answer when it ends. The button just tapped shows the spinner meanwhile. */
window.bbBusy=()=>{
  const b=last;if(!b||!b.isConnected||(Date.now()-at>500&&!busy.has(b)))return()=>{};
  busy.set(b,(busy.get(b)||0)+1);b.classList.add('bbBusy');b.setAttribute('aria-busy','true');
  return()=>setTimeout(()=>{const n=busy.get(b)-1;if(n>0){busy.set(b,n);return}busy.delete(b);b.classList.remove('bbBusy');b.removeAttribute('aria-busy')},120)};
let tt=0;
window.bbToast=(kind,msg)=>{let t=document.getElementById('bbToast');if(!t){t=document.createElement('div');t.id='bbToast';t.setAttribute('role','status');document.body.append(t)}
  t.className=kind||'ok';t.textContent=msg;t.hidden=!msg;clearTimeout(tt);tt=setTimeout(()=>{t.hidden=true},kind==='err'?6000:3500)};
}
