/* MondQuest · build 66: the Moon card.
   There is no email or password: the player code is the only key to a Lunito.
   The Moon card is a picture of the Lunito with its name, code and QR, to save or screenshot.
   It shows once after the welcome guide, and any time from the Profile. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
const T=(s)=>window.mqT?mqT(s):s;
function svgUrl(s){if(!/xmlns=/.test(s))s=s.replace('<svg','<svg xmlns="http://www.w3.org/2000/svg"');return 'data:image/svg+xml;charset=utf-8,'+encodeURIComponent(s)}
function img(src){return new Promise(ok=>{const i=new Image();i.onload=()=>ok(i);i.onerror=()=>ok(null);i.src=src})}
function rr(c,x,y,w,h,r){c.beginPath();c.moveTo(x+r,y);c.arcTo(x+w,y,x+w,y+h,r);c.arcTo(x+w,y+h,x,y+h,r);c.arcTo(x,y+h,x,y,r);c.arcTo(x,y,x+w,y,r);c.closePath()}
const FONT='"Baloo 2","Trebuchet MS",system-ui,sans-serif';
/* draws the card: 1080 × 1350, the size of a phone photo in a gallery */
async function draw(){const u=state.user||{},code=u.code||'',W=1080,H=1350;
  const cv=document.createElement('canvas');cv.width=W;cv.height=H;const c=cv.getContext('2d');
  const g=c.createLinearGradient(0,0,0,H);g.addColorStop(0,'#0b1a52');g.addColorStop(1,'#050a26');c.fillStyle=g;c.fillRect(0,0,W,H);
  c.fillStyle='rgba(255,255,255,.7)';for(let i=0;i<90;i++){const x=(i*397)%W,y=(i*731)%H,r=(i%3)+1;c.beginPath();c.arc(x,y,r,0,7);c.fill()}
  c.save();c.shadowColor='#FFD666';c.shadowBlur=30;c.strokeStyle='#FFD666';c.lineWidth=8;rr(c,40,40,W-80,H-80,48);c.stroke();c.restore();
  c.textAlign='center';c.fillStyle='#FFD666';c.font=`800 46px ${FONT}`;c.fillText('MONDQUEST · '+T('MOON CARD'),W/2,140);
  c.fillStyle='#fff';c.font=`600 30px ${FONT}`;c.fillText('Zirkus Mond',W/2,190);
  const lu=await img(svgUrl(courierSvg(u)));
  if(lu){c.save();c.shadowColor='#35E6FF';c.shadowBlur=40;c.drawImage(lu,W/2-190,220,380,380);c.restore()}
  c.fillStyle='#fff';c.font=`800 72px ${FONT}`;c.fillText(String(u.name||'Lunito').slice(0,22),W/2,690);
  c.fillStyle='rgba(255,255,255,.8)';c.font=`600 30px ${FONT}`;c.fillText(T('PLAYER CODE'),W/2,760);
  c.fillStyle='#FFD666';c.font=`800 84px ${FONT}`;c.fillText(code,W/2,850);
  const q=window.mqQrSvg?await img(svgUrl(mqQrSvg('MQ:'+code,8))):null;
  if(q){c.fillStyle='#fff';rr(c,W/2-150,890,300,300,24);c.fill();c.drawImage(q,W/2-135,905,270,270)}
  c.fillStyle='#fff';c.font=`600 30px ${FONT}`;
  wrap(c,T('Keep this card: it is the key to your Lunito.'),W/2,1232,W-160,38);
  c.font=`500 26px ${FONT}`;c.fillStyle='rgba(255,255,255,.85)';wrap(c,T('New phone? Tap “I already have a Lunito” and type the code or scan the QR.'),W/2,1276,W-160,32);
  return cv}
function wrap(c,t,x,y,w,lh){const words=t.split(' ');let line='',lines=[];words.forEach(wd=>{const s=line?line+' '+wd:wd;if(c.measureText(s).width>w&&line){lines.push(line);line=wd}else line=s});lines.push(line);
  lines.forEach((l,k)=>c.fillText(l,x,y+k*lh))}
async function saveImg(cv){const name='mondquest-moon-card.png';
  /* from the picture already made (toBlob can hang on some phones) */
  let blob=null;try{const d=cv.toDataURL('image/png'),bin=atob(d.split(',')[1]),u=new Uint8Array(bin.length);for(let i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);blob=new Blob([u],{type:'image/png'})}catch(e){}
  if(!blob)return false;
  try{const f=new File([blob],name,{type:'image/png'});if(matchMedia('(pointer: coarse)').matches&&navigator.canShare&&navigator.canShare({files:[f]})){await navigator.share({files:[f],title:'MondQuest Moon card'});return true}}catch(e){if(e&&e.name==='AbortError')return false}
  /* a link outside the page: the game's own click handlers (which catch links) never see it */
  const a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.rel='noopener';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),4000);return true}
/* the card on screen */
window.mqMoonCard=async function(first){if(!state.user||!state.user.code)return;
  document.querySelectorAll('.mq66-ov').forEach(x=>x.remove());
  const o=document.createElement('div');o.className='mq66-ov';o.setAttribute('role','dialog');o.setAttribute('aria-modal','true');o.setAttribute('aria-label',T('Your Moon card'));
  o.innerHTML=`<div class="mq66-box"><h2>🌙 ${E(T('Your Moon card'))}</h2>
   <p>${E(T(first?'Your Lunito has no password. This card is the key: save it or take a screenshot now.':'Save it or take a screenshot. With the code or the QR you bring your Lunito back on any phone.'))}</p>
   <div class="mq66-pic"><p class="small">…</p></div>
   <p class="mq66-code">${E(T('PLAYER CODE'))}: <b>${E(state.user.code)}</b></p>
   <div class="mq66-row"><button type="button" class="button primary" data-mc="save">${E(T('Save the card'))}</button><button type="button" class="button quiet" data-mc="x">${E(T(first?'I saved it':'Close'))}</button></div></div>`;
  document.body.appendChild(o);
  let cv=null;try{cv=await draw();const pic=o.querySelector('.mq66-pic');const im=new Image();im.alt=T('Moon card with your Lunito, name, code and QR');im.src=cv.toDataURL('image/png');pic.innerHTML='';pic.appendChild(im)}catch(e){}
  const close=()=>{o.remove();if(first){state.user.moonCardSeen=true;try{save0()}catch(e){}}};
  o.querySelector('[data-mc=x]').onclick=close;
  o.querySelector('[data-mc=save]').onclick=async()=>{if(!cv)return;const ok=await saveImg(cv);if(ok){toast(T('Card saved 🌙'));if(first){state.user.moonCardSeen=true;try{save0()}catch(e){}}}};
  o.addEventListener('keydown',e=>{if(e.key==='Escape')close()});
  setTimeout(()=>{try{o.querySelector('[data-mc=save]').focus()}catch(e){}},50)};
function save0(){try{save()}catch(e){}}
/* once, after the welcome guide, on the main screen */
setInterval(()=>{try{if(state.user&&state.user.code&&state.guideDone&&!state.user.moonCardSeen&&(currentView==='menu'||currentView==='map')&&!document.querySelector('.mq66-ov,.guide,.mq-guide,[role=dialog]'))mqMoonCard(true)}catch(e){}},4000);
/* in the Profile, next to the player QR */
const _qc=window.mqQrCard;if(_qc)window.mqQrCard=function(){const d=_qc.apply(this,arguments);try{const b=document.createElement('button');b.type='button';b.className='button primary mq66-open';b.textContent='🌙 '+T('My Moon card');b.onclick=()=>mqMoonCard(false);d.appendChild(b)}catch(e){}return d};
})();
