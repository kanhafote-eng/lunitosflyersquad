/* MondQuest · Mond Mini Land (M1): your own little circus park on an isometric grid, in Mond time (1 real day = 1 game week).
   The server keeps the park and plays the shows; this screen draws the park (own canvas, no game engine), lets you build,
   paint paths, book and rehearse artists, shop, and reads you the Lunar Chronicle when you come back. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
let fitSig=null,V=null,tab='park',busy=false,loadedAt=0,seenChron='',mode='view',sel=null,ghost=null,raf=0;
const cam={z:1,px:0,py:0,rot:0};
const DAYS=['Mon','Tue','Wed','Thu','Fri','Sat','Sun'];
const real=ms=>new Date(ms).toLocaleString('en-GB',{weekday:'short',hour:'2-digit',minute:'2-digit'});
const hhmm=ms=>new Date(ms).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit'});
const inT=ms=>{const m=Math.max(0,Math.round((ms-Date.now())/60000));return m<60?m+' min':Math.floor(m/60)+' h '+(m%60)+' min'};
const stars=n=>'★'.repeat(Math.round(n))+'☆'.repeat(Math.max(0,5-Math.round(n)));
async function call(action,extra){if(busy)return;busy=true;bar();
  try{const r=await mqPost(Object.assign({action,player:{code:state.user.code,name:state.user.name}},window.__mqMiniNow?{now:window.__mqMiniNow}:{},extra||{}));
    if(r&&r.mm!=null){V=r;loadedAt=Date.now();if(!r.ok&&r.error)toast(r.error)}else toast((r&&r.error)||'Could not reach the circus. Try again.')}
  catch(e){toast('Could not reach the circus. Try again.')}finally{busy=false;if(currentView==='mini'){paint();chronicle()}}}
/* ---------- Mond time, ticking on the phone between server answers ---------- */
function gameNow(){if(!V)return null;const c=V.clock,mins=c.dow*1440+c.h*60+c.m+Math.floor((Date.now()-loadedAt)/60000*c.factor);const w=c.week+Math.floor(mins/10080),r=mins%10080;
  return {week:w,dow:Math.floor(r/1440),h:Math.floor(r%1440/60),m:r%60}}
const clockTxt=()=>{const g=gameNow();return g?`${DAYS[g.dow]} ${String(g.h).padStart(2,'0')}:${String(g.m).padStart(2,'0')} · Week ${g.week}`:''};
/* ---------- the park, drawn on a canvas: isometric tiles, 4 view angles, pinch to zoom ---------- */
const TW=64,TH=32;
function world(){const L=V.map.lots||[];let x0=0,y0=0,x1=V.map.w,y1=V.map.h;L.forEach(l=>{x0=Math.min(x0,l.x);y0=Math.min(y0,l.y);x1=Math.max(x1,l.x+l.w);y1=Math.max(y1,l.y+l.h)});return {x0,y0,x1,y1:y1+1}}   // +1 row: the canal
let WB={x0:0,y0:0,x1:6,y1:6};
function rotP(px,py){const W=WB.x1-WB.x0,H=WB.y1-WB.y0;px-=WB.x0;py-=WB.y0;switch(cam.rot){case 1:return[H-py,px];case 2:return[W-px,H-py];case 3:return[py,W-px];default:return[px,py]}}
function unrot(u,v){const W=WB.x1-WB.x0,H=WB.y1-WB.y0;let r;switch(cam.rot){case 1:r=[v,H-u];break;case 2:r=[W-u,H-v];break;case 3:r=[W-v,u];break;default:r=[u,v]}return [r[0]+WB.x0,r[1]+WB.y0]}
const owned=(x,y)=>{if(x>=0&&y>=0&&x<V.map.w&&y<V.map.h)return 'start';const l=(V.map.lots||[]).find(l=>l.owned&&x>=l.x&&y>=l.y&&x<l.x+l.w&&y<l.y+l.h);return l?l.id:''};
const lotAt=(x,y)=>(V.map.lots||[]).find(l=>x>=l.x&&y>=l.y&&x<l.x+l.w&&y<l.y+l.h);
let cv=null,cx=null,CW=0,CH=0;
function base(){const W=WB.x1-WB.x0,H=WB.y1-WB.y0;return {ox:CW/2+cam.px,oy:CH*.52-(W+H)*TH/4*cam.z+cam.py}}
function proj(px,py,hgt){const [u,v]=rotP(px,py),b=base();return [b.ox+(u-v)*TW/2*cam.z,b.oy+(u+v)*TH/2*cam.z-(hgt||0)*cam.z]}
function tileAt(sx,sy){const b=base(),x=(sx-b.ox)/cam.z,y=(sy-b.oy)/cam.z,u=y/TH+x/TW,v=y/TH-x/TW,[px,py]=unrot(u,v);return [Math.floor(px),Math.floor(py)]}
function poly(pts,fill,stroke,lw){cx.beginPath();pts.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();if(fill){cx.fillStyle=fill;cx.fill()}if(stroke){cx.strokeStyle=stroke;cx.lineWidth=lw||1;cx.stroke()}}
const tileQ=(x,y,w,h,z)=>[proj(x,y,z),proj(x+w,y,z),proj(x+w,y+h,z),proj(x,y+h,z)];
const foot=b=>{const d=V.catalog[b.type];let [w,h]=d.size;if(b.rot%2)[w,h]=[h,w];return {w,h}};
const night=()=>{const h=new Date().getHours();return h<7||h>=19};
const L=(p,q,k)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
function fit(){WB=world();const own=[[0,0,V.map.w,V.map.h]].concat((V.map.lots||[]).filter(l=>l.owned).map(l=>[l.x,l.y,l.x+l.w,l.y+l.h]));const x0=Math.min(...own.map(o=>o[0])),y0=Math.min(...own.map(o=>o[1])),x1=Math.max(...own.map(o=>o[2])),y1=Math.max(...own.map(o=>o[3]));
  cam.z=Math.max(.35,Math.min(1.3,(CW-20)/((x1-x0+y1-y0)*TW/2)));cam.px=0;cam.py=0;const c=proj((x0+x1)/2,(y0+y1)/2,0);cam.px=CW/2-c[0];cam.py=CH*.55-c[1]}
function occ(){const o={};const g=V.map.gate;o[g[0]+','+g[1]]='gate';V.map.paths.forEach(k=>o[k]='path');V.map.b.forEach(b=>{const f=foot(b);for(let x=0;x<f.w;x++)for(let y=0;y<f.h;y++)o[(b.x+x)+','+(b.y+y)]=b});return o}
function sky(t){const n=night(),g=cx.createLinearGradient(0,0,0,CH);g.addColorStop(0,n?'#050b2e':'#2a6fd6');g.addColorStop(1,n?'#1a2f78':'#9fd0ff');cx.fillStyle=g;cx.fillRect(0,0,CW,CH);
  if(n){cx.fillStyle='#fff';for(let i=0;i<40;i++){const x=(i*97)%CW,y=(i*53)%(CH*.45);cx.globalAlpha=.3+.5*Math.abs(Math.sin(t/900+i));cx.fillRect(x,y,1.6,1.6)}cx.globalAlpha=1}
  // the moon, in its real phase today
  const mx=CW-44,my=40,r=17,ph=V.moon.phase,k=Math.cos(ph*2*Math.PI);cx.save();cx.fillStyle=n?'#22398a':'#7fb4ee';cx.beginPath();cx.arc(mx,my,r,0,7);cx.fill();
  cx.fillStyle='#FFD666';cx.shadowColor='#FFD666';cx.shadowBlur=n?18:0;cx.beginPath();
  if(ph<.5){cx.arc(mx,my,r,-Math.PI/2,Math.PI/2,false);cx.ellipse(mx,my,Math.abs(k)*r,r,0,Math.PI/2,-Math.PI/2,k>0)}else{cx.arc(mx,my,r,Math.PI/2,-Math.PI/2,false);cx.ellipse(mx,my,Math.abs(k)*r,r,0,-Math.PI/2,Math.PI/2,k>0)}
  cx.fill();cx.restore();
  if(V.moon.full){cx.fillStyle='#FFD666';cx.font='700 10px system-ui';cx.textAlign='center';cx.fillText('FULL MOON',mx,my+r+13)}}
function drawTent(b,f,t){const n=night(),apex=proj(b.x+f.w/2,b.y+f.h/2,92),C=tileQ(b.x,b.y,f.w,f.h,22),F=tileQ(b.x,b.y,f.w,f.h,0);
  const vis=[0,1,2,3].map(i=>{const m=L(F[i],F[(i+1)%4],.5);return {i,y:m[1]}}).sort((a,b)=>a.y-b.y);   // far walls first
  vis.forEach(({i})=>{const a=F[i],bb=F[(i+1)%4],c=C[(i+1)%4],d=C[i];for(let s=0;s<6;s++)poly([L(a,bb,s/6),L(a,bb,(s+1)/6),L(d,c,(s+1)/6),L(d,c,s/6)],s%2?'#FFD666':'#1f4fa8')});
  vis.forEach(({i})=>{const d=C[i],c=C[(i+1)%4];for(let s=0;s<6;s++)poly([L(d,c,s/6),L(d,c,(s+1)/6),apex],s%2?'#1f4fa8':'#FFD666')});
  const door=L(F[2],F[3],.5),dd=L(C[2],C[3],.5);poly([L(F[2],F[3],.38),L(F[2],F[3],.62),L(dd,door,.05)],'#0a1a4a');
  if(n){cx.strokeStyle='rgba(255,214,102,.9)';cx.shadowColor='#FFD666';cx.shadowBlur=10;cx.lineWidth=1.5;cx.beginPath();C.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.stroke();cx.shadowBlur=0}
  cx.strokeStyle='#FFD666';cx.lineWidth=2;cx.beginPath();cx.moveTo(apex[0],apex[1]);cx.lineTo(apex[0],apex[1]-16*cam.z);cx.stroke();cx.fillStyle='#FF5FB0';cx.beginPath();cx.moveTo(apex[0],apex[1]-16*cam.z);cx.lineTo(apex[0]+12*cam.z,apex[1]-12*cam.z+Math.sin(t/300)*2);cx.lineTo(apex[0],apex[1]-8*cam.z);cx.fill()}
function drawBox(b,f,hgt,top,side,side2,roof){const A=tileQ(b.x,b.y,f.w,f.h,0),T=tileQ(b.x,b.y,f.w,f.h,hgt);
  const faces=[0,1,2,3].map(i=>({i,y:L(A[i],A[(i+1)%4],.5)[1]})).sort((a,b)=>a.y-b.y).slice(2);   // the two walls facing us
  faces.forEach(({i},k)=>poly([A[i],A[(i+1)%4],T[(i+1)%4],T[i]],k?side:side2));poly(T,top,'rgba(0,0,0,.25)');
  if(roof){const ap=proj(b.x+f.w/2,b.y+f.h/2,hgt+14);for(let i=0;i<4;i++)poly([T[i],T[(i+1)%4],ap],i%2?'#FFD666':'#1f4fa8','rgba(0,0,0,.2)')}}
const n0=()=>night();
function drawDeco(b,f,t,n){const c=proj(b.x+f.w/2,b.y+f.h/2,0),z=cam.z,ty=b.type;
  if(ty==='hedge')drawBox(b,f,10,'#2f8a4a','#236b39','#1b552d');
  else if(ty==='flowers'){poly(tileQ(b.x+.1,b.y+.1,.8,.8,0),'#5a3d24');for(let i=0;i<7;i++){const p=proj(b.x+.2+((i*37)%60)/100,b.y+.2+((i*53)%60)/100,3);cx.fillStyle=i%2?'#FFD666':'#35a2ff';cx.beginPath();cx.arc(p[0],p[1],2.6*z,0,7);cx.fill()}}
  else if(ty==='bench'){drawBox({x:b.x+.15,y:b.y+.35},{w:.7,h:.3},7,'#a06a3a','#7a4e28','#6a4220')}
  else if(ty==='lamp'){cx.strokeStyle='#2a2f45';cx.lineWidth=3*z;cx.beginPath();cx.moveTo(c[0],c[1]);cx.lineTo(c[0],c[1]-34*z);cx.stroke();cx.fillStyle=n?'#FFE7A0':'#c8c8c8';if(n){cx.shadowColor='#FFD666';cx.shadowBlur=22}cx.beginPath();cx.arc(c[0],c[1]-36*z,5*z,0,7);cx.fill();cx.shadowBlur=0;
    if(n){cx.fillStyle='rgba(255,214,102,.12)';cx.beginPath();cx.ellipse(c[0],c[1],TW*.8*z,TH*.8*z,0,0,7);cx.fill()}}
  else if(ty==='fountain'){const r=proj(b.x+f.w/2,b.y+f.h/2,8);cx.fillStyle='#c9d3ea';cx.beginPath();cx.ellipse(r[0],r[1],TW*.85*z,TH*.85*z,0,0,7);cx.fill();cx.fillStyle='#35a2ff';cx.beginPath();cx.ellipse(r[0],r[1],TW*.7*z,TH*.7*z,0,0,7);cx.fill();
    cx.strokeStyle='rgba(255,255,255,.8)';cx.lineWidth=2*z;for(let i=0;i<5;i++){const a=i/5*Math.PI*2,h=(Math.sin(t/200+i)*.5+.5)*14+10;cx.beginPath();cx.moveTo(r[0],r[1]);cx.quadraticCurveTo(r[0]+Math.cos(a)*10*z,r[1]-h*z,r[0]+Math.cos(a)*18*z,r[1]+Math.sin(a)*6*z);cx.stroke()}}
  else if(ty==='clown_statue'||ty==='star_statue'){drawBox({x:b.x+.25,y:b.y+.25},{w:.5,h:.5},12,'#e8eef8','#c9d3ea','#aab6d4');const p=proj(b.x+.5,b.y+.5,34);
    if(ty==='clown_statue'){cx.fillStyle='#fff';cx.beginPath();cx.arc(p[0],p[1],9*z,0,7);cx.fill();cx.fillStyle='#FF3B5C';cx.beginPath();cx.arc(p[0],p[1]+1*z,3*z,0,7);cx.fill();cx.fillStyle='#1f4fa8';cx.beginPath();cx.moveTo(p[0]-8*z,p[1]-6*z);cx.lineTo(p[0],p[1]-22*z);cx.lineTo(p[0]+8*z,p[1]-6*z);cx.fill()}
    else{cx.fillStyle='#FFD666';if(n){cx.shadowColor='#FFD666';cx.shadowBlur=16}cx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?5*z:12*z;cx.lineTo(p[0]+Math.cos(a+t/1500)*r,p[1]+Math.sin(a+t/1500)*r)}cx.closePath();cx.fill();cx.shadowBlur=0}}
  else if(ty==='moon_garden'){const r=proj(b.x+f.w/2,b.y+f.h/2,0);cx.fillStyle='#2f8a4a';cx.beginPath();cx.ellipse(r[0],r[1],TW*.9*z,TH*.9*z,0,0,7);cx.fill();for(let i=0;i<14;i++){const a=i/14*Math.PI*2;cx.fillStyle=i%2?'#FFD666':'#9fd0ff';cx.beginPath();cx.arc(r[0]+Math.cos(a)*TW*.7*z,r[1]+Math.sin(a)*TH*.7*z,2.6*z,0,7);cx.fill()}
    cx.fillStyle='#FFD666';if(n){cx.shadowColor='#FFD666';cx.shadowBlur=18}cx.beginPath();cx.arc(r[0],r[1]-22*z,10*z,0,7);cx.fill();cx.shadowBlur=0;cx.fillStyle=n?'#123c2c':'#2f8a4a';cx.beginPath();cx.arc(r[0]+5*z,r[1]-25*z,9*z,0,7);cx.fill()}
  else if(ty==='dock'){poly(tileQ(b.x,b.y,f.w,f.h,4),'#a06a3a','#6a4220');for(let i=1;i<4;i++){const a=L(tileQ(b.x,b.y,f.w,f.h,4)[0],tileQ(b.x,b.y,f.w,f.h,4)[1],i/4),bb=L(tileQ(b.x,b.y,f.w,f.h,4)[3],tileQ(b.x,b.y,f.w,f.h,4)[2],i/4);cx.strokeStyle='#6a4220';cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(bb[0],bb[1]);cx.stroke()}}
  else if(ty==='tree'){cx.fillStyle='#6a4220';cx.fillRect(c[0]-4*z,c[1]-22*z,8*z,22*z);cx.fillStyle=n?'#1d5a38':'#2e8b4e';[[0,-40,20],[-12,-30,14],[12,-30,14],[0,-55,14]].forEach(([dx,dy,r])=>{cx.beginPath();cx.arc(c[0]+dx*z,c[1]+dy*z,r*z,0,7);cx.fill()})}
  else if(ty==='ruins'){const k=b.clearing?Math.max(0,Math.min(1,(b.clearing-Date.now())/(6*3600000))):1;cx.globalAlpha=.4+.6*k;drawBox({x:b.x+.2,y:b.y+.2},{w:.4,h:.4},30,'#8a8fa3','#6d7287','#5a5f73');drawBox({x:b.x+1.3,y:b.y+1.2},{w:.4,h:.4},18,'#8a8fa3','#6d7287','#5a5f73');
    const p=proj(b.x+1,b.y+1,6);cx.fillStyle='#FF5FB0';cx.fillRect(p[0]-12*z,p[1]-6*z,24*z,10*z);cx.fillStyle='#1f4fa8';cx.fillRect(p[0]-12*z,p[1]-6*z,8*z,10*z);cx.globalAlpha=1}}
function drawBuilding(b,t,ghostA){const f=foot(b),d=V.catalog[b.type];
  if(!b.built&&!ghostA){poly(tileQ(b.x,b.y,f.w,f.h,0),'rgba(255,214,102,.18)','#FFD666',1.5);
    const p=proj(b.x+f.w/2,b.y+f.h/2,24);cx.strokeStyle='#c8a24a';cx.lineWidth=2;for(let i=-1;i<=1;i++){cx.beginPath();cx.moveTo(p[0]+i*10*cam.z,p[1]+16*cam.z);cx.lineTo(p[0]+i*10*cam.z,p[1]-14*cam.z);cx.stroke()}
    cx.fillStyle='#fff';cx.font=`800 ${Math.round(11*cam.z)}px system-ui`;cx.textAlign='center';cx.fillText('🔨 '+inT(b.ready),p[0],p[1]-20*cam.z);return}
  cx.globalAlpha=ghostA||1;
  if(d.kind==='tent')drawTent(b,f,t);
  else if(d.kind==='power'){drawBox(b,f,18,'#4a5068','#3a3f55','#2c3044');const p=proj(b.x+.7,b.y+.3,24);cx.fillStyle=`rgba(200,210,230,${.35+.25*Math.sin(t/250)})`;cx.beginPath();cx.arc(p[0],p[1]-(t/40%14)*cam.z,5*cam.z,0,7);cx.fill();
    const q=proj(b.x+.5,b.y+.5,19);cx.fillStyle=V.fuel>=V.rules.fuelShow?'#7CFF6B':'#FF5C8A';cx.beginPath();cx.arc(q[0],q[1],3.5*cam.z,0,7);cx.fill()}
  else if(d.kind==='food')drawBox(b,f,14,'#fff4e0','#e8dcc4','#d6c8ae',true);
  else drawDeco(b,f,t,n0());
  cx.globalAlpha=1;
  if(!ghostA&&d.needsPath&&!b.linked){const p=proj(b.x+f.w/2,b.y+f.h/2,d.kind==='tent'?112:42);cx.fillStyle='#FF5C8A';cx.beginPath();cx.arc(p[0],p[1],9*cam.z,0,7);cx.fill();cx.fillStyle='#fff';cx.font=`900 ${Math.round(12*cam.z)}px system-ui`;cx.textAlign='center';cx.fillText('!',p[0],p[1]+4*cam.z)}}
/* little Lunitos walking on the paths */
let walkers=[];
function walk(dt){const P=[V.map.gate.join(',')].concat(V.map.paths);if(P.length<2){walkers=[];return}
  const want=Math.max(3,Math.min(14,Math.round(((V.hist[0]&&V.hist[0].aud)||12)/4)));while(walkers.length<want){const k=P[Math.floor(Math.random()*P.length)].split(',').map(Number);walkers.push({x:k[0]+.5,y:k[1]+.5,tx:k[0]+.5,ty:k[1]+.5,c:['#FFD666','#35C7FF','#FF8FD1','#7CFF6B','#B48CFF'][walkers.length%5]})}
  walkers.length=want;const set=new Set(P);
  walkers.forEach(w=>{if(!set.has(Math.floor(w.tx)+','+Math.floor(w.ty))){const k=P[0].split(',').map(Number);w.x=w.tx=k[0]+.5;w.y=w.ty=k[1]+.5}
    const dx=w.tx-w.x,dy=w.ty-w.y,d=Math.hypot(dx,dy);if(d<.05){const n=[[1,0],[-1,0],[0,1],[0,-1]].map(([a,b])=>[Math.floor(w.tx)+a,Math.floor(w.ty)+b]).filter(([a,b])=>set.has(a+','+b));if(n.length){const q=n[Math.floor(Math.random()*n.length)];w.tx=q[0]+.3+Math.random()*.4;w.ty=q[1]+.3+Math.random()*.4}}else{w.x+=dx/d*Math.min(d,dt*.9);w.y+=dy/d*Math.min(d,dt*.9)}})}
let lastT=0,paint1=[];
function draw(t){if(!cv||!V)return;const dt=Math.min(.05,(t-(lastT||t))/1000);lastT=t;const n=night();
  sky(t);const W=V.map.w,H=V.map.h,O=occ();
  for(let x=WB.x0;x<WB.x1;x++)for(let y=WB.y0;y<WB.y1;y++){const q=tileQ(x,y,1,1,0),own=owned(x,y),lot=lotAt(x,y);
    if(!own&&!lot){if(y===WB.y1-1){poly(q,n?'#123a8a':'#2f86d6');cx.strokeStyle='rgba(255,255,255,.35)';cx.lineWidth=1;const m=L(q[0],q[2],.5);cx.beginPath();cx.moveTo(m[0]-8*cam.z,m[1]+Math.sin(t/400+x)*2);cx.quadraticCurveTo(m[0],m[1]-3*cam.z,m[0]+8*cam.z,m[1]+Math.sin(t/400+x)*2);cx.stroke()}continue}
    const o=O[x+','+y],g=(x+y)%2?(n?'#123c2c':'#3f9b5c'):(n?'#164a35':'#48a865');
    if(!own){poly(q,(x+y)%2?(n?'#0e2620':'#5b7d63'):(n?'#10291f':'#638a6b'),n?'rgba(255,255,255,.05)':'rgba(0,0,0,.06)');continue}
    poly(q,o==='path'||o==='gate'?(n?'#9a86c8':'#d8c49a'):g,n?'rgba(53,199,255,.12)':'rgba(0,0,0,.08)')}
  poly(tileQ(0,0,W,H,0),null,n?'rgba(53,199,255,.55)':'rgba(31,79,168,.6)',2);
  (V.map.lots||[]).forEach(l=>{if(l.owned){poly(tileQ(l.x,l.y,l.w,l.h,0),null,n?'rgba(53,199,255,.35)':'rgba(31,79,168,.35)',1.5);return}
    cx.setLineDash([5,4]);poly(tileQ(l.x,l.y,l.w,l.h,0),null,l.open?'#FFD666':'rgba(255,255,255,.25)',1.5);cx.setLineDash([]);
    if(!l.open)return;const p=proj(l.x+l.w/2,l.y+l.h/2,0);cx.fillStyle='#8a5a2b';cx.fillRect(p[0]-1.5*cam.z,p[1]-26*cam.z,3*cam.z,26*cam.z);cx.fillStyle='#FFD666';cx.fillRect(p[0]-26*cam.z,p[1]-40*cam.z,52*cam.z,18*cam.z);
    cx.fillStyle='#0a1a4a';cx.font=`900 ${Math.max(7,Math.round(9*cam.z))}px system-ui`;cx.textAlign='center';cx.fillText(V.fame>=l.fame?l.cost+' MM':'★'+l.fame,p[0],p[1]-27.5*cam.z)});
  {const [gx,gy]=V.map.gate,a=proj(gx,gy,0),b=proj(gx,gy+1,0),a2=proj(gx,gy,34),b2=proj(gx,gy+1,34);cx.strokeStyle='#FFD666';cx.lineWidth=4*cam.z;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(a2[0],a2[1]);cx.quadraticCurveTo((a2[0]+b2[0])/2,(a2[1]+b2[1])/2-18*cam.z,b2[0],b2[1]);cx.lineTo(b[0],b[1]);cx.stroke();
   cx.fillStyle='#FFD666';cx.font=`900 ${Math.round(9*cam.z)}px system-ui`;cx.textAlign='center';cx.fillText('ENTRANCE',(a2[0]+b2[0])/2,(a2[1]+b2[1])/2-22*cam.z)}
  paint1.forEach(k=>{const [x,y]=k.split(',').map(Number);poly(tileQ(x,y,1,1,0),mode==='erase'?'rgba(255,92,138,.45)':'rgba(255,214,102,.55)')});
  if(sel&&mode!=='place')poly(tileQ(sel[0],sel[1],1,1,0),null,'#fff',2);
  walk(dt);
  const items=V.map.b.map(b=>{const f=foot(b),[u,v]=rotP(b.x+f.w/2,b.y+f.h/2);return {b,d:u+v}});
  walkers.forEach(w=>{const [u,v]=rotP(w.x,w.y);items.push({w,d:u+v})});
  if(ghost){const f=foot(ghost),[u,v]=rotP(ghost.x+f.w/2,ghost.y+f.h/2);items.push({g:ghost,d:u+v+.01})}
  items.sort((a,b)=>a.d-b.d).forEach(it=>{if(it.b)drawBuilding(it.b,t);else if(it.w){const p=proj(it.w.x,it.w.y,0);cx.fillStyle=it.w.c;cx.beginPath();cx.arc(p[0],p[1]-7*cam.z,3.2*cam.z,0,7);cx.fill();cx.fillRect(p[0]-2.5*cam.z,p[1]-5*cam.z,5*cam.z,5*cam.z)}
    else{const g=it.g,f=foot(g),ok=ghostOk();poly(tileQ(g.x,g.y,f.w,f.h,0),ok?'rgba(124,255,107,.35)':'rgba(255,92,138,.45)',ok?'#7CFF6B':'#FF5C8A',2);drawBuilding(Object.assign({built:true,linked:true},g),t,.55)}});
  if(n){cx.fillStyle='rgba(10,20,80,.15)';cx.fillRect(0,0,CW,CH)}}
function loop(t){raf=0;if(currentView!=='mini'||tab!=='park'||!cv||!document.body.contains(cv))return;try{draw(t)}catch(e){}raf=requestAnimationFrame(loop)}
function ghostOk(){if(!ghost)return false;const f=foot(ghost),O=occ(),d=V.catalog[ghost.type];for(let x=0;x<f.w;x++)for(let y=0;y<f.h;y++){const X=ghost.x+x,Y=ghost.y+y,o=owned(X,Y);if(!o||O[X+','+Y]||(d.lot&&o!==d.lot))return false}return true}
/* touch: one finger pans (or paints paths), two fingers zoom; a tap picks a tile */
function hook(){const ptr=new Map();let start=null,moved=false,pinch=null;
  const loc=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(x){}ptr.set(e.pointerId,loc(e));
    if(ptr.size===1){start={p:loc(e),px:cam.px,py:cam.py};moved=false;if(mode==='paths'||mode==='erase'){paint1=[];addPaint(loc(e))}}
    if(ptr.size===2){const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,z:cam.z,m:[(a[0]+b[0])/2,(a[1]+b[1])/2],px:cam.px,py:cam.py};paint1=[]}});
  cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,loc(e));
    if(ptr.size===2&&pinch){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];cam.z=Math.max(.35,Math.min(2.6,pinch.z*d/pinch.d));cam.px=pinch.px+m[0]-pinch.m[0];cam.py=pinch.py+m[1]-pinch.m[1];moved=true;return}
    if(ptr.size===1&&start){const p=loc(e);if(Math.hypot(p[0]-start.p[0],p[1]-start.p[1])>6)moved=true;
      if(mode==='paths'||mode==='erase')addPaint(p);else if(moved){cam.px=start.px+p[0]-start.p[0];cam.py=start.py+p[1]-start.p[1]}}});
  const up=e=>{if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size)return;pinch=null;
    if((mode==='paths'||mode==='erase')&&paint1.length){const tiles=paint1.map(k=>k.split(',').map(Number));paint1=[];call('miniPath',{tiles,erase:mode==='erase'});start=null;return}
    if(!moved&&start){const [x,y]=tileAt(start.p[0],start.p[1]);if(owned(x,y)||lotAt(x,y))tap(x,y)}start=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();cam.z=Math.max(.35,Math.min(2.6,cam.z*(e.deltaY<0?1.1:.9)))},{passive:false})}
function addPaint(p){const [x,y]=tileAt(p[0],p[1]);if(!owned(x,y))return;const k=x+','+y;if(!paint1.includes(k))paint1.push(k)}
function tap(x,y){if(mode==='place'&&ghost){ghost.x=x;ghost.y=y;sheet();return}if(mode!=='view'){mode='view';markTools()}sel=[x,y];sheet()}
function markTools(){document.querySelectorAll('.mq39 [data-mode]').forEach(x=>x.classList.toggle('on',x.dataset.mode===mode||(mode==='place'&&x.dataset.mode==='view')))}
/* the panel under the park: what is on this tile, or the building catalogue */
function sheet(){const el=document.querySelector('.mq39-sheet');if(!el||!V)return;
  if(mode==='paths'||mode==='erase'){el.innerHTML=`<p class="mq39-hint">${mode==='erase'?'Slide your finger over paths to remove them.':`Slide your finger to lay paths (${V.pathCost} MM a tile). Connect the tent and the stalls to the entrance, or no one can reach them.`} Two fingers move the map.</p>`;return}
  if(mode==='place'&&ghost){const d=V.catalog[ghost.type],ok=ghostOk();el.innerHTML=`<div class="mq39-item"><b>${E(d.name)}</b><small>Tap a tile to move it. ${ok?'It fits here.':'<span class="mq39-warn">It does not fit here.</span>'} ${d.cost?d.cost+' MM':'Free'} · ${d.buildMin?d.buildMin+' min to build':'ready at once'}</small>
    <div class="mq39-act"><button type="button" class="on" data-ok ${ok?'':'disabled'}>Build here</button><button type="button" data-turn>Turn ⟳</button><button type="button" data-cancel>Cancel</button></div></div>`;
    el.querySelector('[data-ok]').onclick=()=>{const g=ghost;ghost=null;mode='view';sel=null;call('miniBuild',{type:g.type,x:g.x,y:g.y,rot:g.rot})};
    el.querySelector('[data-turn]').onclick=()=>{ghost.rot=(ghost.rot+1)%4;sheet()};el.querySelector('[data-cancel]').onclick=()=>{ghost=null;mode='view';sheet()};return}
  if(!sel){el.innerHTML=`<p class="mq39-hint">${V.map.b.length?'Tap a tile to build or to see a building. 🛤 Paths connects them to the entrance.':'Start here: tap a free tile and place your <b>Small tent</b> (free), then a <b>Generator</b> and a <b>Popcorn stall</b>, and connect the tent and the stall to the entrance with 🛤 Paths.'} Pinch to zoom, ⟳ turns the view.</p>`;return}
  const O=occ(),o=O[sel[0]+','+sel[1]];
  if(!owned(sel[0],sel[1])){const l=lotAt(sel[0],sel[1]);if(!l){el.innerHTML='';return}const tr=l.about?`<small>${E(l.about)}</small>`:'';
    el.innerHTML=`<div class="mq39-item"><b>🏞 ${E(l.name)}</b><small>${l.w}×${l.h} tiles of land.</small>${tr}<div class="mq39-act">${l.open?(V.fame<l.fame?`<button type="button" disabled>Needs ${l.fame}★ of fame</button>`:`<button type="button" class="on" data-lot="${l.id}" ${V.mm<l.cost?'disabled':''}>Buy for ${l.cost} MM</button>`):'<button type="button" disabled>Buy the land next to it first</button>'}</div></div>`;
    const bl=el.querySelector('[data-lot]');if(bl)bl.onclick=()=>{if(confirm('Buy '+l.name+' for '+l.cost+' MM?')){sel=null;call('miniBuyLot',{lot:l.id})}};return}
  if(o&&typeof o==='object'&&o.type==='tree'){const T=V.traits.oldtree;el.innerHTML=`<div class="mq39-item"><b>🌳 Old tree</b><small>${E(V.catalog.tree.about)} It adds ambience around it.</small><div class="mq39-act"><button type="button" data-cut>Cut it (fine ${T.cutFine} MM, −${T.cutFame}★)</button></div></div>`;
    el.querySelector('[data-cut]').onclick=()=>{if(confirm('Really cut the old tree? Fine '+T.cutFine+' MM and −'+T.cutFame+'★ of fame.')){sel=null;call('miniCut',{id:o.id})}};return}
  if(o&&typeof o==='object'&&o.type==='ruins'){el.innerHTML=`<div class="mq39-item"><b>🏚 Old circus ruins</b><small>${E(V.catalog.ruins.about)}</small><div class="mq39-act">${o.clearing?`<button type="button" disabled>Clearing… ready in ${inT(o.clearing)}</button>`:'<button type="button" class="on" data-clear>Clear the ruins (6 real hours)</button>'}</div></div>`;
    const c=el.querySelector('[data-clear]');if(c)c.onclick=()=>call('miniClear',{id:o.id});return}
  if(o&&typeof o==='object'){const d=V.catalog[o.type];el.innerHTML=`<div class="mq39-item"><b>${E(d.name)}</b><small>${E(d.about)}</small><div>${o.built?(d.needsPath?(o.linked?'<span class="mq39-okk">✓ Connected to the entrance</span>':'<span class="mq39-warn">! Not connected: lay a path from the entrance to it</span>'):'<span class="mq39-okk">✓ Working</span>'):'🔨 Ready in '+inT(o.ready)}</div>
    ${d.kind==='tent'||d.kind==='food'?`<div>✨ Ambience <b>${o.amb}</b> → ${d.kind==='tent'?'+'+Math.round(Math.min(V.ambience.tentMax,o.amb*V.ambience.perPoint)*100)+'% audience':'+'+Math.round(Math.min(V.ambience.stallMax,o.amb*V.ambience.stallPerPoint)*100)+'% popcorn sales'} <small>(decoration nearby)</small></div>`:''}${d.amb?`<div>✨ Adds ${d.amb} ambience up to ${d.radius} tile${d.radius>1?'s':''} away</div>`:''}
    <div class="mq39-act"><button type="button" data-demo>Remove (+${Math.floor(d.cost*V.rules.refund)} MM)</button></div></div>`;
    el.querySelector('[data-demo]').onclick=()=>{if(confirm('Remove the '+d.name+'?')){sel=null;call('miniDemolish',{id:o.id})}};return}
  if(o==='gate'){el.innerHTML='<p class="mq39-hint">The entrance of your park. Every path starts here.</p>';return}
  if(o==='path'){el.innerHTML='<p class="mq39-hint">A path. Use Erase to remove it.</p>';return}
  const have=t=>V.map.b.filter(b=>b.type===t).length;
  const cats=[...new Set(Object.values(V.catalog).filter(d=>!d.hidden).map(d=>d.cat))];
  el.innerHTML=`<h3 class="mq39-h">Build here</h3>${cats.map(c=>`<h4 class="mq39-cat">${E(c)}</h4><div class="mq39-list">${Object.entries(V.catalog).filter(([k,d])=>!d.hidden&&d.cat===c).map(([k,d])=>{const full=have(k)>=d.max,poor=V.mm<d.cost,fame=V.fame<d.fame,lot=d.lot&&!(V.map.own||[]).includes(d.lot);
    return `<div class="mq39-card"><div class="mq39-top"><b>${E(d.name)}</b></div><div class="mq39-sub">${E(d.about)} · ${d.size[0]}×${d.size[1]} · ${d.cost?d.cost+' MM':'free'} · ${d.buildMin?d.buildMin+' min':'instant'}${d.amb?` · ✨ +${d.amb}`:''}</div>
      <div class="mq39-act"><button type="button" data-pick="${k}" ${full||poor||fame||lot?'disabled':''}>${full?'You have '+(d.max>1?'the maximum':'it'):fame?'Needs '+d.fame+'★':lot?'Needs the canal plot':poor?'Not enough MM':'Place it'}</button></div></div>`}).join('')}</div>`).join('')}`;
  el.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{mode='place';ghost={type:b.dataset.pick,x:sel[0],y:sel[1],rot:0};markTools();sheet()})}
/* ---------- the other tabs ---------- */
function artistsTab(){const P=V.prog,prep=V.clock.prep;
  const nMain=P.main.length,tag=nMain<V.rules.minArtists?`<b class="mq39-warn">${nMain}/${V.rules.minArtists} booked: shows need ${V.rules.minArtists} to ${V.rules.maxArtists} artists</b>`:`<b class="mq39-okk">${nMain} artists booked</b>`;
  return `<p class="mq39-hint">${tag} · Kids show: ${P.kids?E((V.artists.find(a=>a.id===P.kids)||{}).name||'—'):'<b class="mq39-warn">nobody yet</b>'}</p>
  <p class="mq39-hint">${prep?`Rehearse Monday to Thursday (Mond time): ${V.rules.rehMinutes} min each, +0.5★ (up to +2★, ${V.rules.rehPerWeek} a week). Without rehearsal an artist may fail or fall.`:'Showtime days: rehearsals open again on Monday (Mond time).'}</p>
  <div class="mq39-list">${V.artists.map(a=>{const inMain=P.main.includes(a.id),inKids=P.kids===a.id,form=a.bonus>=1?'g':a.bonus>0?'y':'r',canReh=prep&&(inMain||inKids)&&!a.rehearsing&&a.rehearsals<V.rules.rehPerWeek;
    return `<div class="mq39-card${inMain||inKids?' on':''}"><div class="mq39-top"><span class="mq39-form ${form}" title="Form"></span><b>${E(a.name)}</b></div>
      <div class="mq39-sub">${E(a.disc)} · <span class="mq39-st">${stars(Math.min(5,a.q+a.bonus))}</span>${a.bonus?` <small>+${a.bonus}★ rehearsed</small>`:''} · ${a.fee} MM/show</div>
      <div class="mq39-act"><button type="button" class="${inMain?'on':''}" data-main="${a.id}">${inMain?'✓ In the show':'Add to show'}</button><button type="button" class="${inKids?'on':''}" data-kids="${a.id}">${inKids?'✓ Kids show':'Kids show'}</button>
      <button type="button" data-reh="${a.id}" ${canReh?'':'disabled'}>${a.rehearsing?'Rehearsing… '+hhmm(a.rehearsing):a.rehearsals>=V.rules.rehPerWeek?'Fully rehearsed':'Rehearse'}</button></div></div>`}).join('')}</div>`}
function shopTab(){return `<div class="mq39-shop">
  <div class="mq39-item"><b>⛽ Petrol for the generator</b><small>Each show burns ${V.rules.fuelShow} L. No petrol, no show.</small><div>You have <b>${V.fuel} L</b></div><div class="mq39-buy">${[10,30,60].map(q=>`<button type="button" data-buy="fuel" data-q="${q}">+${q} L · ${q*V.rules.fuelPrice} MM</button>`).join('')}</div></div>
  <div class="mq39-item"><b>🍿 Popcorn</b><small>About 4 in 10 visitors buy one at ${V.rules.popSell} MM, if a popcorn stall is connected. Running out makes people grumpy.</small><div>Sweet <b>${V.pop.sweet||0}</b> · Salty <b>${V.pop.salty||0}</b></div>
    <div class="mq39-buy">${['sweet','salty'].map(k=>[10,30].map(q=>`<button type="button" data-buy="${k}" data-q="${q}">+${q} ${k} · ${q*V.rules.popPrice} MM</button>`).join('')).join('')}</div></div>
  <div class="mq39-item"><b>🎟 Ticket price</b><small>Cheaper tickets bring more people; above ${V.rules.priceHigh} MM visitors complain.</small>
    <div class="mq39-price"><button type="button" data-price="-1" aria-label="Lower">−</button><b>${V.price} MM</b><button type="button" data-price="1" aria-label="Higher">+</button></div></div>
  <div class="mq39-item"><b>📣 Publicity</b><small>Flyers you drop off for real in MondQuest in the last 7 days bring more people (up to +50%). A full moon brings more too.</small><div>Last 7 days: <b>${V.flyers} flyers</b></div></div></div>`}
function weekTab(){const next=V.next.map(s=>`<li><b>${E(s.name)}</b> · ${real(s.at)} <small>(in ${inT(s.at)})</small></li>`).join('');
  const hist=V.hist.length?V.hist.map(h=>`<div class="mq39-show"><div><b>${E(h.name||h.slot)}</b> · Week ${h.week||''} · ${real(h.at)}</div>
    ${h.none?`<small>${E(h.why||'No show.')}</small>`:h.cancel?`<small class="mq39-warn">${E(h.why)}</small>`:
    `<div class="mq39-res"><span>👥 ${h.aud}</span><span>${stars(h.note)}</span><span>${h.happy==='happy'?'😄 happy':h.happy==='ok'?'🙂 ok':'😕 not happy'}</span><span>+${h.inc} −${h.cost} MM</span>${h.moon?'<span>🌕</span>':''}</div>
     ${h.fails.length?`<small class="mq39-warn">${h.fails.map(f=>E(f.name)+' '+E(f.txt)).join(' · ')}</small>`:''}
     ${h.reviews.map(r=>`<blockquote>“${E(r.t)}” <cite>${'★'.repeat(r.s)} ${E(r.by)}</cite></blockquote>`).join('')}`}</div>`).join(''):'<p class="mq39-hint">No shows yet.</p>';
  return `<p class="mq39-hint">Mond time runs 7× faster: one real day is a whole week in your park. If you stay away more than 48 hours, the park goes on holiday and waits for you.</p>
   <h3 class="mq39-h">Coming up (your local time)</h3><ul class="mq39-next">${next}</ul><h3 class="mq39-h">Last shows</h3>${hist}`}
/* ---------- the screen ---------- */
function bar(){const b=document.querySelector('.mq39');if(b)b.classList.toggle('busy',busy)}
function paint(){if(currentView!=='mini')return;
  if(!V){shell(`<section class="mq39"><h2 class="mq39-title">Mond Mini Land</h2><p class="mq39-hint">Opening the gates…</p></section>`);return}
  const n=V.next[0];
  shell(`<section class="mq39${busy?' busy':''}"><h2 class="mq39-title">Mond Mini Land</h2><p class="mq39-tag"><span data-clock>${clockTxt()}</span> <small>(Mond time)</small></p>
   <div class="mq39-stats"><span title="Micro Mondis">💰 <b>${V.mm}</b> MM</span><span title="Fame">${stars(V.fame)} <b>${V.fame}</b></span><span title="Petrol">⛽ <b>${V.fuel}</b> L</span><span title="Popcorn">🍿 <b>${(V.pop.sweet||0)+(V.pop.salty||0)}</b></span><span title="Ticket">🎟 <b>${V.price}</b></span></div>
   ${V.mm<0?'<p class="mq39-warn mq39-box">You are short of Micro Mondis: no new bookings or shopping until the next shows bring money in. The circus never closes.</p>':''}
   ${V.note?`<p class="mq39-box">${E(V.note)}</p>`:''}
   ${n?`<p class="mq39-next1">Next: <b>${E(n.name)}</b> in ${inT(n.at)}</p>`:''}
   <nav class="mq39-tabs" role="tablist">${[['park','🎪 Park'],['artists','🤹 Artists'],['shop','🛒 Shop'],['week','📅 Week']].map(([k,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-tab="${k}">${l}</button>`).join('')}</nav>
   <div class="mq39-body">${tab==='park'?`<div class="mq39-tools"><button type="button" data-mode="view">🔨 Build</button><button type="button" data-mode="paths">🛤 Paths</button><button type="button" data-mode="erase">Erase</button><button type="button" data-rot aria-label="Turn the view">⟳</button><button type="button" data-z="1" aria-label="Zoom in">＋</button><button type="button" data-z="-1" aria-label="Zoom out">－</button></div>
     <canvas class="mq39-park" aria-label="Your circus park"></canvas><div class="mq39-sheet"></div>`:{artists:artistsTab,shop:shopTab,week:weekTab}[tab]()}</div></section>`);
  const root=document.querySelector('.mq39');if(!root)return;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;mode='view';ghost=null;paint()});
  if(tab==='park'){cv=root.querySelector('.mq39-park');const r=cv.getBoundingClientRect(),d=Math.min(2,devicePixelRatio||1);CW=r.width;CH=r.height;cv.width=CW*d;cv.height=CH*d;cx=cv.getContext('2d');cx.setTransform(d,0,0,d,0,0);
    const sig=(V.map.own||[]).join(',');if(sig!==fitSig){fitSig=sig;fit()}else WB=world();hook();markTools();sheet();
    root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;ghost=null;paint1=[];if(mode==='view')sel=null;markTools();sheet()});
    root.querySelector('[data-rot]').onclick=()=>{cam.rot=(cam.rot+1)%4};root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{cam.z=Math.max(.35,Math.min(2.6,cam.z*(+b.dataset.z>0?1.2:1/1.2)))});
    if(!raf)raf=requestAnimationFrame(loop)}
  root.querySelectorAll('[data-main]').forEach(b=>b.onclick=()=>{const id=b.dataset.main,m=V.prog.main.slice(),i=m.indexOf(id);if(i>=0)m.splice(i,1);else{if(m.length>=V.rules.maxArtists){toast('At most '+V.rules.maxArtists+' artists in a show.');return}m.push(id)}call('miniProgram',{main:m,kids:V.prog.kids})});
  root.querySelectorAll('[data-kids]').forEach(b=>b.onclick=()=>{const id=b.dataset.kids;call('miniProgram',{main:V.prog.main,kids:V.prog.kids===id?'':id})});
  root.querySelectorAll('[data-reh]').forEach(b=>b.onclick=()=>call('miniRehearse',{id:b.dataset.reh}));
  root.querySelectorAll('[data-buy]').forEach(b=>b.onclick=()=>call('miniBuy',{item:b.dataset.buy,qty:+b.dataset.q}));
  root.querySelectorAll('[data-price]').forEach(b=>b.onclick=()=>{const p=Math.max(V.rules.priceMin,Math.min(V.rules.priceMax,V.price+(+b.dataset.price)));if(p!==V.price)call('miniPrice',{price:p})})}
setInterval(()=>{const c=document.querySelector('.mq39 [data-clock]');if(c&&V)c.textContent=clockTxt()},5000);
/* ---------- the Lunar Chronicle: what happened while you were away ---------- */
function chronicle(){const C=V&&V.chron;if(!C)return;const P=(C.played||[]).filter(h=>!h.none),B=C.built||[];if(!P.length&&!B.length&&!C.holiday&&!(C.found||[]).length)return;
  const key=V.now+':'+P.length+':'+B.length;if(key===seenChron)return;seenChron=key;
  const inc=P.reduce((a,h)=>a+(h.inc||0)-(h.cost||0),0),aud=P.reduce((a,h)=>a+(h.aud||0),0),rev=(P.find(h=>h.reviews&&h.reviews.length)||{reviews:[]}).reviews[0],canc=P.filter(h=>h.cancel);
  document.querySelectorAll('.mq39-pop').forEach(x=>x.remove());const d=document.createElement('div');d.className='mq39-pop';d.setAttribute('role','dialog');
  d.innerHTML=`<div class="mq39-popbox mq39-news"><small class="mq39-mast">THE LUNAR CHRONICLE · ${clockTxt()}</small><h3>${C.holiday?'🏖 The park went on holiday':P.length?`🎪 ${P.length} show${P.length>1?'s':''} while you were away`:'🔨 News from the park'}</h3>
    ${C.holiday?`<p>You were away ${C.holiday} hours: after 48 hours the park closed its gates and waited for you. Nothing was lost.</p>`:''}
    ${P.length?`<p>👥 <b>${aud}</b> visitors · <b>${inc>=0?'+':''}${inc}</b> MM · fame <b>${V.fame}★</b></p>`:''}
    ${canc.length?`<p class="mq39-warn">${canc.length} cancelled: ${E(canc[0].why)}</p>`:''}
    ${B.length?`<p>Finished building: <b>${B.map(E).join(', ')}</b></p>`:''}${(C.found||[]).map(f=>`<p>🏚 ${E(f)}</p>`).join('')}
    ${rev?`<blockquote>“${E(rev.t)}” <cite>${E(rev.by)}</cite></blockquote>`:''}<button type="button">${P.length?'Read the week':'Back to the park'}</button></div>`;
  document.body.appendChild(d);d.querySelector('button').onclick=()=>{d.remove();if(P.length){tab='week';paint()}}}
window.miniScreen=function(){const again=currentView==='mini'&&V&&Date.now()-loadedAt<60000;currentView='mini';paint();if(!busy&&!again)call('miniLoad')};
const _g=go;go=function(v){if(v==='mini'){try{window.mqHistPush&&mqHistPush(v)}catch(e){}return miniScreen()}return _g.apply(this,arguments)};
window.mqMini={fit:()=>fit(),view:()=>V,call,cam,tap,setMode:m=>{mode=m;markTools();sheet()},tileAt:(x,y)=>tileAt(x,y),proj:(x,y)=>proj(x,y,0)};
})();
