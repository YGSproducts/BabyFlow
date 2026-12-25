/* BabyFlow cloud: login (Firebase Authentication) + sync (Firestore).
   The app works without this file; it then keeps events on this phone only. */
import { initializeApp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-app.js";
import { initializeAuth, indexedDBLocalPersistence, browserLocalPersistence, onAuthStateChanged, signInWithEmailAndPassword, createUserWithEmailAndPassword, sendEmailVerification, sendPasswordResetEmail, signOut } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-auth.js";
import { initializeFirestore, persistentLocalCache, collection, doc, query, where, getDocsFromServer, setDoc, updateDoc, arrayUnion, arrayRemove, deleteDoc, onSnapshot, serverTimestamp } from "https://www.gstatic.com/firebasejs/13.5.1/firebase-firestore.js";

/* These values are public by design. The Security Rules protect the data. */
const firebaseConfig = {
  apiKey: "AIzaSyBL9Y_BtfGAMcCAuHo2kTLUUbwdac8nor0",
  authDomain: "ygsbabyflow.firebaseapp.com",
  projectId: "ygsbabyflow",
  storageBucket: "ygsbabyflow.firebasestorage.app",
  messagingSenderId: "1034810549403",
  appId: "1:1034810549403:web:fe23890bd72872afe1923e"
};
const app = initializeApp(firebaseConfig);
const auth = initializeAuth(app, { persistence: [indexedDBLocalPersistence, browserLocalPersistence] });
const db = initializeFirestore(app, { localCache: persistentLocalCache() });

const LINK = "babyflow_link", BACKUP = "babyflow_backup";
let link = null, stop = null, stopBaby = null, members = [], mode = "signin";

/* ---------- Status dot + account window ---------- */
function status(cls, text){ $("accountBtn").className = "icon-btn " + cls; $("accStatus").textContent = text; }
$("accountBtn").addEventListener("click", () => {
  if(link && auth.currentUser){ $("accEmail").textContent = auth.currentUser.email; $("shErr").textContent = ""; $("shEmail").value = ""; drawMembers(); $("accountDlg").showModal(); }
  else { route(auth.currentUser); }
});
$("accClose").addEventListener("click", () => $("accountDlg").close());
$("accOut").addEventListener("click", async () => {
  const waiting = Object.keys(getJSON(DIRTY, {})).length;
  if(waiting && !confirm(waiting + " change(s) are not in the cloud yet and will be lost. Sign out anyway?")) return;
  $("accountDlg").close();
  unlink(); setJSON(KEY, []); setJSON(DIRTY, {}); setJSON(LINK, null); setJSON(BIRTH, null); render();
  await signOut(auth);
});

/* ---------- Sharing: everyone in "members" sees and edits the same diary ---------- */
function babyRef(){ return doc(collection(db, "babies"), link.baby); }
function drawMembers(){
  const me = auth.currentUser && auth.currentUser.email, box = $("shList");
  box.textContent = "";
  members.filter(m => m !== me).forEach(m => {
    const row = document.createElement("div"), name = document.createElement("span"), del = document.createElement("button");
    row.className = "member"; name.textContent = m; del.type = "button"; del.className = "link"; del.textContent = "Remove";
    del.addEventListener("click", () => { if(confirm("Stop sharing the diary with " + m + "?")) share(() => updateDoc(babyRef(), { members: arrayRemove(m) }), ""); });
    row.append(name, del); box.append(row);
  });
}
async function share(job, done){
  if(!navigator.onLine){ $("shErr").textContent = "No internet connection"; return; }
  $("shAdd").disabled = true; $("shErr").textContent = "";
  try { await job(); $("shErr").textContent = done; }
  catch(e){ console.error(e); $("shErr").textContent = ERR[e.code] || "Something went wrong (" + (e.code || e.message) + ")"; }
  $("shAdd").disabled = false;
}
$("shForm").addEventListener("submit", ev => {
  ev.preventDefault();
  const mail = $("shEmail").value.trim().toLowerCase();
  if(members.includes(mail)){ $("shErr").textContent = "This email is already in the diary"; return; }
  share(async () => { await updateDoc(babyRef(), { members: arrayUnion(mail) }); $("shEmail").value = ""; },
    "Added. Now ask them to open the app and create an account with this email");
});

/* Opens the phone's share menu (WhatsApp, Messages...). The link holds no data: only members can open the diary */
$("shLink").addEventListener("click", async () => {
  const text = "Join our BabyFlow diary:\n1. Open the link in Safari, tap Share, then Add to Home Screen\n2. Open BabyFlow from the new icon and tap Create an account\n3. Use the email I added, and confirm it from the email you get (check spam)", url = location.origin + location.pathname;
  try {
    if(navigator.share){ await navigator.share({ title: "BabyFlow", text: text, url: url }); }
    else { await navigator.clipboard.writeText(text + "\n" + url); $("shErr").textContent = "Copied. Paste it in a message"; }
  } catch(e){ if(e.name !== "AbortError") $("shErr").textContent = "Could not share. The link is " + url; }
});

/* ---------- Login screen ---------- */
const SCREENS = {
  signin: { title: "Welcome back", note: "Sign in to keep your diary safe and shared.", submit: "Sign in", alt: "New here? Create an account" },
  signup: { title: "Create an account", note: "Choose a password of at least 6 characters.", submit: "Create account", alt: "Already have an account? Sign in" },
  verify: { title: "Check your email", main: "I confirmed my email", alt: "Send the email again" },
  baby:   { title: "Start your diary", note: "Sharing a diary someone else started? Ask them to add your email first, then try again.", main: "Start a new diary", alt: "Try again" }
};
function show(m, note){
  mode = m; const s = SCREENS[m], form = m === "signin" || m === "signup";
  $("gTitle").textContent = s.title; $("gNote").textContent = note || s.note;
  $("gForm").hidden = !form; $("gMain").hidden = form; $("gForgot").hidden = m !== "signin" && m !== "verify"; $("gForgot").textContent = m === "verify" ? "Use a different email" : "Forgot password?";
  $("gSubmit").textContent = s.submit || ""; $("gMain").textContent = s.main || ""; $("gAlt").textContent = s.alt;
  $("gPass").autocomplete = m === "signup" ? "new-password" : "current-password";
  $("gErr").textContent = ""; $("gate").hidden = false;
}
const ERR = {
  "auth/invalid-credential": "Wrong email or password", "auth/wrong-password": "Wrong email or password", "auth/user-not-found": "Wrong email or password",
  "auth/email-already-in-use": "This email already has an account. Sign in instead", "auth/invalid-email": "Check the email address",
  "auth/weak-password": "Choose a longer password", "auth/password-does-not-meet-requirements": "Choose a stronger password",
  "auth/too-many-requests": "Too many tries. Wait a few minutes", "auth/network-request-failed": "No internet connection", "unavailable": "No internet connection",
  "permission-denied": "No permission. Check the Security Rules in Firebase"
};
async function run(fn){ /* one action at a time, with a readable error */
  const btns = [$("gSubmit"), $("gMain"), $("gAlt"), $("gForgot")];
  btns.forEach(b => b.disabled = true); $("gErr").textContent = "";
  try { await fn(); } catch(e){ console.error(e); $("gErr").textContent = ERR[e.code] || "Something went wrong (" + (e.code || e.message) + ")"; }
  btns.forEach(b => b.disabled = false);
}
const REQUIRE_VERIFY = false; /* email confirmation is off for now (Walla blocks Firebase emails). Set true to turn it back on */
$("gForm").addEventListener("submit", ev => {
  ev.preventDefault();
  const mail = $("gEmail").value.trim(), pass = $("gPass").value;
  run(async () => {
    if(mode === "signup"){ const c = await createUserWithEmailAndPassword(auth, mail, pass); $("gPass").value = ""; if(REQUIRE_VERIFY) await sendEmailVerification(c.user); }
    else { await signInWithEmailAndPassword(auth, mail, pass); $("gPass").value = ""; }
  });
});
$("gMain").addEventListener("click", () => run(async () => {
  const u = auth.currentUser;
  if(mode === "verify"){
    await u.reload();
    if(!auth.currentUser.emailVerified){ $("gErr").textContent = "Not confirmed yet. Open the link in the email first"; return; }
    await auth.currentUser.getIdToken(true); /* new token that says "email verified" */
    await findBaby(auth.currentUser);
  } else {
    const ref = doc(collection(db, "babies"));
    await setDoc(ref, { members: [u.email], createdAt: serverTimestamp() });
    connect(u, ref.id);
  }
}));
$("gAlt").addEventListener("click", () => {
  if(mode === "signin") show("signup");
  else if(mode === "signup") show("signin");
  else if(mode === "verify") run(async () => { await sendEmailVerification(auth.currentUser); $("gErr").textContent = "Sent again. It can take a few minutes"; });
  else run(() => findBaby(auth.currentUser));
});
$("gForgot").addEventListener("click", () => run(async () => {
  if(mode === "verify"){ await signOut(auth); show("signup"); return; } /* typo in the address */
  const mail = $("gEmail").value.trim();
  if(!mail){ $("gErr").textContent = "Type your email first"; return; }
  await sendPasswordResetEmail(auth, mail); $("gErr").textContent = "If this email has an account, a reset link was sent";
}));
$("gSkip").addEventListener("click", () => { $("gate").hidden = true; });

/* ---------- Who is signed in, and which baby ---------- */
async function route(u){
  if(!u){ show("signin"); return; }
  if(REQUIRE_VERIFY && !u.emailVerified){ show("verify", "We sent a link to " + u.email + ". Open it, then come back here. The sender is noreply@" + firebaseConfig.authDomain + "."); return; }
  const saved = getJSON(LINK, null);
  if(saved && saved.uid === u.uid){ $("gate").hidden = true; subscribe(saved); return; }
  await run(() => findBaby(u));
}
async function findBaby(u){
  let found;
  try { found = await getDocsFromServer(query(collection(db, "babies"), where("members", "array-contains", u.email))); }
  catch(e){ show("baby"); throw e; }
  if(found.empty){ show("baby"); } else { connect(u, found.docs[0].id); }
}
/* First connection on this phone: offer to bring the events that are already here */
function connect(u, babyId){
  const ev = load(), dirty = {};
  if(ev.length){
    setJSON(BACKUP, ev);
    if(confirm("Add the " + ev.length + " events saved on this phone to the shared diary?")){ ev.forEach(e => { dirty[e.id] = 1; }); }
    else { setJSON(KEY, []); }
  }
  setJSON(DIRTY, dirty);
  const l = { uid: u.uid, baby: babyId };
  setJSON(LINK, l); $("gate").hidden = true; render(); subscribe(l);
}
onAuthStateChanged(auth, u => { if(!u){ unlink(); } route(u); });

/* ---------- Sync ---------- */
function events(){ return collection(db, "babies", link.baby, "events"); }
function unlink(){ if(stop) stop(); if(stopBaby) stopBaby(); stop = stopBaby = null; members = []; link = null; status("", ""); }
function subscribe(l){
  if(stop) stop();
  if(stopBaby) stopBaby();
  link = l;
  let birthSent = false;
  stopBaby = onSnapshot(babyRef(), d => {
    const v = d.exists() ? d.data() : {};
    members = v.members || []; drawMembers();
    if(v.birth){ if(v.birth !== getJSON(BIRTH, null)){ setJSON(BIRTH, v.birth); render(); } }
    else if(d.exists() && !d.metadata.fromCache && getJSON(BIRTH, null) && !birthSent){ birthSent = true; pushBirth(); } /* saved on this phone before signing in */
  }, e => console.error(e)); status("", "Connecting…");
  stop = onSnapshot(events(), { includeMetadataChanges: true }, snap => {
    if(snap.metadata.fromCache && snap.empty && load().length) return; /* offline and nothing cached: keep the phone's copy */
    const dirty = getJSON(DIRTY, {}), mine = {};
    load().forEach(e => { mine[e.id] = e; });
    const next = [];
    snap.forEach(d => { if(!dirty[d.id]){ const v = d.data(); const x = { id: d.id, type: v.type, start: v.start, end: v.end }; if(v.wakeUnknown === true) x.wakeUnknown = true; next.push(x); } });
    Object.keys(dirty).forEach(id => { if(mine[id]) next.push(mine[id]); });
    save(next); render(); report(snap.metadata.fromCache);
  }, e => { console.error(e); status("warn", ERR[e.code] || "Sync stopped (" + e.code + ")"); });
  push();
}
let offline = true;
function report(fromCache){
  if(fromCache !== undefined) offline = fromCache;
  const n = Object.keys(getJSON(DIRTY, {})).length;
  if(offline) status("", "Offline. Changes are kept on this phone and will sync later");
  else if(n) status("", "Syncing…");
  else status("on", "Everything is synced");
}
/* Send every waiting change; forget it only once the server confirmed */
function push(){
  if(!link) return;
  const ev = load(), target = link;
  Object.keys(getJSON(DIRTY, {})).forEach(id => {
    const e = ev.find(x => x.id === id), sent = JSON.stringify(e), ref = doc(events(), id);
    const job = e ? setDoc(ref, Object.assign({ type: e.type, start: e.start, end: e.end }, e.wakeUnknown === true ? { wakeUnknown: true } : {})) : deleteDoc(ref);
    job.then(() => {
      if(link !== target) return;
      if(JSON.stringify(load().find(x => x.id === id)) !== sent) return; /* changed again meanwhile */
      const d = getJSON(DIRTY, {}); delete d[id]; setJSON(DIRTY, d); report();
    }).catch(err => { console.error(err); if(link === target) status("warn", ERR[err.code] || "Could not save to the cloud (" + err.code + ")"); });
  });
}
/* The birth date sits on the baby document, so everyone in the diary gets the same estimate */
function pushBirth(){
  if(!link) return;
  updateDoc(babyRef(), { birth: getJSON(BIRTH, null) }).catch(e => { console.error(e); toast("Birth date is saved on this phone only"); });
}
$("accBirth").addEventListener("click", () => { $("accountDlg").close(); openBirth(); });
window.babyflowCloud = { push, pushBirth };
