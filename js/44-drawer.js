/* MondQuest · build 62: the side menu of the main screen.
   A glowing tab on the left edge (or a swipe from the edge) slides out a panel, a third of the screen wide,
   with the game's actions written out: Flyers · Stickers · New location · Gallery.
   It closes with a tap outside, a swipe to the left, Esc, or when you choose something. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const QI=()=>window.mqQuickIcons||{};
const ITEMS=[
 {k:'flyers',view:'q-flyers',t:'Flyers',s:'Stickers & posters too',c:'#FFD23F',ic:()=>QI().flyers},
 {k:'found',view:'q-found',t:'Stickers',s:'Snap one you saw',c:'#FF6B8B',ic:()=>QI().found},
 {k:'place',view:'q-place',t:'New location',s:'Café, shop or bar',c:'#5CF2C8',ic:()=>QI().place},
 {k:'gallery',view:'gallery',t:'Gallery',s:'Sticker photos',c:'#FF8BD1',ic:()=>QI().gallery,sep:true}];
let D=null,S=null;
const onMap=()=>currentView==='map'||currentView==='menu';
function build(){if(D)return;
  S=document.createElement('div');S.className='mq62-scrim';S.hidden=true;S.addEventListener('click',close);
  D=document.createElement('nav');D.className='mq62-drawer';D.id='mq62-drawer';D.setAttribute('aria-label','Actions');D.setAttribute('aria-hidden','true');D.inert=true;
  D.innerHTML=`<div class="mq62-head"><span>Help Zirkus Mond</span><button type="button" class="mq62-x" aria-label="Close the side menu">✕</button></div>
   <ul>${ITEMS.map(x=>`${x.sep?'<li class="mq62-sep" aria-hidden="true"></li>':''}<li><button type="button" class="mq62-it" data-view="${x.view}" data-k="${x.k}" style="--c:${x.c}"><span class="mq62-ic">${x.ic()||''}</span><span class="mq62-tx"><b>${E(x.t)}</b><small>${E(x.s)}</small></span></button></li>`).join('')}</ul>`;
  D.querySelector('.mq62-x').onclick=close;
  /* the global [data-view] handler opens the screen; here we only close the panel */
  D.querySelectorAll('.mq62-it').forEach(b=>b.addEventListener('click',()=>{try{window.mqDiag&&mqDiag('tap',b.dataset.k,'drawer')}catch(e){}close(true)}));
  let x0=null;D.addEventListener('touchstart',e=>{x0=e.touches[0].clientX},{passive:true});
  D.addEventListener('touchmove',e=>{if(x0!=null&&e.touches[0].clientX-x0<-45){x0=null;close()}},{passive:true});
  document.body.appendChild(S);document.body.appendChild(D);try{window.mqLangPlace&&mqLangPlace()}catch(e){}}
function isOpen(){return !!D&&D.classList.contains('on')}
function open(){if(!onMap())return;build();S.hidden=false;D.inert=false;D.setAttribute('aria-hidden','false');
  requestAnimationFrame(()=>{D.classList.add('on');S.classList.add('on')});tabState(true);
  setTimeout(()=>{try{D.querySelector('.mq62-it').focus({preventScroll:true})}catch(e){}},60)}
function close(quiet){if(!D||!isOpen())return;D.classList.remove('on');S.classList.remove('on');D.inert=true;D.setAttribute('aria-hidden','true');tabState(false);
  setTimeout(()=>{if(S&&!isOpen())S.hidden=true},250);
  if(quiet!==true){const t=document.querySelector('.mq62-tab');if(t)try{t.focus({preventScroll:true})}catch(e){}}}
function tabState(on){const t=document.querySelector('.mq62-tab');if(t)t.setAttribute('aria-expanded',on?'true':'false')}
function place(){const host=document.querySelector('.map-world');
  if(!onMap()||!host){close(true);return}
  if(host.querySelector('.mq62-tab'))return;
  const t=document.createElement('button');t.type='button';t.className='mq62-tab';t.setAttribute('aria-controls','mq62-drawer');t.setAttribute('aria-expanded','false');
  t.setAttribute('aria-label','Open the side menu: Flyers, Stickers, New location, Gallery');
  t.innerHTML='<span aria-hidden="true">ACTIONS</span><i aria-hidden="true">›</i>';t.onclick=()=>isOpen()?close():open();host.appendChild(t)}
/* swipe in from the left edge of the map */
let sx=null,sy=0;
document.addEventListener('touchstart',e=>{const p=e.touches[0];sx=onMap()&&!isOpen()&&p.clientX<18&&!document.querySelector('.lunar-sheet,.mq40-sheet,.mq33-stage')?p.clientX:null;sy=p.clientY},{passive:true});
document.addEventListener('touchmove',e=>{if(sx==null)return;const p=e.touches[0];if(Math.abs(p.clientY-sy)>40){sx=null;return}if(p.clientX-sx>40){sx=null;open()}},{passive:true});
document.addEventListener('keydown',e=>{if(e.key==='Escape'&&isOpen())close()});
const _go=go;go=function(){close(true);const r=_go.apply(this,arguments);setTimeout(place,30);return r};
setInterval(()=>{try{place()}catch(e){}},1500);
window.mqDrawer={open,close,isOpen};
})();
