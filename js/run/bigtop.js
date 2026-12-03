/* Cosmic Circus Run · stage 1: The Big Top. A stage is data: chunks (pieces of course) + a pool saying how often each appears.
   floor: [from, to, height, 'p' for a thin platform]  ·  items: coin, tramp, trapeze, friend (a caged Lunito), flag, villains (ringmaster, strongman, tamer). Units are tiles (about 1/11 of the screen height). */
(function(){'use strict';const R=window.MQRun;if(!R)return;
const arc=(x0,x1,y0,top,n)=>Array.from({length:n},(_,i)=>{const k=i/(n-1);return{t:'coin',x:x0+(x1-x0)*k,y:y0+Math.sin(k*Math.PI)*(top-y0)}});
const row=(x0,x1,y,n)=>Array.from({length:n},(_,i)=>({t:'coin',x:x0+(x1-x0)*i/Math.max(1,n-1),y}));
R.scene({id:'bigtop',order:1,name:'The Big Top',
  theme:{sky:['#0a1a4a','#1f3d8f'],
    backdrop(c,{W,H,T,cam,t,BASE}){const off=-(cam*.25)%(T*14);for(let k=-1;k<3;k++){const x=off+k*T*14;c.save();c.globalAlpha=.25;
        for(let i=0;i<8;i++){c.fillStyle=i%2?'#1f4fa8':'#FFD666';c.beginPath();c.moveTo(x+T*7,BASE-T*6.5);c.lineTo(x+i*T*1.75,BASE-T*2.2);c.lineTo(x+(i+1)*T*1.75,BASE-T*2.2);c.fill()}
        c.fillStyle='#FFD666';c.fillRect(x+T*6.9,BASE-T*7.3,T*.2,T*.8);c.restore()}
      c.save();c.globalAlpha=.09;for(let i=0;i<6;i++){const lx=((i*W/5-cam*.4)%W+W)%W;c.fillStyle='#FFD666';c.beginPath();c.moveTo(lx,0);c.lineTo(lx-T*1.2,BASE);c.lineTo(lx+T*1.2,BASE);c.fill()}c.restore()},
    floor(c,x,y,w,h,T,g){if(g.p){c.fillStyle='#FFD666';c.fillRect(x,y,w,T*.22);c.fillStyle='#c8a24a';c.fillRect(x,y+T*.22,w,T*.1);return}
      c.fillStyle='#132f6e';c.fillRect(x,y,w,h);c.fillStyle='#1f4fa8';c.fillRect(x,y,w,T*.35);c.fillStyle='#FFD666';for(let i=x-(x%(T*.7));i<x+w;i+=T*.7)c.fillRect(Math.max(x,i),y,Math.min(T*.35,x+w-i),T*.35);c.fillStyle='rgba(255,255,255,.25)';c.fillRect(x,y,w,3)}},
  intro:'intro',finish:'finish',length:9,
  chunks:{
    intro:{len:12,items:row(6,10,.7,5)},
    coins:{len:10,items:arc(3,7,.7,2.4,6)},
    pit:{len:9,floor:[[0,3.5],[6,9]],items:arc(3,6.5,1,2.6,5)},
    pits:{len:13,floor:[[0,3],[5.4,7.6],[10,13]],items:[...arc(2.6,5.8,1,2.4,4),...arc(7.2,10.4,1,2.4,4)]},
    platforms:{len:14,floor:[[0,14],[3,6,1.7,'p'],[7.5,10.5,3,'p']],items:[...row(3.5,5.5,2.4,3),...row(8,10,3.7,3)]},
    steps:{len:15,floor:[[0,3.5],[5.5,8.5,1.2],[10.5,15,2.2]],items:[...row(6,8,1.9,3),...row(11,14,2.9,4)]},
    trampoline:{len:15,floor:[[0,15],[7,11.5,4.6,'p']],items:[{t:'tramp',x:4.5},...row(7.6,11,5.3,4),{t:'friend',x:10.2,y:4.6}]},
    trapeze:{len:16,floor:[[0,4],[11.5,16]],items:[{t:'trapeze',x:7,y:5.3,len:3},...arc(4.5,11,2.6,4.2,6)]},
    trapezes:{len:24,floor:[[0,4],[19.5,24]],items:[{t:'trapeze',x:7,y:5.3,len:3},{t:'trapeze',x:14,y:5.3,len:3},...arc(9,13,3,4.3,4)]},
    ringmaster:{len:16,items:[{t:'ringmaster',x:12},...row(4,7,.7,4)]},
    strongman:{len:16,items:[{t:'strongman',x:12.5},...row(3,6,.7,4)]},
    tamer:{len:15,items:[{t:'tamer',x:11},...arc(6.5,10,1.2,2.8,4)]},
    magician:{len:16,items:[{t:'magician',x:12},...row(3,6,.7,4)]},
    balancer:{len:18,items:[{t:'balancer',x:11},...arc(4,8,1.2,3,4)]},
    friend:{len:10,items:[{t:'friend',x:6},...row(2,4,.7,3)]},
    finish:{len:9,items:[{t:'flag',x:5},...row(1.5,4,.7,4)]}},
  // [chunk, from progress, weight]  (progress grows with chunks played and laps)
  pool:[['coins',0,1],['pit',0,2],['pits',.5,1.5],['platforms',0,1.5],['steps',.5,1.2],['trampoline',.25,1.3],['trapeze',.5,1.5],['trapezes',1.2,1],['ringmaster',.5,1.3],['strongman',.75,1.2],['tamer',1,1.2],['magician',.75,1.2],['balancer',1,1.1],['friend',.25,.8]]});
})();
