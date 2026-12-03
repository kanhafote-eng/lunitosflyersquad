/* Cosmic Circus Run · stage 2: Backstage. Behind the curtains: mirrors with light bulbs, costume racks and trunks; the stage hands want you out. */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const arc=(x0,x1,y0,top,n)=>Array.from({length:n},(_,i)=>{const k=i/(n-1);return{t:'coin',x:x0+(x1-x0)*k,y:y0+Math.sin(k*Math.PI)*(top-y0)}});
const row=(x0,x1,y,n)=>Array.from({length:n},(_,i)=>({t:'coin',x:x0+(x1-x0)*i/Math.max(1,n-1),y}));
R.scene({id:'backstage',order:2,name:'Backstage',
  theme:{sky:['#071233','#132a66'],
    backdrop(c,{W,H,T,cam,t,BASE}){
      const fold=T*.8,off=-(cam*.15)%fold;c.save();for(let x=off-fold;x<W+fold;x+=fold){const g=c.createLinearGradient(x,0,x+fold,0);g.addColorStop(0,'#0d2260');g.addColorStop(.5,'#1f4fa8');g.addColorStop(1,'#0d2260');c.fillStyle=g;c.fillRect(x,0,fold,BASE-T*4)}
      c.fillStyle='#FFD666';for(let x=off-fold;x<W+fold;x+=T*.3){c.beginPath();c.moveTo(x,BASE-T*4);c.lineTo(x+T*.15,BASE-T*3.7);c.lineTo(x+T*.3,BASE-T*4);c.fill()}c.restore();
      const span=T*10,o2=-(cam*.45)%span;c.save();for(let k=-1;k<Math.ceil(W/span)+1;k++){const x=o2+k*span;
        c.fillStyle='#0b1636';c.fillRect(x+T,BASE-T*3.6,T*2.6,T*2.2);c.fillStyle='rgba(140,180,255,.25)';c.fillRect(x+T*1.2,BASE-T*3.4,T*2.2,T*1.8);           // mirror
        for(let i=0;i<7;i++){const on=.6+.4*Math.abs(Math.sin(t*2+i+k));c.fillStyle=`rgba(255,230,140,${on})`;c.beginPath();c.arc(x+T*1.1+i*T*.4,BASE-T*3.65,T*.09,0,7);c.fill()}
        c.fillStyle='#3a2a1a';c.fillRect(x+T*.9,BASE-T*1.45,T*2.8,T*.15);                                                                   // make-up table
        c.strokeStyle='#c8a24a';c.lineWidth=3;c.beginPath();c.moveTo(x+T*5,BASE-T*.1);c.lineTo(x+T*5,BASE-T*3);c.lineTo(x+T*8,BASE-T*3);c.lineTo(x+T*8,BASE-T*.1);c.stroke();   // costume rack
        ['#1f4fa8','#FFD666','#35C7FF','#FFD666','#1f4fa8'].forEach((col,i)=>{c.fillStyle=col;c.beginPath();c.moveTo(x+T*(5.3+i*.55),BASE-T*2.9);c.lineTo(x+T*(5.05+i*.55),BASE-T*1.6);c.lineTo(x+T*(5.6+i*.55),BASE-T*1.6);c.fill()})}c.restore()},
    floor(c,x,y,w,h,T,g){if(g.p){c.fillStyle='#FFD666';c.fillRect(x,y,w,T*.2);c.fillStyle='#1f4fa8';c.fillRect(x,y+T*.2,w,T*.08);return}
      if(g.y>0){c.fillStyle='#1f4fa8';c.fillRect(x,y,w,h);c.strokeStyle='#FFD666';c.lineWidth=3;c.strokeRect(x+3,y+3,w-6,h-6);c.fillStyle='#FFD666';c.fillRect(x+w/2-T*.2,y+T*.3,T*.4,T*.15);return}  // costume trunks
      c.fillStyle='#6b4a22';c.fillRect(x,y,w,h);c.fillStyle='#8a6230';c.fillRect(x,y,w,T*.3);c.strokeStyle='rgba(0,0,0,.25)';c.lineWidth=1;for(let i=x-(x%(T*1.4));i<x+w;i+=T*1.4){c.beginPath();c.moveTo(Math.max(x,i),y);c.lineTo(Math.max(x,i),y+T*.3);c.stroke()}
      c.fillStyle='#35C7FF';for(let i=x-(x%(T*3));i<x+w;i+=T*3)c.fillRect(Math.max(x,i+T),y+T*.08,T*.5,T*.08)}},                                 // spike tape marks
  intro:'intro',finish:'finish',length:9,
  chunks:{
    intro:{len:12,items:row(6,10,.7,5)},
    props:{len:10,items:arc(3,7,.7,2.4,6)},
    trapdoor:{len:9,floor:[[0,3.5],[6,9]],items:arc(3,6.5,1,2.6,5)},
    trunks:{len:16,floor:[[0,4],[6,9,1.3],[9,11.5,2.5],[13.5,16]],items:[...row(6.5,8.5,2,3),...row(9.5,11,3.2,3)]},
    rigging:{len:14,floor:[[0,14],[3,6,1.7,'p'],[7.5,10.5,3,'p']],items:[...row(3.5,5.5,2.4,3),...row(8,10,3.7,3)]},
    mattress:{len:15,floor:[[0,15],[7,11.5,4.6,'p']],items:[{t:'tramp',x:4.5},...row(7.6,11,5.3,4),{t:'friend',x:10.2,y:4.6}]},
    sandbag:{len:16,floor:[[0,4],[11.5,16]],items:[{t:'trapeze',x:7,y:5.3,len:3},...arc(4.5,11,2.6,4.2,6)]},
    stagehand:{len:16,items:[{t:'stagehand',x:12},...row(3,6,.7,4)]},
    sweeper:{len:15,items:[{t:'sweeper',x:10},...arc(5,9,1,2.6,4)]},
    crew:{len:20,floor:[[0,8],[8,12,1.3],[12,20]],items:[{t:'sweeper',x:5},{t:'stagehand',x:16},...row(8.5,11.5,2,4)]},
    magician:{len:16,items:[{t:'magician',x:12},...row(3,6,.7,4)]},
    friend:{len:12,floor:[[0,5],[5,8,1.3],[8,12]],items:[{t:'friend',x:6.5,y:1.3},...row(1,4,.7,3)]},
    finish:{len:9,items:[{t:'flag',x:5},...row(1.5,4,.7,4)]}},
  pool:[['props',0,1],['trapdoor',0,2],['trunks',0,1.5],['rigging',.25,1.2],['mattress',.25,1.2],['sandbag',.5,1.3],['stagehand',.25,1.5],['sweeper',.5,1.4],['crew',1,1.1],['magician',.75,1],['friend',.25,.8]]});
})();
