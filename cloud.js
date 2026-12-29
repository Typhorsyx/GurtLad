(function(){
if(window.claude)return; /* inside the Claude preview Firebase is blocked: sharing exists only in the installed app */
const CONFIG={apiKey:"AIzaSyCpnKxyFf8p7i1k25vVC9CfM4fboirD75E",authDomain:"song-editor-d40e8.firebaseapp.com",projectId:"song-editor-d40e8",storageBucket:"song-editor-d40e8.firebasestorage.app",messagingSenderId:"295716848259",appId:"1:295716848259:web:b1b36c8274a18082fe11b6"};
Object.assign(D,{
  fbFriends:['Friends','Друзі'],
  fbInfo:['Sign in with Google to get your ID and exchange songs with friends. Others see only your name and ID.','Увійдіть через Google, щоб отримати свій ID і обмінюватися піснями з друзями. Інші бачать лише ваше ім’я та ID.'],
  fbSignIn:['Sign in with Google','Увійти через Google'],
  fbSignOut:['Sign out','Вийти'],
  fbYourId:['Your ID','Ваш ID'],
  fbCopyId:['Copy ID','Копіювати ID'],
  fbInbox:['Incoming songs','Вхідні пісні'],
  fbEmpty:['Nothing yet','Поки нічого'],
  fbAccept:['Accept','Прийняти'],
  fbDecline:['Decline','Відхилити'],
  fbFriendsH:['Friends','Друзі'],
  fbFriendId:["Friend's ID",'ID друга'],
  fbAdd:['Add','Додати'],
  fbSend:['Send','Надіслати'],
  fbSendTo:['Send songs to ','Надіслати пісні: '],
  fbSent:['Sent. It will appear after the friend accepts.','Надіслано. З’явиться після підтвердження друга.'],
  fbBadId:['Check the ID: 8 letters and digits','Перевірте ID: 8 літер і цифр'],
  fbOwnId:["That's your own ID",'Це ваш власний ID'],
  fbNoUser:['No user with this ID','Користувача з таким ID не знайдено'],
  fbTooBig:['Too much data, choose fewer songs','Забагато даних, виберіть менше пісень'],
  fbNeedNet:['Internet is required','Потрібен інтернет'],
  fbErr:['Error: ','Помилка: '],fbWait:['Not sent. Wait 10 seconds and try again.','Не надіслано. Зачекайте 10 секунд і спробуйте ще раз.'],
  fbFrom:['From ','Від '],
  fbSongs:[' songs',' пісень'],
  fbNotFriend:['not in your friends','немає у ваших друзях'],
  fbClock:['Check the date and time on this device: it is off by %m min','Перевірте дату й час на пристрої: розбіжність з сервером %m хв']
});
const mk=(text,onclick,className='',id='')=>{const b=el('button',{textContent:text,onclick,className});if(id)b.id=id;return b};
const ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>{const b=new Uint8Array(8);crypto.getRandomValues(b);return [...b].map(x=>ALPHA[x%32]).join('')};
const pretty=c=>c.slice(0,4)+'-'+c.slice(4);
const online=()=>navigator.onLine!==false;
let F=null,me=null,profile=null,unsub=null,inbox=[],friends=[],fbError=null,authReady=false;
/* The device clock may be wrong. Server time comes from the Date header of a same-origin request (a 404 that is never cached by sw.js).
   skew = server time - device time. Share expiry (expireAt) and deleting expired shares use server time, never the raw device clock. */
let skew=null,clockReady=Promise.resolve();
const serverNow=()=>Date.now()+(skew||0);
const clockOff=()=>skew!==null&&Math.abs(skew)>5*60000;
async function syncClock(){
  if(!online())return;
  const ac=new AbortController(),to=setTimeout(()=>ac.abort(),4000);
  try{
    const t0=Date.now(),r=await fetch('clock-probe?'+t0,{method:'HEAD',cache:'no-store',signal:ac.signal}),t1=Date.now(),d=Date.parse(r.headers.get('Date')||'');
    if(Number.isFinite(d))skew=d-Math.round((t0+t1)/2);
  }catch(e){}finally{clearTimeout(to)}
}
/* the same error message is shown at most once a minute (sync retries must not spam the screen) */
const sayErr=(()=>{let last='',at=0;return m=>{if(m===last&&Date.now()-at<60000)return;last=m;at=Date.now();say(m)}})();

document.head.append(el('style',{textContent:'.dot{position:relative}.dot::after{content:"";position:absolute;top:6px;right:6px;width:10px;height:10px;border-radius:50%;background:#e0527d;box-shadow:0 0 0 2px var(--bg)}.idBox{margin:6px 0;padding:12px;text-align:center;font:700 26px/1 "JetBrains Mono",monospace;letter-spacing:3px;background:var(--panel);border:1px solid var(--line);border-radius:16px;user-select:all}#ioBox .row>input{flex:1;min-width:0;width:0;margin-top:0}'}));
const friendsBtn=el('button',{textContent:T('fbFriends'),onclick:showFriends});
$('ioRow').append(friendsBtn);
const baseIo=io;io=function(v){baseIo(v);$('ioBox').dataset.view=v||''};
$('libBtn').addEventListener('click',()=>{friendsBtn.textContent=T('fbFriends')+(inbox.length?' ('+inbox.length+')':'')});

async function loadFb(){
  if(F)return F;
  const {app,auth,fs}=await (window.cloudSdk||import('./firebase-sdk.js'));   // the SDK is bundled locally (npm run build:sdk), not loaded from gstatic; window.cloudSdk is only set by tests/cloud.js
  const a=app.initializeApp(CONFIG);
  F={auth,fs,A:auth.getAuth(a),db:fs.getFirestore(a)};
  clockReady=syncClock();
  auth.getRedirectResult(F.A).catch(()=>{});
  auth.onAuthStateChanged(F.A,onUser);
  return F;
}
async function onUser(user){
  authReady=true;me=user||null;store('signed',!!user);
  if(!user){stopSync();stopInbox();profile=null;friends=[];inbox=[];badge();drawFriends();return}
  try{await clockReady;await ensureProfile(user);await loadFriends()}catch(e){fbError=e}
  startSync();listenInbox();drawFriends();
}
async function ensureProfile(user){
  const {fs,db}=F,ref=fs.doc(db,'users',user.uid),s=await fs.getDoc(ref);
  if(s.exists()){profile=s.data();return}
  const name=String(user.displayName||'Musician').slice(0,80);
  for(let i=0;i<6;i++){
    const code=makeCode(),c=fs.doc(db,'codes',code);
    if((await fs.getDoc(c)).exists())continue;
    // one batch: firestore.rules lets /codes/{code} be created only together with the profile that holds the same code
    const b=fs.writeBatch(db);b.set(c,{uid:user.uid,name});b.set(ref,{code,name});
    try{await b.commit()}catch(e){if(e.code==='permission-denied')continue;throw e}
    profile={code,name};return;
  }
  throw new Error('no free ID');
}
async function loadFriends(){
  const {fs,db}=F,s=await fs.getDocs(fs.collection(db,'users',me.uid,'friends'));
  friends=s.docs.map(d=>({code:d.id,...d.data()})).sort((a,b)=>String(a.name).localeCompare(String(b.name)));
}
function listenInbox(){
  stopInbox();const {fs,db}=F;
  sweepSent();
  unsub=fs.onSnapshot(fs.query(fs.collection(db,'shares'),fs.where('to','==',me.uid)),snap=>{
    // Firestore TTL needs a paid plan, so the app deletes expired shares itself (hidden from the inbox, then removed)
    const live=snap.docs.filter(d=>{if(!expired(d.data()))return true;fs.deleteDoc(d.ref).catch(()=>{});return false});
    inbox=live.map(d=>({id:d.id,...d.data()})).sort((a,b)=>(b.createdAt?.toMillis?.()||0)-(a.createdAt?.toMillis?.()||0));
    badge();drawFriends();
  },e=>sayErr(T('fbErr')+(e.code||'')));
}
const expired=x=>skew!==null&&(x.expireAt?.toMillis?.()||0)>0&&x.expireAt.toMillis()<serverNow();   /* unknown server time: delete nothing */
async function sweepSent(){  /* once per sign-in: remove my own sent shares that nobody accepted within 30 days */
  try{const {fs,db}=F,s=await fs.getDocs(fs.query(fs.collection(db,'shares'),fs.where('from','==',me.uid)));
    s.docs.forEach(d=>{if(expired(d.data()))fs.deleteDoc(d.ref).catch(()=>{})})}catch(e){}
}
const stopInbox=()=>{if(unsub){unsub();unsub=null}};
function badge(){$('libBtn').classList.toggle('dot',inbox.length>0);friendsBtn.textContent=T('fbFriends')+(inbox.length?' ('+inbox.length+')':'')}
const viewIs=v=>$('ioBox').dataset.view===v&&!$('lib').hidden;

async function showFriends(){
  fbError=null;io('friends');drawFriends();
  if(!online())return;
  try{await loadFb()}catch(e){fbError=e;drawFriends()}
}
function drawFriends(){
  if(!viewIs('friends'))return;
  const box=$('ioBox'),note=t=>box.append(el('small',{textContent:t}));
  box.innerHTML='';box.append(ioButton('back',()=>io()));
  if(!online())return note(T('fbNeedNet'));
  if(fbError)return note(T('fbErr')+(fbError.code||fbError.message||''));
  if(!F||!authReady)return note('…');
  if(!me)return box.append(el('small',{textContent:T('fbInfo')}),mk(T('fbSignIn'),signIn,'on','fbSignIn'));
  if(!profile)return note('…');
  box.append(el('small',{textContent:T('fbYourId')+' · '+profile.name}),el('div',{className:'idBox',id:'fbCode',textContent:pretty(profile.code)}),
    el('div',{className:'row'},mk(T('fbCopyId'),copyId,'on','fbCopy'),mk(T('fbSignOut'),()=>F.auth.signOut(F.A))));
  box.append(el('div',{className:'row'},el('small',{id:'fbSyncInfo',textContent:syncText()}),mk(T('fbSyncNow'),()=>{capture();reconcile()},'','fbSyncNow')));
  if(clockOff())note(T('fbClock').replace('%m',Math.round(Math.abs(skew)/60000)));
  box.append(el('h3',{textContent:T('fbInbox')}));
  if(!inbox.length)note(T('fbEmpty'));
  inbox.forEach(s=>{
    const fr=friends.find(x=>x.uid===s.from),who=fr?fr.name:String(s.fromName||'?')+' · '+T('fbNotFriend');
    box.append(el('div',{className:'songEdit'},el('b',{textContent:T('fbFrom')+who}),el('div',{textContent:String(s.title||'')+' · '+(+s.count||0)+T('fbSongs')}),
      el('div',{className:'row'},mk(T('fbAccept'),()=>accept(s),'on fbAccept'),mk(T('fbDecline'),()=>decline(s)))));
  });
  box.append(el('h3',{textContent:T('fbFriendsH')}));
  const input=el('input',{id:'fbAddInput',placeholder:T('fbFriendId'),maxLength:12,autocomplete:'off',autocapitalize:'characters'});
  input.onkeydown=e=>{if(e.key==='Enter')addFriend(input.value)};
  box.append(el('div',{className:'row'},input,mk(T('fbAdd'),()=>addFriend(input.value),'on','fbAdd')));
  friends.forEach(f=>box.append(el('div',{className:'songRow'},
    el('button',{className:'song fbFriend',onclick:()=>showSend(f)},String(f.name),el('small',{textContent:pretty(f.code)+' · '+T('fbSend')})),
    mk('✕',()=>removeFriend(f)))));
}
async function signIn(){
  try{
    const {auth,A}=F,p=new auth.GoogleAuthProvider();
    try{await auth.signInWithPopup(A,p)}
    catch(e){if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-this-environment')return auth.signInWithRedirect(A,p);throw e}
  }catch(e){if(!['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code))say(T('fbErr')+(e.code||e.message))}
}
async function copyId(){
  try{await navigator.clipboard.writeText(pretty(profile.code));say(T('copied'))}catch(e){say(pretty(profile.code))}
}
async function addFriend(raw){
  const code=String(raw).toUpperCase().replace(/[^A-Z0-9]/g,'');
  if(!/^[A-HJ-NP-Z2-9]{8}$/.test(code))return say(T('fbBadId'));
  if(code===profile.code)return say(T('fbOwnId'));
  try{
    const {fs,db}=F,d=await fs.getDoc(fs.doc(db,'codes',code));
    if(!d.exists())return say(T('fbNoUser'));
    const u=d.data();
    await fs.setDoc(fs.doc(db,'users',me.uid,'friends',code),{uid:u.uid,name:String(u.name||'').slice(0,80)});
    await loadFriends();drawFriends();
  }catch(e){say(T('fbErr')+(e.code||e.message))}
}
async function removeFriend(f){
  try{const {fs,db}=F;await fs.deleteDoc(fs.doc(db,'users',me.uid,'friends',f.code));await loadFriends();drawFriends()}
  catch(e){say(T('fbErr')+(e.code||e.message))}
}
function showSend(f){
  io('send');const box=$('ioBox'),chosen=new Set();
  box.append(ioButton('back',()=>{io('friends');drawFriends()}),el('h3',{textContent:T('fbSendTo')+f.name}));
  sorted().forEach(e=>{
    const c=el('input',{type:'checkbox'});c.onchange=()=>{c.checked?chosen.add(e.id):chosen.delete(e.id)};
    box.append(el('label',{className:'opt'},el('span',{textContent:nameOf(e)}),c));
  });
  box.append(el('div',{className:'row'},mk(T('fbSend'),()=>sendTo(f,chosen),'on','fbSendGo')));
}
async function sendTo(f,chosen){
  const songs=sorted().filter(e=>chosen.has(e.id));if(!songs.length)return say(T('noneSel'));
  const slim=songs.map(e=>({text:e.text,notes:e.notes,key:e.key,sync:{...e.sync,keys:undefined,bak:undefined}}));
  const payload=JSON.stringify({app:'song-editor',v:1,songs:slim});
  if(new Blob([payload]).size>300000)return say(T('fbTooBig'));
  const names=songs.map(nameOf),title=(names.slice(0,3).join(', ')+(names.length>3?' +'+(names.length-3):'')).slice(0,200);
  try{
    const {fs,db}=F;
    // the share and the "last sent" marker go in one batch: firestore.rules allows a share only if the marker is also updated (max 1 per 10 s)
    const batch=fs.writeBatch(db);
    batch.set(fs.doc(fs.collection(db,'shares')),{from:me.uid,fromName:profile.name,to:f.uid,title,count:songs.length,payload,createdAt:fs.serverTimestamp(),expireAt:new Date(serverNow()+30*864e5)});  /* expireAt: after 30 days the app deletes the share itself (sweepSent / listenInbox); the Firestore TTL policy needs a paid plan */
    batch.set(fs.doc(db,'users',me.uid,'meta','shareRate'),{t:fs.serverTimestamp()});
    await batch.commit();
    say(T('fbSent'));io('friends');drawFriends();
  }catch(e){say(e.code==='permission-denied'?T('fbWait'):T('fbErr')+(e.code||e.message))}
}
async function accept(s){
  try{
    const d=JSON.parse(String(s.payload));if(d.app!=='song-editor'||!Array.isArray(d.songs))throw 0;
    importSongs(s.payload);
    const {fs,db}=F;await fs.deleteDoc(fs.doc(db,'shares',s.id));
    io('friends');drawFriends();
  }catch(e){say(T('badData'))}
}
async function decline(s){
  try{const {fs,db}=F;await fs.deleteDoc(fs.doc(db,'shares',s.id))}catch(e){say(T('fbErr')+(e.code||e.message))}
}

/* ---------- cloud sync of songs and setlists (same Google account on many devices) ---------- */
Object.assign(D,{fbSync:['Sync','Синхронізація'],fbSyncNow:['Sync now','Синхронізувати']});
let remote=new Map(),remoteReady=false,remoteSets=null,setsReady=false,offSongs=null,offSets=null,timer=0,lastSig='',syncAt=0,pushedSets=-1;
const pushed=new Map(),retryAt=new Map();   /* retryAt: a failed upload is tried again after 30 s, not every 5 s */
let cloudIds=new Set(load('cloudIds',[])),setsMeta=load('setsMeta',null)||{updated:0,sig:JSON.stringify(sets)};
const syncText=()=>T('fbSync')+': '+(syncAt?new Date(syncAt).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'…');
function startSync(){
  stopSync();
  if(load('cloudOwner','')!==me.uid){cloudIds=new Set();store('cloudIds',[]);store('cloudOwner',me.uid)}
  const {fs,db}=F;
  offSongs=fs.onSnapshot(fs.collection(db,'users',me.uid,'songs'),s=>{remote=new Map(s.docs.map(d=>[d.id,d.data()]));remoteReady=true;reconcile()},e=>sayErr(T('fbErr')+(e.code||'')));
  offSets=fs.onSnapshot(fs.doc(db,'users',me.uid,'meta','sets'),s=>{remoteSets=s.exists()?s.data():null;setsReady=true;reconcile()},()=>{});
  timer=setInterval(()=>{if(remoteReady){capture();reconcile()}},5000);
}
function stopSync(){
  if(offSongs){offSongs();offSongs=null}if(offSets){offSets();offSets=null}
  clearInterval(timer);remoteReady=false;setsReady=false;remote=new Map();pushed.clear();retryAt.clear();
}
/* put what is on screen into the library entry (only when something changed) */
function capture(){
  const sig=curId+'|'+t.value+'|'+JSON.stringify(S)+'|'+JSON.stringify(SY);
  if(sig!==lastSig){if(lib.some(e=>e.id===curId))snap();lastSig=sig}
}
function parseRemote(r){try{return cleanSong(JSON.parse(r.data))}catch(e){return null}}
function reconcile(){
  if(!remoteReady||!me)return;
  capture();
  const {fs,db}=F,writes=[],tombs=[],locked=document.activeElement===t||!$('pv').hidden||rec;
  let changed=false,reopen=false;
  for(const [id,r] of remote){
    const e=lib.find(x=>x.id===id),skip=!!e&&id===curId&&locked;
    if(r.deleted){
      if(!e)continue;
      if(e.updated<=r.updated){if(skip)continue;lib=lib.filter(x=>x!==e);changed=true;if(id===curId)reopen=true}
      else writes.push(e);
    }else if(!e){
      if(cloudIds.has(id))continue;   /* it was synced before and is gone here: deleted on this device */
      const s=parseRemote(r);if(s){lib.push({...newEntry(),...s,id,updated:r.updated});pushed.set(id,r.updated);changed=true}
    }else if(r.updated>e.updated){
      if(skip)continue;const s=parseRemote(r);
      if(s){Object.assign(e,s,{updated:r.updated});pushed.set(id,r.updated);changed=true;if(id===curId)reopen=true}
    }else if(e.updated>r.updated)writes.push(e);
  }
  for(const e of lib)if(!remote.has(e.id)&&!isBlank(e))writes.push(e);
  for(const id of cloudIds)if(!lib.some(e=>e.id===id)&&!remote.get(id)?.deleted)tombs.push(id);
  for(const e of writes){
    if(pushed.get(e.id)===e.updated||(retryAt.get(e.id)||0)>Date.now())continue;
    const data=JSON.stringify({text:e.text,notes:e.notes,key:e.key,sync:{...e.sync,bak:undefined}});if(data.length>300000)continue;
    pushed.set(e.id,e.updated);
    fs.setDoc(fs.doc(db,'users',me.uid,'songs',e.id),{data,updated:e.updated,deleted:false}).catch(err=>{pushed.delete(e.id);retryAt.set(e.id,Date.now()+30000);sayErr(T('fbErr')+(err.code||''))});
  }
  for(const id of tombs){
    if(pushed.get(id)==='x')continue;pushed.set(id,'x');
    fs.setDoc(fs.doc(db,'users',me.uid,'songs',id),{data:'',updated:Date.now(),deleted:true}).catch(()=>pushed.delete(id));
  }
  const ids=[...remote].filter(([,r])=>!r.deleted).map(([id])=>id);writes.forEach(e=>ids.push(e.id));
  cloudIds=new Set(ids);store('cloudIds',ids);
  if(changed){
    const cur0=lib.find(e=>e.id===curId);
    lib=lib.filter(e=>!isBlank(e)||e.id===curId);
    if(!lib.some(e=>e.id===curId)){if(!lib.length)lib.push(newEntry());openSong(sorted()[0])}
    else if(isBlank(cur0)&&lib.length>1&&!locked){lib=lib.filter(e=>e.id!==curId);openSong(sorted()[0])}
    else if(reopen)openSong(lib.find(e=>e.id===curId));
    store('songs',lib);
    if(!$('lib').hidden&&$('ioBox').hidden)renderList();
  }
  syncSets(fs,db);
  syncAt=Date.now();const info=document.getElementById('fbSyncInfo');if(info)info.textContent=syncText();
}
function syncSets(fs,db){
  if(!setsReady)return;
  const sig=JSON.stringify(sets);
  if(sig!==setsMeta.sig){setsMeta={updated:Date.now(),sig};store('setsMeta',setsMeta)}
  const rs=remoteSets;
  if(rs&&rs.updated>setsMeta.updated){
    try{
      let v=JSON.parse(rs.data);
      if(Array.isArray(v)){
        let extra=false;
        if(setsMeta.updated===0){const have=new Set(v.map(x=>x.id)),mine=sets.filter(x=>!have.has(x.id));extra=mine.length>0;v=[...v,...mine]}
        sets=v;saveSets();setsMeta={updated:extra?Date.now():rs.updated,sig:JSON.stringify(sets)};store('setsMeta',setsMeta);pushedSets=extra?-1:rs.updated;
        if(!$('lib').hidden&&$('ioBox').dataset.view==='sets')showSets?.();
      }
    }catch(e){}
  }else if((rs?setsMeta.updated>rs.updated:sets.length>0)&&pushedSets!==(setsMeta.updated||-2)){
    if(!setsMeta.updated){setsMeta.updated=Date.now();store('setsMeta',setsMeta)}
    pushedSets=setsMeta.updated;
    fs.setDoc(fs.doc(db,'users',me.uid,'meta','sets'),{data:JSON.stringify(sets),updated:setsMeta.updated}).catch(()=>{pushedSets=-1});
  }
}
document.addEventListener('visibilitychange',()=>{if(document.hidden&&remoteReady){capture();reconcile()}});
/* ---------- Live together: the leader presses Start, every device follows the same timeline ----------
   live/{code} = {owner, song, run, at, from}: at server time `at` the song is at second `from`.
   Nothing is sent while the song plays: every device counts by itself. */
Object.assign(D,{lvBtn:['Together','Разом'],lvLead:['I lead','Я веду'],lvJoin:['Join','Приєднатися'],lvCode:['Code','Код'],
  lvStart:['▶ Start','▶ Старт'],lvStop:['■ Stop','■ Стоп'],lvExit:['Exit','Вийти'],lvWait:['Waiting for the leader','Чекаємо на ведучого'],
  lvSign:['Sign in first: Songs → Friends','Спочатку увійдіть: Пісні → Друзі'],lvMarks:['Record chord marks for this song first','Спочатку запишіть відмітки акордів для цієї пісні'],
  lvNone:['No session with this code','Сесії з таким кодом немає'],lvTap:['Tap a section to jump','Торкніться секції, щоб перейти'],
  lvMidiOk:['Ableton connected','Ableton підключено'],lvNoMidi:['MIDI is unavailable: use Chrome or Edge on the computer and allow access','MIDI недоступний: відкрийте в Chrome чи Edge на комп’ютері та дозвольте доступ'],
  lvNoPort:['Port CUES not found: start loopMIDI','Порт CUES не знайдено: запустіть loopMIDI'],lvBpm:['Set the song BPM','Вкажіть BPM пісні'],lvNoSec:['No chords in this section','У цій секції немає акордів'],
  lvBind:['Link song','Прив’язати'],lvBindWait:['Now press Play in Ableton','Тепер натисніть Play в Ableton'],lvBound:['Linked: ','Прив’язано: '],lvNoBind:['This note has no linked song','До цієї ноти пісню не прив’язано']});
document.head.append(el('style',{textContent:'#liveBar{display:flex;gap:6px;flex-wrap:wrap;align-items:center;justify-content:center;padding:6px 10px}#liveBar input{width:9ch;margin:0;text-transform:uppercase}#liveBar b{letter-spacing:2px}#pv.guest #pvAudio,#pv.guest.wait #pvKey,#pv.guest.wait #pvMapRow,#pv.guest #setNav,#pv.live #pvAudio{display:none}'}));
const bar=el('div',{id:'liveBar'});$('pv').insertBefore(bar,$('pvAudio'));
let lv=null,offset=0,liveRaf=0,joining=false;
const srv=()=>Date.now()+offset;
async function liveClock(){   /* server time to within half of the best round trip */
  const {fs,db}=F,ref=fs.doc(db,'users',me.uid,'meta','clock');let best=Infinity;
  for(let n=0;n<4;n++){
    const t0=Date.now();await fs.setDoc(ref,{t:fs.serverTimestamp()});const t1=Date.now();
    const s=(await fs.getDoc(ref)).data();
    if(t1-t0<best){best=t1-t0;offset=s.t.toMillis()-(t0+t1)/2}
  }
}
async function ready(){
  if(!online()){say(T('fbNeedNet'));return false}
  await loadFb();
  for(let n=0;n<30&&!authReady;n++)await new Promise(r=>setTimeout(r,100));
  if(!me){say(T('lvSign'));return false}
  await liveClock();return true;
}
const liveRef=code=>F.fs.doc(F.db,'live',code);
function drawBar(){
  const msg=lv?'':null;bar.replaceChildren();
  if(msg===null){
    if(!joining)return bar.append(mk(T('lvBtn'),()=>{joining=true;drawBar()},'','lvOpen'));
    const inp=el('input',{id:'lvCode',placeholder:T('lvCode'),maxLength:6,autocomplete:'off',autocapitalize:'characters'});
    return bar.append(mk(T('lvLead'),lead,'on','lvLead'),inp,mk(T('lvJoin'),()=>join(inp.value),'','lvJoin'),mk('✕',()=>{joining=false;drawBar()}));
  }
  bar.append(el('b',{id:'lvShow',textContent:lv.code}));
  if(lv.host)bar.append(mk(T('lvStart'),()=>start(),'on','lvStart'),mk(T('lvStop'),stop,'','lvStop'),mk('Ableton',ableton,midi?'on':'','lvMidi'),
    mk(T('lvBind'),()=>{binding=!binding;if(binding)say(T('lvBindWait'));drawBar()},binding?'on':'','lvBind'));
  bar.append(el('small',{id:'lvInfo'}),mk(T('lvExit'),()=>{const g=!lv.host;leave();if(g)closePreview()},'','lvExit'));
}
async function lead(){
  try{
    if(!await ready())return;
    const code=makeCode().slice(0,6);
    const doc={owner:me.uid,song:'',run:false,at:0,from:0};
    await F.fs.setDoc(liveRef(code),doc);
    lv={code,host:true,doc,cur:null,next:null,off:null};$('pv').classList.add('live');au.pause();setRec(false);drawBar();loop();
  }catch(e){say(T('fbErr')+(e.code||e.message))}
}
async function join(raw){
  const code=String(raw).toUpperCase().replace(/[^A-Z0-9]/g,'');if(code.length!==6)return say(T('lvNone'));
  try{
    if(!await ready())return;
    if(!(await F.fs.getDoc(liveRef(code))).exists())return say(T('lvNone'));
    au.pause();setRec(false);
    lv={code,host:false,song:null,tm:[],cur:null,next:null,off:null};$('pv').classList.add('guest','wait');playing=null;$('pvBody').innerHTML='';$('pvTitle').textContent=T('lvWait');$('pvSub').textContent='';drawBar();
    lv.off=F.fs.onSnapshot(liveRef(code),s=>{
      if(!lv||lv.code!==code)return;
      if(!s.exists())return say(T('lvNone'));
      const d=s.data();if(d.song&&d.song!==lv.song)showLive(d.song);
      move(d);
    },e=>sayErr(T('fbErr')+(e.code||'')));
    loop();
  }catch(e){say(T('fbErr')+(e.code||e.message))}
}
function showLive(json){
  let x;try{x=JSON.parse(json)}catch(e){return}
  lv.song=json;lv.tm=x.tm;lv.x=x;
  $('pvTitle').textContent=x.title;
  if(x.raw===undefined){   /* ведучий ще зі старою версією: показуємо як є */
    $('pvSub').textContent=x.sub;$('pvBody').replaceChildren(chartBox(x.text,s=>s));grab();
  }else{
    const mine=load('guestView',{})[x.title]||{};
    lv.view=((x.view+(mine.d||0))%12+12)%12;lv.capo=mine.capo||0;lv.raw=x.raw;
    $('pv').classList.remove('wait');drawGuest();
  }
  $('pvBody').scrollTop=0;
}
function grab(){events=[...$('pvBody').querySelectorAll('.sg b')].filter(b=>b.textContent);curI=-1;nextI=-1;glowEl=null}
/* учасник: свій тон, капо і «бас», тільки на його пристрої */
const guest=()=>!!(lv&&!lv.host&&lv.x?.raw!==undefined);
const ownKey=keyNow,ownCapo=capo,ownShift=viewShift;
keyNow=()=>guest()?lv.x.key:ownKey();
capo=()=>guest()?lv.capo:ownCapo();
viewShift=()=>guest()?lv.view:ownShift();
chartText=()=>guest()?lv.raw:t.value;
const ownBpm=singBpm;singBpm=()=>guest()?lv.x.bpm:ownBpm();
function drawGuest(){
  const x=lv.x,y=$('pvBody').scrollTop;
  $('pvBody').replaceChildren(chartBox(lv.raw,shownLine));grab();renderKeys();
  const key=keyName(viewShift());
  $('pvSub').replaceChildren(x.author?x.author+' · ':'',el('span',{className:'keyTag',textContent:key}),(lv.capo&&!cfg.bass?' · '+T('pvCapoL')+' '+lv.capo:'')+' · '+x.bpm+' BPM · '+x.sig);
  $('pvBody').scrollTop=y;
}
function keepGuest(){
  const all=load('guestView',{});all[lv.x.title]={capo:lv.capo,d:(lv.view-lv.x.view+12)%12};store('guestView',all);drawGuest();
}
['pvView','pvCapo'].forEach(id=>{const own=$(id).onchange;$(id).onchange=e=>{
  if(!guest())return own.call($(id),e);
  lv[id==='pvView'?'view':'capo']=+$(id).value;keepGuest();
}});
const ownRedraw=redrawPv;redrawPv=()=>guest()?drawGuest():ownRedraw();
const ownBass=bassBtn.onclick;
bassBtn.onclick=e=>{if(!guest())return ownBass.call(bassBtn,e);cfg.bass=!cfg.bass;store('cfg',cfg);markBass();drawGuest()};
/* a new timeline takes over at d.at; until then the old one keeps running */
function move(d){
  if(!d.run){lv.cur=lv.next=null;setNow(-1);singClear();if(glowEl){glowEl.classList.remove('soon');glowEl.removeAttribute('style');glowEl=null}return}
  if(!lv.next||lv.next.at!==d.at)lv.next={at:d.at,from:d.from};
}
async function push(patch){
  const doc={...lv.doc,...patch};lv.doc=doc;move(doc);
  try{await F.fs.setDoc(liveRef(lv.code),doc)}catch(e){say(T('fbErr')+(e.code||e.message))}
}
function start(delay,base){
  const tm=marks();if(!tm.some(v=>v!=null))return say(T('lvMarks'));
  au.pause();setNow(-1);$('pvBody').scrollTop=0;lv.cur=lv.next=null;
  const text=t.value.split('\n').map(s=>s.includes('[')&&!header(s.trim().slice(1,-1))?shownLine(s.trim()):s).join('\n');
  lv.tm=tm;lv.songId=curId;
  const extra={raw:t.value,key:keyNow(),view:viewShift(),author:(S.author||'').trim(),bpm:S.bpm,sig:S.sig};
  push({song:JSON.stringify({title:$('pvTitle').textContent,sub:$('pvSub').textContent,text,tm,...extra}),run:true,at:Math.round((base||srv())+(delay||3000)),from:0});
}
function stop(){push({run:false})}
/* Ableton sends notes through a virtual MIDI port (loopMIDI "CUES"), C1 exactly at the song start, section notes exactly AT the section start (on its locator), so jumping to a locator plays them too.
   Ableton names: B0 (35) stop, C1 (36) start, C#1 (37) 1st section, D1 (38) 2nd section and so on up to B3 (71), 35 sections. */
let midi=null,binding=false,lastC1=0;
/* notes from C4 (72) up name a song; the links note -> song id stay on the leader's computer */
function songNote(note){
  const links=load('liveNotes',{});
  if(binding){
    for(const n in links)if(links[n]===curId)delete links[n];
    links[note]=curId;store('liveNotes',links);binding=false;drawBar();
    say(T('lvBound')+nameOf({notes:S,text:t.value}));return true;
  }
  const e=songOf(links[note]);if(!e){say(T('lvNoBind'));return false}
  if(e.id===curId&&!$('pv').hidden)return true;
  /* stay inside the running or last opened list, so its key, capo and arrows apply */
  const set=[playing?.set,lastSet,...sets].find(s=>s&&sets.includes(s)&&s.items.some(i=>i.song===e.id));
  if(set){const items=set.items.filter(i=>songOf(i.song));set.items=items;playing={set,i:items.findIndex(i=>i.song===e.id)};showItem()}
  else{snap();openSong(e);closeLib();openPreview()}
  return true;
}
const barSec=()=>{const bpm=parseFloat(String(S.bpm).replace(',','.')),[num,den]=S.sig.split('/').map(Number);return bpm>=20?60/(bpm*(+S.beat||1))*4/den*num:0};
function onMidi(e){
  const [status,note,velocity]=e.data;
  if((status&0xf0)!==0x90||!velocity||!lv?.host)return;
  if(note>=72){
    /* the song note and C1 sit together and may arrive in either order */
    if(songNote(note)&&srv()-lastC1<300)start(1,lastC1);
    return;
  }
  if(note===35)return stop();
  if(note===36){lastC1=srv();return start(1,lastC1)}   /* C1 sits with the music: the song starts now, devices catch up by the timestamp */
  const bar=barSec();if(!bar)return say(T('lvBpm'));
  if(note<37||!lv.doc.run)return;
  const head=$('pvBody').querySelectorAll('.frame')[note-37]?.firstElementChild;
  if(!head||head.dataset.ci===undefined)return say(T('lvNoSec'));
  for(let i=+head.dataset.ci;i<lv.tm.length;i++)if(lv.tm[i]!=null){
    /* switch at once; the section starts at the bar line before its first chord (a mark tapped up to 0.4 bar early still counts for the next bar) */
    push({at:Math.round(srv()),from:Math.floor(lv.tm[i]/bar+.4)*bar});break;
  }
}
async function ableton(){
  if(!navigator.requestMIDIAccess)return say(T('lvNoMidi'));
  try{
    const access=await navigator.requestMIDIAccess();
    const connect=()=>{
      const all=[...access.inputs.values()],ports=all.filter(p=>/cues|loopmidi/i.test(p.name));
      ports.forEach(p=>p.onmidimessage=onMidi);midi=ports.length?access:null;drawBar();return ports.length;
    };
    if(!connect())return say(T('lvNoPort'));
    access.onstatechange=e=>{if(e.port.type==='input'&&e.port.state==='connected'&&!e.port.onmidimessage)connect()};
    say(T('lvMidiOk'));
  }catch(e){say(T('lvNoMidi'))}
}
function loop(){
  cancelAnimationFrame(liveRaf);
  const step=()=>{
    if(!lv)return;
    const now=srv();
    if(lv.next&&now>=lv.next.at){lv.cur=lv.next;lv.next=null}
    let info=lv.host?T('lvTap'):'';
    if(lv.cur){
      const s=lv.cur.from+(now-lv.cur.at)/1000,tm=lv.tm;let i=-1;
      for(let k=0;k<tm.length;k++)if(tm[k]!=null&&tm[k]<=s)i=k;
      /* the leader may be looking at another song: highlight only the running one */
      if(!lv.host||(curId===lv.songId&&!$('pv').hidden)){setNow(i);glow(i,tm,s);sing(i,tm,s)}
    }else if(lv.next)info=String(Math.ceil((lv.next.at-now)/1000));
    const box=document.getElementById('lvInfo');if(box&&box.textContent!==info)box.textContent=info;
    liveRaf=requestAnimationFrame(step);
  };
  step();
}
function leave(){
  if(!lv)return;
  if(lv.host)F.fs.deleteDoc(liveRef(lv.code)).catch(()=>{});else if(lv.off)lv.off();
  cancelAnimationFrame(liveRaf);setNow(-1);singClear();lv=null;binding=false;joining=false;$('pv').classList.remove('live','guest','wait');drawBar();
}
/* the leader taps a section header: everyone jumps there in one second */
$('pvBody').addEventListener('click',e=>{
  const h=e.target.closest('.sec.seek');if(!h||!lv?.host||!lv.doc.run)return;
  e.stopPropagation();
  for(let i=+h.dataset.ci;i<lv.tm.length;i++)if(lv.tm[i]!=null){push({at:Math.round(srv()+1000),from:Math.max(0,lv.tm[i]-.05)});break}
},true);
new MutationObserver(()=>{if($('pv').hidden&&!lv?.host){leave();joining=false;drawBar()}}).observe($('pv'),{attributes:true,attributeFilter:['hidden']});
$('lang').addEventListener('change',drawBar);drawBar();

if(window.cloudSdk)window.cloudTest={loadFb,onUser,reconcile,sendTo,cloudIds:()=>[...cloudIds]};   /* test hook (tests/cloud.js) */
/* if the user was signed in, wake Firebase quietly so the “new songs” dot can appear */
if(load('signed',false)&&online())setTimeout(()=>loadFb().catch(()=>{}),1500);
})();
