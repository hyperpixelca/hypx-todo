/* HyPx Business Ideas - save/sync layer (separate from the layout).
   Same mechanism as the HyPx To-Do page: GitHub contents API, branch "state", token from the SAME
   localStorage key the To-Do page uses (jack-todo-token). No token is stored in the repo.
   State file: ideas-state.json on the state branch (separate from the To-Do's state.json).

   Layout contract (Design Bot layout):
     article.idea[data-idea-id="1".."44"]  (optional data-tier)  with h3 title
     button.pick[data-pick=good|neutral|bad]   textarea.note[data-note]
     document event "idea:change" {id, rating, note};  window.IdeasUI.getState()/setState(obj)
   This file injects its own small sync indicator + token panel into #bar (or the top of body). */
(function(){
"use strict";
var K="hypx-ideas-v1",PK="hypx-ideas-pending",TK="jack-todo-token";
var REPO="hyperpixelca/hypx-todo",FILE="ideas-state.json",REF="state";
var API="https://api.github.com/repos/"+REPO+"/contents/"+FILE;
var RAW="https://raw.githubusercontent.com/"+REPO+"/"+REF+"/"+FILE;
function $(s,r){return (r||document).querySelector(s)}
function now(){return new Date().toISOString()}
function ts(v){return typeof v==="string"?(Date.parse(v)||0):0}
function lsGet(k,d){try{var v=localStorage.getItem(k);return v==null?d:JSON.parse(v)}catch(e){return d}}
function lsSet(k,v){try{localStorage.setItem(k,v)}catch(e){}}
function clone(o){return JSON.parse(JSON.stringify(o))}
var PICKS={good:1,neutral:1,bad:1};
function norm(o){var s={ideas:{},customIdeas:String((o&&o.customIdeas)||""),customIdeasAt:(o&&o.customIdeasAt)||""};o=o&&typeof o==="object"?o:{};var src=o.ideas||{};
 Object.keys(src).forEach(function(id){var v=src[id]||{};
  s.ideas[id]={pick:PICKS[v.pick]?v.pick:"",pickAt:v.pickAt||"",note:String(v.note||""),noteAt:v.noteAt||"",deepDive:!!v.deepDive,deepDiveAt:v.deepDiveAt||"",t:String(v.t||""),rank:v.rank||0,tier:String(v.tier||"")}});
 return s}
var S=norm(lsGet(K,null)),P=lsGet(PK,[]);if(!Array.isArray(P))P=[];
var remote=null,sha=null,busy=false,timer=null,lastSync=null;
function token(){return localStorage.getItem(TK)||""}
function ent(s,id){return s.ideas[id]||(s.ideas[id]={pick:"",pickAt:"",note:"",noteAt:"",deepDive:false,deepDiveAt:"",t:"",rank:0,tier:""})}
function apply(s,o){var at=ts(o.at);
 if(o.op==="customIdeas"){if(ts(s.customIdeasAt)<=at){s.customIdeas=String(o.v||"");s.customIdeasAt=o.at}return s}
 var e=ent(s,o.id);
 if(o.meta){if(o.meta.t)e.t=o.meta.t;if(o.meta.rank)e.rank=o.meta.rank;if(o.meta.tier)e.tier=o.meta.tier}
 if(o.op==="pick"){if(ts(e.pickAt)<=at){e.pick=PICKS[o.v]?o.v:"";e.pickAt=o.at}}
 else if(o.op==="note"){if(ts(e.noteAt)<=at){e.note=String(o.v||"");e.noteAt=o.at}}
 else if(o.op==="deepDive"){if(ts(e.deepDiveAt)<=at){e.deepDive=!!o.v;e.deepDiveAt=o.at}}
 return s}
function cache(){lsSet(K,JSON.stringify(S));lsSet(PK,JSON.stringify(P))}
function rebuild(){S=P.reduce(apply,norm(clone(remote||S)));cache()}
function ui(){var o={};Object.keys(S.ideas).forEach(function(id){var e=S.ideas[id];if(e.pick||e.note||e.deepDive)o[id]={rating:e.pick,note:e.note,deepDive:!!e.deepDive}});return o}
function render(){if(!window.IdeasUI)return;var a=document.activeElement,ta=a&&a.matches&&a.matches("[data-note],[data-custom-ideas]")?a:null,s=ta?ta.selectionStart:0,e=ta?ta.selectionEnd:0;
 window.IdeasUI.setState(ui());if(window.IdeasUI.setCustomIdeas)window.IdeasUI.setCustomIdeas(S.customIdeas||"");if(ta){ta.focus();try{ta.setSelectionRange(s,e)}catch(x){}}}
/* ---- sync indicator + token panel (injected) ---- */
var elS,elP;
function mount(){var host=$("#bar")||document.body;var d=document.createElement("div");
 d.setAttribute("style","display:flex;justify-content:space-between;align-items:center;gap:8px;margin-top:5px;font-size:12px");
 d.innerHTML='<span data-sync-status aria-live="polite">Loading...</span><button type="button" data-sync-btn style="border:0;background:none;color:inherit;font:inherit;font-size:12px;text-decoration:underline;opacity:.85;padding:0">Sync settings</button>';
 var p=document.createElement("div");p.hidden=true;p.setAttribute("data-sync-panel","");
 p.setAttribute("style","margin-top:6px;padding:8px;border:1px solid rgba(128,128,128,.5);border-radius:8px;font-size:12px");
 p.innerHTML='<p style="margin:0 0 6px;opacity:.85">Uses the same GitHub token as the To-Do page. If the To-Do page is already connected on this phone, you are done.</p><div style="display:flex;gap:4px"><input data-token-in type="password" placeholder="GitHub token" autocomplete="off" style="flex:1;min-width:0;padding:6px;border-radius:6px;border:1px solid #999;font:inherit"><button type="button" data-token-save style="padding:4px 8px;font:inherit">Save</button><button type="button" data-token-disc style="padding:4px 8px;font:inherit">Disconnect</button></div>';
 host.appendChild(d);host.appendChild(p);elS=$("[data-sync-status]");elP=p}
function status(t,err){if(!elS)return;elS.textContent=t;elS.style.color=err?"#ff8a7a":"";elS.style.fontWeight=err?"700":""}
function clock(d){return d.toLocaleTimeString([],{hour:"numeric",minute:"2-digit"})}
function idle(){if(!token())status("Not synced (saving on this phone only)",true);else if(P.length)status("Saving...");else status("Saved"+(lastSync?" "+clock(lastSync):""))}
/* ---- GitHub contents API (mirrors the To-Do page) ---- */
function b64d(b){var bin=atob(b.replace(/\s/g,"")),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);return new TextDecoder().decode(u)}
function b64e(s){var u=new TextEncoder().encode(s),bin="";for(var i=0;i<u.length;i++)bin+=String.fromCharCode(u[i]);return btoa(bin)}
function hdrs(){var h={"Accept":"application/vnd.github+json"},t=token();if(t)h.Authorization="Bearer "+t;return h}
function why(r){return r.clone().json().catch(function(){return {}}).then(function(j){var m=j.message||"";
 if(r.status===401)return"token not accepted";
 if(r.status===403&&/rate limit/i.test(m))return"GitHub rate limit, try again soon";
 if(r.status===403||r.status===404&&token())return"token can't write to hypx-todo";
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
/* ---- local changes from the layout ---- */
function meta(id){var c=document.querySelector('[data-idea-id="'+id+'"]'),m={rank:+id||0};if(c){var h=c.querySelector("h3");if(h)m.t=h.textContent.trim();var t=c.getAttribute("data-tier");if(t)m.tier=t}return m}
function push(o){o.at=now();if(o.op!=="customIdeas")o.meta=meta(o.id);
 if(!busy)P=P.filter(function(x){return !(x.op===o.op&&x.id===o.id)});  /* compact superseded pending edits (not mid-save) */
 P.push(o);apply(S,o)}
document.addEventListener("idea:change",function(ev){var d=ev.detail||{},id=String(d.id),e=S.ideas[id]||{pick:"",note:"",deepDive:false},ch=false;
 if((d.rating||"")!==(e.pick||"")){push({op:"pick",id:id,v:d.rating||""});ch=true}
 if((d.note||"")!==(e.note||"")){push({op:"note",id:id,v:d.note||""});ch=true}
 if(Boolean(d.deepDive)!==Boolean(e.deepDive)){push({op:"deepDive",id:id,v:Boolean(d.deepDive)});ch=true}
 if(!ch)return;cache();
 if(token()){status("Saving...");clearTimeout(timer);timer=setTimeout(flush,700)}else idle()});
document.addEventListener("custom-ideas:change",function(ev){var d=ev.detail||{},txt=String(d.text||"");
 if(txt===(S.customIdeas||""))return;push({op:"customIdeas",id:"_custom",v:txt});cache();
 if(token()){status("Saving...");clearTimeout(timer);timer=setTimeout(flush,700)}else idle()});
function load(){status(token()?"Loading...":"Not synced (saving on this phone only)",!token());
 return pull().then(function(){rebuild();render();if(token()){lastSync=new Date();return P.length?flush():idle()}else idle()})
 .catch(function(e){status("Not synced: "+(e.message||"network problem")+" (showing this phone's copy)",true)})}
document.addEventListener("click",function(e){var t=e.target;if(!t.closest)return;
 if(t.closest("[data-sync-btn]")){elP.hidden=!elP.hidden;var i=$("[data-token-in]");if(!elP.hidden&&i)i.focus();return}
 if(t.closest("[data-token-save]")){var inp=$("[data-token-in]"),v=inp&&inp.value.trim();if(!v)return;lsSet(TK,v);inp.value="";elP.hidden=true;remote=null;sha=null;status("Connecting...");load();return}
 if(t.closest("[data-token-disc]")){localStorage.removeItem(TK);var i2=$("[data-token-in]");if(i2)i2.value="";elP.hidden=true;lastSync=null;idle();return}});
document.addEventListener("visibilitychange",function(){if(document.visibilityState==="visible"&&!busy&&!P.length&&token())load()});
window.addEventListener("online",function(){if(P.length&&token())flush()});
function init(){mount();render();idle();load()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
