/* MondQuest · build 66: a treasure chest under the Games button opens Cargo (shop, outfits, prizes). */
(function(){'use strict';
const ICON='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3.5 11V9.5a8.5 5 0 0 1 17 0V11"/><rect x="3" y="11" width="18" height="9" rx="1.6"/><path d="M3 14h18"/><path d="M8 6.2v4.8M16 6.2v4.8"/><rect x="10.3" y="12.6" width="3.4" height="3.6" rx=".8" fill="currentColor" fill-opacity=".25"/><path d="M12 14.6v.6"/></svg>';
function place(){if(currentView!=='map'&&currentView!=='menu')return;const host=document.querySelector('.map-world');if(!host)return;
  const g=document.getElementById('mq40-btn');if(!g)return;
  let b=document.getElementById('mq66-chest');
  if(!b){b=document.createElement('button');b.id='mq66-chest';b.type='button';b.className='world-shortcut mq66-chest';b.innerHTML=ICON;
    b.onclick=()=>{try{window.mqDiag&&mqDiag('tap','chest','map')}catch(e){}go('shop')};host.appendChild(b)}
  const lab=window.mqT?mqT('Cargo: shop, outfits and prizes'):'Cargo: shop, outfits and prizes';b.setAttribute('aria-label',lab);b.title=lab;
  const top=(g.offsetTop||172)+50;if(b.style.top!==top+'px')b.style.setProperty('top',top+'px','important')}
const _go=go;go=function(){const r=_go.apply(this,arguments);setTimeout(place,60);return r};
setInterval(()=>{try{place()}catch(e){}},1500);
})();
