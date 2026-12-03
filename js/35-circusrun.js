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
const saveKey=()=>'mq-run-save-'+((window.state&&state.user&&state.user.code)||'');
function loadSave(){try{return JSON.parse(localStorage.getItem(saveKey())||'null')}catch(e){return null}}
function writeSave(o){try{localStorage.setItem(saveKey(),JSON.stringify(o))}catch(e){}}
function rng(seed){let h=2166136261;for(const ch of String(seed))h=Math.imul(h^ch.charCodeAt(0),16777619);return()=>{h+=0x6D2B79F5;let t=h;t=Math.imul(t^t>>>15,t|1);t^=t+Math.imul(t^t>>>7,t|61);return((t^t>>>14)>>>0)/4294967296}}
MQRun.save={load:loadSave,write:writeSave,clear:()=>{try{localStorage.removeItem(saveKey())}catch(e){}}};
(window.mqArcadeGames||(window.mqArcadeGames={})).run={name:'Cosmic Circus Run',color:'#FF8FD1',blurb:'Run through the space circus, swing, bounce and free the Lunitos.',
how:'◀ ▶ to move, ⤒ to jump (hold for higher). On a trapeze, ⤒ lets go. Touch a lantern to save.',
levelsLabel:'Where to start',levelsNoSave:true,levelDefault:'continue',
levels(){const sv=loadSave();if(!sv||(!sv.cp&&!sv.si))return null;const S=(sv.sid&&SCENES.find(x=>x.id===sv.sid))||SCENES[sv.si%Math.max(1,SCENES.length)];return[{id:'continue',label:'Continue · '+(S?S.name:'')+(sv.cp?' ✦'+sv.cp:'')},{id:'new',label:'Start over'}]},
start(api){
  const cv=api.canvas,ctx=api.ctx,DPR=Math.min(2,window.devicePixelRatio||1);let W=0,H=0,T=40,BASE=0;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);T=Math.min(H/11,W/7.5);BASE=H*.8}size();
  const ro=()=>size();addEventListener('resize',ro);
  if(!friendImgs)friendImgs=FRIENDS.map(svgImg);
  const G=38,JUMP=13,HOLD_G=.42,HOLD_MAX=.26,PW=.7,PH=1.05,RUN=5;
  const P={x:2,y:0,vx:0,vy:0,on:true,hold:0,holding:false,swing:null,inv:0,coyote:0,buf:0,dead:0,face:1,cool:0};
  let world=[],ground=[],endX=0,sceneI=0,lap=0,cps=[],cpGot=0,startX=2;
  let score=0,lives=3,t=0,last=0,raf=0,paused=false,over=false,cam=0,flash=0,banner=null,shake=0,parts=[],best=0;
  const keys={l:false,r:false};
  const stars=Array.from({length:api.reduce?50:100},()=>({x:Math.random(),y:Math.random()*.7,s:Math.random()*1.6+.3,p:Math.random()*6}));
  /* ---------- a stage is built once, the same way every time (so a saved lantern is always in the same place) ---------- */
  function scene(){return SCENES[sceneI%SCENES.length]}
  function place(chunk,ox){
    (chunk.floor||[[0,chunk.len]]).forEach(([a,b,h,k,c])=>ground.push({x0:ox+a,x1:ox+b,y:h||0,p:k==='p',c}));
    (chunk.items||[]).forEach(it=>{const e=Object.assign({},it,{x:(it.x||0)+ox});
      if(e.t==='trapeze')e.ang=-.9;
      if(e.t==='friend')e.img=friendImgs[Math.floor(Math.random()*friendImgs.length)];
      if(MQRun.villains[e.t])Object.assign(e,{vill:true,cd:1+Math.random(),alive:true,home:e.x});
      world.push(e)})}
  function build(si,cpStart){sceneI=si;const S=scene(),R=rng(S.id+':'+lap),n=S.length||9;world=[];ground=[];cps=[];parts=[];
    let x=0;const seq=[S.intro];
    for(let i=0;i<n;i++){const pool=S.pool.filter(([id,from])=>(from||0)<=i/4+lap);let tot=pool.reduce((a,p)=>a+(p[2]||1),0),r=R()*tot,pick=pool[0][0];for(const p of pool){r-=(p[2]||1);if(r<=0){pick=p[0];break}}seq.push(pick)}
    seq.push(S.finish);
    seq.forEach((id,i)=>{const c=S.chunks[id];place(c,x);
      if(i===0)world.push({t:'title',x:x+1.5,name:S.name});
      if(i>0&&i<seq.length-1&&i%3===0){const f=(c.floor||[[0,c.len]])[0];if(f[0]<.5){const cp={t:'lantern',x:x+.8,y:f[2]||0,n:cps.length+1};cps.push(cp);world.push(cp)}}
      x+=c.len});
    endX=x;ground.push({x0:-6,x1:0,y:0});world.push({t:'wall',x:0});
    cpGot=Math.min(cpStart||0,cps.length);cps.forEach(c=>{if(c.n<=cpGot)c.lit=true});
    const at=cpGot?cps[cpGot-1]:null;startX=at?at.x+.4:2;P.x=startX;P.y=at?at.y:0;P.vx=0;P.vy=0;P.on=true;P.swing=null;P.dead=0;P.lastG=null;best=P.x;cam=P.x*T-W*.35}
  /* ---------- helpers ---------- */
  const sx=x=>x*T-cam, sy=y=>BASE-y*T;
  function floorAt(x,y){let b=null;for(const g of ground)if(x+PW*.5>g.x0&&x-PW*.5<g.x1&&(y==null||g.y<=y+.3)&&(b===null||g.y>b))b=g.y;return b}
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function hit(){if(P.inv>0||over||P.dead)return;lives--;flash=.45;shake=api.reduce?0:9;api.tone(130,.3,.06);P.inv=1.6;hud();if(lives<=0)finish()}
  function finish(){if(over)return;over=true;setTimeout(()=>api.end(score),700)}
  function pts(n,x,y,c){score+=n;hud();if(!api.reduce)for(let i=0;i<6;i++)parts.push({x,y,vx:(Math.random()-.5)*4,vy:Math.random()*4+2,l:.6,c:c||'#FFD666'})}
  function respawn(){const g=P.lastG&&ground.includes(P.lastG)?P.lastG:null,cp=cpGot?cps[cpGot-1]:null;
    if(g){const fromLeft=P.face>=0;P.x=fromLeft?Math.min(g.x0+.6,g.x1-.4):Math.max(g.x1-.6,g.x0+.4);P.y=g.y}else{P.x=cp?cp.x+.4:startX;P.y=cp?cp.y:0}
    P.vy=0;P.vx=0;P.on=true;P.swing=null;P.dead=0;P.buf=0;P.hold=HOLD_MAX;P.coyote=0;P.cool=0;P.inv=Math.max(P.inv,1.6);
    world=world.filter(e=>!(e.t==='proj'&&Math.abs(e.x-P.x)<8));flash=Math.max(flash,.25)}
  function pitFall(){if(P.dead||over)return;P.dead=.75;P.vx=0;P.swing=null;lives--;flash=.45;shake=api.reduce?0:6;api.tone(130,.3,.06);hud();if(lives<=0)finish()}
  /* ---------- controls: ◀ ▶ to move, ⤒ to jump; arrows/space on a keyboard ---------- */
  const pad=document.createElement('div');pad.className='mq35-pad';
  pad.innerHTML='<button type="button" class="mq35-b" data-k="l" aria-label="Move left">◀</button><button type="button" class="mq35-b" data-k="r" aria-label="Move right">▶</button><span></span><button type="button" class="mq35-b mq35-j" data-k="j" aria-label="Jump">⤒</button>';
  cv.parentNode.appendChild(pad);
  const held=new Map();
  function jumpDown(){if(paused||over)return;P.holding=true;P.buf=.14;
    if(P.swing){const s=P.swing,w=s.w;P.vx=s.L*w*Math.cos(s.a);P.vy=Math.max(5,s.L*w*Math.sin(s.a)+4);P.face=P.vx>=0?1:-1;P.swing=null;P.on=false;P.cool=.35;api.tone(440,.08,.04)}}
  function jumpUp(){P.holding=false}
  function bDown(e){const b=e.target.closest('[data-k]');if(!b)return;e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}held.set(e.pointerId,b.dataset.k);b.classList.add('on');const k=b.dataset.k;if(k==='j')jumpDown();else keys[k]=true}
  function bUp(e){const k=held.get(e.pointerId);if(!k)return;held.delete(e.pointerId);const b=pad.querySelector('[data-k="'+k+'"]');if(b)b.classList.remove('on');if(k==='j')jumpUp();else if(![...held.values()].includes(k))keys[k]=false}
  pad.addEventListener('pointerdown',bDown);pad.addEventListener('pointerup',bUp);pad.addEventListener('pointercancel',bUp);pad.addEventListener('contextmenu',e=>e.preventDefault());
  const KM={ArrowLeft:'l',KeyA:'l',ArrowRight:'r',KeyD:'r'};
  const kd=e=>{if(KM[e.code]){keys[KM[e.code]]=true;e.preventDefault()}else if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW'){e.preventDefault();if(!e.repeat)jumpDown()}};
  const ku=e=>{if(KM[e.code])keys[KM[e.code]]=false;else if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')jumpUp()};
  addEventListener('keydown',kd);addEventListener('keyup',ku);
  /* ---------- the loop ---------- */
  function step(dt){t+=dt;P.inv=Math.max(0,P.inv-dt);P.buf=Math.max(0,P.buf-dt);P.coyote=Math.max(0,P.coyote-dt);P.cool=Math.max(0,P.cool-dt);
    if(P.dead){P.dead-=dt;P.vy-=G*dt;P.y+=P.vy*dt;P.spin=(P.spin||0)+dt*9;if(P.dead<=0){P.dead=0;P.spin=0;if(lives>0)respawn()}flash=Math.max(0,flash-dt);return}
    const dir=(keys.r?1:0)-(keys.l?1:0);if(dir)P.face=dir;
    if(P.swing){const s=P.swing;s.w+=-(G/s.L)*Math.sin(s.a)*dt;
      if(dir)s.w+=dir*Math.cos(s.a)*2.2*dt;                                    // lean with ◀ ▶ to swing harder
      const E=.5*s.w*s.w-(G/s.L)*Math.cos(s.a),Et=-(G/s.L)*Math.cos(1.0);if(E<Et)s.w*=1+dt*.6;
      s.w=Math.max(-5,Math.min(5,s.w));s.a+=s.w*dt;P.x=s.e.x+Math.sin(s.a)*s.L;P.y=s.e.y-Math.cos(s.a)*s.L-PH*.9}
    else{
      const target=dir*RUN;P.vx+=(target-P.vx)*Math.min(1,dt*(P.on?12:4));P.x+=P.vx*dt;
      if(P.x<.4){P.x=.4;P.vx=Math.max(0,P.vx)}
      if(P.on&&P.buf>0){P.vy=JUMP;P.on=false;P.buf=0;P.hold=0;api.tone(600,.06,.03)}
      else if(!P.on&&P.coyote>0&&P.buf>0){P.vy=JUMP;P.coyote=0;P.buf=0;P.hold=0}
      const g=(P.holding&&P.vy>0&&P.hold<HOLD_MAX)?G*HOLD_G:G;if(P.holding&&P.vy>0)P.hold+=dt;
      P.vy-=g*dt;const ny=P.y+P.vy*dt,f=floorAt(P.x,P.y);
      if(f!==null&&P.vy<=0&&P.y>=f-.05&&ny<=f){P.y=f;P.vy=0;P.on=true}else{if(P.on&&(f===null||P.y>f+.05)){P.on=false;P.coyote=.1}P.y=ny}
      if(P.on){const f2=floorAt(P.x,P.y);if(f2===null||f2<P.y-.05){P.on=false;P.coyote=.1}else{const gg=ground.find(q=>Math.abs(q.y-P.y)<.06&&P.x>=q.x0&&P.x<=q.x1);if(gg)P.lastG=gg}}
      // walls: a higher floor is solid from the sides
      for(const q of ground){if(q.p||q.y<=P.y+.45)continue;if(P.x+PW/2>q.x0&&P.x+PW/2<q.x0+.4&&P.vx>=0){P.x=q.x0-PW/2;P.vx=0}else if(P.x-PW/2<q.x1&&P.x-PW/2>q.x1-.4&&P.vx<=0){P.x=q.x1+PW/2;P.vx=0}}
      if(P.y<-1.2)pitFall()}
    if(P.x>best+5){best=P.x;score++;hud()}else if(P.x>best)best=Math.max(best,P.x-0);
    for(const e of world){const ex=e.x;if(Math.abs(ex-P.x)>20)continue;
      if(e.t==='coin'&&!e.got&&Math.abs(P.x-ex)<.6&&Math.abs(P.y+PH/2-e.y)<.75){e.got=true;pts(1,ex,e.y);api.tone(988,.06,.03)}
      else if(e.t==='friend'&&!e.got&&Math.abs(P.x-ex)<.8&&Math.abs(P.y+PH/2-(e.y||0)-.6)<1.1){e.got=t;pts(5,ex,(e.y||0)+1,'#7CF7FF');api.tone(784,.1,.04);setTimeout(()=>api.tone(1175,.12,.04),110);banner={txt:'Lunito freed! +5',t:1.4}}
      else if(e.t==='lantern'&&!e.lit&&Math.abs(P.x-ex)<.8&&Math.abs(P.y-(e.y||0))<1.5){e.lit=true;cpGot=Math.max(cpGot,e.n);writeSave({si:sceneI,sid:scene().id,cp:cpGot,lap});api.tone(880,.1,.04);setTimeout(()=>api.tone(1320,.14,.04),120);banner={txt:'✦ Saved! You can continue from here',t:1.8}}
      else if(e.t==='flag'&&!e.got&&P.x>ex){e.got=true;pts(10,ex,2,'#FF6B9A');banner={txt:scene().name+' cleared! +10',t:2};nextScene()}
      else if(e.t==='tramp'&&P.vy<0&&Math.abs(P.x-ex)<.9&&P.y<=(e.y||0)+.45&&P.y>(e.y||0)-.3){const big=P.buf>0||P.holding;P.vy=big?22:17.5;P.on=false;P.buf=0;P.hold=HOLD_MAX;e.boing=.3;api.tone(big?330:260,.12,.05)}
      else if(e.t==='trapeze'&&!P.swing&&!P.on&&!(P.cool>0)){const L=e.len||3,bx=ex+Math.sin(e.ang)*L,by=e.y-Math.cos(e.ang)*L;
        if(Math.hypot(P.x-bx,P.y+PH*.9-by)<1){P.swing={e,L,a:Math.max(-1.3,Math.min(1.3,Math.atan2(P.x-ex,e.y-(P.y+PH*.9)))),w:Math.max(-4,Math.min(4,P.vx/L||1.2*P.face))};P.vy=0;if(!e.caught){e.caught=1;pts(2,bx,by,'#FF8FD1')}api.tone(660,.08,.04)}}
      if(e.vill&&e.alive)MQRun.villains[e.t].tick(e,dt,api_v);
      if(e.t==='proj'){e.vy-=(e.g==null?G*.55:e.g)*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.roll){const f=floorAt(e.x);if(f!==null&&e.y<f+e.r){e.y=f+e.r;e.vy=0}}if(e.g!==0)e.rot=(e.rot||0)+dt*6;e.life=(e.life||0)+dt;if(e.y<-4||e.life>6)e.dead=true;
        if(Math.abs(P.x-e.x)<.45+e.r&&Math.abs(P.y+PH/2-e.y)<.5+e.r){hit();e.dead=true}}}
    world=world.filter(e=>!e.dead);
    for(const e of world){if(!e.vill||!e.alive)continue;const V=MQRun.villains[e.t],hw=(V.w||.9)/2,top=(e.y||0)+(V.h||1.8);
      if(Math.abs(P.x-e.x)<hw+PW/2&&P.y<top&&P.y+PH>(e.y||0)){if(P.vy<0&&P.y>top-.6){e.alive=false;e.fall=1;P.vy=12;pts(3,e.x,top,'#FF6B6B');api.tone(220,.1,.05);banner={txt:V.name+' out of the ring! +3',t:1.2}}else hit()}
      if(e.zone){const z=e.zone();if(z&&P.x+PW/2>z[0]&&P.x-PW/2<z[1]&&P.y<z[3]&&P.y+PH>z[2])hit()}}
    parts.forEach(p=>{p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=12*dt});parts=parts.filter(p=>p.l>0);
    if(banner){banner.t-=dt;if(banner.t<=0)banner=null}
    const lead=P.face*W*.12,target=P.x*T-W*.5+lead;cam+=(target-cam)*Math.min(1,dt*4);cam=Math.max(cam,-T*.5);
    flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30)}
  function nextScene(){const ni=sceneI+1;if(ni%SCENES.length===0)lap++;writeSave({si:ni,sid:SCENES[ni%SCENES.length].id,cp:0,lap});setTimeout(()=>{if(!over){build(ni,0)}},1400)}
  const api_v={get P(){return P},G,T:()=>T,shoot(o){world.push(Object.assign({t:'proj',r:.3},o))},floorAt,get t(){return t},dirTo:e=>P.x<e.x?-1:1};
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const dt=Math.min(.033,last?(ts-last)/1000:0);last=ts;if(over){draw();return}step(dt);draw()}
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
      else if(e.t==='lantern'){const on=e.lit,g=on?.6+.4*Math.abs(Math.sin(t*3)):0;ctx.strokeStyle='#c8a24a';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-T*1.8);ctx.lineTo(x+T*.35,y-T*1.8);ctx.stroke();
        ctx.save();ctx.shadowColor='#7CF7FF';ctx.shadowBlur=on?24*g:0;ctx.fillStyle=on?'#7CF7FF':'#3a3f6a';ctx.strokeStyle='#FFD666';ctx.lineWidth=2;ctx.beginPath();ctx.ellipse(x+T*.35,y-T*1.45,T*.22,T*.3,0,0,7);ctx.fill();ctx.stroke();ctx.restore();
        ctx.fillStyle='#fff';ctx.font=`800 ${Math.round(T*.22)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillText(on?'✦':'?',x+T*.35,y-T*1.37)}
      else if(e.t==='wall'){ctx.fillStyle='rgba(255,214,102,.35)';ctx.fillRect(x-4,0,4,H)}
      else if(e.t==='flag'){ctx.strokeStyle='#fff';ctx.lineWidth=3;ctx.beginPath();ctx.moveTo(x,y);ctx.lineTo(x,y-T*2.4);ctx.stroke();ctx.fillStyle='#FF6B9A';ctx.beginPath();ctx.moveTo(x,y-T*2.4);ctx.lineTo(x+T*.9,y-T*2.1);ctx.lineTo(x,y-T*1.8);ctx.fill()}
      else if(e.t==='proj'){ctx.save();ctx.translate(x,sy(e.y));ctx.rotate(e.rot||0);(MQRun.items[e.kind]||MQRun.items.ball)(ctx,T*e.r);ctx.restore()}
      else if(e.vill){const V=MQRun.villains[e.t];ctx.save();if(e.fall){e.fall=Math.max(0,e.fall-1/60);ctx.globalAlpha=e.fall;ctx.translate(0,(1-e.fall)*T*2)}if(e.alive||e.fall)V.draw(ctx,x,y,T,e,t);ctx.restore()}});
    // the player's Lunito
    if(!(P.inv>0&&!P.dead&&Math.floor(t*12)%2)){const img=api.lunito,s=T*1.35,x=sx(P.x),y=sy(P.y);if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(x,y);const r=P.dead?P.spin:P.swing?-P.swing.a*.7:(!P.on?Math.max(-.3,Math.min(.3,-P.vy*.02)):Math.sin(t*16)*.05);ctx.rotate(r);if(P.face<0&&!P.swing)ctx.scale(-1,1);ctx.drawImage(img,-s/2,-s*.98,s,s);ctx.restore()}}
    parts.forEach(p=>{ctx.globalAlpha=Math.max(0,p.l/.6);ctx.fillStyle=p.c;ctx.fillRect(sx(p.x)-2,sy(p.y)-2,4,4)});ctx.globalAlpha=1;
    if(banner){ctx.save();ctx.font=`800 ${Math.round(T*.32)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#FFD666';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(banner.txt,W/2,H*.3);ctx.restore()}
    if(t<3&&!api.reduce){ctx.save();ctx.globalAlpha=Math.max(0,1-t/3);ctx.font=`700 ${Math.round(T*.3)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('◀ ▶ move · ⤒ jump',W/2,H*.42);ctx.restore()}
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.55})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  hud();
  const lv=api.level&&api.level.id,sv=loadSave();
  if(lv==='new'||!sv){MQRun.save.clear();lap=0;build(0,0)}else{lap=sv.lap||0;let si=sv.si||0;if(sv.sid){const k=SCENES.findIndex(x=>x.id===sv.sid);if(k>=0)si=k}build(si,sv.cp||0);if(sv.cp)banner={txt:'Back at lantern ✦'+sv.cp,t:1.8}}
  raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){finish()},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);removeEventListener('keydown',kd);removeEventListener('keyup',ku);pad.remove()},
    _test:{P,keys,world:()=>world,score:()=>score,lives:()=>lives,press:()=>{const q=paused;paused=false;jumpDown();paused=q},release:jumpUp,step,cp:x=>{},heal:()=>{lives=3;over=false},
      scene:()=>scene().id,ground:()=>ground,cps:()=>cps,cpGot:()=>cpGot,build,endX:()=>endX}}}};
})();
