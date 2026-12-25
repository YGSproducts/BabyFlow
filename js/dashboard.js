/* BabyFlow dashboard: what the last 3 or 7 days look like.
   Rule: missing data never counts. A day with a hole in it is left out of the daily averages. Uses helpers from app.js */
var D = { days:3, picked:null, noData:"Not enough data yet" };
var MIN_WINDOWS = 3, MIN_FOR_RANGE = 8; /* fewer than this says too little to show */

/* One day, midnight to midnight */
function daySummary(ev, off, now){
  var from = dayStart(off), to = off === 0 ? now : dayStart(off - 1);
  var r = { off:off, from:from, sleep:0, feeds:0, bars:[], marks:[], sleepOk:true, feedOk:true };
  var sleeps = ev.filter(function(e){ return e.type === "sleep"; });
  var before = {sleep:false, feed:false};
  ev.forEach(function(e){
    if(when(e) < from) before[e.type] = true;
    if(e.type === "feed"){ if(e.start >= from && e.start < to){ r.feeds++; r.marks.push(e.start); } return; }
    if(e.start === null || forgotWake(e, now)){ /* one end is unknown: the doubt runs from (or to) the neighbouring sleep */
      var i = sleeps.indexOf(e), prev = sleeps[i-1], next = sleeps[i+1];
      var u1 = e.start !== null ? e.start : prev ? prev.end || when(prev) : e.end - 12*HOUR, u2 = e.start === null ? e.end : next ? when(next) : now;
      if(u1 < to && u2 > from) r.sleepOk = false;
      return;
    }
    var a = Math.max(e.start, from), b = Math.min(e.end === null ? now : e.end, to);
    if(b > a){ r.sleep += b - a; r.bars.push([a, b]); }
  });
  gaps(ev, now, from).forEach(function(g){ if(g.start < to && g.end > from){ if(g.feed) r.feedOk = false; else r.sleepOk = false; } });
  if(!before.sleep || !r.bars.length) r.sleepOk = false; /* logging started in the middle of this day, or nothing was logged */
  if(!before.feed || !r.feeds) r.feedOk = false;
  return r;
}
/* When the night began: the first sleep after 18:00 that is followed by no more than an hour awake at a time until 05:00.
   Returns null when the diary cannot tell, so that evening is left out */
var EVENING = 18, LAST_START = 26, MORNING = 29, MAX_NIGHT_AWAKE = HOUR; /* hours counted from midnight of that day: 26 = 02:00, 29 = 05:00 */
function nightStart(ev, off, now){
  function at(h){ var d = new Date(dayStart(off)); d.setHours(h, 0, 0, 0); return d.getTime(); }
  if(now < at(MORNING)) return null; /* that night is not over yet */
  var s = ev.filter(function(e){ return e.type === "sleep"; }), i, j;
  for(i = 0; i < s.length; i++){
    if(when(s[i]) < at(EVENING)){ /* a long sleep that began before 18:00 may already be the night */
      if(s[i].start !== null && s[i].end !== null && s[i].end > at(EVENING) && s[i].end - s[i].start > 2*HOUR) return null;
      continue;
    }
    if(when(s[i]) >= at(LAST_START) || s[i].start === null) return null;
    for(j = i; ; j++){
      var next = s[j+1];
      if(s[j].end === null) return next && when(next) < at(MORNING) ? null : s[i].start; /* wake-up unknown: fine if nothing else was logged that night */
      if(s[j].end >= at(MORNING)) return s[i].start;
      if(!next) return null;
      if(next.start === null) return null;
      if(next.start - s[j].end > MAX_NIGHT_AWAKE) break; /* a real wake window: that was a nap */
    }
    i = j;
  }
  return null;
}
function nightText(ev, now){
  var t = [], off;
  for(off = 1; off <= D.days; off++){ var n = nightStart(ev, off, now); if(n !== null) t.push(n - dayStart(off)); }
  if(t.length < 2) return ["Night sleep starts", D.noData];
  t.sort(function(a, b){ return a - b; });
  var step = 5*60000, m = Math.round(middle(t, .5)/step)*step/60000;
  return ["Night sleep starts", "Around " + pad(Math.floor(m/60) % 24) + ":" + pad(m % 60) + " \u00b7 " + t.length + " of " + D.days + " nights"];
}
function avg(list, key){ return list.reduce(function(s, d){ return s + d[key]; }, 0)/list.length; }
function setStat(id, value, sub){ $(id).textContent = value; $(id + "Sub").textContent = sub; }
function fromDays(n){ return "From " + n + " of " + D.days + " days"; }

function renderDash(){
  var ev = load(), now = Date.now(), days = [], i;
  for(i = 0; i <= D.days; i++) days.push(daySummary(ev, i, now)); /* today + the last full days */
  var full = days.slice(1), w = awakeWindows(ev, dayStart(D.days), now);
  $("dAwake").textContent = w.length >= MIN_WINDOWS ? fmt(middle(w, .5)) : D.noData;
  $("dAwake").classList.toggle("none", w.length < MIN_WINDOWS);
  $("dAwakeSub").textContent = w.length >= MIN_FOR_RANGE ? "Mostly " + fmt(middle(w, .25)) + " \u2013 " + fmt(middle(w, .75))
    : w.length >= MIN_WINDOWS ? "Based on " + w.length + " times awake" : "Log when baby falls asleep and wakes up to see this";
  var s = full.filter(function(d){ return d.sleepOk; }), f = full.filter(function(d){ return d.feedOk; });
  setStat("dSleep", s.length ? fmt(avg(s, "sleep")) : "-", s.length ? fromDays(s.length) : D.noData);
  setStat("dFeeds", f.length ? String(Math.round(avg(f, "feeds")*10)/10) : "-", f.length ? fromDays(f.length) : D.noData);
  var nt = nightText(ev, now); $("dNightLbl").textContent = nt[0]; $("dNight").textContent = nt[1];
  drawDays(days);
}
function drawDays(days){
  var DAYMS = 24*HOUR;
  $("dChart").innerHTML = days.map(function(d){
    var name = d.off === 0 ? T.todayLbl : new Date(d.from).toLocaleDateString("en-GB", {weekday:"short", day:"numeric"});
    function pos(t){ var x = new Date(t); return t >= d.from + DAYMS ? 100 : (x.getHours()*60 + x.getMinutes())/14.4; }
    var marks = d.bars.map(function(b){
      var l = pos(b[0]), end = b[1] >= (d.off ? dayStart(d.off - 1) : Infinity) ? 100 : pos(b[1]);
      return '<i class="d-sleep" style="left:' + l + '%;width:' + Math.max(end - l, .8) + '%"></i>';
    }).concat(d.marks.map(function(t){ return '<i class="d-feed" style="left:' + pos(t) + '%"></i>'; })).join("");
    return '<button type="button" class="d-row" data-off="' + d.off + '" aria-pressed="' + (D.picked === d.off) + '" aria-label="' + dayText(d) + '"><span class="d-name">' + name + '</span><span class="d-track">' + marks + '</span></button>';
  }).join("");
  var p = days.filter(function(d){ return d.off === D.picked; })[0];
  $("dPicked").textContent = p ? dayText(p) : "Tap a day for details";
}
function dayText(d){
  return dayName(d.off) + (d.off === 0 ? " so far" : "") + ": " + (d.bars.length ? "slept " + fmt(d.sleep) : "no sleep logged") + ", " + d.feeds + (d.feeds === 1 ? " feed" : " feeds") +
    ((d.sleepOk && d.feedOk) || (!d.bars.length && !d.feeds) ? "" : ". Some data is missing");
}
$("dashBtn").addEventListener("click", function(){ D.picked = null; renderDash(); $("dash").showModal(); $("dash").scrollTop = 0; });
$("dashClose").addEventListener("click", function(){ $("dash").close(); });
Array.prototype.forEach.call(document.querySelectorAll('input[name="drange"]'), function(r){
  r.addEventListener("change", function(){ D.days = +r.value; D.picked = null; renderDash(); });
});
$("dChart").addEventListener("click", function(e){
  var b = e.target.closest(".d-row"); if(!b) return;
  var off = +b.getAttribute("data-off"); D.picked = D.picked === off ? null : off; renderDash();
});
