/* MondQuest mini-game · Moon Juggling: tap the moons and planets before they fall. */
(function(){'use strict';
(window.mqArcadeGames||(window.mqArcadeGames={})).juggling={name:'Moon Juggling',color:'#7CF7FF',blurb:'Help your Lunito juggle moons and planets.',how:'Tap each moon or planet to toss it back up. Don’t let 3 fall! More join the act as you go.',
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}size();
  const ro=()=>size();addEventListener('resize',ro);
  const LIMIT=50,KINDS=['moon','planet','moon','ring','sun'],COL=['#FFE08A','#FF8FD1','#FFE08A','#9A8CFF','#FFB347'];
  let objs=[],score=0,lives=3,t=0,last=0,raf=0,paused=false,over=false,next=0,lean=0,flash=0,shake=0;
  const stars=Array.from({length:api.reduce?40:80},()=>({x:Math.random(),y:Math.random()*.8,s:Math.random()*1.6+.3,p:Math.random()*6}));
  const g=()=>H*(1.05+Math.min(.5,t/90));                                  // gravity grows a little over time
  const handY=()=>H*.78, R=()=>Math.max(20,Math.min(W,H)*.06);
  function spawn(){const i=objs.length%KINDS.length;objs.push({x:W/2+(Math.random()-.5)*W*.2,y:handY(),vx:(Math.random()-.5)*W*.35,vy:-Math.sqrt(2*g()*H*(.45+Math.random()*.15)),r:R()*(.85+Math.random()*.3),k:KINDS[i],c:COL[i],rot:0,drop:0})}
  spawn();next=6;
  function toss(o){o.vy=-Math.sqrt(2*g()*Math.max(H*.25,o.y-H*.1)*(.75+Math.random()*.2));o.vx=(W/2-o.x)*.6+(Math.random()-.5)*W*.4;score++;lean=o.x<W/2?-1:1;api.tone(520+Math.min(score,40)*12,.08,.04);api.hud(score,'❤'.repeat(lives))}
  function tap(e){if(paused||over)return;const r=cv.getBoundingClientRect(),x=(e.clientX-r.left),y=(e.clientY-r.top);let best=null,bd=1e9;
    objs.forEach(o=>{if(o.drop)return;const d=Math.hypot(o.x-x,o.y-y);if(d<o.r*1.9&&d<bd){bd=d;best=o}});if(best)toss(best);e.preventDefault()}
  cv.addEventListener('pointerdown',tap);
  function drawObj(o){ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);ctx.shadowColor=o.c;ctx.shadowBlur=api.reduce?6:16;
    if(o.k==='ring'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r*.8,0,7);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#FFE08A';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,o.r*1.3,o.r*.38,-.35,0,7);ctx.stroke()}
    else if(o.k==='sun'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r*.8,0,7);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=o.c;ctx.lineWidth=3;for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*o.r*.95,Math.sin(a)*o.r*.95);ctx.lineTo(Math.cos(a)*o.r*1.25,Math.sin(a)*o.r*1.25);ctx.stroke()}}
    else if(o.k==='planet'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r,0,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(-o.r*.9,-o.r*.2,o.r*1.8,o.r*.18);ctx.fillRect(-o.r*.8,o.r*.25,o.r*1.6,o.r*.12)}
    else{ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r,0,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='rgba(185,119,14,.35)';[[-.35,-.25,.22],[.3,.1,.16],[-.1,.4,.12]].forEach(([a,b,c])=>{ctx.beginPath();ctx.arc(a*o.r,b*o.r,c*o.r,0,7);ctx.fill()})}
    ctx.restore()}
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.05,last?(ts-last)/1000:0);last=ts;if(over)return;t+=dt;
    if(t>=next&&objs.length<5){spawn();next=t+(objs.length<3?8:11)}
    objs.forEach(o=>{if(o.drop){o.drop-=dt;return}o.vy+=g()*dt;o.x+=o.vx*dt;o.y+=o.vy*dt;o.rot+=o.vx*dt*.01;
      if(o.x<o.r){o.x=o.r;o.vx=Math.abs(o.vx)}if(o.x>W-o.r){o.x=W-o.r;o.vx=-Math.abs(o.vx)}if(o.y<o.r){o.y=o.r;o.vy=Math.abs(o.vy)*.3}
      if(o.y>handY()+o.r*1.2&&o.vy>0){lives--;flash=.35;shake=api.reduce?0:8;api.tone(140,.25,.06);api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)));
        if(lives<=0){over=true;setTimeout(()=>api.end(score),700);return}o.drop=1;o.x=W/2;o.y=handY();o.vy=-Math.sqrt(2*g()*H*.45);o.vx=(Math.random()-.5)*W*.3}});
    if(t>=LIMIT){over=true;api.tone(880,.2,.05);setTimeout(()=>api.end(score),500)}
    lean*=.92;flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30);draw()}
  function draw(){ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0b0e3a');gr.addColorStop(1,'#2a1658');ctx.fillStyle=gr;ctx.fillRect(-10,-10,W+20,H+20);
    stars.forEach(s=>{ctx.globalAlpha=api.reduce?.7:.4+.6*Math.abs(Math.sin(t*1.5+s.p));ctx.fillStyle='#fff';ctx.fillRect(s.x*W,s.y*H,s.s,s.s)});ctx.globalAlpha=1;
    ctx.fillStyle='rgba(124,247,255,.12)';ctx.beginPath();ctx.ellipse(W/2,H*.97,W*.42,H*.05,0,0,7);ctx.fill();                         // little ring stage
    const lw=Math.min(W*.42,H*.3),img=api.lunito;if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(W/2,H*.98);ctx.rotate(lean*.08);ctx.drawImage(img,-lw/2,-lw*1.02,lw,lw);ctx.restore()}
    objs.forEach(o=>{if(o.drop){ctx.globalAlpha=.4}drawObj(o);ctx.globalAlpha=1});
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(Math.max(0,Math.ceil(LIMIT-t))+' s',W/2,22);
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.6})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  api.hud(0,'❤❤❤');raf=requestAnimationFrame(frame);
  const self={pause(){paused=true},resume(){paused=false;last=0},stop(quit){if(over)return;over=true;api.end(score)},destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);cv.removeEventListener('pointerdown',tap)},
    _test:{score:()=>score,toss:()=>{const o=objs.find(x=>!x.drop);if(o)toss(o)},objs:()=>objs.length}};
  return self}};
})();
