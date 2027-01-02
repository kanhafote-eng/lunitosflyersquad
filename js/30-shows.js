/* MondQuest · Zirkus Mond programme in the game: upcoming shows slider (notifications), a beating HQ pin with SHOW / LIVE, and a one-hour heads-up. */
(function(){'use strict';
const C=window.MQ_CONFIG||{};
const E=s=>esc(String(s==null?'':s));
const CK='mq-shows-cache',HOUR=3600e3;
let data={events:[],length:2*HOUR};try{const c=JSON.parse(localStorage.getItem(CK)||'null');if(c&&c.events)data=c}catch(e){}
const LEN=()=>data.length||2*HOUR;
async function load(){if(!C.sheetUrl)return;try{const r=await (await fetch(C.sheetUrl+'?action=events')).json();if(r&&r.ok&&Array.isArray(r.events)){data=r;try{localStorage.setItem(CK,JSON.stringify(r))}catch(e){}paintAll()}}catch(e){}}
const upcoming=()=>{const now=Date.now();return (data.events||[]).map(e=>({...e,dates:(e.dates||[]).filter(t=>t+LEN()>now)})).filter(e=>e.dates.length).sort((a,b)=>a.dates[0]-b.dates[0])};
const LOC=()=>window.mqLang&&mqLang()==='es'?'es-ES':'en-GB';
const fmtDay=t=>new Date(t).toLocaleDateString(LOC(),{weekday:'short',day:'numeric',month:'short',timeZone:'Europe/Berlin'});
const fmtTime=t=>new Date(t).toLocaleTimeString(LOC(),{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
function when(e){const d=e.dates;return d.length>1?`${d.length} dates · from ${fmtDay(d[0])}`:`${fmtDay(d[0])} · ${fmtTime(d[0])}`}
/* the show happening now or within the next hour */
function current(){const now=Date.now();let best=null;
  upcoming().forEach(e=>e.dates.forEach(t=>{if(now>=t-HOUR&&now<t+LEN()&&(!best||t<best.t))best={e,t,live:now>=t}}));return best}
/* ---------- slider on the notifications screen ---------- */
function slider(){const list=upcoming().slice(0,6);if(!list.length)return '';
  return `<section class="mq31-shows" aria-label="Upcoming shows at Zirkus Mond"><div class="eyebrow">NEXT AT ZIRKUS MOND</div><div class="mq31-track" data-mq31-track>`+
   list.map((e,i)=>`<article class="mq31-slide"><div class="mq31-img">${e.image?`<img src="${E(e.image)}" alt="${E(e.title)}" loading="${i<2?'eager':'lazy'}" decoding="async">`:'<span>🎪</span>'}</div><div class="mq31-info"><b>${E(e.title)}</b><small>${E(when(e))}</small></div>${e.link?`<a class="button mq31-buy" href="${E(e.link)}" target="_blank" rel="noopener" aria-label="Tickets for ${E(e.title)}">🎟️</a>`:''}</article>`).join('')+
   `</div><div class="mq31-dots">${list.map((e,i)=>`<i class="${i?'':'on'}"></i>`).join('')}</div></section>`}
/* build 66: the programme, as a plain list of the next shows (one line per performance) */
function programme(){const rows=[];upcoming().forEach(e=>e.dates.forEach(t=>{if(t+LEN()>Date.now())rows.push({e,t})}));rows.sort((a,b)=>a.t-b.t);
  const list=rows.slice(0,20);if(!list.length)return '';const tr=s=>window.mqT?mqT(s):s;
  return `<section class="mq66-prog" aria-label="${E(tr('Programme'))}"><div class="eyebrow">${E(tr('PROGRAMME · ZIRKUS MOND'))}</div><ul>`+
   list.map(x=>`<li><span class="mq66-when">${E(fmtDay(x.t))} · ${E(fmtTime(x.t))}</span><span class="mq66-what">${x.e.link?`<a href="${E(x.e.link)}" target="_blank" rel="noopener">${E(x.e.title)}</a>`:E(x.e.title)}</span></li>`).join('')+
   `</ul><p class="small">${E(tr('From zirkusmond.de · updated every 10 minutes'))}</p></section>`}
function addProgramme(){const sl=document.querySelector('.mq31-shows');if(!sl||document.querySelector('.mq66-prog'))return;const h=programme();if(h)sl.insertAdjacentHTML('afterend',h)}
function bindTrack(){const tr=document.querySelector('[data-mq31-track]');if(!tr||tr._b)return;tr._b=1;const ds=tr.parentNode.querySelectorAll('.mq31-dots i');
  tr.addEventListener('scroll',()=>{const w=tr.firstElementChild?tr.firstElementChild.getBoundingClientRect().width+12:1,i=Math.round(tr.scrollLeft/w);ds.forEach((d,k)=>d.classList.toggle('on',k===i))},{passive:true})}
const _an=announcements;
announcements=function(){const r=_an.apply(this,arguments);try{const card=document.querySelector('.view>.card,main .card');const h=slider();if(card&&h&&!card.querySelector('.mq31-shows')){card.insertAdjacentHTML('afterbegin',h);bindTrack()}addProgramme()}catch(e){}return r};
/* ---------- the HQ pin ---------- */
let hq=null,hqBase='';
const _add=window.mqAddHq;
if(_add)window.mqAddHq=function(map,markers){const m=_add.apply(this,arguments);hq=m;try{hqBase=m.getPopup()?m.getPopup().getContent():''}catch(e){hqBase=''}
  m.on('add',paintHq);setTimeout(paintHq,0);return m};
function popupHtml(c){const e=c.e,mins=Math.max(1,Math.round((c.t-Date.now())/60000));
  return `<div class="mq31-pop">${c.live?'<span class="mq31-tag live">🔴 LIVE now</span>':`<span class="mq31-tag">SHOW · in ${mins} min</span>`}<b>${E(e.title)}</b><small>${c.live?`Started at ${fmtTime(c.t)}`:`Starts at ${fmtTime(c.t)}`} · Zirkus Mond</small>${e.link?`<a class="button small mq31-buy" href="${E(e.link)}" target="_blank" rel="noopener">🎟️ Tickets</a>`:''}</div><hr class="mq31-hr">${hqBase}`}
function paintHq(){if(!hq)return;const el=hq.getElement&&hq.getElement();const c=current();
  if(el){el.classList.toggle('mq31-soon',!!c&&!c.live);el.classList.toggle('mq31-live',!!c&&c.live);
    let b=el.querySelector('.mq31-badge');if(c){if(!b){b=document.createElement('span');b.className='mq31-badge';el.appendChild(b)}b.textContent=c.live?'🔴 LIVE':'SHOW'}else if(b)b.remove()}
  try{const html=c?popupHtml(c):hqBase;if(hq._mq31!==html){hq._mq31=html;hq.setPopupContent(html)}}catch(e){}}
/* ---------- one-hour heads-up ---------- */
const BK='mq-shows-told';
function tell(){const c=current();if(!c||c.live||!window.mqBanner||!state.user)return;
  let told=[];try{told=JSON.parse(localStorage.getItem(BK)||'[]')}catch(e){}const k=c.e.id+'@'+c.t;if(told.includes(k))return;
  told.push(k);try{localStorage.setItem(BK,JSON.stringify(told.slice(-40)))}catch(e){}
  const mins=Math.max(1,Math.round((c.t-Date.now())/60000));
  mqBanner('🎪',`<b>${E(c.e.title)}</b> starts ${mins>=55?'in 1 hour':'in '+mins+' min'} at Zirkus Mond!`)}
function paintAll(){paintHq();tell();if(currentView==='announcements'&&!document.querySelector('.mq31-shows')){const card=document.querySelector('.view>.card,main .card'),h=slider();if(card&&h){card.insertAdjacentHTML('afterbegin',h);bindTrack()}}if(currentView==='announcements')addProgramme()}
setInterval(paintAll,30000);setInterval(load,10*60000);
document.addEventListener('visibilitychange',()=>{if(!document.hidden){load();paintAll()}});
setTimeout(load,1500);setTimeout(paintAll,2500);
window.mqShows={upcoming,current,load,_set:d=>{data=d;paintAll()}};
})();
