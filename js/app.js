var T = { under:"< 1 min", min:" min", hr:" h ", ago:" ago", awake:"Awake for", sleeping:"Sleeping now", since:"Since ", woke:"Woke up at ", noData:"No data yet", fell:"Fell asleep", wokeUp:"Woke up", fed:"Fed now", tlEmpty:"Nothing logged yet today", sleepLbl:"Sleep", feedLbl:"Feed" };
var I = {
  moon:'<svg viewBox="0 0 24 24"><path d="M19 14.2A7.6 7.6 0 1 1 9.8 5a6.2 6.2 0 0 0 9.2 9.2z"/><path d="M15 2.5h3.5L15 6h3.5"/></svg>',
  sun:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  bottle:'<svg viewBox="0 0 24 24"><g transform="rotate(28 12 12)"><path d="M12 1.8c1 0 1.8.7 1.8 1.6V5h-3.6V3.4c0-.9.8-1.6 1.8-1.6z"/><rect x="8.2" y="5" width="7.6" height="2.2" rx="1"/><rect x="7" y="7.6" width="10" height="13.4" rx="3"/><path d="M7 12.4h2.6M7 15.4h2.6M7 18.4h2.6"/></g></svg>',
  night:'<svg viewBox="0 0 24 24"><path d="M20 14.5A8.2 8.2 0 1 1 10 4a6.6 6.6 0 0 0 10 10.5z"/></svg>',
  day:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>'
};
var KEY = "babyflow_events", mem = [];
function load(){ try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch(e){ return mem; } }
function save(ev){ mem = ev; try { localStorage.setItem(KEY, JSON.stringify(ev)); } catch(e){} }
function fmt(ms){ var m = Math.floor(ms/60000); if(m<1) return T.under; if(m<60) return m+T.min; return Math.floor(m/60)+T.hr+(m%60)+T.min; }
function clock(ms){ return new Date(ms).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}); }
function $(id){ return document.getElementById(id); }
function setBtn(id, icon, text){ var b=$(id); b.querySelector(".ico").innerHTML=icon; b.querySelector(".txt").textContent=text; }
function render(){
  var ev = load(), now = Date.now();
  var sleeps = ev.filter(function(e){return e.type==="sleep";});
  var feeds = ev.filter(function(e){return e.type==="feed";});
  var cur = sleeps.filter(function(e){return e.end===null;})[0];
  var done = sleeps.filter(function(e){return e.end!==null;});
  var last = done[done.length-1], lf = feeds[feeds.length-1];
  var h = new Date().getHours();
  $("greet").textContent = h<12?"Good morning":h<17?"Good afternoon":h<21?"Good evening":"Good night";
  if(cur){ $("heroLabel").textContent=T.sleeping; $("heroBig").textContent=fmt(now-cur.start); $("heroSub").textContent=T.since+clock(cur.start); }
  else if(last){ $("heroLabel").textContent=T.awake; $("heroBig").textContent=fmt(now-last.end); $("heroSub").textContent=T.woke+clock(last.end); }
  else { $("heroLabel").textContent=T.awake; $("heroBig").textContent="-"; $("heroSub").textContent=T.noData; }
  $("lastSleep").textContent = last ? fmt(last.end-last.start) : "-";
  $("lastSleepSub").textContent = last ? clock(last.start)+" – "+clock(last.end) : "";
  $("lastFeed").textContent = lf ? clock(lf.start) : "-";
  $("lastFeedSub").textContent = lf ? fmt(now-lf.start)+T.ago : "";
  $("chipSleep").innerHTML = I.moon; $("chipFeed").innerHTML = I.bottle;
  setBtn("sleepBtn", cur?I.sun:I.moon, cur?T.wokeUp:T.fell);
  setBtn("feedBtn", I.bottle, T.fed);
  $("themeBtn").innerHTML = document.body.classList.contains("night") ? I.day : I.night;
  renderTimeline();
}
$("sleepBtn").addEventListener("click", function(){
  var ev = load(), open = ev.filter(function(e){return e.type==="sleep"&&e.end===null;})[0];
  if(open){ open.end = Date.now(); } else { ev.push({type:"sleep",start:Date.now(),end:null}); }
  save(ev); render();
});
$("feedBtn").addEventListener("click", function(){
  var ev = load(), n = Date.now(); ev.push({type:"feed",start:n,end:n}); save(ev); render();
});
$("themeBtn").addEventListener("click", function(){ document.body.classList.toggle("night"); render(); });
setInterval(render, 30000);
render();
function renderTimeline(){
  var ev = load(), now = Date.now();
  var d = new Date(); d.setHours(0,0,0,0);
  var today = ev.filter(function(e){ return e.start >= d.getTime(); })
                .sort(function(a,b){ return b.start - a.start; });
  var box = $("timeline");
  $("tlCount").textContent = today.length ? "\u00b7 " + today.length : "";
  if(!today.length){ box.innerHTML = '<div class="tl-empty">'+T.tlEmpty+'</div>'; return; }
  box.innerHTML = today.map(function(e,i){
    var isSleep = e.type === "sleep";
    var time = isSleep ? clock(e.start) + (e.end ? " \u2013 " + clock(e.end) : "") : clock(e.start);
    var dur = isSleep ? fmt((e.end || now) - e.start) + (e.end ? "" : " \u2026") : "";
    return '<div class="tl-row' + (i === 0 ? ' latest' : '') + '">' +
      '<div class="tl-ico">' + (isSleep ? I.moon : I.bottle) + '</div>' +
      '<div><div class="tl-time">' + time + '</div><div class="tl-label">' + (isSleep ? T.sleepLbl : T.feedLbl) + '</div></div>' +
      '<div class="tl-dur">' + dur + '</div></div>';
  }).join("");
}
