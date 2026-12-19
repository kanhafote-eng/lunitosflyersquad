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
how:'One finger: your Lunito runs by itself, tap anywhere to jump (hold for higher). On a trapeze, tap when the bar glows green. Best played sideways.',
levelsLabel:'Where to start',levelsNoSave:true,levelDefault:'continue',
levels(){const sv=loadSave();if(!sv||(!sv.cp&&!sv.si))return null;const S=(sv.sid&&SCENES.find(x=>x.id===sv.sid))||SCENES[sv.si%Math.max(1,SCENES.length)];return[{id:'continue',label:'Continue · '+(S?S.name:'')+(sv.cp?' ✦'+sv.cp:'')},{id:'new',label:'Start over'}]},
start(api){
  const cv=api.canvas,ctx=api.ctx;let DPR=Math.min(1.5,window.devicePixelRatio||1),low=false,acc=0,fAvg=16,fN=0,skyG=null,skyK='';   /* build 61: lighter on phones */let W=0,H=0,T=40,BASE=0;let turn=null,upright=false;
  function size(){const r=cv.getBoundingClientRect();W=r.width;H=r.height;cv.width=W*DPR;cv.height=H*DPR;ctx.setTransform(DPR,0,0,DPR,0,0);T=Math.max(22,Math.min(H/10,W/16));BASE=H*.84;checkTurn()}size();
  const ro=()=>size();addEventListener('resize',ro);
  if(!friendImgs)friendImgs=FRIENDS.map(svgImg);
  const G=38,JUMP=13,HOLD_G=.42,HOLD_MAX=.26,PW=.7,PH=1.05,RUN=5.2,SW_A=1.0,SW_W=Math.PI*2/1.7;
  const P={x:2,y:0,vx:0,vy:0,on:true,hold:0,holding:false,swing:null,fly:null,duck:false,inv:0,coyote:0,buf:0,dead:0,face:1,cool:0};
  const ph=()=>P.duck&&P.on?.6:PH;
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
    const at=cpGot?cps[cpGot-1]:null;startX=at?at.x+.4:2;P.x=startX;P.y=at?at.y:0;P.vx=0;P.vy=0;P.on=true;P.swing=null;P.fly=null;P.dead=0;P.lastG=null;best=P.x;cam=P.x*T-W*.28}
  /* ---------- helpers ---------- */
  const sx=x=>x*T-cam, sy=y=>BASE-y*T;
  function floorAt(x,y){let b=null;for(const g of ground)if(x+PW*.5>g.x0&&x-PW*.5<g.x1&&(y==null||g.y<=y+.3)&&(b===null||g.y>b))b=g.y;return b}
  function hud(){api.hud(score,'❤'.repeat(Math.max(0,lives))+'🖤'.repeat(3-Math.max(0,lives)))}
  function hit(){if(P.inv>0||over||P.dead)return;lives--;flash=.45;shake=api.reduce?0:9;api.tone(130,.3,.06);P.inv=1.6;hud();if(lives<=0)finish()}
  function finish(){if(over)return;over=true;setTimeout(()=>api.end(score),700)}
  function pts(n,x,y,c){score+=n;hud();if(!api.reduce)for(let i=0;i<6;i++)parts.push({x,y,vx:(Math.random()-.5)*4,vy:Math.random()*4+2,l:.6,c:c||'#FFD666'})}
  function respawn(){const g=P.lastG&&ground.includes(P.lastG)?P.lastG:null,cp=cpGot?cps[cpGot-1]:null;
    if(g){const fromLeft=P.face>=0;P.x=fromLeft?Math.min(g.x0+.6,g.x1-.4):Math.max(g.x1-.6,g.x0+.4);P.y=g.y}else{P.x=cp?cp.x+.4:startX;P.y=cp?cp.y:0}
    P.vy=0;P.vx=0;P.on=true;P.swing=null;P.fly=null;P.dead=0;P.buf=0;P.hold=HOLD_MAX;P.coyote=0;P.cool=0;P.inv=Math.max(P.inv,1.6);
    world=world.filter(e=>!(e.t==='proj'&&Math.abs(e.x-P.x)<8));flash=Math.max(flash,.25)}
  function pitFall(){if(P.dead||over)return;P.dead=.75;P.vx=0;P.swing=null;P.fly=null;lives--;flash=.45;shake=api.reduce?0:6;api.tone(130,.3,.06);hud();if(lives<=0)finish()}
  /* ---------- controls: the Lunito runs by itself; tap (or ⤒) to jump, hold ⤓ to duck; space / ↓ on a keyboard ---------- */
  const pad=document.createElement('div');pad.hidden=true;                      // one finger: no buttons, the whole screen jumps
  const held=new Map();
  /* trapezes: they swing in a steady rhythm; tap while the bar glows green and the Lunito flies to the next one by itself */
  const swingA=()=>{const s=P.swing;return s?SW_A*Math.sin(SW_W*(t-s.t0)):0};
  const swingGood=()=>{if(!P.swing)return false;const f=SW_W*(t-P.swing.t0),sn=Math.sin(f);return sn>.15&&(Math.cos(f)>0||sn>.85)};
  function barPos(e){const L=e.len||3,a=(P.swing&&P.swing.e===e)?swingA():e.ang||0;return {x:e.x+Math.sin(a)*L,y:e.y-Math.cos(a)*L}}
  function nextTarget(fromX){let best=null;for(const e of world)if(e.t==='trapeze'&&e.x>fromX+.5&&e.x<fromX+13&&(!best||e.x<best.x))best=e;
    if(best)return {e:best};
    let g=null;for(const q of ground)if(q.x0>fromX+.5&&q.x1-q.x0>1&&(!g||q.x0<g.x0))g=q;
    return g?{x:g.x0+.9,y:g.y}:{x:fromX+5,y:0}}
  function fly(to,d,h,net){P.swing=null;P.on=false;P.vy=0;P.fly={x0:P.x,y0:P.y,t:0,d,h,to,net}}
  function release(){const s=P.swing,e=s.e,good=swingGood();
    if(good){api.tone(440,.08,.04);const to=nextTarget(e.x);fly(to,.8,2.2,false)}
    else{lives--;flash=.45;shake=api.reduce?0:6;api.tone(130,.3,.06);hud();banner={txt:'Too early! Onto the net…',t:1.2};if(lives<=0){finish();return}
      fly({x:P.x+1.6,y:-.55,net:true},.45,.4,true)}}
  function jumpDown(){if(paused||over)return;P.holding=true;
    if(P.fly)return;if(P.swing){release();return}P.buf=.14}
  function jumpUp(){P.holding=false}
  function bDown(e){const b=e.target.closest('[data-k]');if(!b)return;e.preventDefault();try{b.setPointerCapture(e.pointerId)}catch(x){}held.set(e.pointerId,b.dataset.k);b.classList.add('on');const k=b.dataset.k;if(k==='j')jumpDown();else P.duck=true}
  function bUp(e){const k=held.get(e.pointerId);if(!k)return;held.delete(e.pointerId);const b=pad.querySelector('[data-k="'+k+'"]');if(b)b.classList.remove('on');if(k==='j')jumpUp();else if(![...held.values()].includes(k))P.duck=false}
  pad.addEventListener('pointerdown',bDown);pad.addEventListener('pointerup',bUp);pad.addEventListener('pointercancel',bUp);pad.addEventListener('contextmenu',e=>e.preventDefault());
  const cvDown=e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(x){}jumpDown()},cvUp=()=>jumpUp();cv.addEventListener('pointerdown',cvDown);cv.addEventListener('pointerup',cvUp);cv.addEventListener('pointercancel',cvUp);
  const kd=e=>{if(e.code==='ArrowDown'||e.code==='KeyS'){P.duck=true;e.preventDefault()}else if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW'){e.preventDefault();if(!e.repeat)jumpDown()}};
  const ku=e=>{if(e.code==='ArrowDown'||e.code==='KeyS')P.duck=false;else if(e.code==='Space'||e.code==='ArrowUp'||e.code==='KeyW')jumpUp()};
  addEventListener('keydown',kd);addEventListener('keyup',ku);
  /* ---------- best played sideways: on a phone held upright, ask to turn it ---------- */
  function checkTurn(){const need=H>W*1.05&&!upright;if(need&&!turn){turn=document.createElement('div');turn.className='mq35-turn';
      const can=!!(screen.orientation&&screen.orientation.lock&&document.documentElement.requestFullscreen);
      turn.innerHTML='<div><div class="mq35-phone">📱</div><b>Turn your phone sideways</b><p>Circus Run is played in landscape: you see what is coming, like the next trapeze.</p>'+(can?'<button type="button" data-rot>Turn it for me</button>':'')+'<button type="button" data-up class="alt">Play upright anyway</button></div>';
      cv.parentNode.appendChild(turn);
      const r=turn.querySelector('[data-rot]');if(r)r.onclick=()=>{document.documentElement.requestFullscreen().then(()=>screen.orientation.lock('landscape')).catch(()=>{})};
      turn.querySelector('[data-up]').onclick=()=>{upright=true;if(turn){turn.remove();turn=null}}}
    else if(!need&&turn){turn.remove();turn=null}}
  checkTurn();
  /* ---------- the loop ---------- */
  function step(dt){t+=dt;P.inv=Math.max(0,P.inv-dt);P.buf=Math.max(0,P.buf-dt);P.coyote=Math.max(0,P.coyote-dt);P.cool=Math.max(0,P.cool-dt);
    if(P.dead){P.dead-=dt;P.vy-=G*dt;P.y+=P.vy*dt;P.spin=(P.spin||0)+dt*9;if(P.dead<=0){P.dead=0;P.spin=0;if(lives>0)respawn()}flash=Math.max(0,flash-dt);return}
    if(turn&&!upright)return;                                                    // waiting for the phone to be turned
    const dir=1;P.face=1;
    if(P.fly){const f=P.fly;f.t+=dt;const k=Math.min(1,f.t/f.d);let x1,y1;if(f.to.e){const b=barPos(f.to.e);x1=b.x;y1=b.y-PH*.9}else{x1=f.to.x;y1=f.to.y}
      P.x=f.x0+(x1-f.x0)*k;P.y=f.y0+(y1-f.y0)*k+f.h*4*k*(1-k);P.vx=RUN;
      if(k>=1){P.fly=null;if(f.to.net){const to=nextTarget(P.x-1.6);api.tone(200,.1,.04);P.inv=Math.max(P.inv,1);fly(to,.9,3.2,false)}
        else if(f.to.e){P.swing={e:f.to.e,t0:t-.05};if(!f.to.e.caught){f.to.e.caught=1;pts(2,P.x,P.y+1,'#FF8FD1')}api.tone(660,.08,.04)}
        else{P.y=y1;P.vy=0;P.on=true}}}
    else if(P.swing){const s=P.swing,L=s.e.len||3,a=swingA();P.x=s.e.x+Math.sin(a)*L;P.y=s.e.y-Math.cos(a)*L-PH*.9;P.vx=0}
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
      if(P.on){for(const e of world){if(e.t!=='trapeze'||e.x<P.x||e.x-P.x>5)continue;if(floorAt(P.x+.7,P.y)===null){fly({e},.6,1.6,false);break}}}
      if(P.y<-1.2)pitFall()}
    if(P.x>best+5){best=P.x;score++;hud()}else if(P.x>best)best=Math.max(best,P.x-0);
    for(const e of world){const ex=e.x;if(Math.abs(ex-P.x)>20)continue;
      if(e.t==='coin'&&!e.got&&Math.abs(P.x-ex)<.6&&Math.abs(P.y+PH/2-e.y)<.75){e.got=true;pts(1,ex,e.y);api.tone(988,.06,.03)}
      else if(e.t==='friend'&&!e.got&&Math.abs(P.x-ex)<.8&&Math.abs(P.y+PH/2-(e.y||0)-.6)<1.1){e.got=t;pts(5,ex,(e.y||0)+1,'#7CF7FF');api.tone(784,.1,.04);setTimeout(()=>api.tone(1175,.12,.04),110);banner={txt:'Lunito freed! +5',t:1.4}}
      else if(e.t==='lantern'&&!e.lit&&Math.abs(P.x-ex)<.8&&Math.abs(P.y-(e.y||0))<1.5){e.lit=true;cpGot=Math.max(cpGot,e.n);writeSave({si:sceneI,sid:scene().id,cp:cpGot,lap});api.tone(880,.1,.04);setTimeout(()=>api.tone(1320,.14,.04),120);banner={txt:'✦ Saved! You can continue from here',t:1.8}}
      else if(e.t==='flag'&&!e.got&&P.x>ex){e.got=true;pts(10,ex,2,'#FF6B9A');banner={txt:scene().name+' cleared! +10',t:2};nextScene()}
      else if(e.t==='tramp'&&P.vy<0&&Math.abs(P.x-ex)<.9&&P.y<=(e.y||0)+.45&&P.y>(e.y||0)-.3){const big=P.buf>0||P.holding;P.vy=big?22:17.5;P.on=false;P.buf=0;P.hold=HOLD_MAX;e.boing=.3;api.tone(big?330:260,.12,.05)}
      else if(e.t==='trapeze'&&!P.swing&&!P.fly&&!P.on&&!(P.cool>0)){const b=barPos(e);
        if(Math.hypot(P.x-b.x,P.y+PH*.9-b.y)<1.4){P.swing={e,t0:t};P.vy=0;if(!e.caught){e.caught=1;pts(2,b.x,b.y,'#FF8FD1')}api.tone(660,.08,.04)}}
      if(e.vill&&e.alive)MQRun.villains[e.t].tick(e,dt,api_v);
      if(e.t==='proj'){e.vy-=(e.g==null?G*.55:e.g)*dt;e.x+=e.vx*dt;e.y+=e.vy*dt;if(e.roll){const f=floorAt(e.x);if(f!==null&&e.y<f+e.r){e.y=f+e.r;e.vy=0}}if(e.g!==0)e.rot=(e.rot||0)+dt*6;e.life=(e.life||0)+dt;if(e.y<-4||e.life>6)e.dead=true;
        if(!P.fly&&Math.abs(P.x-e.x)<.45+e.r&&e.y>P.y-e.r&&e.y<P.y+ph()+e.r*.6){hit();e.dead=true}}}
    world=world.filter(e=>!e.dead);
    for(const e of world){if(!e.vill||!e.alive)continue;const V=MQRun.villains[e.t],hw=(V.w||.9)/2,top=(e.y||0)+(V.h||1.8);
      if(P.fly)continue;
      if(Math.abs(P.x-e.x)<hw+PW/2&&P.y<top&&P.y+ph()>(e.y||0)){if(P.vy<0&&P.y>top-.6&&V.tough){P.vy=13;P.y=top;api.tone(180,.08,.04);if(!e.told){e.told=1;banner={txt:V.name+' can’t be knocked out: jump over!',t:1.4}}}else if(P.vy<0&&P.y>top-.6){e.alive=false;e.fall=1;P.vy=12;pts(3,e.x,top,'#FF6B6B');api.tone(220,.1,.05);banner={txt:V.name+' out of the ring! +3',t:1.2}}else hit()}
      if(e.zone){const z=e.zone();if(z&&P.x+PW/2>z[0]&&P.x-PW/2<z[1]&&P.y<z[3]&&P.y+ph()>z[2])hit()}}
    parts.forEach(p=>{p.l-=dt;p.x+=p.vx*dt;p.y+=p.vy*dt;p.vy-=12*dt});parts=parts.filter(p=>p.l>0);
    if(banner){banner.t-=dt;if(banner.t<=0)banner=null}
    const target=P.x*T-W*.28;cam+=(target-cam)*Math.min(1,dt*5);cam=Math.max(cam,-T*.5);
    flash=Math.max(0,flash-dt);shake=Math.max(0,shake-dt*30)}
  function nextScene(){const ni=sceneI+1;if(ni%SCENES.length===0)lap++;writeSave({si:ni,sid:SCENES[ni%SCENES.length].id,cp:0,lap});setTimeout(()=>{if(!over){build(ni,0)}},1400)}
  const api_v={get P(){return P},G,T:()=>T,shoot(o){world.push(Object.assign({t:'proj',r:.3},o))},floorAt,get t(){return t},dirTo:e=>P.x<e.x?-1:1};
  function frame(ts){raf=requestAnimationFrame(frame);if(paused)return;const real=last?(ts-last)/1000:0;last=ts;if(over){draw();return}
    /* build 61: the game runs on a fixed 60 Hz clock, so a slow phone shows fewer pictures instead of playing in slow motion */
    acc+=Math.min(.1,real);let n=0;while(acc>=1/60&&n<6){step(1/60);acc-=1/60;n++}if(n>=6)acc=0;
    draw();
    /* …and if it keeps struggling, draw at a lower resolution without the glow effects */
    if(real>0&&real<.5){fAvg=fAvg*.95+real*1000*.05;fN++;if(!low&&fN>90&&fAvg>24){low=true;goLow()}}}
  function goLow(){DPR=1;window.__mqRunLow=true;try{window.mqDiag&&mqDiag('game','Circus Run light mode ('+Math.round(fAvg)+' ms a frame)','run')}catch(e){}try{Object.defineProperty(ctx,'shadowBlur',{configurable:true,get(){return 0},set(){}})}catch(e){}size()}
  function draw(){const S=scene(),th=S.theme||{};ctx.save();if(shake)ctx.translate((Math.random()-.5)*shake,(Math.random()-.5)*shake);
    const sk=H+'|'+((th.sky||[]).join());if(sk!==skyK){skyK=sk;skyG=ctx.createLinearGradient(0,0,0,H);skyG.addColorStop(0,(th.sky||[])[0]||'#120b3e');skyG.addColorStop(1,(th.sky||[])[1]||'#3a1650')}ctx.fillStyle=skyG;ctx.fillRect(-10,-10,W+20,H+20);
    stars.forEach(s=>{const x=((s.x*W*2-cam*.08)%W+W)%W;ctx.globalAlpha=api.reduce?.7:.4+.6*Math.abs(Math.sin(t*1.4+s.p));ctx.fillStyle='#fff';ctx.fillRect(x,s.y*H,s.s,s.s)});ctx.globalAlpha=1;
    if(th.backdrop)th.backdrop(ctx,{W,H,T,cam,t,BASE});
    // ground
    ground.forEach(g=>{const x0=sx(g.x0),x1=sx(g.x1);if(x1<-20||x0>W+20)return;const y=sy(g.y);
      if(th.floor)th.floor(ctx,x0,y,x1-x0,H-y,T,g);else{ctx.fillStyle='#b23a48';ctx.fillRect(x0,y,x1-x0,H-y)}});
    world.forEach(e=>{const x=sx(e.x);if(x<-T*4||x>W+T*4)return;const y=sy(e.y||0);
      if(e.t==='coin'&&!e.got){const s=Math.abs(Math.cos(t*4+e.x));ctx.save();ctx.translate(x,sy(e.y));ctx.scale(api.reduce?1:.35+.65*s,1);ctx.fillStyle='#F6AE1E';ctx.strokeStyle='#B9770E';ctx.lineWidth=2;ctx.beginPath();ctx.arc(0,0,T*.24,0,7);ctx.fill();ctx.stroke();ctx.fillStyle='#FFF3C4';ctx.beginPath();ctx.arc(T*.05,0,T*.12,0,7);ctx.fill();ctx.fillStyle='#F6AE1E';ctx.beginPath();ctx.arc(T*.11,-T*.02,T*.1,0,7);ctx.fill();ctx.restore()}
      else if(e.t==='tramp'){const b=(e.boing=Math.max(0,(e.boing||0)-1/60))*T*.6;ctx.fillStyle='#35C7FF';ctx.strokeStyle='#1b1446';ctx.lineWidth=3;ctx.fillRect(x-T*.8,y-T*.25,T*.12,T*.25);ctx.fillRect(x+T*.68,y-T*.25,T*.12,T*.25);ctx.beginPath();ctx.moveTo(x-T*.8,y-T*.3);ctx.quadraticCurveTo(x,y-T*.3+b,x+T*.8,y-T*.3);ctx.lineWidth=6;ctx.strokeStyle='#FFD666';ctx.stroke()}
      else if(e.t==='trapeze'){const L=e.len||3;let a=e.ang;const mine=P.swing&&P.swing.e===e,go=mine&&swingGood();if(mine)a=swingA();else{e.ang=Math.sin(t*1.8+e.x)*.25;a=e.ang}
        {const ny=sy(-.55);ctx.save();ctx.strokeStyle='rgba(255,214,102,.55)';ctx.lineWidth=1.5;ctx.beginPath();for(let k=-2.5;k<=2.5;k+=.5){ctx.moveTo(x+k*T,ny);ctx.lineTo(x+(k+.25)*T,ny+T*.25)}ctx.moveTo(x-2.5*T,ny);ctx.lineTo(x+2.5*T,ny);ctx.stroke();ctx.restore()}
        const ax=x,ay=sy(e.y),bx=ax+Math.sin(a)*L*T,by=ay+Math.cos(a)*L*T;ctx.strokeStyle='rgba(255,214,102,.7)';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(ax-8,ay);ctx.lineTo(bx-8*Math.cos(a),by+8*Math.sin(a));ctx.moveTo(ax+8,ay);ctx.lineTo(bx+8*Math.cos(a),by-8*Math.sin(a));ctx.stroke();
        ctx.save();ctx.translate(bx,by);ctx.rotate(-a);ctx.strokeStyle=go?'#7CFF6B':'#FFD666';ctx.shadowColor=go?'#7CFF6B':'#FFD666';ctx.shadowBlur=go?22:12;ctx.shadowBlur=12;ctx.lineWidth=5;ctx.lineCap='round';ctx.beginPath();ctx.moveTo(-T*.4,0);ctx.lineTo(T*.4,0);ctx.stroke();ctx.restore();ctx.fillStyle='#FFD666';ctx.beginPath();ctx.arc(ax,ay,4,0,7);ctx.fill()}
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
    if(!(P.inv>0&&!P.dead&&Math.floor(t*12)%2)){const img=api.lunito,s=T*1.35,x=sx(P.x),y=sy(P.y);if(img&&img.complete&&img.naturalWidth){ctx.save();ctx.translate(x,y);const r=P.dead?P.spin:P.swing?-swingA()*.7:(!P.on?Math.max(-.3,Math.min(.3,-P.vy*.02)):Math.sin(t*16)*.05);ctx.rotate(r);if(P.face<0&&!P.swing)ctx.scale(-1,1);if(P.duck&&P.on)ctx.scale(1.15,.6);ctx.drawImage(img,-s/2,-s*.98,s,s);ctx.restore()}}
    parts.forEach(p=>{ctx.globalAlpha=Math.max(0,p.l/.6);ctx.fillStyle=p.c;ctx.fillRect(sx(p.x)-2,sy(p.y)-2,4,4)});ctx.globalAlpha=1;
    if(banner){ctx.save();ctx.font=`800 ${Math.round(T*.32)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#FFD666';ctx.shadowColor='#000';ctx.shadowBlur=6;ctx.fillText(banner.txt,W/2,H*.3);ctx.restore()}
    if(t<3&&!api.reduce){ctx.save();ctx.globalAlpha=Math.max(0,1-t/3);ctx.font=`700 ${Math.round(T*.3)}px system-ui,sans-serif`;ctx.textAlign='center';ctx.fillStyle='#fff';ctx.fillText('Tap anywhere to jump · hold for higher',W/2,H*.42);ctx.restore()}
    if(flash){ctx.fillStyle=`rgba(255,59,92,${flash*.55})`;ctx.fillRect(0,0,W,H)}ctx.restore()}
  hud();
  const lv=api.level&&api.level.id,sv=loadSave();
  if(lv==='new'||!sv){MQRun.save.clear();lap=0;build(0,0)}else{lap=sv.lap||0;let si=sv.si||0;if(sv.sid){const k=SCENES.findIndex(x=>x.id===sv.sid);if(k>=0)si=k}build(si,sv.cp||0);if(sv.cp)banner={txt:'Back at lantern ✦'+sv.cp,t:1.8}}
  raf=requestAnimationFrame(frame);
  return{pause(){paused=true},resume(){paused=false;last=0},stop(){finish()},
    destroy(){cancelAnimationFrame(raf);removeEventListener('resize',ro);removeEventListener('keydown',kd);removeEventListener('keyup',ku);pad.remove();if(turn)turn.remove();cv.removeEventListener('pointerdown',cvDown);cv.removeEventListener('pointerup',cvUp);try{if(document.fullscreenElement){screen.orientation&&screen.orientation.unlock&&screen.orientation.unlock();document.exitFullscreen()}}catch(e){}},
    _test:{P,keys,world:()=>world,score:()=>score,lives:()=>lives,press:()=>{const q=paused;paused=false;jumpDown();paused=q},release:jumpUp,step,cp:x=>{},heal:()=>{lives=3;over=false},
      scene:()=>scene().id,ground:()=>ground,swingGood,swingA,fly:()=>P.fly,upright:()=>{upright=true;if(turn){turn.remove();turn=null}},cps:()=>cps,cpGot:()=>cpGot,build,endX:()=>endX}}}};
})();
