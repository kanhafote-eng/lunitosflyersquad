'use strict';
/* Pickup QR codes for admin.html and staff.html: create, pause, expire, delete, print an A4 poster. */
const QrPanel={
 GAME:'https://mondquest.zirkusmond.de/',
 async lib(){if(window.qrcode)return;await new Promise((ok,no)=>{const s=document.createElement('script');s.src='vendor/qr/qrcode.js';s.onload=ok;s.onerror=()=>no(new Error('QR library missing'));document.head.appendChild(s)})},
 url(t){return QrPanel.GAME+'?qr='+encodeURIComponent(t)},
 svg(text,cell){const q=qrcode(0,'M');q.addData(text);q.make();return q.createSvgTag({cellSize:cell||6,margin:2,scalable:true})},
 async points(){try{const c=await (await fetch((window.MQ_CONFIG||{}).sheetUrl+'?action=config')).json();return [{id:'hq',name:'Zirkus Mond HQ'}].concat((c.pickuppoints||[]).filter(p=>!p.main&&p.id!=='hq').map(p=>({id:p.id,name:p.name})))}catch(e){return [{id:'hq',name:'Zirkus Mond HQ'}]}},
 async view(body){
  body.innerHTML='<div class="card"><p class="hint">Loading…</p></div>';
  let r={codes:[]},pts=[];try{[r,pts]=await Promise.all([Api.call('staffQr'),QrPanel.points()]);await QrPanel.lib()}catch(e){body.innerHTML=`<div class="card"><p class="hint warn">${esc(e.message)}</p></div>`;return}
  const pn=id=>(pts.find(p=>p.id===id)||{name:id}).name,now=Date.now();
  const day=t=>new Date(t).toLocaleDateString('en-GB',{day:'numeric',month:'short',year:'numeric',timeZone:'Europe/Berlin'});
  const st=q=>!q.active?'Paused':q.expires&&now>q.expires?'Expired':q.expires?'Active until '+day(q.expires):'Active';
  body.innerHTML=`<div class="card"><h2>New pickup QR</h2><p class="hint">Print it and leave it where the material is. Players scan it in the game (Pick up Material → Scan) and take what they need, up to the maximum, ${r.limit||3} times a day. Pickups by QR give material, no Mondinos: those come when they distribute.</p>
   <div class="fields"><label>Name (only for you)<input id="qr-n" maxlength="60" placeholder="e.g. HQ entrance table"></label>
   <label>Pickup place<select id="qr-p">${pts.map(p=>`<option value="${esc(p.id)}">${esc(p.name)}</option>`).join('')}</select></label>
   <label>Max flyers per scan<input id="qr-f" type="number" min="0" max="50" value="50"></label><label>Max posters per scan<input id="qr-po" type="number" min="0" max="10" value="10"></label><label>Max stickers per scan<input id="qr-s" type="number" min="0" max="15" value="15"></label>
   <label>Expires on (optional)<input id="qr-e" type="date"></label></div>
   <div class="row"><button type="button" class="primary" id="qr-add">Create QR</button></div></div>
   <div class="card"><h2>Pickup QR codes</h2>${r.codes.length?r.codes.map(q=>`<div class="card flat" style="margin:10px 0;display:flex;gap:12px;align-items:center;flex-wrap:wrap;opacity:${st(q)==='Active'||/until/.test(st(q))?1:.55}">
     <div style="width:84px;height:84px;background:#fff;border-radius:8px;padding:4px">${QrPanel.svg(QrPanel.url(q.token),3)}</div>
     <div style="flex:1;min-width:180px"><b>${esc(q.name)}</b><div class="hint">${esc(pn(q.point))} · up to ${q.flyers} flyers, ${q.posters} posters, ${q.stickers} stickers</div><div class="hint">${esc(st(q))} · code ${esc(q.token)} · made by ${esc(q.by)}</div></div>
     <div class="row"><button type="button" class="primary" data-qp="${esc(q.id)}">Print poster</button><button type="button" data-qa="${esc(q.id)}">${q.active?'Pause':'Activate'}</button><button type="button" data-qx="${esc(q.id)}">Expiry</button><button type="button" class="bad" data-qd="${esc(q.id)}">Delete</button></div></div>`).join(''):'<p class="hint">No pickup QR codes yet.</p>'}</div>`;
  const find=id=>r.codes.find(q=>q.id===id);
  const save=async q=>{try{await Api.call('staffQr',{save:q});toast('Saved');QrPanel.view(body)}catch(e){toast(e.message,1)}};
  const endOf=d=>{const [Y,M,D]=d.split('-').map(Number),g=Date.UTC(Y,M-1,D,23,59),f=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Berlin',hourCycle:'h23',year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'}),p=Object.fromEntries(f.formatToParts(new Date(g)).map(x=>[x.type,x.value]));return g-(Date.UTC(+p.year,+p.month-1,+p.day,+p.hour,+p.minute)-g)};
  $('#qr-add').onclick=()=>{const e=$('#qr-e').value;save({name:$('#qr-n').value.trim()||'Pickup',point:$('#qr-p').value,flyers:+$('#qr-f').value,posters:+$('#qr-po').value,stickers:+$('#qr-s').value,expires:e?endOf(e):0,active:true})};
  body.querySelectorAll('[data-qa]').forEach(b=>b.onclick=()=>{const q=find(b.dataset.qa);save({...q,active:!q.active})});
  body.querySelectorAll('[data-qx]').forEach(b=>b.onclick=()=>{const q=find(b.dataset.qx);const v=prompt('Expires on (YYYY-MM-DD). Leave empty for no expiry.',q.expires?new Date(q.expires).toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}):'');if(v===null)return;if(v&&!/^\d{4}-\d{2}-\d{2}$/.test(v.trim())){toast('Use the format 2026-12-31',1);return}save({...q,expires:v.trim()?endOf(v.trim()):0})});
  body.querySelectorAll('[data-qd]').forEach(b=>b.onclick=async()=>{if(!confirm('Delete this QR? Printed posters with it stop working.'))return;try{await Api.call('staffQr',{remove:b.dataset.qd});QrPanel.view(body)}catch(e){toast(e.message,1)}});
  body.querySelectorAll('[data-qp]').forEach(b=>b.onclick=()=>QrPanel.poster(find(b.dataset.qp)));
 },
 poster(q){const A=p=>new URL(p,location.href).href,site=new URL('./',location.href).href.replace(/^https?:\/\//,'').replace(/\/$/,'');
  const w=window.open('','_blank');if(!w){toast('Allow pop-ups to print the poster.',1);return}
  w.document.write(`<!doctype html><html><head><meta charset="utf-8"><title>MondQuest pickup poster</title><style>
  @page{size:A4;margin:0}*{box-sizing:border-box}body{margin:0;font-family:system-ui,-apple-system,"Segoe UI",sans-serif;color:#1b1446}
  .p{width:210mm;height:297mm;padding:14mm 16mm;display:flex;flex-direction:column;align-items:center;position:relative;overflow:hidden}
  .top{display:flex;align-items:center;gap:6mm}.top img{width:30mm;height:30mm}.top h1{margin:0;font-size:13mm;line-height:1;letter-spacing:.02em}.top small{display:block;font-size:5mm;letter-spacing:.3em;color:#c57d00;margin-top:2mm}
  .qr{margin:9mm 0 3mm;width:95mm;height:95mm;padding:4mm;border:2.2mm solid #F6AE1E;border-radius:6mm}.qr svg{width:100%;height:100%;display:block}
  .code{font-size:4.2mm;letter-spacing:.25em;color:#555}
  .steps{list-style:none;margin:7mm 0 0;padding:0;width:100%;display:grid;gap:4.5mm}.steps li{display:flex;align-items:center;gap:5mm;font-size:7mm;font-weight:800}.steps span.n{flex:0 0 13mm;height:13mm;border-radius:50%;background:#F6AE1E;color:#fff;display:grid;place-items:center;font-size:7mm}.steps small{display:block;font-size:4.2mm;font-weight:500;color:#444;margin-top:1mm}
  .lun{position:absolute;right:12mm;bottom:44mm;width:40mm}.coins img{position:absolute;width:13mm}.c1{left:16mm;bottom:52mm}.c2{left:32mm;bottom:45mm;width:10mm!important}.c3{right:54mm;bottom:78mm;width:9mm!important}
  .foot{position:absolute;bottom:9mm;left:16mm;right:16mm;display:flex;align-items:center;gap:5mm;padding-top:4mm;border-top:.5mm dashed #ccc}
  .foot .mini{flex:0 0 28mm;width:28mm;height:28mm}.foot .mini svg{width:100%;height:100%;display:block}
  .foot b{display:block;font-size:5.4mm}.foot .url{display:block;font-size:6.4mm;font-weight:800;color:#c57d00;margin:.6mm 0}.foot small{display:block;font-size:3.6mm;color:#555}
  @media screen{body{background:#ddd}.p{background:#fff;margin:10px auto;box-shadow:0 2px 12px #0003}}</style></head><body><div class="p">
  <div class="top"><img src="${A('assets/zm-logo.png')}" alt="Zirkus Mond"><div><h1>Lunito<br>pickup point</h1><small>ZIRKUS MOND · MONDQUEST</small></div></div>
  <div class="qr">${QrPanel.svg(QrPanel.url(q.token),8)}</div><div class="code">CODE ${q.token}</div>
  <ol class="steps"><li><span class="n">1</span><div>Scan this code<small>Open MondQuest → Pick up Material → Scan pickup QR</small></div></li>
  <li><span class="n">2</span><div>Pick up your material<small>Flyers, posters and stickers: take what you will really hand out</small></div></li>
  <li><span class="n">3</span><div>Distribute &amp; earn Mondinos<small>Log every drop in the game and climb the ranking</small></div></li></ol>
  <img class="lun" src="${A('assets/poster-lunito.svg')}" alt=""><div class="coins"><img class="c1" src="${A('assets/mondino.svg')}" alt=""><img class="c2" src="${A('assets/mondino.svg')}" alt=""><img class="c3" src="${A('assets/mondino.svg')}" alt=""></div>
  <div class="foot"><div class="mini">${QrPanel.svg(QrPanel.GAME,4)}</div><div><b>New here? Play MondQuest</b><span class="url">${QrPanel.GAME}</span><small>Scan this small code to create your Lunito, then scan the big code to pick up material.</small></div></div></div>
  <script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></body></html>`);w.document.close()}
};
