/* MondQuest mini-game · Balloon Knives: your Lunito throws knives at the spinning circus wheel. Pop the balloons, never hit a knife that is already stuck. */
(function(){'use strict';
(window.mqArcadeGames||(window.mqArcadeGames={})).knives={name:'Balloon Knives',color:'#FFD666',blurb:'Throw knives at the spinning wheel and pop the balloons.',
how:'Tap to throw. Pop the balloons, don’t hit a knife that’s already stuck.',
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0)}size();
  const ro=()=>size();addEventListener('resize',ro);
  const GAP=.2,BAL=.24;                                   // radians: closest two knives may be, and a balloon's width
  let round=0,ang=0,spin=1.6,knives=[],balloons=[],left=0,fly=null,score=0,lives=3,t=0,rt=0,last=0,raf=0,paused=false,over=false,flash=0,shake=0,bits=[],banner=null,breaking=0,cool=0,throwAnim=0;
  const cx=()=>W/2, cy=()=>H*.34, RAD=()=>Math.min(W*.3,H*.2), knifeL=()=>RAD()*.55;
  const BCOL=['#FF5C8A','#FFD666','#35C7FF','#7CFF6B','#B48CFF'];
  function newRound(){round++;knives=[];balloons=[];ang=Math.random()*6;rt=0;
    left=Math.min(12,5+round);const nb=Math.min(8,2+Math.ceil(round*.8));
    for(let i=0;i<nb;i++){balloons.push({a:i/nb*Math.PI*2+Math.random()*.3,c:BCOL[i%BCOL.length],pop:0})}
    const pre=round>=3?Math.min(4,round-2):0;for(let i=0;i<pre;i++){let a,ok,tries=0;do{a=Math.random()*Math.PI*2;ok=knives.every(k=>dist(k,a)>GAP*2)&&balloons.every(b=>dist(b.a,a)>BAL*1.5)}while(!ok&&tries++<40);knives.push(a)}
    banner={txt:'Round '+round+(round%5===0?' · Super spin!':''),t:1.3}}
  const dist=(a,b)=>{let d=Math.abs(((a-b)%(Math.PI*2)+Math.PI*3)%(Math.PI*2)-Math.PI);return d};
  /* how the wheel turns: changes with the rounds (steady, speeding, back and forth) */
  function speed(){const base=1.4+Math.min(1.6,round*.12)*(round%5===0?1.5:1),m=round%3;if(m===1)return base;if(m===2)return base*(1+.6*Math.sin(rt*1.3));return base*Math.cos(rt*.9)*1.4}
  function throwKnife(e,force){if(e)e.preventDefault();if((paused&&!force)||over||fly||breaking||cool>0||left<=0)return;fly={y:H*.86,hit:false};left--;throwAnim=.18;api.tone(500,.04,.03)}
  cv.addEventListener('pointerdown',throwKnife);const key=e=>{if(e.code==='Space'){e.preventDefault();throwKnife()}};addEventListener('keydown',key);
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function pop(b){b.pop=.5;score+=3;hud();api.tone(900+Math.random()*200,.07,.05);for(let i=0;i<10;i++)bits.push({x:cx()+Math.cos(b.a+ang)*(RAD()+RAD()*.2),y:cy()+Math.sin(b.a+ang)*(RAD()+RAD()*.2),vx:(Math.random()-.5)*300,vy:(Math.random()-.5)*300,l:.6,c:b.c})}
  function step(dt){t+=dt;rt+=dt;cool=Math.max(0,cool-dt);throwAnim=Math.max(0,throwAnim-dt);
    if(breaking){breaking-=dt;if(breaking<=0){breaking=0;newRound()}}
    else ang+=speed()*dt;
    balloons.forEach(b=>{if(b.pop)b.pop=Math.max(0,b.pop-dt)});
    if(fly){fly.y-=H*2.6*dt;const hitY=cy()+RAD();
      if(!fly.bounce&&fly.y-knifeL()*.5<=hitY){const local=((Math.PI/2-ang)%(Math.PI*2)+Math.PI*2)%(Math.PI*2);
        if(knives.some(k=>dist(k,local)<GAP)){fly.bounce={vx:(Math.random()<.5?-1:1)*260,vy:420,r:0};lives--;flash=.45;shake=api.reduce?0:10;api.tone(140,.3,.06);hud();cool=.6;if(lives<=0){over=true;setTimeout(()=>api.end(score),900)}}
        else{knives.push(local);score+=1;hud();api.tone(320,.05,.04);shake=api.reduce?0:3;
          balloons.forEach(b=>{if(!b.pop&&!b.gone&&dist(b.a,local)<BAL){b.gone=true;pop(b)}});
          fly=null;
          if(left<=0){const all=balloons.every(b=>b.gone);score+=5+(all?5:0);hud();banner={txt:all?'All balloons! +10':'Round clear! +5',t:1.2};breaking=1.1;api.tone(660,.1,.05);setTimeout(()=>api.tone(990,.12,.05),120)}}}
      if(fly&&fly.bounce){const b=fly.bounce;fly.x=(fly.x||cx())+b.vx*dt;fly.y+=b.vy*dt+(b.vy*=1,0);b.vy+=900*dt;b.r+=dt*12;if(fly.y>H+40){fly=null;if(!over&&left<=0){breaking=1.1}}}}
    bits.forEach(p=>{p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy+=500*dt});bits=bits.filter(p=>p.l>0);
    if(banner){banner.t-=dt;if(banner.t<=0)banner=null}flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30)}
  function knife(x,y,rot,s){ctx.save();ctx.translate(x,y);ctx.rotate(rot);ctx.fillStyle='#e8eef8';ctx.strokeStyle='#8fa0c8';ctx.lineWidth=1.5;
    ctx.beginPath();ctx.moveTo(0,-s*.5);ctx.lineTo(s*.07,-s*.05);ctx.lineTo(-s*.07,-s*.05);ctx.closePath();ctx.fill();ctx.stroke();
    ctx.fillStyle='#FFD666';ctx.fillRect(-s*.1,-s*.06,s*.2,s*.05);ctx.fillStyle='#1f4fa8';ctx.fillRect(-s*.05,-s*.01,s*.1,s*.32);ctx.restore()}
  function draw(){ctx.setTransform(DPR,0,0,DPR,0,0);ctx.fillStyle='#163a80';ctx.fillRect(0,0,W,H);ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#1f4fa8':'#163a80';ctx.beginPath();ctx.moveTo(W/2,-H*.1);ctx.lineTo(i/12*W*1.6-W*.3,H);ctx.lineTo((i+1)/12*W*1.6-W*.3,H);ctx.fill()}   // tent stripes
    ctx.fillStyle='rgba(255,214,102,.08)';ctx.beginPath();ctx.moveTo(W/2,0);ctx.lineTo(W/2-RAD()*1.8,H*.75);ctx.lineTo(W/2+RAD()*1.8,H*.75);ctx.fill();               // spotlight
    ctx.fillStyle='#0d2260';ctx.fillRect(0,H*.82,W,H*.18);ctx.fillStyle='#FFD666';for(let x=0;x<W;x+=28)ctx.fillRect(x,H*.82,14,6);
    const R=RAD(),X=cx(),Y=cy(),bk=breaking?Math.min(1,(1.1-breaking)*2):0;
    // the wheel
    ctx.save();ctx.translate(X,Y);if(bk){ctx.globalAlpha=1-bk;ctx.scale(1+bk*.4,1+bk*.4)}ctx.rotate(ang);
    for(let i=0;i<12;i++){ctx.fillStyle=i%2?'#FFD666':'#1f4fa8';ctx.beginPath();ctx.moveTo(0,0);ctx.arc(0,0,R,i*Math.PI/6,(i+1)*Math.PI/6);ctx.fill()}
    ctx.fillStyle='#fff';ctx.beginPath();ctx.arc(0,0,R*.32,0,7);ctx.fill();ctx.fillStyle='#1f4fa8';ctx.beginPath();ctx.arc(0,0,R*.16,0,7);ctx.fill();
    ctx.strokeStyle='#FFD666';ctx.lineWidth=5;ctx.beginPath();ctx.arc(0,0,R,0,7);ctx.stroke();
    knives.forEach(a=>{const L=knifeL();knife(Math.cos(a)*(R+L*.35),Math.sin(a)*(R+L*.35),a-Math.PI/2,L)});
    balloons.forEach(b=>{if(b.gone&&!b.pop)return;const r=R*.14,d=R+r*1.25;ctx.save();ctx.translate(Math.cos(b.a)*d,Math.sin(b.a)*d);ctx.rotate(b.a+Math.PI/2);
      if(b.pop){ctx.globalAlpha=b.pop*2;ctx.strokeStyle=b.c;ctx.lineWidth=3;for(let i=0;i<8;i++){const q=i*Math.PI/4;ctx.beginPath();ctx.moveTo(Math.cos(q)*r,Math.sin(q)*r);ctx.lineTo(Math.cos(q)*r*2,Math.sin(q)*r*2);ctx.stroke()}}
      else{ctx.strokeStyle='rgba(255,255,255,.6)';ctx.lineWidth=1;ctx.beginPath();ctx.moveTo(0,r*1.2);ctx.lineTo(0,r*.9);ctx.stroke();ctx.fillStyle=b.c;ctx.beginPath();ctx.ellipse(0,0,r*.85,r,0,0,7);ctx.fill();ctx.fillStyle='rgba(255,255,255,.45)';ctx.beginPath();ctx.ellipse(-r*.3,-r*.35,r*.18,r*.28,0,0,7);ctx.fill()}
      ctx.restore()});ctx.restore();
    // the knife in the air, the Lunito who throws it
    if(fly){if(fly.bounce)knife(fly.x||X,fly.y,fly.bounce.r,knifeL());else knife(X,fly.y,0,knifeL())}
    const img=api.lunito,s=Math.min(W*.34,H*.2),ly=H*.97;if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(X,ly);ctx.scale(1,1-throwAnim*.6);ctx.drawImage(img,-s/2,-s,s,s);ctx.restore()}
    if(!fly&&left>0&&!breaking&&!over)knife(X,ly-s*1.02,0,knifeL());
    for(let i=0;i<left-(fly?0:1)&&i<12;i++){knife(18+i*12,H*.8-4,0,knifeL()*.5)}                                        // knives left
    bits.forEach(p=>{ctx.globalAlpha=Math.max(0,p.l/.6);ctx.fillStyle=p.c;ctx.fillRect(p.x-3,p.y-3,6,6)});ctx.globalAlpha=1;
    if(banner){ctx.font='800 22px system-ui,sans-serif';ctx.textAlign='center';ctx.fillStyle='#FFD666';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(banner.txt,W/2,H*.66);ctx.shadowBlur=0}
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.55})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.033,last?(ts-last)/1000:0);last=ts;if(!over)step(dt);draw()}
  newRound();hud();raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){if(over)return;over=true;api.end(score)},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);removeEventListener('keydown',key);cv.removeEventListener('pointerdown',throwKnife)},
    _test:{throwKnife:()=>throwKnife(null,true),step,score:()=>score,lives:()=>lives,round:()=>round,knives:()=>knives,balloons:()=>balloons,left:()=>left,fly:()=>fly,setAng:a=>{ang=a},ang:()=>ang}}}};
})();
