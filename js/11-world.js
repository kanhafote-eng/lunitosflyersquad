/* MondQuest · shared world: flyer drops light up places for everyone, sticker sightings show on the map for everyone. Needs sheetUrl. */
(function(){'use strict';
const C=window.MQ_CONFIG||{};if(!C.sheetUrl)return;
const E=s=>esc(String(s==null?'':s));
const SK='mq-world-sent';
let sent=new Set();try{sent=new Set(JSON.parse(localStorage.getItem(SK)||'[]'))}catch(e){}
const saveSent=()=>{try{localStorage.setItem(SK,JSON.stringify([...sent].slice(-400)))}catch(e){}};
const myCode=()=>String(state.user&&state.user.code||'');
// sightings are visible by default now (one-time switch for people who already have saved settings)
try{if(!localStorage.getItem('mq-sv12')){localStorage.setItem('mq-sv12','1');const S=window.mqSettings&&mqSettings();if(S){S.sightings=true;localStorage.setItem('mq-settings',JSON.stringify(S))}showSpottedMarkers=true}}catch(e){}

/* ---------- send my drops and sightings ---------- */
let pushing=false;
async function push(){
  if(window.mqEcon)return;   // build 15: the server records drops and sightings itself
  if(pushing||!state.user||!navigator.onLine||!window.mqPost)return;const me=myCode();if(!me)return;
  const items=[];
  (state.deliveries||[]).forEach(d=>{if(items.length>=10||d.remoteW||String(d.playerCode)!==me||!d.id||sent.has(d.id)||!d.placeId)return;
    if(!((+d.flyers||0)+(+d.posters||0)+(+d.stickers||0)>0)||Date.now()-d.at>7*864e5)return;
    items.push({kind:'drop',id:String(d.id),placeId:String(d.placeId),flyers:+d.flyers||0,posters:+d.posters||0,stickers:+d.stickers||0,at:d.at})});
  (state.spotted||[]).forEach(x=>{if(items.length>=10||x.remoteW||String(x.playerCode)!==me||!x.id||sent.has(x.id)||x.approximate)return;
    if(!Number.isFinite(+x.lat)||!Number.isFinite(+x.lng)||Date.now()-x.at>7*864e5)return;
    items.push({kind:'sight',id:String(x.id),lat:+x.lat,lng:+x.lng,text:String(x.exactAddress||[x.addressParts&&x.addressParts.street,x.addressParts&&x.addressParts.city].filter(Boolean).join(', ')),country:String(x.addressParts&&x.addressParts.country||''),thumb:/^data:image\/jpeg;base64,/.test(x.thumbnail||'')?x.thumbnail:'',at:x.at})});
  if(!items.length)return;
  pushing=true;
  try{const r=await mqPost({action:'worldPost',player:{code:me,name:state.user.name},items});
    if(r&&r.ok){items.forEach(i=>sent.add(i.id));saveSent();setTimeout(pull,500)}}catch(e){}finally{pushing=false}}

/* ---------- read everybody's ---------- */
let sig='',pending=false,pulling=false;
async function pull(){
  if(pulling||!state.user||!navigator.onLine||!window.mqPost)return;const me=myCode();if(!me)return;pulling=true;
  try{const r=await mqPost({action:'worldGet',player:{code:me,name:state.user.name}});if(!r||!r.ok)return;
    const s2=(r.drops||[]).map(d=>d.id).join(',')+'|'+(r.sights||[]).map(x=>x.id+':'+x.lat+':'+x.lng+':'+x.text).join(',')+'|'+JSON.stringify(r.ratings||{})+JSON.stringify(r.mine||{});
    if(r.gone&&r.gone.length)forget(r.gone);   /* removed by the admin or on my other phone */
    if(s2===sig)return;sig=s2;
    const haveD=new Set((state.deliveries||[]).filter(d=>!d.remoteW).map(d=>String(d.id))),haveS=new Set((state.spotted||[]).filter(x=>!x.remoteW).map(x=>String(x.id)));
    state.deliveries=(state.deliveries||[]).filter(d=>!d.remoteW);
    (r.drops||[]).forEach(d=>{if(haveD.has(d.id)||haveD.has(String(d.id).replace(/-[fps]$/,'')))return;const code=d.me?me:'r:'+d.pid;
      state.deliveries.push({id:d.id,placeId:d.placeId,placeName:'',user:d.nick,userId:code,playerCode:code,avatarSnapshot:{code,name:d.nick},kind:'delivery',flyers:d.flyers,posters:d.posters,stickers:d.stickers,points:0,noPointRepeat:false,at:d.at,remoteW:true})});
    state.spotted=(state.spotted||[]).filter(x=>!x.remoteW);
    (r.sights||[]).forEach(x=>{if(haveS.has(x.id)){   /* build 63: my own sighting, corrected on another phone or by the circus team */
        const o=state.spotted.find(y=>!y.remoteW&&String(y.id)===String(x.id));if(o&&(+o.lat!==+x.lat||+o.lng!==+x.lng||(x.text&&o.exactAddress!==x.text))){o.lat=x.lat;o.lng=x.lng;if(x.text)o.exactAddress=x.text;o.addressParts=Object.assign({},o.addressParts,{country:x.country||(o.addressParts&&o.addressParts.country)||''})}
        return}const code=x.me?me:'r:'+x.pid;
      state.spotted.push({id:x.id,addressParts:{country:x.country},exactAddress:x.text,lat:x.lat,lng:x.lng,photo:!!x.thumb,thumbnail:'',points:0,at:x.at,user:x.nick,playerCode:code,remoteW:true})});
    try{/* everybody's star ratings: rebuild each place's ratings from the server's totals (mine stays mine) */
      const me2=state.user.id||state.user.code,tot=r.ratings||{},mine=r.mine||{};
      (state.places||[]).forEach(p=>{const t=tot[p.id],loc=p.ratings&&p.ratings[me2],my=mine[p.id]||loc;
        if(!t&&!loc)return;
        let n=(t?t.n:0),sum=(t?t.s:0);if(!mine[p.id]&&loc){n++;sum+=loc}
        const o={};if(my)o[me2]=my;const others=n-(my?1:0),rest=sum-(my||0);
        for(let i=0;i<others;i++){const base=Math.floor(rest/others),extra=(rest-base*others);o['w'+i]=base+(i<extra?1:0)}
        p.ratings=o})}catch(e){}
    try{localStorage.setItem(CONFIG.storageKey,JSON.stringify(state))}catch(e){}
    redraw()}catch(e){}finally{pulling=false}}
function redraw(){
  if(document.querySelector('.leaflet-popup')){pending=true;return}
  pending=false;try{if(typeof leafletInstance!=='undefined'&&leafletInstance)refreshMarkers()}catch(e){}
  try{if(currentView==='places'&&!document.querySelector('input:focus'))go('places')}catch(e){}}
setInterval(()=>{if(pending&&!document.querySelector('.leaflet-popup'))redraw()},4000);

/* ---------- popups: who, where, when ---------- */
const ago=ms=>{const m=Math.max(0,Math.round((Date.now()-ms)/60000));return m<2?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':Math.round(m/1440)+' d ago'};
const _pp=placePopupHtml;
placePopupHtml=function(p){let h=_pp.apply(this,arguments);
  const last=(state.deliveries||[]).filter(d=>d.placeId===p.id&&(+d.flyers||0)>0&&!d.noPointRepeat).sort((a,b)=>b.at-a.at)[0];
  h=h.replace(/ · r:[A-Za-z0-9]+/,'');
  if(last)h=h.replace(/(Last delivery by [^<]*)<\/p>/,'$1 · '+ago(last.at)+'</p>');
  return h};
window.mqStickerPopup=function(x){
  const addr=x.exactAddress||[x.addressParts&&x.addressParts.street,x.addressParts&&x.addressParts.city,x.addressParts&&x.addressParts.country].filter(Boolean).join(', ');
  const ctry=x.addressParts&&x.addressParts.country,when=x.at?ago(x.at):'',id=E(String(x.id)),me=myCode(),mine=!x.remoteW||x.playerCode===me;
  /* build 56: who found it, with their little Lunito; the photo opens big; the finder can remove it */
  let lun='';if(mine&&window.mqLunitoSrc&&typeof playerSnapshot==='function'){try{lun=mqLunitoSrc(playerSnapshot())}catch(e){}}
  const img=x.thumbnail?`<img class="sticker-thumb" data-big="${id}" src="${E(x.thumbnail)}" alt="Sticker photo" loading="lazy">`:(x.photo&&x.remoteW?`<img class="sticker-thumb" data-big="${id}" data-wid="${id}" alt="Sticker photo" src="data:image/gif;base64,R0lGODlhAQABAAAAACw=">`:'');
  return `<div class="sticker-popup"><b>🔭 Sticker spotted</b><br>📍 ${E(addr)}${ctry&&addr.indexOf(ctry)<0?', '+E(ctry):''}`+
    `<div class="mq56-who"${lun?'':` data-wwho="${id}"`}><img class="mq56-lun" alt="" src="${lun||'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'}"><span><b>${E(x.user||'a Lunito')}</b><small>${when}${!x.remoteW&&x.points?' · '+E(x.points)+' Mondinos':''}</small></span>`+
    `<span class="mq57-pstar" data-wstar="${id}"></span>${mine&&window.mqEditBtn?mqEditBtn({id:x.id,at:x.at,lat:x.lat,lng:x.lng,text:addr,country:ctry}):''}${mine?`<button type="button" class="mq56-del" data-sdel="${id}" aria-label="Remove my sighting" title="Remove">${window.mqTrashIcon||'🗑'}</button>`:''}</div>${img}</div>`};
const thumbs={},info={};
function winfo(id){if(!info[id])info[id]=mqPost({action:'worldThumb',id,player:{code:myCode()}}).then(r=>{if(!r||!r.ok||r.gone){delete info[id];return {thumb:'',gone:true}}return r}).catch(()=>{delete info[id];return {thumb:''}});return info[id]}  /* a sighting not on the server yet is asked again next time */
new MutationObserver(()=>{
  document.querySelectorAll('img[data-wid]:not([data-wl])').forEach(im=>{im.dataset.wl='1';
    winfo(im.dataset.wid).then(r=>{thumbs[im.dataset.wid]=r.thumb;if(r.thumb)im.src=r.thumb;else im.remove()})});
  document.querySelectorAll('[data-wstar]:not([data-wl])').forEach(el=>{el.dataset.wl='1';
    winfo(el.dataset.wstar).then(r=>{if(r.gone||r.stars==null||!window.mqStarBtn)return;el.innerHTML=mqStarBtn({id:el.dataset.wstar,me:!!r.me,stars:r.stars,starred:!!r.starred})})});
  document.querySelectorAll('[data-wwho]:not([data-wl])').forEach(el=>{el.dataset.wl='1';
    winfo(el.dataset.wwho).then(r=>{const im=el.querySelector('.mq56-lun');if(im&&window.mqLunitoSrc){try{im.src=mqLunitoSrc(r.look||{})}catch(e){}}if(r.nick){const b=el.querySelector('b');if(b)b.textContent=r.nick}})});
}).observe(document.body,{childList:true,subtree:true});
/* the photo, big: the small one at once, the full photo when it has loaded */
async function bigPhoto(id,src,meta){
  document.querySelector('.mq56-big')?.remove();
  /* build 57: from the gallery the big photo also shows who found it, where, and the star button */
  let cap='';if(meta){let l='';try{l=window.mqLunitoSrc?mqLunitoSrc(meta.look||{}):''}catch(e){}
    cap=`<div class="mq57-cap"><img class="mq57-lun" alt="" src="${E(l)}"><span><b>${E(meta.nick)}</b><small>${E([meta.text,meta.country].filter(Boolean).join(', '))}${meta.at?' · '+ago(meta.at):''}</small></span>${window.mqStarBtn?mqStarBtn(meta):''}</div>`}
  const o=document.createElement('div');o.className='mq56-big';o.innerHTML=`<img alt="Sticker photo" src="${E(src||'')}"><button aria-label="Close">✕</button>${cap}`;
  o.onclick=e=>{if(e.target.closest('.mq57-cap'))return;o.remove()};document.body.appendChild(o);
  try{const r=await mqPost({action:'worldPhoto',id,player:{code:myCode()}});if(r&&r.url){const im=o.querySelector('img'),pre=new Image();pre.onload=()=>{im.src=r.url};pre.src=r.url}}catch(e){}}
window.mqBigPhoto=bigPhoto;window.mqWorldInfoReset=id=>{delete info[id]};
async function removeSight(id){
  if(!confirm('Remove this sighting and its photo from the map? The Mondinos you earned stay yours.'))return;
  try{const r=await mqPost({action:'sightDelete',id,player:{code:myCode(),name:state.user&&state.user.name}});if(!r||!r.ok)throw Error(r&&r.error||'Could not remove it')}
  catch(e){toast(e.message||'Could not remove it. Are you online?');return}
  forget([id]);try{document.dispatchEvent(new CustomEvent('mq-sight-removed',{detail:id}))}catch(e){}toast('Sighting removed 🗑')}
function forget(ids){if(!ids.length)return;const g=new Set(ids.map(String));
  const before=(state.spotted||[]).length;state.spotted=(state.spotted||[]).filter(x=>!g.has(String(x.id)));
  try{const q=JSON.parse(localStorage.getItem('mq-photo-queue')||'[]'),q2=q.filter(it=>!g.has(String(it.id).replace(/^ph-/,'')));if(q2.length!==q.length)localStorage.setItem('mq-photo-queue',JSON.stringify(q2))}catch(e){}
  if(state.spotted.length!==before){sig='';try{_save()}catch(e){}try{leafletInstance&&leafletInstance.closePopup()}catch(e){}if(typeof refreshMarkers==='function')refreshMarkers()}}
document.addEventListener('click',e=>{
  const b=e.target.closest&&e.target.closest('[data-big]');if(b){e.preventDefault();bigPhoto(b.dataset.big,b.getAttribute('src'));return}
  const d=e.target.closest&&e.target.closest('[data-sdel]');if(d){e.preventDefault();removeSight(d.dataset.sdel)}});

/* ---------- build 63: correct where a sticker was found (the finder, for 15 days; points do not change) ---------- */
const EDIT_DAYS=15;
window.mqEditIcon='<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>';
window.mqEditBtn=function(o){if(!o||!o.id)return '';const at=+o.at||0;if(at&&Date.now()-at>EDIT_DAYS*864e5)return '';
  return `<button type="button" class="mq63-edit" data-sedit="${E(String(o.id))}" data-lat="${E(o.lat==null?'':o.lat)}" data-lng="${E(o.lng==null?'':o.lng)}" data-text="${E(o.text||'')}" data-country="${E(o.country||'')}" aria-label="Correct where it was" title="Correct the place">${window.mqEditIcon}</button>`};
async function editSight(b){const id=b.dataset.sedit;if(!window.mqWhereEditor)return;try{leafletInstance&&leafletInstance.closePopup()}catch(e){}
  const v=await mqWhereEditor({lat:b.dataset.lat,lng:b.dataset.lng,text:b.dataset.text,country:b.dataset.country,title:'Correct where it was',lead:'Move the pin or fix the address. Your Mondinos stay the same.'});
  if(!v)return;
  let r;try{r=await mqPost({action:'sightMove',id,lat:v.lat,lng:v.lng,text:v.text,country:v.country,city:v.city,player:{code:myCode(),name:state.user&&state.user.name}});if(!r||!r.ok)throw Error(r&&r.error||'Could not save it')}
  catch(e){toast(e.message||'Could not save it. Are you online?');return}
  const o=(state.spotted||[]).find(x=>String(x.id)===String(id));
  if(o){o.lat=r.lat;o.lng=r.lng;o.exactAddress=r.text;o.addressParts=Object.assign({},o.addressParts,{country:r.country})}
  sig='';try{_save()}catch(e){}try{if(typeof refreshMarkers==='function')refreshMarkers()}catch(e){}
  try{document.dispatchEvent(new CustomEvent('mq-sight-moved',{detail:r}))}catch(e){}
  toast('Place corrected 📍')}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-sedit]');if(b){e.preventDefault();e.stopPropagation();editSight(b)}},true);

/* ---------- triggers ---------- */
const _save=save;let t=null;
save=function(){const r=_save.apply(this,arguments);clearTimeout(t);t=setTimeout(push,2500);return r};
setTimeout(()=>{push();pull()},3500);
setInterval(()=>{if(!document.hidden){push();pull()}},20000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){push();pull()}});
window.mqWorld={push,pull,redraw};
})();
