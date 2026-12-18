/* MondQuest · the buttons of the Moon menu, in their default order. Shared by the game and the admin page (Admin > Menu),
   where the order, the groups, hidden buttons and the small line under each one can be changed. */
window.MQ_MENU={groups:['Help Zirkus Mond','Play & more','Me'],items:[
 {id:'pickup',g:0,ic:'tent',title:'Get material',sub:'Free flyers at the circus',attrs:'data-view="q-get"'},
 {id:'drop',g:0,ic:'flyer',title:'I left flyers',sub:'Tell us where',attrs:'data-view="q-flyers"'},
 {id:'poster',g:0,ic:'poster',title:'I put up a poster',sub:'Tell us where',attrs:'data-view="q-poster"'},
 {id:'stickers',g:0,ic:'sticker',title:'I stuck stickers',sub:'Tell us where',attrs:'data-view="q-stickers"'},
 {id:'spotted',g:0,ic:'scope',title:'I found a sticker',sub:'Snap a photo',attrs:'data-view="q-found"'},
 {id:'discover',g:0,ic:'pin',title:'Add a place',sub:'A café, shop or bar',attrs:'data-view="q-place"'},
 {id:'mini',g:1,ic:'tent',title:'Mond Mini Land',sub:'Your own circus park',attrs:'data-view="mini"'},
 {id:'gallery',g:1,ic:'frame',title:'Sticker Gallery',sub:'Photos & stars',attrs:'data-view="gallery"'},
 {id:'places',g:1,ic:'globe',title:'Places',sub:'Every place on a list',attrs:'data-view="places"'},
 {id:'ranking',g:1,ic:'trophy',title:'Ranking',sub:'Top couriers',attrs:'data-view="ranking"'},
 {id:'players',g:1,ic:'user',title:'Online Players',sub:'See who’s out now',attrs:'data-view="players"'},
 {id:'activity',g:1,ic:'bell',title:'Activity',sub:'What others did lately',attrs:'data-view="announcements"'},
 {id:'cargo',g:2,ic:'container',title:'Cargo',sub:'Outfits, gadgets, prizes',attrs:'data-view="shop"'},
 {id:'profile',g:2,ic:'mask',title:'Profile',sub:'Your Lunito & stats',attrs:'data-view="courier"'},
 {id:'settings',g:2,ic:'gear',title:'Settings',sub:'Map, privacy, how to play',attrs:'data-view="settings"'}],
 /* the layout saved in Admin > Menu, applied over the defaults: unknown buttons are skipped, new ones keep their default group */
 apply(L){const M=window.MQ_MENU,byId={};M.items.forEach(i=>byId[i.id]=i);
  /* build 60: a layout saved before the simpler menu (it still has the old Missions button) is ignored, so everyone gets the new menu */
  if(L&&JSON.stringify(L).indexOf('"missions"')>=0)L=null;
  const hidden=new Set(L&&Array.isArray(L.hidden)?L.hidden:[]),subs=L&&L.subs||{},seen=new Set();
  const groups=(L&&Array.isArray(L.groups)&&L.groups.length?L.groups.slice(0,4):M.groups.map((n,g)=>({name:n,items:M.items.filter(i=>i.g===g).map(i=>i.id)})))
    .map(gr=>({name:String(gr.name||'').slice(0,30)||'Menu',items:(gr.items||[]).filter(id=>byId[id]&&!hidden.has(id)&&!seen.has(id)&&seen.add(id))}));
  M.items.forEach(i=>{if(seen.has(i.id)||hidden.has(i.id))return;const gname=M.groups[i.g];const gr=groups.find(x=>x.name===gname)||groups[Math.min(i.g,groups.length-1)];gr.items.push(i.id);seen.add(i.id)});
  return groups.filter(g=>g.items.length).map(g=>({name:g.name,items:g.items.map(id=>Object.assign({},byId[id],subs[id]?{sub:String(subs[id]).slice(0,60)}:{}))}))}};
