/* MondQuest · Mond Mini Land v3 (build 58): your own circus park that simply runs, in real time.
   The server keeps the park and plays the time since your last visit; this screen draws it on a canvas (own isometric
   renderer, no game engine), with visitors walking the paths, staff at work, litter, broken rides and day and night.
   One ticket for everything: make the park fun, pretty, clean and accessible and more people come. */
(function(){'use strict';
const E=s=>esc(String(s==null?'':s));
let V=null,VV=null,tab='park',busy=false,loadedAt=0,seenChron='',mode='view',pathKind='p',sel=null,ghost=null,raf=0,fitSig=null,pending=null,tops=null;
const cam={z:1,px:0,py:0,rot:0};
const D=()=>VV||V;                                   // what is drawn: my park, or the one I am visiting
const CAT=()=>V&&V.cfg?V.cfg.catalog:{};
const inT=ms=>{const m=Math.max(0,Math.round(ms/60000));return m<60?m+' min':Math.floor(m/60)+' h '+(m%60?m%60+' min':'')};
const fmt=n=>Math.round(n).toLocaleString('en-GB');
const starsTxt=n=>{const r=Math.round(n*2)/2;return '★'.repeat(Math.floor(r))+(r%1?'⯪':'')+'☆'.repeat(5-Math.ceil(r))};
const ICON={tent_s:'🎪',tent_kids:'🧸',tent_m:'🎪',spiegel:'🪞',stage:'🎸',bigtop:'🎪',carousel:'🎠',trampoline:'🤸',teacups:'☕',swings:'🌀',bumper:'🚗',mirrors:'🔮',ghost:'👻',wheel:'🎡',coaster:'🎢',
  popcorn:'🍿',floss:'🍭',pretzel:'🥨',crepes:'🥞',curry:'🌭',drinks:'🥤',icecream:'🍦',gen_s:'⚡',gen_l:'⚡',solar:'☀️',speakers:'🔊',lights:'💡',garland:'✨',toilets:'🚻',toilet_a:'♿',bin:'🗑',bench:'🪑',kiosk:'ℹ️',firstaid:'⛑',
  billboard:'🪧',showbooth:'🎟',hedge:'🌿',flowers:'🌼',tree:'🌳',lamp:'🏮',flag:'🚩',fountain:'⛲',clown_statue:'🤡',star_statue:'⭐',moon_garden:'🌙',dock:'⛵',oldtree:'🌳',ruins:'🏚'};
async function call(action,extra){if(busy)return null;busy=true;bar();let r=null;
  try{r=await mqPost(Object.assign({action,player:{code:state.user.code,name:state.user.name}},window.__mqMiniNow?{now:window.__mqMiniNow}:{},extra||{}));
    if(r&&r.mm!=null){V=r;loadedAt=Date.now();if(!r.ok&&r.error)toast(r.error);if(r.state){try{window.mqEcon&&mqEcon.adopt(r.state)}catch(e){}}if(r.arcade>0)toast('🎮 +'+fmt(r.arcade)+' Micro Mondis from the arcade!')}else if(r&&/Unknown player/.test(r.error||'')&&action==='miniLoad'){setTimeout(()=>{if(currentView==='mini'&&!V)call('miniLoad')},4000)}else toast((r&&r.error)||'Could not reach the circus. Try again.')}
  catch(e){toast('Could not reach the circus. Try again.')}finally{busy=false;if(currentView==='mini'){paint();chronicle()}}return r}
/* ---------- the park on a canvas: isometric tiles, 4 view angles, pinch to zoom ---------- */
const TW=64,TH=32;
function world(){const M=D().map,Ls=M.lots||[];let x0=0,y0=0,x1=M.w,y1=M.h;Ls.forEach(l=>{x0=Math.min(x0,l.x);y0=Math.min(y0,l.y);x1=Math.max(x1,l.x+l.w);y1=Math.max(y1,l.y+l.h)});return {x0,y0,x1,y1:y1+1}}   // +1 row: the canal
let WB={x0:0,y0:0,x1:8,y1:8};
function rotP(px,py){const W=WB.x1-WB.x0,H=WB.y1-WB.y0;px-=WB.x0;py-=WB.y0;switch(cam.rot){case 1:return[H-py,px];case 2:return[W-px,H-py];case 3:return[py,W-px];default:return[px,py]}}
function unrot(u,v){const W=WB.x1-WB.x0,H=WB.y1-WB.y0;let r;switch(cam.rot){case 1:r=[v,H-u];break;case 2:r=[W-u,H-v];break;case 3:r=[W-v,u];break;default:r=[u,v]}return [r[0]+WB.x0,r[1]+WB.y0]}
const owned=(x,y)=>{const M=D().map;if(x>=0&&y>=0&&x<M.w&&y<M.h)return 'start';const l=(M.lots||[]).find(l=>l.owned&&x>=l.x&&y>=l.y&&x<l.x+l.w&&y<l.y+l.h);return l?l.id:''};
const lotAt=(x,y)=>(D().map.lots||[]).find(l=>x>=l.x&&y>=l.y&&x<l.x+l.w&&y<l.y+l.h);
let cv=null,cx=null,CW=0,CH=0,FIX=null;
function base(){if(FIX)return FIX;const W=WB.x1-WB.x0,H=WB.y1-WB.y0;return {ox:CW/2+cam.px,oy:CH*.52-(W+H)*TH/4*cam.z+cam.py}}
function proj(px,py,hgt){const [u,v]=rotP(px,py),b=base();return [b.ox+(u-v)*TW/2*cam.z,b.oy+(u+v)*TH/2*cam.z-(hgt||0)*cam.z]}
function tileAt(sx,sy){const b=base(),x=(sx-b.ox)/cam.z,y=(sy-b.oy)/cam.z,u=y/TH+x/TW,v=y/TH-x/TW,[px,py]=unrot(u,v);return [Math.floor(px),Math.floor(py)]}
function poly(pts,fill,stroke,lw){cx.beginPath();pts.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();if(fill){cx.fillStyle=fill;cx.fill()}if(stroke){cx.strokeStyle=stroke;cx.lineWidth=lw||1;cx.stroke()}}
const tileQ=(x,y,w,h,z)=>[proj(x,y,z),proj(x+w,y,z),proj(x+w,y+h,z),proj(x,y+h,z)];
const foot=b=>{const d=CAT()[b.type]||{size:[1,1]};let [w,h]=d.size;if(b.rot%2)[w,h]=[h,w];return {w,h}};
const L=(p,q,k)=>[p[0]+(q[0]-p[0])*k,p[1]+(q[1]-p[1])*k];
const Z=()=>cam.z;
function dot(p,r,c){cx.fillStyle=c;cx.beginPath();cx.arc(p[0],p[1],r,0,7);cx.fill()}
function ell(p,rx,ry,c,st){cx.beginPath();cx.ellipse(p[0],p[1],Math.max(.1,rx),Math.max(.1,ry),0,0,7);if(c){cx.fillStyle=c;cx.fill()}if(st){cx.strokeStyle=st;cx.lineWidth=1.2;cx.stroke()}}
function line(a,b,c,w){cx.strokeStyle=c;cx.lineWidth=w||1;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(b[0],b[1]);cx.stroke()}
function txt(s,p,size,c,font){cx.fillStyle=c||'#fff';cx.font=`${font||800} ${Math.max(6,Math.round(size*Z()))}px system-ui,"Apple Color Emoji","Segoe UI Emoji"`;cx.textAlign='center';cx.fillText(s,p[0],p[1])}
/* the Berlin hour on this phone: from the server's hour plus the time since it answered */
function hourNow(){const d=D();if(!d)return 12;const m0=new Date(d.now||Date.now()).getUTCMinutes();return ((d.hour||0)+Math.floor((m0+(Date.now()-loadedAt)/60000)/60))%24}
const night=()=>{const h=hourNow();return h>=19||h<7};
const showOn=()=>{const m=new Date().getMinutes()%(V&&V.cfg?V.cfg.everyMin:30);return m<20};
const nextShow=()=>{const every=V&&V.cfg?V.cfg.everyMin:30,m=new Date().getMinutes()%every;return m<20?0:every-m};
function fit(){WB=world();const M=D().map,own=[[0,0,M.w,M.h]].concat((M.lots||[]).filter(l=>l.owned).map(l=>[l.x,l.y,l.x+l.w,l.y+l.h]));const x0=Math.min(...own.map(o=>o[0])),y0=Math.min(...own.map(o=>o[1])),x1=Math.max(...own.map(o=>o[2])),y1=Math.max(...own.map(o=>o[3]));
  cam.z=Math.max(.3,Math.min(1.2,(CW-16)/((x1-x0+y1-y0)*TW/2)));cam.px=0;cam.py=0;const c=proj((x0+x1)/2,(y0+y1)/2,0);cam.px=CW/2-c[0];cam.py=CH*.56-c[1]}
function occ(){const M=D().map,o={};const g=M.gate;o[g[0]+','+g[1]]='gate';Object.keys(M.paths).forEach(k=>o[k]='path');M.b.forEach(b=>{const f=foot(b);for(let x=0;x<f.w;x++)for(let y=0;y<f.h;y++)o[(b.x+x)+','+(b.y+y)]=b});return o}
function sky(t){const n=night(),g=cx.createLinearGradient(0,0,0,CH);g.addColorStop(0,n?'#050b2e':'#2a6fd6');g.addColorStop(1,n?'#1a2f78':'#9fd0ff');cx.fillStyle=g;cx.fillRect(0,0,CW,CH);
  if(n){cx.fillStyle='#fff';for(let i=0;i<40;i++){const x=(i*97)%CW,y=(i*53)%(CH*.45);cx.globalAlpha=.3+.5*Math.abs(Math.sin(t/900+i));cx.fillRect(x,y,1.6,1.6)}cx.globalAlpha=1}
  const M=D().moon||{phase:.5},mx=CW-36,my=34,r=15,ph=M.phase,k=Math.cos(ph*2*Math.PI);cx.save();cx.fillStyle=n?'#22398a':'#7fb4ee';cx.beginPath();cx.arc(mx,my,r,0,7);cx.fill();
  cx.fillStyle='#FFD666';cx.shadowColor='#FFD666';cx.shadowBlur=n?18:0;cx.beginPath();
  if(ph<.5){cx.arc(mx,my,r,-Math.PI/2,Math.PI/2,false);cx.ellipse(mx,my,Math.abs(k)*r,r,0,Math.PI/2,-Math.PI/2,k>0)}else{cx.arc(mx,my,r,Math.PI/2,-Math.PI/2,false);cx.ellipse(mx,my,Math.abs(k)*r,r,0,-Math.PI/2,Math.PI/2,k>0)}
  cx.fill();cx.restore()}
/* ---------- drawing every kind of building ---------- */
function drawBox(b,f,hgt,top,side,side2,z0){const A=tileQ(b.x,b.y,f.w,f.h,z0||0),T=tileQ(b.x,b.y,f.w,f.h,(z0||0)+hgt);
  const faces=[0,1,2,3].map(i=>({i,y:L(A[i],A[(i+1)%4],.5)[1]})).sort((a,b)=>a.y-b.y).slice(2);
  faces.forEach(({i},k)=>poly([A[i],A[(i+1)%4],T[(i+1)%4],T[i]],k?side:side2,'rgba(0,0,0,.18)'));poly(T,top,'rgba(0,0,0,.25)');return {A,T,faces}}
function sub(b,dx,dy){return {x:b.x+dx,y:b.y+dy}}
const TENT={tent_s:['#1f4fa8','#FFD666',18,70],tent_kids:['#FF8FD1','#FFD666',14,58],tent_m:['#d93a4a','#fff4e0',22,92],bigtop:['#1f4fa8','#FFD666',28,140],spiegel:['#6b3d1f','#9a5d31',26,62]};
function drawTent(b,f,t,ty){const [ca,cb,wall,ah]=TENT[ty],n=night(),apex=proj(b.x+f.w/2,b.y+f.h/2,ah),C=tileQ(b.x+.1,b.y+.1,f.w-.2,f.h-.2,wall),F=tileQ(b.x+.1,b.y+.1,f.w-.2,f.h-.2,0),s=ty==='bigtop'?10:6;
  const vis=[0,1,2,3].map(i=>{const m=L(F[i],F[(i+1)%4],.5);return {i,y:m[1]}}).sort((a,b)=>a.y-b.y);
  vis.forEach(({i})=>{const a=F[i],bb=F[(i+1)%4],c=C[(i+1)%4],d=C[i];for(let k=0;k<s;k++)poly([L(a,bb,k/s),L(a,bb,(k+1)/s),L(d,c,(k+1)/s),L(d,c,k/s)],k%2?cb:ca)});
  if(ty==='spiegel')vis.slice(2).forEach(({i})=>{for(let k=1;k<6;k++){const p=L(L(F[i],F[(i+1)%4],k/6),L(C[i],C[(i+1)%4],k/6),.55);ell(p,2.6*Z(),3.4*Z(),n?'#FFE7A0':'#cfe3ff')}});
  vis.forEach(({i})=>{const d=C[i],c=C[(i+1)%4];for(let k=0;k<s;k++)poly([L(d,c,k/s),L(d,c,(k+1)/s),apex],k%2?ca:cb,'rgba(0,0,0,.08)')});
  const door=L(F[2],F[3],.5),dd=L(C[2],C[3],.5);poly([L(F[2],F[3],.4),L(F[2],F[3],.6),L(dd,door,.15)],'#0a1a4a');
  if(n){cx.save();cx.strokeStyle='rgba(255,214,102,.9)';cx.shadowColor='#FFD666';cx.shadowBlur=10;cx.lineWidth=1.5;cx.beginPath();C.forEach((p,i)=>i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1]));cx.closePath();cx.stroke();cx.restore()}
  const poles=ty==='bigtop'?[[.35,.5],[.65,.5]]:[[.5,.5]];poles.forEach(([u,v])=>{const p=proj(b.x+f.w*u,b.y+f.h*v,ah*(ty==='bigtop'?.86:1));line(p,[p[0],p[1]-16*Z()],'#FFD666',2);cx.fillStyle='#FF5FB0';cx.beginPath();cx.moveTo(p[0],p[1]-16*Z());cx.lineTo(p[0]+12*Z(),p[1]-12*Z()+Math.sin(t/300)*2);cx.lineTo(p[0],p[1]-8*Z());cx.fill()});
  if(showOn()&&b.linked!==false&&!ghostDraw){for(let i=0;i<3;i++){const k=((t/1400)+i/3)%1,p=proj(b.x+f.w/2,b.y+f.h/2,ah+10+k*40);cx.globalAlpha=1-k;txt(['♪','♫','★'][i],[p[0]+Math.sin(k*6+i)*12*Z(),p[1]],12,'#FFD666');cx.globalAlpha=1}}}
function drawStage(b,f,t){const n=night();drawBox(b,f,8,'#3a2f5a','#2b2347','#221c3a');
  const back=f.w>=f.h?sub(b,0,0):sub(b,0,0),bw=f.w>=f.h?{w:f.w,h:.25}:{w:.25,h:f.h};drawBox(back,bw,46,'#1f4fa8','#18408a','#123270',8);
  const p1=proj(b.x+.1,b.y+f.h-.1,0),p2=proj(b.x+f.w-.1,b.y+f.h-.1,0),p3=proj(b.x+f.w-.1,b.y+.1,0);[p1,p2,p3].forEach(p=>line(p,[p[0],p[1]-58*Z()],'#c8c8d8',2));line([p1[0],p1[1]-58*Z()],[p2[0],p2[1]-58*Z()],'#c8c8d8',3);line([p2[0],p2[1]-58*Z()],[p3[0],p3[1]-58*Z()],'#c8c8d8',3);
  if(showOn()&&!ghostDraw){['#FF5FB0','#35C7FF','#FFD666'].forEach((c,i)=>{const s=proj(b.x+f.w*(.25+i*.25),b.y+f.h*.75,58),e=proj(b.x+f.w*(.25+i*.25)+Math.sin(t/500+i)*.4,b.y+f.h*.5,8);cx.globalAlpha=n?.35:.18;poly([s,[e[0]-12*Z(),e[1]],[e[0]+12*Z(),e[1]]],c);cx.globalAlpha=1});
    const p=proj(b.x+f.w/2,b.y+f.h/2,8);dot([p[0],p[1]-12*Z()],3*Z(),'#FFD666');line([p[0],p[1]-9*Z()],[p[0],p[1]],'#FFD666',3*Z())}}
function drawCarousel(b,f,t){const c=proj(b.x+f.w/2,b.y+f.h/2,0),z=Z(),rx=TW*f.w*.4*z,ry=TH*f.h*.4*z,a0=t/1600;
  ell([c[0],c[1]],rx,ry,'#8a5a2b');ell([c[0],c[1]-6*z],rx,ry,'#f4ead2','#c8a24a');
  for(let i=0;i<8;i++){const a=a0+i/8*Math.PI*2,p=[c[0]+Math.cos(a)*rx*.8,c[1]-6*z+Math.sin(a)*ry*.8],bob=Math.sin(t/250+i)*3*z;line([p[0],p[1]-34*z],p,'#c8a24a',1.5);cx.fillStyle=['#FFD666','#35C7FF','#FF8FD1','#fff'][i%4];cx.fillRect(p[0]-5*z,p[1]-16*z+bob,10*z,6*z)}
  line([c[0],c[1]-6*z],[c[0],c[1]-40*z],'#c8a24a',3);
  const top=[c[0],c[1]-62*z],ring=[];for(let i=0;i<16;i++){const a=a0+i/16*Math.PI*2;ring.push([c[0]+Math.cos(a)*rx*1.05,c[1]-36*z+Math.sin(a)*ry*1.05])}
  ring.map((p,i)=>({i,y:(p[1]+ring[(i+1)%16][1])/2})).sort((a,b)=>a.y-b.y).forEach(({i})=>poly([ring[i],ring[(i+1)%16],top],i%2?'#1f4fa8':'#FFD666','rgba(0,0,0,.1)'));dot(top,3*z,'#FF5FB0')}
function drawTeacups(b,f,t){const c=proj(b.x+f.w/2,b.y+f.h/2,0),z=Z(),rx=TW*f.w*.4*z,ry=TH*f.h*.4*z;ell(c,rx,ry,'#2b6fd6');ell([c[0],c[1]-4*z],rx,ry,'#9fd0ff','#fff');
  const cups=[0,1,2,3].map(i=>{const a=t/2200+i/4*Math.PI*2;return [c[0]+Math.cos(a)*rx*.55,c[1]-4*z+Math.sin(a)*ry*.55,i]}).sort((a,b)=>a[1]-b[1]);
  cups.forEach(([x,y,i])=>{const col=['#FF8FD1','#FFD666','#7CFF6B','#fff'][i];cx.fillStyle=col;cx.beginPath();cx.ellipse(x,y-4*z,11*z,5*z,0,0,Math.PI);cx.lineTo(x-11*z,y-4*z);cx.fill();ell([x,y-12*z],11*z,5*z,col,'rgba(0,0,0,.25)');ell([x,y-12*z],8*z,3.2*z,'#5a3d24');dot([x+Math.sin(t/300+i)*3*z,y-16*z],2.2*z,'#ffe0c0')})}
function drawSwings(b,f,t){const c=proj(b.x+f.w/2,b.y+f.h/2,0),z=Z(),rx=TW*f.w*.38*z,ry=TH*f.h*.38*z,run=!b.broken;ell(c,rx,ry,'#3a2f5a');
  cx.fillStyle='#c8c8d8';cx.fillRect(c[0]-4*z,c[1]-74*z,8*z,74*z);const top=[c[0],c[1]-74*z],a0=run?t/900:0,sp=run?1:0;
  const seats=[];for(let i=0;i<10;i++){const a=a0+i/10*Math.PI*2;seats.push([top[0]+Math.cos(a)*rx*(.7+.35*sp),top[1]+30*z+Math.sin(a)*ry*(.7+.35*sp)+ (1-sp)*28*z,i])}
  seats.filter(s=>s[1]<top[1]+30*z).forEach(s=>{line([top[0]+(s[0]-top[0])*.55,top[1]+4*z],[s[0],s[1]],'#c8c8d8',1);dot(s,3*z,['#FFD666','#FF8FD1','#35C7FF'][s[2]%3])});
  ell([top[0],top[1]],rx*.6,ry*.6,'#1f4fa8');for(let i=0;i<12;i++){const a=a0+i/12*Math.PI*2;dot([top[0]+Math.cos(a)*rx*.6,top[1]+Math.sin(a)*ry*.6],1.6*z,night()?'#FFE7A0':'#FFD666')}
  ell([top[0],top[1]-6*z],rx*.45,ry*.35,'#FFD666');
  seats.filter(s=>s[1]>=top[1]+30*z).forEach(s=>{line([top[0]+(s[0]-top[0])*.55,top[1]+4*z],[s[0],s[1]],'#c8c8d8',1);dot(s,3*z,['#FFD666','#FF8FD1','#35C7FF'][s[2]%3])})}
function drawTrampo(b,f,t){drawBox(sub(b,.15,.15),{w:f.w-.3,h:f.h-.3},6,'#1a1a2a','#1f4fa8','#18408a');const z=Z();[0,1].forEach(i=>{const p=proj(b.x+f.w*(.35+i*.3),b.y+f.h*(.4+i*.2),6),h=Math.abs(Math.sin(t/330+i*1.3))*26*z;dot([p[0],p[1]-12*z-h],2.8*z,'#ffe0c0');cx.fillStyle=i?'#FF8FD1':'#7CFF6B';cx.fillRect(p[0]-2.5*z,p[1]-9*z-h,5*z,7*z)})}
function drawBumper(b,f,t){const z=Z();drawBox(b,f,5,'#2a2d3a','#5a5f73','#4a4f63');const Q=tileQ(b.x,b.y,f.w,f.h,5);Q.forEach(p=>line(p,[p[0],p[1]-40*z],'#c8c8d8',1.5));poly(tileQ(b.x,b.y,f.w,f.h,45),'rgba(53,199,255,.12)','rgba(200,200,216,.6)');
  const cars=[0,1,2,3,4].map(i=>{const a=t/(1100+i*170)+i*1.7;return {x:b.x+f.w/2+Math.cos(a)*f.w*.32+Math.sin(a*1.7)*.2,y:b.y+f.h/2+Math.sin(a*1.3)*f.h*.3,c:['#FF5C8A','#FFD666','#35C7FF','#7CFF6B','#B48CFF'][i]}}).sort((a,b)=>(a.x+a.y)-(b.x+b.y));
  if(b.broken)cars.forEach(c=>{c.x=Math.round(c.x*2)/2;c.y=Math.round(c.y*2)/2});
  cars.forEach(c=>{drawBox({x:c.x-.22,y:c.y-.16},{w:.44,h:.32},7,c.c,'rgba(0,0,0,.35)','rgba(0,0,0,.2)',5);const p=proj(c.x,c.y,14);dot(p,2.4*z,'#ffe0c0')})}
function drawMirrors(b,f,t){const r=drawBox(sub(b,.1,.1),{w:f.w-.2,h:f.h-.2},26,'#B48CFF','#8a5fd6','#6d45b8');const z=Z();
  r.faces.forEach(({i})=>{for(let k=1;k<5;k++){const a=L(r.A[i],r.A[(i+1)%4],k/5),c=L(r.T[i],r.T[(i+1)%4],k/5);cx.globalAlpha=.5+.3*Math.sin(t/400+k);line(L(a,c,.1),L(a,c,.9),'#e6f0ff',2.5*z);cx.globalAlpha=1}});
  const ap=proj(b.x+f.w/2,b.y+f.h/2,44);r.T.forEach((p,i)=>poly([p,r.T[(i+1)%4],ap],i%2?'#FFD666':'#c9a2ff'));txt('🔮',[ap[0],ap[1]-4*z],13)}
function drawGhost(b,f,t){const n=night(),r=drawBox(sub(b,.1,.1),{w:f.w-.2,h:f.h-.2},30,'#2b174a','#3d2366','#321c55');const z=Z();
  r.faces.forEach(({i})=>[.3,.7].forEach(k=>{const p=L(L(r.A[i],r.A[(i+1)%4],k),L(r.T[i],r.T[(i+1)%4],k),.6);cx.fillStyle=n||Math.sin(t/700+k*9)>.6?'#FFE066':'#4a2f70';cx.fillRect(p[0]-3*z,p[1]-4*z,6*z,7*z)}));
  const ap=proj(b.x+f.w/2,b.y+f.h/2,62);r.T.forEach((p,i)=>poly([p,r.T[(i+1)%4],ap],'#1a0f30','rgba(255,255,255,.08)'));
  const g=proj(b.x+f.w*.7,b.y+f.h*.3,74+Math.sin(t/500)*6);cx.globalAlpha=.85;dot(g,7*z,'#fff');cx.fillRect(g[0]-7*z,g[1],14*z,8*z);cx.globalAlpha=1;dot([g[0]-2.5*z,g[1]-1*z],1.3*z,'#222');dot([g[0]+2.5*z,g[1]-1*z],1.3*z,'#222')}
function drawWheel(b,f,t){const z=Z(),c=proj(b.x+f.w/2,b.y+f.h/2,74),R=60*z,a0=b.broken?0:t/4000;
  const l1=proj(b.x+f.w*.25,b.y+f.h*.5,0),l2=proj(b.x+f.w*.75,b.y+f.h*.5,0);line(l1,c,'#c8c8d8',4*z);line(l2,c,'#c8c8d8',4*z);
  cx.strokeStyle=night()?'#FFD666':'#e6e6f0';cx.lineWidth=3*z;cx.beginPath();cx.arc(c[0],c[1],R,0,7);cx.stroke();
  for(let i=0;i<10;i++){const a=a0+i/10*Math.PI*2;line(c,[c[0]+Math.cos(a)*R,c[1]+Math.sin(a)*R],'rgba(230,230,240,.8)',1.2)}
  for(let i=0;i<10;i++){const a=a0+i/10*Math.PI*2,p=[c[0]+Math.cos(a)*R,c[1]+Math.sin(a)*R];cx.fillStyle=['#FF5C8A','#FFD666','#35C7FF','#7CFF6B','#FF8FD1'][i%5];cx.fillRect(p[0]-5*z,p[1],10*z,9*z);if(night())dot([p[0],p[1]-1*z],1.6*z,'#FFE7A0')}
  dot(c,5*z,'#FFD666')}
function drawCoaster(b,f,t){const z=Z(),cxm=b.x+f.w/2,cym=b.y+f.h/2,N=48,pt=s=>{const a=s/N*Math.PI*2;return proj(cxm+Math.cos(a)*f.w*.42,cym+Math.sin(a)*f.h*.38,30+24*Math.sin(2*a)+10*Math.cos(a))};
  for(let i=0;i<N;i+=4){const a=i/N*Math.PI*2,g=proj(cxm+Math.cos(a)*f.w*.42,cym+Math.sin(a)*f.h*.38,0);line(g,pt(i),'#8a8fa3',2*z)}
  const m=proj(cxm,cym,48);cx.save();cx.fillStyle='#FFD666';cx.shadowColor='#FFD666';cx.shadowBlur=night()?24:6;cx.beginPath();cx.arc(m[0],m[1],24*z,0,7);cx.fill();cx.restore();cx.fillStyle='rgba(31,79,168,.35)';cx.beginPath();cx.arc(m[0]+8*z,m[1]-6*z,20*z,0,7);cx.fill();
  cx.strokeStyle='#FF5FB0';cx.lineWidth=3.5*z;cx.beginPath();for(let i=0;i<=N;i++){const p=pt(i%N);i?cx.lineTo(p[0],p[1]):cx.moveTo(p[0],p[1])}cx.stroke();
  if(!b.broken)for(let k=0;k<4;k++){const s=((t/90)%N+N-k*1.3)%N,p=pt(s);cx.fillStyle=k?'#1f4fa8':'#FFD666';cx.fillRect(p[0]-5*z,p[1]-6*z,10*z,6*z)}}
const FOOD={popcorn:['#FF5C8A','#fff'],floss:['#FF8FD1','#fff'],pretzel:['#c8843a','#fff4e0'],crepes:['#1f4fa8','#FFD666'],curry:['#d93a4a','#FFD666'],drinks:['#35C7FF','#fff'],icecream:['#9fd0ff','#FF8FD1']};
function drawFood(b,f,t,ty){const [a,c]=FOOD[ty],z=Z(),r=drawBox(sub(b,.12,.12),{w:f.w-.24,h:f.h-.24},14,'#fff4e0','#e8dcc4','#d6c8ae');
  const T=tileQ(b.x+.02,b.y+.02,f.w-.04,f.h-.04,24);T.forEach((p,i)=>{const q=T[(i+1)%4];for(let k=0;k<4;k++)poly([L(p,q,k/4),L(p,q,(k+1)/4),L(r.T[i],r.T[(i+1)%4],(k+1)/4),L(r.T[i],r.T[(i+1)%4],k/4)],k%2?c:a,'rgba(0,0,0,.08)')});
  const p=proj(b.x+f.w/2,b.y+f.h/2,26);txt(ICON[ty],[p[0],p[1]-2*z],14)}
function drawPower(b,f,t,ty){const z=Z();
  if(ty==='solar'){for(let i=0;i<2;i++)for(let j=0;j<2;j++){const x=b.x+.12+i*.95,y=b.y+.12+j*.95,lo=tileQ(x,y,.8,.8,6),hi=[proj(x,y,20),proj(x+.8,y,20),proj(x+.8,y+.8,8),proj(x,y+.8,8)];line(lo[3],hi[3],'#8a8fa3',1.5);poly(hi,night()?'#10204a':'#2b6fd6','#c8d8ff',1);line(L(hi[0],hi[3],.5),L(hi[1],hi[2],.5),'rgba(200,216,255,.6)',1)}return}
  const big=ty==='gen_l',r=drawBox(sub(b,.1,.1),{w:f.w-.2,h:f.h-.2},big?24:16,'#4a5068','#3a3f55','#2c3044');if(big){r.faces.forEach(({i})=>{for(let k=0;k<5;k++)poly([L(r.A[i],r.A[(i+1)%4],k/5),L(r.A[i],r.A[(i+1)%4],(k+.5)/5),L(L(r.A[i],r.T[i],.25),L(r.A[(i+1)%4],r.T[(i+1)%4],.25),(k+.5)/5),L(L(r.A[i],r.T[i],.25),L(r.A[(i+1)%4],r.T[(i+1)%4],.25),k/5)],'#FFD666')})}
  const p=proj(b.x+f.w*.7,b.y+f.h*.3,big?28:20);line(p,[p[0],p[1]-6*z],'#222',3*z);for(let k=0;k<3;k++){const s=((t/1200)+k/3)%1;cx.globalAlpha=(1-s)*.5;dot([p[0]+s*6*z,p[1]-8*z-s*22*z],(3+s*5)*z,'#c8d0e0')}cx.globalAlpha=1;
  const q=proj(b.x+f.w/2,b.y+f.h/2,big?25:17);dot(q,3*z,(D().power||{}).ratio<1?'#FF5C8A':'#7CFF6B')}
function drawSpeaker(b,f,t){const z=Z(),r=drawBox(sub(b,.25,.25),{w:.5,h:.5},30,'#2a2a35','#15151d','#1d1d27');const fc=r.faces[1].i,a=r.A[fc],bb=r.A[(fc+1)%4];
  [.3,.7].forEach(k=>{const p=L(L(a,bb,.5),L(r.T[fc],r.T[(fc+1)%4],.5),k);const pul=showOn()?1+.15*Math.sin(t/90):1;ell(p,4*z*pul,4*z*pul,'#4a4a5a','#8a8a9a')});
  if(showOn()&&!ghostDraw){const p=proj(b.x+.5,b.y+.5,20);for(let k=0;k<2;k++){const s=((t/600)+k/2)%1;cx.globalAlpha=1-s;cx.strokeStyle='#35C7FF';cx.lineWidth=1.5;cx.beginPath();cx.arc(p[0],p[1],(8+s*20)*z,-.6,.6);cx.stroke()}cx.globalAlpha=1}}
function drawLights(b,f,t){const z=Z(),n=night(),c=proj(b.x+.5,b.y+.5,0);line(c,[c[0],c[1]-62*z],'#5a5f73',3*z);line([c[0]-12*z,c[1]-58*z],[c[0]+12*z,c[1]-58*z],'#5a5f73',2*z);
  [-10,0,10].forEach((dx,i)=>{const p=[c[0]+dx*z,c[1]-60*z],col=['#FF5FB0','#FFD666','#35C7FF'][i];if(n){cx.globalAlpha=.16;const a=Math.sin(t/900+i)*30*z;poly([p,[p[0]+a-22*z,p[1]+70*z],[p[0]+a+22*z,p[1]+70*z]],col);cx.globalAlpha=1}dot(p,3.2*z,n?col:'#c8c8d0')})}
function drawGarland(b,f,t){const z=Z(),n=night(),a=proj(b.x+.1,b.y+.5,0),bb=proj(b.x+.9,b.y+.5,0);[a,bb].forEach(p=>line(p,[p[0],p[1]-30*z],'#6a4220',2*z));
  const A=[a[0],a[1]-30*z],B=[bb[0],bb[1]-30*z];cx.strokeStyle='#333';cx.lineWidth=1;cx.beginPath();cx.moveTo(A[0],A[1]);cx.quadraticCurveTo((A[0]+B[0])/2,(A[1]+B[1])/2+10*z,B[0],B[1]);cx.stroke();
  for(let i=1;i<8;i++){const k=i/8,p=[A[0]+(B[0]-A[0])*k,A[1]+(B[1]-A[1])*k+Math.sin(k*Math.PI)*8*z];if(n){cx.save();cx.shadowColor='#FFE7A0';cx.shadowBlur=8;dot(p,2*z,['#FFD666','#FF8FD1','#35C7FF','#7CFF6B'][i%4]);cx.restore()}else dot(p,1.8*z,['#FFD666','#FF8FD1','#35C7FF','#7CFF6B'][i%4])}}
function drawService(b,f,t,ty){const z=Z();
  if(ty==='bin'){const c=proj(b.x+.5,b.y+.5,0);cx.fillStyle='#2f8a4a';cx.fillRect(c[0]-5*z,c[1]-14*z,10*z,14*z);ell([c[0],c[1]-14*z],5*z,2.5*z,'#3fae5f');if((D().dirt||0)>55){dot([c[0]+7*z,c[1]-2*z],1.6*z,'#fff');dot([c[0]-6*z,c[1]],1.6*z,'#FFD666')}return}
  if(ty==='bench'){drawBox(sub(b,.15,.35),{w:.7,h:.3},7,'#a06a3a','#7a4e28','#6a4220');return}
  if(ty==='toilets'||ty==='toilet_a'){const r=drawBox(sub(b,.1,.1),{w:f.w-.2,h:f.h-.2},20,'#e6f0ff',ty==='toilet_a'?'#35C7FF':'#7fb4ee',ty==='toilet_a'?'#2b9fd6':'#5f94ce');const p=proj(b.x+f.w/2,b.y+f.h/2,22);txt(ty==='toilet_a'?'♿':'WC',[p[0],p[1]-3*z],ty==='toilet_a'?12:9,'#1f4fa8',900);return}
  if(ty==='kiosk'){drawBox(sub(b,.15,.15),{w:.7,h:.7},20,'#FFD666','#e8b84a','#c89a30');const p=proj(b.x+.5,b.y+.5,22);dot([p[0],p[1]-7*z],6*z,'#1f4fa8');txt('i',[p[0],p[1]-4*z],9,'#fff',900);return}
  if(ty==='firstaid'){drawBox(sub(b,.1,.1),{w:f.w-.2,h:f.h-.2},18,'#ffffff','#e8eef8','#d0d8e8');const p=proj(b.x+f.w/2,b.y+f.h/2,18);cx.fillStyle='#e8344a';cx.fillRect(p[0]-7*z,p[1]-3*z,14*z,5*z);cx.fillRect(p[0]-2.5*z,p[1]-8*z,5*z,15*z)}}
function drawDeco(b,f,t,ty){const n=night(),c=proj(b.x+f.w/2,b.y+f.h/2,0),z=Z();
  if(ty==='hedge')drawBox(sub(b,.05,.05),{w:.9,h:.9},10,'#2f8a4a','#236b39','#1b552d');
  else if(ty==='flowers'){poly(tileQ(b.x+.1,b.y+.1,.8,.8,0),'#5a3d24');for(let i=0;i<9;i++){const p=proj(b.x+.18+((i*37)%64)/100,b.y+.18+((i*53)%64)/100,3);dot(p,2.6*z,i%2?'#FFD666':'#35a2ff')}}
  else if(ty==='tree'||ty==='oldtree'){const k=ty==='oldtree'?1.5:1;cx.fillStyle='#6a4220';cx.fillRect(c[0]-3*z*k,c[1]-20*z*k,6*z*k,20*z*k);[[0,-36,16],[-10,-27,11],[10,-27,11],[0,-48,11]].forEach(([dx,dy,r])=>dot([c[0]+dx*z*k,c[1]+dy*z*k],r*z*k,n?'#1d5a38':'#2e8b4e'))}
  else if(ty==='lamp'){line(c,[c[0],c[1]-34*z],'#2a2f45',3*z);if(n){cx.save();cx.shadowColor='#FFD666';cx.shadowBlur=22;dot([c[0],c[1]-36*z],5*z,'#FFE7A0');cx.restore();ell(c,TW*.7*z,TH*.7*z,'rgba(255,214,102,.12)')}else dot([c[0],c[1]-36*z],5*z,'#c8c8c8')}
  else if(ty==='flag'){line(c,[c[0],c[1]-52*z],'#c8c8d8',2*z);cx.fillStyle='#1f4fa8';cx.beginPath();cx.moveTo(c[0],c[1]-52*z);for(let i=0;i<=6;i++){cx.lineTo(c[0]+i*4*z,c[1]-52*z+Math.sin(t/250+i)*2*z)}for(let i=6;i>=0;i--){cx.lineTo(c[0]+i*4*z,c[1]-38*z+Math.sin(t/250+i)*2*z)}cx.fill();txt('☾',[c[0]+12*z,c[1]-41*z],10,'#FFD666')}
  else if(ty==='fountain'){const r=proj(b.x+f.w/2,b.y+f.h/2,8);ell(r,TW*.85*z,TH*.85*z,'#c9d3ea');ell(r,TW*.7*z,TH*.7*z,'#35a2ff');cx.strokeStyle='rgba(255,255,255,.8)';cx.lineWidth=2*z;for(let i=0;i<5;i++){const a=i/5*Math.PI*2,h=(Math.sin(t/200+i)*.5+.5)*14+10;cx.beginPath();cx.moveTo(r[0],r[1]);cx.quadraticCurveTo(r[0]+Math.cos(a)*10*z,r[1]-h*z,r[0]+Math.cos(a)*18*z,r[1]+Math.sin(a)*6*z);cx.stroke()}}
  else if(ty==='clown_statue'||ty==='star_statue'){drawBox(sub(b,.25,.25),{w:.5,h:.5},12,'#e8eef8','#c9d3ea','#aab6d4');const p=proj(b.x+.5,b.y+.5,34);
    if(ty==='clown_statue'){dot(p,9*z,'#fff');dot([p[0],p[1]+1*z],3*z,'#FF3B5C');cx.fillStyle='#1f4fa8';cx.beginPath();cx.moveTo(p[0]-8*z,p[1]-6*z);cx.lineTo(p[0],p[1]-22*z);cx.lineTo(p[0]+8*z,p[1]-6*z);cx.fill()}
    else{cx.save();cx.fillStyle='#FFD666';if(n){cx.shadowColor='#FFD666';cx.shadowBlur=16}cx.beginPath();for(let i=0;i<10;i++){const a=i*Math.PI/5-Math.PI/2,r=i%2?5*z:12*z;cx.lineTo(p[0]+Math.cos(a+t/1500)*r,p[1]+Math.sin(a+t/1500)*r)}cx.closePath();cx.fill();cx.restore()}}
  else if(ty==='moon_garden'){const r=proj(b.x+f.w/2,b.y+f.h/2,0);ell(r,TW*.9*z,TH*.9*z,'#2f8a4a');for(let i=0;i<14;i++){const a=i/14*Math.PI*2;dot([r[0]+Math.cos(a)*TW*.7*z,r[1]+Math.sin(a)*TH*.7*z],2.6*z,i%2?'#FFD666':'#9fd0ff')}
    cx.save();cx.fillStyle='#FFD666';if(n){cx.shadowColor='#FFD666';cx.shadowBlur=18}cx.beginPath();cx.arc(r[0],r[1]-22*z,10*z,0,7);cx.fill();cx.restore();dot([r[0]+5*z,r[1]-25*z],9*z,n?'#123c2c':'#2f8a4a')}
  else if(ty==='dock'){const T=tileQ(b.x,b.y,f.w,f.h,4);poly(T,'#a06a3a','#6a4220');for(let i=1;i<4;i++)line(L(T[0],T[1],i/4),L(T[3],T[2],i/4),'#6a4220',1);const p=proj(b.x+f.w/2,b.y+f.h+.3,0);cx.fillStyle='#fff';cx.beginPath();cx.moveTo(p[0]-10*z,p[1]);cx.lineTo(p[0]+10*z,p[1]);cx.lineTo(p[0]+6*z,p[1]+4*z);cx.lineTo(p[0]-6*z,p[1]+4*z);cx.fill();line(p,[p[0],p[1]-16*z],'#6a4220',1.5);cx.fillStyle='#FFD666';cx.beginPath();cx.moveTo(p[0],p[1]-16*z);cx.lineTo(p[0]+9*z,p[1]-3*z);cx.lineTo(p[0],p[1]-3*z);cx.fill()}
  else if(ty==='ruins'){const k=b.clearing?Math.max(0,Math.min(1,(b.clearing-Date.now())/(6*36e5))):1;cx.globalAlpha=.4+.6*k;drawBox(sub(b,.2,.2),{w:.4,h:.4},30,'#8a8fa3','#6d7287','#5a5f73');drawBox(sub(b,1.3,1.2),{w:.4,h:.4},18,'#8a8fa3','#6d7287','#5a5f73');
    const p=proj(b.x+1,b.y+1,6);cx.fillStyle='#FF5FB0';cx.fillRect(p[0]-12*z,p[1]-6*z,24*z,10*z);cx.fillStyle='#1f4fa8';cx.fillRect(p[0]-12*z,p[1]-6*z,8*z,10*z);cx.globalAlpha=1}}
/* ---------- build 61: Zirkus Mond shows in the park (billboards, ticket booth, an airship, the Chronicle) ---------- */
function nextShow2(){try{const u=window.mqShows&&mqShows.upcoming();return u&&u.length?u[0]:null}catch(e){return null}}
const showDay=t=>new Date(t).toLocaleDateString('en-GB',{weekday:'short',day:'numeric',month:'short',timeZone:'Europe/Berlin'})+' · '+new Date(t).toLocaleTimeString('en-GB',{hour:'2-digit',minute:'2-digit',timeZone:'Europe/Berlin'});
function fitText(s,w,size,weight){cx.font=`${weight||800} ${Math.max(5,Math.round(size))}px system-ui`;if(cx.measureText(s).width<=w)return s;while(s.length>3&&cx.measureText(s+'…').width>w)s=s.slice(0,-1);return s+'…'}
function drawAd(b,f,t,ty){const z=Z(),ev=nextShow2(),n=night();
  if(ty==='showbooth'){drawBox(sub(b,.15,.15),{w:.7,h:.7},18,'#FFD666','#1f4fa8','#18408a');const T=tileQ(b.x+.05,b.y+.05,.9,.9,22);for(let i=0;i<4;i++)poly([T[i],T[(i+1)%4],proj(b.x+.5,b.y+.5,32)],i%2?'#FFD666':'#FF5FB0');const p=proj(b.x+.5,b.y+.5,10);txt('🎟',[p[0],p[1]],10);return}
  const along=f.w>=f.h,a=along?[b.x+.15,b.y+f.h/2]:[b.x+f.w/2,b.y+.15],e=along?[b.x+f.w-.15,b.y+f.h/2]:[b.x+f.w/2,b.y+f.h-.15];
  const p1=proj(a[0],a[1],0),p2=proj(e[0],e[1],0);[p1,p2].forEach(p=>line(p,[p[0],p[1]-24*z],'#5a5f73',3*z));
  const q=[proj(a[0],a[1],22),proj(e[0],e[1],22),proj(e[0],e[1],58),proj(a[0],a[1],58)];
  cx.save();if(n){cx.shadowColor='#FFD666';cx.shadowBlur=14}poly(q,'#0a1a4a','#FFD666',2.5);cx.restore();
  const mid=L(L(q[0],q[1],.5),L(q[3],q[2],.5),.5),w=Math.hypot(q[1][0]-q[0][0],q[1][1]-q[0][1])*.86;
  cx.save();cx.textAlign='center';cx.fillStyle='#FFD666';cx.fillText(fitText(ev?ev.title:'ZIRKUS MOND',w,9*z,900),mid[0],mid[1]-4*z);cx.fillStyle='#fff';cx.fillText(fitText(ev?showDay(ev.dates[0]):'Shows all year',w,7*z,700),mid[0],mid[1]+7*z);cx.restore();
  if(Math.sin(t/400)>0)dot(L(q[3],q[2],.08),2*z,'#FF5FB0')}
let airBox=null;
function drawAirship(t){airBox=null;const ev=nextShow2();if(!ev)return;const P=52000,k=(t%P)/P;if(k>.42)return;const u=k/.42,x=-260+(CW+520)*u,y=54+Math.sin(t/900)*5;
  cx.save();cx.strokeStyle='rgba(255,255,255,.7)';cx.lineWidth=1;cx.beginPath();cx.moveTo(x-46,y+4);cx.lineTo(x-74,y+6);cx.stroke();
  const label='★ '+fitText(ev.title,150,11,900)+' · '+new Date(ev.dates[0]).toLocaleDateString('en-GB',{day:'numeric',month:'short',timeZone:'Europe/Berlin'}),bw=Math.min(240,cx.measureText(label).width+18);
  cx.font='900 11px system-ui';const bx=x-74-bw;cx.fillStyle='#FFD666';cx.beginPath();cx.moveTo(bx,y-6);cx.lineTo(bx+bw,y-6);cx.lineTo(bx+bw,y+16);cx.lineTo(bx,y+16);cx.lineTo(bx+8,y+5);cx.closePath();cx.fill();
  cx.fillStyle='#0a1a4a';cx.textAlign='left';cx.fillText(label,bx+12,y+9);
  const g=cx.createLinearGradient(0,y-16,0,y+16);g.addColorStop(0,'#e6eefc');g.addColorStop(1,'#8aa6d6');cx.fillStyle=g;cx.beginPath();cx.ellipse(x,y,46,16,0,0,7);cx.fill();
  cx.fillStyle='#1f4fa8';cx.beginPath();cx.moveTo(x-40,y);cx.lineTo(x-56,y-14);cx.lineTo(x-50,y);cx.lineTo(x-56,y+14);cx.closePath();cx.fill();
  cx.fillRect(x-10,y+14,20,7);cx.fillStyle='#FFD666';cx.font='900 9px system-ui';cx.textAlign='center';cx.fillText('ZIRKUS MOND',x,y+3);cx.restore();
  airBox=[bx,y-20,x+50,y+24]}
function showAd(){const ev=nextShow2();if(!ev)return;document.querySelectorAll('.mq39-pop').forEach(x=>x.remove());const d=document.createElement('div');d.className='mq39-pop';d.setAttribute('role','dialog');
  d.innerHTML=`<div class="mq39-popbox mq39-ad">${ev.image?`<img src="${E(ev.image)}" alt="" loading="lazy">`:''}<small class="mq39-mast">NEXT AT ZIRKUS MOND</small><h3>${E(ev.title)}</h3><p>${ev.dates.slice(0,4).map(t=>E(showDay(t))).join('<br>')}</p>
    ${ev.link?`<a class="button primary" href="${E(ev.link)}" target="_blank" rel="noopener">🎟 Tickets & info</a>`:''}<button type="button" class="button quiet">Back to the park</button></div>`;
  document.body.appendChild(d);d.querySelector('button').onclick=()=>d.remove();d.onclick=e=>{if(e.target===d)d.remove()}}
window.mqMiniAd=showAd;
let ghostDraw=false;
function drawBuilding(b,t,ghostA){const f=foot(b),d=CAT()[b.type]||{},ty=b.type;
  cx.globalAlpha=ghostA||1;ghostDraw=!!ghostA;
  if(TENT[ty])drawTent(b,f,t,ty);else if(ty==='stage')drawStage(b,f,t);else if(ty==='carousel')drawCarousel(b,f,t);else if(ty==='teacups')drawTeacups(b,f,t);else if(ty==='swings')drawSwings(b,f,t);
  else if(ty==='trampoline')drawTrampo(b,f,t);else if(ty==='bumper')drawBumper(b,f,t);else if(ty==='mirrors')drawMirrors(b,f,t);else if(ty==='ghost')drawGhost(b,f,t);else if(ty==='wheel')drawWheel(b,f,t);else if(ty==='coaster')drawCoaster(b,f,t);
  else if(FOOD[ty])drawFood(b,f,t,ty);else if(ty==='gen_s'||ty==='gen_l'||ty==='solar')drawPower(b,f,t,ty);else if(ty==='speakers')drawSpeaker(b,f,t);else if(ty==='lights')drawLights(b,f,t);else if(ty==='garland')drawGarland(b,f,t);
  else if(ty==='billboard'||ty==='showbooth')drawAd(b,f,t,ty);
  else if(['bin','bench','toilets','toilet_a','kiosk','firstaid'].includes(ty))drawService(b,f,t,ty);else drawDeco(b,f,t,ty);
  cx.globalAlpha=1;ghostDraw=false;if(ghostA)return;const z=Z();
  if(b.broken){const p=proj(b.x+f.w/2,b.y+f.h/2,40);for(let k=0;k<3;k++){const s=((t/1500)+k/3)%1;cx.globalAlpha=(1-s)*.6;dot([p[0]+Math.sin(s*5+k)*8*z,p[1]-s*40*z],(5+s*8)*z,'#8a8fa3')}cx.globalAlpha=1;dot([p[0],p[1]+8*z],10*z,'#FF5C8A');txt('🔧',[p[0],p[1]+12*z],11)}
  else if((d.fun||d.food||d.wc||d.info)&&b.linked===false){const p=proj(b.x+f.w/2,b.y+f.h/2,d.fun?(TENT[ty]?TENT[ty][3]+18:60):34);dot(p,9*z,'#FF5C8A');txt('!',[p[0],p[1]+4*z],12,'#fff',900)}}
/* ---------- thumbnails of every building for the catalogue (drawn once with the same code) ---------- */
const thumbs={};
function thumb(type){if(thumbs[type])return thumbs[type];const d=CAT()[type];if(!d)return '';const S=96,c=document.createElement('canvas');c.width=c.height=S*2;const g=c.getContext('2d');g.scale(2,2);
  const save={cx,cam:Object.assign({},cam),WB,FIX};const [w,h]=d.size,span=w+h,tall={bigtop:150,coaster:100,wheel:140,tent_m:100,swings:90,carousel:70,lights:66,flag:56,stage:60}[type]||46;
  cam.rot=0;cam.z=Math.min(1,Math.min((S-8)/(span*TW/2),(S-6)/(span*TH/2+tall)));WB={x0:0,y0:0,x1:w,y1:h};cx=g;
  FIX={ox:S/2-(w-h)*TW/4*cam.z,oy:S-6-(w+h)*TH/2*cam.z};
  try{poly(tileQ(0,0,w,h,0),'rgba(63,155,92,.55)');drawBuilding({x:0,y:0,rot:0,type,linked:true,show:'clowns'},1000,1)}catch(e){}
  cx=save.cx;Object.assign(cam,save.cam);WB=save.WB;FIX=save.FIX;return thumbs[type]=c.toDataURL()}
/* ---------- visitors, staff and litter ---------- */
let agents=[],staffA=[],graph=null,gSig='';
function buildGraph(){const M=D().map,sig=JSON.stringify(M.paths)+M.b.length;if(sig===gSig&&graph)return graph;gSig=sig;
  const g=M.gate[0]+','+M.gate[1],tiles={};tiles[g]='p';Object.entries(M.paths).forEach(([k,v])=>tiles[k]=v);
  const seen={},q=[g];seen[g]=1;while(q.length){const k=q.shift(),[x,y]=k.split(',').map(Number);[[1,0],[-1,0],[0,1],[0,-1]].forEach(([a,c])=>{const n=(x+a)+','+(y+c);if(tiles[n]&&!seen[n]){seen[n]=1;q.push(n)}})}
  const reach=Object.keys(seen),doors=[];
  M.b.forEach(b=>{const d=CAT()[b.type]||{};if(!(d.fun||d.food||d.wc||d.info)||!b.linked)return;const f=foot(b);let best=null;
    for(let x=-1;x<=f.w;x++)for(let y=-1;y<=f.h;y++){const ins=x>=0&&x<f.w&&y>=0&&y<f.h,cor=(x<0||x>=f.w)&&(y<0||y>=f.h);if(ins||cor)continue;const k=(b.x+x)+','+(b.y+y);if(seen[k]){best=k;if(tiles[k]==='p')break}}
    if(best)doors.push({b,k:best,w:d.fun?3:d.food?2:1.2,kind:d.fun?'fun':d.food?'food':'wc',paved:tiles[best]==='p'})});
  return graph={tiles,reach,doors,gate:g}}
function route(from,to,pavedOnly){const G=graph,prev={},q=[from];prev[from]=from;
  while(q.length){const k=q.shift();if(k===to)break;const [x,y]=k.split(',').map(Number);for(const [a,c] of [[1,0],[-1,0],[0,1],[0,-1]]){const n=(x+a)+','+(y+c);if(G.tiles[n]&&!(n in prev)&&(!pavedOnly||G.tiles[n]==='p')){prev[n]=k;q.push(n)}}}
  if(!(to in prev))return null;const out=[];let k=to;while(k!==from){out.push(k);k=prev[k]}return out.reverse()}
const LOOK=['#FFD666','#35C7FF','#FF8FD1','#7CFF6B','#B48CFF','#FF8A5C','#fff','#5CF2C8'],SKIN=['#ffe0c0','#f1c27d','#c68642','#8d5524','#e0ac69'];
function pickDoor(a){const G=graph,ok=G.doors.filter(d=>!a.chair||d.paved);if(!ok.length)return null;const tot=ok.reduce((s,d)=>s+d.w,0);let r=Math.random()*tot;for(const d of ok){r-=d.w;if(r<=0)return d}return ok[0]}
function newAgent(){const r=Math.random(),acc=D().access?D().access.paved:0;const a={kid:r<.25,chair:r>.93,pram:r>.86&&r<=.93,c:LOOK[Math.floor(Math.random()*LOOK.length)],s:SKIN[Math.floor(Math.random()*SKIN.length)],balloon:Math.random()<.15,
  x:graph.gate.split(',').map(Number)[0]+.5,y:graph.gate.split(',').map(Number)[1]+.5,path:[],wait:0,trips:1+Math.floor(Math.random()*3),sad:0};return a}
function plan(a,to){const from=Math.floor(a.x)+','+Math.floor(a.y),p=route(from,to,a.chair||a.pram);if(!p){a.sad=3;a.path=[];return false}a.path=p.map(k=>{const [x,y]=k.split(',').map(Number);return [x+.25+Math.random()*.5,y+.25+Math.random()*.5]});return true}
function stepAgents(dt){const d=D();if(!d||!graph||graph.reach.length<2){agents=[];return}
  const want=Math.max(0,Math.min(48,Math.round((d.vis||0)/3)));
  if(agents.length<want&&Math.random()<dt*2)agents.push(newAgent());
  agents.forEach(a=>{if(a.wait>0){a.wait-=dt;if(a.wait<=0){a.inside=false;a.target=null}return}if(a.sad>0){a.sad-=dt;if(a.sad<=0){a.leave=true;plan(a,graph.gate)}return}
    if(!a.path.length){if(a.leave){a.gone=true;return}if(a.target){a.wait=a.target.kind==='fun'?6+Math.random()*10:2+Math.random()*3;a.inside=a.target.kind!=='food';if(a.target.kind==='fun')a.trips--;return}
      if(a.trips<=0||agents.length>want+3){a.leave=true;plan(a,graph.gate);return}const t=pickDoor(a);if(!t){a.sad=3;return}a.target=t;if(!plan(a,t.k)){a.target=null}return}
    const [tx,ty]=a.path[0],dx=tx-a.x,dy=ty-a.y,l=Math.hypot(dx,dy),sp=(a.kid?1.1:.8)*dt;if(l<sp){a.x=tx;a.y=ty;a.path.shift()}else{a.x+=dx/l*sp;a.y+=dy/l*sp}});
  agents=agents.filter(a=>!a.gone);
  const st=d.staff||{},wantS=[].concat(...['cleaner','clown','mechanic'].map(k=>Array(Math.min(8,st[k]||0)).fill(k)));
  if(staffA.map(s=>s.k).join()!==wantS.join())staffA=wantS.map(k=>({k,x:graph.gate.split(',').map(Number)[0]+.5,y:graph.gate.split(',').map(Number)[1]+.5,path:[],wait:0}));
  staffA.forEach(s=>{if(s.wait>0){s.wait-=dt;return}if(!s.path.length){let to;const br=s.k==='mechanic'&&graph.doors.find(x=>x.b.broken);to=br?br.k:graph.reach[Math.floor(Math.random()*graph.reach.length)];
      const p=route(Math.floor(s.x)+','+Math.floor(s.y),to,false);s.path=(p||[]).map(k=>{const [x,y]=k.split(',').map(Number);return [x+.3+Math.random()*.4,y+.3+Math.random()*.4]});s.wait=br?4:1+Math.random()*3;return}
    const [tx,ty]=s.path[0],dx=tx-s.x,dy=ty-s.y,l=Math.hypot(dx,dy),sp=.6*dt;if(l<sp){s.x=tx;s.y=ty;s.path.shift()}else{s.x+=dx/l*sp;s.y+=dy/l*sp}})}
function drawPerson(a,t){const p=proj(a.x,a.y,0),z=Math.max(Z(),.9),k=a.kid?.75:1,bob=Math.abs(Math.sin(t/160+a.x*7))*1.2*z;
  if(a.chair){ell([p[0],p[1]-3*z],4*z,4*z,null,'#333');cx.fillStyle=a.c;cx.fillRect(p[0]-3*z,p[1]-11*z,6*z,6*z);dot([p[0],p[1]-14*z],2.8*z,a.s);return}
  if(a.pram){cx.fillStyle='#1f4fa8';cx.fillRect(p[0]+4*z,p[1]-7*z,6*z,4*z);dot([p[0]+5*z,p[1]-2*z],1.2*z,'#222');dot([p[0]+9*z,p[1]-2*z],1.2*z,'#222')}
  cx.fillStyle=a.c;cx.fillRect(p[0]-2.6*z*k,p[1]-(11*k)*z-bob,5.2*z*k,8*z*k);dot([p[0],p[1]-(14*k)*z-bob],2.8*z*k,a.s);
  if(a.balloon){line([p[0]+2*z,p[1]-10*z],[p[0]+5*z,p[1]-28*z],'#fff',.7);dot([p[0]+5*z,p[1]-31*z],3.6*z,['#FF5C8A','#FFD666','#35C7FF'][Math.floor(a.x*3)%3])}
  if(a.sad>0)txt('☹',[p[0],p[1]-22*z],10,'#FF8FB0')}
function drawStaff(s,t){const p=proj(s.x,s.y,0),z=Math.max(Z(),.9);const col={cleaner:'#2f8a4a',clown:'#FF5C8A',mechanic:'#FF8A1F'}[s.k];cx.fillStyle=col;cx.fillRect(p[0]-3*z,p[1]-11*z,6*z,8*z);
  dot([p[0],p[1]-14*z],2.9*z,s.k==='clown'?'#fff':'#f1c27d');
  if(s.k==='clown'){dot([p[0],p[1]-13.6*z],1.2*z,'#FF3B5C');cx.fillStyle='#FFD666';cx.beginPath();cx.moveTo(p[0]-3*z,p[1]-16*z);cx.lineTo(p[0],p[1]-23*z);cx.lineTo(p[0]+3*z,p[1]-16*z);cx.fill()}
  if(s.k==='cleaner'){const a=Math.sin(t/200)*3*z;line([p[0]+3*z,p[1]-9*z],[p[0]+6*z+a,p[1]],'#a06a3a',1.4)}
  if(s.k==='mechanic')txt('🔧',[p[0]+6*z,p[1]-8*z],7)}
function hash(x,y){let h=(x*374761393+y*668265263)|0;h=(h^(h>>>13))*1274126177|0;return ((h^(h>>>16))>>>0)/4294967296}
/* ---------- one frame ---------- */
let lastT=0,paint1=[];
function draw(t){if(!cv||!D())return;const dt=Math.min(.06,(t-(lastT||t))/1000);lastT=t;const n=night(),M=D().map;
  sky(t);const O=occ();buildGraph();
  for(let x=WB.x0;x<WB.x1;x++)for(let y=WB.y0;y<WB.y1;y++){const q=tileQ(x,y,1,1,0),own=owned(x,y),lot=lotAt(x,y);
    if(!own&&!lot){if(y===WB.y1-1){poly(q,n?'#123a8a':'#2f86d6');cx.strokeStyle='rgba(255,255,255,.35)';cx.lineWidth=1;const m=L(q[0],q[2],.5);cx.beginPath();cx.moveTo(m[0]-8*Z(),m[1]+Math.sin(t/400+x)*2);cx.quadraticCurveTo(m[0],m[1]-3*Z(),m[0]+8*Z(),m[1]+Math.sin(t/400+x)*2);cx.stroke()}continue}
    const o=O[x+','+y],g=(x+y)%2?(n?'#123c2c':'#3f9b5c'):(n?'#164a35':'#48a865');
    if(!own){poly(q,(x+y)%2?(n?'#0e2620':'#5b7d63'):(n?'#10291f':'#638a6b'),n?'rgba(255,255,255,.05)':'rgba(0,0,0,.06)');continue}
    if(o==='path'||o==='gate'){const pv=M.paths[x+','+y]!=='g';poly(q,pv?(n?'#8f86b8':'#cfd3dc'):(n?'#8a7550':'#d8c49a'),n?'rgba(53,199,255,.15)':'rgba(0,0,0,.12)');
      if(!pv)for(let i=0;i<4;i++){const p=proj(x+.2+hash(x,y+i)*.6,y+.2+hash(y,x+i)*.6,0);dot(p,1*Z(),'rgba(90,70,40,.5)')}else{const m1=L(q[0],q[1],.5),m2=L(q[3],q[2],.5);line(m1,m2,'rgba(0,0,0,.06)',1)}
      const dirt=(D().dirt||0)/100;if(hash(x*3,y*7)<dirt*.8)for(let i=0;i<1+Math.floor(dirt*3);i++){const p=proj(x+.2+hash(x+i,y)*.6,y+.2+hash(y+i,x)*.6,0);dot(p,1.6*Z(),['#fff','#FFD666','#FF5C8A','#8a6a3a'][i%4])}}
    else poly(q,g,n?'rgba(53,199,255,.12)':'rgba(0,0,0,.08)')}
  poly(tileQ(0,0,M.w,M.h,0),null,n?'rgba(53,199,255,.55)':'rgba(31,79,168,.6)',2);
  (M.lots||[]).forEach(l=>{if(l.owned){poly(tileQ(l.x,l.y,l.w,l.h,0),null,n?'rgba(53,199,255,.35)':'rgba(31,79,168,.35)',1.5);return}
    cx.setLineDash([5,4]);poly(tileQ(l.x,l.y,l.w,l.h,0),null,l.open?'#FFD666':'rgba(255,255,255,.25)',1.5);cx.setLineDash([]);
    if(!l.open||VV)return;const p=proj(l.x+l.w/2,l.y+l.h/2,0),z=Z();cx.fillStyle='#8a5a2b';cx.fillRect(p[0]-1.5*z,p[1]-26*z,3*z,26*z);cx.fillStyle='#FFD666';cx.fillRect(p[0]-28*z,p[1]-40*z,56*z,18*z);
    txt((D().rating||0)>=l.need?fmt(l.cost)+' MM':'★'+l.need,[p[0],p[1]-27.5*z],9,'#0a1a4a',900)});
  {const [gx,gy]=M.gate,a=proj(gx,gy,0),b=proj(gx,gy+1,0),a2=proj(gx,gy,34),b2=proj(gx,gy+1,34),z=Z();cx.strokeStyle='#FFD666';cx.lineWidth=4*z;cx.beginPath();cx.moveTo(a[0],a[1]);cx.lineTo(a2[0],a2[1]);cx.quadraticCurveTo((a2[0]+b2[0])/2,(a2[1]+b2[1])/2-18*z,b2[0],b2[1]);cx.lineTo(b[0],b[1]);cx.stroke();
   txt('ENTRANCE',[(a2[0]+b2[0])/2,(a2[1]+b2[1])/2-22*z],9,'#FFD666',900);if(!VV)txt('🎟 '+D().price+' MM',[(a2[0]+b2[0])/2,(a2[1]+b2[1])/2-10*z],8,'#fff',800)}
  paint1.forEach(k=>{const [x,y]=k.split(',').map(Number);poly(tileQ(x,y,1,1,0),mode==='erase'?'rgba(255,92,138,.45)':pathKind==='p'?'rgba(207,211,220,.7)':'rgba(216,196,154,.7)')});
  if(sel&&mode!=='place')poly(tileQ(sel[0],sel[1],1,1,0),null,'#fff',2);
  stepAgents(dt);
  const items=M.b.map(b=>{const f=foot(b),[u,v]=rotP(b.x+f.w/2,b.y+f.h/2);return {b,d:u+v}});
  agents.forEach(a=>{if(a.inside)return;const [u,v]=rotP(a.x,a.y);items.push({a,d:u+v})});staffA.forEach(s=>{const [u,v]=rotP(s.x,s.y);items.push({s,d:u+v})});
  if(ghost){const f=foot(ghost),[u,v]=rotP(ghost.x+f.w/2,ghost.y+f.h/2);items.push({g:ghost,d:u+v+.01})}
  items.sort((a,b)=>a.d-b.d).forEach(it=>{if(it.b)drawBuilding(it.b,t);else if(it.a)drawPerson(it.a,t);else if(it.s)drawStaff(it.s,t);
    else{const g=it.g,f=foot(g),ok=ghostOk();poly(tileQ(g.x,g.y,f.w,f.h,0),ok?'rgba(124,255,107,.35)':'rgba(255,92,138,.45)',ok?'#7CFF6B':'#FF5C8A',2);drawBuilding(Object.assign({linked:true},g),t,.6)}});
  if(n){cx.fillStyle='rgba(10,20,80,.12)';cx.fillRect(0,0,CW,CH)}
  drawAirship(t);
  if((D().power||{}).ratio<1&&!VV){cx.fillStyle='rgba(255,92,138,.85)';cx.font='800 11px system-ui';cx.textAlign='left';cx.fillText('⚡ Not enough power',10,CH-10)}}
function loop(t){raf=0;if(currentView!=='mini'||tab!=='park'||!cv||!document.body.contains(cv))return;try{draw(t)}catch(e){console.warn(e)}raf=requestAnimationFrame(loop)}
function ghostOk(){if(!ghost)return false;const f=foot(ghost),O=occ(),d=CAT()[ghost.type];for(let x=0;x<f.w;x++)for(let y=0;y<f.h;y++){const X=ghost.x+x,Y=ghost.y+y,o=owned(X,Y);if(!o||O[X+','+Y]||(d.lot&&o!==d.lot))return false}return true}
/* touch: one finger pans (or paints paths), two fingers zoom; a tap picks a tile */
function hook(){const ptr=new Map();let start=null,moved=false,pinch=null;
  const loc=e=>{const r=cv.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top]};
  cv.addEventListener('pointerdown',e=>{e.preventDefault();try{cv.setPointerCapture(e.pointerId)}catch(x){}ptr.set(e.pointerId,loc(e));
    if(ptr.size===1){start={p:loc(e),px:cam.px,py:cam.py};moved=false;if(mode==='paths'||mode==='erase'){paint1=[];addPaint(loc(e))}if(mode==='place'&&ghost)dragGhost(loc(e))}
    if(ptr.size===2){const [a,b]=[...ptr.values()];pinch={d:Math.hypot(a[0]-b[0],a[1]-b[1])||1,z:cam.z,m:[(a[0]+b[0])/2,(a[1]+b[1])/2],px:cam.px,py:cam.py};paint1=[]}});
  cv.addEventListener('pointermove',e=>{if(!ptr.has(e.pointerId))return;ptr.set(e.pointerId,loc(e));
    if(ptr.size===2&&pinch){const [a,b]=[...ptr.values()],d=Math.hypot(a[0]-b[0],a[1]-b[1]),m=[(a[0]+b[0])/2,(a[1]+b[1])/2];cam.z=Math.max(.3,Math.min(2.6,pinch.z*d/pinch.d));cam.px=pinch.px+m[0]-pinch.m[0];cam.py=pinch.py+m[1]-pinch.m[1];moved=true;return}
    if(ptr.size===1&&start){const p=loc(e);if(Math.hypot(p[0]-start.p[0],p[1]-start.p[1])>6)moved=true;
      if(mode==='paths'||mode==='erase')addPaint(p);else if(mode==='place'&&ghost)dragGhost(p);else if(moved){cam.px=start.px+p[0]-start.p[0];cam.py=start.py+p[1]-start.p[1]}}});
  const up=e=>{if(!ptr.has(e.pointerId))return;ptr.delete(e.pointerId);if(ptr.size)return;pinch=null;
    if((mode==='paths'||mode==='erase')&&paint1.length){const tiles=paint1.map(k=>k.split(',').map(Number));paint1=[];call('miniPath',{tiles,kind:mode==='erase'?'erase':pathKind==='p'?'paved':'gravel'});start=null;return}
    if(!moved&&start&&airBox&&start.p[0]>=airBox[0]&&start.p[0]<=airBox[2]&&start.p[1]>=airBox[1]&&start.p[1]<=airBox[3]&&mode!=='place'){showAd();start=null;return}
    if(!moved&&start){const [x,y]=tileAt(start.p[0],start.p[1]);if(owned(x,y)||lotAt(x,y))tap(x,y)}start=null};
  cv.addEventListener('pointerup',up);cv.addEventListener('pointercancel',up);
  cv.addEventListener('wheel',e=>{e.preventDefault();cam.z=Math.max(.3,Math.min(2.6,cam.z*(e.deltaY<0?1.1:.9)))},{passive:false})}
function addPaint(p){if(VV)return;const [x,y]=tileAt(p[0],p[1]);if(!owned(x,y))return;const k=x+','+y;if(!paint1.includes(k))paint1.push(k)}
function dragGhost(p){const [x,y]=tileAt(p[0],p[1]);if(!owned(x,y))return;const f=foot(ghost),nx=x-Math.floor((f.w-1)/2),ny=y-Math.floor((f.h-1)/2);if(nx!==ghost.x||ny!==ghost.y){ghost.x=nx;ghost.y=ny;over()}}
function tap(x,y){if(mode==='place'&&ghost){const f=foot(ghost);ghost.x=x-Math.floor((f.w-1)/2);ghost.y=y-Math.floor((f.h-1)/2);over();return}if(mode!=='view'){mode='view';markTools()}sel=[x,y];sheet()}
function markTools(){document.querySelectorAll('.mq39 [data-mode]').forEach(x=>x.classList.toggle('on',x.dataset.mode===mode&&(mode!=='paths'||x.dataset.kind===pathKind)))}
/* ---------- the panel under the park ---------- */
function bstatus(o,d){if(o.broken)return '<span class="mq39-warn">🔧 Broken down: '+(V.staff.mechanic?'a mechanic is on the way':'repair in about 3 hours (a mechanic is faster)')+'</span>';
  if((d.fun||d.food||d.wc||d.info)&&!o.linked)return '<span class="mq39-warn">! Not connected: lay a path from the entrance to it</span>';
  if(d.kw&&V.power.ratio<1)return '<span class="mq39-warn">⚡ Not enough power: it runs at '+Math.round(V.power.ratio*100)+'%</span>';return '<span class="mq39-okk">✓ Working</span>'}
/* the bar on top of the map while placing (build 59: it used to be under the map, out of sight on phones) */
function over(){const el=document.querySelector('.mq39-over');if(!el)return;const C=CAT();
  if(mode==='place'&&ghost){const d=C[ghost.type],ok=ghostOk();
    el.innerHTML=`<div class="mq39-ptop">${ok?`Slide or tap to move the <b>${E(d.name.toLowerCase())}</b>, then press ✓`:'<b>It does not fit here.</b> Slide it to free land'}</div>
     ${d.show?`<div class="mq39-pstyles">${Object.entries(V.cfg.styles).map(([k,n])=>`<button type="button" data-style="${k}" class="${(ghost.show||'clowns')===k?'on':''}">${E(n)}</button>`).join('')}</div>`:''}
     <div class="mq39-pbar"><button type="button" class="ok" data-ok ${ok&&V.mm>=d.cost?'':'disabled'}>✓ Build · ${fmt(d.cost)} MM</button><button type="button" data-turn aria-label="Turn">⟳</button><button type="button" data-cancel aria-label="Cancel">✕</button></div>`;
    el.className='mq39-over on';
    el.querySelectorAll('[data-style]').forEach(b=>b.onclick=()=>{ghost.show=b.dataset.style;over()});
    el.querySelector('[data-ok]').onclick=()=>{const g=ghost;ghost=null;mode='view';sel=null;over();call('miniBuild',{type:g.type,x:g.x,y:g.y,rot:g.rot,show:g.show}).then(r=>{if(r&&r.ok===false&&currentView==='mini'){ghost=g;mode='place';paint()}else if(r&&r.ok)toast(ICON[g.type]+' '+d.name+' built!')})};
    el.querySelector('[data-turn]').onclick=()=>{ghost.rot=(ghost.rot+1)%4;over()};el.querySelector('[data-cancel]').onclick=()=>{ghost=null;mode='view';over();sheet()};return}
  if((mode==='paths'||mode==='erase')&&!VV){el.className='mq39-over on';el.innerHTML=`<div class="mq39-ptop">${mode==='erase'?'Slide over paths to remove them':`Slide your finger to lay a <b>${pathKind==='p'?'paved':'gravel'}</b> path`}</div><div class="mq39-pbar"><button type="button" class="ok" data-done>✓ Done</button></div>`;
    el.querySelector('[data-done]').onclick=()=>{mode='view';markTools();over();sheet()};return}
  el.className='mq39-over';el.innerHTML=''}
function freeSpot(type){const keep=ghost;const d=CAT()[type],M=D().map,cx0=M.w/2,cy0=M.h/2,cand=[];
  for(let x=-12;x<24;x++)for(let y=-12;y<24;y++)if(owned(x,y))cand.push([x,y,Math.hypot(x+d.size[0]/2-cx0,y+d.size[1]/2-cy0)]);cand.sort((a,b)=>a[2]-b[2]);
  for(const [x,y] of cand){ghost={type,x,y,rot:0};if(ghostOk()){ghost=keep;return [x,y]}}ghost=keep;return [Math.floor(cx0)-1,Math.floor(cy0)-1]}
function sheet(){over();const el=document.querySelector('.mq39-sheet');if(!el||!V)return;const C=CAT();
  if(VV){if(!sel){el.innerHTML='<p class="mq39-hint">Tap something to see what it is. Pinch to zoom, ⟳ turns the view.</p>';return}const o=occ()[sel[0]+','+sel[1]];el.innerHTML=o&&typeof o==='object'?`<div class="mq39-item"><b>${ICON[o.type]||''} ${E(C[o.type].name)}</b><small>${E(C[o.type].about)}</small></div>`:'';return}
  if(mode==='paths'||mode==='erase'){const P=V.cfg.paths;el.innerHTML=`<p class="mq39-hint">${mode==='erase'?'Slide your finger over paths to remove them.':`Slide your finger to lay <b>${E(P[pathKind==='p'?'paved':'gravel'].name.toLowerCase())}</b> (${P[pathKind==='p'?'paved':'gravel'].cost} MM a tile). ${E(P[pathKind==='p'?'paved':'gravel'].about)} Paint over gravel to pave it.`} Two fingers move the map.</p>`;return}
  if(mode==='place'&&ghost){const d=C[ghost.type];el.innerHTML=`<div class="mq39-item"><b>${ICON[ghost.type]||''} ${E(d.name)}</b><small>${E(d.about)}</small></div>`;over();return}
  if(!sel){el.innerHTML=V.tips.length?`<div class="mq39-item"><b>💡 What your park needs</b><ul class="mq39-tips">${V.tips.map(x=>`<li>${E(x)}</li>`).join('')}</ul></div>`:'<p class="mq39-hint">Everything is running. Tap a tile to see or build. Pinch to zoom, ⟳ turns the view.</p>';return}
  const O=occ(),o=O[sel[0]+','+sel[1]];
  if(!owned(sel[0],sel[1])){const l=lotAt(sel[0],sel[1]);if(!l){el.innerHTML='';return}
    el.innerHTML=`<div class="mq39-item"><b>🏞 ${E(l.name)}</b><small>${l.w}×${l.h} tiles of land.${l.canal?' By the canal: the water makes the park prettier.':''}</small><div class="mq39-act">${l.open?(V.rating<l.need?`<button type="button" disabled>Needs a ${l.need}★ park</button>`:`<button type="button" class="on" data-lot="${l.id}" ${V.mm<l.cost?'disabled':''}>Buy for ${fmt(l.cost)} MM</button>`):'<button type="button" disabled>Buy the land next to it first</button>'}</div></div>`;
    const bl=el.querySelector('[data-lot]');if(bl)bl.onclick=()=>{if(confirm('Buy '+l.name+' for '+l.cost+' MM?')){sel=null;call('miniBuyLot',{lot:l.id})}};return}
  if(o&&typeof o==='object'){const d=C[o.type];
    if(d.ad){const ev=nextShow2();el.innerHTML=`<div class="mq39-item"><b>${ICON[o.type]||'🎪'} ${E(d.name)}</b><small>${E(d.about)}</small>${ev?`<div class="mq39-hint">Next: <b>${E(ev.title)}</b> · ${E(showDay(ev.dates[0]))}</div><div class="mq39-act"><button type="button" class="on" data-ad>🎪 See the show</button><button type="button" data-demo>Remove (+${fmt(Math.floor(d.cost*V.cfg.refund))} MM)</button></div>`:`<div class="mq39-act"><button type="button" data-demo>Remove (+${fmt(Math.floor(d.cost*V.cfg.refund))} MM)</button></div>`}</div>`;
      const ad=el.querySelector('[data-ad]');if(ad)ad.onclick=showAd;const dm=el.querySelector('[data-demo]');if(dm)dm.onclick=()=>{if(confirm('Remove the '+d.name+'?')){sel=null;call('miniDemolish',{id:o.id})}};return}
    if(o.type==='ruins'){el.innerHTML=`<div class="mq39-item"><b>🏚 ${E(d.name)}</b><small>${E(d.about)} Clear them: who knows what you will find.</small><div class="mq39-act">${o.clearing?`<button type="button" disabled>Clearing… ready in ${inT(o.clearing-Date.now())}</button>`:`<button type="button" class="on" data-clear>Clear the ruins (${V.cfg.ruinsHours} hours)</button>`}</div></div>`;const c=el.querySelector('[data-clear]');if(c)c.onclick=()=>call('miniClear',{id:o.id});return}
    const info=[d.fun?`🎉 Fun ${d.fun} · 👥 ${d.cap}/h`:'',d.food?`👥 Serves ${d.cap}/h`:'',d.wc?`🚻 ${d.wc} visitors/h`:'',d.kw?`⚡ Needs ${d.kw} kW`:'',d.make?`⚡ Makes ${d.make} kW${d.solar?' in daylight':''}`:'',d.upkeep?`💸 ${d.upkeep} MM/h`:'',d.beauty?`🌼 Beauty +${d.beauty}${d.night?` (+${d.night} at night)`:''}`:'',d.acc===true?'♿ Step-free':d.acc===false?'Not for wheelchairs':''].filter(Boolean).join(' · ');
    el.innerHTML=`<div class="mq39-item"><b>${ICON[o.type]||''} ${E(d.name)}</b><small>${E(d.about)}</small><div class="mq39-info">${info}</div><div>${bstatus(o,d)}</div>
      ${d.show?`<div class="mq39-hint">${E(V.cfg.styles[o.show]||'')} · ${nextShow()?'next show in '+nextShow()+' min':'<b>show on now!</b>'}</div><div class="mq39-styles">${Object.entries(V.cfg.styles).map(([k,n])=>`<button type="button" data-show="${k}" class="${o.show===k?'on':''}">${E(n)}</button>`).join('')}</div>`:''}
      ${d.hidden?'':`<div class="mq39-act"><button type="button" data-demo>Remove (+${fmt(Math.floor(d.cost*V.cfg.refund))} MM)</button></div>`}</div>`;
    el.querySelectorAll('[data-show]').forEach(b=>b.onclick=()=>call('miniShow',{id:o.id,show:b.dataset.show}));
    const dm=el.querySelector('[data-demo]');if(dm)dm.onclick=()=>{if(confirm('Remove the '+d.name+'?')){sel=null;call('miniDemolish',{id:o.id})}};return}
  if(o==='gate'){el.innerHTML='<p class="mq39-hint">The entrance. Every path starts here. Change the ticket price with − and + at the top.</p>';return}
  if(o==='path'){const g=V.map.paths[sel[0]+','+sel[1]]==='g';el.innerHTML=`<p class="mq39-hint">${g?'A gravel path: hard for wheelchairs and prams. Use “Paved” to pave it.':'A paved path: everyone gets around.'} Use Erase to remove it.</p>`;return}
  el.innerHTML=`<div class="mq39-item"><b>Free land</b><small>Open 🔨 Build and pick something: it will appear here.</small><div class="mq39-act"><button type="button" class="on" data-gobuild>🔨 Build here</button></div></div>`;
  el.querySelector('[data-gobuild]').onclick=()=>{pending=sel.slice();tab='build';paint()}}
/* ---------- the other tabs ---------- */
function buildTab(){const C=CAT();return `<p class="mq39-hint">Pick something, then tap where it goes. Buildings that visitors use need a path to the entrance.</p>${V.cfg.cats.map(c=>`<h4 class="mq39-cat">${E(c)}</h4><div class="mq39-grid">${Object.entries(C).filter(([k,d])=>!d.hidden&&d.cat===c).map(([k,d])=>{const poor=V.mm<d.cost,need=d.need&&V.rating<d.need,lot=d.lot&&!(V.map.own||[]).includes(d.lot);
  const facts=[d.fun?'🎉 '+d.fun:'',d.cap&&!d.food?'👥 '+d.cap+'/h':'',d.food?'🍽 '+d.cap+'/h':'',d.wc?'🚻 '+d.wc+'/h':'',d.make?'⚡ +'+d.make+' kW':'',d.kw?'⚡ '+d.kw+' kW':'',d.beauty?'🌼 +'+d.beauty:'',d.acc===true?'♿':''].filter(Boolean).join(' ');
  return `<button type="button" class="mq39-bcard" data-pick="${k}" ${poor||need||lot?'disabled':''}><img src="${thumb(k)}" alt=""><b>${E(d.name)}</b><small>${fmt(d.cost)} MM${d.upkeep?' · '+d.upkeep+'/h':''}</small><small class="mq39-facts">${facts}</small>${need?`<em>Needs ${d.need}★</em>`:lot?'<em>Canal plot</em>':poor?'<em>Not enough MM</em>':''}</button>`}).join('')}</div>`).join('')}`}
function staffTab(){const S=V.cfg.staff;return `<p class="mq39-hint">Staff are paid by the hour while the park is open. Wages now: <b>${V.wages} MM/h</b>.</p><div class="mq39-list">${Object.entries(S).map(([k,s])=>{const n=V.staff[k]||0;
  return `<div class="mq39-card"><div class="mq39-top"><b>${{cleaner:'🧹',mechanic:'🔧',clown:'🤡'}[k]} ${E(s.name)}</b></div><div class="mq39-sub">${E(s.about)} · ${s.wage} MM/h each</div>
   <div class="mq39-price"><button type="button" data-staff="${k}" data-d="-1" ${n<=0?'disabled':''} aria-label="Fewer">−</button><b>${n}</b><button type="button" data-staff="${k}" data-d="1" ${n>=s.max?'disabled':''} aria-label="More">+</button></div></div>`}).join('')}</div>
  <p class="mq39-hint">${V.dirt>30?`🧹 Litter: <b>${V.dirt}%</b>. More cleaners and bins help.`:`🧹 Litter: <b>${V.dirt}%</b>.`} ${V.map.b.some(b=>b.broken)?'🔧 '+V.map.b.filter(b=>b.broken).length+' broken.':''}</p>`}
const FN={fun:['🎉','Fun'],food:['🍿','Food & drink'],toilets:['🚻','Toilets'],clean:['🧹','Clean'],beauty:['🌼','Beauty'],access:['♿','Accessible'],value:['🎟','Good value']};
function statsTab(){const f=V.f,A=V.access,mx=Math.max(1,...V.hours.map(h=>Math.max(h.inc,h.cost)));
  return `<div class="mq39-item"><b>${starsTxt(V.rating)} ${V.rating.toFixed(1)} park rating</b><small>It moves slowly towards ${V.target.toFixed(1)}★, what the visitors feel right now. A better rating brings more people.</small>
   <div class="mq39-bars">${Object.keys(FN).map(k=>`<div class="mq39-bar"><span>${FN[k][0]} ${FN[k][1]}</span><i><u style="width:${Math.round(f[k]*100)}%;background:${f[k]>=.7?'#7CFF6B':f[k]>=.4?'#FFD666':'#FF5C8A'}"></u></i><b>${Math.round(f[k]*100)}</b></div>`).join('')}</div></div>
   <div class="mq39-item"><b>♿ Accessibility</b><ul class="mq39-checks"><li class="${A.paved>=.8?'ok':''}">Paved paths: ${Math.round(A.paved*100)}%</li><li class="${A.wca?'ok':''}">Accessible toilet</li><li class="${A.rest>=.7?'ok':''}">Benches to rest</li><li class="${A.step>=.6?'ok':''}">Step-free attractions: ${Math.round(A.step*100)}%</li><li class="${A.info?'ok':''}">Info kiosk or first aid</li></ul></div>
   <div class="mq39-item"><b>👥 Visitors</b><small>Now about <b>${V.vis}</b> an hour (room for ${V.cap}). Last 24 hours: <b>${fmt(V.day.v)}</b> visitors, <b class="mq39-okk">+${fmt(V.day.inc)}</b> / <b class="mq39-warn">−${fmt(V.day.cost)}</b> MM. ${V.flyers?`Your real flyers bring +${V.flyers}% people.`:'Real flyers you drop in MondQuest bring more people.'}${V.ads?` Show billboards: +${V.ads}%.`:''}</small>
    <div class="mq39-chart">${V.hours.slice(-24).map(h=>`<span title="${new Date(h.h*36e5).getHours()}:00"><i style="height:${Math.round(h.inc/mx*100)}%"></i><u style="height:${Math.round(h.cost/mx*100)}%"></u></span>`).join('')}</div><small>Money in (yellow) and out (pink), hour by hour.</small></div>
   <div class="mq39-item"><b>⚡ Power</b><small>${fmt(V.power.make)} of ${V.power.need} kW${V.power.ratio<1?' — <span class="mq39-warn">not enough!</span>':''} · Upkeep ${V.upkeep} MM/h · Fair ticket about ${Math.round(V.fair)} MM</small></div>
   <h3 class="mq39-h">What visitors say</h3>${V.reviews.length?V.reviews.map(r=>`<blockquote class="mq39-rev ${r.good?'good':'bad'}">“${E(r.t)}”<cite>${'★'.repeat(r.s)}${'☆'.repeat(5-r.s)} ${E(r.by)}</cite></blockquote>`).join(''):'<p class="mq39-hint">No reviews yet: open the gates!</p>'}`}
function parksTab(){if(!tops){mqPost({action:'parkTop',player:{code:state.user.code,name:state.user.name}}).then(r=>{tops=r&&r.ok?r.parks:[];if(tab==='parks')paint()}).catch(()=>{tops=[]});return '<p class="mq39-hint">Looking for parks…</p>'}
  return `<p class="mq39-hint">The best parks of all players. Visit one for ideas.</p><div class="mq39-list">${tops.map((p,i)=>`<div class="mq39-card${p.me?' on':''}"><div class="mq39-top"><b>${i+1}. ${E(p.name)}${p.me?' (you)':''}</b></div><div class="mq39-sub"><span class="mq39-st">${starsTxt(p.rating)}</span> ${p.rating} · ${p.things} things</div>${p.me?'':`<div class="mq39-act"><button type="button" data-visit="${E(p.pid)}">👀 Visit</button></div>`}</div>`).join('')||'<p class="mq39-hint">No parks yet.</p>'}</div>`}
async function visit(pid){try{const r=await mqPost({action:'parkVisit',pid,player:{code:state.user.code,name:state.user.name}});if(!r||!r.ok)throw Error(r&&r.error||'');VV=r;tab='park';sel=null;fitSig=null;agents=[];staffA=[];gSig='';paint()}catch(e){toast(e.message||'Could not open that park.')}}
/* ---------- the screen ---------- */
function bar(){const b=document.querySelector('.mq39');if(b)b.classList.toggle('busy',busy)}
function paint(){if(currentView!=='mini')return;
  if(!V){shell(`<section class="mq39"><h2 class="mq39-title">Mond Mini Land</h2><p class="mq39-hint">Opening the gates…</p></section>`);return}
  const d=D(),T=[['park','🎪','Park'],['build','🔨','Build'],['staff','👷','Staff'],['stats','📊','Rating'],['parks','🌍','Parks']];
  shell(`<section class="mq39${busy?' busy':''}">${VV?`<div class="mq39-visit"><span>👀 Visiting <b>${E(VV.name||'a Lunito')}</b>’s park · <span class="mq39-st">${starsTxt(VV.rating)}</span></span><button type="button" data-back>Back to mine</button></div>`:''}
   <h2 class="mq39-title">Mond Mini Land</h2>
   ${VV?'':`<div class="mq39-stats"><button type="button" class="mq39-mm" data-bank title="Micro Mondis: tap to get more">💰 <b>${fmt(V.mm)}</b> MM <i>＋</i></button><span title="Park rating" class="mq39-st">${starsTxt(V.rating)} <b>${V.rating.toFixed(1)}</b></span><span title="Visitors per hour">👥 <b>${V.vis}</b>/h</span>
     <span class="mq39-ticket" title="Ticket for everything"><button type="button" data-price="-1" aria-label="Cheaper ticket">−</button>🎟 <b>${V.price}</b><button type="button" data-price="1" aria-label="Dearer ticket">+</button></span></div>
   ${V.mm<0?'<p class="mq39-warn mq39-box">You are short of Micro Mondis: you can’t build until tickets bring money in. The park stays open.</p>':''}`}
   <nav class="mq39-tabs mq39-t5" role="tablist">${T.map(([k,i,l])=>`<button type="button" role="tab" aria-selected="${tab===k}" class="${tab===k?'on':''}" data-tab="${k}" ${VV&&k!=='park'?'disabled':''}><span>${i}</span>${l}</button>`).join('')}</nav>
   <div class="mq39-body">${tab==='park'?`<div class="mq39-tools">${VV?'':`<button type="button" data-mode="view">👆 Look</button><button type="button" data-mode="paths" data-kind="p">▦ Paved</button><button type="button" data-mode="paths" data-kind="g">⋯ Gravel</button><button type="button" data-mode="erase">Erase</button>`}<button type="button" data-rot aria-label="Turn the view">⟳</button><button type="button" data-z="1" aria-label="Zoom in">＋</button><button type="button" data-z="-1" aria-label="Zoom out">－</button></div>
     <div class="mq39-wrap"><canvas class="mq39-park" aria-label="${VV?'A visited park':'Your circus park'}"></canvas><div class="mq39-over"></div></div><div class="mq39-sheet"></div>`:{build:buildTab,staff:staffTab,stats:statsTab,parks:parksTab}[tab]()}</div></section>`);
  const root=document.querySelector('.mq39');if(!root)return;
  root.querySelectorAll('[data-tab]').forEach(b=>b.onclick=()=>{tab=b.dataset.tab;mode='view';ghost=null;if(tab==='parks')tops=null;paint()});
  const bk=root.querySelector('[data-back]');if(bk)bk.onclick=()=>{VV=null;sel=null;fitSig=null;agents=[];staffA=[];gSig='';paint()};
  if(tab==='park'){cv=root.querySelector('.mq39-park');const r=cv.getBoundingClientRect(),dp=Math.min(2,devicePixelRatio||1);CW=r.width;CH=r.height;cv.width=CW*dp;cv.height=CH*dp;cx=cv.getContext('2d');cx.setTransform(dp,0,0,dp,0,0);
    const sig=(VV?'v':'m')+(d.map.own||[]).join(',');if(sig!==fitSig){fitSig=sig;fit()}else WB=world();hook();markTools();
    sheet();
    root.querySelectorAll('[data-mode]').forEach(b=>b.onclick=()=>{mode=b.dataset.mode;if(b.dataset.kind)pathKind=b.dataset.kind;ghost=null;paint1=[];if(mode==='view')sel=null;markTools();sheet()});
    root.querySelector('[data-rot]').onclick=()=>{cam.rot=(cam.rot+1)%4};root.querySelectorAll('[data-z]').forEach(b=>b.onclick=()=>{cam.z=Math.max(.3,Math.min(2.6,cam.z*(+b.dataset.z>0?1.2:1/1.2)))});
    if(!raf)raf=requestAnimationFrame(loop)}
  root.querySelectorAll('[data-pick]').forEach(b=>b.onclick=()=>{const k=b.dataset.pick,M=V.map,at=pending||freeSpot(k);pending=null;tab='park';mode='place';sel=null;ghost={type:k,x:at[0],y:at[1],rot:0,show:k==='stage'?'music':k==='spiegel'?'cabaret':'clowns'};paint();
    const w=document.querySelector('.mq39-wrap');if(w)try{w.scrollIntoView({block:'center',behavior:'smooth'})}catch(e){w.scrollIntoView()}});
  const bk2=root.querySelector('[data-bank]');if(bk2)bk2.onclick=bank;
  root.querySelectorAll('[data-staff]').forEach(b=>b.onclick=()=>call('miniStaff',{role:b.dataset.staff,n:(V.staff[b.dataset.staff]||0)+(+b.dataset.d)}));
  root.querySelectorAll('[data-visit]').forEach(b=>b.onclick=()=>visit(b.dataset.visit));
  root.querySelectorAll('[data-price]').forEach(b=>b.onclick=()=>{const T=V.cfg.ticket,p=Math.max(T.min,Math.min(T.max,V.price+(+b.dataset.price)));if(p!==V.price)call('miniPrice',{price:p})})}
/* ---------- while you were away ---------- */
function chronicle(){const C=V&&V.chron;if(!C)return;const key=V.now+':'+C.v+':'+C.mins;if(key===seenChron)return;seenChron=key;
  const h=Math.floor(C.mins/60),m=C.mins%60,net=C.inc-C.cost;document.querySelectorAll('.mq39-pop').forEach(x=>x.remove());const d=document.createElement('div');d.className='mq39-pop';d.setAttribute('role','dialog');
  d.innerHTML=`<div class="mq39-popbox mq39-news"><small class="mq39-mast">THE LUNAR CHRONICLE</small><h3>${C.mins?`🎪 While you were away${h?` (${h} h ${m} min)`:` (${m} min)`}`:'🏚 News from the park'}</h3>
    ${C.v?`<p>👥 <b>${fmt(C.v)}</b> visitors · <b>${net>=0?'+':''}${fmt(net)}</b> MM <small>(+${fmt(C.inc)} tickets, −${fmt(C.cost)} costs)</small></p><p>Park rating <b>${V.rating.toFixed(1)}★</b></p>`:''}
    ${C.capped?`<p><small>The park counts at most ${V.cfg.offlineHours} hours while you are away.</small></p>`:''}
    ${C.broke.length?`<p class="mq39-warn">🔧 Broke down: ${C.broke.map(E).join(', ')}</p>`:''}${C.fixed.length?`<p>✅ Repaired: ${C.fixed.map(E).join(', ')}</p>`:''}${(C.found||[]).map(f=>`<p>🏚 ${E(f)}</p>`).join('')}
    ${C.rev?`<blockquote>“${E(C.rev.t)}” <cite>${'★'.repeat(C.rev.s)} ${E(C.rev.by)}</cite></blockquote>`:''}
    ${(()=>{const ev=nextShow2();return ev?`<p class="mq39-adline">🎪 Next at Zirkus Mond: <b>${E(ev.title)}</b> · ${E(showDay(ev.dates[0]))} <button type="button" class="q-link" data-ad>See the show</button></p>`:''})()}<button type="button" data-close>Back to the park</button></div>`;
  document.body.appendChild(d);d.querySelector('[data-close]').onclick=()=>d.remove();const ad=d.querySelector('[data-ad]');if(ad)ad.onclick=()=>{d.remove();showAd()}}
/* ---------- build 61: the bank — Mondinos to Micro Mondis, and what the arcade gave ---------- */
function bank(){const B=V&&V.bank;if(!B)return;document.querySelectorAll('.mq39-pop').forEach(x=>x.remove());const d=document.createElement('div');d.className='mq39-pop';d.setAttribute('role','dialog');
  d.innerHTML=`<div class="mq39-popbox mq39-bank"><small class="mq39-mast">MOND MINI LAND BANK</small><h3>💰 ${fmt(V.mm)} Micro Mondis</h3>
    <h4>Change Mondinos</h4><p class="mq39-hint">1 Mondino 🌙 = ${B.rate} Micro Mondis. You have <b>${fmt(B.wallet)} 🌙</b>. Today you can change ${B.left} more.</p>
    <div class="mq39-packs">${B.packs.map(n=>`<button type="button" data-swap="${n}" ${n>B.left||n>B.wallet?'disabled':''}><b>${n} 🌙</b><small>→ ${fmt(n*B.rate)} MM</small></button>`).join('')}</div>
    <p class="mq39-hint">Only this way round: Micro Mondis can’t become Mondinos.</p>
    <h4>Play for Micro Mondis</h4><p class="mq39-hint">Every round of a mini-game pays Micro Mondis for your park, more for a better score. Today: <b>${fmt(B.arcadeToday)}/${fmt(B.arcadeCap)} MM</b>.</p>
    <div class="mq39-act"><button type="button" class="on" data-arc>🎮 Open the Arcade</button><button type="button" data-close>Close</button></div></div>`;
  document.body.appendChild(d);d.onclick=e=>{if(e.target===d)d.remove()};d.querySelector('[data-close]').onclick=()=>d.remove();
  d.querySelector('[data-arc]').onclick=()=>{d.remove();go('menu');setTimeout(()=>{const b=document.getElementById('mq40-btn');if(b)b.click()},500)};
  d.querySelectorAll('[data-swap]').forEach(b=>b.onclick=async()=>{const n=+b.dataset.swap;if(!confirm('Change '+n+' Mondinos into '+fmt(n*B.rate)+' Micro Mondis?'))return;d.remove();const r=await call('miniExchange',{n});if(r&&r.ok)toast('💰 +'+fmt(n*B.rate)+' Micro Mondis');bank()})}
/* refresh now and then while the park is open */
setInterval(()=>{if(currentView==='mini'&&!VV&&!busy&&mode==='view'&&!ghost&&Date.now()-loadedAt>120000&&!document.hidden)call('miniLoad')},30000);
window.miniScreen=function(){const again=currentView==='mini'&&V&&Date.now()-loadedAt<60000;currentView='mini';paint();if(!busy&&!again)call('miniLoad')};
const _g=go;go=function(v){if(v==='mini'){try{window.mqHistPush&&mqHistPush(v)}catch(e){}VV=null;return miniScreen()}return _g.apply(this,arguments)};
/* ---------- build 59: a Mond Mini Land portal on the main map, next to Zirkus Mond ---------- */
const TENT_SVG='<svg viewBox="0 0 48 48" aria-hidden="true"><path d="M24 6 6 34h36z" fill="#1f4fa8"/><path d="M24 6 15 34h6zM24 6l3 28h6z" fill="#FFD666"/><path d="M5 34h38v6H5z" fill="#FFD666"/><path d="M5 34h7v6H5zm12 0h7v6h-7zm12 0h7v6h-7z" fill="#1f4fa8"/><path d="M21 40v-8l3-4 3 4v8z" fill="#0a1a4a"/><path d="M24 6V0" stroke="#FFD666" stroke-width="2"/><path d="M24 0h8l-3 3 3 3h-8z" fill="#FF5FB0"/></svg>';
function portalPop(){const v=V;return `<div class="mq33-pop mq59-pop"><span class="mq33-tag" style="--c:#FFD666">MOND MINI LAND</span><b>Your circus park</b>
  <small>${v?`${starsTxt(v.rating)} ${v.rating.toFixed(1)} · 👥 ${v.vis}/h · 💰 ${fmt(v.mm)} MM`:'Build tents and rides, sell tickets, keep it clean and pretty.'}</small><button type="button" class="button small" data-view="mini">🎪 Open my park</button></div>`}
function addMiniPortal(map,markers){const Lf=window.L;if(!Lf||!Lf.divIcon)return;let hq=[52.50336,13.4557];try{const pts=window.mqPoints&&mqPoints(),m=(pts||[]).find(p=>p.main||p.id==='hq');if(m&&isFinite(m.lat))hq=[+m.lat,+m.lng]}catch(e){}
  const ic=Lf.divIcon({className:'mq59-portal',html:`<i></i>${TENT_SVG}`,iconSize:[56,56],iconAnchor:[28,28],popupAnchor:[0,-24]});
  const mk=Lf.marker([hq[0]-0.0006,hq[1]-0.00045],{icon:ic,zIndexOffset:520,title:'Mond Mini Land'}).bindPopup(portalPop());mk.on('popupopen',()=>{try{mk.setPopupContent(portalPop())}catch(e){}});mk._mqMini=true;mk.addTo(map);markers.push(mk)}
function wrapHq(){return;   /* build 62: Mini Land is opened from the Games button, not from the map */
  const _addHq=window.mqAddHq;if(!_addHq||_addHq._mini)return;const w=function(map,markers){const r=_addHq.apply(this,arguments);try{addMiniPortal(map,markers)}catch(e){}return r};w._mini=true;window.mqAddHq=w;
  try{if(typeof leafletInstance!=='undefined'&&leafletInstance&&typeof refreshMarkers==='function')refreshMarkers()}catch(e){}}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',wrapHq);else setTimeout(wrapHq,0);   /* after the other map scripts (portals load later) */
window.mqMini={bank,showAd,fit:()=>fit(),view:()=>V,visitView:()=>VV,call,cam,tap,setMode:(m,k)=>{mode=m;if(k)pathKind=k;markTools();sheet()},tileAt:(x,y)=>tileAt(x,y),proj:(x,y)=>proj(x,y,0),agents:()=>agents,staff:()=>staffA,thumb,visit};
})();
