/* Cosmic Circus Run · stage 2: The Space Junkyard. Shipping containers and retro-future scrap, guarded by Space Army agents and wicked aliens. */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const side=(e,P)=>P.x<e.x?-1:1,near=(e,P,b)=>Math.abs(e.x-P.x)<b&&Math.abs(e.x-P.x)>1;
R.items.laser=(c,r)=>{c.save();c.shadowColor='#FF3B5C';c.shadowBlur=10;c.fillStyle='#FF6B8A';c.fillRect(-r*1.6,-r*.25,r*3.2,r*.5);c.restore()};
R.items.slime=(c,r)=>{c.fillStyle='#7CFF6B';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.fillStyle='rgba(255,255,255,.5)';c.beginPath();c.arc(-r*.3,-r*.3,r*.25,0,7);c.fill()};
/* Space Army agent: patrols and fires laser bolts at you */
R.villains.guard={name:'Space agent',w:.9,h:1.9,
  tick(e,dt,A){const P=A.P;e.walk=(e.walk||0)+dt;if(!e.aim){e.x=e.home+Math.sin(e.walk*.9)*1.6;e.dir=Math.cos(e.walk*.9)>0?1:-1}
    e.cd-=dt;if(near(e,P,11)){if(e.cd<.5&&!e.aim){e.aim=.5;e.dir=side(e,P)}if(e.aim){e.aim-=dt;if(e.aim<=0){e.aim=0;e.cd=2.2;A.shoot({x:e.x+e.dir*.6,y:(e.y||0)+1.15,vx:e.dir*7,vy:0,g:0,kind:'laser',r:.22});window.mqArcadeTone&&mqArcadeTone(1200,.06,.03)}}}else e.aim=0},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#2b3550';c.fillRect(-s*.3,-s*.6,s*.24,s*.6);c.fillRect(s*.06,-s*.6,s*.24,s*.6);c.fillStyle='#1b1446';c.fillRect(-s*.34,-s*.12,s*.3,s*.12);c.fillRect(s*.04,-s*.12,s*.3,s*.12);
    c.fillStyle='#5d6b8f';c.fillRect(-s*.38,-s*1.45,s*.76,s*.9);c.fillStyle='#FFD666';c.fillRect(-s*.38,-s*1.05,s*.76,s*.08);c.fillStyle='#8fa0c8';c.fillRect(-s*.28,-s*1.38,s*.56,s*.28);
    c.fillStyle='#c9d3ea';c.beginPath();c.arc(0,-s*1.7,s*.3,0,7);c.fill();c.fillStyle=e.aim?'#FF3B5C':'#35C7FF';c.shadowColor=c.fillStyle;c.shadowBlur=8;c.fillRect(-s*.24,-s*1.78,s*.48,s*.14);c.shadowBlur=0;
    c.fillStyle='#1b1446';c.fillRect(-s*.75,-s*1.2,s*.5,s*.14);c.fillStyle=e.aim?'#FF3B5C':'#444';c.fillRect(-s*.82,-s*1.18,s*.1,s*.1);c.restore()}};
/* wicked alien: hovers over the scrap and drops slime */
R.villains.alien={name:'Alien',w:1,h:1.1,
  tick(e,dt,A){const P=A.P;e.ph=(e.ph||Math.random()*6)+dt;e.base=e.base==null?(e.y||0)+1.6:e.base;e.y=e.base+Math.sin(e.ph*1.6)*.6;e.x=e.home+Math.sin(e.ph*.7)*1.2;
    e.cd-=dt;if(e.cd<=0&&near(e,P,9)){e.cd=2.4;A.shoot({x:e.x,y:e.y,vx:side(e,P)*2.2,vy:1,g:A.G*.45,kind:'slime',r:.26});window.mqArcadeTone&&mqArcadeTone(300,.1,.03)}},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);
    c.fillStyle='rgba(124,255,107,.25)';c.beginPath();c.ellipse(0,s*.05,s*.7,s*.16,0,0,7);c.fill();
    c.fillStyle='#8a7cff';c.beginPath();c.ellipse(0,-s*.3,s*.65,s*.22,0,0,7);c.fill();c.fillStyle='#c9d3ea';c.beginPath();c.arc(0,-s*.45,s*.34,Math.PI,0);c.fill();
    c.fillStyle='#7CFF6B';c.beginPath();c.arc(0,-s*.5,s*.24,0,7);c.fill();c.fillStyle='#1b1446';[-.12,0,.12].forEach((k,i)=>{c.beginPath();c.arc(k*s,-s*(.55+(i===1?.06:0)),s*.05,0,7);c.fill()});
    c.strokeStyle='#7CFF6B';c.lineWidth=2;c.beginPath();c.moveTo(-s*.1,-s*.72);c.lineTo(-s*.2,-s*.95);c.moveTo(s*.1,-s*.72);c.lineTo(s*.2,-s*.95);c.stroke();
    const blink=Math.floor(t*4)%2;c.fillStyle=blink?'#FFD666':'#FF6B9A';[-.4,0,.4].forEach(k=>{c.beginPath();c.arc(k*s,-s*.28,s*.05,0,7);c.fill()});c.restore()}};
const arc=(x0,x1,y0,top,n)=>Array.from({length:n},(_,i)=>{const k=i/(n-1);return{t:'coin',x:x0+(x1-x0)*k,y:y0+Math.sin(k*Math.PI)*(top-y0)}});
const row=(x0,x1,y,n)=>Array.from({length:n},(_,i)=>({t:'coin',x:x0+(x1-x0)*i/Math.max(1,n-1),y}));
const COLS=['#C0392B','#2E86AB','#E1A33B','#3D9970','#8E44AD','#D35400'];
R.scene({id:'junkyard',order:3,name:'The Space Junkyard',
  theme:{sky:['#0b1f2e','#3a1a4a'],
    backdrop(c,{W,H,T,cam,t,BASE}){c.save();c.globalAlpha=.9;c.fillStyle='#FFB347';c.beginPath();c.arc(W*.78-cam*.02%W,H*.2,T*1.2,0,7);c.fill();c.strokeStyle='rgba(255,214,102,.6)';c.lineWidth=3;c.beginPath();c.ellipse(W*.78-cam*.02%W,H*.2,T*2,T*.45,-.3,0,7);c.stroke();c.restore();
      const off=-(cam*.3)%(T*9);c.save();c.globalAlpha=.35;for(let k=-1;k<Math.ceil(W/(T*9))+1;k++){const x=off+k*T*9;
        [[0,3,'#2E86AB'],[2.5,2,'#C0392B'],[5,4,'#E1A33B'],[6.5,1.5,'#3D9970']].forEach(([dx,h,col])=>{c.fillStyle=col;c.fillRect(x+dx*T,BASE-h*T*1.1-T*.2,T*2.4,h*T*1.1)});
        c.strokeStyle='#8fa0c8';c.lineWidth=3;c.beginPath();c.moveTo(x+T*4,BASE);c.lineTo(x+T*4,BASE-T*7);c.lineTo(x+T*8,BASE-T*7);c.moveTo(x+T*7.5,BASE-T*7);c.lineTo(x+T*7.5,BASE-T*5.6);c.stroke()}c.restore()},
    floor(c,x,y,w,h,T,g){if(g.p){c.fillStyle='#8fa0c8';c.fillRect(x,y,w,T*.18);c.strokeStyle='#5d6b8f';c.lineWidth=2;for(let i=x;i<x+w;i+=T*.5){c.beginPath();c.moveTo(i,y+T*.18);c.lineTo(i+T*.25,y);c.stroke()}return}
      if(g.y>0){const col=g.c||COLS[Math.abs(Math.floor(g.x0*7))%COLS.length];c.fillStyle=col;c.fillRect(x,y,w,h);c.fillStyle='rgba(0,0,0,.18)';for(let i=x+T*.2;i<x+w;i+=T*.35)c.fillRect(i,y+T*.15,T*.1,h-T*.15);c.fillStyle='rgba(255,255,255,.25)';c.fillRect(x,y,w,T*.12);return}
      c.fillStyle='#3b3f52';c.fillRect(x,y,w,h);c.fillStyle='#5a6075';c.fillRect(x,y,w,T*.3);c.fillStyle='#262938';for(let i=x-(x%(T*1.2));i<x+w;i+=T*1.2){c.beginPath();c.arc(Math.max(x+4,i+T*.2),y+T*.15,3,0,7);c.fill()}}},
  intro:'intro',finish:'finish',length:9,
  chunks:{
    intro:{len:12,items:row(6,10,.7,5)},
    scrap:{len:10,items:arc(3,7,.7,2.4,6)},
    gap:{len:9,floor:[[0,3.5],[6,9]],items:arc(3,6.5,1,2.6,5)},
    containers:{len:16,floor:[[0,4],[6,9,1.3],[9,11.5,2.6],[13.5,16]],items:[...row(6.5,8.5,2,3),...row(9.5,11,3.3,3)]},
    stack:{len:15,floor:[[0,3.5],[5.5,8,1.3],[10,15]],items:[{t:'tramp',x:6.8,y:1.3},{t:'friend',x:12.5},...row(6,8,4.5,3)]},
    crane:{len:16,floor:[[0,4],[11.5,16]],items:[{t:'trapeze',x:7,y:5.3,len:3},...arc(4.5,11,2.6,4.2,6)]},
    cranes:{len:24,floor:[[0,4],[19.5,24]],items:[{t:'trapeze',x:7,y:5.3,len:3},{t:'trapeze',x:14,y:5.3,len:3},...arc(9,13,3,4.3,4)]},
    girders:{len:14,floor:[[0,14],[3,6,1.7,'p'],[7.5,10.5,3,'p']],items:[...row(3.5,5.5,2.4,3),...row(8,10,3.7,3),{t:'alien',x:9,y:3}]},
    guard:{len:16,items:[{t:'guard',x:11},...row(3,6,.7,4)]},
    guards:{len:20,floor:[[0,8],[8,13,1.3],[13,20]],items:[{t:'guard',x:5},{t:'guard',x:16},...row(9,12,2,4)]},
    alien:{len:14,items:[{t:'alien',x:8,y:1},...row(3,6,.7,4)]},
    friend:{len:12,floor:[[0,5],[5,8,1.3],[8,12]],items:[{t:'friend',x:6.5,y:1.3},...row(1,4,.7,3)]},
    finish:{len:9,items:[{t:'flag',x:5},...row(1.5,4,.7,4)]}},
  pool:[['scrap',0,1],['gap',0,2],['containers',0,1.6],['stack',.25,1.2],['crane',.5,1.4],['cranes',1.2,1],['girders',.25,1.2],['guard',.25,1.5],['guards',1,1.1],['alien',.5,1.3],['friend',.25,.8]]});
})();
