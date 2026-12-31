// Gurt & Lad: Electron wrapper. The web app lives in ./app and is served from a stable origin app://song
const { app, BrowserWindow, protocol, net, shell, Menu, session, dialog, ipcMain } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');
const fs = require('fs');
const http = require('http');
const crypto = require('crypto');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const ROOT = path.join(__dirname, 'app');

// Content Security Policy for every page served from app://song.
// Scripts: only our own files (fonts and the Firebase SDK are bundled locally). Sign-in happens in the system browser, so no Google script or frame.
// Network: https only (Firebase, AI providers, translation, and the user's own OpenAI-compatible address).
const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "font-src 'self' data:",
  "img-src 'self' data: blob: https:",
  "media-src 'self' blob: data:",
  "connect-src 'self' https: wss:",
  "frame-src 'none'",
  "worker-src 'self' blob:",
  "object-src 'none'",
  "base-uri 'none'",
  "form-action 'none'"
].join('; ');

// The app needs only two things: copying text to the clipboard and MIDI (Ableton control).
// Electron asks for 'midiSysex' even when the page requests plain MIDI, so both names are listed.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write', 'midi', 'midiSysex']);

// Only https links go to the system browser.
function openExternal(url) {
  try { const u = new URL(url); if (u.protocol === 'https:') shell.openExternal(u.href); } catch (e) {}
}

/* ---------- Google sign-in ----------
   Google blocks its sign-in page inside an embedded browser, so it opens in the system browser and comes back to a one-time
   local address (OAuth for desktop apps with PKCE). app/google-desktop.json is the "Desktop app" OAuth client from Google Cloud. */
let cancelSignIn = null;

function desktopClient() {
  try {
    const c = JSON.parse(fs.readFileSync(path.join(ROOT, 'google-desktop.json'), 'utf8')).installed;
    return c && c.client_id && c.client_secret ? c : null;
  } catch (e) { return null; }
}

function googleSignIn() {
  const client = desktopClient();
  if (!client) return Promise.resolve({ error: 'no-config' });
  if (cancelSignIn) cancelSignIn();   // a second click starts again
  const random = () => crypto.randomBytes(32).toString('base64url');
  const state = random(), verifier = random();
  return new Promise(resolve => {
    let redirect = '', finished = false;
    const server = http.createServer(async (req, res) => {
      const url = new URL(req.url, 'http://127.0.0.1');
      // anything without our one-time state is not the answer to this request
      if (url.pathname !== '/' || url.searchParams.get('state') !== state) { res.writeHead(404); return res.end(); }
      const code = url.searchParams.get('code');
      let result = { error: 'cancelled' };
      if (code) {
        try {
          const r = await net.fetch('https://oauth2.googleapis.com/token', {
            method: 'POST',
            headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ code, client_id: client.client_id, client_secret: client.client_secret,
              code_verifier: verifier, redirect_uri: redirect, grant_type: 'authorization_code' }).toString()
          });
          const j = await r.json();
          result = j.id_token ? { idToken: j.id_token } : { error: j.error_description || j.error || 'token ' + r.status };
        } catch (e) { result = { error: 'network' }; }
      }
      res.writeHead(200, { 'Content-Type': 'text/html; charset=utf-8', Connection: 'close' });
      res.end('<!doctype html><meta charset="utf-8"><title>Gurt &amp; Lad</title><body style="font:20px system-ui;text-align:center;margin-top:20vh">' +
        (result.idToken ? 'Готово. Поверніться в Gurt &amp; Lad.' : 'Вхід не вдався. Поверніться в Gurt &amp; Lad і спробуйте ще раз.'));
      done(result);
      const w = BrowserWindow.getAllWindows()[0];
      if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
    });
    const timer = setTimeout(() => done({ error: 'cancelled' }), 5 * 60 * 1000);
    const cancel = () => done({ error: 'cancelled' });
    function done(result) {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      server.close();
      if (cancelSignIn === cancel) cancelSignIn = null;
      resolve(result);
    }
    cancelSignIn = cancel;
    server.on('error', () => done({ error: 'no local port' }));
    server.listen(0, '127.0.0.1', () => {
      redirect = 'http://127.0.0.1:' + server.address().port;
      openExternal('https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({
        client_id: client.client_id, redirect_uri: redirect, response_type: 'code', scope: 'openid email profile',
        code_challenge: crypto.createHash('sha256').update(verifier).digest('base64url'), code_challenge_method: 'S256',
        state, prompt: 'select_account'
      }));
    });
  });
}

// share expiry uses server time, never the computer clock (see cloud.js)
async function serverDate() {
  try {
    const r = await net.fetch('https://typhorsyx.github.io/Song-editor/clock-probe?' + Date.now(), { method: 'HEAD', cache: 'no-store', signal: AbortSignal.timeout(4000) });
    return r.headers.get('date');
  } catch (e) { return null; }
}

// only our own page may call the main process
const own = fn => e => e.senderFrame && e.senderFrame.url.startsWith('app://song/') ? fn() : null;

function createWindow() {
  const win = new BrowserWindow({
    width: 1200, height: 820, minWidth: 380, minHeight: 500,
    backgroundColor: '#1b1b1f', autoHideMenuBar: true, title: 'Gurt & Lad',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false,
      preload: path.join(ROOT, 'preload.js'),
      webviewTag: false, allowRunningInsecureContent: false,
      devTools: !app.isPackaged   // no DevTools in the installed app
    }
  });
  Menu.setApplicationMenu(null);
  // without a menu Electron has no full screen shortcut, so F11 and Alt+Enter are handled here
  win.webContents.on('before-input-event', (e, input) => {
    if (input.type !== 'keyDown' || input.control || input.meta || input.shift) return;
    if ((input.key === 'F11' && !input.alt) || (input.key === 'Enter' && input.alt)) {
      e.preventDefault();
      if (!input.isAutoRepeat) win.setFullScreen(!win.isFullScreen());
    }
  });
  win.loadURL('app://song/index.html');
  // external links open in the system browser, not inside the app
  win.webContents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  win.webContents.on('will-navigate', (e, url) => {
    if (!url.startsWith('app://song/')) { e.preventDefault(); openExternal(url); }
  });
  // a redirect must not leave the app either
  win.webContents.on('will-redirect', (e, url) => { if (!url.startsWith('app://song/')) e.preventDefault(); });
  win.webContents.on('will-attach-webview', e => e.preventDefault());
}

// Downloads a new release in the background, then asks: install now, or later (installs when the app is closed).
function setupUpdates() {
  const { autoUpdater } = require('electron-updater');
  const en = app.getLocale().startsWith('en');
  let asked = '';
  autoUpdater.on('error', () => {});   // offline or GitHub unavailable: try again later
  autoUpdater.on('update-downloaded', async info => {
    if (asked === info.version) return;
    asked = info.version;
    const options = {
      type: 'info', title: 'Gurt & Lad', noLink: true, defaultId: 0, cancelId: 1,
      message: en ? `Version ${info.version} is ready` : `Оновлення ${info.version} готове`,
      detail: en ? 'The app will restart. Your songs stay.' : 'Програма перезапуститься. Ваші пісні залишаться.',
      buttons: en ? ['Install now', 'Later'] : ['Встановити зараз', 'Пізніше']
    };
    const win = BrowserWindow.getAllWindows()[0];
    const { response } = await (win ? dialog.showMessageBox(win, options) : dialog.showMessageBox(options));
    if (response === 0) autoUpdater.quitAndInstall(true, true);   // silent install, then start again
  });
  const check = () => autoUpdater.checkForUpdates().catch(() => {});
  check();
  setInterval(check, 4 * 3600 * 1000);
}

// The app was called Song Editor. Its data (songs, sign-in) stays in that folder, so nothing is lost after the rename.
app.setPath('userData', path.join(app.getPath('appData'), 'Song Editor'));

const lock = app.requestSingleInstanceLock();
if (!lock) app.quit();
else {
  app.on('second-instance', () => {
    const w = BrowserWindow.getAllWindows()[0];
    if (w) { if (w.isMinimized()) w.restore(); w.focus(); }
  });
  app.whenReady().then(() => {
    const ses = session.defaultSession;
    ses.setPermissionRequestHandler((wc, permission, cb) => cb(ALLOWED_PERMISSIONS.has(permission)));
    ses.setPermissionCheckHandler((wc, permission) => ALLOWED_PERMISSIONS.has(permission));
    // The Firebase web key accepts only listed websites, and a page on app://song sends no Referer.
    // The exe names itself https://localhost/ (the same address the Android app has), for the Firebase hosts only.
    ses.webRequest.onBeforeSendHeaders({ urls: ['identitytoolkit', 'securetoken', 'firestore'].map(h => `https://${h}.googleapis.com/*`) },
      (details, cb) => cb({ requestHeaders: { ...details.requestHeaders, Referer: 'https://localhost/' } }));
    ipcMain.handle('google-sign-in', own(googleSignIn));
    ipcMain.handle('server-date', own(serverDate));
    protocol.handle('app', async req => {
      let p;
      try { p = decodeURIComponent(new URL(req.url).pathname); } catch (e) { return new Response('Bad request', { status: 400 }); }
      if (p === '/' || p === '') p = '/index.html';
      const file = path.normalize(path.join(ROOT, p)), rel = path.relative(ROOT, file);
      if (rel.startsWith('..') || path.isAbsolute(rel)) return new Response('Forbidden', { status: 403 });
      let res;
      try { res = await net.fetch(pathToFileURL(file).toString()); } catch (e) { return new Response('Not found', { status: 404 }); }
      const h = new Headers(res.headers);
      h.set('Content-Security-Policy', CSP);
      h.set('X-Content-Type-Options', 'nosniff');
      return new Response(res.body, { status: res.status, statusText: res.statusText, headers: h });
    });
    createWindow();
    // installed version only: the portable exe cannot replace itself
    if (app.isPackaged && !process.env.PORTABLE_EXECUTABLE_DIR) setupUpdates();
    app.on('activate', () => { if (!BrowserWindow.getAllWindows().length) createWindow(); });
  });
  app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
}
