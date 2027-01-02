/* MondQuest · build 66: the game can be installed as an app (PWA). Playing in the browser works as before.
   Android/Chrome: an "Install app" button appears in the side menu and in Settings when the phone offers it.
   iPhone: Settings shows how to add it to the Home Screen (Share → Add to Home Screen). */
(function(){'use strict';
const T=s=>window.mqT?mqT(s):s;
if('serviceWorker' in navigator&&(location.protocol==='https:'||location.hostname==='localhost')&&!window.__mqNoSW){
  window.addEventListener('load',()=>{navigator.serviceWorker.register('sw.js').catch(()=>{})})}
let ask=null;
const standalone=()=>matchMedia('(display-mode: standalone)').matches||navigator.standalone===true;
const ios=()=>/iphone|ipad|ipod/i.test(navigator.userAgent)&&!window.MSStream;
window.addEventListener('beforeinstallprompt',e=>{e.preventDefault();ask=e;place()});
window.addEventListener('appinstalled',()=>{ask=null;document.querySelectorAll('.mq66-install').forEach(b=>b.remove());try{toast(T('MondQuest is on your home screen 🌙'))}catch(e){}});
async function install(){if(ask){ask.prompt();try{await ask.userChoice}catch(e){}ask=null;place();return}
  if(ios())try{toast(T('On iPhone: tap Share, then “Add to Home Screen”.'))}catch(e){}}
function btn(cls){const b=document.createElement('button');b.type='button';b.className='mq66-install '+cls;b.textContent='📲 '+T('Install the app');b.onclick=install;return b}
function place(){if(standalone())return;
  const can=!!ask||ios();
  const d=document.querySelector('.mq62-drawer ul');if(d&&can&&!d.querySelector('.mq66-install')){const li=document.createElement('li');li.appendChild(btn('mq66-install-d'));d.appendChild(li)}
  try{if(currentView==='settings'){const c=document.querySelector('.view .card, main .card');if(c&&can&&!c.querySelector('.mq66-install')){const w=document.createElement('p');w.className='mq66-install-p';
    w.appendChild(btn('button quiet'));if(!ask&&ios()){const s=document.createElement('small');s.textContent=' '+T('On iPhone: tap Share, then “Add to Home Screen”.');w.appendChild(s)}c.appendChild(w)}}}catch(e){}
  if(!can)document.querySelectorAll('.mq66-install').forEach(b=>{if(b.parentElement&&b.parentElement.tagName==='LI')b.parentElement.remove();else b.remove()})}
setInterval(()=>{try{place()}catch(e){}},1500);
window.mqInstall=install;
})();
