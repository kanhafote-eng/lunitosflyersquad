/* MondQuest · the Arcade button on the main screen: every mini game in one panel (also Mond Mini Land),
   with your record, the best player and how many Mondinos the games can still give you today. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M12 3a9 9 0 1 0 9 9"/><path d="M12 7a5 5 0 1 0 5 5"/><path d="M12 11a1 1 0 1 0 1 1"/></svg>';
let info=null;
function place(){if(currentView!=='map'&&currentView!=='menu')return;const host=document.querySelector('.map-world');if(!host)return;
  let b=document.getElementById('mq40-btn');
  if(!b){b=document.createElement('button');b.id='mq40-btn';b.type='button';b.className='world-shortcut mq40-btn';b.setAttribute('aria-label','Arcade: all mini games');b.innerHTML=ICON;b.onclick=open;host.appendChild(b)}
  b.classList.toggle('below-chat',!!document.getElementById('mq9-chatbtn'))}
async function open(){const d=document.createElement('div');d.className='mq40-sheet';d.setAttribute('role','dialog');d.setAttribute('aria-label','Arcade');
  document.querySelectorAll('.mq40-sheet').forEach(x=>x.remove());document.body.appendChild(d);paint(d);
  d.addEventListener('click',e=>{if(e.target===d)d.remove()});
  try{const r=await mqPost({action:'arcadeInfo',player:{code:state.user.code,name:state.user.name}});if(r&&r.ok){info=r;if(document.body.contains(d))paint(d)}}catch(e){}}
function paint(d){const G=window.mqArcadeGames||{},ids=Object.keys(G),I={};(info&&info.games||[]).forEach(g=>I[g.game]=g);
  const left=info?Math.max(0,info.cap-info.today):null;
  d.innerHTML=`<div class="mq40-box"><div class="mq40-head"><h2>Arcade</h2><button type="button" class="mq40-x" aria-label="Close">✕</button></div>
   <p class="mq40-sub">${left==null?'Mini games on the moon.':left>0?`Up to <b>${info.max}</b> Mondinos a game · <b>${left}</b> left today`:'You have collected all of today’s Mondinos: play just for fun!'}</p>
   <div class="mq40-list">${ids.map(id=>{const g=G[id],i=I[id]||{},best=Math.max(i.best||0,(window.mqArcade&&mqArcade.best(id))||0);
     return `<button type="button" class="mq40-game" style="--c:${E(g.color)}" data-g="${E(id)}"><span class="mq40-dot"></span><span class="mq40-tx"><b>${E(g.name)}</b><small>${E(g.blurb||'')}</small>
       <small class="mq40-meta">Your record: <b>${best}</b>${i.top?` · 🏆 ${E(i.top.name)} ${E(i.top.score)}${i.top.me?' (you)':''}`:''}</small></span><span class="mq40-go">Play</span></button>`}).join('')}
     <button type="button" class="mq40-game" style="--c:#FFA24D" data-mini><span class="mq40-dot"></span><span class="mq40-tx"><b>Mond Mini Land</b><small>Your own circus park: tents, rides and happy visitors.</small></span><span class="mq40-go">Open</span></button></div></div>`;
  d.querySelector('.mq40-x').onclick=()=>d.remove();
  d.querySelectorAll('[data-g]').forEach(b=>b.onclick=()=>{d.remove();mqArcade.playGame(b.dataset.g)});
  const m=d.querySelector('[data-mini]');if(m)m.onclick=()=>{d.remove();go('mini')}}
const _go=go;go=function(){const r=_go.apply(this,arguments);setTimeout(place,30);return r};
setInterval(()=>{try{place()}catch(e){}},1500);
window.mqArcadePanel={open};
})();
