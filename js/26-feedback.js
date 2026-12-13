/* MondQuest · every reported action shows up in the game at once: map flies to it, pin pulses, message says what happened. */
(function(){'use strict';
function whenMap(cb,n){n=n||0;
  try{if((currentView==='menu'||currentView==='map')&&leafletInstance&&leafletInstance.getContainer&&document.body.contains(leafletInstance.getContainer())&&leafletInstance._loaded){cb();return}}catch(e){}
  if(n<50)setTimeout(()=>whenMap(cb,n+1),160)}
function pulse(lat,lng){try{const ic=L.divIcon({className:'mq26-pulse',html:'<i></i><i></i><b></b>',iconSize:[64,64],iconAnchor:[32,32]});
  const m=L.marker([lat,lng],{icon:ic,interactive:false,zIndexOffset:900}).addTo(leafletInstance);setTimeout(()=>{try{leafletInstance.removeLayer(m)}catch(e){}},7000)}catch(e){}}
/* kind: 'place' | 'sticker' | 'drop' */
window.mqCelebrate=function(o){
  try{if(o.kind==='sticker')showSpottedMarkers=true;else showPlaceMarkers=true}catch(e){}
  if(currentView!=='menu'&&currentView!=='map')go('map');
  whenMap(()=>{try{refreshMarkers()}catch(e){}
    const lat=+o.lat,lng=+o.lng;
    if(Number.isFinite(lat)&&Number.isFinite(lng)){try{leafletInstance.setView([lat,lng],Math.max(leafletInstance.getZoom()||0,16),{animate:true})}catch(e){}
      pulse(lat,lng);
      setTimeout(()=>{try{const m=(leafletMarkers||[]).find(x=>x.getLatLng&&Math.abs(x.getLatLng().lat-lat)<1e-6&&Math.abs(x.getLatLng().lng-lng)<1e-6&&x.getPopup&&x.getPopup());if(m&&o.popup)m.openPopup()}catch(e){}},700)}});
  if(o.msg)setTimeout(()=>{try{toast(o.msg)}catch(e){}},350);
  try{if(window.mqSheet&&mqSheet.sync)setTimeout(()=>mqSheet.sync(),600)}catch(e){}};
/* Edits of a place you added: send them to everyone (kept and retried until the server has them) */
const EQ='mq-place-edits',eqGet=()=>{try{return JSON.parse(localStorage.getItem(EQ)||'{}')}catch(e){return{}}},eqSet=o=>{try{localStorage.setItem(EQ,JSON.stringify(o))}catch(e){}};
function queueEdit(p){const q=eqGet();q[p.id]={id:p.id,name:p.name,type:p.type,posterSize:p.posterSize,address:p.address||'',lat:p.lat,lng:p.lng,spot:p.spot||'',notes:p.notes||''};eqSet(q);flushEdits()}
let fl=false;
async function flushEdits(){if(fl||!state.user||!navigator.onLine||!window.mqPost)return;const q=eqGet(),ids=Object.keys(q);if(!ids.length)return;fl=true;
  try{for(const id of ids){const r=await mqPost({action:'placeEdit',player:{code:state.user.code,name:state.user.name},place:q[id]});
    if(r&&(r.ok||/not found|Only the player/i.test(r.error||''))){const c=eqGet();delete c[id];eqSet(c)}}}catch(e){}finally{fl=false}}
setInterval(flushEdits,20000);setTimeout(flushEdits,5000);
/* New place: needs a pin; try the address first, never save a place that cannot be shown on the map */
const _snp=saveNewPlace;
saveNewPlace=function(form){
  const edit=!!form.dataset.edit;
  const hasPin=()=>mapDraft&&Number.isFinite(+mapDraft.lat)&&Number.isFinite(+mapDraft.lng)&&mapDraft.lat!==null;
  const run=()=>{const n0=state.places.length;_snp(form);
    if(edit){const p=state.places.find(x=>x.id===form.dataset.edit);if(p&&!p.retired&&!/^seed-/.test(p.id))queueEdit(p)}
    if(!edit&&state.places.length>n0){const p=state.places[state.places.length-1];
      mqCelebrate({kind:'place',lat:p.lat,lng:p.lng,popup:true,msg:`✨ ${p.name} is now on the map!`})}};
  if(edit||hasPin()){run();return}
  const f=form.elements;if(!(f.street&&f.street.value.trim()&&f.city&&f.city.value.trim())){_snp(form);return}
  toast('Finding that address on the map…');
  geocodeQuery(f.country.value,f.street.value,f.city.value).then(pos=>{mapDraft=pos;try{if(leafletInstance){leafletInstance.setView([pos.lat,pos.lng],15);drawDraftMarker(pos)}}catch(e){}run()})
   .catch(()=>toast('We could not find that address. Tap the map to drop the pin, then save again.'))};
/* Sticker found */
const _ss=submitSpotted;
submitSpotted=async function(f){const n0=(state.spotted||[]).length;await _ss(f);
  if((state.spotted||[]).length>n0){const s=state.spotted[state.spotted.length-1];
    mqCelebrate({kind:'sticker',lat:s.lat,lng:s.lng,popup:true,msg:'🔭 Sticker found — it is on the map now!'})}};
/* Flyers / posters / stickers dropped */
const _pl=processLog;
processLog=function(form){const n0=(state.deliveries||[]).length;_pl(form);
  if((state.deliveries||[]).length>n0){const d=state.deliveries[state.deliveries.length-1],p=state.places.find(x=>x.id===d.placeId);
    const what=d.kind==='poster'?'Poster up':d.kind==='stickers'?'Stickers placed':d.kind==='restock'?'Restocked':'Flyers dropped';
    if(p)mqCelebrate({kind:'drop',lat:p.lat,lng:p.lng,popup:false,msg:`✅ ${what} · ${p.name}${d.points?' · +'+d.points+' Mondinos':''}`})}};
})();
/* Settings → Map: honest status of the neon map + a retry button (also tells us why it failed) */
(function(){const _s=window.settingsScreen;if(!_s)return;
window.settingsScreen=function(){const r=_s.apply(this,arguments);try{fillMapStatus()}catch(e){}return r};
function fillMapStatus(){const box=document.querySelector('[data-mq27-map]');if(!box||!window.mqMapStatus)return;
  const st=mqMapStatus();const ok=st.neon?'🌙 Night map is on':(st.raster?'🗺️ Showing the standard map':'⏳ Night map is loading…');
  box.innerHTML=`<div class="set-row"><div><b>${ok}</b><small>${st.neon?'Everything looks right.':'The night map could not start on this device or connection. It retries by itself.'}</small></div><span class="mq25-rowbtns"><button type="button" class="button small" data-mq27-retry>Try night map</button><button type="button" class="button small" data-mq27-copy>Copy details</button></span></div>`}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-mq27-retry],[data-mq27-copy]');if(!t)return;
  if(t.hasAttribute('data-mq27-retry')){mqMapRetry();t.textContent='Trying…';setTimeout(()=>{try{fillMapStatus()}catch(x){}},6000);return}
  const st=mqMapStatus(),txt='MondQuest map · '+(st.neon?'neon':st.raster?'standard':'loading')+' · level '+st.level+' · lite '+st.lite+'\n'+st.log.join('\n')+'\n'+st.ua;
  (navigator.clipboard&&navigator.clipboard.writeText?navigator.clipboard.writeText(txt):Promise.reject()).then(()=>{t.textContent='Copied ✓'},()=>{try{prompt('Copy these details',txt)}catch(x){}})},true);
})();
/* Sticker sighting: never fail silently. The form checks itself (no hidden browser bubbles), fills what it can from the map pin, and shows progress. */
(function(){
const toTitle=s=>String(s).replace(/\b\w/g,c=>c.toUpperCase());
function guessCountry(lat,lng){try{let best='',bd=1e9;for(const [k,v] of Object.entries(COUNTRY_CENTROIDS)){const d=(v[0]-lat)**2+((v[1]-lng)*Math.cos(lat*Math.PI/180))**2;if(d<bd){bd=d;best=k}}return best?toTitle(best):''}catch(e){return''}}
function prepare(f){const lat=+f.elements.lat.value,lng=+f.elements.lng.value,has=f.elements.lat.value!==''&&isFinite(lat)&&isFinite(lng);
  if(has&&!f.elements.country.value.trim())f.elements.country.value=guessCountry(lat,lng);
  if(has&&!f.elements.exactAddress.value.trim())f.elements.exactAddress.value=`Pinned on the map (${lat.toFixed(5)}, ${lng.toFixed(5)})`;
  return has}
function fail(f,msg,el){toast(msg);let n=f.querySelector('.mq36-err');if(!n){n=document.createElement('p');n.className='mq36-err';n.setAttribute('role','alert');const b=f.querySelector('[type=submit]');b.parentNode.insertBefore(n,b)}n.textContent=msg;
  try{(el||n).scrollIntoView({behavior:'smooth',block:'center'});if(el&&el.focus)el.focus({preventScroll:true})}catch(e){}}
const _ss=submitSpotted;
submitSpotted=async function(f){const btn=f.querySelector('[type=submit]');if(btn&&btn.disabled)return;
  const has=prepare(f),file=f.elements.photo&&f.elements.photo.files&&f.elements.photo.files[0];
  if(!mqAgeU16()&&!file)return fail(f,'Add a photo of the sticker first (camera button).',f.querySelector('[data-photo-picker],.photo-pick'));
  if(!has&&!f.elements.country.value.trim())return fail(f,'Set the location: tap “Use my location” or tap the map.',f.querySelector('.mq-addr-here')||f.querySelector('#leaflet-map'));
  if(!f.elements.exactAddress.value.trim())return fail(f,'Type the address where you found it.',f.elements.exactAddress);
  const e=f.querySelector('.mq36-err');if(e)e.remove();
  const label=btn?btn.textContent:'';if(btn){btn.disabled=true;btn.textContent='Saving…'}
  try{await _ss(f)}finally{if(btn&&btn.isConnected){btn.disabled=false;btn.textContent=label}}};
/* the browser's own required-field check is replaced by the friendly one above */
const _sc=spottedScreen;spottedScreen=function(){const r=_sc.apply(this,arguments);try{const f=document.getElementById('spotted-form');if(f)f.noValidate=true}catch(e){}return r};
})();
/* build 46: if the phone reloads the page while the camera is open (Android does this when memory is low), the location typed or found is kept as a draft. */
(function(){
const K='mq-spot-draft',N=['exactAddress','street','city','country','lat','lng'];
function keep(f){try{const d={at:Date.now()};N.forEach(n=>{if(f.elements[n])d[n]=f.elements[n].value});if(d.lat||d.country||d.exactAddress)sessionStorage.setItem(K,JSON.stringify(d))}catch(e){}}
document.addEventListener('input',e=>{const f=e.target.closest&&e.target.closest('#spotted-form');if(f)setTimeout(()=>keep(f),0)},true);
document.addEventListener('change',e=>{const f=e.target.closest&&e.target.closest('#spotted-form');if(f)setTimeout(()=>keep(f),0)},true);
document.addEventListener('click',e=>{const f=e.target.closest&&e.target.closest('#spotted-form');if(f)setTimeout(()=>keep(f),2500)},true);   // after "Use my location" or a map tap
const _sc=spottedScreen;spottedScreen=function(){const r=_sc.apply(this,arguments);try{const f=document.getElementById('spotted-form'),d=JSON.parse(sessionStorage.getItem(K)||'null');
  if(f&&d&&Date.now()-d.at<3600000){N.forEach(n=>{if(f.elements[n]&&d[n])f.elements[n].value=d[n]});f.dataset.mqTouched='1';
    const lat=+d.lat,lng=+d.lng;if(d.lat&&isFinite(lat)){try{mapDraft={lat,lng};const go=()=>{if(typeof leafletInstance!=='undefined'&&leafletInstance){leafletInstance.setView([lat,lng],17);drawDraftMarker({lat,lng})}};setTimeout(go,600);setTimeout(go,1600)}catch(e){}try{updateSpottedPreview()}catch(e){}}
    const n=f.querySelector('.mq-addr-note');if(n)n.textContent='We kept your location. Add the photo again if it is missing.'}}catch(e){}return r};
const _ss=submitSpotted;submitSpotted=async function(f){const n0=(state.spotted||[]).length;await _ss(f);if((state.spotted||[]).length>n0)try{sessionStorage.removeItem(K)}catch(e){}};
})();
