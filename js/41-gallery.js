/* MondQuest · build 57: the Sticker Gallery (every sticker photo, stars from other players, photo of the week)
   and the icon buttons on the left of the main screen: drop flyers, spot a sticker, add a new place, gallery. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const me=()=>String(state.user&&state.user.code||'');
const ago=ms=>{const m=Math.max(0,Math.round((Date.now()-ms)/60000));return m<2?'just now':m<60?m+' min ago':m<1440?Math.round(m/60)+' h ago':m<43200?Math.round(m/1440)+' d ago':new Date(ms).toLocaleDateString('en-GB',{day:'numeric',month:'short'})};
const lun=l=>{try{return window.mqLunitoSrc?mqLunitoSrc(l||{}):''}catch(e){return ''}};
const STAR='<svg viewBox="0 0 24 24" aria-hidden="true"><path d="m12 3 2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z"/></svg>';
const TRASH='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 7h16"/><path d="M10 11v6M14 11v6"/><path d="M6 7l1 13h10l1-13"/><path d="M9 7V4h6v3"/></svg>';
window.mqTrashIcon=TRASH;
/* ---------- stars: one per player and photo; tap again to take it back ---------- */
function starBtn(it){
  if(it.me)return `<span class="mq57-star own" title="Stars on your photo">${STAR}<span>${it.stars||0}</span></span>`;
  return `<button type="button" class="mq57-star${it.starred?' on':''}" data-star="${E(it.id)}" aria-pressed="${it.starred?'true':'false'}" aria-label="${it.starred?'Take back your star':'Give a star'}">${STAR}<span>${it.stars||0}</span></button>`}
window.mqStarBtn=starBtn;
const busy={};
async function star(id){
  if(busy[id])return;busy[id]=1;
  const btns=[...document.querySelectorAll('[data-star]')].filter(b=>b.dataset.star===id),was=btns[0]&&btns[0].classList.contains('on'),n0=+(btns[0]&&btns[0].querySelector('span').textContent)||0;
  const show=(on,n)=>{document.querySelectorAll('[data-star]').forEach(b=>{if(b.dataset.star!==id)return;b.classList.toggle('on',on);b.setAttribute('aria-pressed',on?'true':'false');b.setAttribute('aria-label',on?'Take back your star':'Give a star');b.querySelector('span').textContent=n});
    const it=G.byId[id];if(it){it.starred=on;it.stars=n}};
  show(!was,Math.max(0,n0+(was?-1:1)));if(!was){btns.forEach(b=>{b.classList.remove('pop');void b.offsetWidth;b.classList.add('pop')})}
  try{const r=await mqPost({action:'photoStar',id,on:!was,player:{code:me(),name:state.user&&state.user.name}});
    if(!r||!r.ok)throw Error(r&&r.error||'Could not give the star.');show(!!r.starred,r.stars);window.mqWorldInfoReset&&mqWorldInfoReset(id)}
  catch(e){show(was,n0);toast(e.message||'Could not reach the circus. Try again.')}
  finally{delete busy[id]}}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-star]');if(!b)return;e.preventDefault();e.stopPropagation();star(b.dataset.star)},true);
/* ---------- the gallery screen ---------- */
const G={sort:'top',items:[],next:null,week:null,picks:[],total:0,byId:{},loading:false,err:''};
function remember(list){list.forEach(it=>{if(it)G.byId[it.id]=it})}
async function load(more){
  if(G.loading)return;G.loading=true;G.err='';if(!more)paint();
  try{const r=await mqPost({action:'galleryGet',sort:G.sort,offset:more?G.next:0,player:{code:me(),name:state.user&&state.user.name}});
    if(!r||!r.ok)throw Error(r&&r.error||'');
    if(more)G.items=G.items.concat(r.items);else{G.items=r.items;G.week=r.week;G.picks=r.picks||[]}
    G.next=r.next;G.total=r.total;remember(G.items);remember(G.picks);remember([G.week])}
  catch(e){G.err='Could not reach the circus. Check your connection and try again.'}
  finally{G.loading=false;if(currentView==='gallery')paint()}}
function where(it){return [it.text,it.country].filter(Boolean).join(', ')}
function card(it){
  return `<article class="mq57-card" data-gid="${E(it.id)}"><button type="button" class="mq57-ph" data-gbig="${E(it.id)}" aria-label="See the photo by ${E(it.nick)} big">${it.thumb?`<img src="${E(it.thumb)}" alt="Sticker photo by ${E(it.nick)}" loading="lazy">`:''}</button>
   <div class="mq57-meta"><img class="mq57-lun" src="${E(lun(it.look))}" alt=""><span><b>${E(it.nick)}</b><small>${E(where(it)||ago(it.at))}</small></span>${starBtn(it)}</div>
   ${it.me?`<button type="button" class="mq57-del" data-sdel="${E(it.id)}" aria-label="Remove my photo" title="Remove">${TRASH}</button>`:''}</article>`}
function paint(){
  if(currentView!=='gallery')return;
  const tabs=[['top','Top '+STAR],['new','New'],['mine','Mine']];
  const w=G.week&&G.sort!=='mine'?G.week:null;
  const empty=G.sort==='mine'?`<div class="mq57-empty"><p>You have not shared a sticker photo yet. Spot a Zirkus Mond sticker and add a photo.</p><button type="button" class="mq57-go" data-action="mission" data-kind="spotted">Spot a sticker</button></div>`:'<div class="mq57-empty"><p>No sticker photos yet. Be the first!</p></div>';
  shell(`<section class="mq57"><h2 class="mq57-title">Sticker Gallery</h2><p class="mq57-sub">Stickers found by the Lunitos. Tap a photo to see it big, give a star to the ones you like.</p>
   ${w?`<button type="button" class="mq57-week" data-gbig="${E(w.id)}">${w.thumb?`<img src="${E(w.thumb)}" alt="">`:''}<span><small>${STAR} Photo of the week</small><b>${E(w.nick)}</b><em>${E(where(w))}</em><i>${STAR} ${w.stars}</i></span></button>`:''}
   <nav class="mq57-tabs" role="tablist">${tabs.map(([k,l])=>`<button type="button" role="tab" aria-selected="${G.sort===k}" class="${G.sort===k?'on':''}" data-gsort="${k}">${l}</button>`).join('')}</nav>
   ${G.sort==='top'&&G.picks.length?`<div class="mq57-picks"><small>Circus picks</small><div>${G.picks.map(it=>`<button type="button" data-gbig="${E(it.id)}" aria-label="Circus pick by ${E(it.nick)}">${it.thumb?`<img src="${E(it.thumb)}" alt="" loading="lazy">`:''}</button>`).join('')}</div></div>`:''}
   ${G.err?`<p class="mq57-err">${E(G.err)} <button type="button" data-gretry>Try again</button></p>`:''}
   ${G.loading&&!G.items.length?'<p class="mq57-sub">Opening the gallery…</p>':`<div class="mq57-grid">${G.items.map(card).join('')}</div>${!G.items.length&&!G.err?empty:''}`}
   ${G.next!=null?`<button type="button" class="mq57-more" data-gmore>${G.loading?'Loading…':'Show more'}</button>`:''}</section>`);
  const root=document.querySelector('.mq57');if(!root)return;
  root.querySelectorAll('[data-gsort]').forEach(b=>b.onclick=()=>{if(G.sort===b.dataset.gsort)return;G.sort=b.dataset.gsort;G.items=[];G.next=null;load()});
  const m=root.querySelector('[data-gmore]');if(m)m.onclick=()=>load(true);
  const t=root.querySelector('[data-gretry]');if(t)t.onclick=()=>load()}
document.addEventListener('click',e=>{const b=e.target.closest&&e.target.closest('[data-gbig]');if(!b)return;e.preventDefault();
  const it=G.byId[b.dataset.gbig];if(it&&window.mqBigPhoto)mqBigPhoto(it.id,it.thumb,it)});
document.addEventListener('mq-sight-removed',e=>{const id=String(e.detail||'');G.items=G.items.filter(x=>x.id!==id);G.picks=G.picks.filter(x=>x.id!==id);if(G.week&&G.week.id===id)G.week=null;delete G.byId[id];if(currentView==='gallery')paint()});
window.galleryScreen=function(){const again=currentView==='gallery'&&G.items.length;currentView='gallery';paint();if(!again)load()};
const _g=go;go=function(v){if(v==='gallery'){try{window.mqHistPush&&mqHistPush(v)}catch(e){}G.items=[];G.next=null;return galleryScreen()}return _g.apply(this,arguments)};
/* ---------- icon buttons on the left of the main screen ---------- */
const SVG=p=>`<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.9" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">${p}</svg>`;
const LEFT=[
 {k:'drop',label:'Drop off flyers',attrs:{action:'mission',kind:'drop'},svg:SVG('<path d="M7 3h7l4 4v14H7z"/><path d="M14 3v4h4"/><path d="M10 12h5M10 16h5"/>')},
 {k:'spot',label:'Spot a sticker',attrs:{action:'mission',kind:'spotted'},svg:SVG('<circle cx="10.5" cy="10.5" r="6.5"/><path d="m15.5 15.5 5 5"/><path d="m10.5 7.4 1 2 2.1.3-1.5 1.5.4 2.1-2-1-1.9 1 .4-2.1-1.5-1.5 2.1-.3z"/>')},
 {k:'discover',label:'Add a new place',attrs:{action:'mission',kind:'discover'},svg:SVG('<path d="M12 21s-6.5-5.6-6.5-11a6.5 6.5 0 0 1 13 0c0 5.4-6.5 11-6.5 11z"/><path d="M12 7v6M9 10h6"/>')},
 {k:'gallery',label:'Sticker Gallery',attrs:{view:'gallery'},svg:SVG('<rect x="3" y="7" width="14" height="13" rx="2"/><path d="M7 4h12a2 2 0 0 1 2 2v11"/><path d="m3 17 4-4 4 4 2-2 4 4"/><circle cx="12.5" cy="11" r="1.2"/>')}];
function place(){if(currentView!=='map'&&currentView!=='menu')return;const host=document.querySelector('.map-world');if(!host)return;
  LEFT.forEach((x,i)=>{if(host.querySelector('.mq57-l[data-k="'+x.k+'"]'))return;
    const b=document.createElement('button');b.type='button';b.className='world-shortcut mq57-l';b.dataset.k=x.k;b.dataset.i=i;
    Object.entries(x.attrs).forEach(([a,v])=>b.dataset[a]=v);b.setAttribute('aria-label',x.label);b.title=x.label;b.innerHTML=x.svg;
    b.addEventListener('click',()=>{try{window.mqDiag&&mqDiag('tap',x.k==='gallery'?'gallery':x.k==='spot'?'spotted':x.k,'left')}catch(e){}});
    host.appendChild(b)})}
const _go=go;go=function(){const r=_go.apply(this,arguments);setTimeout(place,30);return r};
setInterval(()=>{try{place()}catch(e){}},1500);
})();
