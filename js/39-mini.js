/* MondQuest · Mond Mini Land (phase 1): your own little circus. The server keeps it and plays the weekend shows;
   this screen shows the circus, books artists, runs rehearsals, buys petrol and popcorn and sets the ticket price. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
let V=null,tab='artists',busy=false,seenPlayed='';
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const when=ms=>{const d=new Date(ms);return d.toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'})};
const hhmm=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
const SLOT={fri:'Friday show',sat:'Saturday show',kids:'Sunday kids show',sun:'Sunday evening show'};
const stars=n=>'★'.repeat(Math.round(n))+'☆'.repeat(Math.max(0,5-Math.round(n)));
async function call(action,extra){if(busy)return;busy=true;paint();
  try{const r=await mqPost(Object.assign({action,player:{code:state.user.code,name:state.user.name}},extra||{}));
    if(r&&r.mm!=null){V=r;if(!r.ok&&r.error)toast(r.error)}else toast((r&&r.error)||'Could not reach the circus. Try again.')}
  catch(e){toast('Could not reach the circus. Try again.')}finally{busy=false;if(currentView==='mini')paint()}}
/* ---------- the little circus, drawn ---------- */
function scene(){const aud=V&&V.hist&&V.hist[0]&&V.hist[0].aud||8,n=Math.min(24,Math.max(4,Math.round(aud/3)));let crowd='';
  for(let i=0;i<n;i++){const x=40+((i*53)%250),y=190+((i*29)%34),c=['#FFD666','#35C7FF','#FF8FD1','#7CFF6B'][i%4];crowd+=`<g class="mq39-fan" style="animation-delay:${(i%7)*.2}s"><circle cx="${x}" cy="${y}" r="4.5" fill="${c}"/><rect x="${x-4}" y="${y+4}" width="8" height="8" rx="3" fill="${c}" opacity=".8"/></g>`}
  let src='';try{src=mqLunitoSrc(state.user)}catch(e){}
  return `<svg class="mq39-scene" viewBox="0 0 340 250" role="img" aria-label="Your circus">
  <defs><linearGradient id="mq39sky" x1="0" x2="0" y1="0" y2="1"><stop offset="0" stop-color="#0a1a4a"/><stop offset="1" stop-color="#1f3d8f"/></linearGradient></defs>
  <rect width="340" height="250" fill="url(#mq39sky)"/>
  ${[[30,20],[90,40],[300,25],[250,60],[150,18],[200,45],[60,70]].map(([x,y])=>`<circle cx="${x}" cy="${y}" r="1.4" fill="#fff" class="mq39-tw"/>`).join('')}
  <circle cx="290" cy="42" r="16" fill="#FFD666"/><circle cx="284" cy="38" r="15" fill="#1a3478"/>
  <polygon points="170,110 330,180 170,250 10,180" fill="#1d6b4a"/><polygon points="170,118 316,180 170,242 24,180" fill="#248a5c" opacity=".55"/>
  <g><polygon points="120,150 170,72 220,150" fill="#FFD666"/>${[0,1,2,3].map(i=>`<polygon points="${170},72 ${120+i*25},150 ${132+i*25},150" fill="#1f4fa8"/>`).join('')}
    <rect x="118" y="148" width="104" height="30" fill="#1f4fa8"/>${[0,1,2,3,4,5,6,7].map(i=>`<rect x="${118+i*13}" y="148" width="6.5" height="30" fill="#FFD666"/>`).join('')}
    <path d="M160 178 L170 158 L180 178 Z" fill="#0a1a4a"/><line x1="170" y1="72" x2="170" y2="58" stroke="#FFD666" stroke-width="2"/><path d="M170 58 l14 4 -14 4z" fill="#FF5FB0"/></g>
  <g><rect x="232" y="160" width="40" height="22" rx="3" fill="#2a1f5e" stroke="#FFD666"/><text x="252" y="175" text-anchor="middle" font-size="9" fill="#FFD666">🍿</text></g>
  <g><rect x="62" y="160" width="34" height="18" rx="3" fill="#3b3f52"/><circle cx="72" cy="169" r="5" fill="#222"/><rect x="82" y="164" width="10" height="8" fill="${V&&V.fuel>=15?'#7CFF6B':'#FF5C8A'}"/><text x="79" y="190" text-anchor="middle" font-size="8" fill="#fff" opacity=".8">⛽ ${V?V.fuel:0} L</text></g>
  ${crowd}${src?`<image href="${E(src)}" x="180" y="168" width="30" height="30"/>`:''}</svg>`}
/* ---------- tabs ---------- */
function artistsTab(){const P=V.prog,dow=V.week.dow,wk=dow<=3;
  const nMain=P.main.length,tag=nMain<8?`<b class="mq39-warn">${nMain}/8 booked: shows need 8 to 10 artists</b>`:`<b class="mq39-okk">${nMain} artists booked</b>`;
  return `<p class="mq39-hint">${tag} · Kids show: ${P.kids?E((V.artists.find(a=>a.id===P.kids)||{}).name||'—'):'<b class="mq39-warn">nobody yet</b>'}</p>
  <p class="mq39-hint">${wk?'Rehearse Monday to Thursday: each rehearsal takes 2 hours and adds +0.5★ (up to +2★). Without rehearsal an artist may fail or fall.':'Weekend: showtime! Rehearsals open again on Monday.'}</p>
  <div class="mq39-list">${V.artists.map(a=>{const inMain=P.main.includes(a.id),inKids=P.kids===a.id,form=a.bonus>=1?'g':a.bonus>0?'y':'r';
    const canReh=wk&&(inMain||inKids)&&!a.rehearsedToday&&!a.rehearsing&&a.rehearsals<4;
    return `<div class="mq39-card${inMain||inKids?' on':''}"><div class="mq39-top"><span class="mq39-form ${form}" title="Form"></span><b>${E(a.name)}</b></div>
      <div class="mq39-sub">${E(a.disc)} · <span class="mq39-st">${stars(Math.min(5,a.q+a.bonus))}</span>${a.bonus?` <small>+${a.bonus}★ rehearsed</small>`:''} · ${a.fee} MM/show</div>
      <div class="mq39-act"><button type="button" class="${inMain?'on':''}" data-main="${a.id}">${inMain?'✓ In the show':'Add to show'}</button><button type="button" class="${inKids?'on':''}" data-kids="${a.id}">${inKids?'✓ Kids show':'Kids show'}</button>
      <button type="button" data-reh="${a.id}" ${canReh?'':'disabled'}>${a.rehearsing?'Rehearsing… '+hhmm(a.rehearsing):a.rehearsals>=4?'Fully rehearsed':a.rehearsedToday?'Rehearsed today':'Rehearse'}</button></div></div>`}).join('')}</div>`}
function shopTab(){return `<div class="mq39-shop">
  <div class="mq39-item"><b>⛽ Petrol for the generators</b><small>Each show burns ${V.rules.fuelShow} L. No petrol, no show.</small><div>You have <b>${V.fuel} L</b></div><div class="mq39-buy">${[10,30,60].map(q=>`<button type="button" data-buy="fuel" data-q="${q}">+${q} L · ${q} MM</button>`).join('')}</div></div>
  <div class="mq39-item"><b>🍿 Popcorn</b><small>About 4 in 10 visitors buy one, at ${V.rules.popSell} MM. Running out makes people grumpy.</small><div>Sweet <b>${V.pop.sweet||0}</b> · Salty <b>${V.pop.salty||0}</b></div>
    <div class="mq39-buy">${['sweet','salty'].map(k=>[10,30].map(q=>`<button type="button" data-buy="${k}" data-q="${q}">+${q} ${k} · ${q} MM</button>`).join('')).join('')}</div></div>
  <div class="mq39-item"><b>🎟 Ticket price</b><small>Cheaper tickets bring more people; above 12 MM visitors complain.</small>
    <div class="mq39-price"><button type="button" data-price="-1" aria-label="Lower">−</button><b>${V.price} MM</b><button type="button" data-price="1" aria-label="Higher">+</button></div></div>
  <div class="mq39-item"><b>📣 Publicity</b><small>Every flyer you drop off for real in MondQuest this week brings more people (up to +50%).</small><div>This week: <b>${V.week.flyers} flyers</b></div></div></div>`}
function buildTab(){return `<div class="mq39-shop">
  <div class="mq39-item"><b>🎪 Small tent</b><small>Blue and yellow, ${V.rules.seats} seats in the stands.</small></div>
  <div class="mq39-item"><b>⚡ Generator</b><small>Lights and sound for every show.</small></div>
  <div class="mq39-item"><b>🍿 Popcorn stall</b><small>Sweet and salty.</small></div>
  <div class="mq39-item soon"><b>🔒 Coming next</b><small>Bar, play area, garden, sculptures, better toilets, bigger stands, sound and lights, a second tent.</small></div></div>`}
function weekTab(){const next=V.next.map(s=>`<li><b>${E(SLOT[s.slot])}</b> · ${when(s.at)} <small>(doors ${hhmm(s.at-3600000)}, closes ${hhmm(s.at+(s.slot==='kids'?2:3)*3600000)})</small></li>`).join('');
  const hist=V.hist.length?V.hist.map(h=>`<div class="mq39-show"><div><b>${E(SLOT[h.slot])}</b> · ${when(h.at)}</div>
    ${h.none?'<small>No artists were booked.</small>':h.cancel?`<small class="mq39-warn">${E(h.why)}</small>`:
    `<div class="mq39-res"><span>👥 ${h.aud}/${V.rules.seats}</span><span>${stars(h.note)}</span><span>${h.happy==='happy'?'😄 happy':h.happy==='ok'?'🙂 ok':'😕 not happy'}</span><span>+${h.inc} −${h.cost} MM</span></div>
     ${h.fails.length?`<small class="mq39-warn">${h.fails.map(f=>E(f.name)+' '+E(f.txt)).join(' · ')}</small>`:''}
     ${h.reviews.map(r=>`<blockquote>“${E(r.t)}” <cite>${'★'.repeat(r.s)} ${E(r.by)}</cite></blockquote>`).join('')}`}</div>`).join(''):'<p class="mq39-hint">No shows yet. Your first show is on Friday at 19:00.</p>';
  return `<h3 class="mq39-h">Coming up</h3><ul class="mq39-next">${next}</ul><h3 class="mq39-h">Last shows</h3>${hist}`}
/* ---------- the screen ---------- */
function paint(){if(currentView!=='mini')return;
  if(!V){shell(`<section class="mq39"><h2 class="mq39-title">Mond Mini Land</h2><p class="mq39-hint">Opening the gates…</p></section>`);return}
  const n=V.next[0],dow=V.week.dow,phase=dow<=3?'Weekday: rehearse and get ready':'Weekend: showtime!';
  const T={artists:artistsTab,shop:shopTab,build:buildTab,week:weekTab}[tab]();
  shell(`<section class="mq39${busy?' busy':''}"><h2 class="mq39-title">Mond Mini Land</h2><p class="mq39-tag">${phase} · ${DAYS[dow]}</p>
   <div class="mq39-stats"><span title="Micro Mondis">💰 <b>${V.mm}</b> MM</span><span title="Fame">${stars(V.fame)} <b>${V.fame}</b></span><span title="Petrol">⛽ <b>${V.fuel}</b> L</span><span title="Popcorn">🍿 <b>${(V.pop.sweet||0)+(V.pop.salty||0)}</b></span><span title="Ticket">🎟 <b>${V.price}</b></span></div>
   ${V.mm<0?'<p class="mq39-warn mq39-box">You are short of Micro Mondis: no new bookings or shopping until the next shows bring money in. The circus never closes.</p>':''}
   ${V.note?`<p class="mq39-box">${E(V.note)}</p>`:''}${scene()}${n?`<p class="mq39-next1">Next: <b>${E(SLOT[n.slot])}</b> · ${when(n.at)}</p>`:''}
   <nav class="mq39-tabs" role="tablist">${[['artists','🤹 Artists'],['shop','🛒 Shop'],['build','🔨 Build'],['week','📅 Week']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-tab="${k}">${l}</button>`).join('')}</nav>
   <div class="mq39-body">${T}</div></section>`);
  const root=document.querySelector('.mq39');if(!root)return;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;paint()});
  root.querySelectorAll('[data-main]').forEach(b=>b.onclick=()=>{const id=b.dataset.main,m=V.prog.main.slice(),i=m.indexOf(id);if(i>=0)m.splice(i,1);else{if(m.length>=10){toast('At most 10 artists in a show.');return}m.push(id)}
    call('miniProgram',{main:m,kids:V.prog.kids})});
  root.querySelectorAll('[data-kids]').forEach(b=>b.onclick=()=>{const id=b.dataset.kids;call('miniProgram',{main:V.prog.main,kids:V.prog.kids===id?'':id})});
  root.querySelectorAll('[data-reh]').forEach(b=>b.onclick=()=>call('miniRehearse',{id:b.dataset.reh}));
  root.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>call('miniBuy',{item:b.dataset.buy,qty:+b.dataset.q}));
  root.querySelectorAll('[data-price]').forEach(b=>b.onclick=()=>{const p=Math.max(3,Math.min(15,V.price+(+b.dataset.price)));if(p!==V.price)call('miniPrice',{price:p})});
  weekend()}
/* after a weekend: the results, once */
function weekend(){const P=(V.played||[]).filter(h=>!h.none);if(!P.length)return;const key=P.map(h=>h.at).join(',');if(key===seenPlayed)return;seenPlayed=key;
  const inc=P.reduce((a,h)=>a+(h.inc||0)-(h.cost||0),0),aud=P.reduce((a,h)=>a+(h.aud||0),0),rev=(P.find(h=>h.reviews&&h.reviews.length)||{reviews:[]}).reviews[0];
  const d=document.createElement('div');d.className='mq39-pop';d.innerHTML=`<div class="mq39-popbox"><h3>🎪 Your circus played ${P.length} show${P.length>1?'s':''}</h3><p>👥 ${aud} visitors · ${inc>=0?'+':''}${inc} MM · fame ${V.fame}★</p>${rev?`<blockquote>“${E(rev.t)}” <cite>${E(rev.by)}</cite></blockquote>`:''}<button type="button">See the week</button></div>`;
  document.body.appendChild(d);d.querySelector('button').onclick=()=>{d.remove();tab='week';paint()}}
window.miniScreen=function(){currentView='mini';paint();if(!busy)call('miniLoad')};
const _g=go;go=function(v){if(v==='mini'){try{window.mqHistPush&&mqHistPush(v)}catch(e){}return miniScreen()}return _g.apply(this,arguments)};
window.mqMini={view:()=>V,call};
})();
