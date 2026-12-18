/* MondQuest · build 60: “Today” — one small goal on the main screen instead of a Missions menu.
   It suggests the next thing you have not done today (leave flyers, find a sticker, stick stickers, put up a poster,
   add a place). Tap it to do it; ✕ hides it until tomorrow. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const GOALS=[
 {k:'flyers',t:'Leave some flyers',view:'q-flyers'},
 {k:'found',t:'Find one of our stickers',view:'q-found'},
 {k:'stickers',t:'Stick some stickers',view:'q-stickers'},
 {k:'poster',t:'Put up a poster',view:'q-poster'},
 {k:'place',t:'Add a new place',view:'q-place'}];
const day=()=>new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'});
const start=()=>{const d=new Date();d.setHours(0,0,0,0);return d.getTime()};
const me=()=>String(state.user&&(state.user.code||state.user.id)||'');
function doneToday(k){const t=start(),c=me();
  if(k==='found')return (state.spotted||[]).some(x=>String(x.playerCode)===c&&+x.at>=t);
  if(k==='place')return (state.places||[]).some(p=>!p.quick&&String(p.discovererCode||'')===c&&+p.createdAt>=t);
  const f=k==='flyers'?'flyers':k==='poster'?'posters':'stickers';
  return (state.deliveries||[]).some(d=>String(d.playerCode||d.userId||'')===c&&+d.at>=t&&(+d[f]||0)>0)}
function goal(){return GOALS.find(g=>!doneToday(g.k))||null}
const hidden=()=>{try{return localStorage.getItem('mq-today-hide')===day()}catch(e){return false}};
function card(){const host=document.querySelector('.map-world');if(!host||!state.user)return;let el=host.querySelector('.mq60-today');
  if(hidden()||document.querySelector('.lunar-sheet')){if(el)el.remove();return}
  const g=goal(),n=GOALS.filter(x=>doneToday(x.k)).length,ic=g&&window.mqQuickIcons?(mqQuickIcons[g.k==='found'?'found':g.k]||''):'🌙';
  const html=g?`<button type="button" class="mq60-go" data-view="${g.view}"><span class="mq60-ic">${ic}</span><span><small>TODAY · ${n}/${GOALS.length}</small><b>${E(g.t)}</b></span><i aria-hidden="true">›</i></button>`
    :`<button type="button" class="mq60-go" data-view="mini"><span class="mq60-ic">🌙</span><span><small>TODAY · ${GOALS.length}/${GOALS.length}</small><b>All done! Time to play</b></span><i aria-hidden="true">›</i></button>`;
  const sig=(g?g.k:'all')+n;if(el&&el.dataset.sig===sig)return;
  if(!el){el=document.createElement('div');el.className='mq60-today';host.appendChild(el)}
  el.dataset.sig=sig;el.innerHTML=html+'<button type="button" class="mq60-x" aria-label="Hide until tomorrow">✕</button>';
  el.querySelector('.mq60-x').onclick=()=>{try{localStorage.setItem('mq-today-hide',day())}catch(e){}el.remove()}}
window.mqTodayGoal=()=>{const g=goal();return g?g.k:null};
window.mqQuickDone=function(){setTimeout(()=>{try{card()}catch(e){}},1200)};
const _go=go;go=function(){const r=_go.apply(this,arguments);setTimeout(()=>{try{card()}catch(e){}},60);return r};
setInterval(()=>{try{card()}catch(e){}},2000);
})();
