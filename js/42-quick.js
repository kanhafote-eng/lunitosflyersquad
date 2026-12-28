/* MondQuest · build 60: one action = one button = one screen.
   Flyers (with stickers and posters as extras) · Stickers (a photo of one you saw) · New location · Get material.
   The phone finds where you are and proposes the nearest place; you choose how many with big buttons and press Done.
   No material bag: anyone can tell us where they left Zirkus Mond material (daily limits, and the team can undo a delivery).
   Every screen reuses the game's own saving code (processLog, submitSpotted, saveNewPlace), so points, sync and the map
   celebration work exactly as before. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const P=()=>CONFIG.points||{};
const SVG=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const ICONS={
 flyers:SVG('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>'),
 poster:SVG('<rect x="5" y="4" width="14" height="17" rx="1.5"/><path d="M12 2v3"/><path d="m8 16 3-4 2 2.5 1.5-2L17 16z"/>'),
 stickers:SVG('<path d="m12 3 2.6 5.4 5.9.8-4.3 4.1 1 5.9L12 16.4 6.8 19.2l1-5.9-4.3-4.1 5.9-.8z"/>'),
 found:SVG('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/><path d="m10.5 7.4 1 2 2.1.3-1.5 1.5.4 2.1-2-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/>'),
 place:SVG('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><path d="M12 7v6M9 10h6"/>'),
 get:SVG('<path d="M3 20 12 4l9 16z"/><path d="M12 4v16M8 20l4-7 4 7"/>'),
 gallery:SVG('<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/><path d="m3 17 4-4 4 4 2-2 4 4"/><circle cx="12.5" cy="11" r="1.2"/>')};
window.mqQuickIcons=ICONS;
const K={
 flyers:{view:'q-flyers',title:'Flyers',lead:'Where in Berlin did you leave Zirkus Mond flyers?',mat:'flyers',log:'drop',qty:[5,10,20,50],def:10,unit:'flyers',col:'#FFD23F'},
 found:{view:'q-found',title:'Stickers',lead:'Seen a Zirkus Mond sticker? Anywhere in the world: snap it!',col:'#FF6B8B'},
 place:{view:'q-place',title:'New location',lead:'A café, shop or bar in Berlin that welcomes our flyers.',col:'#5CF2C8'},
 get:{view:'q-get',title:'Get material',lead:'Flyers, posters and stickers are free at Zirkus Mond.',col:'#FFD666'}};
window.mqQuick=K;
/* build 62: stickers and posters are extras of the Flyers screen (they were separate actions) */
const EX={stickers:{log:'stickers',label:'I also stuck stickers',qty:[1,3,5,10],def:3,pts:()=>P().stickerPerItem||1},
 posters:{log:'poster',label:'I also put up a poster',qty:[1,2,3],def:1,pts:()=>P().posterPerItem||20}};
const EXV={'q-stickers':'stickers','q-poster':'posters'};
/* flyers and new locations count only in Berlin; stickers can be reported anywhere */
const inBerlin=p=>!!p&&+p.lat>52.30&&+p.lat<52.72&&+p.lng>13.00&&+p.lng<13.80;
window.mqInBerlin=inBerlin;
const VIEWS={};Object.keys(K).forEach(k=>VIEWS[K[k].view]=k);
let Q=null;
const u16=()=>{try{return !!(window.mqAgeU16&&mqAgeU16())}catch(e){return false}};
const distM=(a,b)=>haversineKm(a,b)*1000;
const fmtM=m=>m<1000?Math.round(m/5)*5+' m':(m/1000).toFixed(1)+' km';
const typeIc=t=>{try{return typeMeta(t)[1]}catch(e){return '📍'}};
function reward(){const k=Q.kind,p=P(),n=Q.qty||0;
  if(k==='flyers'){let r=n*(p.deliverPerItem||.2);Object.keys(EX).forEach(x=>{if(Q.ex[x])r+=Q.ex[x]*EX[x].pts()});return Math.round(r*10)/10}
  if(k==='place')return p.discover||10;
  return null}
/* ---------- where are you? ---------- */
function places(){try{return activePlaces().filter(p=>Number.isFinite(+p.lat)&&Number.isFinite(+p.lng))}catch(e){return []}}
function nearest(){if(!Q.pos){Q.near=[];return}Q.near=places().map(p=>({p,d:distM(Q.pos,{lat:+p.lat,lng:+p.lng})})).filter(x=>x.d<=150).sort((a,b)=>a.d-b.d).slice(0,4);
  if(Q.kind==='flyers'){if(!Q.fixedPlace&&(!Q.placeId||Q.placeId==='new'||!Q.near.some(x=>x.p.id===Q.placeId)))Q.placeId=Q.near.length?Q.near[0].p.id:'new'}}
function locate(){Q.status='locating';paintWhere();
  const go2=(pos,acc)=>{if(!Q||Q.lock)return;Q.pos=pos;Q.acc=acc;Q.status='ok';nearest();paintWhere();mapTo(true);lookup()};
  /* build 63: two questions at once. The network position comes in a second or two and moves the map to you;
     the GPS position (fresh, at most 5 s old) follows and makes it precise. */
  const G=navigator.geolocation,my=Q;let got=false,left=2;
  if(!G){Q.status='fail';paintWhere();return}
  const ok=fine=>p=>{if(Q!==my)return;if(fine||!got||(p.coords.accuracy||1e9)<(Q.acc||1e9)){got=true;go2({lat:p.coords.latitude,lng:p.coords.longitude},p.coords.accuracy)}},
    no=e=>{if(Q!==my)return;if(--left>0&&!(e&&e.code===1))return;if(!got){Q.status=e&&e.code===1?'denied':'fail';Q.err=e;paintWhere()}};
  try{G.getCurrentPosition(ok(false),no,{enableHighAccuracy:false,timeout:10000,maximumAge:60000});
    G.getCurrentPosition(ok(true),no,{enableHighAccuracy:true,timeout:20000,maximumAge:5000})}catch(e){Q.status='fail';paintWhere()}}
/* the "Use my location" button on the map: trust the phone again, even after typing or tapping the map */
function relocate(){if(!Q)return;Q.lock=false;Q.manual=false;Q.typed=false;const inp=document.querySelector('.q-addrin');if(inp){inp.value='';inp.dataset.auto='1'}locate()}
let lk=0;
function lookup(){if(!Q||!Q.pos||!window.mqAddr)return;const n=++lk,pos=Q.pos;Q.addr=null;mqAddr.reverse(pos.lat,pos.lng).then(a=>{if(!Q||n!==lk)return;Q.addr=a;paintWhere();
    if(Q.kind==='place'){const f=document.querySelector('.q-name');if(f&&!f.value&&a.venue){f.value=a.venue;Q.name=a.venue}}}).catch(()=>{})}
function addrLine(){const a=Q.addr;if(!a)return Q.pos?'Your spot on the map':'';return [a.venue,a.line,a.city].filter((x,i,r)=>x&&r.indexOf(x)===i).join(', ')||'Your spot on the map'}
/* the small map: shows you and the places around; tap it to move your spot */
function mapInit(){const el=document.getElementById('q-map'),Lf=window.L;if(!el||!Lf||!Lf.map)return;
  try{const lp=window.mqLastPos&&mqLastPos(864e5),c=Q.pos||(Q.fixedPlace?{lat:+Q.fixedPlace.lat,lng:+Q.fixedPlace.lng}:lp||{lat:52.5030,lng:13.4557});
    /* build 63: the map opens where you were last seen (not always Berlin), with the neon look */
    Q.map=Lf.map(el,{zoomControl:Q.kind==='found',attributionControl:true,tap:true}).setView([c.lat,c.lng],Q.pos||Q.fixedPlace?17:lp?15:12);
    const t=(window.mqTileChain?mqTileChain():[{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',attribution:'© OpenStreetMap'}])[0];
    Lf.tileLayer(t.url,{attribution:t.attribution,maxZoom:19,subdomains:t.subdomains==null?'abc':t.subdomains}).addTo(Q.map);
    if(window.mqNeonUpgrade)mqNeonUpgrade(Q.map);
    if(Q.kind!=='place'&&Q.kind!=='found')places().forEach(p=>{const m=Lf.circleMarker([+p.lat,+p.lng],{radius:7,color:'#1f4fa8',weight:2,fillColor:'#FFD666',fillOpacity:.9}).addTo(Q.map);m.on('click',()=>{if(!Q)return;Q.placeId=p.id;Q.fixedPlace=null;paintWhere()})});
    Q.map.on('click',e=>setByHand(e.latlng));
    setTimeout(()=>{try{Q&&Q.map&&Q.map.invalidateSize()}catch(e){}},200)}catch(e){Q.map=null}}
function setByHand(ll){if(!Q)return;Q.pos={lat:ll.lat,lng:ll.lng};Q.acc=0;Q.status='ok';Q.manual=true;Q.typed=false;Q.lock=true;Q.fixedPlace=null;const inp=document.querySelector('.q-addrin');if(inp&&inp.dataset.auto!=='0')inp.value='';nearest();mapTo(false);paintWhere();lookup()}
function mapTo(center){if(!Q||!Q.map||!Q.pos)return;const Lf=window.L;try{if(Q.me)Q.me.setLatLng([Q.pos.lat,Q.pos.lng]);else{const drag=Q.kind==='found'||Q.kind==='place';
    /* build 63: for a sticker or a new location the pin can be dragged */
    Q.me=Lf.marker([Q.pos.lat,Q.pos.lng],{draggable:drag,autoPan:drag,icon:drag?Lf.divIcon({className:'mq63-pin',html:'<i></i>',iconSize:[30,40],iconAnchor:[15,38]}):Lf.divIcon({className:'q-me',html:'<i></i>',iconSize:[22,22],iconAnchor:[11,11]}),zIndexOffset:900}).addTo(Q.map);
    if(drag)Q.me.on('dragend',()=>setByHand(Q.me.getLatLng()))}
  if(center)Q.map.setView([Q.pos.lat,Q.pos.lng],17)}catch(e){}}
function whereHtml(){const k=Q.kind,st=Q.status;
  let head=st==='locating'?'<p class="q-status">📍 Finding where you are…</p>':st==='denied'?`<p class="q-status warn">Your location is switched off. Type the address above or tap the map where you are. <button type="button" class="q-link" data-qhelp>How to switch it on</button></p>`:st==='fail'?'<p class="q-status warn">We could not find you. Type the address above or tap the map.</p>':Q.pos||Q.fixedPlace?`<p class="q-status">📍 ${E(Q.fixedPlace&&!Q.pos?Q.fixedPlace.name:addrLine())}${Q.manual?` <small>(${Q.typed?'typed':'set on the map'})</small>`:''}</p>`:'';
  if(k==='found'||k==='place'){let twin='';if(k==='place'&&Q.pos){const t=places().map(p=>({p,d:distM(Q.pos,{lat:+p.lat,lng:+p.lng})})).filter(x=>x.d<35)[0];if(t)twin=`<p class="q-hint">Already on the map, ${fmtM(t.d)} away: <b>${E(t.p.name)}</b>. If it is the same place, no need to add it.</p>`}
    return head+`<p class="q-hint">${k==='found'?'Not exactly there? Drag the pin, or tap the map where the sticker is.':'Drag the pin, or tap the map to move it.'}</p>`+twin}
  const chips=[];if(Q.fixedPlace)chips.push(`<button type="button" class="q-chip on" data-pl="${E(Q.fixedPlace.id)}">${typeIc(Q.fixedPlace.type)} ${E(Q.fixedPlace.name)}</button>`);
  Q.near.forEach(x=>{if(Q.fixedPlace&&x.p.id===Q.fixedPlace.id)return;chips.push(`<button type="button" class="q-chip${Q.placeId===x.p.id?' on':''}" data-pl="${E(x.p.id)}">${typeIc(x.p.type)} ${E(x.p.name)} <small>${fmtM(x.d)}</small></button>`)});
  if(Q.pos)chips.push(`<button type="button" class="q-chip${Q.placeId==='new'?' on':''}" data-pl="new">📍 Somewhere else here <small>new spot</small></button>`);
  const chosen=Q.placeId&&Q.placeId!=='new'&&!Q.near.some(x=>x.p.id===Q.placeId)&&!(Q.fixedPlace&&Q.fixedPlace.id===Q.placeId)?places().find(p=>p.id===Q.placeId):null;
  if(chosen)chips.unshift(`<button type="button" class="q-chip on" data-pl="${E(chosen.id)}">${typeIc(chosen.type)} ${E(chosen.name)}</button>`);
  return head+(chips.length?`<div class="q-chips" role="group" aria-label="Where">${chips.join('')}</div>`:'')+(Q.placeId==='new'?'<p class="q-hint">We add this spot to the map for you. The circus team checks new spots.</p>':'')+
   ''}   /* build 61: the Address field above also finds the places on the map */
function searchList(){const t=(Q.find||'').toLowerCase().trim(),L=places().filter(p=>!t||String(p.name).toLowerCase().includes(t)||String(p.address||'').toLowerCase().includes(t));
  if(Q.pos)L.sort((a,b)=>distM(Q.pos,{lat:+a.lat,lng:+a.lng})-distM(Q.pos,{lat:+b.lat,lng:+b.lng}));else L.sort((a,b)=>String(a.name).localeCompare(String(b.name)));
  return L.slice(0,12).map(p=>`<li><button type="button" data-pick="${E(p.id)}">${typeIc(p.type)} <b>${E(p.name)}</b><small>${E(addressText(p))}</small></button></li>`).join('')||'<li class="q-hint">No place with that name.</li>'}
function paintWhere(){const el=document.querySelector('.q-where');if(!el||!Q)return;el.innerHTML=whereHtml();bindWhere(el);paintDone()}
function bindWhere(el){el.querySelectorAll('[data-pl]').forEach(b=>b.onclick=()=>{Q.placeId=b.dataset.pl;paintWhere();const p=places().find(x=>x.id===Q.placeId);if(p&&Q.map)try{Q.map.setView([+p.lat,+p.lng],17)}catch(e){}});
  const s=el.querySelector('[data-qsearch]');if(s)s.onclick=()=>{Q.search=!Q.search;paintWhere();const i=document.querySelector('.q-find');if(i)i.focus()};
  const i=el.querySelector('.q-find');if(i)i.oninput=()=>{Q.find=i.value;const ul=el.querySelector('.q-search ul');if(ul){ul.innerHTML=searchList();bindPick(el)}};bindPick(el);
  const h=el.querySelector('[data-qhelp]');if(h)h.onclick=()=>{try{mqLocateHelp(Q.err||{code:1});const r=document.querySelector('.mq49-help [data-retry]');if(r)r.onclick=()=>{document.querySelector('.mq49-help')?.remove();relocate()}}catch(e){}}}
function bindPick(el){el.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{Q.placeId=b.dataset.pick;Q.search=false;Q.find='';paintWhere();const p=places().find(x=>x.id===Q.placeId);if(p&&Q.map)try{Q.map.setView([+p.lat,+p.lng],17)}catch(e){}})}
/* ---------- the screens ---------- */
function qtyHtml(){const k=K[Q.kind];return `<h2 class="q-h">How many ${k.unit}?</h2><div class="q-qty" role="group" aria-label="How many">${k.qty.map(n=>`<button type="button" class="q-n${Q.qty===n?' on':''}" data-qn="${n}">${n}</button>`).join('')}
  <span class="q-step"><button type="button" data-qd="-1" aria-label="One less">−</button><b>${Q.qty}</b><button type="button" data-qd="1" aria-label="One more">+</button></span></div>`}
function exHtml(){return `<h2 class="q-h">Extras <small>(optional)</small></h2>`+Object.keys(EX).map(x=>{const d=EX[x],v=Q.ex[x];
  return `<div class="q-ex${v?' on':''}"><button type="button" class="q-xt" data-qx="${x}" aria-pressed="${v?'true':'false'}"><span class="q-box" aria-hidden="true">${v?'✓':''}</span>${ICONS[x==='posters'?'poster':'stickers']}<b>${E(d.label)}</b><small>+${d.pts()} each</small></button>
   ${v?`<div class="q-qty" role="group" aria-label="How many ${x}">${d.qty.map(n=>`<button type="button" class="q-n${v===n?' on':''}" data-qxn="${x}:${n}">${n}</button>`).join('')}<span class="q-step"><button type="button" data-qxd="${x}:-1" aria-label="One less">−</button><b>${v}</b><button type="button" data-qxd="${x}:1" aria-label="One more">+</button></span></div>`:''}</div>`}).join('')}
function photoHtml(required){if(u16())return '';return `<label class="q-photo${required?' big':''}${Q.preview?' has':''}"><input type="file" accept="image/*" ${required?'capture="environment"':''} class="q-file" aria-label="${required?'Take a photo of the sticker':'Add a photo'}">
  ${Q.preview?`<img src="${E(Q.preview)}" alt="Your photo">`:`<span>${window.cameraIcon?cameraIcon():'📷'}</span>`}<b>${Q.preview?'Change photo':required?'Take a photo of the sticker':'Add a photo (optional)'}</b>${!required&&Q.kind==='poster'?`<small>+${P().deliveryPhoto||2} Mondinos</small>`:''}</label>`}
function doneLabel(){const r=reward();if(Q.kind==='found')return '✓ Done';return '✓ Done'+(r?` · +${r} Mondinos`:'')}
function spotPos(){if(Q.placeId&&Q.placeId!=='new'){const p=places().find(x=>x.id===Q.placeId)||Q.fixedPlace;if(p)return{lat:+p.lat,lng:+p.lng}}return Q.pos}
function ready(){const k=Q.kind;if(k==='found')return !!Q.pos&&(u16()||!!Q.file)&&(u16()||Q.consent);if(k==='place')return !!Q.pos&&inBerlin(Q.pos)&&!!(Q.name||'').trim()&&!!Q.type;if(k==='get')return true;return !!Q.qty&&!!Q.placeId&&(Q.placeId!=='new'||!!Q.pos)&&inBerlin(spotPos())}
function paintDone(){const b=document.querySelector('.q-done');if(!b||!Q)return;b.disabled=!ready()||!!Q.busy;b.textContent=Q.busy?'Saving…':doneLabel();
  const why=document.querySelector('.q-why');if(why){const k=Q.kind;why.textContent=ready()?'':k==='found'?(!Q.file&&!u16()?'Take the photo first.':!Q.pos?'Tap the map where the sticker is.':!Q.consent&&!u16()?'Tick “Sounds good!” so we can show your photo.':''):k==='place'?(!(Q.name||'').trim()?'Give the place a name.':!Q.type?'Choose what kind of place it is.':!Q.pos?'Tap the map where the place is.':!inBerlin(Q.pos)?'New locations are for Berlin only. Seen a sticker? Use Stickers: it works everywhere.':''):(!Q.placeId?'Choose where, or tap the map.':!inBerlin(spotPos())?'Flyers count only in Berlin. Seen a sticker? Use Stickers: it works everywhere.':'')}}
function screen(kind,opt){opt=opt||{};destroy();const k=K[kind];
  Q={kind,ex:{stickers:0,posters:0},status:'',pos:null,near:[],placeId:null,qty:k.def||0,file:null,preview:'',addr:null,name:'',type:'',spot:'',consent:false,busy:false,search:false,find:''};
  if(opt.ex&&EX[opt.ex])Q.ex[opt.ex]=EX[opt.ex].def;
  if(opt.placeId){const p=places().find(x=>x.id===opt.placeId);if(p){Q.fixedPlace=p;Q.placeId=p.id}}
  currentView=k.view;
  const ic=ICONS[kind==='get'?'get':kind];
  let body='';
  if(kind==='get'){const pts=(()=>{try{return (window.mqPoints&&mqPoints())||[]}catch(e){return []}})(),hq=pts[0];
    body=`<ol class="q-steps"><li><b>Come to Zirkus Mond</b><span>${E(hq&&hq.name||'Zirkus Mond')}${hq&&hq.address?' · '+E(hq.address):''}. Ask the team for flyers, posters and stickers. They are free.</span></li>
      <li><b>Leave them around town</b><span>In cafés, shops, bars, community centres… Always ask before you leave them.</span></li>
      <li><b>Tell us with one tap</b><span>Open <b>Flyers</b> in the side menu. Stickers and posters you put up go in the same form. You earn Mondinos for each one.</span></li></ol>
      ${pts.length>1?`<h2 class="q-h">Where to pick them up</h2><ul class="q-points">${pts.map(p=>`<li>${p.main||p.id==='hq'?'🎪':'🌙'} <b>${E(p.name||'')}</b>${p.address?`<small>${E(p.address)}</small>`:''}</li>`).join('')}</ul>`:''}
      <div class="q-row"><button type="button" class="button primary q-go" data-view="q-flyers">${ICONS.flyers} Flyers</button></div>
      <button type="button" class="q-link" data-view="pickup">At the circus right now? Show your QR to the team: +${P().pickup||5} Mondinos</button>`}
  else{const where=`<div class="q-mapbox${kind==='found'?' big':''}"><div id="q-map" class="q-map" aria-label="Map: tap to set the spot"></div><button type="button" class="q-loc" data-qloc>📍 Use my location</button></div>
      <div class="q-addr"><label class="q-field"><span>Address</span><input class="q-addrin" type="search" enterkeyhint="search" placeholder="Street and number, or the name of a place" autocomplete="off" aria-autocomplete="list" aria-controls="q-sugg"></label><ul class="q-sugg" id="q-sugg" role="listbox" hidden></ul></div>
      <div class="q-where" aria-live="polite"></div>`;
    if(kind==='found')body=`${photoHtml(true)}${u16()?'':`<div class="q-consent">${window.mqPhotoConsentBox?mqPhotoConsentBox():''}</div>`}<h2 class="q-h">Where was it?</h2>${where}`;
    else if(kind==='place')body=`<label class="q-field"><span>Name of the place</span><input class="q-name" maxlength="70" placeholder="e.g. Kiez Kaffee" autocomplete="off"></label>
      <h2 class="q-h">What kind of place?</h2><div class="q-chips q-types" role="group" aria-label="Kind of place">${(CONFIG.types||[]).map(([id,em,l])=>`<button type="button" class="q-chip" data-qt="${E(id)}">${em} ${E(l)}</button>`).join('')}</div>
      <h2 class="q-h">Where is it?</h2>${where}
      <label class="q-field"><span>Where do you leave material? <small>(optional)</small></span><input class="q-spot" maxlength="140" placeholder="e.g. on the table by the door, ask the barista"></label>`;
    else body=`<h2 class="q-h">Where?</h2>${where}<div class="q-qtybox">${qtyHtml()}</div><div class="q-exbox">${exHtml()}</div>`}
  shell(`<section class="card q-card" style="--qc:${k.col}"><button class="button quiet small" data-view="menu">← Map</button>
    <header class="q-head"><span class="q-ic">${ic}</span><div><h1>${E(k.title)}</h1><p>${E(k.lead)}</p></div></header>${body}
    ${kind==='get'?'':`<p class="q-why" role="status"></p><button type="button" class="button primary q-done" disabled>${doneLabel()}</button>`}</section>`);
  const root=document.querySelector('.q-card');if(!root)return;
  if(kind!=='get'){mapInit();paintWhere();if(Q.fixedPlace){try{Q.map&&Q.map.setView([+Q.fixedPlace.lat,+Q.fixedPlace.lng],17)}catch(e){}}locate()}
  bind(root);paintDone()}
/* ---------- build 61: type an address; suggestions come from the places on the map and from real addresses ---------- */
let sugT=0,sugAbort=null,sugN=0;
const placeAddr=p=>({venue:p.name,line:(p.addressParts&&p.addressParts.street)||'',city:(p.addressParts&&p.addressParts.city)||'',country:(p.addressParts&&p.addressParts.country)||''});
function suggest(q){const ul=document.querySelector('.q-sugg');if(!ul||!Q)return;q=q.trim();clearTimeout(sugT);if(sugAbort)try{sugAbort.abort()}catch(e){}
  if(q.length<2){ul.hidden=true;ul.innerHTML='';return}
  const t=q.toLowerCase(),loc=places().filter(p=>String(p.name).toLowerCase().includes(t)||String(addressText(p)||'').toLowerCase().includes(t)).slice(0,4);
  const draw=(addrs,busy)=>{if(!Q)return;Q.sugg={loc,addrs};ul.hidden=false;ul.innerHTML=loc.map((p,i)=>`<li role="option"><button type="button" data-sp="${i}">${typeIc(p.type)} <b>${E(p.name)}</b><small>${E(addressText(p))}</small></button></li>`).join('')+
    addrs.map((a,i)=>`<li role="option"><button type="button" data-sa="${i}">📍 <b>${E(a.venue||a.line||a.city)}</b><small>${E([a.venue?a.line:'',a.city,a.country].filter(Boolean).join(', '))}</small></button></li>`).join('')+
    (busy?'<li class="q-hint">Looking for addresses…</li>':(!loc.length&&!addrs.length?'<li class="q-hint">Nothing found. Try the street and number.</li>':''));
    ul.querySelectorAll('[data-sp]').forEach(b=>b.onclick=()=>pickSug(Q.sugg.loc[+b.dataset.sp],true));ul.querySelectorAll('[data-sa]').forEach(b=>b.onclick=()=>pickSug(Q.sugg.addrs[+b.dataset.sa],false))};
  draw([],q.length>=3);if(q.length<3||!window.mqAddr)return;
  const n=++sugN;sugT=setTimeout(async()=>{try{sugAbort=new AbortController();const r=await mqAddr.search(q,sugAbort.signal,biasPos());if(n===sugN)draw((r||[]).slice(0,5),false)}catch(e){if(n===sugN&&!(e&&e.name==='AbortError'))draw([],false)}},350)}
/* build 63: search near the pin (or the middle of the small map), not near Berlin */
function biasPos(){if(Q&&Q.pos)return Q.pos;try{const c=Q&&Q.map&&Q.map.getCenter();if(c)return{lat:c.lat,lng:c.lng}}catch(e){}return null}
/* before typing anything: the addresses around the pin */
function nearSug(){const ul=document.querySelector('.q-sugg'),p=Q&&Q.pos;if(!ul||!p||!window.mqAddr||!mqAddr.nearby)return;clearTimeout(sugT);if(sugAbort)try{sugAbort.abort()}catch(e){}
  const n=++sugN;Q.sugg={loc:[],addrs:[]};ul.hidden=false;ul.innerHTML='<li class="q-hint">Addresses near you…</li>';
  sugAbort=new AbortController();mqAddr.nearby(p.lat,p.lng,sugAbort.signal).then(r=>{if(!Q||n!==sugN)return;Q.sugg={loc:[],addrs:r||[]};
    ul.innerHTML=(r&&r.length?'<li class="q-hint">Near you</li>':'<li class="q-hint">No address found nearby. Type the street and number.</li>')+(r||[]).map((a,i)=>`<li role="option"><button type="button" data-sa="${i}">📍 <b>${E(a.venue||a.line||a.city)}</b><small>${E([a.venue?a.line:'',a.city,a.country].filter(Boolean).join(', '))}</small></button></li>`).join('');
    ul.querySelectorAll('[data-sa]').forEach(b=>b.onclick=()=>pickSug(Q.sugg.addrs[+b.dataset.sa],false))}).catch(e=>{if(Q&&n===sugN&&!(e&&e.name==='AbortError'))ul.hidden=true})}
function pickSug(x,isPlace){if(!Q||!x)return;const ul=document.querySelector('.q-sugg'),inp=document.querySelector('.q-addrin');if(ul){ul.hidden=true;ul.innerHTML=''}
  if(isPlace){Q.pos={lat:+x.lat,lng:+x.lng};Q.addr=placeAddr(x);if(K[Q.kind].mat){Q.placeId=x.id;Q.fixedPlace=null}if(inp)inp.value=x.name}
  else{Q.pos={lat:+x.lat,lng:+x.lng};Q.addr=x;if(inp)inp.value=[x.venue,x.line,x.city].filter((v,i,r)=>v&&r.indexOf(v)===i).join(', ');
    if(Q.kind==='place'&&x.venue&&!(Q.name||'').trim()){Q.name=x.venue;const f=document.querySelector('.q-name');if(f)f.value=x.venue}}
  Q.status='ok';Q.manual=true;Q.typed=true;Q.lock=true;nearest();if(isPlace&&K[Q.kind].mat)Q.placeId=x.id;mapTo(true);paintWhere()}
function bind(root){
  const ai=root.querySelector('.q-addrin');if(ai){ai.oninput=()=>{ai.dataset.auto='0';if(!ai.value.trim())nearSug();else suggest(ai.value)};ai.onfocus=()=>{if(!ai.value.trim())nearSug()};
    if(!window.__mq63sg){window.__mq63sg=1;document.addEventListener('click',e=>{const ul=document.querySelector('.q-sugg');if(ul&&!ul.hidden&&!(e.target.closest&&e.target.closest('.q-addr')))ul.hidden=true},{capture:true})}ai.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();const b=document.querySelector('.q-sugg button');if(b)b.click()}}}
  root.querySelectorAll('[data-qloc]').forEach(b=>b.onclick=()=>relocate());
  root.querySelectorAll('[data-qn]').forEach(b=>b.onclick=()=>{Q.qty=+b.dataset.qn;rePaintQty()});
  root.querySelectorAll('[data-qd]').forEach(b=>b.onclick=()=>{Q.qty=Math.max(1,Math.min(999,(Q.qty||0)+(+b.dataset.qd)));rePaintQty()});
  root.querySelectorAll('[data-qx]').forEach(b=>b.onclick=()=>{const x=b.dataset.qx;Q.ex[x]=Q.ex[x]?0:EX[x].def;rePaintEx()});
  root.querySelectorAll('[data-qxn]').forEach(b=>b.onclick=()=>{const [x,n]=b.dataset.qxn.split(':');Q.ex[x]=+n;rePaintEx()});
  root.querySelectorAll('[data-qxd]').forEach(b=>b.onclick=()=>{const [x,d]=b.dataset.qxd.split(':');Q.ex[x]=Math.max(1,Math.min(999,(Q.ex[x]||0)+(+d)));rePaintEx()});
  root.querySelectorAll('[data-qt]').forEach(b=>b.onclick=()=>{Q.type=b.dataset.qt;root.querySelectorAll('[data-qt]').forEach(x=>x.classList.toggle('on',x===b));paintDone()});
  const nm=root.querySelector('.q-name');if(nm)nm.oninput=()=>{Q.name=nm.value;paintDone()};
  const sp=root.querySelector('.q-spot');if(sp)sp.oninput=()=>{Q.spot=sp.value};
  const ok=root.querySelector('[name="photoOk"]');if(ok){ok.onchange=()=>{Q.consent=ok.checked;paintDone()};Q.consent=ok.checked}
  const f=root.querySelector('.q-file');if(f)f.onchange=async()=>{const file=f.files&&f.files[0];if(!file)return;
    try{Q.preview=await compactImage(file,480,.7);Q.thumb=await compactImage(file);Q.file=file;Q.fileEl=f;const lab=f.closest('.q-photo');lab.classList.add('has');lab.querySelector('span,img').outerHTML=`<img src="${E(Q.preview)}" alt="Your photo">`;lab.querySelector('b').textContent='Change photo';paintDone();paintDoneReward()}
    catch(e){toast(e.message||'That photo did not work. Try another one.')}};
  const d=root.querySelector('.q-done');if(d)d.onclick=submit}
function rePaintQty(){const b=document.querySelector('.q-qtybox');if(b){b.innerHTML=qtyHtml();bind(b)}paintDone()}
function rePaintEx(){const b=document.querySelector('.q-exbox');if(b){b.innerHTML=exHtml();bind(b)}paintDone()}
function paintDoneReward(){paintDone()}
function destroy(){if(Q&&Q.map){try{Q.map.remove()}catch(e){}}Q=null}
/* ---------- saving: the game's own code does the work ---------- */
function newSpot(){const a=Q.addr||{},now=Date.now(),code=String(state.user.code||state.user.id||''),street=a.line||a.venue||'';
  const name=(a.venue||(street?'Spot at '+street:'Spot near you')).slice(0,70);
  const p={id:uid(),name,address:[street,a.city,a.country].filter(Boolean).join(', '),addressParts:{street,city:a.city||'',country:a.country||''},type:'other',spot:'',notes:'Added while leaving material.',posterSize:'Any / Not sure',
    photo:false,discoverer:state.user.name,discovererCode:code,discovererSnapshot:playerSnapshot(),createdAt:now,lastUpdated:now,status:'needs',lat:Q.pos.lat,lng:Q.pos.lng,ratings:{},mine:true,quick:true};
  state.places.push(p);save();return p}
/* a copy of the chosen photo for the saving form (the one on screen stays, in case something must be fixed) */
function photoInput(){if(!Q.file)return null;const i=document.createElement('input');i.type='file';i.name='photo';
  try{const dt=new DataTransfer();dt.items.add(Q.file);i.files=dt.files;return i}catch(e){}if(Q.fileEl){Q.fileEl.name='photo';return Q.fileEl}return null}
function hiddenForm(html,cls){const f=document.createElement('form');if(cls)f.className=cls;f.hidden=true;f.innerHTML=html;document.body.appendChild(f);return f}
async function submit(){if(!Q||Q.busy||!ready())return;const k=Q.kind,kk=K[k];Q.busy=true;paintDone();
  try{
    if(k==='flyers'){let pid=Q.placeId;if(pid==='new')pid=newSpot().id;
      /* one delivery for the flyers, and one for each extra: the same rules, points and daily limits as before */
      const log=(mat,kind,n)=>{const f=hiddenForm(`<input name="submitId" value="${uid()}"><input name="${mat}" value="${n}"><input name="note" value="">`,'log-form');f.dataset.kind=kind;f.dataset.place=pid;
        const n0=(state.deliveries||[]).length;try{processLog(f)}finally{f.remove()}return (state.deliveries||[]).length>n0};
      const ex=Object.assign({},Q.ex),ok=log('flyers','drop',Q.qty);   /* saving can close this screen: read the extras first */
      if(ok){Object.keys(EX).forEach(x=>{if(ex[x])try{log(x,EX[x].log,ex[x])}catch(e){}});if(Q)done();else try{window.mqQuickDone&&mqQuickDone('flyers')}catch(e){}return}}
    else if(k==='found'){const a=Q.addr||{},inBerlin=Q.pos.lat>52.3&&Q.pos.lat<52.7&&Q.pos.lng>13.05&&Q.pos.lng<13.8;
      const country=a.country||(inBerlin?'Germany':'Unknown'),line=[a.venue,a.line,a.city].filter((x,i,r)=>x&&r.indexOf(x)===i).join(', ')||(Q.pos.lat.toFixed(5)+', '+Q.pos.lng.toFixed(5));
      const f=hiddenForm(`<input name="country" value="${E(country)}"><input name="city" value="${E(a.city||(inBerlin?'Berlin':''))}"><input name="street" value="${E(a.line||'')}"><input name="exactAddress" value="${E(line)}"><input name="lat" value="${Q.pos.lat}"><input name="lng" value="${Q.pos.lng}"><input type="checkbox" name="photoOk" ${Q.consent?'checked':''}>`);
      {const pi=photoInput();if(pi)f.appendChild(pi)}
      const n0=(state.spotted||[]).length;await submitSpotted(f);f.remove();
      if((state.spotted||[]).length>n0){done();return}}
    else if(k==='place'){const a=Q.addr||{},street=a.line||a.venue||('Near '+Q.pos.lat.toFixed(4)+', '+Q.pos.lng.toFixed(4)),inBerlin=Q.pos.lat>52.3&&Q.pos.lat<52.7&&Q.pos.lng>13.05&&Q.pos.lng<13.8;
      const f=hiddenForm(`<input name="name" value="${E(Q.name.trim())}"><input name="type" value="${E(Q.type)}"><input name="street" value="${E(street)}"><input name="city" value="${E(a.city||(inBerlin?'Berlin':'–'))}"><input name="country" value="${E(a.country||(inBerlin?'Germany':'–'))}">
        <input name="spot" value="${E((Q.spot||'').trim()||'Ask the staff')}"><input name="notes" value="Added with the quick form."><input name="posterSize" value="Any / Not sure">`);
      mapDraft={lat:Q.pos.lat,lng:Q.pos.lng};const n0=state.places.length;saveNewPlace(f);f.remove();
      if(state.places.length>n0){done();return}}
  }catch(e){toast(e.message||'That did not work. Try again.')}
  if(Q){Q.busy=false;paintDone()}}
function done(){const k=Q&&Q.kind;destroy();try{window.mqQuickDone&&mqQuickDone(k)}catch(e){}}
/* ---------- routes: every old way in leads here too ---------- */
const OLD={spotted:'q-found',discover:'q-place'};
const _go=go;go=function(v){if(OLD[v])v=OLD[v];if(EXV[v]){try{window.mqHistPush&&mqHistPush('q-flyers')}catch(e){}return screen('flyers',{ex:EXV[v]})}if(VIEWS[v]){try{window.mqHistPush&&mqHistPush(v)}catch(e){}return screen(VIEWS[v])}if(Q&&!VIEWS[v])destroy();return _go.apply(this,arguments)};
const MAP={drop:'flyers',poster:'flyers',stickers:'flyers',spotted:'found',discover:'place'},MEX={poster:'posters',stickers:'stickers'};
const _ha=handleAction;handleAction=function(a,b){
  if(a==='mission'&&b&&MAP[b.dataset.kind]){const k=MAP[b.dataset.kind];try{window.mqHistPush&&mqHistPush(K[k].view)}catch(e){}screen(k,{placeId:b.dataset.id||'',ex:MEX[b.dataset.kind]});return}
  if(a==='new-place'){screen('place');return}
  return _ha.apply(this,arguments)};
window.mqQuickOpen=(k,o)=>screen(k,o);
window.mqQuickState=()=>Q;
})();
