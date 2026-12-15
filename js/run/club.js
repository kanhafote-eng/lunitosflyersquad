/* Cosmic Circus Run · stage 4: Club Moonbeat. An electronic music club in space: DJs throw vinyl records, security
   guards can't be knocked out (jump over them), disco balls and club lights everywhere. */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const side=(e,P)=>P.x<e.x?-1:1,near=(e,P,b)=>Math.abs(e.x-P.x)<b&&Math.abs(e.x-P.x)>1;
const NEON=['#FF5FB0','#35C7FF','#FFD666','#B48CFF','#7CFF6B'];
/* a vinyl record, spinning */
R.items.vinyl=(c,r)=>{c.fillStyle='#0d0d14';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.strokeStyle='rgba(255,255,255,.18)';c.lineWidth=1;[.8,.62,.45].forEach(k=>{c.beginPath();c.arc(0,0,r*k,0,7);c.stroke()});
  c.fillStyle='#FF5FB0';c.beginPath();c.arc(0,0,r*.3,0,7);c.fill();c.fillStyle='#FFD666';c.beginPath();c.arc(0,0,r*.08,0,7);c.fill();c.strokeStyle='rgba(255,255,255,.5)';c.beginPath();c.arc(0,0,r*.9,-.6,.2);c.stroke()};
/* DJ: behind the decks, throws a vinyl at you every couple of seconds (low: jump over it) */
R.villains.dj={name:'DJ',w:1.5,h:1.9,
  tick(e,dt,A){const P=A.P;e.cd-=dt;e.bop=(e.bop||0)+dt;e.wave=Math.max(0,(e.wave||0)-dt);
    if(e.cd<=0&&near(e,P,12)){e.cd=2.1;e.wave=.35;const d=side(e,P);e.dir=d;A.shoot({x:e.x+d*.8,y:(e.y||0)+.75,vx:d*6.2,vy:.4,g:A.G*.05,kind:'vinyl',r:.3});window.mqArcadeTone&&mqArcadeTone(140,.08,.04)}},
  draw(c,x,y,T,e,t){const s=T,b=Math.sin(e.bop*8)*s*.05;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#1b1446';c.fillRect(-s*.2,-s*1.75+b,s*.4,s*.7);                                              // body
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.95+b,s*.24,0,7);c.fill();
    c.fillStyle='#35C7FF';c.fillRect(-s*.3,-s*2.0+b,s*.08,s*.2);c.fillRect(s*.22,-s*2.0+b,s*.08,s*.2);c.strokeStyle='#35C7FF';c.lineWidth=3;c.beginPath();c.arc(0,-s*1.98+b,s*.27,Math.PI,0);c.stroke();   // headphones
    c.fillStyle='#FFD666';c.fillRect(-s*.14,-s*1.98+b,s*.28,s*.06);                                          // sunglasses
    c.strokeStyle='#F2C9A0';c.lineWidth=4;c.beginPath();c.moveTo(-s*.2,-s*1.55+b);c.lineTo(-s*.5,-s*(e.wave?1.9:1.05));c.moveTo(s*.2,-s*1.55+b);c.lineTo(s*.45,-s*1.05);c.stroke();
    c.fillStyle='#2a1f5e';c.fillRect(-s*.75,-s*1.05,s*1.5,s*1.05);c.fillStyle='#FF5FB0';c.fillRect(-s*.75,-s*1.05,s*1.5,s*.08);       // the booth
    c.fillStyle='rgba(53,199,255,.8)';for(let i=0;i<5;i++){const h=(.2+.6*Math.abs(Math.sin(t*6+i)))*s*.5;c.fillRect(-s*.6+i*s*.26,-s*.12-h,s*.16,h)}   // level meters
    c.fillStyle='#0d0d14';[-.38,.38].forEach(k=>{c.beginPath();c.ellipse(k*s,-s*1.07,s*.26,s*.07,0,0,7);c.fill()});c.restore()}};
/* security: big, slow, patrols his door and can't be knocked out: jump over him */
R.villains.bouncer={name:'Security',w:1.1,h:1.85,tough:true,
  tick(e,dt,A){e.walk=(e.walk||0)+dt;e.x=e.home+Math.sin(e.walk*.7)*1.8;e.dir=Math.cos(e.walk*.7)>0?1:-1},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)<0)c.scale(-1,1);
    c.fillStyle='#111';c.fillRect(-s*.34,-s*.62,s*.28,s*.62);c.fillRect(s*.06,-s*.62,s*.28,s*.62);
    c.fillStyle='#16161f';c.beginPath();c.moveTo(-s*.55,-s*.6);c.lineTo(s*.55,-s*.6);c.lineTo(s*.6,-s*1.5);c.lineTo(-s*.6,-s*1.5);c.fill();   // jacket
    c.fillStyle='#FFD666';c.font=`900 ${Math.round(s*.17)}px system-ui,sans-serif`;c.textAlign='center';c.fillText('SECURITY',0,-s*1.05);
    c.fillStyle='#c98f6a';c.beginPath();c.arc(0,-s*1.68,s*.24,0,7);c.fill();c.fillStyle='#0d0d14';c.fillRect(-s*.2,-s*1.74,s*.4,s*.08);   // shades
    c.strokeStyle='#35C7FF';c.lineWidth=1.5;c.beginPath();c.moveTo(s*.2,-s*1.66);c.quadraticCurveTo(s*.32,-s*1.4,s*.2,-s*1.25);c.stroke();   // earpiece
    c.fillStyle='#16161f';c.fillRect(s*.5,-s*1.45,s*.16,s*.7);c.fillRect(-s*.66,-s*1.45,s*.16,s*.7);c.restore()}};
const arc=(x0,x1,y0,top,n)=>Array.from({length:n},(_,i)=>{const k=i/(n-1);return{t:'coin',x:x0+(x1-x0)*k,y:y0+Math.sin(k*Math.PI)*(top-y0)}});
const row=(x0,x1,y,n)=>Array.from({length:n},(_,i)=>({t:'coin',x:x0+(x1-x0)*i/Math.max(1,n-1),y}));
function discoBall(c,x,y,r,t){c.save();c.strokeStyle='rgba(255,255,255,.4)';c.lineWidth=1.5;c.beginPath();c.moveTo(x,0);c.lineTo(x,y-r);c.stroke();
  c.fillStyle='#c9d3ea';c.beginPath();c.arc(x,y,r,0,7);c.fill();c.clip();
  for(let i=-3;i<=3;i++)for(let j=-3;j<=3;j++){const on=(Math.floor(t*4)+i*3+j)%5===0;c.fillStyle=on?'#fff':((i+j)%2?'#8fa0c8':'#e8eef8');c.fillRect(x+i*r*.3-r*.13,y+j*r*.3-r*.13,r*.26,r*.26)}c.restore()}
R.scene({id:'club',order:4,name:'Club Moonbeat',
  theme:{sky:['#07020f','#1a0630'],
    backdrop(c,{W,H,T,cam,t,BASE}){
      const off=-(cam*.2)%(T*10);
      // light beams sweeping from the ceiling
      c.save();c.globalCompositeOperation='lighter';for(let k=-1;k<Math.ceil(W/(T*10))+1;k++){const x=off+k*T*10;
        for(let i=0;i<3;i++){const a=Math.sin(t*(.8+i*.3)+k+i)*.6,col=NEON[(k+i+20)%NEON.length];c.fillStyle=col;c.globalAlpha=.12;c.beginPath();c.moveTo(x+i*T*3,0);c.lineTo(x+i*T*3+Math.sin(a)*BASE-T,BASE);c.lineTo(x+i*T*3+Math.sin(a)*BASE+T,BASE);c.fill()}}
      c.restore();
      // lasers
      c.save();c.globalAlpha=.5;c.lineWidth=2;for(let i=0;i<4;i++){const y0=H*.15+i*H*.08,col=NEON[i];c.strokeStyle=col;c.shadowColor=col;c.shadowBlur=8;c.beginPath();c.moveTo(0,y0+Math.sin(t*2+i)*T);c.lineTo(W,y0+Math.cos(t*1.7+i)*T*2);c.stroke()}c.restore();
      // disco balls
      const o2=-(cam*.35)%(T*12);for(let k=-1;k<Math.ceil(W/(T*12))+1;k++)discoBall(c,o2+k*T*12+T*4,H*.22,T*.7,t+k);
      // dancing crowd silhouettes at the back
      const o3=-(cam*.5)%(T*1.4);c.save();c.fillStyle='rgba(180,140,255,.22)';for(let k=-1;k<Math.ceil(W/(T*1.4))+1;k++){const x=o3+k*T*1.4,j=Math.abs(Math.sin(t*6+k))*T*.2;c.beginPath();c.arc(x,BASE-T*1.6-j,T*.22,0,7);c.fill();c.fillRect(x-T*.22,BASE-T*1.4-j,T*.44,T*1.4+j);
        if(k%3===0){c.fillRect(x-T*.4,BASE-T*1.9-j,T*.08,T*.6);c.fillRect(x+T*.32,BASE-T*1.9-j,T*.08,T*.6)}}c.restore()},
    floor(c,x,y,w,h,T,g){
      if(g.p){c.fillStyle='#2a1f5e';c.fillRect(x,y,w,T*.2);c.fillStyle='#FF5FB0';c.fillRect(x,y,w,T*.05);return}
      if(g.y>0){c.fillStyle='#14121f';c.fillRect(x,y,w,h);c.fillStyle='#FFD666';c.fillRect(x,y,w,T*.06);                 // speaker stacks
        for(let i=x+T*.55;i<x+w-T*.3;i+=T*1.1){[T*.55,T*1.5].forEach(dy=>{if(y+dy+T*.4>y+h)return;c.fillStyle='#2b2840';c.beginPath();c.arc(i,y+dy,T*.38,0,7);c.fill();c.fillStyle='#0b0a12';c.beginPath();c.arc(i,y+dy,T*.2,0,7);c.fill()})}return}
      const s=T*.9,t=performance.now()/1000;c.fillStyle='#0c0818';c.fillRect(x,y,w,h);                                    // light-up dance floor
      for(let i=Math.floor(x/s)*s;i<x+w;i+=s){if(i+s<x)continue;const n=Math.floor(i/s),on=(n+Math.floor(t*3))%4,col=NEON[(n*7+Math.floor(t*2))%NEON.length];c.fillStyle=col;c.globalAlpha=on===0?.55:.14;c.fillRect(Math.max(x,i)+2,y+2,Math.min(s,x+w-Math.max(x,i))-4,T*.5);c.globalAlpha=1}
      c.fillStyle='#FFD666';c.fillRect(x,y,w,T*.05)}},
  intro:'intro',finish:'finish',length:9,
  chunks:{
    intro:{len:12,items:row(6,10,.7,5)},
    dancefloor:{len:10,items:arc(2,8,.7,2.6,7)},
    gap:{len:9,floor:[[0,3.5],[6,9]],items:arc(3,6.5,1,2.6,5)},
    speakers:{len:16,floor:[[0,4],[6,9,1.3],[9,11.5,2.6],[13.5,16]],items:[...row(6.5,8.5,2,3),...row(9.5,11,3.3,3)]},
    stage:{len:15,floor:[[0,3.5],[5.5,8,1.3],[10,15]],items:[{t:'tramp',x:6.8,y:1.3},{t:'friend',x:12.5},...row(6,8,4.5,3)]},
    rig:{len:16,floor:[[0,4],[11.5,16]],items:[{t:'trapeze',x:7,y:5.3,len:3},...arc(4.5,11,2.6,4.2,6)]},
    rigs:{len:24,floor:[[0,4],[19.5,24]],items:[{t:'trapeze',x:7,y:5.3,len:3},{t:'trapeze',x:14,y:5.3,len:3},...arc(9,13,3,4.3,4)]},
    balcony:{len:14,floor:[[0,14],[3,6,1.7,'p'],[7.5,10.5,3,'p']],items:[...row(3.5,5.5,2.4,3),...row(8,10,3.7,3)]},
    dj:{len:16,items:[{t:'dj',x:12},...row(3,6,.7,4)]},
    djs:{len:22,floor:[[0,9],[9,13,1.3],[13,22]],items:[{t:'dj',x:7},{t:'dj',x:19},...row(9.5,12.5,2,4)]},
    bouncer:{len:16,items:[{t:'bouncer',x:9},...arc(7,11,.7,3.2,5)]},
    door:{len:20,floor:[[0,8],[8,12,1.3],[12,20]],items:[{t:'bouncer',x:5},{t:'dj',x:17},...row(8.5,11.5,2,4)]},
    friend:{len:12,floor:[[0,5],[5,8,1.3],[8,12]],items:[{t:'friend',x:6.5,y:1.3},...row(1,4,.7,3)]},
    finish:{len:9,items:[{t:'flag',x:5},...row(1.5,4,.7,4)]}},
  pool:[['dancefloor',0,1],['gap',0,2],['speakers',0,1.6],['stage',.25,1.2],['rig',.5,1.3],['rigs',1.2,1],['balcony',.25,1.1],['dj',0,1.6],['djs',.75,1.2],['bouncer',.25,1.5],['door',1,1.1],['friend',.25,.8]]});
})();
