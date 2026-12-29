var T = { under:"< 1 min", min:" min", hr:" h ", ago:" ago", awake:"Awake for", sleeping:"Sleeping now", since:"Since ", woke:"Woke up at ", noData:"No data yet", fell:"Fell asleep", wokeUp:"Woke up", fed:"Fed now", tlEmpty:"Nothing logged yet today", sleepLbl:"Sleep", feedLbl:"Feed", editTitle:"Edit event", addTitle:"Add earlier event", timeLbl:"Time", fellLbl:"Fell asleep at", wokeLbl:"Woke up at", errTime:"Enter a time", errFuture:"That time is in the future", errLong:"This sleep looks too long. Please check the times", errOpen:"Baby is already marked as sleeping", confirmDel:"Delete?", del:"Delete", unsureHint:"Start time not logged", until:"Until ", errWake:"Enter the time baby woke up", noInfo:"No data", lastLogged:"Last logged: ", noWake:"Wake-up not logged", gap:"No sleep logged", gapFeed:"No feed logged", tapAdd:"Tap to add", now:"now", addGap:"Add missing event", between:"Between ", errRange:"Choose a time between ", deleted:"Event deleted", undo:"Undo", errDup:"This event is already logged", errOverlap:"This overlaps another sleep", feedDup:"Feed already logged at ", tlToday:"Today\u2019s timeline", tlYesterday:"Yesterday\u2019s timeline", tlDay:"Timeline \u00b7 ", tlEmptyDay:"Nothing logged on this day", notTired:"Probably not tired yet", gettingTired:"May be getting tired", tired:"Probably tired", nextSleep:"Next sleep ", byAge:"Based on age", byDiary:"Based on last 7 days", overnight:" \u00b7 overnight", addBirth:"Add birth date", errBirth:"Enter a birth date", errBirthFuture:"That date is in the future", birthSaved:"Birth date saved", todayLbl:"Today", yesterdayLbl:"Yesterday" };
var I = {
  moon:'<svg viewBox="0 0 24 24"><path d="M19 14.2A7.6 7.6 0 1 1 9.8 5a6.2 6.2 0 0 0 9.2 9.2z"/><path d="M15 2.5h3.5L15 6h3.5"/></svg>',
  sun:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/></svg>',
  bottle:'<svg viewBox="0 0 24 24"><g transform="rotate(28 12 12)"><path d="M12 1.8c1 0 1.8.7 1.8 1.6V5h-3.6V3.4c0-.9.8-1.6 1.8-1.6z"/><rect x="8.2" y="5" width="7.6" height="2.2" rx="1"/><rect x="7" y="7.6" width="10" height="13.4" rx="3"/><path d="M7 12.4h2.6M7 15.4h2.6M7 18.4h2.6"/></g></svg>',
  edit:'<svg viewBox="0 0 24 24"><path d="M4 20h4L19 9a2.8 2.8 0 0 0-4-4L4 16z"/><path d="M13.5 6.5l4 4"/></svg>',
  night:'<svg viewBox="0 0 24 24"><path d="M20 14.5A8.2 8.2 0 1 1 10 4a6.6 6.6 0 0 0 10 10.5z"/></svg>',
  day:'<svg viewBox="0 0 24 24"><circle cx="12" cy="12" r="4"/><path d="M12 3v2M12 19v2M3 12h2M19 12h2M5.6 5.6L7 7M17 17l1.4 1.4M5.6 18.4L7 17M17 7l1.4-1.4"/></svg>'
};
/* ---------- Storage: the phone keeps a copy, js/cloud.js syncs it ---------- */
var KEY = "babyflow_events", DIRTY = "babyflow_dirty", THEME = "babyflow_theme", mem = {};
function getJSON(k, dflt){ try { var v = localStorage.getItem(k); return v === null ? dflt : JSON.parse(v); } catch(e){ return k in mem ? mem[k] : dflt; } }
function setJSON(k, v){ mem[k] = v; try { localStorage.setItem(k, JSON.stringify(v)); } catch(e){} }
function newId(){ return Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
function when(e){ return e.start === null ? e.end : e.start; } /* start is null when nobody knows when he fell asleep */
function load(){ return getJSON(KEY, []); }
function save(ev){ ev.sort(function(a,b){ return when(a) - when(b); }); setJSON(KEY, ev); }
/* Save a change made on this phone, and mark that event as waiting for the cloud */
function commit(ev, id){
  save(ev);
  var d = getJSON(DIRTY, {}); d[id] = 1; setJSON(DIRTY, d);
  render();
  if(window.babyflowCloud){ window.babyflowCloud.push(); }
}
(function(){ /* events from the first version have no id yet */
  var ev = load(), changed = false;
  ev.forEach(function(e){ if(!e.id){ e.id = newId(); changed = true; } });
  if(changed){ save(ev); }
})();
/* ---------- Light by day, dark in the evening and at night ---------- */
var DAY_FROM = 6, DARK_FROM = 17;
function isDark(h){ return h >= DARK_FROM || h < DAY_FROM; }
function nextSwitch(){ var d = new Date(), h = d.getHours(); if(h >= DARK_FROM){ d.setDate(d.getDate() + 1); } d.setHours(isDark(h) ? DAY_FROM : DARK_FROM, 0, 0, 0); return d.getTime(); }
function applyTheme(){
  var own = getJSON(THEME, null); /* a choice made with the button holds until the next switch */
  var dark = own && Date.now() < own.until ? own.dark : isDark(new Date().getHours());
  document.body.classList.toggle("night", dark);
  document.querySelector('meta[name="theme-color"]').content = dark ? "#1F1A26" : "#FAF5F3";
}
/* ---------- Missing data: past these limits something was probably not logged ---------- */
var dayOff = 0, MAX_BACK = 6; /* timeline day: 0 = today, 1 = yesterday ... up to a week back */
var DAY = 86400000, HOUR = 3600000, MAX_AWAKE = 4*HOUR, MAX_FEED_DAY = 5*HOUR, MAX_FEED_NIGHT = 8*HOUR, MAX_NAP = 4*HOUR, MAX_NIGHT = 12*HOUR;
function evening(t){ var h = new Date(t).getHours(); return h >= 17 || h < 5; }
/* Until when a sleep nobody ended still counts as "sleeping now". A night belongs to one sleep even though the date changes:
   whatever began between 17:00 and 06:00 stays open until 11:00 in the morning */
var NIGHT_FROM = 17, NIGHT_UNTIL = 11;
function openUntil(start){
  var d = new Date(start), h = d.getHours();
  if(h >= DAY_FROM && h < NIGHT_FROM) return start + MAX_NAP;
  if(h >= NIGHT_FROM) d.setDate(d.getDate() + 1);
  return d.setHours(NIGHT_UNTIL, 0, 0, 0);
}
function longestEnd(start){ return Math.max(start + MAX_NIGHT, openUntil(start)); } /* a logged sleep past this is probably a typing mistake */
function maxFeedGap(start){ return evening(start) ? MAX_FEED_NIGHT : MAX_FEED_DAY; }
/* A sleep nobody ended: he surely woke up, but we don't know when */
function forgotWake(e, now){ return e.type === "sleep" && e.end === null && (e.wakeUnknown === true || now > openUntil(e.start)); } /* wakeUnknown: she logged that she does not know when he woke */
function openSleep(ev, now){ return ev.filter(function(e){ return e.type === "sleep" && e.end === null && !forgotWake(e, now); })[0]; }
/* ---------- Wake window: how long a baby of this age is usually awake between sleeps ----------
   A general starting point, not medical advice. The ranges are the Cleveland Clinic age chart, unchanged:
   https://health.clevelandclinic.org/wake-windows-by-age (where two rows meet, the older one is used).
   Later they can be replaced by what the diary shows about this baby. Minutes, by full months of age */
var BIRTH = "babyflow_birth"; /* "YYYY-MM-DD", never written in the code */
var WINDOWS = [ {upTo:0, from:30, to:60}, {upTo:2, from:60, to:120}, {upTo:4, from:75, to:150}, {upTo:6, from:120, to:240}, {upTo:9, from:150, to:270}, {upTo:11, from:180, to:360} ];
var QUIET_FROM = 22; /* at night he is expected to go straight back to sleep, so no estimate until morning */
function ageMonths(birth, now){
  var p = birth.split("-"), d = new Date(now), m = (d.getFullYear() - p[0])*12 + d.getMonth() + 1 - p[1];
  return d.getDate() < +p[2] ? m - 1 : m;
}
function wakeWindow(birth, now){
  if(!birth) return null;
  var m = ageMonths(birth, now); if(m < 0) return null;
  return WINDOWS.filter(function(w){ return m <= w.upTo; })[0] || null; /* older than a year: no estimate */
}
/* Awake longer than this = a sleep was probably not logged. Older babies stay awake longer, so the limit grows with the window */
function maxAwake(now){ var w = wakeWindow(getJSON(BIRTH, null), now); return Math.max(MAX_AWAKE, w ? w.to*60000 + HOUR : 0); }
/* ---------- His own wake window, learned from the diary ----------
   Used once there are enough logged times awake; until then the age chart is used.
   It shows when he fell asleep, not when he got tired, so it always stays inside the range for his age */
var LEARN_DAYS = 7, LEARN_MIN = 15, STEP = 5, MIN_WIDTH = 30; /* minutes */
function middle(sorted, q){ var p = (sorted.length - 1)*q, i = Math.floor(p), n = sorted[Math.min(i + 1, sorted.length - 1)]; return sorted[i] + (n - sorted[i])*(p - i); }
function quiet(t){ var h = new Date(t).getHours(); return h >= QUIET_FROM || h < DAY_FROM; }

/* Time awake between two sleeps. Both ends must be logged, and night wakings are not counted */
function awakeWindows(ev, from, now){
  var s = ev.filter(function(e){ return e.type === "sleep"; }), out = [];
  for(var i = 0; i < s.length - 1; i++){
    var a = s[i].end, b = s[i+1].start;
    if(a === null || b === null || a < from || quiet(a)) continue;
    if(b - a >= 60000 && b - a <= maxAwake(now)) out.push(b - a);
  }
  return out.sort(function(x,y){ return x - y; });
}
function bestWindow(now){
  var age = wakeWindow(getJSON(BIRTH, null), now); if(!age) return null;
  var w = awakeWindows(load(), now - LEARN_DAYS*DAY, now);
  if(w.length < LEARN_MIN) return {from:age.from, to:age.to, src:T.byAge};
  function mins(q){ return Math.min(age.to, Math.max(age.from, Math.round(middle(w, q)/60000/STEP)*STEP)); }
  var from = mins(.25), to = mins(.75); /* the middle half: ignores unusually short and long ones */
  if(to - from < MIN_WIDTH){ /* never pretend to know the exact minute */
    from = Math.min(age.to - MIN_WIDTH, Math.max(age.from, Math.round(((from + to)/2 - MIN_WIDTH/2)/STEP)*STEP)); to = from + MIN_WIDTH;
  }
  return {from:from, to:to, src:T.byDiary};
}
function wakeStatus(woke, now){ /* null when there is nothing honest to say */
  var h = new Date(now).getHours(), w = bestWindow(now);
  if(!w || h >= QUIET_FROM || h < DAY_FROM) return null;
  var from = woke + w.from*60000, to = woke + w.to*60000;
  if(now > to) return {text:T.tired, sub:"", src:w.src};
  return {text: now < from ? T.notTired : T.gettingTired, sub: T.nextSleep + clock(from) + " \u2013 " + clock(to), src:w.src};
}
function fmt(ms){ var m = Math.floor(ms/60000); if(m<1) return T.under; if(m<60) return m+T.min; return Math.floor(m/60)+T.hr+(m%60)+T.min; }
function clock(ms){ return new Date(ms).toLocaleTimeString("en-GB",{hour:"2-digit",minute:"2-digit"}); }
function $(id){ return document.getElementById(id); }
function setBtn(id, icon, text){ var b=$(id); b.querySelector(".ico").innerHTML=icon; b.querySelector(".txt").textContent=text; }
function render(){
  var ev = load(), now = Date.now();
  var sleeps = ev.filter(function(e){return e.type==="sleep";});
  var feeds = ev.filter(function(e){return e.type==="feed";});
  var cur = openSleep(ev, now);
  var done = sleeps.filter(function(e){return e.end!==null;});
  done.sort(function(a,b){ return a.end - b.end; });
  var last = done[done.length-1], lf = feeds[feeds.length-1];
  var lost = sleeps.filter(function(e){ return forgotWake(e, now) && (!last || e.start >= last.end); }).pop();
  var stale = !cur && (lost || (last && now - last.end > maxAwake(now)));
  var staleFeed = lf ? now - lf.start > maxFeedGap(lf.start) : sleeps.length > 0;
  var h = new Date().getHours();
  applyTheme();
  $("greet").textContent = h<DAY_FROM?"Good night":h<12?"Good morning":h<DARK_FROM?"Good afternoon":h<21?"Good evening":"Good night";
  if(cur){ $("heroLabel").textContent=T.sleeping; $("heroBig").textContent=fmt(now-cur.start); $("heroSub").textContent=T.since+clock(cur.start); }
  else if(stale){ $("heroLabel").textContent=T.awake; $("heroBig").textContent=T.noInfo; $("heroSub").textContent=T.lastLogged+(lost ? T.fell.toLowerCase()+" "+clock(lost.start) : T.wokeUp.toLowerCase()+" "+clock(last.end)); }
  else if(last){ $("heroLabel").textContent=T.awake; $("heroBig").textContent=fmt(now-last.end); $("heroSub").textContent=T.woke+clock(last.end); }
  else { $("heroLabel").textContent=T.awake; $("heroBig").textContent="-"; $("heroSub").textContent=T.noData; }
  var awake = !cur && !stale && !!last, ws = awake ? wakeStatus(last.end, now) : null;
  $("heroState").textContent = ws ? ws.text : ""; $("heroNext").textContent = ws ? ws.sub : ""; $("heroSrc").textContent = ws ? ws.src : "";
  if(ws && ws.sub){ $("heroSub").textContent = ""; } /* keeps the card short; the wake-up time is also on the Last sleep card */
  $("heroCard").classList.toggle("has-state", !!ws);
  $("lastSleep").textContent = stale || (last && last.start === null) ? T.noInfo : last ? fmt(last.end-last.start) : "-";
  $("lastSleepSub").textContent = stale ? "" : !last ? "" : last.start === null ? T.until+clock(last.end) : clock(last.start)+" – "+clock(last.end);
  $("lastFeed").textContent = staleFeed ? T.noInfo : lf ? clock(lf.start) : "-";
  $("lastFeedSub").textContent = staleFeed ? (lf ? T.lastLogged+clock(lf.start) : "") : lf ? fmt(now-lf.start)+T.ago : "";
  $("chipSleep").innerHTML = I.moon; $("chipFeed").innerHTML = I.bottle;
  /* "No data" can always be tapped to fill in what is missing */
  tapTo("heroCard", stale, function(){ if(lost){ openEdit(lost.id); } else { openAdd("sleep", {start:last.end, end:Date.now(), open:true}); } });
  if(awake && !getJSON(BIRTH, null)){ tapTo("heroCard", true, openBirth, T.addBirth); }
  tapTo("sleepCard", stale || (last && last.start === null), stale ? $("heroCard").onclick : function(){ openEdit(last.id); });
  tapTo("feedCard", staleFeed, function(){ openAdd("feed", lf ? {start:lf.start, end:Date.now(), open:true} : null); });
  setBtn("sleepBtn", cur?I.sun:I.moon, cur?T.wokeUp:T.fell);
  setBtn("feedBtn", I.bottle, T.fed);
  $("themeBtn").innerHTML = document.body.classList.contains("night") ? I.day : I.night;
  renderTimeline();
  if(window.renderDash && $("dash").open){ renderDash(); }
}
$("sleepBtn").addEventListener("click", function(){
  var ev = load(), open = openSleep(ev, Date.now());
  var now = Date.now(), MIN = 60000, id;
  if(open){ /* Woke up. A sleep shorter than a minute is not kept */
    id = open.id;
    if(now - open.start < MIN){ ev = ev.filter(function(e){ return e.id !== id; }); } else { open.end = now; }
  } else { /* Fell asleep. If he woke less than a minute ago, the same sleep simply continues */
    var prev = ev.filter(function(e){ return e.type === "sleep" && e.start !== null && e.end !== null && e.end <= now && now - e.end < MIN; })
                 .sort(function(x,y){ return y.end - x.end; })[0];
    if(prev){ prev.end = null; id = prev.id; }
    else { id = newId(); ev.push({id:id,type:"sleep",start:now,end:null}); }
  }
  commit(ev, id);
});
$("feedBtn").addEventListener("click", function(){
  var ev = load(), n = Date.now(); var e = {id:newId(),type:"feed",start:n,end:n};
  var dup = duplicateOf(ev, e); if(dup){ toast(T.feedDup + clock(dup.start)); return; } /* a double tap */
  ev.push(e); commit(ev, e.id);
});
$("themeBtn").addEventListener("click", function(){ setJSON(THEME, {dark: !document.body.classList.contains("night"), until: nextSwitch()}); render(); });
setInterval(render, 30000);
/* Coming back to the app: refresh, and after a real break start from a clean home screen */
var leftAt = null, FRESH_AFTER = 2*60000;
document.addEventListener("visibilitychange", function(){
  if(document.hidden){ leftAt = Date.now(); return; }
  if(leftAt !== null && Date.now() - leftAt >= FRESH_AFTER) freshStart();
  leftAt = null; render();
});
function freshStart(){
  if(document.querySelector("dialog[open]:not(#dash)")) return; /* in the middle of an edit: leave everything as it was */
  if($("dash").open) $("dash").close();
  document.querySelector(".timeline").open = false; dayOff = 0; window.scrollTo(0, 0);
}
render();
/* Stretches between two sleeps, or two feeds, that are too long to be real */
function gaps(ev, now, from){
  var s = ev.filter(function(e){ return e.type === "sleep"; }), out = [];
  s.forEach(function(e, i){
    if(e.end === null) return;
    var next = s.slice(i+1).filter(function(x){ return when(x) > e.end; })[0];
    if(next && next.start === null) return; /* that row already says the start was not logged */
    var to = next ? next.start : now;
    if(to - e.end > maxAwake(now) && to >= from){ out.push({gap:true, start:e.end, end:to, open:!next}); }
  });
  var f = ev.filter(function(e){ return e.type === "feed"; });
  f.forEach(function(e, i){
    var to = f[i+1] ? f[i+1].start : now;
    if(to - e.start > maxFeedGap(e.start) && to >= from){ out.push({gap:true, feed:true, start:e.start, end:to, open:!f[i+1]}); }
  });
  return out;
}
function tapTo(id, on, fn, text){
  var el = $(id), hint = el.querySelector(".tap-hint");
  el.classList.toggle("tappable", !!on); el.onclick = on ? fn : null;
  if(on){ el.setAttribute("role","button"); } else { el.removeAttribute("role"); }
  hint.textContent = on ? "+ " + (text || T.tapAdd) : "";
}
function dayStart(off){ var d = new Date(); d.setHours(0,0,0,0); d.setDate(d.getDate() - off); return d.getTime(); }
function dayName(off){ return off === 0 ? T.todayLbl : off === 1 ? T.yesterdayLbl : new Date(dayStart(off)).toLocaleDateString("en-GB",{weekday:"short", day:"numeric", month:"short"}); }
function renderTimeline(){
  var ev = load(), now = Date.now();
  var from = dayStart(dayOff), to = dayOff === 0 ? Infinity : dayStart(dayOff - 1);
  $("tlTitle").textContent = dayOff === 0 ? T.tlToday : dayOff === 1 ? T.tlYesterday : T.tlDay + dayName(dayOff);
  $("dayPrev").disabled = dayOff >= MAX_BACK; $("dayNext").disabled = dayOff === 0;
  var today = dayOff === 0
    ? ev.filter(function(e){ return e.end === null ? !forgotWake(e, now) || now - e.start < 24*HOUR : e.end >= from; }) /* includes a night that began yesterday */
    : ev.filter(function(e){ return when(e) < to && (e.end === null ? when(e) : e.end) >= from; }); /* anything that touches that day */
  var holes = gaps(ev, now, from).filter(function(g){ return g.start < to; })
    .map(function(g){ return g.end > to ? {gap:true, feed:g.feed, start:g.start, end:to - 60000, open:false, realEnd:g.end, realOpen:g.open} : g; }); /* past day: the row stops at midnight, but a night may be filled in past it */

  var box = $("timeline");
  var rows = today.concat(holes).sort(function(a,b){ return (b.gap ? b.end : when(b)) - (a.gap ? a.end : when(a)); });
  var newest = dayOff === 0 ? rows.filter(function(e){ return !e.gap; })[0] : null;
  if(!rows.length){ box.innerHTML = '<div class="tl-empty">' + (dayOff === 0 ? T.tlEmpty : T.tlEmptyDay) + '</div>'; return; }
  box.innerHTML = rows.map(function(e){
    if(e.gap){ return '<button class="tl-row tl-gap" data-from="' + e.start + '" data-to="' + (e.realEnd || e.end) + '"' + (e.open || e.realOpen ? ' data-open="1"' : '') + (e.feed ? ' data-feed="1"' : '') + '><div><div class="tl-time">' + T.noInfo + '</div><div class="tl-label">' + (e.feed ? T.gapFeed : T.gap) + ' ' + clock(e.start) + ' \u2013 ' + (e.open ? T.now : clock(e.end)) + '</div></div><div class="tl-dur">+ ' + T.tapAdd + '</div></button>'; }
    var lost = forgotWake(e, now);
    var unsure = e.start === null, isSleep = e.type === "sleep";
    var time = unsure ? T.wokeUp + " " + clock(e.end) : isSleep ? clock(e.start) + (e.end ? " \u2013 " + clock(e.end) : "") : clock(e.start);
    var cross = !isSleep || unsure || lost || (e.start >= from && (e.end || now) < to) ? "" : T.overnight; /* a night shows on both days */
    var dur = isSleep && !unsure && !lost ? fmt((e.end || now) - e.start) + (e.end ? "" : " \u2026") : "";
    return '<div class="tl-row' + (e === newest ? ' latest' : '') + '">' +
      '<div class="tl-ico">' + (isSleep ? I.moon : I.bottle) + '</div>' +
      '<div><div class="tl-time">' + time + '</div><div class="tl-label">' + (unsure ? T.unsureHint : lost ? T.noWake : isSleep ? T.sleepLbl + cross : T.feedLbl) + '</div></div>' +
      '<div class="tl-dur">' + dur + '</div>' +
      '<button class="tl-edit" data-id="' + e.id + '" aria-label="Edit">' + I.edit + '</button></div>';
  }).join("");
}

/* ---------- Edit / add / delete ---------- */
var gap = null, editId = null, delArmed = false;
function byId(ev, id){ return ev.filter(function(e){ return e.id === id; })[0]; }
function pad(n){ return (n < 10 ? "0" : "") + n; }
function toTime(ms){ var d = new Date(ms); return pad(d.getHours()) + ":" + pad(d.getMinutes()); }
function withTime(baseMs, hhmm, dayShift){ var p = hhmm.split(":"), d = new Date(baseMs); d.setDate(d.getDate() + (dayShift || 0)); d.setHours(+p[0], +p[1], 0, 0); return d.getTime(); }
/* New event: the last time the clock showed hh:mm (before the end of the gap, if filling one) */
function lastTime(hhmm){ var max = gap ? gap.end : Date.now(), t = withTime(max, hhmm); return t > max ? withTime(t, hhmm, -1) : t; }
/* Filling in a past day: hh:mm on that day, or the day after / before when only that fits the gap */
function gapTime(hhmm){
  var t = withTime(gap.dayAt, hhmm), first = gap.start - gap.start % 60000, next = withTime(t, hhmm, 1), prev = withTime(t, hhmm, -1);
  return t < first && next <= gap.end ? next : t > gap.end && prev >= first ? prev : t;
}
/* Existing event: the hh:mm closest to the time it had before */
function nearTime(hhmm, old){
  if(toTime(old) === hhmm){ return old; }
  return [-1,0,1].map(function(s){ return withTime(old, hhmm, s); })
    .sort(function(a,b){ return Math.abs(a-old) - Math.abs(b-old); })[0];
}
function chosenType(){ return document.querySelector('input[name="etype"]:checked').value; }
function syncType(){
  var sleep = chosenType() === "sleep", unsure = sleep && $("fUnsure").checked, noWake = sleep && $("fNoWake").checked;
  if(unsure && noWake){ $("fNoWake").checked = noWake = false; } /* at least one time is needed */
  $("endRow").style.display = sleep ? "block" : "none";
  $("unsureRow").style.display = sleep ? "flex" : "none";
  $("startRow").classList.toggle("solo", !sleep);
  /* "Not sure" greys out the time next to it; only one of the two can be on */
  $("fStart").disabled = unsure; if(unsure) $("fStart").value = "";
  $("fEnd").disabled = noWake; if(noWake) $("fEnd").value = "";
  $("fUnsure").disabled = noWake; $("fNoWake").disabled = unsure;
  $("unsureRow").classList.toggle("off", noWake); $("noWakeRow").classList.toggle("off", unsure);
  $("endHint").style.display = noWake ? "none" : "block";
  $("lblStart").textContent = sleep ? T.fellLbl : T.timeLbl;
}
function resetDlg(){ $("dlgErr").textContent = ""; delArmed = false; $("dlgDelete").classList.remove("armed"); $("delTxt").textContent = ""; }
function openEdit(id){
  var e = byId(load(), id); if(!e) return;
  editId = id; gap = null; resetDlg(); $("dlgRange").textContent = "";
  $("dlgTitle").textContent = T.editTitle;
  $("typeRow").style.display = "none";
  document.querySelector('input[name="etype"][value="' + e.type + '"]').checked = true;
  $("fUnsure").checked = e.start === null;
  $("fNoWake").checked = e.type === "sleep" && e.wakeUnknown === true;
  $("fStart").value = e.start === null ? "" : toTime(e.start);
  $("fEnd").value = e.type === "sleep" && e.end !== null ? toTime(e.end) : "";
  $("dlgDelete").style.display = "inline-flex";
  syncType(); $("editDlg").showModal();
}
function rangeText(g){ return clock(g.start) + " \u2013 " + (g.open ? T.now : clock(g.end)); }
/* g = the stretch with no data that is being filled in (optional) */
function openAdd(type, g){
  editId = null; gap = g || null; resetDlg();
  $("dlgTitle").textContent = gap && !gap.day ? T.addGap : T.addTitle;
  $("dlgRange").textContent = gap ? (gap.day ? gap.day : T.between + rangeText(gap)) : "";
  $("typeRow").style.display = "grid";
  document.querySelector('input[name="etype"][value="' + (type || "feed") + '"]').checked = true;
  $("fUnsure").checked = false; $("fNoWake").checked = false;
  $("fStart").value = gap ? "" : toTime(Date.now()); $("fEnd").value = "";
  $("dlgDelete").style.display = "none";
  syncType(); $("editDlg").showModal();
}
/* Same event twice? Same type within a minute, or two sleeps that overlap */
function duplicateOf(ev, item){
  return ev.filter(function(e){
    if(e.id === item.id || e.type !== item.type) return false;
    if(Math.abs(when(e) - when(item)) < 60000) return true;
    if(item.type !== "sleep") return false;
    var a1 = item.start === null ? item.end : item.start, a2 = item.end !== null ? item.end : item.wakeUnknown ? a1 : Date.now();
    var b1 = e.start === null ? e.end : e.start, b2 = e.end !== null ? e.end : forgotWake(e, Date.now()) ? b1 : Date.now(); /* wake-up never logged: only its start counts */
    return a1 < b2 && b1 < a2;
  })[0];
}
function saveDlg(){
  var ev = load(), now = Date.now(), type = chosenType(), err = $("dlgErr");
  var old = editId === null ? null : byId(ev, editId);
  if(editId !== null && !old){ $("editDlg").close(); render(); return; } /* deleted meanwhile on another phone */
  var sleep = type === "sleep", unsure = sleep && $("fUnsure").checked, noWake = sleep && !unsure && $("fNoWake").checked;
  var fs = $("fStart").value, fe = noWake ? "" : $("fEnd").value, start, end;
  if(!unsure && !fs){ err.textContent = T.errTime; return; }
  if(unsure && !fe){ err.textContent = T.errWake; return; }
  if(gap && gap.dayAt){
    /* Past day: start from when he fell asleep; the wake-up is the next time the clock showed it, even after midnight */
    start = unsure ? null : gapTime(fs);
    end = !sleep ? start : !fe ? null : unsure ? gapTime(fe) : withTime(start, fe);
    if(sleep && fe && !unsure){
      if(end <= start){ end = withTime(start, fe, 1); }
      if(end > gap.end && withTime(start, fs, -1) >= gap.start - gap.start % 60000){ start = withTime(start, fs, -1); end = withTime(end, fe, -1); }
    }
  } else if(sleep && fe){
    /* Start from the wake-up time, then go back to when he fell asleep */
    end = old && old.end !== null ? nearTime(fe, old.end) : lastTime(fe);
    if(unsure){ start = null; }
    else {
      start = old && old.start !== null && toTime(old.start) === fs ? old.start : withTime(end, fs);
      if(start >= end){ start = withTime(end, fs, -1); }
      if(end - start > DAY){ start = withTime(end, fs); if(start >= end){ start = withTime(end, fs, -1); } }
    }
  } else {
    start = old ? nearTime(fs, when(old)) : lastTime(fs);
    end = sleep ? null : start;
    if(sleep && !noWake && ev.some(function(e){ return e.id !== editId && e.type === "sleep" && e.end === null && !forgotWake(e, now); })){ err.textContent = T.errOpen; return; }
  }
  if(gap && (when({start:start, end:end}) < gap.start - gap.start % 60000 || (end === null && !noWake && !gap.open))){
    err.textContent = end === null ? T.errWake : T.errRange + rangeText(gap); return;
  }
  if((end === null ? start : end) > now){ err.textContent = T.errFuture; return; }
  if(sleep && start !== null && end !== null && end > longestEnd(start)){ err.textContent = T.errLong; return; }
  var item = {id: old ? old.id : newId(), type: type, start: start, end: end};
  if(noWake){ item.wakeUnknown = true; }
  var dup = duplicateOf(ev, item);
  if(dup){ err.textContent = Math.abs(when(dup) - when(item)) < 60000 ? T.errDup : T.errOverlap; return; }
  if(old){ ev[ev.indexOf(old)] = item; } else { ev.push(item); }
  $("editDlg").close(); commit(ev, item.id);
}
function deleteDlg(){
  if(!delArmed){ delArmed = true; $("dlgDelete").classList.add("armed"); $("delTxt").textContent = T.confirmDel; return; } /* first tap: the bin opens into a red "Delete?" */
  var id = editId, all = load(), gone = all.filter(function(e){ return e.id === id; })[0];
  var ev = all.filter(function(e){ return e.id !== id; });
  $("editDlg").close(); commit(ev, id);
  if(gone){ toast(T.deleted, T.undo, function(){ /* put it back */
    var now = load(); if(!now.some(function(e){ return e.id === gone.id; })){ now.push(gone); commit(now, gone.id); }
  }); }
}
var toastTimer;
function toast(msg, actLabel, act){ /* short message at the bottom, with an optional button */
  var t = $("toast");
  $("toastMsg").textContent = msg;
  var b = $("toastAct"); b.hidden = !act; b.textContent = actLabel || "";
  b.onclick = function(){ hide(); if(act) act(); };
  t.hidden = false; requestAnimationFrame(function(){ t.classList.add("show"); });
  clearTimeout(toastTimer); toastTimer = setTimeout(hide, 5000);
  function hide(){ clearTimeout(toastTimer); t.classList.remove("show"); setTimeout(function(){ t.hidden = true; }, 250); }
}
$("fUnsure").addEventListener("change", syncType);
$("fNoWake").addEventListener("change", syncType);
$("timeline").addEventListener("click", function(e){
  var g = e.target.closest(".tl-gap"); if(g){ openAdd(g.hasAttribute("data-feed") ? "feed" : "sleep", {start:+g.getAttribute("data-from"), end:+g.getAttribute("data-to"), open:g.hasAttribute("data-open"), dayAt: dayOff ? dayStart(dayOff) : 0}); return; }
  var b = e.target.closest(".tl-edit"); if(b){ openEdit(b.getAttribute("data-id")); }
});
$("addPast").addEventListener("click", function(){
  if(dayOff === 0){ openAdd(); return; }
  openAdd(null, {start: dayStart(dayOff), end: dayOff === 1 ? Date.now() : dayStart(dayOff - 2) - 60000, day: dayName(dayOff), dayAt: dayStart(dayOff)}); /* add into the day on screen; a night may end the next morning */
});
$("dayPrev").addEventListener("click", function(e){ e.preventDefault(); e.stopPropagation(); if(dayOff < MAX_BACK){ dayOff++; renderTimeline(); } }); /* in the header: change day, don't fold it */
$("dayNext").addEventListener("click", function(e){ e.preventDefault(); e.stopPropagation(); if(dayOff > 0){ dayOff--; renderTimeline(); } });
$("dlgSave").addEventListener("click", saveDlg);
$("dlgDelete").addEventListener("click", deleteDlg);
$("dlgCancel").addEventListener("click", function(){ $("editDlg").close(); });
Array.prototype.forEach.call(document.querySelectorAll('input[name="etype"]'), function(r){ r.addEventListener("change", syncType); });

/* ---------- Birth date ---------- */
function openBirth(){ $("birthErr").textContent = ""; $("birthDate").value = getJSON(BIRTH, null) || ""; $("birthDlg").showModal(); }
$("birthCancel").addEventListener("click", function(){ $("birthDlg").close(); });
$("birthSave").addEventListener("click", function(){
  var v = $("birthDate").value;
  if(!v){ $("birthErr").textContent = T.errBirth; return; }
  if(ageMonths(v, Date.now()) < 0){ $("birthErr").textContent = T.errBirthFuture; return; }
  setJSON(BIRTH, v); $("birthDlg").close(); render(); toast(T.birthSaved);
  if(window.babyflowCloud){ window.babyflowCloud.pushBirth(); }
});

/* ---------- Press feedback ---------- */
document.addEventListener("touchstart", function(){}, {passive:true}); /* lets :active work on iPhone */
Array.prototype.forEach.call(document.querySelectorAll(".action"), function(b){
  b.addEventListener("click", function(){
    b.classList.remove("pop"); void b.offsetWidth; b.classList.add("pop"); /* restart the animation */
  });
  b.addEventListener("animationend", function(){ b.classList.remove("pop"); });
});
