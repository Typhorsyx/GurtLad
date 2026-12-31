// Cloud tests: the real cloud.js runs in jsdom on top of the real app, with an in-memory fake of Firebase (no network, no account).
// The Firestore rules are not checked here (they need the Firebase emulator); only what the app writes and deletes.
const { loadApp } = require('./harness.js');
let bad = 0, n = 0;
const ok = (c, m, extra) => { n++; console.log((c ? 'OK   ' : 'FAIL ') + m + (!c && extra !== undefined ? '\n       got: ' + JSON.stringify(extra) : '')); if (!c) bad++; };
const sleep = ms => new Promise(r => setTimeout(r, ms));
const DAY = 864e5;

// ---------- fake Firebase SDK (the parts cloud.js uses) ----------
function makeSdk(clock) {
  const data = new Map(), listeners = new Set(), SERVER = { server: true }, batches = [];
  const ref = path => ({ path, id: path.split('/').pop() }), col = path => ({ col: true, path });
  const conv = v => { const o = {}; for (const k in v) { const x = v[k]; o[k] = Object.prototype.toString.call(x) === '[object Date]' ? { toMillis: () => x.getTime() } : x === SERVER ? { toMillis: () => clock.server() } : x; } return o; };
  const snapDoc = path => ({ id: path.split('/').pop(), ref: ref(path), exists: () => data.has(path), data: () => data.get(path) });
  const list = q => [...data.keys()].filter(k => k.startsWith(q.path + '/') && !k.slice(q.path.length + 1).includes('/')).map(snapDoc).filter(d => (q.w || []).every(c => c.op === 'array-contains' ? d.data()[c.f].includes(c.v) : d.data()[c.f] === c.v));
  const notify = () => listeners.forEach(f => Promise.resolve().then(f));
  let ids = 0;
  const fs = {
    getFirestore: () => ({}), serverTimestamp: () => SERVER, where: (f, op, v) => ({ f, op, v }),
    collection: (db, ...p) => col(p.join('/')), query: (c, ...w) => ({ col: true, path: c.path, w }),
    doc: (a, ...p) => a && a.col ? ref(a.path + '/auto' + (++ids)) : ref(p.join('/')),
    getDoc: async r => snapDoc(r.path), getDocs: async q => ({ docs: list(q) }),
    setDoc: async (r, v) => { data.set(r.path, conv(v)); notify(); },
    deleteDoc: async r => { data.delete(r.path); notify(); },
    writeBatch: () => { const ops = []; const del = []; return { delete: r => del.push(r.path), set: (r, v) => ops.push([r, v]), commit: async () => { batches.push(ops.map(([r, v]) => [r.path, conv(v)])); del.forEach(p => data.delete(p)); ops.forEach(([r, v]) => data.set(r.path, conv(v))); notify(); } }; },
    onSnapshot: (t, cb) => {
      const fire = () => { if (!listeners.has(fire)) return; cb(t.col ? { docs: list(t) } : { exists: () => data.has(t.path), data: () => data.get(t.path) }); };
      listeners.add(fire); Promise.resolve().then(fire); return () => listeners.delete(fire);
    }
  };
  const auth = { GoogleAuthProvider: function () {}, getAuth: () => ({}), getRedirectResult: async () => null, onAuthStateChanged: () => () => {}, signInWithPopup: async () => {}, signInWithRedirect: async () => {}, signOut: async () => {} };
  return { app: { initializeApp: () => ({}) }, auth, fs, data, batches };
}
const song = (text, updated) => ({ data: JSON.stringify({ text, notes: { title: '', author: '', bpm: '82', sig: '4/4', beat: '1', params: [] }, key: [0, 0], sync: {} }), updated, deleted: false });
const ts = ms => ({ toMillis: () => ms });

// mode: 'ok' = the server Date header is right, 'behind' = server is 5 days behind this device, 'fail' = the probe fails
async function boot({ mode = 'ok', seed, local } = {}) {
  const clock = { server: () => Date.now() + (mode === 'behind' ? -5 * DAY : 0) }, sdk = makeSdk(clock);
  const a = loadApp({ scripts: ['translate.js', 'app.js', 'cloud.js', 'ai-import.js'], before: w => {
    w.cloudSdk = sdk;
    w.fetch = async url => { if (mode === 'fail') throw new Error('offline'); return { ok: false, headers: { get: h => (/date/i.test(h) ? new Date(clock.server()).toUTCString() : null) } }; };
  } });
  if (local) local(a);
  if (seed) seed(sdk, a);
  await a.run('cloudTest.loadFb()');
  await a.w.cloudTest.onUser({ uid: 'u1', displayName: 'Tester' });
  await sleep(80);
  return { a, sdk };
}
const lib = a => JSON.parse(a.run('JSON.stringify(lib.map(e=>({id:e.id,text:e.text,updated:e.updated})))'));
const remoteSong = (sdk, id) => sdk.data.get('users/u1/songs/' + id);
const finish = (...rs) => rs.forEach(r => r.a.close());

(async () => {
  // 0. live together: the leader publishes, the follower follows the same timeline
  {
    const h = await boot({ local: a => a.run("t.value='[Verse]\\n[C]one [G]two';record();snap()") });
    const q = a => a.w.document;
    h.a.run("SY.times=[0,0.5];SY.snap=false;openPreview()");
    q(h.a).getElementById('lvOpen').click(); q(h.a).getElementById('lvLead').click(); await sleep(150);
    const code = q(h.a).getElementById('lvShow')?.textContent;
    q(h.a).getElementById('lvStart')?.click(); await sleep(50);
    const d = h.sdk.data.get('live/' + code);
    ok(d && d.run && d.owner === 'u1' && d.at > Date.now() + 2000, 'live: Start publishes a timeline a few seconds ahead', d);
    const g = await boot({ seed: sdk => sdk.data.set('live/' + code, { ...d, at: Date.now() - 700 }) });
    g.a.run("t.value='my own song';openPreview()");
    q(g.a).getElementById('lvOpen').click(); q(g.a).getElementById('lvCode').value = code; q(g.a).getElementById('lvJoin').click(); await sleep(200);
    ok(q(g.a).querySelector('#pvBody .sg b.now')?.textContent === 'G' && g.a.run('t.value') === 'my own song', 'live: a late follower lands on the current chord, own song untouched');
    const gEl = id => q(g.a).getElementById(id), shown = () => [...q(g.a).querySelectorAll('#pvBody .sg b')].map(b => b.textContent).filter(Boolean).join(' ');
    gEl('pvCapo').value = '2'; gEl('pvCapo').onchange(); await sleep(60);
    ok(/^(Bb|A♯|A#) F$/.test(shown()) && g.a.run('t.value') === 'my own song', 'live: a follower sets an own capo, only their view changes', shown());
    gEl('pvChords').click(); ok(/(Bb|A♯|A#)/.test(gEl('chBody').textContent), 'live: chord diagrams show the leader song', g.a.problems); gEl('chClose').click();
    gEl('pvCapo').value = '0'; gEl('pvCapo').onchange(); await sleep(60);
    gEl('pvSecBtn').click(); await sleep(30);
    ok(!gEl('secChords').hidden && [...gEl('secChords').querySelectorAll('span')].map(x => x.textContent).join(' ') === 'C G' && gEl('secChords').querySelector('span.cur')?.textContent === 'G', 'section chords: shows the current section and chord', gEl('secChords').textContent);
    gEl('pvSecBtn').click(); ok(gEl('secChords').hidden, 'section chords: can be turned off');
    const port = { name: 'CUES' };
    h.a.w.navigator.requestMIDIAccess = async () => ({ inputs: new Map([['1', port]]) });
    q(h.a).getElementById('lvMidi').click(); await sleep(30);
    const send = async note => { port.onmidimessage({ data: [0x90, note, 100] }); await sleep(30); return h.sdk.data.get('live/' + code); };
    h.a.run("S.bpm='120';S.sig='4/4';S.beat='1'");
    let m = await send(35);
    ok(!m.run, 'ableton: B0 stops');
    m = await send(36);
    ok(m.run && m.from === 0 && Math.abs(m.at - Date.now()) < 500, 'ableton: C1 starts at once', m);
    m = await send(37);
    ok(m.from === 0 && m.run, 'ableton: C#1 jumps to the first section', m);
    ok(Math.abs(m.at - Date.now()) < 500, 'ableton: a section note switches at once', m);
    h.a.run("t.value='[Verse]\\n[C]one [G]two';record();snap()");
    q(h.a).getElementById('lvBind').click(); await send(72);
    const first = h.a.run('curId');
    h.a.run("closePreview();const e=newEntry();e.text='[Verse]\\n[D]other';e.notes.title='Other';e.sync={times:[0]};lib.push(e);openSong(e);openPreview();snap()");
    q(h.a).getElementById('lvBind').click(); await send(73);
    h.a.run('closePreview()'); await sleep(20);
    ok(h.sdk.data.has('live/' + code), 'set: the leader session survives closing the preview');
    await send(36); m = await send(72);
    ok(h.a.run('curId') === first && m.run && m.song.includes('one'), 'set: a song note after C1 opens and starts that song', m);
    await send(73); m = await send(36);
    ok(h.a.run('curId') !== first && m.song.includes('other'), 'set: a song note before C1 works too', m);
    q(h.a).getElementById('lvExit').click(); await sleep(20);
    ok(!h.sdk.data.has('live/' + code), 'live: Exit ends the session');
    q(g.a).getElementById('pvClose').click(); await sleep(20);
    finish(h, g);
  }
  // 1. first sign-in: the profile is created in one batch, the local song goes up
  {
    const r = await boot({ local: a => a.run("t.value='[C] local song';record();snap()") });
    const id = r.a.run('curId'), prof = r.sdk.data.get('users/u1'), rs = remoteSong(r.sdk, id);
    ok(prof && /^[A-HJ-NP-Z2-9]{8}$/.test(prof.code) && r.sdk.data.get('codes/' + prof.code)?.uid === 'u1', 'sign-in: profile and ID code are created');
    ok(r.sdk.batches.some(b => b.some(([p]) => p === 'users/u1') && b.some(([p]) => p.startsWith('codes/'))), 'sign-in: profile and code are written in one batch (the rules need that)');
    ok(rs && !rs.deleted && JSON.parse(rs.data).text === '[C] local song', 'sign-in: the local song is uploaded');
    ok(!r.sdk.data.has('users/u1/songs/' + lib(r.a).find(e => e.id !== id)?.id), 'sign-in: an empty song is not uploaded');
    finish(r);
  }
  // 2. a song that exists only in the cloud appears here
  {
    const r = await boot({ seed: sdk => sdk.data.set('users/u1/songs/cloud1', song('[G] from the cloud', Date.now())) });
    ok(lib(r.a).some(e => e.id === 'cloud1' && e.text === '[G] from the cloud'), 'sync: a cloud-only song is added to the library');
    finish(r);
  }
  // 3. newer in the cloud wins, newer here wins
  {
    let id;
    const r = await boot({ local: a => { a.run("t.value='old local';record();snap()"); id = a.run('curId'); }, seed: (sdk, a) => sdk.data.set('users/u1/songs/' + id, song('NEWER CLOUD', Date.now() + 5000)) });
    ok(r.a.run('t.value') === 'NEWER CLOUD' && lib(r.a).find(e => e.id === id).text === 'NEWER CLOUD', 'sync: a newer cloud version replaces the local one (and the open editor)');
    finish(r);
    let id2;
    const q = await boot({ local: a => { a.run("t.value='NEWER LOCAL';record();snap()"); id2 = a.run('curId'); }, seed: sdk => sdk.data.set('users/u1/songs/' + id2, song('older cloud', 1000)) });
    ok(JSON.parse(remoteSong(q.sdk, id2).data).text === 'NEWER LOCAL' && q.a.run('t.value') === 'NEWER LOCAL', 'sync: a newer local version is uploaded, the local text stays');
    finish(q);
  }
  // 4. deletions
  {
    let other;
    const r = await boot({ local: a => { a.run("t.value='keep me';record();snap()"); a.run("lib.push({...newEntry(),text:'delete me',notes:{...fresh(),title:'Del'}});store('songs',lib)"); other = a.run("lib[lib.length-1].id"); },
      seed: (sdk, a) => sdk.data.set('users/u1/songs/' + a.run("lib[lib.length-1].id"), { data: '', updated: Date.now() + 5000, deleted: true }) });
    ok(!lib(r.a).some(e => e.id === other), 'sync: a newer deletion in the cloud removes the song here');
    finish(r);
    let id;
    const q = await boot({ local: a => { a.run("t.value='first';record();snap()"); a.run("lib.push({...newEntry(),text:'second',notes:{...fresh(),title:'Two'}});store('songs',lib)"); id = a.run("lib[lib.length-1].id"); } });
    ok(q.a.w.cloudTest.cloudIds().includes(id) && !remoteSong(q.sdk, id).deleted, 'sync: both songs are in the cloud after sign-in');
    q.a.run("deleteSong(songOf(" + JSON.stringify(id) + "))"); await q.a.w.cloudTest.reconcile(); await sleep(30);
    ok(remoteSong(q.sdk, id).deleted === true, 'sync: a song deleted here gets a deletion mark in the cloud');
    finish(q);
    let id3;
    const s = await boot({ local: a => { a.run("t.value='first';record();snap()"); a.run("lib.push({...newEntry(),text:'restore me',notes:{...fresh(),title:'Three'}});store('songs',lib)"); id3 = a.run("lib[lib.length-1].id"); },
      seed: (sdk, a) => sdk.data.set('users/u1/songs/' + a.run("lib[lib.length-1].id"), { data: '', updated: 1000, deleted: true }) });
    ok(lib(s.a).some(e => e.id === id3) && remoteSong(s.sdk, id3).deleted === false, 'sync: a local edit newer than an old deletion mark brings the song back');
    finish(s);
  }
  // profile: nickname is unique and the old one is released; another account does not get our songs
  {
    const r = await boot({ local: a => a.run("t.value='mine only';record();snap()") }), d = r.a.w.document;
    const save = async nick => { d.getElementById('libBtn').click(); [...d.querySelectorAll('#ioRow button')].find(b => b.textContent.startsWith('Friends')).click(); await sleep(30); d.getElementById('pfEdit').click(); d.getElementById('pfNick').value = nick; d.getElementById('pfSave').click(); await sleep(40); };
    await save('@First_1');
    ok(r.sdk.data.get('usernames/first_1')?.uid === 'u1' && r.sdk.data.get('users/u1').nick === 'first_1', 'profile: nickname is saved');
    await save('second');
    ok(r.sdk.data.has('usernames/second') && !r.sdk.data.has('usernames/first_1'), 'profile: the old nickname is released');
    r.sdk.data.set('usernames/busy', { uid: 'u9' }); await save('busy');
    ok(r.sdk.data.get('users/u1').nick === 'second', 'profile: a taken nickname is refused');
    await r.a.w.cloudTest.onUser(null); await r.a.w.cloudTest.onUser({ uid: 'u2', displayName: 'Other' }); await sleep(80);
    ok(![...r.sdk.data].some(([p, v]) => p.startsWith('users/u2/songs/') && v.data.includes('mine only')), 'accounts: songs of one account do not go to another');
    await r.a.w.cloudTest.onUser(null); await r.a.w.cloudTest.onUser({ uid: 'u1', displayName: 'Tester' }); await sleep(80);
    ok(lib(r.a).some(e => e.text === 'mine only'), 'accounts: the songs come back with their owner');
    finish(r);
  }

  // friends: request by nickname, mutual after accept; old one-sided list becomes requests
  {
    const r = await boot({ seed: s => { s.data.set('usernames/bob', { uid: 'u2' }); s.data.set('profiles/u2', { name: 'Bob', nick: 'bob' }); s.data.set('users/u1/friends/AAAAAAAA', { uid: 'u3', name: 'Old' }); } }), d = r.a.w.document;
    ok(r.sdk.data.has('friendRequests/u1_u3') && !r.sdk.data.has('users/u1/friends/AAAAAAAA'), 'friends: the old list turns into a request');
    const open = async () => { d.getElementById('libBtn').click(); [...d.querySelectorAll('#ioRow button')].find(b => b.textContent.startsWith('Friends')).click(); await sleep(40); };
    await open(); d.getElementById('fbAddInput').value = '@Bob'; d.getElementById('fbAdd').click(); await sleep(60);
    ok(r.sdk.data.has('friendRequests/u1_u2') && !r.sdk.data.has('friendships/u1_u2'), 'friends: adding by nickname only sends a request');
    r.sdk.data.delete('friendRequests/u1_u2');
    await r.sdk.fs.setDoc({ path: 'friendRequests/u2_u1' }, { from: 'u2', to: 'u1' }); await sleep(60);
    d.querySelector('.frAccept').click(); await sleep(80);
    ok(r.sdk.data.has('friendships/u1_u2') && !r.sdk.data.has('friendRequests/u2_u1') && d.querySelector('.fbFriend').textContent.includes('@bob'), 'friends: accept makes a mutual friendship');
    finish(r);
  }

  // a friend's songs: the invitation is deleted only after the songs are saved
  {
    const payload = JSON.stringify({ app: 'song-editor', v: 1, songs: [{ text: '[C] gift', notes: { title: 'Gift', params: [] }, key: [0, 0] }] });
    const invite = (id, p) => sdk => sdk.data.set('shares/' + id, { from: 'u2', fromName: 'Bob', to: 'u1', title: 'Gift', count: 1, payload: p, createdAt: ts(1), expireAt: ts(Date.now() + 10 * DAY) });
    const accept = async r => { const d = r.a.w.document; d.getElementById('libBtn').click(); [...d.querySelectorAll('#ioRow button')].find(b => b.textContent.startsWith('Friends')).click(); await sleep(40); d.querySelector('.fbAccept').click(); await sleep(60); };
    const r = await boot({ seed: invite('full', payload) }), P = r.a.w.Storage.prototype, set = P.setItem;
    P.setItem = function (k, v) { if (k === 'song:songs') throw new Error('quota'); return set.call(this, k, v); };
    await accept(r);
    ok(r.sdk.data.has('shares/full') && !lib(r.a).some(e => e.text === '[C] gift'), 'accept: storage is full → the invitation stays');
    P.setItem = set; await accept(r);
    ok(!r.sdk.data.has('shares/full') && lib(r.a).some(e => e.text === '[C] gift'), 'accept: saved → the invitation is deleted');
    finish(r);
    const q = await boot({ seed: invite('junk', JSON.stringify({ app: 'song-editor', v: 1, songs: [{}, null] })) });
    await accept(q);
    ok(q.sdk.data.has('shares/junk'), 'accept: every song rejected → the invitation stays');
    finish(q);
  }

  // avatar and role are saved, published for friends, and the bass role turns the bass view on
  {
    const r = await boot(), d = r.a.w.document;
    d.getElementById('libBtn').click(); [...d.querySelectorAll('#ioRow button')].find(b => b.textContent.startsWith('Friends')).click(); await sleep(40);
    d.getElementById('pfEdit').click(); d.getElementById('pfRole').value = 'bass'; d.getElementById('pfSave').click(); await sleep(60);
    ok(r.sdk.data.get('profiles/u1').role === 'bass' && r.sdk.data.get('users/u1').role === 'bass' && r.a.run('cfg.bass') === true, 'profile: role is saved, published and turns the bass view on');
    finish(r);
  }

  // teams: create, add a friend, share a setlist, download it, join Live without a code
  {
    const r = await boot({ local: a => a.run("t.value='[C]team song';record();snap();sets.push({id:'s1',name:'Sunday',items:[{song:curId,view:0,capo:0}]});saveSets()"),
      seed: s => { s.data.set('friendships/u1_u2', { users: ['u1', 'u2'] }); s.data.set('profiles/u2', { name: 'Bob' }); } }), d = r.a.w.document;
    r.a.w.prompt = () => 'Band'; r.a.w.confirm = () => true;
    d.getElementById('libBtn').click(); [...d.querySelectorAll('#ioRow button')].find(b => b.textContent.startsWith('Friends')).click(); await sleep(40);
    d.getElementById('tmNew').click(); await sleep(60); d.querySelector('.tmOpen').click(); await sleep(60);
    d.getElementById('tmAdd').click(); await sleep(60);
    const [path, team] = [...r.sdk.data].find(([p]) => /^teams\/[^/]+$/.test(p));
    ok(team.members.join() === 'u1,u2', 'teams: a friend is added');
    d.getElementById('tmShare').click(); await sleep(60);
    ok(r.sdk.data.has(path + '/sets/s1'), 'teams: the setlist is shared with its songs');
    r.a.run("sets=[];saveSets()"); d.getElementById('tmGet').click(); await sleep(40);
    ok(r.a.run("sets.length===1&&sets[0].name==='Sunday'"), 'teams: a member downloads the setlist');
    finish(r);
  }

  // 5. expired shares are deleted by the app, by SERVER time
  const share = (id, expireAt) => (sdk, a) => sdk.data.set('shares/' + id, { from: 'u2', fromName: 'Bob', to: 'u1', title: 'Old', count: 1, payload: '{}', createdAt: ts(1), expireAt: ts(expireAt) });
  {
    const r = await boot({ mode: 'ok', seed: share('exp', Date.now() - DAY) });
    ok(!r.sdk.data.has('shares/exp'), 'shares: an expired share is deleted (device clock is right)');
    finish(r);
    const f = await boot({ mode: 'ok', seed: (sdk, a) => { share('fresh', Date.now() + 10 * DAY)(sdk, a); } });
    ok(f.sdk.data.has('shares/fresh'), 'shares: a share that has not expired is kept');
    finish(f);
    const b = await boot({ mode: 'behind', seed: share('ahead', Date.now() - DAY) });
    ok(b.sdk.data.has('shares/ahead'), 'shares: device clock 5 days ahead of the server does NOT delete a share that is still alive');
    finish(b);
    const x = await boot({ mode: 'fail', seed: share('nosrv', Date.now() - DAY) });
    ok(x.sdk.data.has('shares/nosrv'), 'shares: server time unknown (no connection to the probe) → nothing is deleted');
    finish(x);
  }
  // 6. sending: expireAt follows the server clock, so a device clock that runs ahead cannot be rejected by the rules (max 31 days)
  {
    const r = await boot({ mode: 'behind', local: a => { a.run("t.value='[C] share me';record();snap()"); } });
    const id = r.a.run('curId');
    await r.a.w.eval("cloudTest.sendTo({uid:'u2',name:'Bob',code:'ABCDEFGH'},new Set([" + JSON.stringify(id) + "]))");
    const batch = r.sdk.batches.find(b => b.some(([p]) => p.startsWith('shares/'))), sh = batch && batch.find(([p]) => p.startsWith('shares/'))[1];
    const serverNow = Date.now() - 5 * DAY, exp = sh && sh.expireAt.toMillis();
    ok(sh && Math.abs(exp - (serverNow + 30 * DAY)) < 10000 && exp - serverNow <= 31 * DAY, 'send: expireAt = server time + 30 days, below the 31-day limit of the rules even with a device clock that is 5 days ahead');
    ok(batch.some(([p]) => p === 'users/u1/meta/shareRate'), 'send: the "last sent" marker is written in the same batch (rate limit)');
    finish(r);
  }
  // 7. Android app: sign-in goes through the native account picker, not a popup
  {
    const calls = [];
    const clock = { server: () => Date.now() }, sdk = makeSdk(clock);
    sdk.auth.initializeAuth = () => ({}); sdk.auth.signInWithPopup = async () => { calls.push('popup'); };
    sdk.auth.GoogleAuthProvider.credential = t => 'cred:' + t;
    sdk.auth.signInWithCredential = async (A, c) => { calls.push(c); };
    const a = loadApp({ scripts: ['translate.js', 'app.js', 'cloud.js'], before: w => {
      w.cloudSdk = sdk;
      w.Capacitor = { isNativePlatform: () => true, Plugins: {
        FirebaseAuthentication: { signInWithGoogle: async () => ({ credential: { idToken: 'tok' } }), signOut: async () => {} },
        CapacitorHttp: { request: async () => ({ headers: { Date: new Date().toUTCString() } }) } } };
    } });
    await a.run('cloudTest.loadFb()'); await a.run('cloudTest.signIn()');
    ok(calls.join() === 'cred:tok', 'android: native Google token is passed to Firebase, no popup', calls);
    a.close();
  }
  console.log(bad ? '\n' + bad + ' of ' + n + ' cloud check(s) FAILED' : '\nAll ' + n + ' cloud checks passed');
  process.exit(bad ? 1 : 0);
})().catch(e => { console.error(e); process.exit(1); });
