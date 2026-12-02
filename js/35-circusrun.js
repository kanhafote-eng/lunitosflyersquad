/* MondQuest mini-game · Cosmic Circus Run: an auto-running circus platformer.
   Built to grow: every stage ("scene") is plain data registered with MQRun.scene({...}) — add a new file in js/run/ and it joins the show.
   See docs/circus-run.md for the format. */
(function(){'use strict';
const SCENES=[];
const MQRun=window.MQRun={scenes:SCENES,scene(def){if(!SCENES.some(s=>s.id===def.id))SCENES.push(def);SCENES.sort((a,b)=>(a.order||0)-(b.order||0))},villains:{},items:{}};
/* friendly Lunitos waiting in cages: every stage can hide a few */
const FRIENDS=[{skin:'#FFB3E6',hair:'#35E6FF',suit:'#9A6BFF'},{skin:'#B8F2C2',hair:'#FFD666',suit:'#FF6B9A'},{skin:'#FFD9B8',hair:'#7A4A2A',suit:'#35C7FF'},{skin:'#E8D2FF',hair:'#FF8A3D',suit:'#2EC4B6'}];
function svgImg(look){const img=new Image();try{img.src=window.mqLunitoSrc?mqLunitoSrc(look):''}catch(e){}return img}
let friendImgs=null;
(window.mqArcadeGames||(window.mqArcadeGames={})).run={name:'Cosmic Circus Run',color:'#FF8FD1',blurb:'Run through the space circus, swing, bounce and free the Lunitos.',
how:'Tap to jump, hold to jump higher. On a trapeze, tap to let go.',
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0,T=40,BASE=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);T=Math.min(H/11,W/6.6);BASE=H*.88}size();
  const ro=()=>size();addEventListener('resize',ro);
  if(!friendImgs)friendImgs=FRIENDS.map(svgImg);
  const G=38,JUMP=13,HOLD_G=.42,HOLD_MAX=.26,PW=.7,PH=1.05;                  // tiles and seconds
  let speed=4.6,lap=0,world=[],ground=[],built=0,sceneI=0,chunkN=0;
  const P={x:2,y:0,vx:speed,vy:0,on:true,hold:0,holding:false,swing:null,inv:0,coyote:0,buf:0,tramp:0,dead:0,face:0};
  let score=0,dist=0,lives=3,t=0,last=0,raf=0,paused=false,over=false,cam=0,flash=0,checkpoint=2,banner=null,shake=0,parts=[];
  const stars=Array.from({length:api.reduce?50:100},()=>({x:Math.random(),y:Math.random()*.7,s:Math.random()*1.6+.3,p:Math.random()*6}));
  /* ---------- building the course from scene data ---------- */
  function scene(){return SCENES[sceneI%SCENES.length]}
  function place(chunk,ox){
    (chunk.floor||[[0,chunk.len]]).forEach(([a,b,h,k])=>ground.push({x0:ox+a,x1:ox+b,y:h||0,p:k==='p'}));
    (chunk.items||[]).forEach(it=>{const e=Object.assign({},it,{x:(it.x||0)+ox,born:t});
      if(e.t==='trapeze'){e.ang=-.9;}
      if(e.t==='friend')e.img=friendImgs[Math.floor(Math.random()*friendImgs.length)];
      if(MQRun.villains[e.t])Object.assign(e,{vill:true,cd:1+Math.random(),alive:true});
      world.push(e)})}
  function extend(){const S=scene();
    while(built<cam/T+W/T*2.2){let c;
      if(chunkN===0)c=S.chunks[S.intro];
      else if(chunkN>=(S.length||8)){c=S.chunks[S.finish];}
      else{const pool=S.pool.filter(([id,minLap])=>(minLap||0)<=lap+chunkN/4);let tot=pool.reduce((a,p)=>a+(p[2]||1),0),r=Math.random()*tot;c=S.chunks[pool[0][0]];for(const p of pool){r-=(p[2]||1);if(r<=0){c=S.chunks[p[0]];break}}}
      place(c,built);if(chunkN===0)world.push({t:'title',x:built+1.5,name:S.name});
      built+=c.len;chunkN++;
      if(chunkN>(S.length||8)){chunkN=0;sceneI++;if(sceneI%SCENES.length===0){lap++;speed*=1.08}}}
    const gone=cam/T-6;world=world.filter(e=>(e.x||0)+(e.len||2)>gone);ground=ground.filter(g=>g.x1>gone)}
  /* ---------- helpers ---------- */
  const sx=x=>x*T-cam, sy=y=>BASE-y*T;
  function floorAt(x,y){let best=null;for(const g of ground)if(x+PW*.5>g.x0&&x-PW*.5<g.x1&&(y==null||g.y<=y+.3)&&(best===null||g.y>best))best=g.y;return best}
  function hit(){if(P.inv>0||over)return;lives--;flash=.45;shake=api.reduce?0:9;api.tone(130,.3,.06);P.inv=1.6;hud();if(lives<=0)finish()}
  function finish(){if(over)return;over=true;setTimeout(()=>api.end(score),700)}
  function pts(n,x,y,c){score+=n;hud();if(!api.reduce)for(let i=0;i<6;i++)parts.push({x,y,vx:(Math.random()-.5)*4,vy:Math.random()*4+2,l:.6,c:c||'#FFD666'})}
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function respawn(){/* back on the last floor you stood on, at its start, so there is a run-up before the gap */
    const g=P.lastG&&ground.includes(P.lastG)?P.lastG:null;
    if(g){P.x=Math.min(g.x0+.6,g.x1-.4);P.y=g.y}else{P.x=checkpoint;const f=floorAt(P.x,99);P.y=f===null?0:f}
    P.vy=0;P.vx=0;P.on=true;P.swing=null;P.dead=0;P.buf=0;P.hold=HOLD_MAX;P.coyote=0;P.cool=0;P.inv=Math.max(P.inv,1.6);
    world=world.filter(e=>!(e.t==='proj'&&Math.abs(e.x-P.x)<8));cam=P.x*T-W*.22;flash=Math.max(flash,.25)}
  function pitFall(){/* fall into the pit: a short tumble you can see, then try again */if(P.dead||over)return;P.dead=.75;P.vx=0;P.swing=null;lives--;flash=.45;shake=api.reduce?0:6;api.tone(130,.3,.06);hud();if(lives<=0)finish()}
  /* ---------- input ---------- */
  function press(e){if(e)e.preventDefault();if(paused||over)return;P.holding=true;P.buf=.14;
    if(P.swing){const s=P.swing,w=s.w;P.vx=Math.max(speed*.8,s.L*w*Math.cos(s.a)+speed*.4);P.vy=Math.max(6,s.L*w*Math.sin(s.a)+4);P.swing=null;P.on=false;P.cool=.35;api.tone(440,.08,.04)}}
  function release(){P.holding=false}
  cv.addEventListener('pointerdown',press);addEventListener('pointerup',release);addEventListener('pointercancel',release);
  const kd=e=>{if(e.code==='Space'||e.code==='ArrowUp'){if(!e.repeat)press(e)}},ku=e=>{if(e.code==='Space'||e.code==='ArrowUp')release()};addEventListener('keydown',kd);addEventListener('keyup',ku);
  /* ---------- the loop ---------- */
  function step(dt){t+=dt;P.inv=Math.max(0,P.inv-dt);P.buf=Math.max(0,P.buf-dt);P.coyote=Math.max(0,P.coyote-dt);P.tramp=Math.max(0,P.tramp-dt);P.cool=Math.max(0,(P.cool||0)-dt);
    if(P.dead){P.dead-=dt;P.vy-=G*dt;P.y+=P.vy*dt;P.spin=(P.spin||0)+dt*9;if(P.dead<=0){P.dead=0;P.spin=0;if(lives>0)respawn()}flash=Math.max(0,flash-dt);return}
    if(P.swing){const s=P.swing;const acc=-(G/s.L)*Math.sin(s.a);s.w+=acc*dt;
      const E=.5*s.w*s.w-(G/s.L)*Math.cos(s.a),Et=-(G/s.L)*Math.cos(1.15);if(E<Et)s.w*=1+dt*.9;                // the Lunito pumps the swing
      s.a+=s.w*dt;P.x=s.e.x+Math.sin(s.a)*s.L;P.y=s.e.y-Math.cos(s.a)*s.L-PH*.9;s.time+=dt}
    else{
      P.vx+=(speed-P.vx)*Math.min(1,dt*1.5);P.x+=P.vx*dt;
      if(P.on&&P.buf>0){P.vy=JUMP;P.on=false;P.buf=0;P.hold=0;api.tone(600,.06,.03)}
      else if(!P.on&&P.coyote>0&&P.buf>0){P.vy=JUMP;P.coyote=0;P.buf=0;P.hold=0}
      const g=(P.holding&&P.vy>0&&P.hold<HOLD_MAX)?G*HOLD_G:G;if(P.holding&&P.vy>0)P.hold+=dt;
      P.vy-=g*dt;const ny=P.y+P.vy*dt;const f=floorAt(P.x,P.y);
      if(f!==null&&P.vy<=0&&P.y>=f-.05&&ny<=f){P.y=f;P.vy=0;if(!P.on){P.on=true;}}else{if(P.on&&(f===null||P.y>f+.05)){P.on=false;P.coyote=.1}P.y=ny}
      if(P.on){const f2=floorAt(P.x,P.y);if(f2===null||f2<P.y-.05){P.on=false;P.coyote=.1}else{checkpointMaybe();const gg=ground.find(q=>Math.abs(q.y-P.y)<.06&&P.x>=q.x0&&P.x<=q.x1);if(gg)P.lastG=gg}}
      for(const g2 of ground){if(g2.p||g2.y<=P.y+.45)continue;if(P.x+PW/2>g2.x0&&P.x-PW/2<g2.x0+.3){P.x=g2.x0-PW/2-.05;P.vx=0;hit();break}}
      if(P.y<-1.2)pitFall()}
    dist=Math.max(dist,P.x);const dm=Math.floor(dist/10);if(dm>(P.dm||0)){P.dm=dm;score++;hud()}
    // things
    for(const e of world){const ex=e.x;if(ex<P.x-12||ex>P.x+30)continue;
      if(e.t==='coin'&&!e.got&&Math.abs(P.x-ex)<.6&&Math.abs(P.y+PH/2-e.y)<.75){e.got=true;pts(1,ex,e.y);api.tone(988,.06,.03)}
      else if(e.t==='friend'&&!e.got&&Math.abs(P.x-ex)<.8&&Math.abs(P.y+PH/2-(e.y||0)-.6)<1.1){e.got=t;pts(5,ex,(e.y||0)+1,'#7CF7FF');api.tone(784,.1,.04);setTimeout(()=>api.tone(1175,.12,.04),110);banner={txt:'Lunito freed! +5',t:1.4}}
      else if(e.t==='tramp'&&P.vy<0&&Math.abs(P.x-ex)<.9&&P.y<=(e.y||0)+.45&&P.y>(e.y||0)-.3){const big=P.buf>0||P.holding;P.vy=big?22:17.5;P.on=false;P.buf=0;P.hold=HOLD_MAX;e.boing=.3;api.tone(big?330:260,.12,.05)}
      else if(e.t==='trapeze'&&!P.swing&&!P.on&&!(P.cool>0)&&e.used!==t){const L=e.len||3,bx=ex+Math.sin(e.ang)*L,by=e.y-Math.cos(e.ang)*L;
        if(Math.hypot(P.x-bx,P.y+PH*.9-by)<1){P.swing={e,L,a:Math.max(-1.3,Math.min(1.3,Math.atan2(P.x-ex,e.y-(P.y+PH*.9)))),w:Math.max(1.2,P.vx/L),time:0};P.vy=0;pts(2,bx,by,'#FF8FD1');api.tone(660,.08,.04)}}
      if(e.vill&&e.alive)MQRun.villains[e.t].tick(e,dt,api_v);
      if(e.t==='proj'){e.vy-=(e.g==null?G*.55:e.g)*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.roll){const f=floorAt(e.x);if(f!==null&&e.y<f+e.r){e.y=f+e.r;e.vy=0}}e.rot=(e.rot||0)+dt*6;if(e.y<-4)e.dead=true;
        if(Math.abs(P.x-e.x)<.55+e.r&&Math.abs(P.y+PH/2-e.y)<.5+e.r){hit();e.dead=true}}}
    world=world.filter(e=>!e.dead);
    // villains: stomp from above, touch from the side hurts
    for(const e of world){if(!e.vill||!e.alive)continue;const V=MQRun.villains[e.t],hw=(V.w||.9)/2,top=(e.y||0)+(V.h||1.8);
      if(Math.abs(P.x-e.x)<hw+PW/2&&P.y<top&&P.y+PH>(e.y||0)){if(P.vy<0&&P.y>top-.6){e.alive=false;e.fall=1;P.vy=12;pts(3,e.x,top,'#FF6B6B');api.tone(220,.1,.05);banner={txt:V.name+' out of the ring! +3',t:1.2}}else hit()}
      if(e.zone&&e.zone()){const z=e.zone();if(P.x+PW/2>z[0]&&P.x-PW/2<z[1]&&P.y<z[3]&&P.y+PH>z[2])hit()}}
    parts.forEach(p=>{p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=12*dt});parts=parts.filter(p=>p.l>0);
    if(banner){banner.t-=dt;if(banner.t<=0)banner=null}
    const target=P.x*T-W*.22;cam+=(target-cam)*Math.min(1,dt*6);extend();
    flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30)}
  function checkpointMaybe(){if(P.x-checkpoint>8)checkpoint=P.x}
  const api_v={get P(){return P},G,T:()=>T,shoot(o){world.push(Object.assign({t:'proj',r:.3},o))},floorAt,get t(){return t},speed:()=>speed};
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.033,last?(ts-last)/1000:0);last=ts;if(over){draw();return}step(dt);draw()}
  /* ---------- drawing ---------- */
  function draw(){const S=scene(),th=S.theme||{};ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    const gr=ctx.createLinearGradient(0,0,0,H);gr.addColorStop(0,(th.sky||[])[0]||'#120b3e');gr.addColorStop(1,(th.sky||[])[1]||'#3a1650');ctx.fillStyle=gr;ctx.fillRect(-10,-10,W+20,H+20);
    stars.forEach(s=>{const x=((s.x*W*2-cam*.08)%W+W)%W;ctx.globalAlpha=api.reduce?.7:.4+.6*Math.abs(Math.sin(t*1.4+s.p));ctx.fillStyle='#fff';ctx.fillRect(x,s.y*H,s.s,s.s)});ctx.globalAlpha=1;
    if(th.backdrop)th.backdrop(ctx,{W,H,T,cam,t,BASE});
    // ground
    ground.forEach(g=>{const x0=sx(g.x0),x1=sx(g.x1);if(x1<-20||x0>W+20)return;const y=sy(g.y);
      if(th.floor)th.floor(ctx,x0,y,x1-x0,H-y,T,g);else{ctx.fillStyle='#b23a48';ctx.fillRect(x0,y,x1-x0,H-y)}});
    world.forEach(e=>{const x=sx(e.x);if(x<-T*4||x>W+T*4)return;const y=sy(e.y||0);
      if(e.t==='coin'&&!e.got){const s=Math.abs(Math.cos(t*4+e.x));ctx.save();ctx.translate(x,sy(e.y));ctx.scale(api.reduce?1:.35+.65*s,1);ctx.fillStyle='#F6AE1E';ctx.strokeStyle='#B9770E';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,T*.24,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#FFF3C4';ctx.beginPath();ctx.arc(T*.05,0,T*.12,0,7);ctx.fill();ctx.fillStyle='#F6AE1E';ctx.beginPath();ctx.arc(T*.11,-T*.02,T*.1,0,7);ctx.fill();ctx.restore()}
      else if(e.t==='tramp'){const b=(e.boing=Math.max(0,(e.boing||0)-1/60))*T*.6;ctx.fillStyle='#35C7FF';ctx.strokeStyle='#1b1446';ctx.lineWidth=3;ctx.fillRect(x-T*.8,y-T*.25,T*.12,T*.25);ctx.fillRect(x+T*.68,y-T*.25,T*.12,T*.25);ctx.beginPath();ctx.moveTo(x-T*.8,y-T*.3);ctx.quadraticCurveTo(x,y-T*.3+b,x+T*.8,y-T*.3);ctx.lineWidth=6;ctx.strokeStyle='#FFD666';ctx.stroke()}
      else if(e.t==='trapeze'){const L=e.len||3;let a=e.ang;if(P.swing&&P.swing.e===e)a=P.swing.a;else{e.ang=Math.sin(t*1.8+e.x)*.9;a=e.ang}
        const ax=x,ay=sy(e.y),bx=ax+Math.sin(a)*L*T,by=ay+Math.cos(a)*L*T;ctx.strokeStyle='rgba(255,214,102,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax-8,ay);ctx.lineTo(bx-8*Math.cos(a),by+8*Math.sin(a));ctx.moveTo(ax+8,ay);ctx.lineTo(bx+8*Math.cos(a),by-8*Math.sin(a));ctx.stroke();
        ctx.save();ctx.translate(bx,by);ctx.rotate(-a);ctx.strokeStyle='#FF8FD1';ctx.shadowColor='#FF8FD1';ctx.shadowBlur=12;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-T*.4,0);ctx.lineTo(T*.4,0);ctx.stroke();ctx.restore();ctx.fillStyle='#FFD666';ctx.beginPath();ctx.arc(ax,ay,4,0,7);ctx.fill()}
      else if(e.t==='friend'){const img=e.img,s=T*1.1,jump=e.got?Math.min(1,(t-e.got)*2)*T*2:0;
        if(e.got&&t-e.got>1.2)return;ctx.save();ctx.globalAlpha=e.got?Math.max(0,1-(t-e.got)/1.2):1;if(img&&img.complete)ctx.drawImage(img,x-s/2,y-s-jump,s,s);
        if(!e.got){ctx.strokeStyle='#FFD666';ctx.lineWidth=2.5;for(let i=-2;i<=2;i++){ctx.beginPath();ctx.moveTo(x+i*s*.2,y);ctx.lineTo(x+i*s*.2,y-s*1.05);ctx.stroke()}ctx.beginPath();ctx.ellipse(x,y-s*1.05,s*.45,s*.12,0,0,7);ctx.stroke()}ctx.restore()}
      else if(e.t==='title'){ctx.save();ctx.fillStyle='rgba(255,214,102,.9)';ctx.font=`900 ${Math.round(T*.5)}px system-ui,sans-serif`;ctx.textAlign='left';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(e.name,x,H*.2);ctx.restore()}
      else if(e.t==='flag'){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-T*2.4);ctx.stroke();ctx.fillStyle='#FF6B9A';ctx.beginPath();ctx.moveTo(x,y-T*2.4);ctx.lineTo(x+T*.9,y-T*2.1);ctx.lineTo(x,y-T*1.8);ctx.fill()}
      else if(e.t==='proj'){ctx.save();ctx.translate(x,sy(e.y));ctx.rotate(e.rot||0);(MQRun.items[e.kind]||MQRun.items.ball)(ctx,T*e.r);ctx.restore()}
      else if(e.vill){const V=MQRun.villains[e.t];ctx.save();if(e.fall){e.fall=Math.max(0,e.fall-1/60);ctx.globalAlpha=e.fall;ctx.translate(0,(1-e.fall)*T*2)}if(e.alive||e.fall)V.draw(ctx,x,y,T,e,t);ctx.restore()}});
    // the player's Lunito
    if(!(P.inv>0&&!P.dead&&Math.floor(t*12)%2)){const img=api.lunito,s=T*1.35,x=sx(P.x),y=sy(P.y);if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(x,y);const r=P.dead?P.spin:P.swing?-P.swing.a*.7:(!P.on?Math.max(-.3,Math.min(.3,-P.vy*.02)):Math.sin(t*16)*.05);ctx.rotate(r);ctx.drawImage(img,-s/2,-s*.98,s,s);ctx.restore()}}
    parts.forEach(p=>{ctx.globalAlpha=Math.max(0,p.l/.6);ctx.fillStyle=p.c;ctx.fillRect(sx(p.x)-2,sy(p.y)-2,4,4)});ctx.globalAlpha=1;
    if(banner){ctx.save();ctx.font=`800 ${Math.round(T*.32)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#FFD666';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(banner.txt,W/2,H*.3);ctx.restore()}
    if(t<3&&!api.reduce){ctx.save();ctx.globalAlpha=Math.max(0,1-t/3);ctx.font=`700 ${Math.round(T*.3)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('Tap to jump · hold to jump higher',W/2,H*.42);ctx.restore()}
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.55})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  extend();hud();raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){finish()},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);removeEventListener('keydown',kd);removeEventListener('keyup',ku);removeEventListener('pointerup',release);removeEventListener('pointercancel',release);cv.removeEventListener('pointerdown',press)},
    _test:{P,world:()=>world,score:()=>score,lives:()=>lives,press:()=>{const q=paused;paused=false;press();paused=q},release,step,cp:x=>{checkpoint=x},heal:()=>{lives=3;over=false},scene:()=>scene().id,ground:()=>ground,hold:()=>P.holding}}}};
})();
