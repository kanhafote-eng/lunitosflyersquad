/* MondQuest · Club Passing on the main map.
   Players (16+, sharing their location) form circles of up to 10. Clubs fly in arcs between their real spots on the map.
   Every phone draws the same clubs from the member list and the start time; only joins, drops and a heartbeat travel.
   Members keep their club in the air by tapping the big button in rhythm. Everyone online (16+) sees the clubs fly. */
(function(){'use strict';
const BEAT=750,FLY=1500,WIN=190,BEAT_EVERY=4000,OUT=3000;
const E=s=>esc(String(s==null?'':s));
const P={circles:[],log:[],ok:false,skew:0,mine:null,me:'',energy:100,drops:0,out:0,secs:0,lastBeat:0,hit:{},streak:0,best:0,sharingN:0,amSharing:false,seenDrop:{},bubbles:[],earned:0,busy:false};
const now=()=>Date.now()+P.skew;
const u16=()=>{try{return mqAgeU16()}catch(e){return false}};
const LM=()=>{try{return leafletInstance}catch(e){return null}};
const onMap=()=>currentView==='map'&&!!document.getElementById('leaflet-map');

/* ---------- data from the server ---------- */
function feed(r){if(!r||!r.ok)return;if(r.now)P.skew=r.now-Date.now();
  P.ok=!!r.passOk&&!u16();P.circles=P.ok?(r.circles||[]):[];P.log=P.ok?(r.passLog||[]):[];
  const sh=r.sharing||[];P.sharingN=sh.length;P.amSharing=sh.some(x=>x.me);const me=sh.find(x=>x.me);if(me)P.me=me.pid;
  if(P.mine){const c=P.circles.find(x=>x.id===P.mine.id);if(c)adopt(c)}
  else{const c=P.circles.find(k=>k.m.some(m=>m.pid&&m.pid===P.me));if(c&&P.me)adopt(c,true)}
  noteDrops();offer();ui()}
function adopt(c,resume){const was=P.mine;P.mine=c;
  if(!was&&resume){P.energy=100;P.lastBeat=Date.now();startLoops()}
  P.circles=P.circles.filter(x=>x.id!==c.id).concat([c])}
function noteDrops(){P.circles.forEach(c=>c.m.forEach(m=>{const k=c.id+':'+m.pid;if(m.x&&m.x>(P.seenDrop[k]||0)){if(P.seenDrop[k]!==undefined&&m.pid!==P.me&&now()-m.x<8000)P.bubbles.push({pid:m.pid,at:Date.now(),txt:'💥 '+m.name+' dropped!'});P.seenDrop[k]=m.x}else if(P.seenDrop[k]===undefined)P.seenDrop[k]=m.x||0}))}

/* ---------- joining, beating, leaving ---------- */
async function call(o){return mqPost(Object.assign({player:{code:state.user.code,name:state.user.name}},o))}
async function ensureSharing(){if(P.amSharing)return true;if(typeof shareLocation!=='function')return false;
  shareLocation();for(let i=0;i<24;i++){await new Promise(r=>setTimeout(r,500));try{if((window.mqPresence.sharing()||[]).some(x=>x.me)){P.amSharing=true;return true}}catch(e){}}
  return false}
async function enter(id){if(P.busy||!state.user)return;P.busy=true;hideCall();
  try{if(!await ensureSharing()){toast('Share your location to play Club Passing.');return}
    const r=await call(id?{action:'passJoin',id}:{action:'passStart'});
    if(!r||!r.ok){toast((r&&r.error)||'Could not join the circle. Try again.');return}
    if(r.now)P.skew=r.now-Date.now();P.me=r.me||P.me;P.energy=100;P.drops=0;P.out=0;P.secs=0;P.streak=0;P.best=0;P.earned=0;P.hit={};P.lastBeat=Date.now();P.grace=Date.now()+3000;P.lastN=0;
    adopt(r.circle);startLoops();ui();if(LM())fitCircle();
    toast(r.circle.m.length>1?'You joined the circle: tap the club in rhythm!':'Circle started: tap the club in rhythm while others join!')}
  catch(e){toast('Could not reach the server. Try again.')}finally{P.busy=false}}
async function leave(){const c=P.mine;if(!c)return;P.mine=null;stopLoops();ui();try{await call({action:'passBeat',id:c.id,leave:true})}catch(e){}
  try{mqSheet.presence()}catch(e){}}
let beatT=0;
async function beat(){if(!P.mine||document.hidden)return;const id=P.mine.id,secs=P.secs;P.secs=0;
  try{const r=await call({action:'passBeat',id,secs,drops:P.drops});
    if(!r||!r.ok){P.secs+=secs;return}if(r.now)P.skew=r.now-Date.now();
    if(r.gone){if(P.mine&&P.mine.id===id){P.mine=null;stopLoops();ui();toast('You left the circle.')}return}
    adopt(r.circle);noteDrops();
    if(r.earned){P.earned+=r.earned;try{r.state&&window.mqEcon&&mqEcon.adopt(r.state)}catch(e){}toast('+1 Mondino 🌙 for passing in rhythm!')}}
  catch(e){P.secs+=secs}}
function startLoops(){clearInterval(beatT);beatT=setInterval(beat,BEAT_EVERY);loop()}
function stopLoops(){clearInterval(beatT);beatT=0}

/* ---------- rhythm ---------- */
const beatIdx=t=>Math.round((t-(P.mine?P.mine.at:0))/BEAT);
function tap(e){if(e){e.preventDefault();e.stopPropagation()}if(!P.mine)return;const t=now();
  if(P.out>Date.now()){return}
  const k=beatIdx(t),off=Math.abs(t-(P.mine.at+k*BEAT));
  if(off<=WIN&&!P.hit[k]){P.hit[k]=1;P.energy=Math.min(100,P.energy+12);P.streak++;P.best=Math.max(P.best,P.streak);flash('good')}
  else if(!P.hit[k]){P.energy-=5;flash('off')}
  if(P.energy<=0)drop()}
function drop(){P.drops++;P.out=Date.now()+OUT;P.energy=70;P.streak=0;P.hit={};flash('drop');P.bubbles.push({pid:P.me,at:Date.now(),txt:'💥 You dropped! Back in 3…'});
  try{if(navigator.vibrate)navigator.vibrate(120)}catch(e){}beat()}
let lastChecked=0,lastSec=0;
function rhythmTick(){if(!P.mine)return;const t=now(),k=Math.floor((t-P.mine.at-WIN-10)/BEAT);   // the last beat whose tap window has closed
  if(!lastChecked)lastChecked=k;
  const n=P.mine.m.length;if(n>=2&&P.lastN<2)P.grace=Date.now()+3000;P.lastN=n;
  if(n<2||Date.now()<(P.grace||0)){lastChecked=k;lastSec=Date.now();return}   // waiting alone or just started: no pressure
  if(Date.now()>P.out){for(let i=lastChecked+1;i<=k;i++){if(!P.hit[i]){P.energy-=9;P.streak=0}delete P.hit[i-8]}if(P.energy<=0)drop()}
  lastChecked=k;const s=Date.now();if(lastSec&&Date.now()>P.out&&P.energy>40)P.secs+=(s-lastSec)/1000;lastSec=s}

/* ---------- drawing on the map ---------- */
let cv=null,cx=null,raf=0;
function canvas(){const host=document.getElementById('leaflet-map');if(!host)return null;
  if(!cv||!host.contains(cv)){cv=document.createElement('canvas');cv.className='mq38-sky';host.appendChild(cv);cx=cv.getContext('2d')}
  const r=host.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);if(cv.width!==Math.round(r.width*d)||cv.height!==Math.round(r.height*d)){cv.width=Math.round(r.width*d);cv.height=Math.round(r.height*d);cv.style.width=r.width+'px';cv.style.height=r.height+'px'}
  cx.setTransform(d,0,0,d,0,0);return r}
function spots(c){const L=LM();const pts=c.m.map(m=>{const p=L.latLngToContainerPoint([m.lat,m.lng]);return {x:p.x,y:p.y,m}});
  // players in the same spot stand in a small ring so their clubs can still fly
  const g={};pts.forEach(p=>{const k=Math.round(p.x/26)+':'+Math.round(p.y/26);(g[k]=g[k]||[]).push(p)});
  Object.values(g).forEach(a=>{if(a.length<2)return;const R=16+a.length*4;a.forEach((p,i)=>{const q=i/a.length*Math.PI*2-Math.PI/2;p.x+=Math.cos(q)*R;p.y+=Math.sin(q)*R})});return pts}
function club(x,y,rot,s,alpha){cx.save();cx.globalAlpha=alpha;cx.translate(x,y);cx.rotate(rot);cx.shadowColor='rgba(255,214,102,.9)';cx.shadowBlur=10;
  cx.fillStyle='#FFD666';cx.beginPath();cx.ellipse(0,s*.12,s*.2,s*.42,0,0,7);cx.fill();cx.shadowBlur=0;
  cx.fillStyle='#1f4fa8';cx.fillRect(-s*.2,s*.02,s*.4,s*.08);cx.fillRect(-s*.17,s*.22,s*.34,s*.07);
  cx.fillStyle='#1f4fa8';cx.fillRect(-s*.05,-s*.55,s*.1,s*.36);cx.fillStyle='#fff';cx.beginPath();cx.arc(0,-s*.58,s*.08,0,7);cx.fill();cx.restore()}
function arcPt(a,b,p,h){const mx=(a.x+b.x)/2,my=(a.y+b.y)/2-h,q=1-p;return {x:q*q*a.x+2*q*p*mx+p*p*b.x,y:q*q*a.y+2*q*p*my+p*p*b.y}}
function draw(){const r=canvas();if(!r)return;cx.clearRect(0,0,r.width,r.height);const t=now(),W=r.width,H=r.height;
  P.circles.forEach(c=>{if(!c.m.length)return;let pts;try{pts=spots(c)}catch(e){return}const n=pts.length,mine=P.mine&&P.mine.id===c.id;
    const minX=Math.min(...pts.map(p=>p.x)),maxX=Math.max(...pts.map(p=>p.x)),minY=Math.min(...pts.map(p=>p.y)),maxY=Math.max(...pts.map(p=>p.y));
    if(maxX<-200||minX>W+200||maxY<-300||minY>H+200)return;
    const S=mine?36:30;
    if(n===1){const p=pts[0],u=((t-c.at)%FLY)/FLY,h=60*Math.sin(u*Math.PI);club(p.x,p.y-30-h,u*Math.PI*4,S,1)}
    else for(let i=0;i<n;i++){const u=(t-c.at)/FLY+i/n,hop=Math.floor(u),pr=u-hop,f=((i+hop)%n+n)%n,to=(f+1)%n,a=pts[f],b=pts[to];
      const d=Math.hypot(b.x-a.x,b.y-a.y),h=Math.max(40,Math.min(220,d*.4)),A={x:a.x,y:a.y-28},B={x:b.x,y:b.y-28};
      const tm=b.m,outT=(tm.pid===P.me&&mine)?(P.out>Date.now()):(tm.x&&t-tm.x<OUT);
      if(outT&&pr>.8){const q=arcPt(A,B,.8,h),fall=(pr-.8)/.2;club(q.x,q.y+fall*90,pr*14,S,1-fall);continue}
      for(let k=4;k>=1;k--){const q=arcPt(A,B,Math.max(0,pr-k*.035),h);club(q.x,q.y,(pr-k*.035)*Math.PI*3,S*.8,.12*(5-k)/4)}
      const q=arcPt(A,B,pr,h);club(q.x,q.y,pr*Math.PI*3,S,1)}
    // a badge over the circle: how many are juggling
    const bx=(minX+maxX)/2,by=minY-(n>1?Math.min(220,(maxX-minX)*.4)+40:90);cx.font='800 13px system-ui,sans-serif';const label='🤹 '+n+(n===1?' · waiting':'');const w=cx.measureText(label).width+16;
    cx.fillStyle='rgba(10,26,74,.82)';cx.strokeStyle='#FFD666';cx.lineWidth=1.5;cx.beginPath();cx.roundRect?cx.roundRect(bx-w/2,by-12,w,24,12):cx.rect(bx-w/2,by-12,w,24);cx.fill();cx.stroke();cx.fillStyle='#FFD666';cx.textAlign='center';cx.textBaseline='middle';cx.fillText(label,bx,by+1);
    P.bubbles=P.bubbles.filter(b=>Date.now()-b.at<2600);P.bubbles.forEach(b=>{const p=pts.find(x=>x.m.pid===b.pid);if(!p)return;const k=(Date.now()-b.at)/2600;cx.globalAlpha=1-k;cx.fillStyle='#fff';cx.font='800 13px system-ui,sans-serif';cx.fillText(b.txt,p.x,p.y-70-k*20);cx.globalAlpha=1})})}
function loop(){cancelAnimationFrame(raf);const f=()=>{raf=0;if(!P.circles.length&&!P.mine){if(cv)cv.getContext('2d').clearRect(0,0,cv.width,cv.height);return}
  raf=requestAnimationFrame(f);if(document.hidden)return;rhythmTick();if(onMap()&&LM()){try{draw()}catch(e){}}pulse()};raf=requestAnimationFrame(f)}
function fitCircle(){try{const c=P.mine;if(!c||c.m.length<2)return;const b=L.latLngBounds(c.m.map(m=>[m.lat,m.lng]));LM().fitBounds(b.pad(.35),{maxZoom:16,animate:true})}catch(e){}}

/* ---------- the rhythm button and the calls to play ---------- */
let pad=null,callEl=null,chip=null;
function ui(){const showPad=!!P.mine&&onMap();
  if(showPad&&(!pad||!document.body.contains(pad))){pad=document.createElement('div');pad.className='mq38-pad';
    pad.innerHTML='<div class="mq38-info"><b data-n></b><span data-s></span><button type="button" class="mq38-mini" data-fit aria-label="Show the circle">⤢</button><button type="button" class="mq38-mini" data-leave aria-label="Leave the circle">✕</button></div><button type="button" class="mq38-tap" aria-label="Tap in rhythm"><span class="mq38-ring"></span><span class="mq38-club">'+svgClub()+'</span></button><small class="mq38-hint">TAP IN RHYTHM</small>';
    document.body.appendChild(pad);pad.querySelector('.mq38-tap').addEventListener('pointerdown',tap);pad.querySelector('[data-leave]').onclick=leave;pad.querySelector('[data-fit]').onclick=fitCircle}
  if(!showPad&&pad){pad.remove();pad=null}
  if(pad){const n=P.mine.m.length;pad.querySelector('[data-n]').textContent='🤹 '+n+(n===1?' · waiting for jugglers':' jugglers');pad.querySelector('[data-s]').textContent=' · 🔥 '+P.streak+(P.earned?' · +'+P.earned+' 🌙':'')}
  // a chip on the map to start or join when playing is possible
  const can=P.ok&&!P.mine&&onMap()&&!u16()&&(P.circles.length||P.sharingN-(P.amSharing?1:0)>=1);
  if(can&&(!chip||!document.body.contains(chip))){chip=document.createElement('button');chip.type='button';chip.className='mq38-chip';chip.onclick=()=>offer(true);document.body.appendChild(chip)}
  if(!can&&chip){chip.remove();chip=null}
  if(chip){const c=open();chip.innerHTML=c?`🤹 Club Passing · ${c.m.length} <b>Join</b>`:'🤹 Club Passing'}
  if(P.circles.length||P.mine)loop()}
const open=()=>P.circles.filter(c=>c.m.length<10).sort((a,b)=>b.m.length-a.m.length)[0]||null;
function offer(force){if(!P.ok||P.mine||u16()||!state.user||!onMap())return;
  const c=open(),others=P.sharingN-(P.amSharing?1:0);
  let key,html,btn;
  if(c){key='mq38-seen-'+c.id;html=`<b>${E(c.m[0]&&c.m[0].name||'Someone')}</b>${c.m.length>1?` and ${c.m.length-1} more are`:' is'} passing clubs on the map!`;btn='Join'}
  else if(others>=1){key='mq38-offer';html=`<b>${others+(P.amSharing?1:0)} jugglers</b> are online. Start a Club Passing on the map?`;btn='Start'}
  else{if(force)toast('Nobody else is sharing their location right now. Club Passing needs 2 jugglers.');return}
  if(!force){try{const v=+localStorage.getItem(key)||0;if(Date.now()-v<(c?864e5:30*60000))return;localStorage.setItem(key,String(Date.now()))}catch(e){}}
  hideCall();callEl=document.createElement('div');callEl.className='mq38-call';callEl.setAttribute('role','dialog');
  callEl.innerHTML=`<span class="mq38-ic">${svgClub()}</span><p>${html}${P.amSharing?'':'<br><small>Your location will be shared (roughly) while you play.</small>'}</p><div><button type="button" class="mq38-go">${btn}</button><button type="button" class="mq38-no">Not now</button></div>`;
  document.body.appendChild(callEl);requestAnimationFrame(()=>callEl&&callEl.classList.add('in'));
  callEl.querySelector('.mq38-go').onclick=()=>enter(c?c.id:'');callEl.querySelector('.mq38-no').onclick=hideCall;
  setTimeout(()=>{if(callEl&&!force)hideCall()},45000)}
function hideCall(){if(callEl){callEl.remove();callEl=null}}
let lastBeatShown=-1;
function pulse(){if(!pad||!P.mine)return;const t=now(),k=beatIdx(t),ph=Math.abs(t-(P.mine.at+k*BEAT))/BEAT;const b=pad.querySelector('.mq38-tap');
  const out=P.out>Date.now();b.style.setProperty('--s',String(1+Math.max(0,.12-ph*.3)));b.style.setProperty('--e',Math.max(0,P.energy)+'%');b.classList.toggle('out',out);b.classList.toggle('low',P.energy<35);
  if(k!==lastBeatShown){lastBeatShown=k;const s=pad.querySelector('[data-s]');if(s)s.textContent=' · 🔥 '+P.streak+(P.earned?' · +'+P.earned+' 🌙':'')}}
function flash(kind){if(!pad)return;const b=pad.querySelector('.mq38-tap');b.classList.remove('good','off','drop');void b.offsetWidth;b.classList.add(kind)}
function svgClub(){return '<svg viewBox="0 0 24 48" aria-hidden="true"><ellipse cx="12" cy="30" rx="8" ry="15" fill="#FFD666"/><rect x="4" y="26" width="16" height="3" fill="#1f4fa8"/><rect x="5" y="34" width="14" height="3" fill="#1f4fa8"/><rect x="10" y="4" width="4" height="14" fill="#1f4fa8"/><circle cx="12" cy="4" r="3" fill="#fff"/></svg>'}

/* ---------- keep the map layer and buttons in step with the screen ---------- */
const _go=go;go=function(){const r=_go.apply(this,arguments);setTimeout(ui,50);return r};
setInterval(()=>{try{ui()}catch(e){}},2000);
window.mqPassing={feed,log:()=>P.log,state:()=>P,enter,leave,tap,_test:{drop,beat,now,BEAT}};
})();
