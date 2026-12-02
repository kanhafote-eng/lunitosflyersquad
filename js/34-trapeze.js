/* MondQuest mini-game · Cosmic Trapeze: let go at the right moment and catch the next bar between the asteroids. */
(function(){'use strict';
(window.mqArcadeGames||(window.mqArcadeGames={})).trapeze={name:'Cosmic Trapeze',color:'#FF8FD1',blurb:'Fly from trapeze to trapeze across the stars.',
how:'Your Lunito swings on a trapeze. Tap anywhere to let go and fly to the next bar. Let go while swinging forward and up! Miss 3 times and the act is over.',
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}size();
  const ro=()=>size();addEventListener('resize',ro);
  const LIMIT=60,A=1.2,Lr=.28,Gr=1.3,CATCH=.085;          // tuned so the right moment is about a quarter of each swing
  const L=()=>H*Lr,G=()=>H*Gr,OM=()=>Math.sqrt(G()/L()),TOPY=()=>H*.2;
  let bars=[],cur=0,me={x:0,y:0,vx:0,vy:0,fly:false,rot:0},score=0,lives=3,t=0,last=0,raf=0,paused=false,over=false,cam=0,flash=0,fall=0,trail=[];
  const stars=Array.from({length:api.reduce?50:110},()=>({x:Math.random()*3,y:Math.random(),s:Math.random()*1.7+.3,p:Math.random()*6,d:.2+Math.random()*.6}));
  const rocks=Array.from({length:7},(_,i)=>({x:i*.6+.3,y:.35+Math.random()*.5,r:.02+Math.random()*.03,s:(Math.random()-.5)*.6,a:Math.random()*6}));
  const gapAt=i=>H*Math.min(.6,.44+i*.012);                 // the bars move apart a little as you go
  function addBar(){const i=bars.length,prev=bars[i-1];bars.push({x:prev?prev.x+gapAt(i):W*.28,ph:prev?prev.ph+Math.PI:0})}
  for(let i=0;i<4;i++)addBar();
  const ang=(b,tt)=>A*Math.sin(OM()*tt+b.ph);
  const end=(b,tt)=>{const a=ang(b,tt);return[b.x+L()*Math.sin(a),TOPY()+L()*Math.cos(a)]};
  function release(){if(me.fly||over||paused||fall)return;const b=bars[cur],a=ang(b,t),w=A*OM()*Math.cos(OM()*t+b.ph);
    me.vx=L()*w*Math.cos(a);me.vy=-L()*w*Math.sin(a);me.fly=true;api.tone(440,.08,.04)}
  function tap(e){e.preventDefault();release()}
  cv.addEventListener('pointerdown',tap);const key=e=>{if(e.code==='Space'){e.preventDefault();release()}};addEventListener('keydown',key);
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.033,last?(ts-last)/1000:0);last=ts;if(over)return;t+=dt;
    if(fall){fall-=dt;me.vy+=G()*dt;me.x+=me.vx*dt;me.y+=me.vy*dt;me.rot+=dt*6;if(fall<=0){fall=0;me.fly=false;me.rot=0;if(lives<=0){over=true;api.end(score);return}}}
    else if(!me.fly){const p=end(bars[cur],t);me.x=p[0];me.y=p[1];me.rot=ang(bars[cur],t)}
    else{me.vy+=G()*dt;me.x+=me.vx*dt;me.y+=me.vy*dt;me.rot+=dt*4;
      const nb=bars[cur+1],p=end(nb,t);
      if(Math.hypot(me.x-p[0],me.y-p[1])<H*CATCH){cur++;me.fly=false;score++;api.tone(660+Math.min(score,20)*25,.1,.05);hud();if(bars.length<cur+4)addBar()}
      else if(me.y>H*1.05||me.x>p[0]+H*.6){lives--;flash=.4;api.tone(130,.3,.06);hud();fall=me.y>H?.01:.5;me.fly=false}}   // missed: back to the bar you left
    if(!api.reduce){trail.push([me.x,me.y]);if(trail.length>14)trail.shift()}
    const target=bars[cur].x-W*.32;cam+=(target-cam)*Math.min(1,dt*3);
    rocks.forEach(r=>{r.a+=dt*r.s});
    if(t>=LIMIT){over=true;api.tone(880,.2,.05);setTimeout(()=>api.end(score),400)}
    flash=Math.max(0,flash-dt);draw()}
  function draw(){const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,'#120b3e');gr.addColorStop(1,'#3a1650');ctx.fillStyle=gr;ctx.fillRect(0,0,W,H);
    stars.forEach(s=>{const x=((s.x*W-cam*s.d)%(W*3)+W*3)%(W*3);if(x>W)return;ctx.globalAlpha=api.reduce?.7:.4+.6*Math.abs(Math.sin(t*1.3+s.p));ctx.fillStyle='#fff';ctx.fillRect(x,s.y*H,s.s,s.s)});ctx.globalAlpha=1;
    ctx.save();ctx.translate(-cam,0);
    rocks.forEach(r=>{const span=W*4.2,x=((r.x*W-cam*.25)%span+span)%span+cam*1-W*.2;ctx.save();ctx.translate(x,r.y*H);ctx.rotate(r.a);ctx.fillStyle='#5b4a7a';ctx.strokeStyle='#8f7cc0';ctx.lineWidth=2;ctx.beginPath();const rr=r.r*H;for(let k=0;k<7;k++){const a=k/7*Math.PI*2,q=rr*(.75+(k%3)*.15);k?ctx.lineTo(Math.cos(a)*q,Math.sin(a)*q):ctx.moveTo(Math.cos(a)*q,Math.sin(a)*q)}ctx.closePath();ctx.fill();ctx.stroke();ctx.restore()});
    bars.forEach((b,i)=>{if(b.x-cam<-W*.5||b.x-cam>W*1.5)return;const[ex,ey]=end(b,t),a=ang(b,t);
      ctx.strokeStyle='rgba(255,214,102,.5)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(b.x-14,TOPY());ctx.lineTo(ex-14*Math.cos(a),ey+14*Math.sin(a));ctx.moveTo(b.x+14,TOPY());ctx.lineTo(ex+14*Math.cos(a),ey-14*Math.sin(a));ctx.stroke();
      ctx.save();ctx.translate(ex,ey);ctx.rotate(-a);ctx.strokeStyle=i===cur+1?'#FF8FD1':'#FFD666';ctx.shadowColor=ctx.strokeStyle;ctx.shadowBlur=i===cur+1?16:6;ctx.lineWidth=6;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-18,0);ctx.lineTo(18,0);ctx.stroke();ctx.restore();
      ctx.fillStyle='#FFD666';ctx.beginPath();ctx.arc(b.x,TOPY(),5,0,7);ctx.fill()});
    if(trail.length>1){ctx.strokeStyle='rgba(255,143,209,.35)';ctx.lineWidth=4;ctx.beginPath();trail.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.stroke()}
    const img=api.lunito,s=Math.min(W*.24,H*.15);if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(me.x,me.y);ctx.rotate(me.fly||fall?me.rot:-me.rot*.6);ctx.drawImage(img,-s/2,-s*.08,s,s);ctx.restore()}
    ctx.restore();
    ctx.fillStyle='rgba(255,255,255,.75)';ctx.font='600 13px system-ui,sans-serif';ctx.textAlign='center';ctx.fillText(Math.max(0,Math.ceil(LIMIT-t))+' s'+(score===0&&!me.fly?' · tap to let go!':''),W/2,H*.06+16);
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.55})`;ctx.fillRect(0,0,W,H)}}
  hud();raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){if(over)return;over=true;api.end(score)},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);removeEventListener('keydown',key);cv.removeEventListener('pointerdown',tap)},
    _test:{score:()=>score,state:()=>({cur,fly:me.fly,lives,t}),
      /* release at the best moment of the current swing: used by the automatic tests to check the act is possible */
      bestRelease(){const b=bars[cur],nb=bars[cur+1],P=2*Math.PI/OM();let best=null;for(let k=0;k<240;k++){const tt=t+k/240*P,a=ang(b,tt),w=A*OM()*Math.cos(OM()*tt+b.ph);let x=b.x+L()*Math.sin(a),y=TOPY()+L()*Math.cos(a),vx=L()*w*Math.cos(a),vy=-L()*w*Math.sin(a);
        for(let j=1;j<400;j++){const d=j*.004;const px=x+vx*d,py=y+vy*d+.5*G()*d*d,q=end(nb,tt+d);if(Math.hypot(px-q[0],py-q[1])<H*CATCH*.6){best=tt;break}if(py>H)break}if(best!==null)break}return best===null?null:best-t}}}}};
})();
