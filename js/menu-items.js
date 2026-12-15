/* MondQuest · the buttons of the Moon menu, in their default order. Shared by the game and the admin page (Admin > Menu),
   where the order, the groups, hidden buttons and the small line under each one can be changed. */
window.MQ_MENU={groups:['Play','Explore','My stuff'],items:[
 {id:'pickup',g:0,ic:'tent',title:'Pick up Material',sub:'Grab your material',attrs:'data-view="pickup"'},
 {id:'drop',g:0,ic:'flyer',title:'Drop off Flyers',sub:'Leave them at a place',attrs:'data-action="mission" data-kind="drop"'},
 {id:'poster',g:0,ic:'poster',title:'Put up Poster',sub:'Hang one up',attrs:'data-action="mission" data-kind="poster"'},
 {id:'stickers',g:0,ic:'sticker',title:'Stick Stickers',sub:'Place them around town',attrs:'data-action="mission" data-kind="stickers"'},
 {id:'spotted',g:0,ic:'scope',title:'Find a Sticker',sub:'Spotted one? Share it',attrs:'data-action="mission" data-kind="spotted"'},
 {id:'discover',g:0,ic:'pin',title:'Add New Location',sub:'Suggest a new spot',attrs:'data-action="mission" data-kind="discover"'},
 {id:'mini',g:1,ic:'tent',title:'Mond Mini Land',sub:'Run your own little circus',attrs:'data-view="mini"'},
 {id:'gallery',g:1,ic:'frame',title:'Sticker Gallery',sub:'Photos & stars',attrs:'data-view="gallery"'},
 {id:'missions',g:1,ic:'star',title:'Missions',sub:'Today’s goals and rewards',attrs:'data-view="missions"'},
 {id:'places',g:1,ic:'globe',title:'Places & Route',sub:'Stops & adventures',attrs:'data-view="places"'},
 {id:'ranking',g:1,ic:'trophy',title:'Ranking',sub:'Top couriers',attrs:'data-view="ranking"'},
 {id:'players',g:1,ic:'user',title:'Online Players',sub:'See who’s out now',attrs:'data-view="players"'},
 {id:'activity',g:1,ic:'bell',title:'Activity',sub:'What others did lately',attrs:'data-view="announcements"'},
 {id:'cargo',g:2,ic:'container',title:'Cargo',sub:'Bag, outfits, gadgets',attrs:'data-view="shop"'},
 {id:'profile',g:2,ic:'mask',title:'Profile',sub:'Your Lunito & stats',attrs:'data-view="courier"'},
 {id:'settings',g:2,ic:'gear',title:'Settings',sub:'Map, privacy, how to play',attrs:'data-view="settings"'}],
 /* the layout saved in Admin > Menu, applied over the defaults: unknown buttons are skipped, new ones keep their default group */
 apply(L){const M=window.MQ_MENU,byId={};M.items.forEach(i=>byId[i.id]=i);
  const hidden=new Set(L&&Array.isArray(L.hidden)?L.hidden:[]),subs=L&&L.subs||{},seen=new Set();
  const groups=(L&&Array.isArray(L.groups)&&L.groups.length?L.groups.slice(0,4):M.groups.map((n,g)=>({name:n,items:M.items.filter(i=>i.g===g).map(i=>i.id)})))
    .map(gr=>({name:String(gr.name||'').slice(0,30)||'Menu',items:(gr.items||[]).filter(id=>byId[id]&&!hidden.has(id)&&!seen.has(id)&&seen.add(id))}));
  M.items.forEach(i=>{if(seen.has(i.id)||hidden.has(i.id))return;const gname=M.groups[i.g];const gr=groups.find(x=>x.name===gname)||groups[Math.min(i.g,groups.length-1)];gr.items.push(i.id);seen.add(i.id)});
  return groups.filter(g=>g.items.length).map(g=>({name:g.name,items:g.items.map(id=>Object.assign({},byId[id],subs[id]?{sub:String(subs[id]).slice(0,60)}:{}))}))}};
