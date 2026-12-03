/* MondQuest · "I already play": continue your player on a new phone or a new web address with code + nickname. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
function form(switching){return `<form class="mq30-form" data-mq30-form novalidate>
  <h2>${switching?'Switch to my other player':'Welcome back, Lunito!'}</h2>
  <p class="small">Type the <b>player code</b> from your old profile (it looks like <b>MQ-AB12CD</b>, under your QR) and your <b>nickname</b>.</p>
  ${switching&&state.user?`<p class="mq30-warn">The player on this phone (<b>${E(state.user.name)}</b> · ${E(state.user.code)}) will be closed here. Write its code down if you want to come back to it.</p>`:''}
  <label>Player code<input name="code" required autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="MQ-AB12CD" maxlength="24"></label>
  <label>Nickname<input name="name" required autocomplete="nickname" spellcheck="false" maxlength="40"></label>
  <p class="mq30-err" data-mq30-err role="alert"></p>
  <div class="actions"><button type="submit" class="button">Continue my game</button><button type="button" class="button quiet" data-mq30-close>Cancel</button></div></form>`}
function open(switching){close();const d=document.createElement('div');d.className='mq30-wrap';d.setAttribute('role','dialog');d.setAttribute('aria-modal','true');
  d.innerHTML=`<div class="mq30-card">${form(switching)}</div>`;d.dataset.switching=switching?'1':'';document.body.appendChild(d);
  setTimeout(()=>{try{d.querySelector('[name=code]').focus()}catch(e){}},50)}
function close(){document.querySelectorAll('.mq30-wrap').forEach(x=>x.remove())}
function normCode(c){c=String(c||'').toUpperCase().replace(/\s+/g,'').replace(/^MQ:/,'');if(/^[A-Z0-9]{6}$/.test(c))c='MQ-'+c;if(/^MQ[A-Z0-9]{6}$/.test(c))c='MQ-'+c.slice(2);return c}
async function submit(f){const err=f.querySelector('[data-mq30-err]'),btn=f.querySelector('[type=submit]');
  const code=normCode(f.elements.code.value),name=f.elements.name.value.trim();
  if(!code||!name){err.textContent='Please fill in both.';return}
  btn.disabled=true;btn.textContent='Looking for you…';err.textContent='';
  let r=null;try{r=await mqPost({action:'playerRestore',code,name})}catch(e){r={ok:false,error:"We couldn't reach the server. Check your connection and try again."}}
  btn.disabled=false;btn.textContent='Continue my game';
  if(!r||!r.ok||!r.player){err.textContent=(r&&r.error)||'That did not work. Try again.';return}
  const P=r.player,D=CONFIG.look.defaults||{},look={};Object.keys(D).forEach(k=>{look[k]=(P.look&&P.look[k])||D[k]});
  if(window.__mqBanned&&window.mqEcon)mqEcon.clear();
  if(window.mqEcon&&mqEcon.queue().length){try{await mqEcon.flush()}catch(e){}
    if(mqEcon.queue().length){err.textContent='Your last actions on this phone are still being sent. Get online, wait a moment and try again.';return}}
  state.user={id:P.code,name:P.name,age:(P.age==='u16'||P.age==='16+')?P.age:'',code:P.code,avatar:AVATARS[0],...look,createdAt:P.at||Date.now(),glowSeen:true};
  state.playerCodes=state.playerCodes||[];if(!state.playerCodes.includes(P.code))state.playerCodes.push(P.code);
  state.accessories={owned:(P.acc&&P.acc.o)||[],equipped:(P.acc&&P.acc.e)||[]};
  state.gadgets={owned:(P.gad&&P.gad.o)||[],equipped:(P.gad&&P.gad.e)||[]};
  state.combosDone=P.cd||[];state.deliveries=(state.deliveries||[]).filter(d=>d.remoteW);state.spotted=(state.spotted||[]).filter(x=>x.remoteW);
  state.history=[];state.guideDone=true;state.players=state.players||{};
  try{state.players[P.code]=playerSnapshot()}catch(e){}
  window.__mqBanned=false;save();
  try{if(r.state&&window.mqEcon)mqEcon.adopt(r.state)}catch(e){}
  close();go('menu');
  setTimeout(()=>{try{toast(`🌙 Welcome back, ${P.name}! Your Mondinos and material are here.`)}catch(e){}},400);
  try{window.mqSheet&&setTimeout(()=>{mqSheet.pull();mqSheet.sync()},800)}catch(e){}}
document.addEventListener('submit',e=>{const f=e.target;if(!f.matches||!f.matches('[data-mq30-form]'))return;e.preventDefault();submit(f)},true);
document.addEventListener('click',e=>{const t=e.target.closest&&e.target.closest('[data-mq30-open],[data-mq30-switch],[data-mq30-close]');if(!t)return;e.preventDefault();
  if(t.hasAttribute('data-mq30-close'))close();else open(t.hasAttribute('data-mq30-switch'))},true);
document.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
const _w=welcome;welcome=function(){const r=_w.apply(this,arguments);
  try{const b=document.querySelector('[data-action="signup"]');if(b&&!document.querySelector('[data-mq30-open]'))b.insertAdjacentHTML('afterend','<button type="button" class="button quiet mq30-open" data-mq30-open>I already play</button>')}catch(e){}
  return r};
const _s=window.settingsScreen;if(_s)window.settingsScreen=function(){const r=_s.apply(this,arguments);
  try{const i=document.querySelector('.view [data-mq-intro]');if(i&&!document.querySelector('[data-mq30-switch]'))i.insertAdjacentHTML('afterend',' <button type="button" class="button quiet" data-mq30-switch>🔑 Use my other player</button>')}catch(e){}
  return r};
})();
