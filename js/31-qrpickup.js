/* MondQuest · pick up material yourself: scan the printed Zirkus Mond pickup QR inside the game. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const tokenOf=t=>{t=String(t||'').trim();let m=/[?&]qr=([A-Z0-9]{8,12})\b/i.exec(t)||/^(?:MQP:)?([A-Z0-9]{10})$/i.exec(t.replace(/\s+/g,''));return m?m[1].toUpperCase():''};
async function loadScan(){const add=src=>new Promise((ok,no)=>{const x=document.createElement('script');x.src=src;x.onload=ok;x.onerror=()=>no(new Error('scanner'));document.head.appendChild(x)});
  if(!window.jsQR)await add('vendor/qr/jsQR.js?v=10');if(typeof QrScan==='undefined')await add('js/qrscan.js?v=33')}
function close(){document.querySelectorAll('.mq32-wrap').forEach(x=>x.remove())}
function sheet(html){close();const d=document.createElement('div');d.className='mq30-wrap mq32-wrap';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.innerHTML=`<div class="mq30-card">${html}</div>`;document.body.appendChild(d);return d}
const ROWS=[['flyers','Flyers','flyer'],['posters','Posters','poster'],['stickers','Stickers','sticker']];
async function claimFlow(token){
  if(!state.user){try{sessionStorage.setItem('mq-qr-pending',token)}catch(e){}toast('Create your Lunito first, then scan again.');return}
  const d=sheet('<p>Checking the pickup code…</p>');
  const ask=()=>mqPost({action:'qrClaim',check:true,token,player:{code:state.user.code,name:state.user.name}});
  let r;try{r=await ask();if(r&&!r.ok&&/Open the game once/.test(r.error||'')&&window.mqSheet&&mqSheet.sync){await mqSheet.sync();r=await ask()}}catch(e){r={ok:false,error:"We couldn't reach the server. Check your connection and try again."}}
  if(!r||!r.ok){d.querySelector('.mq30-card').innerHTML=`<h2>Hmm…</h2><p>${E((r&&r.error)||'That code did not work.')}</p><div class="actions"><button type="button" class="button" data-mq32-close>OK</button></div>`;return}
  const c=r.code;
  if(r.left<=0){d.querySelector('.mq30-card').innerHTML=`<h2>That’s it for today</h2><p>You already picked up material 3 times today. Come back tomorrow!</p><div class="actions"><button type="button" class="button" data-mq32-close>OK</button></div>`;return}
  d.querySelector('.mq30-card').innerHTML=`<form data-mq32-form novalidate><h2>📦 How much did you take?</h2><p class="small">Take only what you will really hand out. Pickups left today: <b>${r.left}</b></p>
   ${ROWS.filter(x=>c[x[0]]>0).map(([k,l,ic])=>`<div class="mq32-row"><span class="mq32-ic">${window.mqIcon?mqIcon(ic,'menu-ic'):''}</span><b>${l}</b><button type="button" class="button small quiet" data-mq32-step="${k}" data-d="-1" aria-label="Fewer ${l}">−</button><input name="${k}" type="number" inputmode="numeric" min="0" max="${c[k]}" value="0" aria-label="${l}"><button type="button" class="button small quiet" data-mq32-step="${k}" data-d="1" aria-label="More ${l}">+</button><small>max ${c[k]}</small></div>`).join('')}
   <p class="mq30-err" data-mq32-err role="alert"></p><div class="actions"><button type="submit" class="button">I took this</button><button type="button" class="button quiet" data-mq32-close>Cancel</button></div></form>`;
  d.querySelector('form').dataset.token=token;
  const inp=d.querySelector('input');if(inp)setTimeout(()=>inp.focus(),50)}
async function submit(f){const err=f.querySelector('[data-mq32-err]'),btn=f.querySelector('[type=submit]'),v=k=>{const i=f.elements[k];if(!i)return 0;const n=Math.max(0,Math.min(+i.max||0,Math.floor(+i.value||0)));i.value=n;return n};
  const body={action:'qrClaim',token:f.dataset.token,player:{code:state.user.code,name:state.user.name},flyers:v('flyers'),posters:v('posters'),stickers:v('stickers')};
  if(!body.flyers&&!body.posters&&!body.stickers){err.textContent='Choose how much you took.';return}
  btn.disabled=true;btn.textContent='Saving…';
  let r;try{r=await mqPost(body)}catch(e){r={ok:false,error:"We couldn't reach the server. Check your connection and try again."}}
  btn.disabled=false;btn.textContent='I took this';
  if(!r||!r.ok){err.textContent=(r&&r.error)||'That did not work.';return}
  try{if(r.state&&window.mqEcon)mqEcon.adopt(r.state)}catch(e){}
  const g=r.got,parts=ROWS.filter(x=>g[x[0]]).map(x=>g[x[0]]+' '+x[1].toLowerCase());
  close();try{if(window.mqSfx)mqSfx('coin')}catch(e){}
  toast(`📦 Got ${parts.join(', ')}! Now hand them out and earn Mondinos.`);
  try{refreshView()}catch(e){}}
window.mqScanPickup=async function(){
  try{await loadScan()}catch(e){toast('The scanner could not load. Check your connection.');return}
  QrScan.open(t=>claimFlow(t),{title:'Scan pickup QR',hint:'Point the camera at the Zirkus Mond pickup poster.',parse:tokenOf,bad:'That is not a MondQuest pickup code.'});
  setTimeout(()=>{const box=document.querySelector('.scan-ov .scan-box');if(box&&!box.querySelector('[data-mq32-type]'))box.insertAdjacentHTML('beforeend','<p class="hint"><a href="#" data-mq32-type>Camera not working? Type the code from the poster</a></p>')},100)};
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-mq32-scan],[data-mq32-close],[data-mq32-step],[data-mq32-type]');if(!t)return;e.preventDefault();
  if(t.hasAttribute('data-mq32-scan'))return mqScanPickup();
  if(t.hasAttribute('data-mq32-close'))return close();
  if(t.hasAttribute('data-mq32-type')){const v=prompt('Type the code printed under the QR (10 letters and numbers)');const tok=tokenOf(v);document.querySelectorAll('.scan-ov').forEach(o=>{const x=o.querySelector('#scan-x');if(x)x.click();else o.remove()});if(tok)claimFlow(tok);else if(v)toast('That code does not look right.');return}
  const i=t.closest('form').elements[t.dataset.mq32Step];if(i){i.value=Math.max(0,Math.min(+i.max,(+i.value||0)+(+t.dataset.d)*(t.dataset.mq32Step==='flyers'?5:1)))}},true);
document.addEventListener('submit',e=>{if(e.target.matches&&e.target.matches('[data-mq32-form]')){e.preventDefault();submit(e.target)}},true);
/* button on the pickup page */
const _p=pickup;pickup=function(){const r=_p.apply(this,arguments);
  try{const card=document.querySelector('.view .card');
    /* the old request form (staff approval) is gone: pickups are self-service with the printed QR */
    const f=document.getElementById('pickup-form');if(f){const sec=f.closest('section')||f;[f,...(f.parentNode?f.parentNode.querySelectorAll('.batch-notice,.mq-qr-card,.qr-card'):[])].forEach(x=>{if(x)x.hidden=true});}
    if(card&&!card.querySelector('[data-mq32-scan]')){const h=card.querySelector('h1,h2');const html='<div class="mq32-cta"><button type="button" class="button mq32-scan" data-mq32-scan>📷 Scan pickup QR</button><div class="batch-notice mq32-how"><b>No staff approval needed.</b> At Zirkus Mond or any pickup point, scan the pickup poster and take what you will really hand out, up to 3 times a day. The material goes straight into your Cargo. Mondinos come when you distribute it.</div></div>';if(h)h.insertAdjacentHTML('afterend',html);else card.insertAdjacentHTML('afterbegin',html)}}catch(e){}
  return r};
/* opened from the phone camera (link on the poster) */
function fromUrl(){try{if(window.__mqQrDbg)console.log("fromUrl",location.href);const u=new URL(location.href),t=tokenOf(u.searchParams.get('qr')?'?qr='+u.searchParams.get('qr'):'');
  let pend='';try{pend=sessionStorage.getItem('mq-qr-pending')||''}catch(e){}
  /* the page keeps ?qr= in its address (the game has its own 'history' screen), so remember it was handled */
  let done='';try{done=sessionStorage.getItem('mq-qr-done')||''}catch(e){}
  const tok=(t&&t!==done)?t:pend;if(!tok)return;
  if(state.user){try{sessionStorage.setItem('mq-qr-done',t||done)}catch(e){}}
  if(state.user){try{sessionStorage.removeItem('mq-qr-pending')}catch(e){}setTimeout(()=>claimFlow(tok),800)}else{try{sessionStorage.setItem('mq-qr-pending',tok)}catch(e){}}}catch(e){if(window.__mqQrDbg)console.log('ERR',e&&e.stack)}}
setTimeout(fromUrl,1200);window.__mqQrFromUrl=fromUrl;
const _su=registerPlayer;registerPlayer=function(){const r=_su.apply(this,arguments);setTimeout(fromUrl,1500);return r};
})();
