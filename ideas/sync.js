/* HyPx Business Ideas - save/sync layer.
   Same mechanism as the HyPx To-Do page: GitHub contents API, branch "state",
   token from the SAME localStorage key (jack-todo-token). No token is stored in the repo.
   State file: ideas-state.json (separate from the To-Do state.json).

   Attribute contract (bind by data attributes, markup is free):
     [data-idea-id="idea-01"]        card root (required). Optional: data-idea-title, data-idea-rank, data-idea-tier
     [data-pick="good|neutral|bad"]  buttons inside a card (tap again to clear); gets class "on" + aria-pressed
     [data-note]                     textarea inside a card
     [data-filter="all|good|neutral|bad|unrated"]  filter buttons; active gets class "on"
     [data-ideas-count]              text: "N of M rated"
     [data-sync-status]              text: Saved / Saving... / Not synced (class "err" on problems)
     [data-sync-btn] [data-sync-panel] [data-token-in] [data-token-save] [data-token-disc]   optional token panel
     [data-tier-group]               optional wrapper per tier, hidden when it has no visible cards
   Card gets data-status="good|neutral|bad|unrated" so CSS can style it. */
(function(){
"use strict";
var K="hypx-ideas-v1",PK="hypx-ideas-pending",TK="jack-todo-token";
var REPO="hyperpixelca/hypx-todo",FILE="ideas-state.json",REF="state";
var API="https://api.github.com/repos/"+REPO+"/contents/"+FILE;
var RAW="https://raw.githubusercontent.com/"+REPO+"/"+REF+"/"+FILE;
function $(s,r){return (r||document).querySelector(s)}
function $$(s,r){return Array.prototype.slice.call((r||document).querySelectorAll(s))}
function now(){return new Date().toISOString()}
function ts(v){return typeof v==="string"?(Date.parse(v)||0):0}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function clone(o){return JSON.parse(JSON.stringify(o))}
var PICKS={good:1,neutral:1,bad:1};
function norm(o){var s={ideas:{}};o=o&&typeof o==="object"?o:{};var src=o.ideas||{};
 Object.keys(src).forEach(function(id){var v=src[id]||{};
  s.ideas[id]={pick:PICKS[v.pick]?v.pick:"",pickAt:v.pickAt||"",note:String(v.note||""),noteAt:v.noteAt||"",t:String(v.t||""),rank:v.rank||0,tier:String(v.tier||"")}});
 return s}
var S=norm(lsGet(K,null)),P=lsGet(PK,[]);if(!Array.isArray(P))P=[];
var remote=null,sha=null,busy=false,timer=null,lastSync=null;
function token(){return localStorage.getItem(TK)||""}
function ent(s,id){return s.ideas[id]||(s.ideas[id]={pick:"",pickAt:"",note:"",noteAt:"",t:"",rank:0,tier:""})}
function apply(s,o){var e=ent(s,o.id),at=ts(o.at);
 if(o.meta){if(o.meta.t)e.t=o.meta.t;if(o.meta.rank)e.rank=o.meta.rank;if(o.meta.tier)e.tier=o.meta.tier}
 if(o.op==="pick"){if(ts(e.pickAt)<=at){e.pick=PICKS[o.v]?o.v:"";e.pickAt=o.at}}
 else if(o.op==="note"){if(ts(e.noteAt)<=at){e.note=String(o.v||"");e.noteAt=o.at}}
 return s}
function cache(){localStorage.setItem(K,JSON.stringify(S));localStorage.setItem(PK,JSON.stringify(P))}
function rebuild(){S=P.reduce(apply,norm(clone(remote||S)));cache()}
function clock(d){return d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
function status(t,err){$$("[data-sync-status]").forEach(function(el){el.textContent=t;el.classList.toggle("err",!!err)})}
function idle(){if(!token())status("Not synced (saving on this phone only)",true);else if(P.length)status("Saving...");else status("Saved"+(lastSync?" "+clock(lastSync):""))}
function b64d(b){var bin=atob(b.replace(/\s/g,"")),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new TextDecoder().decode(u)}
function b64e(s){var u=new TextEncoder().encode(s),bin="";for(var i=0;i<u.length;i++)bin+=String.fromCharCode(u[i]);return btoa(bin)}
function hdrs(){var h={"Accept":"application/vnd.github+json"},t=token();if(t)h.Authorization="Bearer "+t;return h}
function why(r){return r.clone().json().catch(function(){return {}}).then(function(j){var m=j.message||"";
 if(r.status===401)return"token not accepted";
 if(r.status===403&&/rate limit/i.test(m))return"GitHub rate limit, try again soon";
 if(r.status===403||(r.status===404&&token()&&sha!==null))return"token can't write to hypx-todo";
 return(m||("HTTP "+r.status)).slice(0,80)})}
function pull(){return fetch(API+"?ref="+REF+"&t="+Date.now(),{headers:hdrs(),cache:"no-store"}).then(function(r){
 if(r.status===404){remote=norm({});sha=null;return}   /* file not created yet: first save creates it */
 if((r.status===403||r.status===429)&&!token())return fetch(RAW+"?t="+Date.now(),{cache:"no-store"}).then(function(w){if(!w.ok)throw new Error("HTTP "+w.status);return w.json()}).then(function(j){remote=norm(j);sha=null});
 if(!r.ok)return why(r).then(function(m){throw new Error(m)});
 return r.json().then(function(j){sha=j.sha;remote=norm(JSON.parse(b64d(j.content)))})})}
function flush(){if(!token()){idle();return Promise.resolve()}
 if(busy){clearTimeout(timer);timer=setTimeout(flush,700);return Promise.resolve()}
 busy=true;status("Saving...");
 var p=remote?Promise.resolve():pull();
 return p.then(function(){var tries=0;
  function attempt(){var n=P.length,next=P.slice(0,n).reduce(apply,norm(clone(remote)));
   var body={message:"Update ideas ratings",content:b64e(JSON.stringify(next,null,1)+"\n"),branch:REF};if(sha)body.sha=sha;
   return fetch(API,{method:"PUT",headers:Object.assign(hdrs(),{"Content-Type":"application/json"}),body:JSON.stringify(body),cache:"no-store"}).then(function(r){
    if(r.ok)return r.json().then(function(j){sha=j.content.sha;remote=next;P=P.slice(n);rebuild();lastSync=new Date()});
    return r.clone().text().then(function(tx){var conflict=r.status===409||(r.status===422&&/sha/i.test(tx));
     if(conflict&&tries++<4)return pull().then(attempt);
     return why(r).then(function(m){throw new Error(m)})})})}
  return attempt()}).then(function(){busy=false;if(P.length)return flush();idle()})
 .catch(function(e){busy=false;status("Not synced: "+(e.message||"network problem")+" (kept on this phone)",true)})}
function change(o){o.at=o.at||now();P.push(o);apply(S,o);cache();paint(o.id);
 if(token()){status("Saving...");clearTimeout(timer);timer=setTimeout(flush,700)}else idle()}
function cards(){return $$("[data-idea-id]")}
function meta(c){var m={},t=c.getAttribute("data-idea-title"),r=c.getAttribute("data-idea-rank"),ti=c.getAttribute("data-idea-tier");
 if(t)m.t=t;if(r)m.rank=+r;if(ti)m.tier=ti;return m}
var FILTER="all";
function stat(e){return e&&e.pick?e.pick:"unrated"}
function paint(id,full){cards().forEach(function(c){var cid=c.getAttribute("data-idea-id");if(id&&cid!==id)return;
 var e=S.ideas[cid]||{pick:"",note:""};c.setAttribute("data-status",stat(e));
 $$("[data-pick]",c).forEach(function(b){var on=b.getAttribute("data-pick")===e.pick;b.classList.toggle("on",on);b.setAttribute("aria-pressed",on?"true":"false")});
 var ta=$("[data-note]",c);if(ta&&(full||document.activeElement!==ta)&&ta.value!==e.note)ta.value=e.note});
 filter()}
function filter(){var vis=0,rated=0,total=0;
 cards().forEach(function(c){total++;var s=c.getAttribute("data-status")||"unrated";if(s!=="unrated")rated++;
  var show=FILTER==="all"||FILTER===s;c.hidden=!show;if(show)vis++});
 $$("[data-tier-group]").forEach(function(g){g.hidden=!$$("[data-idea-id]:not([hidden])",g).length});
 $$("[data-filter]").forEach(function(b){b.classList.toggle("on",b.getAttribute("data-filter")===FILTER)});
 $$("[data-ideas-count]").forEach(function(el){el.textContent=rated+" of "+total+" rated"})}
function load(){status(token()?"Loading...":"Not synced (saving on this phone only)",!token());
 return pull().then(function(){rebuild();paint(null,true);if(token()){lastSync=new Date();return P.length?flush():idle()}else idle()})
 .catch(function(e){status("Not synced: "+(e.message||"network problem")+" (showing this phone's copy)",true)})}
document.addEventListener("click",function(e){var t=e.target;if(!t.closest)return;
 var pb=t.closest("[data-pick]");
 if(pb){var c=pb.closest("[data-idea-id]");if(c){var id=c.getAttribute("data-idea-id"),v=pb.getAttribute("data-pick"),cur=(S.ideas[id]||{}).pick;
  change({op:"pick",id:id,v:cur===v?"":v,meta:meta(c)});return}}
 var fb=t.closest("[data-filter]");if(fb){FILTER=fb.getAttribute("data-filter");filter();return}
 if(t.closest("[data-sync-btn]")){var p=$("[data-sync-panel]");if(p){p.hidden=!p.hidden;var i=$("[data-token-in]");if(!p.hidden&&i)i.focus()}return}
 if(t.closest("[data-token-save]")){var inp=$("[data-token-in]"),v=inp&&inp.value.trim();if(!v)return;localStorage.setItem(TK,v);inp.value="";
  var pn=$("[data-sync-panel]");if(pn)pn.hidden=true;remote=null;sha=null;status("Connecting...");load();return}
 if(t.closest("[data-token-disc]")){localStorage.removeItem(TK);var i2=$("[data-token-in]");if(i2)i2.value="";var p2=$("[data-sync-panel]");if(p2)p2.hidden=true;lastSync=null;idle();return}});
document.addEventListener("input",function(e){var ta=e.target;if(!ta.matches||!ta.matches("[data-note]"))return;
 var c=ta.closest("[data-idea-id]");if(!c)return;change({op:"note",id:c.getAttribute("data-idea-id"),v:ta.value,meta:meta(c)})});
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&!busy&&!P.length&&token())load()});
window.addEventListener("online",function(){if(P.length&&token())flush()});
function init(){paint(null,true);idle();load()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
