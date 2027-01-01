(function(){
if(window.claude)return; /* inside the Claude preview Firebase is blocked: sharing exists only in the installed app */
const CONFIG={apiKey:"AIzaSyCpnKxyFf8p7i1k25vVC9CfM4fboirD75E",authDomain:"song-editor-d40e8.firebaseapp.com",projectId:"song-editor-d40e8",storageBucket:"song-editor-d40e8.firebasestorage.app",messagingSenderId:"295716848259",appId:"1:295716848259:web:b1b36c8274a18082fe11b6"};
Object.assign(D,{
  fbFriends:['Friends','Друзі'],
  fbInfo:['Sign in with Google to get your ID and exchange songs with friends. Others see only your name and ID.','Увійдіть через Google, щоб отримати свій ID і обмінюватися піснями з друзями. Інші бачать лише ваше ім’я та ID.'],
  fbSignIn:['Sign in with Google','Увійти через Google'],
  fbBrowser:['Continue in the browser','Продовжіть у браузері'],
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
Object.assign(D,{
  pfEdit:['Edit profile','Редагувати профіль'],pfPick:['Choose a nickname','Оберіть нік'],pfName:['Name','Ім’я'],pfNick:['Nickname','Нік'],
  pfHint:['Nickname: 3–20 characters, a-z, 0-9 and _','Нік: 3–20 символів, a-z, 0-9 та _'],pfSave:['Save','Зберегти'],pfSaved:['Profile saved','Профіль збережено'],
  pfNoName:['Type your name','Впишіть ім’я'],pfTaken:['This nickname is taken','Цей нік зайнятий'],
  pfNoRoom:['Not enough storage to switch accounts. Sync is off: export songs and free some space.','Замало місця для зміни акаунта. Синхронізацію вимкнено: експортуйте пісні та звільніть місце.']
});
Object.assign(D,{
  fbInfo:['Sign in with Google to add friends by nickname and exchange songs.','Увійдіть через Google, щоб додавати друзів за ніком і обмінюватися піснями.'],
  frNick:["Friend's nickname",'Нік друга'],frReq:['Friend requests','Заявки в друзі'],frOut:['Waiting for answer','Чекають відповіді'],frSent:['Request sent','Заявку надіслано'],
  frNoUser:['No user with this nickname','Користувача з таким ніком немає'],frOwn:['That is your own nickname','Це ваш власний нік'],frHas:['Already your friend','Вже у друзях'],
  frCancel:['Cancel','Скасувати'],frDel:['Remove from friends?','Видалити з друзів?'],frLink:['Copy invite link','Копіювати запрошення']
});
Object.assign(D,{
  pfPhoto:['Choose photo','Обрати фото'],pfGoogle:['Google photo','Фото з Google'],pfNoPhoto:['Remove photo','Прибрати фото'],pfBadPhoto:['Cannot read this image','Не вдалося прочитати фото'],
  pfRole:['Role','Роль'],r_:['Not set','Не вказано'],r_vocals:['Vocals','Вокал'],r_guitar:['Guitar','Гітара'],r_keys:['Keys','Клавіші'],r_bass:['Bass','Бас'],r_drums:['Drums','Барабани'],r_sound:['Sound','Звук'],r_leader:['Leader','Лідер']
});
const ROLES=['','vocals','guitar','keys','bass','drums','sound','leader'];
const ava=p=>p.photo?el('img',{className:'ava',src:p.photo,alt:'',referrerPolicy:'no-referrer'}):el('span',{className:'ava',textContent:String(p.name||'?').charAt(0).toUpperCase()});
const about=p=>[p.nick?'@'+p.nick:'',p.role?T('r_'+p.role):''].filter(Boolean).join(' · ');
/* center square, 128 px JPEG: small enough to live inside the profile document (no paid file storage) */
async function shrink(file){
  const img=await createImageBitmap(file),side=Math.min(img.width,img.height),c=el('canvas',{width:128,height:128}),g=c.getContext('2d');
  g.fillStyle='#fff';g.fillRect(0,0,128,128);g.drawImage(img,(img.width-side)/2,(img.height-side)/2,side,side,0,0,128,128);
  return c.toDataURL('image/jpeg',.8);
}
/* bass players get the bass view; applied only when the role changes, so the switch in the preview still works */
function applyRole(){
  const role=profile.role||'',was=load('role','');if(role===was)return;
  store('role',role);
  if(role==='bass'||was==='bass'){cfg.bass=role==='bass';store('cfg',cfg);markBass()}
}
const mk=(text,onclick,className='',id='')=>{const b=el('button',{textContent:text,onclick,className});if(id)b.id=id;return b};
const ALPHA='ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const makeCode=()=>{const b=new Uint8Array(8);crypto.getRandomValues(b);return [...b].map(x=>ALPHA[x%32]).join('')};
const pretty=c=>c.slice(0,4)+'-'+c.slice(4);
const online=()=>navigator.onLine!==false;
/* Android app: Google blocks its sign-in page inside a WebView, so the native account picker is used (Capacitor plugin) */
const native=()=>!!window.Capacitor?.isNativePlatform?.();
const nativeAuth=()=>window.Capacitor.Plugins.FirebaseAuthentication;
/* Windows exe: sign-in goes through the system browser (main.js + preload.js) */
const desktop=()=>window.songDesktop;
const WEB_APP='https://typhorsyx.github.io/Song-editor/';
let teams=[],incoming=[],outgoing=[],offFr=[];const people=new Map();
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
    // inside the APK the local server is the device itself: ask the web app's host through the native HTTP client (no CORS)
    const t0=Date.now(),date=desktop()?await desktop().serverDate():native()
      ?await window.Capacitor.Plugins.CapacitorHttp.request({method:'HEAD',url:WEB_APP+'clock-probe?'+t0,connectTimeout:4000,readTimeout:4000}).then(r=>r.headers.Date||r.headers.date)
      :await fetch('clock-probe?'+t0,{method:'HEAD',cache:'no-store',signal:ac.signal}).then(r=>r.headers.get('Date'));
    const t1=Date.now(),d=Date.parse(date||'');
    if(Number.isFinite(d))skew=d-Math.round((t0+t1)/2);
  }catch(e){}finally{clearTimeout(to)}
}
/* the same error message is shown at most once a minute (sync retries must not spam the screen) */
const sayErr=(()=>{let last='',at=0;return m=>{if(m===last&&Date.now()-at<60000)return;last=m;at=Date.now();say(m)}})();

document.head.append(el('style',{textContent:'.ava{width:44px;height:44px;flex:none;border-radius:50%;object-fit:cover;display:inline-flex;align-items:center;justify-content:center;background:var(--panel);border:1px solid var(--line);font-weight:700;vertical-align:middle;margin-right:8px}.dot{position:relative}.dot::after{content:"";position:absolute;top:6px;right:6px;width:10px;height:10px;border-radius:50%;background:var(--dot);box-shadow:0 0 0 2px var(--bg)}.idBox{margin:6px 0;padding:12px;text-align:center;font:700 26px/1 "JetBrains Mono",monospace;letter-spacing:3px;background:var(--panel);border:1px solid var(--line);border-radius:16px;user-select:all}#ioBox .row>input{flex:1;min-width:0;width:0;margin-top:0}'}));
const friendsBtn=el('button',{textContent:T('fbFriends'),onclick:showFriends});
friendsBtn.id='frBtn';$('ioRow').append(friendsBtn);
const baseIo=io;io=function(v){baseIo(v);$('ioBox').dataset.view=v||''};
$('libBtn').addEventListener('click',()=>badge());

async function loadFb(){
  if(F)return F;
  const {app,auth,fs}=await (window.cloudSdk||import('./firebase-sdk.js'));   // the SDK is bundled locally (npm run build:sdk), not loaded from gstatic; window.cloudSdk is only set by tests/cloud.js
  const a=app.initializeApp(CONFIG);
  // getAuth() also prepares popup/redirect sign-in, which does not work in the WebView
  F={auth,fs,A:native()||desktop()?auth.initializeAuth(a,{persistence:auth.indexedDBLocalPersistence}):auth.getAuth(a),db:fs.getFirestore(a)};
  clockReady=syncClock();
  if(!native()&&!desktop())auth.getRedirectResult(F.A).catch(()=>{});
  auth.onAuthStateChanged(F.A,onUser);
  return F;
}
async function onUser(user){
  authReady=true;me=user||null;store('signed',!!user);
  if(!user){stopSync();stopInbox();profile=null;friends=[];inbox=[];incoming=[];outgoing=[];teams=[];people.clear();badge();drawFriends();return}
  try{await clockReady;await ensureProfile(user);applyRole();await publish();await migrateFriends()}catch(e){fbError=e}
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
/* profiles/{uid} is what other people see; friendships/{a_b} is one record shared by both friends */
const publicDoc=p=>Object.fromEntries(['name','nick','photo','role'].filter(k=>p[k]).map(k=>[k,p[k]]));
const publish=()=>F.fs.setDoc(F.fs.doc(F.db,'profiles',me.uid),publicDoc(profile));
const pair=(a,b)=>a<b?a+'_'+b:b+'_'+a;
const mine=(name,field,op)=>F.fs.query(F.fs.collection(F.db,name),F.fs.where(field,op||'==',me.uid));
async function person(uid){
  if(!people.has(uid)){try{const d=await F.fs.getDoc(F.fs.doc(F.db,'profiles',uid));if(d.exists())people.set(uid,d.data())}catch(e){}}
  return {uid,name:'…',...people.get(uid)};
}
async function request(uid){
  const {fs,db}=F;
  if(friends.some(f=>f.uid===uid))return;
  if(incoming.some(r=>r.uid===uid))return acceptFriend(uid);   /* they asked first */
  if(outgoing.some(r=>r.uid===uid))return;
  await fs.setDoc(fs.doc(db,'friendRequests',me.uid+'_'+uid),{from:me.uid,to:uid,createdAt:fs.serverTimestamp()});
}
async function acceptFriend(uid){
  const {fs,db}=F,b=fs.writeBatch(db);
  b.set(fs.doc(db,'friendships',pair(me.uid,uid)),{users:[me.uid,uid].sort()});
  b.delete(fs.doc(db,'friendRequests',uid+'_'+me.uid));
  await b.commit();
}
/* once: the old one-sided list (added by ID) becomes requests */
async function migrateFriends(){
  const {fs,db}=F,old=await fs.getDocs(fs.collection(db,'users',me.uid,'friends'));
  if(!old.docs.length)return;
  incoming=(await fs.getDocs(mine('friendRequests','to'))).docs.map(d=>({uid:d.data().from}));
  friends=(await fs.getDocs(mine('friendships','users','array-contains'))).docs.map(d=>({uid:d.data().users.find(u=>u!==me.uid)}));
  for(const d of old.docs){
    const f=d.data();
    try{await person(f.uid);if(!people.has(f.uid))people.set(f.uid,{name:f.name});await request(f.uid);await fs.deleteDoc(d.ref)}catch(e){}
  }
}
function listenFriends(){
  const {fs}=F;
  const watch=(q,get,set)=>offFr.push(fs.onSnapshot(q,async snap=>{
    const who=me,list=await Promise.all(snap.docs.map(d=>person(get(d.data()))));
    if(me!==who)return;
    set(list.sort((a,b)=>String(a.name).localeCompare(String(b.name))));badge();drawFriends();
  },e=>sayErr(T('fbErr')+(e.code||''))));
  watch(mine('friendRequests','to'),x=>x.from,v=>incoming=v);
  watch(mine('friendRequests','from'),x=>x.to,v=>outgoing=v);
  watch(mine('friendships','users','array-contains'),x=>x.users.find(u=>u!==me.uid),v=>friends=v);
}
function listenInbox(){
  stopInbox();const {fs,db}=F;
  listenFriends();listenTeams();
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
const stopInbox=()=>{if(unsub){unsub();unsub=null}offFr.forEach(f=>f());offFr=[]};
function badge(){const n=inbox.length+incoming.length;$('libBtn').classList.toggle('dot',n>0);friendsBtn.textContent=T('fbFriends')+(n?' ('+n+')':'')}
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
  box.append(el('div',{className:'opt'},ava(profile),el('b',{id:'pfShow',textContent:profile.name}),el('small',{textContent:about(profile)})),
    mk(T(profile.nick?'pfEdit':'pfPick'),showProfile,profile.nick?'':'on','pfEdit'),
    el('div',{className:'row'},profile.nick?mk(T('frLink'),copyLink,'','frLink'):'',mk(T('fbSignOut'),signOut,'danger','fbSignOut')));
  box.append(el('div',{className:'row'},el('small',{id:'fbSyncInfo',textContent:syncText()}),mk(T('fbSyncNow'),()=>{capture();reconcile()},'','fbSyncNow')));
  if(clockOff())note(T('fbClock').replace('%m',Math.round(Math.abs(skew)/60000)));
  box.append(el('h3',{textContent:T('fbInbox')}));
  if(!inbox.length)note(T('fbEmpty'));
  inbox.forEach(s=>{
    const fr=friends.find(x=>x.uid===s.from),who=fr?fr.name:String(s.fromName||'?')+' · '+T('fbNotFriend');
    box.append(el('div',{className:'songEdit'},el('b',{textContent:T('fbFrom')+who}),el('div',{textContent:String(s.title||'')+' · '+(+s.count||0)+T('fbSongs')}),
      el('div',{className:'row'},mk(T('fbAccept'),()=>accept(s),'on fbAccept'),mk(T('fbDecline'),()=>decline(s),'danger'))));
  });
  const card=(p,...btns)=>el('div',{className:'songEdit'},el('div',{},ava(p),el('b',{textContent:p.name}),el('small',{textContent:' '+about(p)})),el('div',{className:'row'},...btns));
  if(incoming.length)box.append(el('h3',{textContent:T('frReq')}),...incoming.map(p=>card(p,
    mk(T('fbAccept'),()=>act(()=>acceptFriend(p.uid)),'on frAccept'),mk(T('fbDecline'),()=>act(()=>dropRequest(p.uid,me.uid)),'danger'))));
  box.append(el('h3',{textContent:T('fbFriendsH')}));
  const input=el('input',{id:'fbAddInput',placeholder:T('frNick'),maxLength:21,autocomplete:'off',autocapitalize:'none',value:load('addNick','')});
  input.oninput=()=>store('addNick',input.value);
  input.onkeydown=e=>{if(e.key==='Enter')addFriend(input.value)};
  box.append(el('div',{className:'row'},input,mk(T('fbAdd'),()=>addFriend(input.value),'on','fbAdd')));
  friends.forEach(f=>box.append(el('div',{className:'songRow'},
    el('button',{className:'song fbFriend',onclick:()=>showSend(f)},ava(f),String(f.name),el('small',{textContent:(about(f)?about(f)+' · ':'')+T('fbSend')})),
    mk('✕',()=>{if(confirm(T('frDel')))act(()=>F.fs.deleteDoc(F.fs.doc(F.db,'friendships',pair(me.uid,f.uid))))},'danger'))));
  box.append(el('h3',{textContent:T('tmH')}),...teams.map(tm=>mk(tm.name,()=>showTeam(tm.id),'song tmOpen')),mk(T('tmNew'),createTeam,'','tmNew'));
  if(outgoing.length)box.append(el('h3',{textContent:T('frOut')}),...outgoing.map(p=>card(p,mk(T('frCancel'),()=>act(()=>dropRequest(me.uid,p.uid))))));
}
function showProfile(){
  io('profile');const box=$('ioBox'),back=()=>{io('friends');drawFriends()};
  const name=el('input',{id:'pfName',value:profile.name,maxLength:80,autocomplete:'off'});
  const nick=el('input',{id:'pfNick',value:profile.nick||'',maxLength:21,autocomplete:'off',autocapitalize:'none',spellcheck:false});
  let photo=profile.photo||'';
  const face=el('div',{className:'opt'}),draw=()=>face.replaceChildren(ava({photo,name:name.value}));
  const pick=el('input',{type:'file',accept:'image/*',hidden:true});
  pick.onchange=async()=>{try{photo=await shrink(pick.files[0]);draw()}catch(e){say(T('pfBadPhoto'))}};
  const role=el('select',{id:'pfRole'},...ROLES.map(r=>el('option',{value:r,textContent:T('r_'+r)})));role.value=profile.role||'';
  const google=String(me.photoURL||'');draw();
  box.append(ioButton('back',back),face,pick,el('div',{className:'row'},mk(T('pfPhoto'),()=>pick.click()),
    google?mk(T('pfGoogle'),()=>{photo=google;draw()},'','pfGoogle'):'',mk(T('pfNoPhoto'),()=>{photo='';draw()})),
    el('small',{textContent:T('pfRole')}),role,el('small',{textContent:T('pfName')}),name,el('small',{textContent:T('pfNick')}),nick,el('small',{textContent:T('pfHint')}),
    mk(T('pfSave'),async()=>{if(await saveProfile(name.value,nick.value,{photo,role:role.value}))back()},'on','pfSave'));
}
/* usernames/{nick} -> uid keeps nicknames unique; firestore.rules lets it change only together with the profile */
async function saveProfile(rawName,rawNick,extra){
  const name=rawName.trim().slice(0,80),nick=rawNick.trim().replace(/^@/,'').toLowerCase(),old=profile.nick;
  if(!name){say(T('pfNoName'));return false}
  if((nick||old)&&!/^[a-z0-9_]{3,20}$/.test(nick)){say(T('pfHint'));return false}
  if(!online()){say(T('fbNeedNet'));return false}
  try{
    const {fs,db}=F,b=fs.writeBatch(db),next={code:profile.code,name};
    for(const k in extra)if(extra[k])next[k]=extra[k];
    if(nick){
      next.nick=nick;
      if(nick!==old){
        const ref=fs.doc(db,'usernames',nick),s=await fs.getDoc(ref);
        if(s.exists()&&s.data().uid!==me.uid){say(T('pfTaken'));return false}
        if(!s.exists())b.set(ref,{uid:me.uid});
        if(old)b.delete(fs.doc(db,'usernames',old));
      }
    }
    b.set(fs.doc(db,'users',me.uid),next);b.set(fs.doc(db,'profiles',me.uid),publicDoc(next));b.set(fs.doc(db,'codes',profile.code),{uid:me.uid,name});
    await b.commit();profile=next;applyRole();say(T('pfSaved'));return true;
  }catch(e){say(T('fbErr')+(e.code||e.message));return false}
}
/* another account on this device: keep the previous owner's songs aside, so they never reach the new account */
function switchLibrary(){
  const prev=load('cloudOwner','');
  if(prev===me.uid)return true;
  if(prev){
    capture();
    try{localStorage.setItem('song:stash_'+prev,JSON.stringify({lib,sets,cloudIds:[...cloudIds]}))}catch(e){say(T('pfNoRoom'));return false}
    const raw=localStorage.getItem('song:stash_'+me.uid);let s=null;try{s=JSON.parse(raw)}catch(e){}
    const songs=fixList(s?.lib??[],songOk,fixSong),lists=fixList(s?.sets??[],setOk,fixSet),damaged=raw!==null&&(!isObj(s)||songs.damaged||lists.damaged);
    if(damaged&&!keepBroken('stash_'+me.uid,raw)){say(T('pfNoRoom'));return false}
    lib=songs.list.length?songs.list:[newEntry()];sets=lists.list;playing=null;lastSet=null;lastSig='';
    store('songs',lib);saveSets();setsMeta={updated:0,sig:JSON.stringify(sets)};store('setsMeta',setsMeta);pushedSets=-1;
    openSong(sorted()[0]);
    cloudIds=new Set(!damaged&&Array.isArray(s?.cloudIds)?s.cloudIds:[]);
  }else cloudIds=new Set();
  store('cloudIds',[...cloudIds]);store('cloudOwner',me.uid);return true;
}
async function signIn(){
  try{
    const {auth,A}=F;
    if(native()){
      const r=await nativeAuth().signInWithGoogle({skipNativeAuth:true});
      await auth.signInWithCredential(A,auth.GoogleAuthProvider.credential(r.credential?.idToken));
      return;
    }
    if(desktop()){
      say(T('fbBrowser'));
      const r=await desktop().signIn();
      if(r?.idToken)await auth.signInWithCredential(A,auth.GoogleAuthProvider.credential(r.idToken));
      else if(r?.error!=='cancelled')say(T('fbErr')+(r?.error||''));
      return;
    }
    const p=new auth.GoogleAuthProvider();
    try{await auth.signInWithPopup(A,p)}
    catch(e){if(e.code==='auth/popup-blocked'||e.code==='auth/operation-not-supported-in-this-environment')return auth.signInWithRedirect(A,p);throw e}
  }catch(e){if(!['auth/popup-closed-by-user','auth/cancelled-popup-request'].includes(e.code)&&!/cancell?ed/i.test(e.message||''))say(T('fbErr')+(e.code||e.message))}
}
async function signOut(){
  // also forget the account on the phone, so the next sign-in offers the choice again
  if(native())await nativeAuth().signOut().catch(()=>{});
  await F.auth.signOut(F.A);
}
const dropRequest=(from,to)=>F.fs.deleteDoc(F.fs.doc(F.db,'friendRequests',from+'_'+to));
async function act(fn){try{await fn()}catch(e){say(T('fbErr')+(e.code||e.message))}}
async function copyLink(){
  const url=(native()||desktop()?WEB_APP:location.origin+location.pathname)+'?add='+profile.nick;
  try{await navigator.clipboard.writeText(url);say(T('copied'))}catch(e){say(url)}
}
async function addFriend(raw){
  const nick=String(raw).trim().replace(/^@/,'').toLowerCase();
  if(!/^[a-z0-9_]{3,20}$/.test(nick))return say(T('pfHint'));
  if(nick===profile.nick)return say(T('frOwn'));
  await act(async()=>{
    const d=await F.fs.getDoc(F.fs.doc(F.db,'usernames',nick));
    if(!d.exists())return say(T('frNoUser'));
    const uid=d.data().uid;
    if(friends.some(f=>f.uid===uid))return say(T('frHas'));
    const theyAsked=incoming.some(r=>r.uid===uid);
    await request(uid);store('addNick','');if(!theyAsked)say(T('frSent'));drawFriends();
  });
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
  }catch(e){return say(T('badData'))}
  if(!importSongs(s.payload))return;   /* not saved: the invitation stays in the cloud, it can be accepted again */
  try{
    const {fs,db}=F;await fs.deleteDoc(fs.doc(db,'shares',s.id));
    io('friends');drawFriends();
  }catch(e){say(T('fbErr')+(e.code||e.message))}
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
  if(!switchLibrary())return;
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
    if(!joining)return bar.append(mk(T('lvBtn'),()=>{joining=true;drawBar()},'','lvOpen'),...liveTeams().map(tm=>mk(T('tmJoin')+tm.name,()=>join(tm.live),'on','tmJoin')));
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
    lv={code,host:true,doc,cur:null,next:null,off:null};$('pv').classList.add('live');au.pause();setRec(false);drawBar();loop();announce(code);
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
  if(!d.run){lv.cur=lv.next=null;setNow(-1);hlHide();singClear();if(glowEl){glowEl.classList.remove('soon');glowEl.removeAttribute('style');glowEl=null}return}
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
    const at=Math.round(srv()),from=sectionFrom(i,at,bar);
    if(from!==null)push({at,from});
    break;
  }
}
/* Where to jump for the section whose first marked chord is i. null: the song simply reached it, the clock
   started on C1 is already right (also after a 2/4 bar), so leave it alone. Otherwise it is a jump: take the
   half-bar line before the first chord, because a 2/4 bar moves all later sections by half a bar. */
function sectionFrom(i,at,bar){
  const first=lv.tm[i],c=lv.next||lv.cur;
  if(c){
    const now=c.from+(at-c.at)/1000;let prev=0;
    for(let k=0;k<i;k++)if(lv.tm[k]!=null)prev=lv.tm[k];
    if(now>Math.max(prev,first-1.5*bar)&&now<first+.6*bar)return null;
  }
  const half=bar/2;return Math.floor(first/half+.4)*half;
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
      if(!lv.host||(curId===lv.songId&&!$('pv').hidden)){setNow(i);glow(i,tm,s);sing(i,tm,s);scrollAhead(i,tm,s)}
    }else if(lv.next)info=String(Math.ceil((lv.next.at-now)/1000));
    const box=document.getElementById('lvInfo');if(box&&box.textContent!==info)box.textContent=info;
    liveRaf=requestAnimationFrame(step);
  };
  step();
}
function leave(){
  if(!lv)return;
  if(lv.host){F.fs.deleteDoc(liveRef(lv.code)).catch(()=>{});announce('')}else if(lv.off)lv.off();
  cancelAnimationFrame(liveRaf);setNow(-1);singClear();hlHide();lv=null;binding=false;joining=false;$('pv').classList.remove('live','guest','wait');drawBar();
}
/* the leader taps a section header: everyone jumps there in one second */
$('pvBody').addEventListener('click',e=>{
  const h=e.target.closest('.sec.seek');if(!h||!lv?.host||!lv.doc.run)return;
  e.stopPropagation();
  for(let i=+h.dataset.ci;i<lv.tm.length;i++)if(lv.tm[i]!=null){push({at:Math.round(srv()+1000),from:Math.max(0,lv.tm[i]-.05)});break}
},true);
new MutationObserver(()=>{if($('pv').hidden&&!lv?.host){leave();joining=false;drawBar()}}).observe($('pv'),{attributes:true,attributeFilter:['hidden']});
$('lang').addEventListener('change',drawBar);drawBar();

/* ---------- teams: teams/{id} = {owner, name, members, live, liveAt}; shared setlists in teams/{id}/sets ---------- */
Object.assign(D,{tmH:['Teams','Команди'],tmNew:['Create team','Створити команду'],tmName:['Team name','Назва команди'],tmAdd:['Add friend','Додати друга'],
  tmSets:['Team setlists','Сет-листи команди'],tmShare:['Share setlist','Поділитися сет-листом'],tmGet:['Download','Завантажити'],tmOver:['Replace your copies of these songs?','Замінити ваші копії цих пісень?'],
  tmLeave:['Leave team','Вийти з команди'],tmDel:['Delete team','Видалити команду'],tmSure:['Are you sure?','Ви впевнені?'],tmJoin:['Join: ','Приєднатися: ']});
const teamRef=id=>F.fs.doc(F.db,'teams',id),saveTeam=(tm,patch)=>{const {id,...d}={...tm,...patch};return F.fs.setDoc(teamRef(id),d)};
function listenTeams(){
  offFr.push(F.fs.onSnapshot(mine('teams','members','array-contains'),snap=>{
    teams=snap.docs.map(d=>({id:d.id,...d.data()}));drawFriends();if(!lv)drawBar();
  },e=>sayErr(T('fbErr')+(e.code||''))));
}
async function createTeam(){
  const name=String(prompt(T('tmName'))||'').trim().slice(0,60);if(!name)return;
  await act(()=>F.fs.setDoc(F.fs.doc(F.fs.collection(F.db,'teams')),{owner:me.uid,name,members:[me.uid],live:'',liveAt:0}));
}
const announce=code=>teams.filter(tm=>code||tm.live===lv?.code).forEach(tm=>saveTeam(tm,{live:code,liveAt:serverNow()}).catch(()=>{}));
function liveTeams(){return teams.filter(tm=>tm.live&&serverNow()-tm.liveAt<4*36e5)}
async function showTeam(id){
  const tm=teams.find(x=>x.id===id);if(!tm)return;
  const boss=tm.owner===me.uid,col=F.fs.collection(F.db,'teams',id,'sets');
  let shared=[],members=[];
  try{shared=(await F.fs.getDocs(col)).docs;members=await Promise.all(tm.members.map(person))}catch(e){return say(T('fbErr')+(e.code||e.message))}
  io('team');const box=$('ioBox'),back=()=>{io('friends');drawFriends()},again=fn=>act(async()=>{await fn();showTeam(id)});
  const change=patch=>again(async()=>{await saveTeam(tm,patch);Object.assign(tm,patch)});
  box.append(ioButton('back',back),el('h3',{textContent:tm.name}));
  members.forEach(p=>box.append(el('div',{className:'opt'},el('span',{},ava(p),p.name+(p.role?' · '+T('r_'+p.role):'')),
    boss&&p.uid!==me.uid?mk('✕',()=>{if(confirm(T('tmSure')))change({members:tm.members.filter(u=>u!==p.uid)})}):'')));
  const others=friends.filter(f=>!tm.members.includes(f.uid));
  if(boss&&others.length){
    const pick=el('select',{id:'tmPick'},...others.map(f=>el('option',{value:f.uid,textContent:f.name})));
    box.append(el('div',{className:'row'},pick,mk(T('tmAdd'),()=>change({members:[...tm.members,pick.value]}),'','tmAdd')));
  }
  box.append(el('h3',{textContent:T('tmSets')}));
  shared.forEach(d=>{const x=d.data();box.append(el('div',{className:'row'},el('b',{textContent:x.name}),mk(T('tmGet'),()=>getSet(x.data),'on','tmGet'),
    boss?mk('✕',()=>{if(confirm(T('tmSure')))again(()=>F.fs.deleteDoc(d.ref))}):''))});
  if(boss&&sets.length){
    const pick=el('select',{id:'tmSet'},...sets.map(x=>el('option',{value:x.id,textContent:x.name})));
    box.append(el('div',{className:'row'},pick,mk(T('tmShare'),()=>again(()=>shareSet(id,sets.find(x=>x.id===pick.value))),'','tmShare')));
  }
  box.append(mk(T(boss?'tmDel':'tmLeave'),()=>{if(!confirm(T('tmSure')))return;act(async()=>{
    if(boss){for(const d of shared)await F.fs.deleteDoc(d.ref);await F.fs.deleteDoc(teamRef(id))}
    else await saveTeam(tm,{members:tm.members.filter(u=>u!==me.uid)});
    back()})}));
}
/* the set travels with its songs; sharing it again overwrites the same record */
async function shareSet(teamId,set){
  snap();
  const songs=set.items.map(i=>songOf(i.song)).filter(Boolean).map(e=>({id:e.id,text:e.text,notes:e.notes,key:e.key,sync:{...e.sync,keys:undefined,bak:undefined}}));
  const data=JSON.stringify({set,songs});
  if(new Blob([data]).size>600000)return say(T('fbTooBig'));
  await F.fs.setDoc(F.fs.doc(F.db,'teams',teamId,'sets',set.id),{name:set.name.slice(0,120),data});
}
function getSet(json){
  try{
    const {set,songs}=JSON.parse(json);snap();
    if(songs.some(x=>songOf(x.id))&&!confirm(T('tmOver')))return;
    for(const raw of songs){
      const clean={...cleanSong(raw),updated:Date.now()},have=songOf(raw.id);
      have?Object.assign(have,clean):lib.push({...newEntry(),...clean,id:String(raw.id)});
    }
    store('songs',lib);sets=[...sets.filter(x=>x.id!==set.id),set];saveSets();
    openSong(songOf(curId));say(T('setsIn')+1);
  }catch(e){say(T('badData'))}
}

/* invite link ?add=nick: open the friends screen with the nickname filled in */
const invited=new URLSearchParams(location.search).get('add');
if(invited&&/^[a-z0-9_]{3,20}$/.test(invited)){store('addNick',invited);history.replaceState(null,'',location.pathname);setTimeout(()=>{$('libBtn').click();showFriends()},300)}
if(window.cloudSdk)window.cloudTest={loadFb,signIn,onUser,reconcile,sendTo,cloudIds:()=>[...cloudIds]};   /* test hook (tests/cloud.js) */
/* if the user was signed in, wake Firebase quietly so the “new songs” dot can appear */
if(load('signed',false)&&online())setTimeout(()=>loadFb().catch(()=>{}),1500);
})();
