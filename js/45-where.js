/* MondQuest · build 63: a world map.
   - The main map is no longer locked to Berlin: zoom out and you see the whole world.
   - It starts where the player was last seen, and flies to them when their location arrives.
   - "You are here" dot; the Center button goes to you.
   - Globe button: the world view, with switches for flyer spots and sticker photos.
   - mqWhereEditor(): a big neon map + "Use my location" + an address box with nearby suggestions,
     used to correct where a sticker was found. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const LP='mq-lastpos',W={me:null,flown:false,panel:false};
function lastPos(maxAge){try{const p=JSON.parse(localStorage.getItem(LP)||'null');if(p&&isFinite(p.lat)&&isFinite(p.lng)&&(!maxAge||Date.now()-p.at<maxAge))return p}catch(e){}return null}
function savePos(lat,lng,acc){W.me={lat:+lat,lng:+lng,acc:+acc||0,at:Date.now()};try{localStorage.setItem(LP,JSON.stringify(W.me))}catch(e){}}
window.mqLastPos=lastPos;
/* where the player is now: a position from this visit, or one from the last half hour */
window.mqMePos=()=>W.me||lastPos(30*60000);
/* remember every position the phone gives the game */
try{const G=navigator.geolocation;if(G)['getCurrentPosition','watchPosition'].forEach(fn=>{const o=G[fn]&&G[fn].bind(G);if(!o)return;
  G[fn]=function(ok,no,opt){return o(p=>{try{savePos(p.coords.latitude,p.coords.longitude,p.coords.accuracy);drawMe()}catch(e){}if(ok)ok(p)},no,opt)}})}catch(e){}

const isMain=()=>currentView==='map'||currentView==='menu';
const mainMap=()=>{try{return isMain()&&leafletInstance&&document.body.contains(leafletInstance.getContainer())?leafletInstance:null}catch(e){return null}};
/* ---------- you are here ---------- */
function drawMe(){const m=mainMap(),me=W.me;if(!m||!me||!window.L)return;
  try{if(m._mq63me)m._mq63me.setLatLng([me.lat,me.lng]);
    else m._mq63me=L.marker([me.lat,me.lng],{icon:L.divIcon({className:'mq63-me',html:'<i></i>',iconSize:[24,24],iconAnchor:[12,12]}),zIndexOffset:1200,interactive:false,keyboard:false}).addTo(m)}catch(e){}}
function flyMe(z){const m=mainMap(),me=W.me;if(!m||!me)return;drawMe();try{m.flyTo([me.lat,me.lng],Math.max(z||15,Math.min(m.getZoom(),17)),{duration:1.1})}catch(e){try{m.setView([me.lat,me.lng],z||15)}catch(x){}}}
/* the Location button (share my location): when the position arrives, the map goes there */
if(window.mqLocate){const _ml=window.mqLocate;window.mqLocate=function(){return _ml.apply(this,arguments).then(p=>{try{savePos(p.coords.latitude,p.coords.longitude,p.coords.accuracy);if(isMain())flyMe(15)}catch(e){}return p})}}
/* when the game opens and location is already allowed: go to the player, once per visit */
function firstFly(){if(W.flown||!mainMap())return;W.flown=true;
  try{if(typeof activePlaceId!=='undefined'&&activePlaceId)return}catch(e){}
  const P=navigator.permissions,G=navigator.geolocation;if(!P||!P.query||!G)return;
  P.query({name:'geolocation'}).then(st=>{if(st.state!=='granted')return;
    G.getCurrentPosition(p=>{const m=mainMap();if(!m)return;const c=m.getCenter(),far=Math.abs(c.lat-p.coords.latitude)+Math.abs(c.lng-p.coords.longitude)>.01;if(far)flyMe(14);else drawMe()},()=>{},{enableHighAccuracy:false,timeout:12000,maximumAge:600000})}).catch(()=>{})}

/* ---------- world view: switches for what the map shows ---------- */
function setLayer(k,on){const S=window.mqSettings&&mqSettings();if(S){S[k]=on;try{localStorage.setItem('mq-settings',JSON.stringify(S))}catch(e){}}
  try{if(k==='places')showPlaceMarkers=on;else showSpottedMarkers=on;refreshMarkers()}catch(e){}paintPanel()}
function panelHtml(){const on=k=>{try{return k==='places'?!!showPlaceMarkers:!!showSpottedMarkers}catch(e){return true}};
  return `<b class="mq63-lt">🌍 World map</b>
   <button type="button" class="mq63-ly" data-ly="places" aria-pressed="${on('places')}"><span aria-hidden="true">${on('places')?'✓':''}</span>Flyer spots</button>
   <button type="button" class="mq63-ly" data-ly="sightings" aria-pressed="${on('sightings')}"><span aria-hidden="true">${on('sightings')?'✓':''}</span>Sticker photos</button>
   <button type="button" class="mq63-lb" data-ly="me">📍 ${W.me||lastPos(30*60000)?'Back to me':'Berlin'}</button>
   <button type="button" class="mq63-lx" data-ly="x" aria-label="Close the map switches">✕</button>`}
function paintPanel(){const host=document.querySelector('.map-world');if(!host||!isMain())return;let p=host.querySelector('.mq63-layers');
  if(!W.panel){if(p)p.remove();return}
  if(!p){p=document.createElement('div');p.className='mq63-layers';p.setAttribute('role','group');p.setAttribute('aria-label','What the map shows');host.appendChild(p);
    p.addEventListener('click',e=>{const b=e.target.closest('[data-ly]');if(!b)return;const k=b.dataset.ly;
      if(k==='x'){W.panel=false;W.closed=true;paintPanel();return}
      if(k==='me'){W.panel=false;paintPanel();const me=window.mqMePos();if(me){W.me=W.me||me;flyMe(15)}else try{mainMap().flyTo([52.5030,13.4557],11)}catch(x){}return}
      setLayer(k,b.getAttribute('aria-pressed')!=='true')})}
  p.innerHTML=panelHtml()}
function onZoom(){const m=mainMap();if(!m)return;const far=m.getZoom()<=5;if(far&&!W.panel&&!W.closed){W.panel=true;paintPanel()}else if(!far&&W.panel&&!W.byGlobe){W.panel=false;paintPanel()}if(!far)W.closed=false}
/* the globe button on the right: the whole world (and back) */
const _ha=handleAction;handleAction=function(a,b){
  if(a==='world-atlas'&&mainMap()){const m=mainMap();
    if(m.getZoom()>4){W.panel=true;W.byGlobe=true;W.closed=false;paintPanel();try{m.flyTo([30,10],2,{duration:1.2})}catch(e){m.setView([30,10],2)}}
    else{W.panel=false;W.byGlobe=false;paintPanel();const me=window.mqMePos();if(me){W.me=W.me||me;flyMe(14)}else m.flyTo([52.5030,13.4557],11)}
    try{window.mqDiag&&mqDiag('tap','world','map')}catch(e){}return}
  return _ha.apply(this,arguments)};
/* after every main map is made */
const _il=initLeaflet;initLeaflet=function(){const r=_il.apply(this,arguments);
  try{const m=mainMap();if(m){if(!W.me){const lp=lastPos(30*60000);if(lp)W.me=lp}drawMe();m.on('zoomend',()=>{W.byGlobe=W.byGlobe&&m.getZoom()<=4;onZoom()});
    W.panel=m.getZoom()<=5&&!W.closed;paintPanel();firstFly();
    const c=document.querySelector('.center-tool');if(c){c.setAttribute('aria-label','Center the map on you');const sm=c.querySelector('small');if(sm)sm.textContent='Me'}
    const gb=document.querySelector('[data-action="world-atlas"]');if(gb){gb.setAttribute('aria-label','World map');gb.title='World map'}}}catch(e){}
  return r};

/* ---------- the location editor (big neon map, my location, address with suggestions) ---------- */
function tiles(m){const t=(window.mqTileChain?mqTileChain():[{url:'https://tile.openstreetmap.org/{z}/{x}/{y}.png',attribution:'© OpenStreetMap'}])[0];
  L.tileLayer(t.url,{attribution:t.attribution,maxZoom:19,subdomains:t.subdomains==null?'abc':t.subdomains}).addTo(m);if(window.mqNeonUpgrade)mqNeonUpgrade(m)}
/* an address box: nearby addresses as soon as you tap it, then search near the spot while you type */
function addrBox(inp,ul,o){let t=0,ctl=null,n=0,res=[];
  const draw=(list,head,busy)=>{res=list;ul.hidden=!list.length&&!busy&&!head;ul.innerHTML=(head?`<li class="mq63-sh">${E(head)}</li>`:'')+list.map((a,i)=>`<li role="option"><button type="button" data-i="${i}">📍 <b>${E(a.venue||a.line||a.city)}</b><small>${E([a.venue?a.line:'',a.city,a.country].filter(Boolean).join(', '))}</small></button></li>`).join('')+(busy?'<li class="mq63-sh">Looking…</li>':'')};
  const run=async(fn,head)=>{clearTimeout(t);if(ctl)try{ctl.abort()}catch(e){}const k=++n;draw([],'',true);
    try{ctl=new AbortController();const r=await fn(ctl.signal);if(k===n)draw((r||[]).slice(0,6),r&&r.length?head:'Nothing found. Try the street and number.')}catch(e){if(k===n&&!(e&&e.name==='AbortError'))draw([],'No connection to the address search.')}};
  const near=()=>{const p=o.pos();if(!p||!window.mqAddr||!mqAddr.nearby){ul.hidden=true;return}run(sig=>mqAddr.nearby(p.lat,p.lng,sig),'Near the pin')};
  inp.addEventListener('focus',()=>{if(!inp.value.trim()||inp.dataset.auto==='1')near()});
  inp.addEventListener('input',()=>{inp.dataset.auto='0';const q=inp.value.trim();clearTimeout(t);if(q.length<3){if(!q)near();else ul.hidden=true;return}
    t=setTimeout(()=>run(sig=>mqAddr.search(q,sig,o.pos()),'Tap the right one'),350)});
  inp.addEventListener('keydown',e=>{if(e.key==='Enter'){e.preventDefault();const b=ul.querySelector('button[data-i]');if(b)b.click()}if(e.key==='Escape')ul.hidden=true});
  ul.addEventListener('click',e=>{const b=e.target.closest('button[data-i]');if(!b)return;const a=res[+b.dataset.i];if(!a)return;ul.hidden=true;inp.value=window.mqAddr?mqAddr.label(a):'';inp.dataset.auto='1';o.pick(a)});
  return {near,hide:()=>{ul.hidden=true}}}
window.mqAddrBox=addrBox;
/* opts: {lat,lng,text,title,lead} → Promise of {lat,lng,text,country,city} or null */
window.mqWhereEditor=function(opts){opts=opts||{};return new Promise(done=>{
  document.querySelectorAll('.mq63-ed').forEach(x=>x.remove());
  const d=document.createElement('div');d.className='mq63-ed';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');d.setAttribute('aria-label',opts.title||'Where was it?');
  d.innerHTML=`<div class="mq63-box"><header><h2>${E(opts.title||'Where was it?')}</h2><button type="button" class="mq63-x" data-no aria-label="Close without saving">✕</button></header>
   ${opts.lead?`<p class="mq63-lead">${E(opts.lead)}</p>`:''}
   <div class="mq63-mapbox"><div class="mq63-map" aria-label="Map: drag the pin or tap where it was"></div><button type="button" class="mq63-loc">📍 Use my location</button></div>
   <p class="mq63-hint">Drag the pin or tap the map where it was.</p>
   <label class="q-field"><span>Address</span><input class="mq63-in" type="search" enterkeyhint="search" autocomplete="off" maxlength="160" placeholder="Street and number, or a place" aria-controls="mq63-sg"></label>
   <ul class="q-sugg mq63-sg" id="mq63-sg" role="listbox" hidden></ul>
   <p class="mq63-st" role="status" aria-live="polite"></p>
   <div class="mq63-row"><button type="button" class="button quiet" data-no>Cancel</button><button type="button" class="button primary" data-ok>Save</button></div></div>`;
  document.body.appendChild(d);
  const st=d.querySelector('.mq63-st'),inp=d.querySelector('.mq63-in'),say=t=>{st.textContent=t||''};
  let pos=isFinite(+opts.lat)&&isFinite(+opts.lng)?{lat:+opts.lat,lng:+opts.lng}:(window.mqMePos()||{lat:52.5030,lng:13.4557}),info={country:opts.country||'',city:''},rev=0,map=null,pin=null,closed=false;
  inp.value=opts.text||'';inp.dataset.auto='1';
  const close=v=>{if(closed)return;closed=true;try{map&&map.remove()}catch(e){}d.remove();document.removeEventListener('keydown',esc1);done(v)};
  const esc1=e=>{if(e.key==='Escape')close(null)};document.addEventListener('keydown',esc1);
  const lookup=()=>{if(!window.mqAddr)return;const k=++rev;mqAddr.reverse(pos.lat,pos.lng).then(a=>{if(k!==rev||closed)return;info={country:a.country||'',city:a.city||''};if(inp.dataset.auto==='1')inp.value=mqAddr.label(a)}).catch(()=>{})};
  const move=(p,center,look)=>{pos={lat:+(+p.lat).toFixed(5),lng:+(+p.lng).toFixed(5)};try{pin.setLatLng([pos.lat,pos.lng]);if(center)map.setView([pos.lat,pos.lng],Math.max(map.getZoom(),16))}catch(e){}if(look){inp.dataset.auto='1';lookup()}};
  try{map=L.map(d.querySelector('.mq63-map'),{zoomControl:true,attributionControl:true}).setView([pos.lat,pos.lng],isFinite(+opts.lat)?17:14);tiles(map);
    pin=L.marker([pos.lat,pos.lng],{draggable:true,autoPan:true,icon:L.divIcon({className:'mq63-pin',html:'<i></i>',iconSize:[30,40],iconAnchor:[15,38]})}).addTo(map);
    pin.on('dragend',()=>{const ll=pin.getLatLng();move(ll,false,true)});
    map.on('click',e=>move(e.latlng,false,true));setTimeout(()=>{try{map.invalidateSize()}catch(e){}},200)}catch(e){say('The map could not load. You can still correct the address.')}
  const box=addrBox(inp,d.querySelector('.mq63-sg'),{pos:()=>pos,pick:a=>{info={country:a.country||'',city:a.city||''};move(a,true,false)}});
  d.querySelector('.mq63-loc').onclick=()=>{const b=d.querySelector('.mq63-loc');b.disabled=true;say('Finding you…');
    const G=navigator.geolocation,ok=p=>{b.disabled=false;say('');move({lat:p.coords.latitude,lng:p.coords.longitude},true,true)},
      no=e=>{b.disabled=false;say(e&&e.code===1?'Location is blocked for this site.':'We could not find you. Type the address or move the pin.');if(e&&e.code===1&&window.mqLocateHelp){mqLocateHelp(e);const r=document.querySelector('.mq49-help [data-retry]');if(r)r.onclick=()=>{document.querySelector('.mq49-help')?.remove();d.querySelector('.mq63-loc').click()}}};
    if(!G){no({code:0});return}G.getCurrentPosition(ok,e=>{if(e&&e.code===1)return no(e);G.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:20000,maximumAge:0})},{enableHighAccuracy:false,timeout:8000,maximumAge:60000})};
  d.querySelectorAll('[data-no]').forEach(b=>b.onclick=()=>close(null));
  d.addEventListener('click',e=>{if(e.target===d)close(null);if(!e.target.closest('.q-field,.mq63-sg'))box.hide()});
  d.querySelector('[data-ok]').onclick=()=>{const text=inp.value.trim();if(!text){say('Write the address, or pick one from the list.');inp.focus();return}close({lat:pos.lat,lng:pos.lng,text,country:info.country,city:info.city})};
  if(!opts.text)lookup();
  setTimeout(()=>{try{d.querySelector('.mq63-loc').focus({preventScroll:true})}catch(e){}},80)})};
})();
