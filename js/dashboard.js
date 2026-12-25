/* BabyFlow dashboard: what the last 3 or 7 days look like.
   Rule: missing data never counts. A day with a hole in it is left out of the daily averages. Uses helpers from app.js */
var D = { days:3, picked:null, noData:"Not enough data yet" };
var MIN_WINDOWS = 3, MIN_FOR_RANGE = 8; /* fewer than this says too little to show */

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
