/* MondQuest · intergalactic portals on the map → circus-in-space mini-games (your own Lunito plays). */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const GAMES=window.mqArcadeGames||(window.mqArcadeGames={});
const NEAR_M=150, HQ_FALLBACK=[52.50336,13.4557];
const muted=()=>{try{return localStorage.getItem('mq-arcade-mute')==='1'}catch(e){return false}};
const reduce=()=>{try{return matchMedia('(prefers-reduced-motion: reduce)').matches}catch(e){return false}};
let AC=null;function tone(f,d,v){if(muted())return;try{AC=AC||new (window.AudioContext||window.webkitAudioContext)();const o=AC.createOscillator(),g=AC.createGain();o.type='triangle';o.frequency.value=f;g.gain.value=v||.05;o.connect(g);g.connect(AC.destination);const t=AC.currentTime;g.gain.exponentialRampToValueAtTime(.0001,t+(d||.12));o.start(t);o.stop(t+(d||.12)+.02)}catch(e){}}
window.mqArcadeTone=tone;
const LV=G=>{const l=typeof G.levels==='function'?G.levels():G.levels;return l&&l.length?l:null};
const lvl=(g,G)=>{const L=LV(G)||[];let v='';if(!G.levelsNoSave)try{v=localStorage.getItem('mq-arcade-lv-'+g)||''}catch(e){}return L.some(l=>l.id===v)?v:(G.levelDefault&&L.some(l=>l.id===G.levelDefault)?G.levelDefault:((L[1]||L[0]||{}).id||''))};
const bestKey=g=>'mq-arcade-best-'+g+'-'+((state.user&&state.user.code)||'');
const localBest=g=>{try{return +localStorage.getItem(bestKey(g))||0}catch(e){return 0}};
const setBest=(g,v)=>{try{if(v>localBest(g))localStorage.setItem(bestKey(g),String(v))}catch(e){}};
/* ---------- where the portals are (same for everybody each day) ---------- */
function rng(seed){let h=2166136261;for(const ch of seed)h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
function hqPos(){try{const pts=window.mqPoints&&mqPoints();const m=(pts||[]).find(p=>p.main||p.id==='hq');if(m&&isFinite(m.lat))return[+m.lat,+m.lng]}catch(e){}return HQ_FALLBACK}
function portals(){const ids=Object.keys(GAMES);if(!ids.length)return[];const day=new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}),r=rng('mq-portals-'+day);
  const hq=hqPos(),out=[{id:'hq',game:ids[0],lat:hq[0]+0.00055,lng:hq[1]-0.0006,fixed:true,name:'Zirkus Mond portal'}];
  let places=[];try{places=activePlaces().filter(p=>isFinite(p.lat)&&isFinite(p.lng)&&Math.abs(p.lat-hq[0])+Math.abs(p.lng-hq[1])>0.002).sort((a,b)=>String(a.id)<String(b.id)?-1:1)}catch(e){}
  /* one portal per game: the first stays at Zirkus Mond, each other game gets one spot that changes every day */
  const n=Math.min(places.length,ids.length-1),used=new Set();
  for(let i=0;i<n;i++){let k=Math.floor(r()*places.length),tries=0;while(used.has(k)&&tries++<20)k=(k+1)%places.length;used.add(k);const p=places[k],a=r()*Math.PI*2;
    out.push({id:'d'+i,game:ids[(i+1)%ids.length],lat:p.lat+Math.sin(a)*0.00022,lng:p.lng+Math.cos(a)*0.00035,near:p.name})}
  ids.forEach((g,i)=>{if(!out.some(p=>p.game===g))out.push({id:'hq'+i,game:g,lat:hq[0]+0.00055-i*0.0004,lng:hq[1]+0.0006,fixed:true,name:'Zirkus Mond portal'})});
  return out}
window.mqPortals=portals;
function distM(a,b,c,d){const R=6371000,x=(d-b)*Math.PI/180*Math.cos((a+c)/2*Math.PI/180),y=(c-a)*Math.PI/180;return Math.sqrt(x*x+y*y)*R}
function here(){return new Promise(ok=>{if(!navigator.geolocation)return ok(null);let done=false;const t=setTimeout(()=>{if(!done){done=true;ok(null)}},3500);
  try{navigator.geolocation.getCurrentPosition(p=>{if(done)return;done=true;clearTimeout(t);ok([p.coords.latitude,p.coords.longitude])},()=>{if(!done){done=true;clearTimeout(t);ok(null)}},{maximumAge:120000,timeout:3000,enableHighAccuracy:false})}catch(e){done=true;clearTimeout(t);ok(null)}})}
/* ---------- markers ---------- */
function popup(p){const G=GAMES[p.game];return `<div class="mq33-pop"><span class="mq33-tag" style="--c:${G.color}">PORTAL</span><b>${E(G.name)}</b><small>${E(G.blurb)}</small><small>Your record: <b>${localBest(p.game)}</b>${p.fixed?'':` · <span class="mq33-bonus">×2 Mondinos within ${NEAR_M} m</span>`}</small><button type="button" class="button small" data-mq33-play="${E(p.id)}">▶ Play</button></div>`}
function addPortals(map,markers){portals().forEach(p=>{const G=GAMES[p.game];
  const ic=L.divIcon({className:'mq33-portal'+(reduce()?' still':''),html:`<i style="--c:${G.color}"></i><b style="--c:${G.color}"></b>`,iconSize:[58,58],iconAnchor:[29,29],popupAnchor:[0,-24]});
  const m=L.marker([p.lat,p.lng],{icon:ic,zIndexOffset:500,title:G.name+' portal'}).bindPopup(popup(p));m.on('popupopen',()=>{try{m.setPopupContent(popup(p))}catch(e){}});m._mqPortal=p;m.addTo(map);markers.push(m)})}
const _add=window.mqAddHq;
if(_add)window.mqAddHq=function(map,markers){const r=_add.apply(this,arguments);try{addPortals(map,markers)}catch(e){}return r};
/* ---------- the stage ---------- */
let stage=null;
function closeStage(){if(stage){try{stage.stop&&stage.stop()}catch(e){}stage.el.remove();stage=null}document.body.classList.remove('mq33-open')}
function fit(){if(!stage)return;const v=window.visualViewport;stage.el.style.height=(v?v.height:innerHeight)+'px';stage.el.style.top=(v?v.offsetTop:0)+'px'}
if(window.visualViewport)visualViewport.addEventListener('resize',fit);addEventListener('resize',fit);
function shell(){closeStage();const el=document.createElement('div');el.className='mq33-stage';el.setAttribute('role','dialog');el.setAttribute('aria-modal','true');document.body.appendChild(el);document.body.classList.add('mq33-open');stage={el};fit();return el}
function showCard(e,label){if(!e)return '';const d=e.dates&&e.dates[0];const when=d?new Date(d).toLocaleString('en-GB',{weekday:'short',day:'numeric',month:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'}):'';const more=e.dates&&e.dates.length>1?` · ${e.dates.length} dates`:'';
  return `<a class="mq33-ad" ${e.link?`href="${E(e.link)}" target="_blank" rel="noopener"`:''} aria-label="${E(label)}: ${E(e.title)}"><span class="mq33-ad-tag">${E(label)}</span>${e.image?`<img src="${E(e.image)}" alt="">`:'<span class="mq33-ad-ph">🎪</span>'}<span class="mq33-ad-body"><b>${E(e.title)}</b><small>${E(when+more)} · Zirkus Mond</small>${e.link?'<span class="button mq33-ad-btn">🎟️ Get tickets</span>':''}</span></a>`}
function topList(r,G,full){const T=r&&r.top||[];if(!T.length)return full?'<div class="mq47-top"><h3>🏆 Top 5</h3><p class="small">No scores yet: be the first!</p></div>':'';
  const look=l=>{try{return lunitoSrc(Object.assign({},CONFIG.look&&CONFIG.look.defaults||{},l||{}))}catch(e){return''}};
  const rows=(full?T:T.slice(0,3)).map((x,i)=>`<li class="${x.me?'me':''}"><b>${['🥇','🥈','🥉','4','5'][i]}</b><img src="${E(look(x.look))}" alt=""><span>${E(x.name)}${x.me?' (you)':''}</span><em>${E(String(x.score))}</em></li>`).join('');
  const pos=r.pos>5?`<p class="small">You are #${r.pos} · your record ${E(String(r.best||0))}</p>`:r.pos<0&&full?'<p class="small">Score more to enter the Top 5!</p>':'';
  return `<div class="mq47-top${full?'':' mini'}" style="--c:${G.color}"><h3>🏆 Top 5</h3><ol>${rows}</ol>${pos}</div>`}
const shows=()=>{try{return window.mqShows?mqShows.upcoming():[]}catch(e){return[]}};
async function play(p){const G=GAMES[p.game];if(!G)return;try{leafletInstance&&leafletInstance.closePopup()}catch(e){}
  const el=shell();const S=shows();
  el.innerHTML=`<div class="mq33-intro"><h2 style="--c:${G.color}">${E(G.name)}</h2><p>${E(G.how)}</p>${LV(G)?`<div class="mq33-levels" role="radiogroup" aria-label="${G.levelsLabel||'Difficulty'}">${LV(G).map(l=>`<button type="button" class="mq33-lv${l.id===lvl(p.game,G)?' on':''}" role="radio" aria-checked="${l.id===lvl(p.game,G)}" data-mq33-lv="${l.id}">${E(l.label)}</button>`).join('')}</div>`:''}${showCard(S[0],'NEXT AT ZIRKUS MOND')}<div class="actions"><button type="button" class="button" data-mq33-go>Start <span data-mq33-count>4</span></button><button type="button" class="button quiet" data-mq33-close>Back to map</button></div><p class="small" data-mq33-note></p></div>`;
  let near=false;if(!p.fixed){const h=await here();if(h)near=distM(h[0],h[1],p.lat,p.lng)<=NEAR_M}
  let tok=null;try{const r=await mqPost({action:'arcadeStart',game:p.game,near,player:{code:state.user.code,name:state.user.name}});if(r&&r.ok){tok=r;setBest(p.game,r.best)}}catch(e){}
  if(!stage||stage.el!==el)return;
  if(tok&&tok.top){const h=el.querySelector('.mq33-intro > p');if(h)h.insertAdjacentHTML('afterend',topList(Object.assign({},tok,{best:tok.best}),G,false))}
  const note=el.querySelector('[data-mq33-note]');if(note)note.textContent=!tok?'Offline: you can play, but Mondinos need a connection.':tok.today>=tok.cap?'Daily Mondinos collected, play for fun and beat your record!':(near?'🌟 You are at the portal: double Mondinos!':`Up to 3 Mondinos · today ${tok.today}/${tok.cap}`);
  let n=4;const cnt=el.querySelector('[data-mq33-count]');const go=()=>{clearInterval(iv);if(stage&&stage.el===el)run(p,G,tok,near)};
  const iv=setInterval(()=>{n--;if(cnt)cnt.textContent=n>0?n:'';if(n<=0)go()},1000);
  el.querySelector('[data-mq33-go]').onclick=go;stage.stop=()=>clearInterval(iv);
  el.querySelectorAll('[data-mq33-lv]').forEach(b=>b.onclick=()=>{clearInterval(iv);if(cnt)cnt.textContent='';if(!G.levelsNoSave)try{localStorage.setItem('mq-arcade-lv-'+p.game,b.dataset.mq33Lv)}catch(e){}stage.lv=b.dataset.mq33Lv;
    el.querySelectorAll('[data-mq33-lv]').forEach(x=>{const on=x===b;x.classList.toggle('on',on);x.setAttribute('aria-checked',on)})})}
function run(p,G,tok,near){const el=stage.el;
  el.innerHTML=`<div class="mq33-hud"><span data-mq33-score>0</span><span data-mq33-extra></span><button type="button" class="mq33-hbtn" data-mq33-mute aria-label="Sound on or off">${muted()?'🔇':'🔊'}</button><button type="button" class="mq33-hbtn" data-mq33-quit aria-label="Stop the game">✕</button></div><canvas class="mq33-canvas"></canvas><div class="mq33-pause" hidden>Paused · tap to continue</div>`;
  const cv=el.querySelector('canvas'),hud={score:el.querySelector('[data-mq33-score]'),extra:el.querySelector('[data-mq33-extra]')};
  const lv=stage.lv||lvl(p.game,G),api={canvas:cv,ctx:cv.getContext('2d'),reduce:reduce(),tone,lunito:lunitoImg(),user:state.user,level:(LV(G)||[]).find(l=>l.id===lv)||null,hud:(s,x)=>{hud.score.textContent=s;if(x!=null)hud.extra.textContent=x},end:sc=>finish(p,G,tok,near,sc)};
  const game=G.start(api);stage.game=game;
  const pz=el.querySelector('.mq33-pause');
  const vis=()=>{if(document.hidden){game.pause();pz.hidden=false}};document.addEventListener('visibilitychange',vis);
  pz.onclick=()=>{pz.hidden=true;game.resume()};
  el.querySelector('[data-mq33-mute]').onclick=e=>{try{localStorage.setItem('mq-arcade-mute',muted()?'0':'1')}catch(x){}e.currentTarget.textContent=muted()?'🔇':'🔊'};
  el.querySelector('[data-mq33-quit]').onclick=()=>game.stop(true);
  stage.stop=()=>{document.removeEventListener('visibilitychange',vis);try{game.destroy()}catch(e){}}}
async function finish(p,G,tok,near,score){if(!stage)return;const el=stage.el;try{stage.stop()}catch(e){}stage.stop=null;
  el.innerHTML=`<div class="mq33-intro"><p>Counting stars…</p></div>`;
  let r=null;if(tok){try{r=await mqPost({action:'arcadeEnd',token:tok.token,score,player:{code:state.user.code,name:state.user.name}})}catch(e){}}
  if(r&&r.ok&&r.state){try{window.mqEcon&&mqEcon.adopt(r.state)}catch(e){}}
  const sc=r&&r.ok?r.score:score,prev=localBest(p.game);setBest(p.game,Math.max(sc,r&&r.best||0));const best=localBest(p.game),rec=sc>prev&&sc>0;
  let line;if(!tok||!r||!r.ok)line='No Mondinos this time (no connection).';else if(r.earned>0)line=`+${r.earned} Mondino${r.earned>1?'s':''}${near?' · portal bonus ×2':''} · today ${r.today}/${r.cap}`;else if(r.today>=r.cap)line='Daily Mondinos collected, play for fun and beat your record!';else line='Keep going: a higher score earns Mondinos.';
  if(r&&r.earned)try{tone(784,.1);setTimeout(()=>tone(1175,.12),110)}catch(e){}
  const S=shows();
  el.innerHTML=`<div class="mq33-intro mq33-result"><h2 style="--c:${G.color}">${rec?'🏆 New record!':'Well played!'}</h2><div class="mq33-big">${sc}</div><p>Record: <b>${best}</b></p><p class="mq33-earn">${E(line)}</p>${r&&r.ok&&r.mm?`<p class="mq33-earn mq61-mm">+${r.mm} Micro Mondis for Mond Mini Land 🎪</p>`:''}${r&&r.ok&&r.pos>0&&r.pos<=5&&r.record?`<p class="mq47-place">You are #${r.pos} in the Top 5!</p>`:''}${r&&r.ok?topList(Object.assign({},r,{best}),G,true):''}${showCard(S[1]||S[0],'DON’T MISS')}<div class="actions"><button type="button" class="button" data-mq33-again="${E(p.id)}">Play again</button><button type="button" class="button quiet" data-mq33-close>Back to map</button></div></div>`;
  stage.result={score:sc,earned:r&&r.earned||0,today:r&&r.today,record:rec}}
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-mq33-play],[data-mq33-again],[data-mq33-close]');if(!t)return;e.preventDefault();
  if(t.hasAttribute('data-mq33-close'))return closeStage();
  const id=t.dataset.mq33Play||t.dataset.mq33Again,p=portals().find(x=>x.id===id);if(p)play(p)},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&stage)closeStage()});
/* ---------- your own Lunito as a picture for the canvas ---------- */
/* Strict SVG for <img>: Safari and Firefox refuse an SVG with a doubled xmlns, and need a size to draw it on a canvas */
function lunitoSrc(look){let s=courierSvg(look||{});if(!/xmlns="http:\/\/www\.w3\.org\/2000\/svg"/.test(s))s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');
  if(!/<svg[^>]*\swidth=/.test(s)){const vb=/viewBox="[\d.\s-]*?([\d.]+)\s+([\d.]+)"/.exec(s);s=s.replace('<svg','<svg width="'+(vb?vb[1]:160)+'" height="'+(vb?vb[2]:182)+'"')}
  try{if(new DOMParser().parseFromString(s,'image/svg+xml').querySelector('parsererror'))console.warn('[MondQuest] Lunito picture is not valid SVG')}catch(e){}
  return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)}
window.mqLunitoSrc=lunitoSrc;
function lunitoImg(look){const img=new Image();try{img.src=lunitoSrc(look||state.user)}catch(e){}return img}
window.mqArcade={play:id=>{const p=portals().find(x=>x.id===id);if(p)play(p)},playGame:g=>{const p=portals().find(x=>x.game===g)||{id:'arcade-'+g,game:g,fixed:true};play(p)},best:g=>localBest(g),close:closeStage,stage:()=>stage};
})();
