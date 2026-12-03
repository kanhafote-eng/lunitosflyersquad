/* Cosmic Circus Run · the cast: villains and what they throw. Add new ones with MQRun.villains.<id> = {name,w,h,tick,draw}. */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const near=(e,P,a,b)=>Math.abs(e.x-P.x)>a&&Math.abs(e.x-P.x)<b;const side=(e,P)=>P.x<e.x?-1:1;
R.items.ball=(c,r)=>{c.fillStyle='#FF6B6B';c.beginPath();c.arc(0,0,r,0,7);c.fill()};
R.items.hat=(c,r)=>{c.fillStyle='#1b1446';c.fillRect(-r*1.3,r*.2,r*2.6,r*.35);c.fillRect(-r*.8,-r*1.1,r*1.6,r*1.35);c.fillStyle='#FF3B5C';c.fillRect(-r*.8,-r*.15,r*1.6,r*.3)};
R.items.bell=(c,r)=>{c.fillStyle='#2a2a3a';c.fillRect(-r*1.4,-r*.15,r*2.8,r*.3);c.fillStyle='#444';c.strokeStyle='#999';c.lineWidth=2;[-1,1].forEach(s=>{c.beginPath();c.arc(s*r*1.25,0,r*.75,0,7);c.fill();c.stroke()})};
R.items.fire=(c,r)=>{c.fillStyle='#FFB347';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.fillStyle='#FF3B5C';c.beginPath();c.arc(0,r*.2,r*.55,0,7);c.fill()};
/* the Ringmaster throws his top hats */
R.villains.ringmaster={name:'Ringmaster',w:.9,h:2,
  tick(e,dt,A){e.cd-=dt;const P=A.P;if(e.cd<=0&&near(e,P,1.5,12)){e.cd=2.1;e.arm=.35;const d=side(e,P);e.dir=d;A.shoot({x:e.x+.4*d,y:(e.y||0)+1.7,vx:d*(4.2+Math.random()),vy:5+Math.random()*2,g:A.G*.45,kind:'hat',r:.3})}e.arm=Math.max(0,(e.arm||0)-dt)},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#1b1446';c.fillRect(-s*.28,-s*.55,s*.2,s*.55);c.fillRect(s*.08,-s*.55,s*.2,s*.55);                  // legs
    c.fillStyle='#C0392B';c.beginPath();c.moveTo(-s*.4,-s*.5);c.lineTo(s*.4,-s*.5);c.lineTo(s*.32,-s*1.45);c.lineTo(-s*.32,-s*1.45);c.fill();   // red coat
    c.fillStyle='#FFD666';[-1.2,-.95,-.7].forEach(k=>{c.beginPath();c.arc(0,s*k,s*.05,0,7);c.fill()});
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.68,s*.25,0,7);c.fill();                                       // face
    c.strokeStyle='#1b1446';c.lineWidth=3;c.beginPath();c.moveTo(-s*.14,-s*1.58);c.quadraticCurveTo(0,-s*1.5,s*.14,-s*1.58);c.stroke();   // moustache
    c.fillStyle='#1b1446';c.fillRect(-s*.32,-s*1.9,s*.64,s*.08);c.fillRect(-s*.2,-s*2.3,s*.4,s*.42);c.fillStyle='#FF3B5C';c.fillRect(-s*.2,-s*1.98,s*.4,s*.08);   // top hat
    c.strokeStyle='#FFD666';c.lineWidth=3;const ar=(e.arm||0)>0?-1.2:.3;c.beginPath();c.moveTo(-s*.35,-s*1.3);c.lineTo(-s*.35+Math.sin(ar)*s*.6,-s*1.3-Math.cos(ar)*s*.6*-1);c.stroke();c.restore()}};
/* the Strongman rolls dumbbells along the floor */
R.villains.strongman={name:'Strongman',w:1.1,h:2,
  tick(e,dt,A){e.cd-=dt;const P=A.P;if(e.cd<=0&&near(e,P,1.5,13)){e.cd=2.5;e.lift=.5;const d=side(e,P);e.dir=d;setTimeout(()=>A.shoot({x:e.x+.8*d,y:(e.y||0)+.32,vx:d*5.2,vy:0,roll:true,g:A.G,kind:'bell',r:.32}),280)}e.lift=Math.max(0,(e.lift||0)-dt)},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#2a1a3a';c.fillRect(-s*.35,-s*.55,s*.28,s*.55);c.fillRect(s*.07,-s*.55,s*.28,s*.55);
    c.fillStyle='#F2C9A0';c.beginPath();c.ellipse(0,-s*1.05,s*.55,s*.55,0,0,7);c.fill();
    c.fillStyle='#fff';c.fillRect(-s*.45,-s*1.4,s*.9,s*.75);c.fillStyle='#FF3B5C';for(let i=0;i<3;i++)c.fillRect(-s*.45,-s*1.35+i*s*.25,s*.9,s*.1);       // striped vest
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.68,s*.24,0,7);c.fill();c.fillStyle='#1b1446';c.fillRect(-s*.18,-s*1.62,s*.36,s*.06);   // face + moustache
    const up=(e.lift||0)>0?s*.5:0;c.fillStyle='#F2C9A0';c.fillRect(-s*.62,-s*1.5-up,s*.18,s*.5);c.fillRect(s*.44,-s*1.5-up,s*.18,s*.5);
    c.fillStyle='#333';c.fillRect(-s*.8,-s*1.58-up,s*1.6,s*.08);c.beginPath();c.arc(-s*.82,-s*1.54-up,s*.2,0,7);c.arc(s*.82,-s*1.54-up,s*.2,0,7);c.fill();c.restore()}};
/* the Tamer cracks the whip in front of him: wait, jump over it or land on his hat */
R.villains.tamer={name:'Tamer',w:.9,h:1.9,
  tick(e,dt,A){e.ph=((e.ph||Math.random()*2)+dt)%2.4;const on=e.ph>1.5&&e.ph<2.2;e.warn=e.ph>1.1&&e.ph<=1.5;const y0=e.y||0;
    if(!on&&!e.warn&&A.P)e.dir=side(e,A.P);const d=e.dir||-1;e.zone=on?()=>d<0?[e.x-3.3,e.x-.4,y0+.15,y0+1.25]:[e.x+.4,e.x+3.3,y0+.15,y0+1.25]:null;if(on&&!e.cr){e.cr=1;if(A.P&&Math.abs(e.x-A.P.x)<10)window.mqArcadeTone&&mqArcadeTone(1600,.05,.04)}if(!on)e.cr=0},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#4a2f1a';c.fillRect(-s*.28,-s*.6,s*.22,s*.6);c.fillRect(s*.06,-s*.6,s*.22,s*.6);
    c.fillStyle='#2EC4B6';c.fillRect(-s*.36,-s*1.45,s*.72,s*.9);c.fillStyle='#FFD666';c.fillRect(-s*.36,-s*1.05,s*.72,s*.08);
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.66,s*.24,0,7);c.fill();
    c.fillStyle='#8B5A2B';c.beginPath();c.ellipse(0,-s*1.86,s*.42,s*.1,0,0,7);c.fill();c.fillRect(-s*.22,-s*2.12,s*.44,s*.28);
    const on=!!e.zone;c.strokeStyle=on?'#FFD666':e.warn?'#FFB347':'#a07040';c.lineWidth=on?4:3;c.lineCap='round';c.shadowColor='#FFD666';c.shadowBlur=on?12:0;c.beginPath();c.moveTo(-s*.4,-s*1.2);
    if(on){c.quadraticCurveTo(-s*1.8,-s*1.5,-s*3.3,-s*.6)}else{c.quadraticCurveTo(-s*.9,-s*(e.warn?2.2:.9),-s*.6,-s*(e.warn?2.4:.5))}c.stroke();c.restore()}};
})();
/* more circus trouble: the Magician (poker cards) and the Balance artist on a giant ball */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const side=(e,P)=>P.x<e.x?-1:1,near=(e,P,b)=>Math.abs(e.x-P.x)<b&&Math.abs(e.x-P.x)>1.2;
R.items.card=(c,r)=>{c.fillStyle='#fff';c.strokeStyle='#1b3f8f';c.lineWidth=2;c.fillRect(-r*.75,-r,r*1.5,r*2);c.strokeRect(-r*.75,-r,r*1.5,r*2);c.fillStyle='#d4282f';c.beginPath();c.moveTo(0,-r*.45);c.lineTo(r*.35,0);c.lineTo(0,r*.45);c.lineTo(-r*.35,0);c.fill()};
R.villains.magician={name:'Magician',w:.9,h:2.1,
  tick(e,dt,A){const P=A.P;e.cd-=dt;e.wave=Math.max(0,(e.wave||0)-dt);if(e.cd<=0&&near(e,P,11)){e.cd=2.3;e.wave=.4;const d=side(e,P);e.dir=d;[-1,0,1].forEach(k=>A.shoot({x:e.x+d*.5,y:(e.y||0)+1.5,vx:d*(5.5-Math.abs(k)*.4),vy:k*1.6,g:A.G*.12,kind:'card',r:.2}));window.mqArcadeTone&&mqArcadeTone(900,.05,.03)}},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);
    c.fillStyle='#1b1446';c.fillRect(-s*.26,-s*.6,s*.2,s*.6);c.fillRect(s*.06,-s*.6,s*.2,s*.6);
    c.fillStyle='#1f4fa8';c.beginPath();c.moveTo(-s*.5,-s*.45);c.lineTo(s*.5,-s*.45);c.lineTo(s*.3,-s*1.5);c.lineTo(-s*.3,-s*1.5);c.fill();      // blue cape
    c.fillStyle='#FFD666';for(let i=0;i<5;i++){c.beginPath();c.arc(-s*.3+i*s*.15,-s*.8-((i%2)*s*.2),s*.04,0,7);c.fill()}                     // stars
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.72,s*.24,0,7);c.fill();c.fillStyle='#1b1446';c.beginPath();c.moveTo(-s*.06,-s*1.55);c.lineTo(s*.06,-s*1.55);c.lineTo(0,-s*1.4);c.fill();   // goatee
    c.fillStyle='#1b1446';c.fillRect(-s*.3,-s*1.94,s*.6,s*.07);c.fillRect(-s*.19,-s*2.4,s*.38,s*.48);c.fillStyle='#FFD666';c.fillRect(-s*.19,-s*2.0,s*.38,s*.07);
    const w=(e.wave||0)>0?-1:.4;c.strokeStyle='#1b1446';c.lineWidth=4;c.beginPath();c.moveTo(-s*.35,-s*1.25);c.lineTo(-s*.35+Math.sin(w)*s*.7,-s*1.25-Math.cos(w)*s*.5);c.stroke();
    c.fillStyle='#fff';c.fillRect(-s*.35+Math.sin(w)*s*.7-3,-s*1.25-Math.cos(w)*s*.5-3,6,6);c.restore()}};
R.villains.balancer={name:'Balance artist',w:1.3,h:2.6,
  tick(e,dt,A){e.ph=(e.ph==null?Math.random()*6:e.ph)+dt;const nx=e.home+Math.sin(e.ph*.8)*2.4;e.roll=(e.roll||0)+(nx-e.x)/.7;e.dir=nx>e.x?1:-1;e.x=nx},
  draw(c,x,y,T,e,t){const s=T,r=s*.7;c.save();c.translate(x,y);
    c.save();c.translate(0,-r);c.rotate(e.roll||0);for(let i=0;i<8;i++){c.fillStyle=i%2?'#1f4fa8':'#FFD666';c.beginPath();c.moveTo(0,0);c.arc(0,0,r,i*Math.PI/4,(i+1)*Math.PI/4);c.fill()}c.strokeStyle='#fff';c.lineWidth=2;c.beginPath();c.arc(0,0,r,0,7);c.stroke();c.restore();
    const sw=Math.sin(t*5)*.18;c.translate(0,-r*2);c.rotate(sw);
    c.fillStyle='#FFD666';c.fillRect(-s*.18,-s*.55,s*.14,s*.55);c.fillRect(s*.04,-s*.55,s*.14,s*.55);
    c.fillStyle='#1f4fa8';c.fillRect(-s*.28,-s*1.15,s*.56,s*.62);c.fillStyle='#FFD666';c.fillRect(-s*.28,-s*.9,s*.56,s*.08);
    c.strokeStyle='#F2C9A0';c.lineWidth=4;c.beginPath();c.moveTo(-s*.8,-s*1.05+sw*10);c.lineTo(s*.8,-s*1.05-sw*10);c.stroke();                   // arms out for balance
    c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.35,s*.22,0,7);c.fill();c.fillStyle='#1b1446';c.fillRect(-s*.22,-s*1.6,s*.44,s*.1);c.restore()}};
/* backstage crew: stage hands throw rolls of tape, the sweeper swings a broom */
R.items.tape=(c,r)=>{c.fillStyle='#c9d3ea';c.beginPath();c.arc(0,0,r,0,7);c.fill();c.fillStyle='#1b3f8f';c.beginPath();c.arc(0,0,r*.5,0,7);c.fill();c.strokeStyle='#FFD666';c.lineWidth=2;c.beginPath();c.arc(0,0,r*.8,0,7);c.stroke()};
const crew=(c,s,e)=>{c.fillStyle='#1b1446';c.fillRect(-s*.26,-s*.6,s*.22,s*.6);c.fillRect(s*.04,-s*.6,s*.22,s*.6);c.fillStyle='#22264a';c.fillRect(-s*.34,-s*1.42,s*.68,s*.86);c.fillStyle='#FFD666';c.fillRect(-s*.2,-s*1.3,s*.4,s*.12);
  c.fillStyle='#F2C9A0';c.beginPath();c.arc(0,-s*1.66,s*.24,0,7);c.fill();c.fillStyle='#1b1446';c.beginPath();c.arc(0,-s*1.74,s*.25,Math.PI,0);c.fill();c.strokeStyle='#1b1446';c.lineWidth=3;c.beginPath();c.arc(0,-s*1.66,s*.3,Math.PI*1.1,Math.PI*1.9);c.stroke();c.fillStyle='#35C7FF';c.fillRect(-s*.32,-s*1.62,s*.08,s*.1)};
R.villains.stagehand={name:'Stage hand',w:.9,h:1.9,
  tick(e,dt,A){const P=A.P;e.cd-=dt;e.arm=Math.max(0,(e.arm||0)-dt);if(e.cd<=0&&near(e,P,12)){e.cd=2.2;e.arm=.35;const d=side(e,P);e.dir=d;
    if(Math.random()<.5)A.shoot({x:e.x+d*.5,y:(e.y||0)+.3,vx:d*5,vy:0,roll:true,g:A.G,kind:'tape',r:.28});else A.shoot({x:e.x+d*.4,y:(e.y||0)+1.6,vx:d*4.5,vy:5.5,g:A.G*.5,kind:'tape',r:.28})}},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);crew(c,s,e);const a=(e.arm||0)>0?-1.3:.3;c.strokeStyle='#22264a';c.lineWidth=5;c.beginPath();c.moveTo(-s*.3,-s*1.3);c.lineTo(-s*.3+Math.sin(a)*s*.6,-s*1.3-Math.cos(a)*s*.5);c.stroke();c.restore()}};
R.villains.sweeper={name:'Stage hand',w:.9,h:1.9,
  tick(e,dt,A){e.ph=((e.ph||Math.random()*2)+dt)%2.6;const on=e.ph>1.6&&e.ph<2.3;e.warn=e.ph>1.2&&e.ph<=1.6;const y0=e.y||0;if(!on&&!e.warn&&A.P)e.dir=side(e,A.P);const d=e.dir||-1;
    e.zone=on?()=>d<0?[e.x-2.6,e.x-.3,y0,y0+.7]:[e.x+.3,e.x+2.6,y0,y0+.7]:null;if(on&&!e.sw){e.sw=1;if(A.P&&Math.abs(e.x-A.P.x)<10)window.mqArcadeTone&&mqArcadeTone(180,.12,.04)}if(!on)e.sw=0},
  draw(c,x,y,T,e,t){const s=T;c.save();c.translate(x,y);if((e.dir||-1)>0)c.scale(-1,1);crew(c,s,e);const on=!!e.zone;
    c.strokeStyle='#8B5A2B';c.lineWidth=4;c.beginPath();c.moveTo(-s*.3,-s*1.2);const bx=on?-s*2.4:e.warn?-s*.2:-s*.7,by=on?-s*.15:e.warn?-s*2.1:-s*.2;c.lineTo(bx,by);c.stroke();
    c.save();c.translate(bx,by);c.rotate(on?-.2:e.warn?2.6:.4);c.fillStyle='#FFD666';c.fillRect(-s*.32,-s*.06,s*.64,s*.3);c.strokeStyle='#c8a24a';c.lineWidth=1.5;for(let i=-3;i<=3;i++){c.beginPath();c.moveTo(i*s*.09,s*.2);c.lineTo(i*s*.11,s*.32);c.stroke()}c.restore();c.restore()}};
})();
