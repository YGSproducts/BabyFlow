var T = { under:"< 1 min", min:" min", hr:" h ", ago:" ago", awake:"Awake for", sleeping:"Sleeping now", since:"Since ", woke:"Woke up at ", noData:"No data yet", fell:"Fell asleep", wokeUp:"Woke up", fed:"Fed now", tlEmpty:"Nothing logged yet today", sleepLbl:"Sleep", feedLbl:"Feed", editTitle:"Edit event", addTitle:"Add earlier event", timeLbl:"Time", fellLbl:"Fell asleep at", wokeLbl:"Woke up at", errTime:"Enter a time", errFuture:"That time is in the future", errLong:"Sleep is longer than 12 hours. Please check the times", errOpen:"Baby is already marked as sleeping", confirmDel:"Tap again to delete", del:"Delete" };
var I = {
  moon:'<svg viewBox="0 0 24 24"><path d="M19 14.2A7.6 7.6 0 1 1 9.8 5a6.2 6.2 0 0 0 9.2 9.2z"/><path d="M15 2.5h3.5L15 6h3.5"/></svg>',
  sun:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  bottle:'<svg viewBox="0 0 24 24"><g transform="rotate(28 12 12)"><path d="M12 1.8c1 0 1.8.7 1.8 1.6V5h-3.6V3.4c0-.9.8-1.6 1.8-1.6z"/><rect x="8.2" y="5" width="7.6" height="2.2" rx="1"/><rect x="7" y="7.6" width="10" height="13.4" rx="3"/><path d="M7 12.4h2.6M7 15.4h2.6M7 18.4h2.6"/></g></svg>',
  edit:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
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
  var today = ev.map(function(e,i){ return {e:e, i:i}; })
                .filter(function(x){ return x.e.start >= d.getTime(); })
                .sort(function(a,b){ return b.e.start - a.e.start; });
  var box = $("timeline");
  $("tlCount").textContent = today.length ? "\u00b7 " + today.length : "";
  if(!today.length){ box.innerHTML = '<div class="tl-empty">'+T.tlEmpty+'</div>'; return; }
  box.innerHTML = today.map(function(x,n){
    var e = x.e, isSleep = e.type === "sleep";
    var time = isSleep ? clock(e.start) + (e.end ? " \u2013 " + clock(e.end) : "") : clock(e.start);
    var dur = isSleep ? fmt((e.end || now) - e.start) + (e.end ? "" : " \u2026") : "";
    return '<div class="tl-row' + (n === 0 ? ' latest' : '') + '">' +
      '<div class="tl-ico">' + (isSleep ? I.moon : I.bottle) + '</div>' +
      '<div><div class="tl-time">' + time + '</div><div class="tl-label">' + (isSleep ? T.sleepLbl : T.feedLbl) + '</div></div>' +
      '<div class="tl-dur">' + dur + '</div>' +
      '<button class="tl-edit" data-i="' + x.i + '" aria-label="Edit">' + I.edit + '</button></div>';
  }).join("");
}

/* ---------- Edit / add / delete ---------- */
var editIdx = null, delArmed = false;
function pad(n){ return (n < 10 ? "0" : "") + n; }
function toTime(ms){ var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function withTime(baseMs, hhmm){ var p = hhmm.split(":"), d = new Date(baseMs); d.setHours(+p[0], +p[1], 0, 0); return d.getTime(); }
function chosenType(){ return document.querySelector('input[name="etype"]:checked').value; }
function syncType(){
  var sleep = chosenType() === "sleep";
  $("endRow").style.display = sleep ? "block" : "none";
  $("lblStart").textContent = sleep ? T.fellLbl : T.timeLbl;
}
function resetDlg(){ $("dlgErr").textContent = ""; delArmed = false; $("dlgDelete").textContent = T.del; }
function openEdit(i){
  var e = load()[i]; if(!e) return;
  editIdx = i; resetDlg();
  $("dlgTitle").textContent = T.editTitle;
  $("typeRow").style.display = "none";
  document.querySelector('input[name="etype"][value="' + e.type + '"]').checked = true;
  $("fStart").value = toTime(e.start);
  $("fEnd").value = e.type === "sleep" && e.end ? toTime(e.end) : "";
  $("dlgDelete").style.display = "block";
  syncType(); $("editDlg").showModal();
}
function openAdd(){
  editIdx = null; resetDlg();
  $("dlgTitle").textContent = T.addTitle;
  $("typeRow").style.display = "grid";
  document.querySelector('input[name="etype"][value="feed"]').checked = true;
  $("fStart").value = toTime(Date.now()); $("fEnd").value = "";
  $("dlgDelete").style.display = "none";
  syncType(); $("editDlg").showModal();
}
function saveDlg(){
  var ev = load(), now = Date.now(), type = chosenType(), err = $("dlgErr");
  if(!$("fStart").value){ err.textContent = T.errTime; return; }
  var start = withTime(editIdx === null ? now : ev[editIdx].start, $("fStart").value);
  if(start > now){
    if(editIdx === null){ start -= 86400000; } else { err.textContent = T.errFuture; return; }
  }
  var end = start;
  if(type === "sleep"){
    if(!$("fEnd").value){
      end = null;
      var other = ev.some(function(e, i){ return i !== editIdx && e.type === "sleep" && e.end === null; });
      if(other){ err.textContent = T.errOpen; return; }
    } else {
      end = withTime(start, $("fEnd").value);
      if(end <= start){ end += 86400000; }
      if(end > now){ err.textContent = T.errFuture; return; }
      if(end - start > 12*3600000){ err.textContent = T.errLong; return; }
    }
  }
  var item = {type: type, start: start, end: end};
  if(editIdx === null){ ev.push(item); } else { ev[editIdx] = item; }
  ev.sort(function(a,b){ return a.start - b.start; });
  save(ev); $("editDlg").close(); render();
}
function deleteDlg(){
  if(!delArmed){ delArmed = true; $("dlgDelete").textContent = T.confirmDel; return; }
  var ev = load(); ev.splice(editIdx, 1);
  save(ev); $("editDlg").close(); render();
}
$("timeline").addEventListener("click", function(e){
  var b = e.target.closest(".tl-edit"); if(b){ openEdit(+b.getAttribute("data-i")); }
});
$("addPast").addEventListener("click", openAdd);
$("dlgSave").addEventListener("click", saveDlg);
$("dlgDelete").addEventListener("click", deleteDlg);
$("dlgCancel").addEventListener("click", function(){ $("editDlg").close(); });
Array.prototype.forEach.call(document.querySelectorAll('input[name="etype"]'), function(r){ r.addEventListener("change", syncType); });
