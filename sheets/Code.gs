/**
 * MondQuest backend (Google Apps Script web app) - Zirkus Mond
 * Script properties required: WRITE_KEY, STAFF_PIN, ADMIN_PIN
 * Deploy as web app: Execute as ME, access ANYONE.
 */
var TABS_PUBLIC = ['Config','Combos','Rewards','Cosmetics','Gadgets','Ranks','Places','News','Banners'];
var EDITABLE = ['Config','Combos','Rewards','Cosmetics','Gadgets','Ranks','Places','News'];
var MAX_ENTRIES = 200;

function out_(o){ return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON); }
function prop_(k){ return PropertiesService.getScriptProperties().getProperty(k) || ''; }
function ss_(){ return SpreadsheetApp.getActiveSpreadsheet(); }
function sh_(n){ var s = ss_().getSheetByName(n); if(!s) throw new Error('Missing tab '+n); return s; }
function table_(n){
  var v = sh_(n).getDataRange().getValues(); if(!v.length) return {h:[],rows:[]};
  var h = v[0].map(String), rows = [];
  for(var i=1;i<v.length;i++){ var o={}; var empty=true;
    for(var j=0;j<h.length;j++){ o[h[j]]=v[i][j]; if(v[i][j]!=='' && v[i][j]!==null) empty=false; }
    if(!empty){ o._row=i+1; rows.push(o); } }
  return {h:h,rows:rows};
}
function strip_(rows){ return rows.map(function(r){ var o={}; for(var k in r) if(k!=='_row') o[k]=r[k]; return o; }); }
function bool_(v){ return v===true || String(v).toUpperCase()==='TRUE'; }
function now_(){ return new Date().toISOString(); }
function clean_(s,n){ return String(s==null?'':s).replace(/[\u0000-\u001f]/g,' ').slice(0,n||200); }
function safeCell_(v){ // block formula injection
  if(typeof v==='string' && /^[=+@\-]/.test(v) && isNaN(Number(v))) return "'"+v; return v; }

function publicConfig_(){
  var cache = CacheService.getScriptCache(), c = cache.get('cfg');
  // cfgv lives in the shared store, so a change made on one server instance clears the cached copy on every instance
  var ver = String(cache.get('cfgv')||'0');
  if(c){ try{ var hit = JSON.parse(c); if(hit._v===ver) return hit; }catch(e){} }
  schema_();
  var o = {ok:true, updatedAt:now_(), _v:ver};
  TABS_PUBLIC.forEach(function(n){ o[n.toLowerCase()] = strip_(table_(n).rows); });
  o.rewards = o.rewards.filter(function(r){return bool_(r.active);});
  o.cosmetics = o.cosmetics.filter(function(r){return bool_(r.active);});
  o.gadgets = o.gadgets.filter(function(r){return bool_(r.active);});
  o.news = o.news.filter(function(r){return bool_(r.active);});
  o.chatEnabled = bool_((findRow_('Config','Key','chat.enabled')||{}).Value);
  o.pickuppoints = pickupPointsList_(true);
  o.banners = o.banners.filter(function(r){return bool_(r.active) && Number(r.endsAt)>Date.now();});
  o.places = o.places.filter(function(r){return bool_(r.active) && (String(r.status)==='approved' || String(r.status)==='unverified');}).map(function(r){ r.verified = String(r.status)==='approved'; return r; });
  try{ cache.put('cfg', JSON.stringify(o), 60); }catch(e){}
  return o;
}

// Extra flyer pickup points, set in Admin > Pickup points. Stored as JSON in Config (key pickup.points), no new table needed.
function cleanPoint_(p, i){
  p = p || {}; var lat = Number(p.lat), lng = Number(p.lng);
  var col = /^#[0-9a-fA-F]{6}$/.test(String(p.color||'')) ? String(p.color) : '#35E6FF';
  var id = String(p.id||'').replace(/[^a-zA-Z0-9_-]/g,'').slice(0,24) || ('pp'+Date.now().toString(36)+i);
  return { id:id, name:clean_(p.name,60), address:clean_(p.address,120), note:clean_(p.note,160), color:col,
    lat: isFinite(lat) && Math.abs(lat)<=90 ? lat : null, lng: isFinite(lng) && Math.abs(lng)<=180 ? lng : null,
    active: p.active===false || String(p.active)==='false' ? false : true, main: id==='hq' };
}
function pickupPointsList_(onlyActive){
  var r = findRow_('Config','Key','pickup.points'), arr = [];
  try{ arr = r && r.Value ? JSON.parse(String(r.Value)) : []; }catch(e){ arr = []; }
  if(!Array.isArray(arr)) arr = [];
  arr = arr.slice(0,30).map(cleanPoint_).filter(function(p){ return p.lat!=null && p.lng!=null && (p.name || p.main); });
  return onlyActive ? arr.filter(function(p){ return p.active; }) : arr;
}
function bust_(){ var c = CacheService.getScriptCache(); c.remove('cfg'); c.put('cfgv', String(Date.now()), 86400); }

function doGet(e){
  try{
    var a = (e.parameter && e.parameter.action) || 'config';
    if(a==='config') return out_(publicConfig_());
    return out_({ok:false,error:'unknown action'});
  }catch(err){ return out_({ok:false,error:String(err.message||err)}); }
}

function doPost(e){
  var lock = LockService.getScriptLock();
  try{
    lock.waitLock(20000);
    var req = JSON.parse(e.postData.contents);
    var a = req.action, role = auth_(req, a);
    var h = HANDLERS[a]; if(!h) return out_({ok:false,error:'unknown action'});
    if(role==='player'){
      var pc = (req.player && req.player.code) || req.code;
      if(pc && validCode_(pc)){ var pw = findRow_('Players','Code',pc);
        if(pw && String(pw.Access)==='banned') return out_({ok:false, banned:true, error:'This Lunito has been removed from MondQuest.'}); }
    }
    return out_(h(req, role));
  }catch(err){ return out_({ok:false,error:String(err.message||err)}); }
  finally{ try{lock.releaseLock();}catch(x){} }
}

var ACTION_ROLE = { sync:'player', pull:'player',
  staffLookup:'staff', staffQr:'staff', qrClaim:'player', arcadeStart:'player', arcadeEnd:'player', arcadeTop:'player', arcadeInfo:'player', adminMenu:'admin', adminMenuSave:'admin', passStart:'player', passJoin:'player', passBeat:'player', miniLoad:'player', miniPrice:'player', miniBuild:'player', miniPath:'player', miniDemolish:'player', miniBuyLot:'player', miniClear:'player', miniShow:'player', miniStaff:'player', miniExchange:'player', parkTop:'player', parkVisit:'player', adminDiag:'admin', adminDiagClear:'admin', staffGrant:'staff', staffRedemptions:'staff', staffHandle:'staff',
  adminGet:'admin', adminSave:'admin', adminPlayers:'admin', adminSetTrust:'admin', adminReviewPlace:'admin', adminGrant:'admin', adminLog:'admin', adminStats:'admin', adminPlayerSave:'admin', adminPlayerDelete:'admin', adminPhotoDelete:'admin', adminDrops:'admin', adminDropUndo:'admin', adminSightOrphans:'admin', adminSightDelete:'admin',
  presenceSync:'player', placeEdit:'player', playerRestore:'player', staffPickups:'staff', staffPickupHandle:'staff', adminImportPlaces:'admin',
  photoUpload:'player', staffSetAge:'staff', adminPhotos:'admin', adminPhotoPick:'admin',
  adminBanner:'admin', adminBannerStop:'admin', adminBanners:'admin',
  chatSync:'player', flagPlace:'player', act:'player', ranking:'player', adminFlags:'admin', adminFlagResolve:'admin', worldPost:'player', worldGet:'player', worldThumb:'player', worldPhoto:'player', sightDelete:'player', sightMove:'player', nearestSight:'player', adminSightMove:'admin', galleryGet:'player', photoStar:'player', recoverPlayer:'player', adminChat:'admin', adminEvents:'admin', adminPickupPoints:'admin', adminChatSetting:'admin', adminChatHide:'admin', adminSetAccess:'admin' };

function auth_(req, a){
  var need = ACTION_ROLE[a]; if(!need) throw new Error('unknown action');
  if(need==='player'){
    var k = prop_('WRITE_KEY'); if(!k || req.key!==k) throw new Error('bad key');
    return 'player';
  }
  var cache = CacheService.getScriptCache(), fails = Number(cache.get('pinfails')||0);
  if(fails>=8) throw new Error('Too many wrong PINs. Wait 10 minutes.');
  var pin = String(req.pin||''), admin = prop_('ADMIN_PIN'), staff = prop_('STAFF_PIN');
  var role = (admin && pin===admin) ? 'admin' : (staff && pin===staff ? 'staff' : '');
  if(!role || (need==='admin' && role!=='admin')){
    cache.put('pinfails', String(fails+1), 600); throw new Error('Wrong PIN');
  }
  return role;
}

function appendObj_(name, o){
  var s = sh_(name), h = s.getRange(1,1,1,s.getLastColumn()).getValues()[0];
  s.appendRow(h.map(function(k){ return o[k]===undefined?'':safeCell_(o[k]); }));
}
function findRow_(name, col, val){
  var t = table_(name); for(var i=0;i<t.rows.length;i++) if(String(t.rows[i][col])===String(val)) return t.rows[i]; return null;
}
function setCells_(name, row, o){
  var s = sh_(name), h = s.getRange(1,1,1,s.getLastColumn()).getValues()[0];
  for(var k in o){ var c = h.indexOf(k); if(c>=0) s.getRange(row, c+1).setValue(safeCell_(o[k])); }
}
function validCode_(c){ return /^[A-Za-z0-9\-]{3,24}$/.test(String(c||'')); }

var PLACE_TYPES = ['restaurant','cafe','bar','späti','shop','kindergarten','social','studio','rehearsal','cultural','other'];
var TAB_HEADERS = {
  Pickups:['ReqId','PlayerCode','PlayerName','Flyers','Posters','Stickers','Status','RequestedAt','UpdatedAt','HandledBy','StaffNote'],
  Presence:['Code','Name','Lat','Lng','Look','UpdatedAt'],
  Photos:['PhotoId','FileId','Url','Nick','PlayerCode','Country','City','Consent','UploadedAt','Pick'],
  Banners:['id','emoji','text','startsAt','endsAt','active'],
  Chat:['MsgId','PlayerCode','Name','Look','Text','At','Hidden'],
  World:['Id','Kind','PlaceId','Lat','Lng','Nick','PlayerCode','Flyers','Posters','Stickers','Text','Country','At','Hidden','Rep'],
  Thumbs:['Id','Data'],
  Flags:['Id','PlaceId','PlaceName','PlayerCode','Nick','Reason','At','Status']
};
// Adds a column to an existing tab when it is missing (older sheets keep working). fill(row) may return a starting value per row.
function ensureCol_(tab, head, fill){
  var s = ss_().getSheetByName(tab); if(!s) return;
  var lc = s.getLastColumn(), h = s.getRange(1,1,1,lc).getValues()[0].map(String);
  if(h.indexOf(head)>=0) return;
  s.getRange(1,lc+1).setValue(head);
  if(fill){ var v = s.getDataRange().getValues();
    for(var i=1;i<v.length;i++){ var o={}; for(var j=0;j<h.length;j++) o[h[j]]=v[i][j]; var x=fill(o); if(x!=='' && x!=null) s.getRange(i+1,lc+1).setValue(x); } }
}
function schema_(){
  var cache = CacheService.getScriptCache(); if(cache.get('schema7')) return;
  ensureCol_('Players','Age');
  ensure_('Banners'); ensure_('Photos'); ensure_('Chat'); ensure_('World'); ensure_('Thumbs'); ensure_('Flags');
  ensureCol_('Players','Access'); ensureCol_('Players','Extras'); ensureCol_('Players','State'); ensureCol_('World','Rep');
  if(!findRow_('Config','Key','chat.enabled')) appendObj_('Config',{Key:'chat.enabled',Value:'FALSE','What it does':'Moon chat on (TRUE) or off (FALSE). Easier to change in Admin > Chat.'});
  cache.put('schema7','1',21600);
}
// Creates Pickups / Presence on first use, so older sheets keep working without manual steps.
function ensure_(name){
  var s = ss_().getSheetByName(name);
  if(!s){ s = ss_().insertSheet(name); s.appendRow(TAB_HEADERS[name]); s.setFrozenRows(1);  }
  return s;
}
function ms_(v){ var t = (v instanceof Date) ? v.getTime() : new Date(String(v||'')).getTime(); return isFinite(t) ? t : 0; }
function lookJson_(l){ var o = {}; try{ if(typeof l==='string') l = JSON.parse(l); }catch(e){ l = {}; }
  if(l && typeof l==='object'){ var n = 0; for(var k in l){ if(n>=14) break; var v = l[k];
    if(/^[A-Za-z]{1,20}$/.test(k) && (typeof v==='number' || (typeof v==='string' && /^[#\w. -]{1,24}$/.test(v)))){ o[k]=v; n++; } } }
  return JSON.stringify(o); }
function idList_(a){ var o = []; if(a && a.length) for(var i=0;i<a.length && o.length<80;i++){ if(/^[\w-]{1,40}$/.test(String(a[i]))) o.push(String(a[i])); } return o; }
function extrasJson_(x){
  if(!x || typeof x!=='object') return '';
  var o = {look: JSON.parse(lookJson_(x.look)), acc:{o:idList_((x.acc||{}).o), e:idList_((x.acc||{}).e)}, gad:{o:idList_((x.gad||{}).o), e:idList_((x.gad||{}).e)}, min:{}, ch:Math.max(0,Math.min(999,Number(x.ch)||0)), at:Number(x.at)||0, cd:idList_(x.cd)};
  ['meteor','comet','nebula','void','rings'].forEach(function(k){ o.min[k] = Math.max(0, Math.min(99999, Number((x.min||{})[k])||0)); });
  var s = JSON.stringify(o); return s.length<=4000 ? s : '';
}
function pid_(code){ var h = 5381, s = 'mq:' + String(code); for(var i=0;i<s.length;i++){ h = ((h<<5)+h + s.charCodeAt(i)) | 0; } return 'p' + (h>>>0).toString(36); }
function pickupPoints_(){ var r = findRow_('Config','Key','points.pickup'); var v = r ? Number(r.Value) : 5; return isFinite(v) ? v : 5; }
function distM_(a,b,c,d){ var R=6371000,t=Math.PI/180,x=(c-a)*t,y=(d-b)*t,h=Math.sin(x/2)*Math.sin(x/2)+Math.cos(a*t)*Math.cos(c*t)*Math.sin(y/2)*Math.sin(y/2); return 2*R*Math.asin(Math.min(1,Math.sqrt(h))); }
function qty_(v, max){ v = Math.floor(Number(v)||0); return Math.max(0, Math.min(max, v)); }

function mergeExtras_(clientJson, serverJson, fresh){
  // The phone may change what it wears; what the player OWNS (and minerals, chests, combos) only the server changes.
  var c = {}, v = {}; try{ c = JSON.parse(clientJson||'{}'); }catch(e){} try{ v = JSON.parse(serverJson||'{}'); }catch(e){}
  if(!c || typeof c!=='object') c = {}; if(!v || typeof v!=='object') v = {};
  c.acc = c.acc||{o:[],e:[]}; c.gad = c.gad||{o:[],e:[]};
  c.acc.o = fresh ? [] : ((v.acc||{}).o||[]); c.gad.o = fresh ? [] : ((v.gad||{}).o||[]);
  c.min = fresh ? {meteor:0,comet:0,nebula:0,void:0,rings:0} : (v.min||{meteor:0,comet:0,nebula:0,void:0,rings:0});
  c.ch = fresh ? 1 : (Number(v.ch)||0); c.cd = fresh ? [] : (v.cd||[]);
  var o = JSON.stringify(c); return o.length<=4000 ? o : '';
}
function upsertPlayer_(p){
  if(!validCode_(p.code)) throw new Error('bad player code');
  var r = findRow_('Players','Code',p.code), t = now_();
  var vals = {Name:clean_(p.name,40), LastSeen:t};
  // The age group is stored once; after that only staff/admin can change it.
  var age = (p.age==='u16' || p.age==='16+') ? p.age : '';
  var ex0 = extrasJson_(p.extras);
  if(r){
    if(age && !r.Age) vals.Age = age;
    if(ex0) vals.Extras = r.State ? mergeExtras_(ex0, r.Extras, false) : ex0;
    setCells_('Players', r._row, vals); return r.Trust||'new';
  }
  // A brand-new player always starts from the circus starter kit: the phone cannot claim points.
  vals.Wallet = 0; vals.Earned = 0; vals.Flyers = cfg_('initialInventory.flyers'); vals.Posters = cfg_('initialInventory.posters'); vals.Stickers = cfg_('initialInventory.stickers');
  vals.Extras = mergeExtras_(ex0||'{}', '', true);
  vals.Code = p.code; vals.FirstSeen = t; vals.Trust = 'new'; vals.Age = age; appendObj_('Players', vals); return 'new';
}
// Makes sure the player has a server-side state and hands it back (used by sync and pull).
function stateSync_(code, snap, touch){
  var row = findRow_('Players','Code',code); if(!row) return null;
  var S = stateOf_(row, snap), before = JSON.stringify(S.bt)+S.w+S.e;
  expire_(S, Date.now());
  if(touch || !row.State || before!==JSON.stringify(S.bt)+S.w+S.e) saveState_(row, S);
  return publicState_(S);
}
// Staff/admin material and points go straight into the player's real state.
var QR_DAY_ = 3;
var ARCADE_MAX_ = 3, ARCADE_DAY_ = 15;
// ---- top 5 per mini-game: best score per player, kept in the key/value store (25 kept, 5 shown) ----
function arcTop_(g){
  var c = CacheService.getScriptCache(), raw = c.get('arctop:'+g), L = null;
  try{ L = raw ? JSON.parse(raw) : null; }catch(e){ L = null; }
  if(!L){ L = []; if(c.scan){ c.scan('arcb:').forEach(function(kv){ var m = /^arcb:(.+):([a-z]+)$/.exec(kv[0]); if(m && m[2]===g && Number(kv[1])>0) L.push({c:m[1], s:Number(kv[1]), t:0}); }); }
    L.sort(function(a,b){ return b.s-a.s || a.t-b.t; }); L = L.slice(0,25); c.put('arctop:'+g, JSON.stringify(L), 31536000); }
  return L;
}
function arcTopAdd_(g, code, score){
  if(!(score>0)) return;
  var L = arcTop_(g), i = -1; L.forEach(function(x,k){ if(x.c===code) i=k; });
  if(i>=0){ if(L[i].s>=score) return; L.splice(i,1); }
  L.push({c:code, s:score, t:Date.now()}); L.sort(function(a,b){ return b.s-a.s || a.t-b.t; }); L = L.slice(0,25);
  CacheService.getScriptCache().put('arctop:'+g, JSON.stringify(L), 31536000);
}
function arcTopView_(g, code){
  var L = arcTop_(g), out = [], me = pid_(code), pos = -1, n = 0;
  for(var k=0; k<L.length; k++){ var r = findRow_('Players','Code',L[k].c);
    if(!r || String(r.Access||'')==='banned' || String(r.Access||'')==='removed') continue;
    n++; if(L[k].c===code) pos = n;
    if(out.length<5){ var ex = {}; try{ ex = JSON.parse(r.Extras||'{}')||{}; }catch(e){}
      out.push({pid:pid_(r.Code), name:String(r.Name||'Courier').slice(0,40), score:L[k].s, look:ex.look||{}, me:L[k].c===code}); } }
  return {top:out, pos:pos, me:me};
}
// steps: score needed for 1, 2, 3 Mondinos · perSec/slack: highest believable score for the time played
var ARCADE_ = { juggling:{steps:[10,25,45], perSec:4, slack:6}, tightrope:{steps:[15,30,50], perSec:3, slack:6}, trapeze:{steps:[3,7,12], perSec:1, slack:3}, run:{steps:[20,45,80], perSec:3, slack:12}, knives:{steps:[12,30,55], perSec:3, slack:8}, constellations:{steps:[3,6,9], perSec:0.6, slack:2} };
function qrList_(){ var r = findRow_('Config','Key','pickup.qr'); try{ var v = JSON.parse(r && r.Value || '[]'); return Array.isArray(v)?v:[]; }catch(e){ return []; } }
function qrSave_(list){ var v = JSON.stringify(list), r = findRow_('Config','Key','pickup.qr'); if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config',{Key:'pickup.qr',Value:v,'What it does':'Printable pickup QR codes. Edit in Staff/Admin > Pickup QR, not here.'}); }
function qrToken_(){ var a='ABCDEFGHJKLMNPQRSTUVWXYZ23456789', t=''; for(var i=0;i<10;i++) t+=a.charAt(Math.floor(Math.random()*a.length)); return t; }
function grantNow_(code, g){
  var row = findRow_('Players','Code',code); if(!row) return;
  var S = stateOf_(row); grantApply_(S, g); saveState_(row, S);
}

var HANDLERS = {
  sync: function(req){
    schema_();
    var p = req.player||{}; var trust = upsertPlayer_(p);
    var entries = (req.entries||[]).slice(0,MAX_ENTRIES), n=0;
    var seen = {}; table_('Log').rows.slice(-1000).forEach(function(r){ seen[r.PlayerCode+'|'+r.EntryId]=1; });
    entries.forEach(function(en){
      var id = clean_(en.id,40); if(!id || seen[p.code+'|'+id]) return;
      appendObj_('Log',{Received:now_(),PlayerCode:p.code,PlayerName:clean_(p.name,40),EntryId:id,Type:clean_(en.type,30),
        Label:clean_(en.label,120),Amount:Number(en.amount)||0,At:clean_(en.at,30),Extra:clean_(en.extra,200)}); n++;
    });
    var dups = {};
    (req.places||[]).slice(0,5).forEach(function(pl){
      var id = clean_(pl.id,40); if(!id || findRow_('Places','id',id)) return;
      var lat=Number(pl.lat), lng=Number(pl.lng); if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) return;
      var nm = clean_(pl.name,60), key = nm.toLowerCase().replace(/[^a-z0-9äöüß]/g,'');
      var twin = table_('Places').rows.filter(function(r){
        if(!bool_(r.active)) return false;
        var d = distM_(lat,lng,Number(r.lat),Number(r.lng));
        var k2 = String(r.name||'').toLowerCase().replace(/[^a-z0-9äöüß]/g,'');
        return d<25 || (d<150 && key && k2===key); })[0];
      if(twin){ dups[id] = String(twin.id); return; }
      appendObj_('Places',{id:id,name:nm,type:clean_(pl.type,20),posterSize:clean_(pl.posterSize,10),address:clean_(pl.address,120),
        lat:lat,lng:lng,spot:clean_(pl.spot,80),notes:clean_(pl.notes,200),active:true,status:'unverified',addedBy:clean_(p.name,40)+' ('+p.code+')',updatedAt:now_()});
      bust_();
    });
    ensure_('Pickups');
    (req.pickups||[]).slice(0,5).forEach(function(pk){
      var id = clean_(pk.id,40); if(!id || findRow_('Pickups','ReqId',id)) return;
      var waiting = table_('Pickups').rows.filter(function(r){ return r.PlayerCode===p.code && r.Status==='pending'; }).length;
      if(waiting>=3) return;
      var f=qty_(pk.flyers,300), po=qty_(pk.posters,50), st=qty_(pk.stickers,100); if(!f&&!po&&!st) return;
      appendObj_('Pickups',{ReqId:id,PlayerCode:p.code,PlayerName:clean_(p.name,40),Flyers:f,Posters:po,Stickers:st,Status:'pending',RequestedAt:now_(),UpdatedAt:now_()});
    });
    return {ok:true, logged:n, trust:trust, dups:dups, state:stateSync_(p.code, req.snap, false)};
  },
  pull: function(req){
    var code = req.code; if(!validCode_(code)) throw new Error('bad player code');
    var grants = table_('Grants').rows.filter(function(g){ return g.PlayerCode===code && !bool_(g.Applied); });
    var reds = table_('Redemptions').rows.filter(function(r){ return r.PlayerCode===code; }).slice(-30)
      .map(function(r){ return {id:r.ReqId,status:r.Status,note:r.StaffNote}; });
    var pr = findRow_('Players','Code',code);
    return {ok:true, grants:strip_(grants).map(function(g){return {id:g.GrantId,type:g.Type,flyers:g.Flyers,posters:g.Posters,stickers:g.Stickers,points:g.Points,note:g.Note};}),
      redemptions:reds, trust:pr?pr.Trust:'new', age:pr&&pr.Age?String(pr.Age):'',
      pickups: (function(){ ensure_('Pickups'); return table_('Pickups').rows.filter(function(r){ return r.PlayerCode===code; }).slice(-30)
        .map(function(r){ return {id:r.ReqId,status:r.Status,note:r.StaffNote}; }); })()};
  },
  // applied-ack comes with the next pull via req.ack
  staffLookup: function(req){
    var code = String(req.code||'').trim(); var pr = findRow_('Players','Code',code);
    if(!pr) return {ok:true, found:false};
    var pend = table_('Redemptions').rows.filter(function(r){return r.PlayerCode===code && r.Status==='pending';});
    return {ok:true, found:true, player:{code:pr.Code,name:pr.Name,wallet:pr.Wallet,earned:pr.Earned,flyers:pr.Flyers,posters:pr.Posters,stickers:pr.Stickers,trust:pr.Trust,lastSeen:pr.LastSeen,age:pr.Age||''}, pending:strip_(pend),
      pickups: (function(){ ensure_('Pickups'); return strip_(table_('Pickups').rows.filter(function(r){return r.PlayerCode===code && r.Status==='pending';})); })()};
  },
  staffGrant: function(req, role){
    if(!validCode_(req.code) || !findRow_('Players','Code',req.code)) throw new Error('Player not found');
    var f=Math.max(0,Math.min(300,Number(req.flyers)||0)), po=Math.max(0,Math.min(50,Number(req.posters)||0)), st=Math.max(0,Math.min(100,Number(req.stickers)||0));
    if(!f&&!po&&!st) throw new Error('Nothing to give');
    var id='G'+Date.now().toString(36)+Math.floor(Math.random()*1000);
    grantNow_(req.code,{Flyers:f,Posters:po,Stickers:st,Points:0});
    appendObj_('Grants',{GrantId:id,PlayerCode:req.code,Type:'material',Flyers:f,Posters:po,Stickers:st,Points:0,Note:clean_(req.note,100),By:'staff',CreatedAt:now_(),Applied:false});
    return {ok:true,id:id};
  },
  staffRedemptions: function(){
    var rows = table_('Redemptions').rows.filter(function(r){return r.Status==='pending';});
    return {ok:true, rows:strip_(rows)};
  },
  staffHandle: function(req){
    var r = findRow_('Redemptions','ReqId',req.id); if(!r) throw new Error('Request not found');
    if(r.Status!=='pending') throw new Error('Already '+r.Status);
    var st = req.status==='delivered'?'delivered':(req.status==='rejected'?'rejected':''); if(!st) throw new Error('bad status');
    setCells_('Redemptions', r._row, {Status:st,UpdatedAt:now_(),StaffNote:clean_(req.note,100),HandledBy:clean_(req.by||'staff',30)});
    if(st==='rejected'){ var pr0 = findRow_('Players','Code',r.PlayerCode); if(pr0){ var S0 = stateOf_(pr0); S0.w += Number(r.Cost)||0; saveState_(pr0,S0); } }
    return {ok:true};
  },
  staffPickups: function(req){
    ensure_('Pickups');
    var rows = table_('Pickups').rows;
    if(!req.all) rows = rows.filter(function(r){return r.Status==='pending';}); else rows = rows.slice(-150).reverse();
    return {ok:true, rows:strip_(rows), points:pickupPoints_()};
  },
  staffPickupHandle: function(req, role){
    ensure_('Pickups');
    var r = findRow_('Pickups','ReqId',req.id); if(!r) throw new Error('Pickup not found');
    if(r.Status!=='pending') throw new Error('Already '+r.Status);
    var by = role==='admin' ? 'admin' : 'staff';
    if(req.decision==='reject'){
      setCells_('Pickups', r._row, {Status:'rejected',UpdatedAt:now_(),HandledBy:by,StaffNote:clean_(req.note,100)});
      return {ok:true,status:'rejected'};
    }
    if(req.decision!=='accept') throw new Error('bad decision');
    var f = req.flyers===undefined ? Number(r.Flyers) : qty_(req.flyers,300), po = req.posters===undefined ? Number(r.Posters) : qty_(req.posters,50), st = req.stickers===undefined ? Number(r.Stickers) : qty_(req.stickers,100);
    if(!f&&!po&&!st) throw new Error('Nothing to hand over');
    var id='G'+Date.now().toString(36)+Math.floor(Math.random()*1000);
    grantNow_(r.PlayerCode,{Flyers:f,Posters:po,Stickers:st,Points:pickupPoints_()});
    appendObj_('Grants',{GrantId:id,PlayerCode:r.PlayerCode,Type:'pickup',Flyers:f,Posters:po,Stickers:st,Points:pickupPoints_(),Note:'Pickup approved',By:by,CreatedAt:now_(),Applied:false});
    setCells_('Pickups', r._row, {Status:'accepted',Flyers:f,Posters:po,Stickers:st,UpdatedAt:now_(),HandledBy:by,StaffNote:clean_(req.note,100)});
    return {ok:true,status:'accepted',id:id};
  },
  staffSetAge: function(req){
    var r = findRow_('Players','Code',req.code); if(!r) throw new Error('Player not found');
    if(req.age!=='u16' && req.age!=='16+') throw new Error('bad age group');
    setCells_('Players', r._row, {Age:req.age});
    if(req.age==='u16'){ var pz = findRow_('Presence','Code',req.code); if(pz) setCells_('Presence', pz._row, {Lat:'',Lng:'',UpdatedAt:now_()}); }
    return {ok:true, age:req.age};
  },
  photoUpload: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var pr = findRow_('Players','Code',p.code); if(!pr) throw new Error('Unknown player');
    if(String(pr.Age)==='u16') throw new Error('Photos are not available for this player.');
    if(req.consent!==true) throw new Error('Photo consent is missing.');
    var fid = prop_('PHOTO_FOLDER_ID'); if(!fid) throw new Error('The photo folder is not set up yet.');
    var id = clean_(req.id,40); if(!id) throw new Error('missing photo id');
    if(findRow_('Photos','PhotoId',id)) return {ok:true, duplicate:true};
    var b64 = String(req.image||''); if(!b64 || b64.length>900000) throw new Error('Photo too large');
    var today = now_().slice(0,10);
    var n = table_('Photos').rows.filter(function(r){ return r.PlayerCode===p.code && String(r.UploadedAt).slice(0,10)===today; }).length;
    if(n>=10) throw new Error('Enough photos for today, Lunito!');
    var bytes = Utilities.base64Decode(b64);
    if(!(bytes.length>4 && (bytes[0]&255)===255 && (bytes[1]&255)===216)) throw new Error('That does not look like a JPEG photo');
    var nick = clean_(pr.Name||p.name,24).replace(/[^A-Za-z0-9_-]+/g,'_');
    var name = 'sticker_' + now_().slice(0,19).replace(/[:T]/g,'-') + '_' + nick + '.jpg';
    var file = DriveApp.getFolderById(fid).createFile(Utilities.newBlob(bytes,'image/jpeg',name));
    appendObj_('Photos',{Size:bytes.length,PhotoId:id,FileId:file.getId(),Url:file.getUrl(),Nick:clean_(pr.Name||p.name,40),PlayerCode:p.code,
      Country:clean_(req.country,60),City:clean_(req.city,60),Consent:'yes',UploadedAt:now_(),Pick:''});
    return {ok:true, url:file.getUrl()};
  },
  adminPhotos: function(req){
    var rows = table_('Photos').rows.slice().reverse();
    if(req.pick) rows = rows.filter(function(r){ return r.Pick==='yes'; });
    var start = Math.max(0, Number(req.offset)||0), page = rows.slice(start, start+12);
    var items = page.map(function(r){
      var o = {id:r.PhotoId,url:r.Url,nick:r.Nick,player:r.PlayerCode,country:r.Country,city:r.City,at:r.UploadedAt,pick:r.Pick==='yes',consent:r.Consent,thumb:'',size:Number(r.Size)||0,file:String(r.FileId||'').split('/').pop()};
      if(/^ph-/.test(String(r.PhotoId))){ var sw = findRow_('World','Id',String(r.PhotoId).slice(3)); if(sw && sw.Kind==='sight'){ o.sid = String(sw.Id); o.lat = Number(sw.Lat); o.lng = Number(sw.Lng); o.text = String(sw.Text||''); o.country = String(sw.Country||o.country||''); } }   // build 63
      try{
        var f = DriveApp.getFileById(r.FileId), b = f.getThumbnail() || f.getBlob(), by = b.getBytes();
        if(by.length<260000) o.thumb = 'data:'+b.getContentType()+';base64,'+Utilities.base64Encode(by);
      }catch(e){}
      return o;
    });
    return {ok:true, items:items, total:rows.length, next:(start+12<rows.length)?start+12:null, folder:prop_('PHOTO_FOLDER_ID')?true:false};
  },
  recoverPlayer: function(req){
    var cache = CacheService.getScriptCache(), f = Number(cache.get('recfails')||0);
    if(f>=30) throw new Error('Too many tries. Please wait a few minutes and try again.');
    var m = String(req.code||'').trim().toUpperCase().match(/^(?:MQ:)?([A-Z0-9\-]{3,24})$/), code = m ? m[1] : '';
    var pr = code ? findRow_('Players','Code',code) : null;
    if(!pr){ cache.put('recfails', String(f+1), 600); throw new Error("We couldn't find that code. Check it and try again."); }
    if(String(pr.Access)==='banned') return {ok:false, banned:true, error:'This Lunito has been removed from MondQuest.'};
    var ex = {}; try{ ex = JSON.parse(pr.Extras||'{}'); }catch(e){}
    return {ok:true, player:{code:pr.Code, name:pr.Name, wallet:Number(pr.Wallet)||0, earned:Number(pr.Earned)||0, flyers:Number(pr.Flyers)||0, posters:Number(pr.Posters)||0, stickers:Number(pr.Stickers)||0}, extras:ex};
  },
  // ---- reports about a place (one per player and place); enough reports hide the place until an admin looks ----
  flagPlace: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    schema_();
    var pl = findRow_('Places','id',clean_(req.placeId,40)); if(!pl) throw new Error('Place not found');
    var reason = req.reason==="Place doesn't exist" ? "Place doesn't exist" : (req.reason==='No flyers allowed here' ? 'No flyers allowed here' : '');
    if(!reason) throw new Error('bad reason');
    var rows = table_('Flags').rows;
    if(rows.some(function(r){ return r.PlaceId===pl.id && r.PlayerCode===p.code && r.Status==='open'; })) return {ok:true, duplicate:true};
    var who = findRow_('Players','Code',p.code);
    appendObj_('Flags',{Id:clean_(req.id,40)||('f'+Date.now().toString(36)),PlaceId:pl.id,PlaceName:clean_(pl.name,60),PlayerCode:p.code,Nick:clean_(who?who.Name:p.name,40),Reason:reason,At:now_(),Status:'open'});
    var open = {}; table_('Flags').rows.forEach(function(r){ if(r.PlaceId===pl.id && r.Status==='open') open[r.PlayerCode]=1; });
    if(who){ var Sf = stateOf_(who), kf = 'F:'+pl.id;
      if(Sf.rated.indexOf(kf)<0){ Sf.rated.push(kf); award_(Sf, cfg_('points.rating'), {}, []); saveState_(who, Sf); } }
    var n = Object.keys(open).length, limit = Number((findRow_('Config','Key','flags.hideAt')||{}).Value)||3, hidden=false;
    if(n>=limit && bool_(pl.active)){ setCells_('Places',pl._row,{active:false,status:'flagged',updatedAt:now_()}); bust_(); hidden=true; }
    return {ok:true, reports:n, hidden:hidden};
  },
  adminFlags: function(){
    schema_();
    return {ok:true, rows:strip_(table_('Flags').rows.slice(-300).reverse())};
  },
  adminFlagResolve: function(req){
    schema_();
    var pl = findRow_('Places','id',clean_(req.placeId,40)); if(!pl) throw new Error('Place not found');
    var remove = req.remove===true;
    setCells_('Places',pl._row, remove ? {active:false,status:'rejected',updatedAt:now_()} : {active:true,status:(pl.status==='flagged'?'approved':pl.status),updatedAt:now_()});
    table_('Flags').rows.forEach(function(r){ if(r.PlaceId===pl.id && r.Status==='open') setCells_('Flags',r._row,{Status:remove?'confirmed':'dismissed'}); });
    bust_(); return {ok:true};
  },
  // ---- public ranking: nicknames, Lunitos, outfits and gadgets (never codes or locations) ----
  ranking: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    schema_();
    var cache = CacheService.getScriptCache(), c = cache.get('rank'), list;
    if(c){ list = JSON.parse(c); } else {
      var ranks = strip_(table_('Ranks').rows).map(function(r){ return {name:String(r.name),earned:Number(r.earned)||0,rank:Number(r.rank)||0}; }).sort(function(a,b){return a.earned-b.earned;});
      var stat = {};
      table_('World').rows.forEach(function(r){ if(bool_(r.Hidden)) return; var o = stat[r.PlayerCode] || (stat[r.PlayerCode]={flyers:0,posters:0,stickers:0,spotted:0,places:0});
        if(r.Kind==='drop'){ o.flyers+=Number(r.Flyers)||0; o.posters+=Number(r.Posters)||0; o.stickers+=Number(r.Stickers)||0; } else if(r.Kind==='sight') o.spotted++; });
      table_('Places').rows.forEach(function(r){ var m = /\(([A-Za-z0-9\-]{3,24})\)\s*$/.exec(String(r.addedBy||'')); if(m){ var o = stat[m[1]] || (stat[m[1]]={flyers:0,posters:0,stickers:0,spotted:0,places:0}); if(bool_(r.active)) o.places++; } });
      list = table_('Players').rows.filter(function(r){ return String(r.Access||'')!=='banned' && String(r.Access||'')!=='removed' && Number(r.Earned)>0; })
        .map(function(r){ var ex = {}; try{ ex = JSON.parse(r.Extras||'{}'); }catch(e){}
          var e = Number(r.Earned)||0, rk = 0, rn = ranks.length?ranks[0].name:''; ranks.forEach(function(x,i){ if(e>=x.earned){ rk=i; rn=x.name; } });
          var s = stat[r.Code] || {flyers:0,posters:0,stickers:0,spotted:0,places:0};
          return {pid:pid_(r.Code), name:String(r.Name||'Courier'), earned:Math.round(e), rank:rk+1, rankName:rn, look:ex.look||{}, owned:(ex.acc||{}).o||[], equipped:(ex.acc||{}).e||[], gadgets:(ex.gad||{}).o||[], gadgetsOn:(ex.gad||{}).e||[], combos:ex.cd||[], stats:s, since:Number(ex.at)||0};
        }).sort(function(a,b){ return b.earned-a.earned; }).slice(0,100);
      try{ cache.put('rank', JSON.stringify(list), 60); }catch(e){}
    }
    var me = pid_(p.code), pos = -1; list.forEach(function(x,i){ if(x.pid===me) pos=i+1; });
    return {ok:true, rows:list, me:me, pos:pos};
  },
  // ---- shared world activity: flyer drops and sticker sightings every player can see ----
  worldPost: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var pr = findRow_('Players','Code',p.code); if(!pr) throw new Error('Unknown player');
    schema_();
    var today = now_().slice(0,10), mine = table_('World').rows.filter(function(r){ return r.PlayerCode===p.code; });
    var todayN = mine.filter(function(r){ return String(r.At).slice(0,10)===today; }).length;
    var seen = {}; mine.forEach(function(r){ seen[r.Id] = bool_(r.Hidden) ? 2 : 1; });
    var nick = clean_(pr.Name||p.name,40), n = 0;
    (req.items||[]).slice(0,10).forEach(function(it){
      // build 15: drops and sightings are recorded by the server itself (act); this only adds a missing photo to my own sighting
      var id = clean_(it.id,40); if(!id || it.kind!=='sight') return;
      if(seen[id]===2) return;   // removed: never bring its small photo back
      if(seen[id]){ var th0 = String(it.thumb||''); if(/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(th0) && th0.length<=30000 && !findRow_('Thumbs','Id',id)) appendObj_('Thumbs',{Id:id,Data:th0}); return; }
      return;
      var at = Number(it.at); if(!isFinite(at) || at<Date.now()-8*86400000 || at>Date.now()+3600000) at = Date.now();
      if(it.kind==='drop'){
        var pl = clean_(it.placeId,40); if(!/^[\w-]{1,40}$/.test(pl)) return;
        var f=qty_(it.flyers,500), po=qty_(it.posters,100), st=qty_(it.stickers,200); if(!f&&!po&&!st) return;
        appendObj_('World',{Id:id,Kind:'drop',PlaceId:pl,Nick:nick,PlayerCode:p.code,Flyers:f,Posters:po,Stickers:st,At:new Date(at).toISOString()}); n++;
      } else if(it.kind==='sight'){
        var lat=Number(it.lat), lng=Number(it.lng); if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) return;
        appendObj_('World',{Id:id,Kind:'sight',Lat:Math.round(lat*100000)/100000,Lng:Math.round(lng*100000)/100000,Nick:nick,PlayerCode:p.code,
          Text:clean_(it.text,160),Country:clean_(it.country,60),At:new Date(at).toISOString()});
        var th = String(it.thumb||'');
        if(/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(th) && th.length<=30000) appendObj_('Thumbs',{Id:id,Data:th});
        n++;
      }
    });
    return {ok:true, added:n};
  },
  worldGet: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    schema_();
    var cut = Date.now()-30*86400000, drops = [], sights = [], ratings = {}, mine = {};
    var hasThumb = {}, ts = sh_('Thumbs'), tl = ts.getLastRow();
    if(tl>1) ts.getRange(2,1,tl-1,1).getValues().forEach(function(r){ if(r[0]!=='') hasThumb[String(r[0])]=1; });
    table_('World').rows.forEach(function(r){
      if(bool_(r.Hidden)) return;
      var at = ms_(r.At), me = r.PlayerCode===p.code, pid = pid_(r.PlayerCode);
      if(r.Kind==='drop'){ if(at<cut) return;
        drops.push({id:String(r.Id),placeId:String(r.PlaceId),nick:String(r.Nick||'Courier'),pid:pid,me:me,flyers:Number(r.Flyers)||0,posters:Number(r.Posters)||0,stickers:Number(r.Stickers)||0,at:at});
      } else if(r.Kind==='rate'){
        var rt = Math.round(Number(r.Text)); if(rt>=1 && rt<=5){ var ro = ratings[r.PlaceId]||(ratings[r.PlaceId]={s:0,n:0}); ro.s += rt; ro.n++; if(me) mine[r.PlaceId] = rt; }
      } else if(r.Kind==='sight'){
        sights.push({id:String(r.Id),lat:Number(r.Lat),lng:Number(r.Lng),nick:String(r.Nick||'Courier'),pid:pid,me:me,text:String(r.Text||''),country:String(r.Country||''),thumb:!!hasThumb[r.Id],at:at});
      }
    });
    drops.sort(function(a,b){return b.at-a.at}); sights.sort(function(a,b){return b.at-a.at});
    var gone = table_('World').rows.filter(function(r){ return r.Kind==='sight' && r.PlayerCode===p.code && bool_(r.Hidden); }).map(function(r){ return String(r.Id); }).slice(-100);
    return {ok:true, drops:drops.slice(0,400), sights:sights.slice(0,300), ratings:ratings, mine:mine, gone:gone};
  },
  worldThumb: function(req){
    var id = clean_(req.id,40); if(!id) throw new Error('missing id');
    var w = findRow_('World','Id',id); if(!w || bool_(w.Hidden)) return {ok:true, thumb:'', gone:true};
    var r = findRow_('Thumbs','Id',id), pl = findRow_('Players','Code',w.PlayerCode), look = {};
    try{ look = JSON.parse(pl && pl.Extras || '{}').look || {}; }catch(e){}
    var st = galStars_()[id] || {n:0, by:{}};
    return {ok:true, thumb: r ? String(r.Data) : '', nick:String(w.Nick||''), look:look, me:(req.player||{}).code===w.PlayerCode, stars:st.n, starred:!!st.by[(req.player||{}).code]};
  },
  chatSync: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    schema_();
    if(!bool_((findRow_('Config','Key','chat.enabled')||{}).Value)) return {ok:true, enabled:false, messages:[]};
    var pr = findRow_('Players','Code',p.code), canPost = !!pr && String(pr.Access)!=='nochat', nowMs = Date.now();
    var text = clean_(req.text,140).replace(/\s+/g,' ').trim();
    if(text){
      if(!canPost) throw new Error("You can't post in the chat right now.");
      if(/https?:|www\.|\.(com|de|net|org|io|me|ly|gg)\b|@\w/i.test(text)) throw new Error('Links and @handles are not allowed here. Keep it simple and friendly!');
      var all = table_('Chat').rows, last = null;
      for(var i=all.length-1;i>=0;i--){ if(all[i].PlayerCode===p.code){ last = all[i]; break; } }
      if(last && nowMs - Number(last.At) < 5000) throw new Error('Easy, Lunito! Give it a few seconds.');
      appendObj_('Chat', {MsgId:'m'+nowMs.toString(36)+Math.floor(Math.random()*1296).toString(36), PlayerCode:p.code, Name:clean_(pr.Name,40), Look:lookJson_(req.look), Text:text, At:nowMs, Hidden:''});
      var sh = sh_('Chat'), n = sh.getLastRow()-1; if(n>250) sh.deleteRows(2, n-200);
    }
    if(req.peek){
      var since = Number(req.since)||0, mute = {}; (Array.isArray(req.mute)?req.mute:[]).slice(0,60).forEach(function(m){ mute[String(m)] = 1; });
      var unread = 0, rows = table_('Chat').rows;
      for(var j=rows.length-1;j>=0 && j>=rows.length-80;j--){ var rw = rows[j];
        if(Number(rw.At) <= since) break;
        if(String(rw.Hidden)!=='yes' && rw.PlayerCode!==p.code && !mute[pid_(rw.PlayerCode)]) unread++; }
      return {ok:true, enabled:true, canPost:canPost, unread:unread, now:nowMs};
    }
    var msgs = table_('Chat').rows.filter(function(r){ return String(r.Hidden)!=='yes'; }).slice(-80).map(function(r){
      var lk = {}; try{ lk = JSON.parse(r.Look||'{}'); }catch(e){}
      return {id:r.MsgId, pid:pid_(r.PlayerCode), me:r.PlayerCode===p.code, name:r.Name, look:lk, text:r.Text, at:Number(r.At)}; });
    return {ok:true, enabled:true, canPost:canPost, messages:msgs};
  },
  adminChat: function(){
    ensure_('Chat');
    var rows = table_('Chat').rows.slice(-60).reverse().map(function(r){
      var pw = findRow_('Players','Code',r.PlayerCode);
      return {id:r.MsgId, code:r.PlayerCode, name:r.Name, text:r.Text, at:Number(r.At), hidden:String(r.Hidden)==='yes', access:pw?String(pw.Access||''):''}; });
    return {ok:true, enabled:bool_((findRow_('Config','Key','chat.enabled')||{}).Value), rows:rows};
  },
  adminEvents: function(req){
    // Zirkus Mond programme: hide a show read from the website, or add one by hand
    function put(k, v, what){ var r = findRow_('Config','Key',k); if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config',{Key:k,Value:v,'What it does':what}); }
    if(Array.isArray(req.hidden)) put('events.hidden', JSON.stringify(req.hidden.slice(0,60).map(function(x){ return clean_(x,40); }).filter(String)), 'Shows hidden from the game. Edit in Admin > Shows.');
    if(Array.isArray(req.extra)){
      var list = req.extra.slice(0,20).map(function(e){
        var d = (e.dates||[]).map(Number).filter(function(t){ return isFinite(t) && t>1.6e12 && t<4e12; }).slice(0,30);
        var img = String(e.image||''), ln = String(e.link||'');
        return {id:clean_(e.id,40)||('man'+Date.now().toString(36)), title:clean_(e.title,90), image:/^https:\/\//.test(img)?img.slice(0,300):'', link:/^https:\/\//.test(ln)?ln.slice(0,300):'', page:'', dates:d};
      }).filter(function(e){ return e.title && e.dates.length; });
      put('events.extra', JSON.stringify(list), 'Shows added by hand. Edit in Admin > Shows.');
    }
    return {ok:true};
  },
  adminPickupPoints: function(req){
    if(Array.isArray(req.points)){
      var list = req.points.slice(0,30).map(cleanPoint_).filter(function(p){ return p.lat!=null && p.lng!=null && (p.name || p.main); });
      var seen = {}; list = list.filter(function(p){ if(seen[p.id]) return false; seen[p.id]=1; return true; });
      var v = JSON.stringify(list), r = findRow_('Config','Key','pickup.points');
      if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config',{Key:'pickup.points',Value:v,'What it does':'Extra flyer pickup points. Edit in Admin > Pickup points, not here.'});
      bust_();
    }
    return {ok:true, points:pickupPointsList_(false)};
  },
  adminChatSetting: function(req){
    var v = req.enabled===true ? 'TRUE' : 'FALSE', r = findRow_('Config','Key','chat.enabled');
    if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config',{Key:'chat.enabled',Value:v,'What it does':'Moon chat on (TRUE) or off (FALSE).'});
    bust_(); return {ok:true, enabled:v==='TRUE'};
  },
  adminChatHide: function(req){
    var r = findRow_('Chat','MsgId',req.id); if(!r) throw new Error('Message not found');
    setCells_('Chat', r._row, {Hidden: req.hide===false ? '' : 'yes'}); return {ok:true};
  },
  adminSetAccess: function(req){
    var a = String(req.access||''); if(['','nochat','banned'].indexOf(a)<0) throw new Error('bad access value');
    if(!validCode_(req.code)) throw new Error('bad player code');
    var r = findRow_('Players','Code',req.code); if(!r) throw new Error('Player not found');
    setCells_('Players', r._row, {Access:a});
    if(a==='banned'){ var c = table_('Chat').rows; c.forEach(function(m){ if(m.PlayerCode===req.code && String(m.Hidden)!=='yes') setCells_('Chat', m._row, {Hidden:'yes'}); }); }
    return {ok:true};
  },
  adminBanner: function(req){
    var text = clean_(req.text,160).trim(); if(!text) throw new Error('Write a message first.');
    var hrs = Math.max(0.25, Math.min(168, Number(req.hours)||3)), t = Date.now(), id = 'bn' + t.toString(36);
    ensure_('Banners');
    appendObj_('Banners', {id:id, emoji:clean_(req.emoji||'📣',8), text:text, startsAt:t, endsAt:t+Math.round(hrs*3600000), active:true});
    bust_(); return {ok:true, id:id};
  },
  adminBannerStop: function(req){
    var r = findRow_('Banners','id',req.id); if(!r) throw new Error('Announcement not found');
    setCells_('Banners', r._row, {active:false}); bust_(); return {ok:true};
  },
  adminBanners: function(){ ensure_('Banners'); return {ok:true, rows:strip_(table_('Banners').rows.slice(-30).reverse())}; },
  adminPhotoPick: function(req){
    var r = findRow_('Photos','PhotoId',req.id); if(!r) throw new Error('Photo not found');
    setCells_('Photos', r._row, {Pick: req.pick===true ? 'yes' : ''});
    return {ok:true};
  },
  playerRestore: function(req){
    // "I already play": come back on a new phone or a new web address with your player code + nickname
    var code = String(req.code||'').trim().toUpperCase(), name = String(req.name||'').trim().toLowerCase();
    if(!validCode_(code) || !name) return {ok:false, error:'Enter your player code and your nickname.'};
    var cache = CacheService.getScriptCache(), k = 'rst:'+code, fails = Number(cache.get(k)||0);
    if(fails>=5) return {ok:false, error:'Too many tries. Wait 15 minutes and try again.'};
    var r = findRow_('Players','Code',code);
    if(!r || String(r.Name||'').trim().toLowerCase()!==name){ cache.put(k, String(fails+1), 900); return {ok:false, error:'We could not find a player with that code and nickname.'}; }
    var ex = {}; try{ ex = JSON.parse(r.Extras||'{}')||{}; }catch(e){}
    return {ok:true, player:{code:String(r.Code), name:String(r.Name), age:String(r.Age||''), look:ex.look||{}, acc:ex.acc||{o:[],e:[]}, gad:ex.gad||{o:[],e:[]}, at:Number(ex.at)||0, cd:ex.cd||[]}, state:stateSync_(String(r.Code), null, false)};
  },
  staffQr: function(req, role){
    // printable pickup QR codes: players scan them in the game and take material themselves (honesty system)
    var list = qrList_(), now = Date.now();
    if(req.save){
      var q = req.save, id = clean_(q.id,30), cur = id ? list.filter(function(x){ return x.id===id; })[0] : null;
      var n = function(v,mx){ return Math.max(0, Math.min(mx, Math.floor(Number(v)||0))); };
      var o = {id: cur?cur.id:('qr'+now.toString(36)), token: cur?cur.token:qrToken_(), name: clean_(q.name,60)||'Pickup', point: clean_(q.point,40)||'hq',
        flyers:n(q.flyers,50), posters:n(q.posters,10), stickers:n(q.stickers,15), expires: Number(q.expires)>0 ? Number(q.expires) : 0,
        active: q.active!==false, by: cur?cur.by:role, at: cur?cur.at:now};
      if(!o.flyers && !o.posters && !o.stickers) throw new Error('Choose at least one material.');
      list = list.filter(function(x){ return x.id!==o.id; }); list.unshift(o);
    }
    if(req.remove){ var rid = clean_(req.remove,30); list = list.filter(function(x){ return x.id!==rid; }); }
    if(req.save || req.remove) qrSave_(list.slice(0,40));
    return {ok:true, codes:list, limit:QR_DAY_};
  },
  qrClaim: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var tok = String(req.token||'').trim(), q = qrList_().filter(function(x){ return x.token===tok; })[0];
    if(!q || !q.active) return {ok:false, error:'This pickup code is not active any more. Ask the Zirkus Mond team.'};
    if(q.expires && Date.now() > q.expires) return {ok:false, error:'This pickup code has expired. Ask the Zirkus Mond team for a new one.'};
    var row = findRow_('Players','Code',p.code); if(!row) return {ok:false, error:'Open the game once while online, then scan again.'};
    var day = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}), ck = 'qrday:'+p.code+':'+day, cache = CacheService.getScriptCache(), used = Number(cache.get(ck)||0);
    if(req.check) return {ok:true, code:{name:q.name, point:q.point, flyers:q.flyers, posters:q.posters, stickers:q.stickers, expires:q.expires}, left:Math.max(0,QR_DAY_-used)};
    if(used >= QR_DAY_) return {ok:false, error:'You already picked up material 3 times today. Come back tomorrow!'};
    var c = function(v,mx){ return Math.max(0, Math.min(mx, Math.floor(Number(v)||0))); };
    var f = c(req.flyers,q.flyers), po = c(req.posters,q.posters), st = c(req.stickers,q.stickers);
    if(!f && !po && !st) return {ok:false, error:'Choose how much you took.'};
    cache.put(ck, String(used+1), 172800);
    grantNow_(p.code, {Flyers:f, Posters:po, Stickers:st, Points:0});
    var id = 'Q'+Date.now().toString(36)+Math.floor(Math.random()*1000);
    appendObj_('Grants',{GrantId:id,PlayerCode:p.code,Type:'material',Flyers:f,Posters:po,Stickers:st,Points:0,Note:clean_('QR: '+q.name,100),By:'qr',CreatedAt:now_(),Applied:true});
    return {ok:true, got:{flyers:f, posters:po, stickers:st}, left:QR_DAY_-used-1, state:stateSync_(p.code, null, false)};
  },
  arcadeStart: function(req){
    // portal mini-games: a play token, so a result can only be sent for a game that really ran
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var g = String(req.game||''); if(!ARCADE_[g]) throw new Error('unknown game');
    var t = qrToken_()+qrToken_(), c = CacheService.getScriptCache();
    c.put('arct:'+t, JSON.stringify({code:p.code, game:g, at:Date.now(), near:!!req.near}), 1800);
    var day = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'});
    var tv = {top:[],pos:-1}; try{ tv = arcTopView_(g, p.code); }catch(e){}
    return {ok:true, token:t, today:Number(c.get('arcd:'+p.code+':'+day)||0), cap:ARCADE_DAY_, best:Number(c.get('arcb:'+p.code+':'+g)||0), top:tv.top, pos:tv.pos};
  },
  arcadeEnd: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var c = CacheService.getScriptCache(), k = 'arct:'+String(req.token||''), raw = c.get(k);
    if(!raw) return {ok:false, error:'This game round has expired. Play again!'};
    var T = JSON.parse(raw); if(T.code!==p.code) return {ok:false, error:'Wrong player'};
    c.remove(k);
    var G = ARCADE_[T.game], secs = (Date.now()-T.at)/1000, score = Math.max(0, Math.floor(Number(req.score)||0));
    score = Math.min(score, Math.floor(G.perSec*Math.max(0,secs)+G.slack));            // no more than humanly possible in that time
    var pts = 0; G.steps.forEach(function(s){ if(score>=s) pts++; });
    if(T.near) pts *= 2; pts = Math.min(ARCADE_MAX_, pts);
    var day = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}), dk = 'arcd:'+p.code+':'+day, today = Number(c.get(dk)||0);
    var give = Math.max(0, Math.min(pts, ARCADE_DAY_-today));
    if(give){ c.put(dk, String(today+give), 172800); grantNow_(p.code, {Points:give}); }
    // build 61: every round also pays Micro Mondis for Mond Mini Land (by score, with a daily cap); they wait in the player's state until the park opens
    var MA = (MINI_CFG_ && MINI_CFG_.arcade) || {maxPerGame:60, minPerGame:5, perDay:400}, top = G.steps[G.steps.length-1]||1, mmk = 'armm:'+p.code+':'+day, mmToday = Number(c.get(mmk)||0);
    var mm = score>0 ? Math.max(MA.minPerGame, Math.round(MA.maxPerGame*Math.min(1, score/top))) : 0; mm = Math.max(0, Math.min(mm, MA.perDay-mmToday));
    if(mm){ c.put(mmk, String(mmToday+mm), 172800); var prow = findRow_('Players','Code',p.code); if(prow){ var PS = stateOf_(prow); PS.mmp = (PS.mmp||0)+mm; saveState_(prow, PS); } }
    var bk = 'arcb:'+p.code+':'+T.game, best = Number(c.get(bk)||0), rec = score>best; if(rec) c.put(bk, String(score), 31536000);
    if(rec) arcTopAdd_(T.game, p.code, score);
    var tv = {top:[],pos:-1}; try{ tv = arcTopView_(T.game, p.code); }catch(e){}
    return {ok:true, score:score, earned:give, mm:mm, mmToday:mmToday+mm, mmCap:MA.perDay, wouldEarn:pts, today:today+give, cap:ARCADE_DAY_, best:Math.max(best,score), record:rec, top:tv.top, pos:tv.pos, state:stateSync_(p.code, null, false)};
  },
  arcadeTop: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var g = String(req.game||''); if(!ARCADE_[g]) throw new Error('unknown game');
    var tv = arcTopView_(g, p.code), c = CacheService.getScriptCache();
    return {ok:true, game:g, top:tv.top, pos:tv.pos, best:Number(c.get('arcb:'+p.code+':'+g)||0)};
  },
  placeEdit: function(req){
    // the player who added a place may fix its details; everybody gets the change on their next refresh
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    var pl = req.place||{}, id = clean_(pl.id,40), r = id ? findRow_('Places','id',id) : null;
    if(!r) return {ok:false, error:'Place not found'};
    if(String(r.addedBy||'').indexOf('('+p.code+')')<0) return {ok:false, error:'Only the player who added this place can edit it'};
    var lat=Number(pl.lat), lng=Number(pl.lng); if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) throw new Error('bad position');
    var nm = clean_(pl.name,60); if(!nm) throw new Error('name needed');
    setCells_('Places', r._row, {name:nm,type:clean_(pl.type,20),posterSize:clean_(pl.posterSize,10),address:clean_(pl.address,120),lat:lat,lng:lng,spot:clean_(pl.spot,80),notes:clean_(pl.notes,200),updatedAt:now_()});
    bust_(); return {ok:true};
  },
  presenceSync: function(req){
    var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
    ensure_('Presence');
    var pr = findRow_('Players','Code',p.code); if(pr) setCells_('Players', pr._row, {LastSeen:now_()});
    var row = findRow_('Presence','Code',p.code), t = now_();
    var minor = !!(pr && String(pr.Age)==='u16');
    if(minor){ if(row && row.Lat!=='') setCells_('Presence', row._row, {Lat:'',Lng:'',UpdatedAt:t}); }
    else if(req.stop){
      if(row) setCells_('Presence', row._row, {Lat:'',Lng:'',UpdatedAt:t});
    } else if(req.lat!==undefined && req.lng!==undefined){
      var lat=Number(req.lat), lng=Number(req.lng);
      if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180) throw new Error('bad position');
      var vals={Name:clean_(p.name,40),Lat:Math.round(lat*500)/500,Lng:Math.round(lng*500)/500,Look:clean_(JSON.stringify(req.look||{}),700),UpdatedAt:t};
      if(row) setCells_('Presence', row._row, vals); else { vals.Code=p.code; appendObj_('Presence', vals); }
    }
    var nowMs = Date.now(), sharing = [], sharingIds = {};
    if(!minor) table_('Presence').rows.forEach(function(r){
      if(r.Lat==='' || r.Lng==='' || nowMs-ms_(r.UpdatedAt) > 30*60000) return;
      var look = {}; try{ look = JSON.parse(String(r.Look||'{}')); }catch(e){}
      var id = pid_(r.Code); sharingIds[id]=1;
      sharing.push({pid:id,name:String(r.Name||'Courier'),lat:Number(r.Lat),lng:Number(r.Lng),look:look,updatedAt:ms_(r.UpdatedAt),me:r.Code===p.code});
    });
    var online = [];
    table_('Players').rows.forEach(function(r){
      if(nowMs-ms_(r.LastSeen) > 5*60000) return;
      var id = pid_(r.Code);
      online.push({pid:id,name:String(r.Name||'Courier'),sharing:!!sharingIds[id],me:r.Code===p.code});
    });
    var circles = [], plog = [];
    if(!minor){ try{ var PL = passLoad_(); circles = PL.map(passPublic_); plog = passLogLoad_(); if(PASS_CHANGED_) passSave_(PL); }catch(e){} }
    return {ok:true, now:nowMs, online:online.slice(0,100), sharing:sharing.slice(0,100), circles:circles, passLog:plog, passOk:!minor};
  },
  adminImportPlaces: function(req){
    var rows = req.rows||[]; if(!rows.length) throw new Error('No rows to import');
    if(rows.length>300) throw new Error('Import at most 300 places at a time');
    var status = req.status==='submitted' ? 'submitted' : 'approved', active = status==='approved';
    var existing = table_('Places').rows.map(function(r){ return {name:String(r.name).toLowerCase().trim(), lat:Number(r.lat), lng:Number(r.lng)}; });
    var added=0, skipped=[], bad=[], base=Date.now();
    rows.forEach(function(r, i){
      var name = clean_(r.name,60).trim(), lat=Number(r.lat), lng=Number(r.lng);
      if(!name){ bad.push('Row '+(i+1)+': missing name'); return; }
      if(!isFinite(lat)||!isFinite(lng)||Math.abs(lat)>90||Math.abs(lng)>180||(lat===0&&lng===0)){ bad.push(name+': invalid coordinates'); return; }
      var dup = existing.some(function(e){ return e.name===name.toLowerCase() && Math.abs(e.lat-lat)<0.0005 && Math.abs(e.lng-lng)<0.0005; });
      if(dup){ skipped.push(name); return; }
      var type = clean_(r.type,20).toLowerCase().trim(); if(PLACE_TYPES.indexOf(type)<0) type='other';
      var size = clean_(r.posterSize,10).toUpperCase().trim(); if(['A4','A3','A2','A1'].indexOf(size)<0) size='A4';
      appendObj_('Places',{id:'imp'+(base+i).toString(36),name:name,type:type,posterSize:size,address:clean_(r.address,120),lat:lat,lng:lng,
        spot:clean_(r.spot,80),notes:clean_(r.notes,200),active:active,status:status,addedBy:'admin (CSV import)',updatedAt:now_()});
      existing.push({name:name.toLowerCase(),lat:lat,lng:lng}); added++;
    });
    bust_();
    return {ok:true, added:added, skipped:skipped, invalid:bad};
  },
  adminGet: function(){
    schema_();
    var o={ok:true}; EDITABLE.concat(['Redemptions']).forEach(function(n){ var t=table_(n); o[n]={headers:t.h,rows:strip_(t.rows)}; });
    return o;
  },
  adminSave: function(req){
    var n=req.sheet; if(EDITABLE.indexOf(n)<0) throw new Error('Tab not editable');
    var rows=req.rows||[]; if(rows.length>500) throw new Error('Too many rows');
    var s=sh_(n), h=s.getRange(1,1,1,s.getLastColumn()).getValues()[0];
    if(n==='Cosmetics'||n==='Gadgets') rows.forEach(function(r){ var c=Number(r.cost); if(!(c>=3&&c<=10)) throw new Error('Cost must be between 3 and 10: '+r.name); });
    if(n==='Rewards') rows.forEach(function(r){ if(!(Number(r.cost)>0)) throw new Error('Reward cost must be positive: '+r.name); });
    var data = rows.map(function(r){ return h.map(function(k){ var v=r[k]; return v===undefined?'':safeCell_(v); }); });
    var last=s.getLastRow(); if(last>1) s.getRange(2,1,last-1,h.length).clearContent();
    if(data.length) s.getRange(2,1,data.length,h.length).setValues(data);
    bust_(); return {ok:true,saved:data.length};
  },
  adminPlayers: function(){
    var dist = {}; table_('World').rows.forEach(function(r){ if(r.Kind==='drop'){ var d = dist[r.PlayerCode]||(dist[r.PlayerCode]={f:0,p:0,s:0}); d.f+=Number(r.Flyers)||0; d.p+=Number(r.Posters)||0; d.s+=Number(r.Stickers)||0; } });
    var rows = strip_(table_('Players').rows).map(function(r){
      var S = null; try{ if(r.State) S = JSON.parse(r.State); }catch(e){}
      var d = S&&S.dist ? S.dist : null, w = dist[r.Code]||{f:0,p:0,s:0};
      r.dFlyers = d ? d.flyers : w.f; r.dPosters = d ? d.posters : w.p; r.dStickers = d ? d.stickers : w.s;
      r.rank = S ? rk_(S.e) + 1 : rk_(Number(r.Earned)||0) + 1;
      delete r.State; delete r.Extras; return r; });
    return {ok:true, rows:rows};
  },
  adminLog: function(){ return {ok:true, rows:strip_(table_('Log').rows.slice(-300))}; },
  adminSetTrust: function(req){
    var r=findRow_('Players','Code',req.code); if(!r) throw new Error('Player not found');
    if(['new','trusted','flagged'].indexOf(req.trust)<0) throw new Error('bad trust');
    setCells_('Players',r._row,{Trust:req.trust}); return {ok:true};
  },
  adminReviewPlace: function(req){
    var r=findRow_('Places','id',req.id); if(!r) throw new Error('Place not found');
    var ok = req.approve===true;
    setCells_('Places',r._row,{status:ok?'approved':'rejected',active:ok,updatedAt:now_()}); bust_(); return {ok:true};
  },
  adminGrant: function(req){
    if(!validCode_(req.code) || !findRow_('Players','Code',req.code)) throw new Error('Player not found');
    var pts=Math.max(-500,Math.min(500,Number(req.points)||0)), f=Math.max(0,Number(req.flyers)||0), po=Math.max(0,Number(req.posters)||0), st=Math.max(0,Number(req.stickers)||0);
    var id='G'+Date.now().toString(36)+Math.floor(Math.random()*1000);
    grantNow_(req.code,{Flyers:f,Posters:po,Stickers:st,Points:pts});
    appendObj_('Grants',{GrantId:id,PlayerCode:req.code,Type:pts?'points':'material',Flyers:f,Posters:po,Stickers:st,Points:pts,Note:clean_(req.note,100),By:'admin',CreatedAt:now_(),Applied:false});
    return {ok:true,id:id};
  }
};

// Called by pull when the player confirms (ack) grants it has applied
HANDLERS._ack = null;
var _origPull = HANDLERS.pull;
HANDLERS.pull = function(req){
  (req.ack||[]).slice(0,50).forEach(function(id){
    var g=findRow_('Grants','GrantId',id); if(g && g.PlayerCode===req.code) setCells_('Grants',g._row,{Applied:true});
  });
  var rp = _origPull(req); rp.state = stateSync_(req.code, null, false); return rp;
};

// ===================================================================
// Economy engine (build 15): the server owns points, material and progress.
// The phone only sends what the player DID (an "intent"); the server works out the rest.
// ===================================================================
var RANKS_ = [0,20,50,90,140,200,270,350,450,600];
var ADV_ = {night:{name:'Night Adventure',mult:2,uses:5,rank:1,reward:{comet:2}}, run:{name:'Cargo Run',mult:1.5,uses:8,rank:2,reward:{meteor:1,rings:1}}, eclipse:{name:'Eclipse Quest',mult:3,uses:3,rank:5,reward:{void:1,nebula:1}}};
var MINS_ = ['meteor','comet','nebula','void','rings'];
var MATS_ = ['flyers','posters','stickers'];
var COMBOS_ = [{id:'p3',stat:'places',at:3,bonus:10},{id:'p5',stat:'places',at:5,bonus:20},{id:'p10',stat:'places',at:10,bonus:50},{id:'f100',stat:'flyers',at:100,bonus:10},{id:'f250',stat:'flyers',at:250,bonus:25},{id:'f500',stat:'flyers',at:500,bonus:50},{id:'po5',stat:'posters',at:5,bonus:15}];
var EUROPE_ = ['albania','andorra','austria','belarus','belgium','belgique','bosnia','bulgaria','croatia','cyprus','czechia','czech republic','denmark','estonia','finland','france','germany','deutschland','greece','hungary','iceland','ireland','italy','kosovo','latvia','liechtenstein','lithuania','luxembourg','malta','moldova','monaco','montenegro','netherlands','north macedonia','norway','poland','portugal','romania','san marino','serbia','slovakia','slovenia','spain','sweden','switzerland','ukraine','united kingdom','uk','vatican','europe'];
var CFGDEF_ = {'points.pickup':5,'points.discover':10,'points.deliverPerItem':0.2,'points.posterPerItem':20,'points.stickerPerItem':1,'points.deliveryPhoto':2,'points.discoverPhoto':2,'points.spottedPhoto':2,'points.rating':1,'points.flyerHotMultiplier':0.5,'points.route':15,
  'spotted.baseBerlin':5,'spotted.baseGermany':8,'spotted.baseEurope':12,'spotted.max':20,'spotted.maxDistanceKm':10000,'spotted.scalePerKm':0.0015,
  'pickup.flyers':30,'pickup.posters':6,'pickup.stickers':12,'pickup.expiryDays':15,'pickup.expiryPenalty':5,'regularity.days':3,'regularity.windowDays':7,'regularity.bonus':5,
  'limits.flyersPerDay':300,'limits.postersPerDay':20,'limits.stickersPerDay':100,'points.photoStar':1,'photo.starCap':20,'points.photoWeek':20,'initialInventory.flyers':30,'initialInventory.posters':6,'initialInventory.stickers':12};
var CFGMAP_ = null;
function cfg_(k){
  if(!CFGMAP_){ CFGMAP_ = {}; try{ table_('Config').rows.forEach(function(r){ CFGMAP_[String(r.Key)] = r.Value; }); }catch(e){} }
  var v = Number(CFGMAP_[k]); return (CFGMAP_[k]!=='' && CFGMAP_[k]!==undefined && isFinite(v)) ? v : CFGDEF_[k];
}
function rank_(e){ var r=0; for(var i=0;i<RANKS_.length;i++) if(e>=RANKS_[i]) r=i; return r; }
function rankList_(){ try{ var t=table_('Ranks').rows; if(t.length){ var a=t.map(function(r){return Number(r.earned)||0;}); a.sort(function(x,y){return x-y;}); return a; } }catch(e){} return RANKS_; }
function rk_(e){ var L=rankList_(), r=0; for(var i=0;i<L.length;i++) if(e>=L[i]) r=i; return r; }
function combos_(){ try{ var t=table_('Combos').rows; if(t.length) return t.map(function(c){ return {id:String(c.id),stat:String(c.stat),at:Number(c.at),bonus:Number(c.bonus)}; }); }catch(e){} return COMBOS_; }
function outfitRank_(c){ var cost=Number(c.cost)||0; return Number(c.rank) || (cost<=4?1:cost<=6?2:cost<=7?3:cost<=8?4:cost<=9?5:6); }
function actList_(a,max){ return Array.isArray(a) ? a.slice(0,max||200).map(String) : []; }
function newState_(){
  return {v:1,w:0,e:0,inv:{flyers:cfg_('initialInventory.flyers'),posters:cfg_('initialInventory.posters'),stickers:cfg_('initialInventory.stickers')},
    dist:{flyers:0,posters:0,stickers:0},col:{flyers:0,posters:0,stickers:0},carry:0,min:{meteor:0,comet:0,nebula:0,void:0,rings:0},ch:1,adv:null,gO:[],aO:[],cd:[],days:[],rw:0,bt:[],pl:0,rated:[],seen:[],pk:false,dd:{d:'',n:0},rd:{d:'',n:0}};
}
// Reads (or creates, once) the authoritative state of a player. Older players start from what their row already holds.
function stateOf_(row, snap){
  var S = null; try{ if(row.State) S = JSON.parse(row.State); }catch(e){ S = null; }
  if(S && S.v) return S;
  S = newState_();
  var legacy = Number(row.Earned)>0 || Number(row.Wallet)>0;
  if(legacy){
    S.w = Number(row.Wallet)||0; S.e = Number(row.Earned)||0;
    S.inv = {flyers:Math.max(0,Number(row.Flyers)||0),posters:Math.max(0,Number(row.Posters)||0),stickers:Math.max(0,Number(row.Stickers)||0)};
    try{ var x = JSON.parse(row.Extras||'{}');
      S.gO = idList_((x.gad||{}).o); S.aO = idList_((x.acc||{}).o); S.cd = idList_(x.cd); S.ch = Math.max(0,Math.min(999,Number(x.ch)||0));
      MINS_.forEach(function(k){ S.min[k] = Math.max(0,Number((x.min||{})[k])||0); }); }catch(e){}
    S.pk = S.e>0;
    try{ table_('Grants').rows.forEach(function(g){ if(g.PlayerCode===row.Code && bool_(g.Applied)){ S.col.flyers+=Number(g.Flyers)||0; S.col.posters+=Number(g.Posters)||0; S.col.stickers+=Number(g.Stickers)||0; } }); }catch(e){}
    if(S.pk){ S.col.flyers+=cfg_('pickup.flyers'); S.col.posters+=cfg_('pickup.posters'); S.col.stickers+=cfg_('pickup.stickers'); }
    snap = snap||{};
    if(snap.dist){ MATS_.forEach(function(k){ S.dist[k] = qty_(snap.dist[k],1000000); }); }
    S.pl = qty_(snap.pl,100000);
    if(snap.fp) S.pk = true;
  }
  // grants the staff created before this player had a server-side state
  try{ table_('Grants').rows.forEach(function(g){ if(g.PlayerCode===row.Code && !bool_(g.Applied)) grantApply_(S,g); }); }catch(e){}
  return S;
}
function saveState_(row, S){
  S.seen = S.seen.slice(-120); S.bt = S.bt.filter(function(b){ return !b.expired; }).slice(-30); S.rated = S.rated.slice(-400); S.days = S.days.slice(-60);
  S.w = Math.round(S.w*1e6)/1e6; S.e = Math.round(S.e*1e6)/1e6;
  var ex = {}; try{ ex = JSON.parse(row.Extras||'{}'); }catch(e){} if(!ex || typeof ex!=='object') ex = {};
  ex.acc = ex.acc||{o:[],e:[]}; ex.gad = ex.gad||{o:[],e:[]};
  ex.acc.o = S.aO; ex.gad.o = S.gO; ex.min = S.min; ex.ch = S.ch; ex.cd = S.cd;
  var exs = JSON.stringify(ex);
  setCells_('Players', row._row, {State:JSON.stringify(S), Wallet:S.w, Earned:S.e, Flyers:S.inv.flyers, Posters:S.inv.posters, Stickers:S.inv.stickers, Extras: exs.length<=4000?exs:row.Extras});
}
function publicState_(S){
  var a = S.adv ? {id:S.adv.id,name:S.adv.name,mult:S.adv.mult,left:S.adv.left,uses:S.adv.uses,reward:S.adv.reward} : null;
  var bt = S.bt.filter(function(b){ return !b.expired; }).map(function(b){ return {id:b.id,at:b.at,taken:b.taken,delivered:b.delivered,expired:false}; });
  return {w:S.w,e:S.e,inv:S.inv,dist:S.dist,carry:S.carry,min:S.min,ch:S.ch,adv:a,gO:S.gO,aO:S.aO,cd:S.cd,bt:bt,pl:S.pl,pk:S.pk,rated:S.rated.slice(-200),rank:rk_(S.e)};
}
function batchAdd_(S, q, now){ S.col = S.col||{flyers:0,posters:0,stickers:0}; S.col.flyers+=q.flyers||0; S.col.posters+=q.posters||0; S.col.stickers+=q.stickers||0; S.bt.push({id:'b'+now.toString(36)+Math.floor(Math.random()*1000),at:now,taken:{flyers:q.flyers||0,posters:q.posters||0,stickers:q.stickers||0},delivered:{flyers:0,posters:0,stickers:0},expired:false}); }
function expire_(S, now){
  S.bt.forEach(function(b){
    if(b.expired || now-b.at < cfg_('pickup.expiryDays')*864e5) return;
    var done = (b.delivered.flyers||0)+(b.delivered.posters||0)+(b.delivered.stickers||0);
    MATS_.forEach(function(k){ var und=Math.max(0,(b.taken[k]||0)-(b.delivered[k]||0)); S.inv[k]=Math.max(0,(S.inv[k]||0)-und); });
    if(!done){ var pen=cfg_('pickup.expiryPenalty'); S.w=Math.max(0,S.w-pen); S.e=Math.max(0,S.e-pen); }
    b.expired = true;
  });
}
function grantApply_(S, g){
  var f=Number(g.Flyers)||0, po=Number(g.Posters)||0, st=Number(g.Stickers)||0, p=Number(g.Points)||0;
  if(f||po||st){ S.inv.flyers+=f; S.inv.posters+=po; S.inv.stickers+=st; batchAdd_(S,{flyers:f,posters:po,stickers:st},Date.now()); }
  if(p){ var r0=rk_(S.e); S.w+=p; if(p>0) S.e+=p; S.w=Math.max(0,S.w); var r1=rk_(S.e); if(r1>r0) S.ch+=r1-r0; }
}
function finishAdv_(S, ev){ var a=S.adv; Object.keys(a.reward||{}).forEach(function(k){ S.min[k]=(S.min[k]||0)+a.reward[k]; }); ev.push({t:'advDone',name:a.name}); S.adv=null; }
function award_(S, n, o, ev){
  o = o||{}; n = Math.max(0, Number(n)||0);
  var r0 = rk_(S.e), extra = 0;
  if(n>0 && S.adv){ extra = Math.floor(n*(Math.min(3,S.adv.mult)-1)); if(o.consume!==false) S.adv.left--; }
  var tot = n+extra; S.w+=tot; S.e+=tot;
  if(S.adv && S.adv.left<=0) finishAdv_(S, ev);
  var r1 = rk_(S.e); if(r1>r0){ S.ch+=r1-r0; ev.push({t:'rank',rank:r1,chests:r1-r0}); }
  if(n>0 && !o.noBonuses) bonuses_(S, ev);
  return tot;
}
function bonuses_(S, ev){
  var st = {places:S.pl, flyers:S.dist.flyers||0, posters:S.dist.posters||0}, list = [];
  combos_().forEach(function(c){ if(S.cd.indexOf(c.id)<0 && (st[c.stat]||0)>=c.at){ S.cd.push(c.id); list.push({n:c.bonus,label:'combo'}); } });
  var day = new Date().toISOString().slice(0,10); if(S.days.indexOf(day)<0) S.days.push(day); S.days = S.days.slice(-60);
  var wk = Math.floor(Date.now()/(7*864e5)), win = cfg_('regularity.windowDays'), recent = S.days.filter(function(d){ return Date.now()-Date.parse(d) < win*864e5; }).length;
  if(recent>=cfg_('regularity.days') && S.rw!==wk){ S.rw = wk; list.push({n:cfg_('regularity.bonus'),label:'regular'}); }
  list.forEach(function(b){ ev.push({t:b.label,n:b.n}); award_(S,b.n,{noBonuses:true,consume:false},ev); });
}
function carry_(S, x){ S.carry = Math.round(((S.carry||0)+x)*1e6)/1e6; var w = Math.floor(S.carry+1e-9); S.carry = Math.round((S.carry-w)*1e6)/1e6; return w; }
function spottedBase_(lat, lng, country, city){
  var c = String(country||'').trim().toLowerCase(), ct = String(city||'').trim().toLowerCase();
  if(ct==='berlin' || c==='berlin') return cfg_('spotted.baseBerlin');
  if(c==='germany' || c==='deutschland') return cfg_('spotted.baseGermany');
  var base = cfg_('spotted.baseEurope');
  if(EUROPE_.indexOf(c)>=0) return base;
  if(!isFinite(lat) || !isFinite(lng)) return base;
  var km = distM_(52.5030,13.4557,lat,lng)/1000;
  var sc = base + Math.min(cfg_('spotted.maxDistanceKm'),km)*cfg_('spotted.scalePerKm');
  return Math.min(cfg_('spotted.max'), Math.max(base, Math.round(sc)));
}
function dayKey_(){ return new Date().toISOString().slice(0,10); }

var ACT_ = {
  drop: function(S, it, ctx, ev){
    var kind = it.kind==='restock' ? 'restock' : (it.kind==='poster' ? 'poster' : (it.kind==='stickers' ? 'stickers' : 'drop'));
    var mat = kind==='poster' ? 'posters' : (kind==='stickers' ? 'stickers' : 'flyers');
    var pid = clean_(it.placeId,40); if(!/^[\w-]{1,40}$/.test(pid)) throw new Error('Place not found.');
    var q = qty_(it[mat], 500); if(!q) throw new Error('Enter a positive quantity.');
    var pl = findRow_('Places','id',pid); if(pl && (!bool_(pl.active) || String(pl.status)==='flagged')) throw new Error('This place is temporarily unavailable.');
    // build 60: no material bag any more. Anyone can tell us where they left material; daily limits keep it fair and the admin can undo a delivery.
    var today = dayKey_(), rows = table_('World').rows, mineToday = rows.filter(function(r){ return r.Kind==='drop' && r.PlayerCode===ctx.code && String(r.At).slice(0,10)===today && !bool_(r.Hidden); });
    if(mineToday.length >= 60) throw new Error('That is plenty for today, Lunito!');
    var col = mat.charAt(0).toUpperCase()+mat.slice(1), doneToday = mineToday.reduce(function(a,r){ return a + (Number(r[col])||0); }, 0), cap = cfg_('limits.'+mat+'PerDay');
    if(doneToday + q > cap) throw new Error(doneToday>=cap ? 'That is plenty of '+mat+' for today, Lunito! Come back tomorrow.' : 'Today you can log '+(cap-doneToday)+' more '+mat+'.');
    var pts = 0, repeat = false, hot = false;
    if(mat==='flyers'){
      var per = cfg_('points.deliverPerItem'), now = Date.now();
      var drops = rows.filter(function(r){ return r.Kind==='drop' && String(r.PlaceId)===pid && Number(r.Flyers)>0 && !bool_(r.Rep) && !bool_(r.Hidden); })
        .map(function(r){ return {at:ms_(r.At), by:String(r.PlayerCode)}; }).sort(function(a,b){ return b.at-a.at; });
      var last = drops[0] || null, own = null; for(var i=0;i<drops.length;i++){ if(drops[i].by===ctx.code){ own = drops[i]; break; } }
      var ownLast = !!last && last.by===ctx.code, elapsed = last ? now-last.at : Infinity;
      if(own){ if(kind==='restock' && now-own.at>=86400000 && elapsed>=86400000) pts = q*per; else { pts = 0; repeat = true; } }
      else if(last && elapsed<86400000 && !ownLast){ pts = q*per*cfg_('points.flyerHotMultiplier'); hot = true; }
      else if(ownLast){ pts = 0; repeat = true; }
      else pts = q*per;
    } else pts = q*cfg_(mat==='stickers' ? 'points.stickerPerItem' : 'points.posterPerItem');
    if(it.photo && mat==='posters') pts += cfg_('points.deliveryPhoto');
    pts = carry_(S, pts);
    S.inv[mat] = Math.max(0, S.inv[mat]-q); S.dist[mat] += q;
    var left = q; S.bt.forEach(function(b){ if(b.expired || left<=0) return; var av=Math.max(0,(b.taken[mat]||0)-(b.delivered[mat]||0)), t=Math.min(left,av); b.delivered[mat]=(b.delivered[mat]||0)+t; left-=t; });
    var got = award_(S, pts, {}, ev);
    var o = {Id:clean_(it.id,40),Kind:'drop',PlaceId:pid,Nick:ctx.nick,PlayerCode:ctx.code,Flyers:0,Posters:0,Stickers:0,At:new Date().toISOString(),Rep:repeat,Text:'pts:'+got};
    o[mat.charAt(0).toUpperCase()+mat.slice(1)] = q; appendObj_('World', o);
    return {points:got, repeat:repeat, hot:hot};
  },
  sight: function(S, it, ctx, ev){
    // Every sighting is recorded and shown to everybody at once. Only the Mondinos have rules.
    var country = clean_(it.country,60).trim() || 'Unknown', lat = Number(it.lat), lng = Number(it.lng);
    if(!isFinite(lat) || !isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) throw new Error('Invalid location.');
    var now = Date.now(), rows = table_('World').rows.filter(function(r){ return r.Kind==='sight'; });
    var mine = rows.filter(function(r){ return r.PlayerCode===ctx.code && now-ms_(r.At) < 86400000; });
    if(mine.length>=15) throw new Error('That is plenty of stickers for today, Lunito! Come back tomorrow.');
    var eligible = !(mine.length>=3
      || mine.some(function(r){ return distM_(lat,lng,Number(r.Lat),Number(r.Lng)) < 200; })
      || mine.some(function(r){ return now-ms_(r.At) < 3600000; })
      || rows.some(function(r){ return !bool_(r.Hidden) && distM_(lat,lng,Number(r.Lat),Number(r.Lng)) < 200; }));
    var got = 0, id = clean_(it.id,40);
    if(eligible) got = award_(S, spottedBase_(lat,lng,country,it.city) + (it.photo ? cfg_('points.spottedPhoto') : 0), {}, ev);
    appendObj_('World',{Id:id,Kind:'sight',Lat:Math.round(lat*100000)/100000,Lng:Math.round(lng*100000)/100000,Nick:ctx.nick,PlayerCode:ctx.code,Text:clean_(it.text,160),Country:country,At:new Date().toISOString()});
    var th = String(it.thumb||''); if(/^data:image\/jpeg;base64,[A-Za-z0-9+\/=]+$/.test(th) && th.length<=30000) appendObj_('Thumbs',{Id:id,Data:th});
    return {points:got, noPoints:!eligible};
  },
  discover: function(S, it, ctx, ev){
    var d = dayKey_(); if(S.dd.d!==d) S.dd = {d:d,n:0};
    if(S.dd.n>=10) throw new Error('That is plenty of new places for today, Lunito!');
    S.dd.n++; S.pl++;
    var got = award_(S, cfg_('points.discover') + (it.photo ? cfg_('points.discoverPhoto') : 0), {}, ev);
    return {points:got};
  },
  rate: function(S, it, ctx, ev){
    var pid = clean_(it.placeId,40); if(!pid) throw new Error('Place not found.');
    if(S.rated.indexOf(pid)>=0) throw new Error('One rating per profile in this demo.');
    var stars = Math.round(Number(it.stars)); if(!(stars>=1 && stars<=5)) stars = 5;
    S.rated.push(pid);
    appendObj_('World',{Id:'rt-'+clean_(it.id,36),Kind:'rate',PlaceId:pid,Nick:ctx.nick,PlayerCode:ctx.code,Text:String(stars),At:new Date().toISOString()});
    return {points:award_(S, cfg_('points.rating'), {}, ev)};
  },
  pickup: function(S, it, ctx, ev){
    if(S.pk) throw new Error('Request sent. Show your QR code to the staff to get it approved.');
    var q = {flyers:Math.min(qty_(it.flyers,300),cfg_('pickup.flyers')),posters:Math.min(qty_(it.posters,50),cfg_('pickup.posters')),stickers:Math.min(qty_(it.stickers,100),cfg_('pickup.stickers'))};
    if(!q.flyers && !q.posters && !q.stickers) throw new Error('Collect at least one item.');
    S.pk = true; batchAdd_(S, q, Date.now()); MATS_.forEach(function(k){ S.inv[k] += q[k]; });
    return {points:award_(S, cfg_('points.pickup'), {}, ev)};
  },
  advStart: function(S, it, ctx, ev){
    var a = ADV_[it.adv]; if(!a) throw new Error('Adventure not found.');
    if(S.adv) throw new Error('Finish or stop your current adventure first.');
    if(rk_(S.e)+1 < a.rank) throw new Error('Unlocks at Rank '+a.rank+'.');
    S.adv = {id:String(it.adv),name:a.name,mult:a.mult,left:a.uses,uses:a.uses,reward:a.reward}; return {};
  },
  advStop: function(S, it, ctx, ev){ S.adv = null; return {}; },
  craft: function(S, it, ctx, ev){
    var g = findRow_('Gadgets','id',clean_(it.item,30)); if(!g || !bool_(g.active)) throw new Error('Gadget not found.');
    if(S.gO.indexOf(g.id)>=0) throw new Error('You already have this one.');
    var cost = Number(g.cost)||0, rank = Number(g.rank)||1;
    if(rk_(S.e)+1 < rank) throw new Error('Unlocks at Rank '+rank+'.');
    if(S.w < cost) throw new Error('Not enough Mondinos.');
    for(var i=0;i<MINS_.length;i++){ var k=MINS_[i], n=Number(g[k])||0; if((S.min[k]||0)<n) throw new Error('Not enough '+k+'.'); }
    S.w -= cost; MINS_.forEach(function(k){ S.min[k] -= Number(g[k])||0; }); S.gO.push(String(g.id)); return {};
  },
  buy: function(S, it, ctx, ev){
    var c = findRow_('Cosmetics','id',clean_(it.item,30)); if(!c || !bool_(c.active)) throw new Error('Accessory not found.');
    if(S.aO.indexOf(c.id)>=0) return {};
    var cost = Number(c.cost)||0; if(rk_(S.e)+1 < outfitRank_(c)) throw new Error('Unlocks at Rank '+outfitRank_(c)+'.');
    if(S.w < cost) throw new Error('Not enough Mondinos.');
    S.w -= cost; S.aO.push(String(c.id)); return {};
  },
  chest: function(S, it, ctx, ev){
    if(S.ch<1) throw new Error('No chests left.');
    var r = rk_(S.e)+1, pool = [];
    table_('Gadgets').rows.forEach(function(g){ if(bool_(g.active) && (Number(g.rank)||1)<=r && S.gO.indexOf(String(g.id))<0) pool.push(['g',String(g.id),String(g.name)]); });
    table_('Cosmetics').rows.forEach(function(c){ var k=String(c.kind); if(bool_(c.active) && Number(c.cost)>0 && ['hairStyle','headgear','suitStyle'].indexOf(k)<0 && outfitRank_(c)<=r && S.aO.indexOf(String(c.id))<0) pool.push(['o',String(c.id),String(c.name)]); });
    if(!pool.length) throw new Error('Nothing new to find at your rank yet. Rank up to unlock more!');
    var p = pool[Math.floor(Math.random()*pool.length)]; S.ch--;
    if(p[0]==='g') S.gO.push(p[1]); else S.aO.push(p[1]);
    return {kind:p[0], item:p[1], name:p[2]};
  },
  route: function(S, it, ctx, ev){
    var ids = actList_(it.ids,3), started = Number(it.startedAt)||0, now = Date.now();
    if(ids.length!==3 || started<now-26*3600000 || started>now+60000) throw new Error('This route has expired.');
    var d = dayKey_(); if(S.rd.d!==d) S.rd = {d:d,n:0}; if(S.rd.n>=2) throw new Error('Two Moon routes a day is the limit, Lunito!');
    var rows = table_('World').rows.filter(function(r){ return r.Kind==='drop' && r.PlayerCode===ctx.code && ms_(r.At)>=started-60000; });
    var ok = ids.every(function(id,i){ return ids.indexOf(id)===i && rows.some(function(r){ return String(r.PlaceId)===id; }); });
    if(!ok) throw new Error('Visit all three stops first.');
    S.rd.n++; return {points:award_(S, cfg_('points.route'), {noBonuses:true,consume:false}, ev)};
  },
  redeem: function(S, it, ctx, ev){
    var rw = findRow_('Rewards','id',clean_(it.itemId,30)); if(!rw || !bool_(rw.active)) throw new Error('Prize not found.');
    var who = findRow_('Players','Code',ctx.code); if(who && String(who.Age)==='u16' && Number(rw.minAge)>=16) throw new Error('Prize not found.');
    if(Number(rw.stock)<=0) throw new Error('Not enough stock.');
    var cost = Number(rw.cost)||0; if(S.w<cost) throw new Error('Not enough Mondinos.');
    var id = clean_(it.id,40); if(!id || findRow_('Redemptions','ReqId',id)) return {};
    var open = table_('Redemptions').rows.some(function(r){ return r.PlayerCode===ctx.code && r.Item===String(rw.name) && r.Status==='pending'; });
    if(open) throw new Error('You already have a pending request for this prize.');
    S.w -= cost;
    appendObj_('Redemptions',{ReqId:id,PlayerCode:ctx.code,PlayerName:ctx.nick,Item:clean_(rw.name,60),Cost:cost,Category:clean_(rw.category,20),Status:'pending',RequestedAt:now_(),UpdatedAt:now_()});
    return {};
  }
};

HANDLERS.act = function(req){
  schema_();
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var row = findRow_('Players','Code',p.code);
  if(!row){ upsertPlayer_(p); row = findRow_('Players','Code',p.code); }
  var S = stateOf_(row, req.snap);
  var ctx = {code:p.code, nick:clean_(row.Name||p.name,40)};
  var res = [];
  expire_(S, Date.now());
  (req.intents||[]).slice(0,25).forEach(function(it){
    var id = clean_(it&&it.id,40), r = {id:id,ok:false};
    if(!id){ res.push(r); return; }
    if(S.seen.indexOf(id)>=0){ r.ok = true; r.dup = true; res.push(r); return; }
    var fn = ACT_[String(it.t)];
    if(!fn){ r.err = 'unknown'; res.push(r); return; }
    var snapS = JSON.stringify(S), ev = [];
    try{ var out = fn(S, it, ctx, ev); r.ok = true; r.out = out||{}; r.ev = ev; S.seen.push(id); }
    catch(e){ S = JSON.parse(snapS); r.err = String(e.message||e); S.seen.push(id); }
    res.push(r);
  });
  saveState_(row, S);
  return {ok:true, results:res, state:publicState_(S)};
};


// ---------------- build 53: Arcade panel info, and the main menu layout set in Admin > Menu ----------------
HANDLERS.arcadeInfo = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var c = CacheService.getScriptCache(), day = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'});
  var games = Object.keys(ARCADE_).map(function(g){ var L = arcTop_(g), top = null;
    for(var k=0; k<L.length && !top; k++){ var r = findRow_('Players','Code',L[k].c); if(r && String(r.Access||'')!=='banned' && String(r.Access||'')!=='removed') top = {name:String(r.Name||'Courier').slice(0,40), score:L[k].s, me:L[k].c===p.code}; }
    return {game:g, best:Number(c.get('arcb:'+p.code+':'+g)||0), top:top}; });
  return {ok:true, games:games, today:Number(c.get('arcd:'+p.code+':'+day)||0), cap:ARCADE_DAY_, max:ARCADE_MAX_};
};
function menuLayoutClean_(L){
  if(!L || typeof L!=='object') return null;
  var id = function(x){ x = String(x||''); return /^[a-z0-9-]{1,30}$/.test(x) ? x : ''; };
  var groups = (Array.isArray(L.groups) ? L.groups : []).slice(0,4).map(function(g){ return {name:clean_(g&&g.name,30)||'Menu', items:(Array.isArray(g&&g.items)?g.items:[]).slice(0,40).map(id).filter(Boolean)}; });
  var hidden = (Array.isArray(L.hidden) ? L.hidden : []).slice(0,40).map(id).filter(Boolean), subs = {};
  Object.keys(L.subs||{}).slice(0,40).forEach(function(k){ if(id(k)) subs[k] = clean_(L.subs[k],60); });
  return {groups:groups, hidden:hidden, subs:subs};
}
HANDLERS.adminMenu = function(req){ var r = findRow_('Config','Key','menu.layout'), L = null; try{ L = JSON.parse(r && r.Value || 'null'); }catch(e){} return {ok:true, layout:L}; };
HANDLERS.adminMenuSave = function(req){
  var L = req.layout===null ? null : menuLayoutClean_(req.layout), v = L ? JSON.stringify(L) : '', r = findRow_('Config','Key','menu.layout');
  if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config', {Key:'menu.layout', Value:v, 'What it does':'Order of the main menu buttons (set in Admin > Menu; empty = default)'});
  bust_(); return {ok:true, layout:L};
};

// ---------------- build 58: Mond Mini Land v3 — a circus park that simply runs ----------------
// Every number lives in sheets/mini-config.json (inlined here by the build). One row per player in "Mini" (Code, Data JSON).
// Real time, no calendar: the park is always open. Each time the player opens it, the server plays the time since the last
// visit in 10-minute steps (at most 8 hours): visitors come by the hour of the day and the park rating, pay one ticket for
// everything, eat, drop litter, use the toilets; rides break; staff cleans and repairs; the rating follows how happy people are.
var MINI_CFG_ = {};
function mc_(){ return MINI_CFG_; }
function miniRng_(seed){ var h=1779033703^seed.length; for(var i=0;i<seed.length;i++){ h=Math.imul(h^seed.charCodeAt(i),3432918353); h=h<<13|h>>>19; }
  return function(){ h=Math.imul(h^(h>>>16),2246822507); h=Math.imul(h^(h>>>13),3266489909); h^=h>>>16; return (h>>>0)/4294967296; }; }
function miniNow_(req){ return (prop_('TEST_CLOCK')==='1' && Number(req.now)>0) ? Number(req.now) : Date.now(); }
function miniMoon_(real){ var age = (((real - Date.UTC(2000,0,6,18,14)) / 864e5) % 29.530588853 + 29.530588853) % 29.530588853; return {age:Math.round(age*10)/10, phase:age/29.530588853, full:Math.abs(age-14.765)<1.1}; }
function miniFlyers_(code, from, to){ var n = 0; table_('World').rows.forEach(function(r){ if(r.PlayerCode===code && r.Kind==='drop'){ var t = ms_(r.At); if(t>=from && t<=to) n += Number(r.Flyers)||0; } }); return n; }
/* Berlin hour (summer time from the last Sunday of March to the last Sunday of October) */
function miniLastSun_(y, m){ var d = new Date(Date.UTC(y, m+1, 0)); return Date.UTC(y, m, d.getUTCDate() - d.getUTCDay(), 1); }
function miniHour_(t){ var y = new Date(t).getUTCFullYear(), dst = t >= miniLastSun_(y,2) && t < miniLastSun_(y,9); return new Date(t + (dst?2:1)*36e5).getUTCHours(); }
function miniNight_(h){ return h>=19 || h<7; }
/* ---- land ---- */
function miniLot_(id){ var L = mc_().lots.list; for(var i=0;i<L.length;i++) if(L[i].id===id) return L[i]; return null; }
function miniOwned_(S, x, y){ var P = mc_().plot; if(x>=0 && y>=0 && x<P.w && y<P.h) return 'start';
  var own = S.map.own; for(var i=0;i<own.length;i++){ var l = miniLot_(own[i]); if(l && x>=l.x && y>=l.y && x<l.x+l.w && y<l.y+l.h) return l.id; } return ''; }
function miniLotAdjacent_(S, l){ for(var x=l.x-1;x<=l.x+l.w;x++) for(var y=l.y-1;y<=l.y+l.h;y++){ var edge = (x===l.x-1||x===l.x+l.w)!==(y===l.y-1||y===l.y+l.h); if(edge && miniOwned_(S,x,y)) return true; } return false; }
function miniLotCost_(S){ var C = mc_().lots.costs; return C[Math.min(S.map.own.length, C.length-1)]; }
function miniArea_(S){ var P = mc_().plot, n = P.w*P.h; S.map.own.forEach(function(id){ var l = miniLot_(id); if(l) n += l.w*l.h; }); return n; }
/* ---- buildings, paths, what the visitors can reach ---- */
function miniFoot_(b){ var d = mc_().buildings[b.type], w = d.size[0], h = d.size[1]; if(b.rot%2){ var t=w; w=h; h=t; } return {w:w, h:h}; }
function miniTiles_(b){ var f = miniFoot_(b), out = []; for(var x=0;x<f.w;x++) for(var y=0;y<f.h;y++) out.push((b.x+x)+','+(b.y+y)); return out; }
function miniFree_(S, tiles, skipId){ var C = mc_(), gate = C.plot.gate[0]+','+C.plot.gate[1], used = {}; used[gate] = 1;
  Object.keys(S.map.paths).forEach(function(k){ used[k] = 1; }); S.map.b.forEach(function(b){ if(b.id!==skipId) miniTiles_(b).forEach(function(k){ used[k] = 1; }); });
  return tiles.every(function(k){ var xy = k.split(',').map(Number); return !!miniOwned_(S, xy[0], xy[1]) && !used[k]; }); }
function miniReach_(S){ var P = mc_().plot, gate = P.gate[0]+','+P.gate[1], seen = {}, q = [gate]; seen[gate] = 1;
  while(q.length){ var k = q.shift(), xy = k.split(',').map(Number); [[1,0],[-1,0],[0,1],[0,-1]].forEach(function(d){ var n = (xy[0]+d[0])+','+(xy[1]+d[1]); if(S.map.paths[n] && !seen[n]){ seen[n] = 1; q.push(n); } }); }
  var linked = {}; S.map.b.forEach(function(b){ var f = miniFoot_(b);
    for(var x=-1;x<=f.w;x++) for(var y=-1;y<=f.h;y++){ var inside = x>=0&&x<f.w&&y>=0&&y<f.h, corner = (x<0||x>=f.w)&&(y<0||y>=f.h); if(inside||corner) continue; if(seen[(b.x+x)+','+(b.y+y)]) linked[b.id] = true; } });
  return {seen:seen, linked:linked}; }
function miniGap_(a, b){ var fa = miniFoot_(a), fb = miniFoot_(b); var dx = Math.max(0, b.x-(a.x+fa.w-1), a.x-(b.x+fb.w-1)), dy = Math.max(0, b.y-(a.y+fa.h-1), a.y-(b.y+fb.h-1)); return Math.max(dx, dy); }
/* ---- everything the layout gives, at a given hour ---- */
function miniStats_(S, hour){
  var C = mc_(), D = C.buildings, R = miniReach_(S), night = miniNight_(hour), P = {linked:R.linked, make:0, need:0, fun:0, cap:0, food:0, kinds:{}, wc:0, wca:false, bins:0, benches:0, info:false, happy:0,
    beauty:0, styles:{}, rides:0, accFun:0, litter:0, unlinked:0, upkeep:0, broken:0};
  S.map.b.forEach(function(b){ var d = D[b.type]; P.upkeep += d.upkeep||0;
    if(d.make && (!d.solar || (hour>=C.power.solarFrom && hour<C.power.solarTo))) P.make += d.make;
    if(d.beauty) P.beauty += d.beauty; if(d.night && night) P.beauty += d.night;
    if(d.bin) P.bins++; if(d.rest) P.benches++;
    var needsPath = d.fun || d.food || d.wc || d.info;
    if(needsPath && !R.linked[b.id]){ P.unlinked++; return; }
    if(d.kw) P.need += d.kw; });
  P.ratio = P.need ? Math.min(1, P.make/P.need) : 1;
  S.map.b.forEach(function(b){ var d = D[b.type]; if(!R.linked[b.id]) return; var pw = d.kw ? P.ratio : 1;
    if(d.fun){ if(S.brk[b.id]){ P.broken++; return; }
      var boost = 1; if(d.show) S.map.b.forEach(function(o){ var od = D[o.type]; if(od.boost && miniGap_(o, b) <= od.radius && (o.type!=='lights' || night)) boost += od.boost; });
      var f = d.fun*Math.min(1.5, boost)*pw; P.fun += f; P.cap += d.cap*pw; if(d.acc) P.accFun += f;
      P.styles[d.show ? 'show:'+(b.show||'clowns') : b.type] = 1; if(d.ride) P.rides++; }
    if(d.food){ P.food += d.cap*pw; P.kinds[d.food] = 1; P.litter += d.litter||0; }
    if(d.wc){ P.wc += d.wc; if(d.wca) P.wca = true; }
    if(d.info) P.info = true; if(d.happy) P.happy += d.happy; });
  P.fun += (S.staff.clown||0)*C.staff.clown.fun;
  var paths = Object.keys(S.map.paths), paved = paths.filter(function(k){ return S.map.paths[k]==='p'; }).length;
  P.paths = paths.length; P.paved = paved;
  S.map.own.forEach(function(id){ var l = miniLot_(id); if(l && l.canal) P.beauty += C.lots.canalBeauty; });
  P.area = miniArea_(S);
  P.variety = Object.keys(P.styles).length;
  P.wages = Object.keys(C.staff).reduce(function(a,k){ return a + (S.staff[k]||0)*C.staff[k].wage; }, 0);
  return P; }
function miniClamp_(v){ return Math.max(0, Math.min(1, v)); }
function miniFair_(P){ var F = mc_().fairPrice; return Math.min(F.max, F.base + F.perFun*P.fun); }
function miniFactors_(S, P, arr, demand){
  var C = mc_(), W = C.weights, a = Math.max(arr, 10), f = {};
  var load = P.cap ? demand/P.cap : 0, queue = load>1 ? 1 - Math.min(0.35, (load-1)*0.35) : 1;
  f.fun = P.fun>0 ? miniClamp_((1 - Math.exp(-P.fun/70)) * (0.85 + 0.05*Math.min(3, P.variety-1)) * queue) : 0;
  f.food = P.food>0 ? miniClamp_(0.7*Math.min(1, P.food/a) + 0.3*Math.min(1, Object.keys(P.kinds).length/3)) : 0;
  f.toilets = P.wc>0 ? miniClamp_(P.wc/a) : 0;
  f.clean = miniClamp_(1 - S.dirt/C.dirt.max);
  f.beauty = miniClamp_(1 - Math.exp(-P.beauty/(12 + P.area*0.12)));
  var paved = P.paths ? P.paved/P.paths : 0, rest = P.paths ? Math.min(1, P.benches*10/P.paths) : 0, step = P.fun>0 ? P.accFun/P.fun : 0;
  f.access = miniClamp_(0.3*paved + 0.25*(P.wca?1:0) + 0.2*rest + 0.15*step + 0.1*(P.info?1:0));
  f.value = miniClamp_(1.25 - 0.5*S.price/miniFair_(P));
  var t = 0; Object.keys(W).forEach(function(k){ t += W[k]*f[k]; });
  t = 5*t*(0.7 + 0.3*P.ratio) + P.happy*5; if(P.fun<=0) t = Math.min(t, 0.5);
  return {f:f, target:Math.max(0, Math.min(5, Math.round(t*100)/100)), access:{paved:paved, wca:P.wca, rest:rest, step:step, info:P.info}}; }
function miniAds_(S){ var A = mc_().ads||{boost:0, max:0}, n = S.map.b.filter(function(b){ var d = mc_().buildings[b.type]; return d && d.ad; }).length; return 1 + A.boost*Math.min(A.max, n); }
function miniDemand_(S, P, hour, pub, moon){ var C = mc_(), Dm = C.demand, fair = miniFair_(P); pub = pub*miniAds_(S);
  var peak = (Dm.base + Dm.perStar*Math.pow(Math.max(0, S.rating), Dm.pow)) * pub * (moon ? Dm.fullMoon : 1) * Math.max(0.15, Math.min(1.5, 1.5 - 0.6*S.price/fair));
  return peak * C.dayCurve[hour]; }
/* ---- reviews: a visitor says what stood out (the best or the worst thing) ---- */
function miniReview_(S, F, P, t, rng){ var C = mc_(), R = C.reviews, N = C.names, keys = Object.keys(F.f), lo = keys[0], hi = keys[0];
  keys.forEach(function(k){ if(F.f[k]<F.f[lo]) lo = k; if(F.f[k]>F.f[hi]) hi = k; });
  var bad = rng() < 0.55, pool, k, stars;
  if(P.ratio<0.9 && rng()<0.5){ k = 'power'; bad = true; }
  else if(P.broken && rng()<0.4){ k = 'broken'; bad = true; }
  else k = bad ? lo : hi;
  if(bad && F.f[k]!=null && F.f[k]>0.75) bad = false;
  pool = (R[k]||{})[bad?'bad':'good']; if(!pool || !pool.length){ pool = R.fun[bad?'bad':'good']; }
  var txt = pool[Math.floor(rng()*pool.length)];
  if(txt.indexOf('{x}')>=0){ var br = S.map.b.filter(function(b){ return S.brk[b.id]; })[0]; txt = txt.replace('{x}', br ? C.buildings[br.type].name.toLowerCase() : 'ride'); }
  stars = Math.max(1, Math.min(5, Math.round(S.rating + (bad ? -1 : 0.6) + (rng()-0.5))));
  return {at:t, k:k, good:!bad, s:stars, t:txt, by:N.first[Math.floor(rng()*N.first.length)]+' from '+N.from[Math.floor(rng()*N.from.length)]}; }
/* ---- play the time between two moments ---- */
function miniSim_(S, code, from, to){
  var C = mc_(), step = C.stepMin*60000, out = {v:0, inc:0, cost:0, broke:[], fixed:[], rev:[]}, pub = 1 + Math.min(C.demand.flyersMax, miniFlyers_(code, to-7*864e5, to)/C.demand.flyersPer);
  for(var t = from; t < to; t += step){
    var dt = Math.min(step, to-t)/36e5, hour = miniHour_(t), rng = miniRng_(code+':'+Math.floor(t/step));
    var P = miniStats_(S, hour), mech = S.staff.mechanic||0, R = C.repair, rideN = S.map.b.filter(function(b){ return C.buildings[b.type].ride; }).length;
    Object.keys(S.brk).forEach(function(id){ var b = S.map.b.filter(function(x){ return x.id===id; })[0]; if(!b){ delete S.brk[id]; return; }
      var fix = S.brk[id] + (mech ? R.mechMin*Math.max(1, rideN/(mech*R.ridesPerMech))*60000 : R.selfHours*36e5);
      if(t >= fix){ delete S.brk[id]; if(!mech){ S.mm -= R.selfCost; out.cost += R.selfCost; } out.fixed.push(C.buildings[b.type].name); } });
    var demand = miniDemand_(S, P, hour, pub, miniMoon_(t).full), arr = P.cap>0 ? Math.min(demand, P.cap) : 0;
    S.map.b.forEach(function(b){ var d = C.buildings[b.type]; if(d.ride && P.linked[b.id] && !S.brk[b.id] && rng() < d.ride*dt*(arr>5?1:0.3)){ S.brk[b.id] = t; out.broke.push(d.name); } });
    var F = miniFactors_(S, P, arr, demand), v = arr*dt, inc = v*S.price, cost = (P.upkeep + P.wages)*dt;
    S.mm += inc - cost; out.v += v; out.inc += inc; out.cost += cost;
    var Dt = C.dirt, cover = Math.min(1, P.bins*Dt.binPerPaths/Math.max(1, P.paths)), per = Dt.perVisitor*(1 + Dt.foodShare*Math.min(1, P.litter/3))*(1 - Dt.binCut*cover);
    S.dirt = Math.max(0, Math.min(Dt.max, S.dirt + v*per - (S.staff.cleaner||0)*C.staff.cleaner.clean*dt));
    S.rating += (F.target - S.rating)*(1 - Math.pow(0.5, dt/C.ratingHalfLifeH)); S.rating = Math.round(S.rating*1000)/1000;
    var hk = String(Math.floor(t/36e5)), H = S.hours[hk] || (S.hours[hk] = {v:0, inc:0, cost:0});
    H.v += v; H.inc += inc; H.cost += cost;
    if(v>0 && Math.floor(t/36e5) !== Math.floor((t-step)/36e5) && rng()<0.7){ var rv = miniReview_(S, F, P, t, rng); S.reviews.push(rv); out.rev.push(rv); }
    S.arr = arr; }
  var keep = Object.keys(S.hours).map(Number).sort(function(a,b){ return a-b; }).slice(-24), H2 = {}; keep.forEach(function(k){ H2[k] = S.hours[k]; }); S.hours = H2;
  S.reviews = S.reviews.slice(-12); S.mm = Math.round(S.mm*100)/100;
  return out; }
function miniFresh_(now){ var C = mc_(); return {v:3, mm:C.start.mm, price:C.start.price, rating:C.start.rating, dirt:0, arr:0, staff:{cleaner:0, mechanic:0, clown:0}, brk:{},
  map:{paths:{}, b:[], own:[]}, nid:1, born:now, done:now, hours:{}, reviews:[]}; }
function miniLoad_(code, now){
  if(!validCode_(code)) throw new Error('bad player code');
  var pr = findRow_('Players','Code',code); if(!pr) throw new Error('Unknown player');
  var C = mc_(), row = findRow_('Mini','Code',code), S = null; try{ S = row ? JSON.parse(row.Data||'{}') : null; }catch(e){ S = null; }
  if(!S || S.v!==3) S = miniFresh_(now);
  var away = now - S.done, span = Math.min(away, C.offlineHours*36e5), sim = span>0 ? miniSim_(S, code, S.done, S.done + span) : null;
  var found = [];
  S.map.b.filter(function(b){ return b.type==='ruins' && b.clearing && b.clearing<=now; }).forEach(function(b){ var R = C.lots.ruinsReward, r = miniRng_('ruins:'+code), v = Math.round(R[0] + r()*(R[1]-R[0]));
    S.mm += v; found.push('Clearing the old wagons you found a 1920s circus poster and sold it: +'+v+' MM'); S.map.b = S.map.b.filter(function(x){ return x.id!==b.id; }); });
  S.done = now; S.name = clean_(pr.Name, 40);
  var arcadeMM = 0; try{ var PS = stateOf_(pr); if(PS.mmp>0){ arcadeMM = Math.round(PS.mmp); S.mm += arcadeMM; S.arcTot = (S.arcTot||0)+arcadeMM; PS.mmp = 0; saveState_(pr, PS); } }catch(e){}
  return {row:row, S:S, pr:pr, arcade:arcadeMM, chron: (away >= 15*60000 && sim && (sim.v>=1 || sim.broke.length)) ? {mins:Math.round(away/60000), capped:away>span, v:Math.round(sim.v), inc:Math.round(sim.inc), cost:Math.round(sim.cost), broke:sim.broke.slice(0,3), fixed:sim.fixed.slice(0,3), rev:sim.rev.slice(-1)[0]||null, found:found} : (found.length ? {mins:0, v:0, inc:0, cost:0, broke:[], fixed:[], found:found} : null)}; }
function miniSave_(c, code, now){ var data = JSON.stringify(c.S);
  if(c.row) setCells_('Mini', c.row._row, {Data:data, UpdatedAt:new Date(now).toISOString()}); else appendObj_('Mini', {Code:code, Data:data, UpdatedAt:new Date(now).toISOString()}); }
function miniTips_(S, P, F){ var C = mc_(), t = [];
  if(!S.map.b.some(function(b){ return C.buildings[b.type].fun; })) t.push('Build a tent or a ride: without fun, nobody buys a ticket.');
  if(P.unlinked) t.push(P.unlinked+' building'+(P.unlinked>1?'s are':' is')+' not connected to the entrance by a path.');
  if(P.ratio<1) t.push('Not enough power: '+Math.round(P.make)+' of '+P.need+' kW. Build a generator (or solar for the day).');
  if(P.broken) t.push(P.broken+' ride'+(P.broken>1?'s are':' is')+' broken. A mechanic fixes them in minutes.');
  if(F.f.food<0.5) t.push(P.food? 'More food stalls: people queue to eat.' : 'No food yet: add a popcorn cart or a drinks bar.');
  if(F.f.toilets<0.6) t.push(P.wc ? 'More toilets: the queues are long.' : 'No toilets yet: visitors need them.');
  if(F.f.clean<0.6) t.push('The park is dirty: hire cleaners and put bins along the paths.');
  if(F.f.beauty<0.4) t.push('Make it prettier: flowers, trees, fountains and lights.');
  if(F.access.paved<0.8 && P.paths) t.push('Pave the paths: gravel is hard for wheelchairs and prams.');
  if(!F.access.wca) t.push('Add an accessible toilet.');
  if(P.paths && F.access.rest<0.7) t.push('Add benches so people can rest (one every 10 path tiles).');
  if(F.f.value<0.5) t.push('The ticket feels expensive for what the park offers.');
  return t.slice(0, 5); }
function miniView_(c, code, now, own){
  var C = mc_(), S = c.S, hour = miniHour_(now), P = miniStats_(S, hour), pub = 1 + Math.min(C.demand.flyersMax, (own ? miniFlyers_(code, now-7*864e5, now) : 0)/C.demand.flyersPer);
  var demand = miniDemand_(S, P, hour, pub, miniMoon_(now).full), arr = P.cap>0 ? Math.min(demand, P.cap) : 0, F = miniFactors_(S, P, arr, demand);
  var hrs = Object.keys(S.hours).map(Number).sort(function(a,b){ return a-b; }).map(function(k){ var h = S.hours[k]; return {h:k, v:Math.round(h.v), inc:Math.round(h.inc), cost:Math.round(h.cost)}; });
  var day = hrs.filter(function(h){ return h.h > Math.floor(now/36e5)-24; }).reduce(function(a,h){ a.v += h.v; a.inc += h.inc; a.cost += h.cost; return a; }, {v:0, inc:0, cost:0});
  return {ok:true, now:now, hour:hour, night:miniNight_(hour), name:S.name||'', mm:Math.round(S.mm), price:S.price, rating:Math.round(S.rating*100)/100, target:F.target, f:F.f, access:F.access,
    vis:Math.round(arr), demand:Math.round(demand), cap:Math.round(P.cap), fun:Math.round(P.fun), fair:Math.round(miniFair_(P)*10)/10, power:{make:P.make, need:P.need, ratio:P.ratio},
    dirt:Math.round(S.dirt), staff:S.staff, upkeep:Math.round(P.upkeep), wages:P.wages, day:day, hours:hrs, reviews:S.reviews.slice().reverse(), tips:own ? miniTips_(S, P, F) : [],
    moon:miniMoon_(now), flyers:own ? Math.round((pub-1)*100) : 0, ads:Math.round((miniAds_(S)-1)*100), chron:own ? c.chron : null, arcade:own ? (c.arcade||0) : 0,
    bank: own ? miniBank_(S, c, now) : null,
    map:{w:C.plot.w, h:C.plot.h, gate:C.plot.gate, paths:S.map.paths, own:S.map.own,
      lots:C.lots.list.map(function(l){ var mine = S.map.own.indexOf(l.id)>=0; return {id:l.id, x:l.x, y:l.y, w:l.w, h:l.h, name:l.name, canal:!!l.canal, need:l.need, owned:mine, open:!mine && miniLotAdjacent_(S, l), cost:mine?0:miniLotCost_(S)}; }),
      b:S.map.b.map(function(b){ return {id:b.id, type:b.type, x:b.x, y:b.y, rot:b.rot, show:b.show||'', linked:!!P.linked[b.id], broken:!!S.brk[b.id], clearing:b.clearing||0}; })},
    cfg: own ? {exchange:C.exchange, arcadeCfg:C.arcade, catalog:C.buildings, cats:C.cats, paths:C.paths, staff:C.staff, styles:C.shows.styles, everyMin:C.shows.everyMin, ticket:C.ticket, refund:C.refund, ruinsHours:C.lots.ruinsHours, offlineHours:C.offlineHours} : null}; }
function miniDo_(req, fn){ var code = String((req.player||{}).code||''), now = miniNow_(req), c = miniLoad_(code, now);
  var err = fn ? fn(c.S, c, now) : null; miniSave_(c, code, now); var v = miniView_(c, code, now, true); if(err){ v.ok = false; v.error = err; } if(c.swapped) v.state = c.swapped; return v; }
HANDLERS.miniLoad = function(req){ return miniDo_(req, null); };
/* build 61: Mondinos → Micro Mondis (one way only), and what the arcade gave today */
function miniDay_(now){ return new Date(now).toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}); }
function miniBank_(S, c, now){ var X = mc_().exchange, d = miniDay_(now), used = S.xd && S.xd.d===d ? S.xd.n : 0, w = 0;
  try{ w = Math.floor(stateOf_(c.pr || findRow_('Players','Code',S.code||'')).w); }catch(e){}
  var armm = 0; try{ armm = Number(CacheService.getScriptCache().get('armm:'+(c.pr?c.pr.Code:'')+':'+d)||0); }catch(e){}
  return {wallet:w, rate:X.rate, left:Math.max(0, X.maxPerDay-used), max:X.maxPerDay, packs:X.packs, arcadeToday:armm, arcadeCap:(mc_().arcade||{}).perDay||0, arcadeTotal:S.arcTot||0}; }
HANDLERS.miniExchange = function(req){ var out = miniDo_(req, function(S, c, now){
  var X = mc_().exchange, n = Math.floor(Number(req.n)); if(!(n>=1 && n<=X.maxPerDay)) return 'Choose how many Mondinos to change.';
  var d = miniDay_(now), used = S.xd && S.xd.d===d ? S.xd.n : 0; if(used+n > X.maxPerDay) return 'Today you can change '+Math.max(0, X.maxPerDay-used)+' more Mondinos.';
  var PS = stateOf_(c.pr); if(PS.w < n) return 'You have '+Math.floor(PS.w)+' Mondinos.';
  PS.w -= n; saveState_(c.pr, PS); S.mm += n*X.rate; S.xd = {d:d, n:used+n}; c.swapped = publicState_(PS); return null; });
  return out; };
HANDLERS.miniBuild = function(req){ return miniDo_(req, function(S, c, now){
  var C = mc_(), type = String(req.type||''), d = C.buildings[type]; if(!d || d.hidden) return 'Unknown building.';
  var b = {id:'b'+(S.nid++), type:type, x:Math.floor(Number(req.x)), y:Math.floor(Number(req.y)), rot:((Math.floor(Number(req.rot))||0)%4+4)%4};
  if(!isFinite(b.x) || !isFinite(b.y)) return 'Pick a spot first.';
  if(d.show) b.show = C.shows.styles[req.show] ? String(req.show) : (type==='stage' ? 'music' : type==='spiegel' ? 'cabaret' : 'clowns');
  if(d.need && S.rating < d.need) return 'Needs a park rating of '+d.need+'★.';
  if(S.map.b.length >= 220) return 'Your park is full of things already.';
  if(!miniFree_(S, miniTiles_(b))) return 'That spot is not free.';
  if(d.lot && miniTiles_(b).some(function(k){ var xy = k.split(',').map(Number); return miniOwned_(S, xy[0], xy[1])!==d.lot; })) return 'Only on the plot "'+(miniLot_(d.lot)||{}).name+'".';
  if(S.mm < d.cost) return 'Not enough Micro Mondis.';
  S.mm -= d.cost; S.map.b.push(b); return null; }); };
HANDLERS.miniDemolish = function(req){ return miniDo_(req, function(S){
  var C = mc_(), id = String(req.id||''), b = S.map.b.filter(function(x){ return x.id===id; })[0]; if(!b) return 'Nothing to remove there.';
  if(C.buildings[b.type].hidden) return 'That one can’t simply be removed.';
  S.map.b = S.map.b.filter(function(x){ return x.id!==id; }); delete S.brk[id]; S.mm += Math.floor(C.buildings[b.type].cost*C.refund); return null; }); };
HANDLERS.miniShow = function(req){ return miniDo_(req, function(S){
  var C = mc_(), b = S.map.b.filter(function(x){ return x.id===String(req.id||''); })[0]; if(!b || !C.buildings[b.type].show) return 'That is not a tent.';
  if(!C.shows.styles[req.show]) return 'Unknown show.'; b.show = String(req.show); return null; }); };
HANDLERS.miniPath = function(req){ return miniDo_(req, function(S){
  var C = mc_(), kind = req.kind==='paved' ? 'p' : req.kind==='gravel' ? 'g' : '', tiles = (Array.isArray(req.tiles) ? req.tiles : []).slice(0, 80).map(function(t){ return Math.floor(Number(t[0]))+','+Math.floor(Number(t[1])); });
  tiles = tiles.filter(function(k,i){ return tiles.indexOf(k)===i; });
  if(req.kind==='erase'){ tiles.forEach(function(k){ delete S.map.paths[k]; }); return null; }
  if(!kind) return 'Unknown path.';
  var cost = C.paths[kind==='p'?'paved':'gravel'].cost, add = tiles.filter(function(k){ return S.map.paths[k] ? S.map.paths[k]!==kind && kind==='p' : miniFree_(S, [k]); });
  if(!add.length) return null; if(S.mm < add.length*cost) return 'Not enough Micro Mondis for '+add.length+' path tiles.';
  S.mm -= add.length*cost; add.forEach(function(k){ S.map.paths[k] = kind; }); return null; }); };
HANDLERS.miniBuyLot = function(req){ return miniDo_(req, function(S, c, now){
  var C = mc_(), l = miniLot_(String(req.lot||'')); if(!l) return 'Unknown plot.';
  if(S.map.own.indexOf(l.id)>=0) return 'You already own it.';
  if(!miniLotAdjacent_(S, l)) return 'Buy the land next to it first.';
  if(S.rating < l.need) return 'Needs a park rating of '+l.need+'★.';
  var cost = miniLotCost_(S); if(S.mm < cost) return 'Not enough Micro Mondis.';
  S.mm -= cost; S.map.own.push(l.id);
  if(l.oak) S.map.b.push({id:'b'+(S.nid++), type:'oldtree', x:l.oak[0], y:l.oak[1], rot:0});
  if(l.ruins) S.map.b.push({id:'b'+(S.nid++), type:'ruins', x:l.ruins[0], y:l.ruins[1], rot:0});
  return null; }); };
HANDLERS.miniClear = function(req){ return miniDo_(req, function(S, c, now){
  var b = S.map.b.filter(function(x){ return x.id===String(req.id||'') && x.type==='ruins'; })[0]; if(!b) return 'No ruins there.';
  if(b.clearing) return 'Already clearing.'; b.clearing = now + mc_().lots.ruinsHours*36e5; return null; }); };
HANDLERS.miniPrice = function(req){ return miniDo_(req, function(S){ var T = mc_().ticket, p = Math.round(Number(req.price)); if(!(p>=T.min && p<=T.max)) return 'Tickets cost between '+T.min+' and '+T.max+' MM.'; S.price = p; return null; }); };
HANDLERS.miniStaff = function(req){ return miniDo_(req, function(S){ var St = mc_().staff[String(req.role||'')]; if(!St) return 'Unknown job.';
  var n = Math.floor(Number(req.n)); if(!(n>=0 && n<=St.max)) return 'Between 0 and '+St.max+'.'; S.staff[req.role] = n; return null; }); };
/* other players' parks: the best ones, and a visit (read only) */
function miniAll_(){ var out = []; try{ table_('Mini').rows.forEach(function(r){ var S = null; try{ S = JSON.parse(r.Data||'{}'); }catch(e){} if(S && S.v===3 && S.map.b.length) out.push({code:r.Code, S:S}); }); }catch(e){} return out; }
HANDLERS.parkTop = function(req){ var me = String((req.player||{}).code||'');
  var L = miniAll_().sort(function(a,b){ return b.S.rating - a.S.rating; }).slice(0, 10).map(function(x){ return {pid:pid_(x.code), name:x.S.name||'A Lunito', rating:Math.round(x.S.rating*10)/10, things:x.S.map.b.length, me:x.code===me}; });
  return {ok:true, parks:L}; };
HANDLERS.parkVisit = function(req){ var pid = String(req.pid||''), x = miniAll_().filter(function(p){ return pid_(p.code)===pid; })[0]; if(!x) throw new Error('That park is closed.');
  var v = miniView_({S:x.S, chron:null}, x.code, Date.now(), false); v.visit = true; v.mm = null; v.staff = x.S.staff; return v; };

// ---------------- build 48: Club Passing on the main map ----------------
// Circles of up to 10 players (16+, sharing their location). Every phone draws the same clubs from the member list and the
// start time, so only joins, drops and a heartbeat every few seconds travel. 1 Mondino per minute in rhythm, max 3 per session,
// inside the daily mini-game cap.
var PASS_CHANGED_ = false, PASS_MAX_ = 10, PASS_IDLE_ = 25000, PASS_ALONE_ = 120000, PASS_MIN_ = 60, PASS_GIVE_ = 3;
function passLoad_(){
  var c = CacheService.getScriptCache(), L = [], raw = c.get('pass:c')||''; try{ L = JSON.parse(raw||'[]')||[]; }catch(e){ L = []; }
  var now = Date.now(), keep = [], log = null, n0 = L.reduce(function(a,k){ return a+(k.m||[]).length; },0);
  L.forEach(function(k){
    k.m = (k.m||[]).filter(function(m){ return now - m.b < PASS_IDLE_; });
    if(k.m.length>=2) k.two = now;
    if(!k.m.length || (k.m.length<2 && now-(k.two||k.at) > PASS_ALONE_)){
      if((k.peak||0)>=2 && (k.two||k.at)-k.at >= 20000){ log = log || passLogLoad_(); log.unshift({at:k.two||now, n:k.peak, secs:Math.round(((k.two||now)-k.at)/1000), names:(k.names||[]).slice(0,3)}); }
      return; }
    keep.push(k); });
  if(log) c.put('pass:log', JSON.stringify(log.filter(function(x){ return now-x.at < 14*864e5; }).slice(0,20)), 1300000);
  PASS_CHANGED_ = keep.length!==L.length || keep.reduce(function(a,k){ return a+k.m.length; },0)!==n0;
  return keep;
}
function passLogLoad_(){ try{ return JSON.parse(CacheService.getScriptCache().get('pass:log')||'[]')||[]; }catch(e){ return []; } }
function passSave_(L){ CacheService.getScriptCache().put('pass:c', JSON.stringify(L), 86400); }
function passPublic_(k){ return {id:k.id, at:k.at, peak:k.peak||k.m.length, m:k.m.map(function(m){ return {pid:m.p, name:m.n, look:m.l||{}, lat:m.la, lng:m.ln, j:m.j, x:m.x||0, d:m.d||0}; })}; }
function passWho_(p){
  if(!validCode_(p.code)) throw new Error('bad player code');
  var pr = findRow_('Players','Code',p.code); if(!pr) throw new Error('Unknown player');
  if(String(pr.Age)==='u16') throw new Error('Club Passing is for players 16 and over.');
  var row = findRow_('Presence','Code',p.code);
  if(!row || row.Lat==='' || row.Lng==='' || Date.now()-ms_(row.UpdatedAt) > 30*60000) throw new Error('Share your location to play Club Passing.');
  var look = {}; try{ look = JSON.parse(String(row.Look||'{}')); }catch(e){}
  return {c:p.code, p:pid_(p.code), n:String(pr.Name||row.Name||'Courier').slice(0,40), l:look, la:Number(row.Lat), ln:Number(row.Lng)};
}
function passMine_(L, code){ for(var i=0;i<L.length;i++) for(var j=0;j<L[i].m.length;j++) if(L[i].m[j].c===code) return {k:L[i], m:L[i].m[j]}; return null; }
function passAdd_(k, w){ var now = Date.now(); w.j = now; w.b = now; w.s = 0; w.e = 0; w.d = 0; w.x = 0; k.m.push(w);
  k.peak = Math.max(k.peak||0, k.m.length); k.names = k.names||[]; if(k.names.indexOf(w.n)<0 && k.names.length<10) k.names.push(w.n); if(k.m.length>=2) k.two = now; }
HANDLERS.passStart = function(req){
  var w = passWho_(req.player||{}), L = passLoad_(), mine = passMine_(L, w.c);
  if(!mine){ if(L.length>=20) throw new Error('Too many circles right now. Join one!');
    var k = {id:'pc'+Date.now().toString(36)+Math.random().toString(36).slice(2,6), at:Date.now(), m:[], peak:0, two:0, by:w.n}; passAdd_(k, w); L.push(k); passSave_(L); mine = {k:k}; }
  return {ok:true, now:Date.now(), circle:passPublic_(mine.k), me:w.p};
};
HANDLERS.passJoin = function(req){
  var w = passWho_(req.player||{}), L = passLoad_(), mine = passMine_(L, w.c), id = String(req.id||'');
  if(mine && mine.k.id!==id){ mine.k.m = mine.k.m.filter(function(m){ return m.c!==w.c; }); mine = null; }
  if(!mine){ var k = null; L.forEach(function(x){ if(x.id===id) k = x; });
    if(!k) throw new Error('This circle has ended. Start a new one!');
    if(k.m.length>=PASS_MAX_) throw new Error('This circle is full ('+PASS_MAX_+' jugglers).');
    passAdd_(k, w); mine = {k:k}; }
  L = L.filter(function(x){ return x.m.length; }); passSave_(L);
  return {ok:true, now:Date.now(), circle:passPublic_(mine.k), me:w.p};
};
HANDLERS.passBeat = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var L = passLoad_(), mine = passMine_(L, p.code), now = Date.now();
  if(!mine || mine.k.id!==String(req.id||'')){ passSave_(L); return {ok:true, gone:true, now:now}; }
  var k = mine.k, m = mine.m;
  if(req.leave){ k.m = k.m.filter(function(x){ return x.c!==p.code; }); passSave_(passLoad_Keep_(L)); return {ok:true, gone:true, now:now}; }
  var row = findRow_('Presence','Code',p.code); if(row && row.Lat!=='' ){ m.la = Number(row.Lat); m.ln = Number(row.Lng); }
  var secs = Math.max(0, Math.min(Number(req.secs)||0, (now-m.b)/1000 + 1, 8));
  m.s += secs; m.b = now; var d = Math.max(0, Math.floor(Number(req.drops)||0)); if(d>m.d){ m.d = d; m.x = now; }
  var give = 0;
  if(m.e < PASS_GIVE_ && Math.floor(m.s/PASS_MIN_) > m.e){
    var c = CacheService.getScriptCache(), day = new Date().toLocaleDateString('en-CA',{timeZone:'Europe/Berlin'}), dk = 'arcd:'+p.code+':'+day, today = Number(c.get(dk)||0);
    m.e++; if(today < ARCADE_DAY_){ give = 1; c.put(dk, String(today+1), 172800); grantNow_(p.code, {Points:1}); } }
  passSave_(L);
  var out = {ok:true, now:now, circle:passPublic_(k), me:m.p, secs:Math.round(m.s), earnedTotal:m.e, earned:give};
  if(give) out.state = stateSync_(p.code, null, false);
  return out;
};
function passLoad_Keep_(L){ var now = Date.now(); return L.filter(function(k){ if(k.m.length) return true;
  if((k.peak||0)>=2 && (k.two||k.at)-k.at >= 20000){ var log = passLogLoad_(); log.unshift({at:now, n:k.peak, secs:Math.round(((k.two||now)-k.at)/1000), names:(k.names||[]).slice(0,3)}); CacheService.getScriptCache().put('pass:log', JSON.stringify(log.slice(0,20)), 1300000); }
  return false; }); }

// ---------------- build 47: Health / diagnostics (errors, calls and versions are added by the Edge Function) ----------------
HANDLERS.adminDiag = function(req){
  var now = Date.now(), H = 36e5, last = 0, act1h = 0, act24 = 0;
  table_('Players').rows.forEach(function(r){ var t = ms_(r.LastSeen); if(t>last) last = t; if(now-t < H) act1h++; if(now-t < 24*H) act24++; });
  var online = 0; table_('Presence').rows.forEach(function(r){ if(now-ms_(r.UpdatedAt) < 3*60000 && r.Lat!=='' && r.Lat!=null) online++; });
  var lastW = 0; table_('World').rows.forEach(function(r){ var t = ms_(r.At); if(t>lastW) lastW = t; });
  var oldPick = 0; table_('Pickups').rows.forEach(function(r){ if(r.Status==='pending' && now-ms_(r.RequestedAt) > 48*H) oldPick++; });
  return {ok:true, game:{lastSeen:last, active1h:act1h, active24h:act24, onlineSharing:online, lastAction:lastW, oldPickups:oldPick}};
};
HANDLERS.adminDiagClear = function(req){ return {ok:true, sig:String(req.sig||'')}; };

// ---------------- build 16: admin overview, player editing, photo space ----------------
HANDLERS.adminStats = function(req){
  var now = Date.now(), DAY = 864e5;
  var pl = table_('Players').rows, wr = table_('World').rows, gr = table_('Grants').rows, ph = table_('Photos').rows;
  var day = function(ms){ return new Date(ms).toISOString().slice(0,10); };
  var grantBy = {}; gr.forEach(function(g){ var o = grantBy[g.PlayerCode]||(grantBy[g.PlayerCode]={f:0,p:0,s:0}); o.f+=Number(g.Flyers)||0; o.p+=Number(g.Posters)||0; o.s+=Number(g.Stickers)||0; });
  var worldBy = {}; wr.forEach(function(r){ if(r.Kind==='drop' && !bool_(r.Hidden)){ var o = worldBy[r.PlayerCode]||(worldBy[r.PlayerCode]={f:0,p:0,s:0}); o.f+=Number(r.Flyers)||0; o.p+=Number(r.Posters)||0; o.s+=Number(r.Stickers)||0; } });
  var P = {total:0,new24h:0,new7d:0,active24h:0,active7d:0,banned:0}, col = {flyers:0,posters:0,stickers:0}, del = {flyers:0,posters:0,stickers:0}, bags = {flyers:0,posters:0,stickers:0}, mond = {earned:0,wallet:0}, top = [];
  var newBy = {};
  pl.forEach(function(r){
    var banned = String(r.Access)==='banned'; if(banned) P.banned++;
    if(banned && String(r.Name)==='(deleted)') return;
    P.total++;
    var fs = ms_(r.FirstSeen), ls = ms_(r.LastSeen);
    if(now-fs < DAY) P.new24h++; if(now-fs < 7*DAY) P.new7d++; if(now-ls < DAY) P.active24h++; if(now-ls < 7*DAY) P.active7d++;
    if(fs && now-fs < 14*DAY){ var k = day(fs); newBy[k] = (newBy[k]||0)+1; }
    var S = null; try{ if(r.State) S = JSON.parse(r.State); }catch(e){}
    var g = grantBy[r.Code]||{f:0,p:0,s:0}, w = worldBy[r.Code]||{f:0,p:0,s:0};
    if(S){ var c = S.col||{}; col.flyers+=c.flyers||0; col.posters+=c.posters||0; col.stickers+=c.stickers||0; del.flyers+=S.dist.flyers||0; del.posters+=S.dist.posters||0; del.stickers+=S.dist.stickers||0; }
    else { col.flyers+=g.f; col.posters+=g.p; col.stickers+=g.s; if(Number(r.Earned)>0){ col.flyers+=cfg_('pickup.flyers'); col.posters+=cfg_('pickup.posters'); col.stickers+=cfg_('pickup.stickers'); } del.flyers+=w.f; del.posters+=w.p; del.stickers+=w.s; }
    bags.flyers+=Number(r.Flyers)||0; bags.posters+=Number(r.Posters)||0; bags.stickers+=Number(r.Stickers)||0;
    mond.earned+=Number(r.Earned)||0; mond.wallet+=Number(r.Wallet)||0;
    if(!banned) top.push({code:r.Code,name:r.Name,earned:Number(r.Earned)||0,wallet:Number(r.Wallet)||0,rank:(S?rk_(S.e):rk_(Number(r.Earned)||0))+1,flyers:S?(S.dist.flyers||0):w.f,lastSeen:r.LastSeen});
  });
  top.sort(function(a,b){ return b.earned-a.earned; });
  var sights = wr.filter(function(r){ return r.Kind==='sight' && !bool_(r.Hidden); });
  var flyBy = {}, sigBy = {};
  wr.forEach(function(r){ var t = ms_(r.At); if(!t || now-t > 14*DAY || bool_(r.Hidden)) return; var k = day(t);
    if(r.Kind==='drop') flyBy[k] = (flyBy[k]||0)+(Number(r.Flyers)||0); else if(r.Kind==='sight') sigBy[k] = (sigBy[k]||0)+1; });
  var daily = []; for(var i=13;i>=0;i--){ var k = day(now-i*DAY); daily.push({d:k, players:newBy[k]||0, flyers:flyBy[k]||0, stickers:sigBy[k]||0}); }
  var pcs = table_('Places').rows;
  var places = {active:0,unverified:0,flagged:0,added7d:0};
  pcs.forEach(function(r){ var st = String(r.status); if(bool_(r.active)) places.active++; if(st==='unverified'||st==='submitted') places.unverified++; if(st==='flagged') places.flagged++; if(now-ms_(r.updatedAt) < 7*DAY && String(r.addedBy||'').indexOf('Zirkus')<0) places.added7d++; });
  var bytes = 0, picked = 0, unknown = 0; ph.forEach(function(r){ var b = Number(r.Size)||0; bytes+=b; if(!b) unknown++; if(r.Pick==='yes') picked++; });
  var queues = {
    pickups: table_('Pickups').rows.filter(function(r){ return r.Status==='pending'; }).length,
    prizes: table_('Redemptions').rows.filter(function(r){ return r.Status==='pending'; }).length,
    reports: (function(){ var o = {}; table_('Flags').rows.forEach(function(r){ if(r.Status==='open') o[r.PlaceId]=1; }); return Object.keys(o).length; })()
  };
  return {ok:true, players:P, material:{collected:col, delivered:del, inBags:bags}, mondinos:mond,
    stickers:{total:sights.length, week:sights.filter(function(r){ return now-ms_(r.At) < 7*DAY; }).length},
    places:places, queues:queues, photos:{count:ph.length, bytes:bytes, picked:picked, unknownSize:unknown},
    top:top.slice(0,10), daily:daily, at:now_()};
};

HANDLERS.adminPlayerSave = function(req){
  var r = findRow_('Players','Code',req.code); if(!r) throw new Error('Player not found');
  var vals = {};
  if(req.name!==undefined){ var nm = clean_(req.name,24).trim(); if(!nm) throw new Error('The nickname cannot be empty'); vals.Name = nm; }
  if(req.notes!==undefined) vals.Notes = clean_(req.notes,200);
  if(req.trust!==undefined){ if(['new','trusted','flagged'].indexOf(req.trust)<0) throw new Error('bad trust'); vals.Trust = req.trust; }
  if(req.access!==undefined){ if(['','nochat','banned'].indexOf(req.access)<0) throw new Error('bad access'); vals.Access = req.access; }
  if(req.age!==undefined){ if(['','u16','16+'].indexOf(req.age)<0) throw new Error('bad age group'); vals.Age = req.age; }
  // exact numbers (a correction): they go into the player's real state
  var S = stateOf_(r), any = false;
  if(req.wallet!==undefined && req.wallet!==''){ S.w = Math.max(0, Number(req.wallet)||0); any = true; }
  if(req.earned!==undefined && req.earned!==''){ S.e = Math.max(0, Number(req.earned)||0); any = true; }
  ['flyers','posters','stickers'].forEach(function(k){ if(req[k]!==undefined && req[k]!==''){ S.inv[k] = qty_(req[k],100000); any = true; } });
  if(any) saveState_(r, S);
  var r2 = findRow_('Players','Code',req.code);
  if(Object.keys(vals).length) setCells_('Players', r2._row, vals);
  if(vals.Name){ var pz = findRow_('Presence','Code',req.code); if(pz) setCells_('Presence', pz._row, {Name:vals.Name}); }
  if(vals.Access==='banned' || vals.Name){ CacheService.getScriptCache().remove('rank'); }
  return {ok:true};
};

HANDLERS.adminPlayerDelete = function(req){
  var code = String(req.code||''); if(!validCode_(code)) throw new Error('bad code');
  var r = findRow_('Players','Code',code); if(!r) throw new Error('Player not found');
  if(String(req.confirm||'').trim().toLowerCase() !== String(r.Name||'').trim().toLowerCase()) throw new Error('Type the nickname exactly to confirm.');
  table_('Photos').rows.forEach(function(p){ if(p.PlayerCode===code && p.FileId) DriveApp.getFileById(p.FileId).setTrashed(true); });
  NativeSQL.run('delete from "Thumbs" where "Id" in (select "Id" from "World" where "PlayerCode"=$1)', [code]);
  ['World','Chat','Pickups','Redemptions','Grants','Log','Photos'].forEach(function(t){
    NativeSQL.run('delete from "'+t+'" where "PlayerCode"=$1', [code]); });
  NativeSQL.run('delete from "Presence" where "Code"=$1', [code]);
  NativeSQL.run('delete from "Flags" where "PlayerCode"=$1', [code]);
  if(req.block!==false) NativeSQL.run('update "Players" set "Name"=\'(deleted)\',"Access"=\'banned\',"Extras"=\'\',"State"=\'\',"Notes"=\'\',"Wallet"=0,"Earned"=0,"Flyers"=0,"Posters"=0,"Stickers"=0,"Age"=\'\' where "Code"=$1', [code]);
  else NativeSQL.run('delete from "Players" where "Code"=$1', [code]);
  CacheService.getScriptCache().remove('rank'); bust_();
  return {ok:true, blocked: req.block!==false};
};

// build 56: one place that removes a sighting everywhere: the map spot, its small photo, the full photo and its file
function sightRemove_(worldId){
  var w = findRow_('World','Id',worldId); if(w) setCells_('World', w._row, {Hidden:true});
  NativeSQL.run('delete from "Thumbs" where "Id"=$1', [worldId]);
  var r = findRow_('Photos','PhotoId','ph-'+worldId);
  if(r){ try{ if(r.FileId) DriveApp.getFileById(r.FileId).setTrashed(true); }catch(e){} NativeSQL.run('delete from "Photos" where "PhotoId"=$1', [r.PhotoId]); }
  CacheService.getScriptCache().remove('rank');
}
HANDLERS.adminPhotoDelete = function(req){
  var id = clean_(req.id,40), r = findRow_('Photos','PhotoId',id); if(!r) throw new Error('Photo not found');
  if(/^ph-/.test(id)) sightRemove_(id.slice(3));                       // the sighting on the map goes too
  else { if(r.FileId) DriveApp.getFileById(r.FileId).setTrashed(true); NativeSQL.run('delete from "Photos" where "PhotoId"=$1', [r.PhotoId]); }
  return {ok:true};
};
// build 60: deliveries are trusted; the admin sees the latest ones and can undo one (the Mondinos it gave are taken back)
HANDLERS.adminDrops = function(req){
  var places = {}; table_('Places').rows.forEach(function(r){ places[r.id] = String(r.name||''); });
  var items = table_('World').rows.filter(function(r){ return r.Kind==='drop'; }).slice(-150).reverse().map(function(r){
    var m = /^pts:([\d.]+)/.exec(String(r.Text||''));
    return {id:String(r.Id), nick:String(r.Nick||''), pid:pid_(r.PlayerCode), place:places[r.PlaceId]||String(r.PlaceId||''), flyers:Number(r.Flyers)||0, posters:Number(r.Posters)||0, stickers:Number(r.Stickers)||0,
      at:ms_(r.At), pts:m ? Number(m[1]) : null, hidden:bool_(r.Hidden)}; });
  return {ok:true, items:items};
};
HANDLERS.adminDropUndo = function(req){
  var w = findRow_('World','Id',clean_(req.id,40)); if(!w || w.Kind!=='drop') throw new Error('Delivery not found.');
  if(bool_(w.Hidden)) return {ok:true, already:true};
  setCells_('World', w._row, {Hidden:true});
  var m = /^pts:([\d.]+)/.exec(String(w.Text||'')), pts = m ? Math.round(Number(m[1])) : 0, row = findRow_('Players','Code',w.PlayerCode);
  if(pts>0 && row){ var S = stateOf_(row); S.w = Math.max(0, S.w-pts); S.e = Math.max(0, S.e-pts); saveState_(row, S);
    appendObj_('Grants',{GrantId:'U'+Date.now().toString(36)+Math.floor(Math.random()*1e5).toString(36), PlayerCode:w.PlayerCode, Type:'undo', Flyers:0, Posters:0, Stickers:0, Points:-pts,
      Note:'The circus team removed one of your deliveries.', By:'admin', CreatedAt:now_(), Applied:false}); }
  CacheService.getScriptCache().remove('rank');
  return {ok:true, pts:pts};
};
// build 56: small photos still on the map whose full photo was deleted before (or never arrived)
HANDLERS.adminSightOrphans = function(){
  var have = {}; table_('Photos').rows.forEach(function(r){ have[r.PhotoId]=1; });
  var th = {}; table_('Thumbs').rows.forEach(function(r){ th[r.Id]=r.Data||1; });   // on Supabase the picture itself is added afterwards
  var items = table_('World').rows.filter(function(r){ return r.Kind==='sight' && !bool_(r.Hidden) && th[r.Id] && !have['ph-'+r.Id]; })
    .slice(-40).reverse().map(function(r){ return {id:String(r.Id), nick:String(r.Nick||''), text:String(r.Text||''), at:ms_(r.At), thumb:th[r.Id]===1?'':String(th[r.Id])}; });
  return {ok:true, items:items};
};
HANDLERS.adminSightDelete = function(req){ var id = clean_(req.id,40); if(!findRow_('World','Id',id)) throw new Error('Not found'); sightRemove_(id); return {ok:true}; };
// build 56: the player who found a sticker can remove their own sighting and its photo
HANDLERS.sightDelete = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var id = clean_(req.id,40), w = findRow_('World','Id',id); if(!w || w.Kind!=='sight') return {ok:true, gone:true};
  if(w.PlayerCode!==p.code) throw new Error('Only who found it can remove it.');
  sightRemove_(id); return {ok:true};
};
// build 65: the nearest sticker on the map to a point, out of ALL reported stickers (worldGet only sends the newest 300).
HANDLERS.nearestSight = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var lat = Number(req.lat), lng = Number(req.lng);
  if(!isFinite(lat) || !isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) throw new Error('Invalid location.');
  var R = Math.PI/180, best = null, bd = Infinity;
  table_('World').rows.forEach(function(r){
    if(r.Kind!=='sight' || bool_(r.Hidden)) return;
    var la = Number(r.Lat), lo = Number(r.Lng); if(!isFinite(la) || !isFinite(lo) || (la===0 && lo===0)) return;
    var dLa = (la-lat)*R, dLo = (lo-lng)*R, h = Math.sin(dLa/2)*Math.sin(dLa/2)+Math.cos(lat*R)*Math.cos(la*R)*Math.sin(dLo/2)*Math.sin(dLo/2);
    var d = 12742*Math.asin(Math.min(1,Math.sqrt(h)));
    if(d<bd){ bd = d; best = r; }
  });
  if(!best) return {ok:true, s:null};
  return {ok:true, km:bd, s:{id:String(best.Id), lat:Number(best.Lat), lng:Number(best.Lng), text:String(best.Text||''), country:String(best.Country||''), nick:String(best.Nick||''), me:best.PlayerCode===p.code, at:ms_(best.At)}};
};
// build 63: correct where a sticker was found. The finder can do it for 15 days, the admin always.
// The Mondinos it earned do not change.
function sightMove_(w, req){
  var lat = Number(req.lat), lng = Number(req.lng);
  if(!isFinite(lat) || !isFinite(lng) || Math.abs(lat)>90 || Math.abs(lng)>180) throw new Error('Invalid location.');
  var text = clean_(req.text,160).trim(); if(!text) throw new Error('Write the address, please.');
  var country = clean_(req.country,60).trim() || String(w.Country||''), city = clean_(req.city,60).trim();
  lat = Math.round(lat*100000)/100000; lng = Math.round(lng*100000)/100000;
  setCells_('World', w._row, {Lat:lat, Lng:lng, Text:text, Country:country});
  var ph = findRow_('Photos','PhotoId','ph-'+w.Id);
  if(ph){ var o = {Country:country}; if(city) o.City = city; setCells_('Photos', ph._row, o); }
  return {ok:true, id:String(w.Id), lat:lat, lng:lng, text:text, country:country};
}
HANDLERS.sightMove = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var w = findRow_('World','Id',clean_(req.id,40)); if(!w || w.Kind!=='sight' || bool_(w.Hidden)) throw new Error('This sticker is not on the map any more.');
  if(w.PlayerCode!==p.code) throw new Error('Only who found it can correct it.');
  if(Date.now()-ms_(w.At) > 15*86400000) throw new Error('You can correct a sticker for 15 days after you found it.');
  return sightMove_(w, req);
};
HANDLERS.adminSightMove = function(req){
  var w = findRow_('World','Id',clean_(req.id,40)); if(!w || w.Kind!=='sight') throw new Error('Sighting not found.');
  return sightMove_(w, req);
};
// the full photo of a sighting, for the big view (the Edge Function turns fileId into a short-lived link)
HANDLERS.worldPhoto = function(req){
  var id = clean_(req.id,40), w = findRow_('World','Id',id); if(!w || bool_(w.Hidden)) return {ok:true, url:''};
  var r = findRow_('Photos','PhotoId','ph-'+id); return {ok:true, fileId: r ? String(r.FileId||'') : ''};
};
// ===================================================================
// build 57: Sticker Gallery — every sticker photo, stars from other players, photo of the week
// Stars live in World rows: Kind 'star', PlaceId = the sighting, PlayerCode = who gave it,
// Hidden = star taken back, Rep = the finder was already paid for this star (paid once, never again).
function galStars_(){
  var o = {};
  table_('World').rows.forEach(function(r){ if(r.Kind!=='star') return;
    var x = o[r.PlaceId] || (o[r.PlaceId] = {n:0, by:{}, paid:0});
    if(bool_(r.Rep)) x.paid++;
    if(!bool_(r.Hidden)){ x.n++; x.by[r.PlayerCode] = 1; } });
  return o;
}
function galLooks_(codes){
  var want = {}, o = {}; codes.forEach(function(c){ want[c]=1; });
  table_('Players').rows.forEach(function(r){ if(!want[r.Code]) return; var l = {};
    try{ l = JSON.parse(r.Extras||'{}').look || {}; }catch(e){} o[r.Code] = l; });
  return o;
}
function galItems_(rows, me, stars){
  var looks = galLooks_(rows.map(function(r){ return r.PlayerCode; })), th = {};
  table_('Thumbs').rows.forEach(function(r){ th[r.Id] = r.Data||1; });
  return rows.map(function(r){ var s = stars[r.Id] || {n:0, by:{}};
    return {id:String(r.Id), nick:String(r.Nick||'Courier'), pid:pid_(r.PlayerCode), look:looks[r.PlayerCode]||{}, text:String(r.Text||''), country:String(r.Country||''), lat:Number(r.Lat), lng:Number(r.Lng),
      at:ms_(r.At), stars:s.n, starred:!!s.by[me], me:r.PlayerCode===me, thumb: th[r.Id]===1 ? '' : String(th[r.Id]||'')}; });
}
function galSights_(){
  var th = {}; table_('Thumbs').rows.forEach(function(r){ th[r.Id] = 1; });
  return table_('World').rows.filter(function(r){ return r.Kind==='sight' && !bool_(r.Hidden) && th[r.Id]; });
}
// Monday 00:00 in Berlin (winter time) of the week that holds ms
function galWeek_(ms){ var d = new Date(ms + 3600000), day = (d.getUTCDay()+6) % 7;
  return Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), d.getUTCDate()) - day*86400000 - 3600000; }
function galCfgSet_(k, v, what){
  var r = findRow_('Config','Key',k);
  if(r) setCells_('Config', r._row, {Value:v}); else appendObj_('Config',{Key:k, Value:v, Unit:'', 'What it does':what});
  if(CFGMAP_) CFGMAP_[k] = v;
}
function galGrant_(code, pts, type, note){
  if(!pts) return; grantNow_(code, {Points:pts});
  appendObj_('Grants',{GrantId:'G'+Date.now().toString(36)+Math.floor(Math.random()*100000).toString(36), PlayerCode:code, Type:type, Flyers:0, Posters:0, Stickers:0, Points:pts,
    Note:note, By:'game', CreatedAt:now_(), Applied:false});
}
// Once a week (first request after Monday 00:00): the most starred photo of last week goes to the news, its finder gets a prize
function photoWeek_(){
  var now = Date.now(), wk = galWeek_(now), key = new Date(wk + 3600000).toISOString().slice(0,10);
  var cur = findRow_('Config','Key','photo.week'); if(cur && String(cur.Value)===key) return;
  galCfgSet_('photo.week', key, 'Week of the last "Sticker photo of the week" (set by the game)');
  var from = wk - 7*86400000, stars = galStars_(), best = null, bn = 0;
  galSights_().forEach(function(r){ var at = ms_(r.At); if(at<from || at>=wk) return; var n = (stars[r.Id]||{n:0}).n;
    if(n>bn || (n===bn && best && at<ms_(best.At))){ if(n>0){ best = r; bn = n; } } });
  if(!best) return;
  galCfgSet_('photo.weekWinner', String(best.Id), 'Sticker photo of the week (set by the game)');
  var t = findRow_('Thumbs','Id',best.Id), img = t && /^data:image\/jpeg;base64,/.test(String(t.Data||'')) ? String(t.Data) : (t ? 'thumb:'+best.Id : '');   // on Supabase the picture is filled in right after
  NativeSQL.run('delete from "News" where "id" like $1', ['photo-week%']);
  var place = [String(best.Text||''), String(best.Country||'')].filter(function(x){ return x; }).join(', ');
  appendObj_('News',{id:'photo-week-'+key, title:'Sticker photo of the week', type:'photo of the week', active:true, updatedAt:now_(), image:img,
    body:String(best.Nick||'A Lunito')+'’s sticker'+(place?' at '+place:'')+' got '+bn+' star'+(bn===1?'':'s')+'. See every photo in the Sticker Gallery.'});
  bust_();
  galGrant_(best.PlayerCode, cfg_('points.photoWeek'), 'photoweek', 'Your sticker photo is the photo of the week!');
}
HANDLERS.galleryGet = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  schema_(); photoWeek_();
  var sort = req.sort==='new' || req.sort==='mine' ? req.sort : 'top', stars = galStars_();
  var rows = galSights_();
  if(sort==='mine') rows = rows.filter(function(r){ return r.PlayerCode===p.code; });
  rows.sort(function(a,b){ if(sort==='top'){ var d = (stars[b.Id]||{n:0}).n - (stars[a.Id]||{n:0}).n; if(d) return d; } return ms_(b.At) - ms_(a.At); });
  var start = Math.max(0, Math.floor(Number(req.offset)||0)), page = rows.slice(start, start+12);
  var out = {ok:true, sort:sort, total:rows.length, next: start+12<rows.length ? start+12 : null, items: galItems_(page, p.code, stars), week:null, picks:[]};
  if(!start){
    var wid = String((findRow_('Config','Key','photo.weekWinner')||{}).Value||''), w = wid && findRow_('World','Id',wid);
    if(w && !bool_(w.Hidden) && w.Kind==='sight') out.week = galItems_([w], p.code, stars)[0];
    if(sort==='top'){ var pk = {}; table_('Photos').rows.forEach(function(r){ if(r.Pick==='yes') pk[String(r.PhotoId).replace(/^ph-/,'')] = 1; });
      out.picks = galItems_(galSights_().filter(function(r){ return pk[r.Id]; }).slice(-8).reverse(), p.code, stars); }
  }
  return out;
};
HANDLERS.photoStar = function(req){
  var p = req.player||{}; if(!validCode_(p.code)) throw new Error('bad player code');
  var pr = findRow_('Players','Code',p.code); if(!pr) throw new Error('Unknown player');
  var id = clean_(req.id,40), w = findRow_('World','Id',id);
  if(!w || w.Kind!=='sight' || bool_(w.Hidden)) throw new Error('This photo is no longer here.');
  if(w.PlayerCode===p.code) throw new Error('That is your own photo, Lunito!');
  var mine = null; table_('World').rows.forEach(function(r){ if(r.Kind==='star' && r.PlaceId===id && r.PlayerCode===p.code) mine = r; });
  var on = req.on!==false;
  if(mine) setCells_('World', mine._row, {Hidden: !on});
  else if(on){
    var st = galStars_()[id] || {paid:0}, pay = st.paid < cfg_('photo.starCap');
    appendObj_('World',{Id:'s'+Date.now().toString(36)+Math.floor(Math.random()*1296).toString(36), Kind:'star', PlaceId:id, Nick:clean_(pr.Name,40), PlayerCode:p.code, At:now_(), Hidden:false, Rep:pay});
    if(pay) galGrant_(w.PlayerCode, cfg_('points.photoStar'), 'stars', 'A star for your sticker photo');
  }
  var s = galStars_()[id] || {n:0, by:{}};
  return {ok:true, id:id, stars:s.n, starred:!!s.by[p.code]};
};
var _pullB57 = HANDLERS.pull;
HANDLERS.pull = function(req){ try{ photoWeek_(); }catch(e){} return _pullB57(req); };

