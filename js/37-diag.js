/* MondQuest · Health reports. Loaded first: notes what goes wrong on players' phones (code errors, server or network trouble,
   location, map, failure messages players see) and which build/browser they use, and sends it to the admin "Health" page.
   No names, places or photos: only the problem, the screen, the build and the kind of phone. */
(function(){'use strict';
const C=window.MQ_CONFIG||{};if(!C.sheetUrl)return;
const BUILD=((document.currentScript&&document.currentScript.src||'').match(/[?&]v=(\d+)/)||[])[1]||'?';
const UA=(()=>{const u=navigator.userAgent;const dev=/iPhone/.test(u)?'iPhone':/iPad|Macintosh.*Mobile/.test(u)?'iPad':/Android/.test(u)?'Android':/Mac/.test(u)?'Mac':/Windows/.test(u)?'Windows':/Linux/.test(u)?'Linux':'Other';
  const b=/SamsungBrowser\/(\d+)/.exec(u)?'Samsung '+RegExp.$1:/EdgA?\/(\d+)/.exec(u)?'Edge '+RegExp.$1:/FxiOS\/(\d+)|Firefox\/(\d+)/.exec(u)?'Firefox '+(RegExp.$1||RegExp.$2):/CriOS\/(\d+)|Chrome\/(\d+)/.exec(u)?'Chrome '+(RegExp.$1||RegExp.$2):/Version\/(\d+).*Safari/.exec(u)?'Safari '+RegExp.$1:'Browser';
  let app='';try{if(matchMedia('(display-mode: standalone)').matches||navigator.standalone)app=' · app'}catch(e){}return dev+' '+b+app})();
const QK='mq-diag-q',DK='mq-diag-hello';let sent=0,busy=false;
const view=()=>{try{return typeof currentView==='string'?currentView:''}catch(e){return''}};
function load(){try{return JSON.parse(localStorage.getItem(QK)||'[]')}catch(e){return[]}}
function keep(q){try{localStorage.setItem(QK,JSON.stringify(q.slice(-30)))}catch(e){}}
function note(kind,msg,place){try{if(sent>40)return;msg=String(msg||'').slice(0,300);place=String(place==null?view():place).slice(0,160);
  const q=load(),o=q.find(x=>x.kind===kind&&x.msg===msg&&x.place===place);if(o)o.n=(o.n||1)+1;else q.push({kind,msg,place,n:1});keep(q);soon()}catch(e){}}
window.mqDiag=note;window.mqDiagFlush=()=>flush();
let tm=0;function soon(){if(!tm)tm=setTimeout(()=>{tm=0;flush()},15000)}
function flush(beacon){if(busy)return;const q=load();if(!q.length||!navigator.onLine)return;busy=true;keep([]);sent+=q.length;
  let code='';try{code=state&&state.user&&state.user.code||''}catch(e){}
  ORIG(C.sheetUrl,{method:'POST',keepalive:!!beacon,headers:{'Content-Type':'text/plain;charset=utf-8'},body:JSON.stringify({key:C.writeKey,action:'diagReport',player:code,build:BUILD,ua:UA,items:q})})
    .then(r=>r.json()).then(j=>{busy=false;if(!j||!j.ok)keep(q.concat(load()))},()=>{busy=false;keep(q.concat(load()))})}
addEventListener('pagehide',()=>flush(true));document.addEventListener('visibilitychange',()=>{if(document.hidden)flush(true)});addEventListener('online',()=>soon());
/* 1. code errors */
addEventListener('error',e=>{if(e.target&&e.target!==window&&e.target.tagName){return}const m=String(e.message||'');if(!m||/^Script error\.?$/.test(m)||/ResizeObserver loop/.test(m))return;
  const f=String(e.filename||'').replace(location.origin,'').replace(/^\//,'').replace(/\?.*$/,'');note('js',m,(f||'?')+':'+(e.lineno||0)+' · '+view())});
addEventListener('unhandledrejection',e=>{const r=e.reason,m=String(r&&r.message||r||'');if(!m||/AbortError|NotAllowedError: play/.test(m))return;note('js','Unhandled: '+m,view())});
/* 2. server and network trouble (the server also counts its own crashes) */
const ORIG=window.fetch.bind(window);
window.fetch=function(url,opt){const u=String(url&&url.url||url);if(u.indexOf(C.sheetUrl)!==0)return ORIG(url,opt);
  let act='';try{act=JSON.parse(opt&&opt.body||'{}').action||''}catch(e){}if(!act){const m=/[?&]action=([a-zA-Z]+)/.exec(u);act=m?m[1]:'config'}
  if(act==='diagReport')return ORIG(url,opt);const t0=Date.now();
  return ORIG(url,opt).then(r=>{const ms=Date.now()-t0;if(r.status>=500)note('api','HTTP '+r.status,act);else if(ms>8000)note('net','Very slow answer ('+Math.round(ms/1000)+' s)',act);return r},
    err=>{if(navigator.onLine)note('net','No answer from the server ('+String(err&&err.message||err).slice(0,60)+')',act);throw err})};
/* 3. location */
try{const G=navigator.geolocation;if(G){const why=c=>c===1?'blocked by the player':c===2?'position unavailable':c===3?'timed out':'error';
  for(const fn of ['getCurrentPosition','watchPosition']){const o=G[fn]&&G[fn].bind(G);if(!o)continue;
    G[fn]=function(ok,err,opts){return o(ok,function(e){note('geo','Location '+why(e&&e.code)+(opts&&opts.enableHighAccuracy?' (GPS)':' (network)'),view());if(typeof err==='function')return err.apply(this,arguments)},opts)}}}}catch(e){}
/* 4. map: the map keeps a small log; problems in it are reported */
const ML=window.__mqMapLog=window.__mqMapLog||[];const push=ML.push;
ML.push=function(t){try{const s=String(t).replace(/^\d\d:\d\d:\d\d /,'');if(/unavailable|map error|context lost|network trouble/i.test(s))note('map',s.replace(/\d+/g,'#').slice(0,200),'map')}catch(e){}return push.apply(this,arguments)};
/* 5. failure messages players see */
addEventListener('load',()=>{const T=window.toast;if(typeof T!=='function')return;
  window.toast=function(m){try{const s=String(m||'');if(/could not|couldn|failed|error|went wrong|not saved|try again|offline|no connection/i.test(s))note('ui',s,view())}catch(e){}return T.apply(this,arguments)};
  /* 6. once a day: which build and phone is in use */
  try{const d=new Date().toISOString().slice(0,10);if(localStorage.getItem(DK)!==d){localStorage.setItem(DK,d);note('hello','',' ')}}catch(e){}
  if(load().length)soon()});
})();
