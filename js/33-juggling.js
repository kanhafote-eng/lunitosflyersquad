/* MondQuest mini-game · Moon Juggling: tap to toss, hold to catch and fling, play with both hands. */
(function(){'use strict';
(window.mqArcadeGames||(window.mqArcadeGames={})).juggling={name:'Moon Juggling',color:'#7CF7FF',blurb:'Help your Lunito juggle moons and planets.',
how:'Tap a moon to toss it up. Hold it to catch it, then swipe and let go to throw it where you want. Use both hands! A new moon joins after 3, 8 and 18 throws. Don’t let 3 fall.',
levels:[{id:'easy',label:'Easy',speed:.8},{id:'medium',label:'Medium',speed:1},{id:'hard',label:'Hard',speed:1.2}],
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}size();
  const ro=()=>size();addEventListener('resize',ro);
  const SPEED=(api.level&&api.level.speed)||1,LIMIT=50,ADD=[3,8,18,30],MAXB=5,HOLD_MAX=3;
  const KINDS=['moon','planet','ring','sun','moon'],COL=['#FFE08A','#FF8FD1','#9A8CFF','#FFB347','#7CF7FF'];
  const skin=(api.user&&api.user.skin)||'#FFD9B8';
  let balls=[],score=0,lives=3,t=0,gt=0,last=0,raf=0,paused=false,over=false,lean=0,flash=0,shake=0,queued=0,hands=[0,0];
  const ptr=new Map();
  const stars=Array.from({length:api.reduce?40:80},()=>({x:Math.random(),y:Math.random()*.8,s:Math.random()*1.6+.3,p:Math.random()*6}));
  const g=()=>H*(1.05+Math.min(.35,gt/120));
  const handY=()=>H*.8, R=()=>Math.max(20,Math.min(W,H)*.06);
  const handX=i=>W/2+(i?1:-1)*Math.min(W*.2,H*.15);
  const now=()=>performance.now()/1000;
  function launch(o,hi){o.vy=-Math.sqrt(2*g()*H*(hi||(.42+Math.random()*.12)));o.vx=(W/2-o.x)*.5+(Math.random()-.5)*W*.3}
  function spawn(){const i=balls.length%KINDS.length,h=balls.length%2;hands[h]=.35;lean=h?1:-1;
    const o={x:handX(h),y:handY()-R()*.4,vx:0,vy:0,r:R()*(.85+Math.random()*.25),k:KINDS[i],c:COL[i],rot:0,drop:0,held:null};launch(o);balls.push(o);api.tone(660,.07,.035)}
  /* the Lunito opens the act by tossing the first moon */
  setTimeout(()=>{if(!over)spawn()},600);
  function counted(){score++;api.tone(520+Math.min(score,40)*12,.08,.04);
    const want=1+ADD.filter(n=>score>=n).length;if(want>balls.length+queued&&balls.length+queued<MAXB){queued++;setTimeout(()=>{queued--;if(!over)spawn()},350)}
    hud()}
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function pick(x,y){let best=null,bd=1e9;balls.forEach(o=>{if(o.drop||o.held!=null||o.y<-o.r)return;const d=Math.hypot(o.x-x,o.y-y);if(d<o.r*1.9&&d<bd){bd=d;best=o}});return best}
  const pos=e=>{const r=cv.getBoundingClientRect();return[e.clientX-r.left,e.clientY-r.top]};
  function down(e){if(paused||over)return;const[x,y]=pos(e),o=pick(x,y);e.preventDefault();if(!o)return;
    o.held=e.pointerId;o.holdT=0;o.vx=o.vy=0;ptr.set(e.pointerId,{o,t0:now(),x0:x,y0:y,h:[[x,y,now()]]});try{cv.setPointerCapture(e.pointerId)}catch(x){}}
  function move(e){const p=ptr.get(e.pointerId);if(!p)return;const[x,y]=pos(e);p.h.push([x,y,now()]);if(p.h.length>8)p.h.shift();
    const o=p.o;o.x=Math.max(o.r,Math.min(W-o.r,x));o.y=Math.max(o.r,Math.min(handY()-o.r*.2,y))}
  function up(e){const p=ptr.get(e.pointerId);if(!p)return;ptr.delete(e.pointerId);const o=p.o;o.held=null;if(over)return;
    const[x,y]=pos(e),dur=now()-p.t0,moved=Math.hypot(x-p.x0,y-p.y0);
    if(dur<.2&&moved<14){launch(o,Math.max(.25,(o.y-H*.12)/H*(.8+Math.random()*.15)));counted();return}
    const a=p.h[0],b=p.h[p.h.length-1],dt=Math.max(.016,b[2]-a[2]);let vx=(b[0]-a[0])/dt,vy=(b[1]-a[1])/dt;
    if(Math.hypot(vx,vy)<160||now()-a[2]>.25){launch(o,.38);counted();return}                   // held still: a normal toss
    const cap=H*3.2;vx=Math.max(-cap,Math.min(cap,vx))/SPEED;vy=Math.max(-cap*1.15,Math.min(H*.5,vy))/SPEED;o.vx=vx;o.vy=vy;lean=vx<0?-1:1;counted()}
  cv.addEventListener('pointerdown',down);cv.addEventListener('pointermove',move);cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  function drawObj(o){ctx.save();ctx.translate(o.x,o.y);ctx.rotate(o.rot);ctx.shadowColor=o.c;ctx.shadowBlur=api.reduce?6:(o.held!=null?28:16);
    if(o.held!=null){ctx.strokeStyle='rgba(255,255,255,.8)';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,0,o.r*1.35,0,7);ctx.stroke()}
    if(o.k==='ring'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r*.8,0,7);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle='#FFE08A';ctx.lineWidth=3;ctx.beginPath();ctx.ellipse(0,0,o.r*1.3,o.r*.38,-.35,0,7);ctx.stroke()}
    else if(o.k==='sun'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r*.8,0,7);ctx.fill();ctx.shadowBlur=0;ctx.strokeStyle=o.c;ctx.lineWidth=3;for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(a)*o.r*.95,Math.sin(a)*o.r*.95);ctx.lineTo(Math.cos(a)*o.r*1.25,Math.sin(a)*o.r*1.25);ctx.stroke()}}
    else if(o.k==='planet'){ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r,0,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='rgba(255,255,255,.35)';ctx.fillRect(-o.r*.9,-o.r*.2,o.r*1.8,o.r*.18);ctx.fillRect(-o.r*.8,o.r*.25,o.r*1.6,o.r*.12)}
    else{ctx.fillStyle=o.c;ctx.beginPath();ctx.arc(0,0,o.r,0,7);ctx.fill();ctx.shadowBlur=0;ctx.fillStyle='rgba(185,119,14,.35)';[[-.35,-.25,.22],[.3,.1,.16],[-.1,.4,.12]].forEach(([a,b,c])=>{ctx.beginPath();ctx.arc(a*o.r,b*o.r,c*o.r,0,7);ctx.fill()})}
    ctx.restore()}
  function marker(o){/* above the screen: show where it will come down */const x=Math.max(16,Math.min(W-16,o.x)),far=Math.min(1,(-o.y)/H),s=9+far*5;
    ctx.save();ctx.fillStyle=o.c;ctx.shadowColor=o.c;ctx.shadowBlur=10;ctx.globalAlpha=.6+.4*Math.abs(Math.sin(t*6));
    ctx.beginPath();ctx.moveTo(x,6);ctx.lineTo(x-s,6+s*1.3);ctx.lineTo(x+s,6+s*1.3);ctx.closePath();ctx.fill();ctx.beginPath();ctx.arc(x,14+s*1.8,4,0,7);ctx.fill();ctx.restore()}
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.05,last?(ts-last)/1000:0);last=ts;if(over)return;t+=dt;const pd=dt*SPEED;gt+=pd;
    balls.forEach(o=>{if(o.drop){o.drop-=dt;if(o.drop<=0){o.drop=0;const h=Math.random()<.5?0:1;hands[h]=.35;o.x=handX(h);o.y=handY()-o.r*.4;launch(o)}return}
      if(o.held!=null){o.holdT+=dt;if(o.holdT>HOLD_MAX){const p=[...ptr.entries()].find(([,v])=>v.o===o);if(p)ptr.delete(p[0]);o.held=null;o.vx=0;o.vy=0}return}
      o.vy+=g()*pd;o.x+=o.vx*pd;o.y+=o.vy*pd;o.rot+=o.vx*pd*.01;
      if(o.x<o.r){o.x=o.r;o.vx=Math.abs(o.vx)*.8}if(o.x>W-o.r){o.x=W-o.r;o.vx=-Math.abs(o.vx)*.8}
      if(o.y>handY()+o.r*1.2&&o.vy>0){lives--;flash=.35;shake=api.reduce?0:8;api.tone(140,.25,.06);hud();
        if(lives<=0){over=true;setTimeout(()=>api.end(score),700);return}o.drop=1}});
    if(t>=LIMIT){over=true;api.tone(880,.2,.05);setTimeout(()=>api.end(score),500)}
    lean*=.93;hands=hands.map(h=>Math.max(0,h-dt));flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30);draw()}
  function draw(){ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#0b0e3a');gr.addColorStop(1,'#2a1658');ctx.fillStyle=gr;ctx.fillRect(-10,-10,W+20,H+20);
    stars.forEach(s=>{ctx.globalAlpha=api.reduce?.7:.4+.6*Math.abs(Math.sin(t*1.5+s.p));ctx.fillStyle='#fff';ctx.fillRect(s.x*W,s.y*H,s.s,s.s)});ctx.globalAlpha=1;
    ctx.fillStyle='rgba(124,247,255,.12)';ctx.beginPath();ctx.ellipse(W/2,H*.97,W*.42,H*.05,0,0,7);ctx.fill();
    const lw=Math.min(W*.4,H*.26),img=api.lunito,bob=Math.max(hands[0],hands[1])*12;
    if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(W/2,H*.99-bob*.3);ctx.rotate(lean*.07);ctx.drawImage(img,-lw/2,-lw*1.02,lw,lw);ctx.restore()}
    for(let i=0;i<2;i++){const hx=handX(i),hy=handY()+10-hands[i]*60;ctx.save();ctx.strokeStyle='rgba(255,255,255,.25)';ctx.lineWidth=7;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(W/2+(i?1:-1)*lw*.22,H*.99-lw*.42);ctx.lineTo(hx,hy);ctx.stroke();
      ctx.fillStyle=skin;ctx.strokeStyle='#1b1446';ctx.lineWidth=2.5;ctx.beginPath();ctx.arc(hx,hy,R()*.42,0,7);ctx.fill();ctx.stroke();ctx.restore()}
    balls.forEach(o=>{if(o.y<-o.r&&!o.drop){marker(o);return}if(o.drop){ctx.globalAlpha=.35}drawObj(o);ctx.globalAlpha=1});
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(Math.max(0,Math.ceil(LIMIT-t))+' s · '+balls.length+(balls.length===1?' moon':' moons'),W/2,H*.06+16);
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.6})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  hud();raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){if(over)return;over=true;api.end(score)},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);cv.removeEventListener('pointerdown',down);cv.removeEventListener('pointermove',move);cv.removeEventListener('pointerup',up);cv.removeEventListener('pointercancel',up)},
    _test:{score:()=>score,balls:()=>balls,toss:()=>{const o=balls.find(x=>!x.drop&&x.held==null);if(o){launch(o);counted()}},speed:SPEED,size:()=>[W,H]}}}};
})();
