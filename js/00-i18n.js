/* MondQuest · build 66: Español / English.
   The game is written in English. In Spanish, this layer swaps the texts on screen as they appear
   (one dictionary, below), so every screen is covered without changing each one.
   The choice (ES / EN) is kept on the phone. window.mqT(s) translates a text for code that draws on a canvas. */
(function(){'use strict';
const KEY='mq-lang';
let L='en';try{L=localStorage.getItem(KEY)||((navigator.language||'').toLowerCase().startsWith('es')?'es':'en')}catch(e){}
if(L!=='es')L='en';
window.mqLang=()=>L;
window.mqSetLang=function(v){v=v==='es'?'es':'en';try{localStorage.setItem(KEY,v)}catch(e){}if(v!==L)location.reload()};
try{document.documentElement.lang=L}catch(e){}
if(L==='es'&&!window.MQ_ES&&!window.__mqEsWait){window.__mqEsWait=1;const v=(document.currentScript&&document.currentScript.src.split('?')[1])||'';
  document.write('<script src="js/i18n-es.js'+(v?'?'+v:'')+'"><\/script><script src="js/00-i18n.js'+(v?'?'+v:'')+'"><\/script>');return}
const DATA=window.MQ_ES||{d:{},f:{}};
const D=new Map(Object.entries(DATA.d)),F=Object.entries(DATA.f).filter(([k])=>k.trim().length>=6).sort((a,b)=>b[0].length-a[0].length);
const norm=s=>s.replace(/\s+/g,' ').trim();
const R=(DATA.r||[]).map(([re,to])=>{try{return [new RegExp(re),to]}catch(e){return null}}).filter(Boolean);
function rule(n){for(const [re,to] of R){const m=n.match(re);if(m)return to.replace(/\{(\d)\}/g,(_,i)=>{const g=m[+i]||'';return D.get(g)!=null?D.get(g):g}).replace(/\$(\d)/g,(_,i)=>m[+i]||'')}return null}
function tr(s){if(L!=='es'||!s)return s;const n=norm(s);if(!n)return s;const v=D.get(n);if(v!=null){if(n===s)return v;const i=s.indexOf(n[0]);return s.slice(0,Math.max(0,s.search(/\S/)))+v+(s.match(/\s*$/)||[''])[0]}
  const r=rule(n);if(r!=null)return s.slice(0,Math.max(0,s.search(/\S/)))+r+(s.match(/\s*$/)||[''])[0];
  let out=s,hit=false;for(const [k,val] of F){if(out.indexOf(k)>=0){out=out.split(k).join(val);hit=true}}return hit?out:s}
window.mqT=s=>L==='es'?tr(String(s)):String(s);
if(L!=='es'){window.mqI18nReady=true;return}
const SKIP=new Set(['SCRIPT','STYLE','TEXTAREA','CODE','PRE','NOSCRIPT']);
const ATTRS=['aria-label','title','placeholder','alt'];
function skip(el){for(let e=el;e&&e!==document.body;e=e.parentElement){if(SKIP.has(e.tagName)||e.isContentEditable||(e.hasAttribute&&e.hasAttribute('data-noi18n')))return true}return false}
function textNode(n){const v=n.nodeValue;if(!v||!/[A-Za-z]/.test(v))return;if(n.parentElement&&skip(n.parentElement))return;const t=tr(v);if(t!==v)n.nodeValue=t}
function attrs(el){for(const a of ATTRS){const v=el.getAttribute&&el.getAttribute(a);if(v&&/[A-Za-z]/.test(v)){const t=tr(v);if(t!==v)el.setAttribute(a,t)}}
  if(el.tagName==='INPUT'&&(el.type==='button'||el.type==='submit')&&el.value){const t=tr(el.value);if(t!==el.value)el.value=t}}
function walk(root){if(!root)return;if(root.nodeType===3){textNode(root);return}if(root.nodeType!==1||skip(root))return;attrs(root);
  const w=document.createTreeWalker(root,NodeFilter.SHOW_ELEMENT|NodeFilter.SHOW_TEXT,{acceptNode:n=>n.nodeType===1&&SKIP.has(n.tagName)?NodeFilter.FILTER_REJECT:NodeFilter.FILTER_ACCEPT});
  let n;while((n=w.nextNode())){if(n.nodeType===3)textNode(n);else attrs(n)}}
let busy=false;
const mo=new MutationObserver(list=>{if(busy)return;busy=true;try{for(const m of list){if(m.type==='characterData')textNode(m.target);else if(m.type==='attributes')attrs(m.target);else m.addedNodes.forEach(walk)}}finally{busy=false}});
function start(){walk(document.body);mo.observe(document.body,{subtree:true,childList:true,characterData:true,attributes:true,attributeFilter:ATTRS});
  const _t=document.title;if(_t)document.title=tr(_t)}
if(document.body)start();else document.addEventListener('DOMContentLoaded',start);
/* dialogs that the browser draws itself */
const _c=window.confirm,_a=window.alert,_p=window.prompt;
window.confirm=m=>_c.call(window,tr(String(m)));window.alert=m=>_a.call(window,tr(String(m)));window.prompt=(m,d)=>_p.call(window,tr(String(m)),d);
window.mqI18nReady=true;
})();
/* the ES / EN switch: in the side menu, in Settings and on the welcome screens */
(function(){'use strict';if(window.__mqLangSw)return;window.__mqLangSw=1;
function sw(){const L=window.mqLang();const d=document.createElement('div');d.className='mq66-lang';d.setAttribute('role','group');d.setAttribute('aria-label','Language / Idioma');d.setAttribute('data-noi18n','');
  d.innerHTML=['en','es'].map(l=>`<button type="button" data-lang="${l}" aria-pressed="${l===L}">${l.toUpperCase()}</button>`).join('');
  d.addEventListener('click',e=>{const b=e.target.closest('[data-lang]');if(b)window.mqSetLang(b.dataset.lang)});return d}
function place(){[['.mq62-head',''],['.onboard-panel','mq66-lang-top'],['.mq9-settings,.settings-card,section.card[data-view-name="settings"]','']].forEach(([sel,cls])=>{
  document.querySelectorAll(sel).forEach(h=>{if(h.querySelector('.mq66-lang')||(h.nextElementSibling&&h.nextElementSibling.classList.contains('mq66-lang')))return;const s=sw();if(cls)s.classList.add(cls);if(sel==='.mq62-head'){s.classList.add('mq66-lang-d');h.after(s)}else h.insertBefore(s,h.firstChild)})});
  try{if(currentView==='settings'){const c=document.querySelector('.view .card, main .card');if(c&&!c.querySelector('.mq66-lang')){const s=sw();s.classList.add('mq66-lang-row');c.insertBefore(s,c.children[1]||null)}}}catch(e){}}
window.mqLangPlace=place;setInterval(()=>{try{place()}catch(e){}},1000);document.addEventListener('DOMContentLoaded',()=>setTimeout(place,300));
})();
