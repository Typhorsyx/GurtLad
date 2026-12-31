// Song Editor: Electron wrapper. The web app lives in ./app and is served from a stable origin app://song
const { app, BrowserWindow, protocol, net, shell, Menu, session, dialog } = require('electron');
const path = require('path');
const { pathToFileURL } = require('url');

protocol.registerSchemesAsPrivileged([
  { scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true, stream: true, corsEnabled: true } }
]);

const ROOT = path.join(__dirname, 'app');

// Content Security Policy for every page served from app://song.
// Scripts: only our own files (fonts are bundled locally). The exe has no cloud (no Google sign-in), so no Google script or frame.
// Network: https only (AI providers, translation, and the user's own OpenAI-compatible address).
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

// The app needs no device permissions except copying text to the clipboard.
const ALLOWED_PERMISSIONS = new Set(['clipboard-sanitized-write']);

// Only https links go to the system browser.
function openExternal(url) {
  try { const u = new URL(url); if (u.protocol === 'https:') shell.openExternal(u.href); } catch (e) {}
}

function createWindow() {
  const win = new BrowserWindow({
    width: 1200, height: 820, minWidth: 380, minHeight: 500,
    backgroundColor: '#1b1b1f', autoHideMenuBar: true, title: 'Song Editor',
    icon: path.join(__dirname, 'build', 'icon.png'),
    webPreferences: {
      contextIsolation: true, nodeIntegration: false, sandbox: true, spellcheck: false,
      webviewTag: false, allowRunningInsecureContent: false,
      devTools: !app.isPackaged   // no DevTools in the installed app
    }
  });
  Menu.setApplicationMenu(null);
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
      type: 'info', title: 'Song Editor', noLink: true, defaultId: 0, cancelId: 1,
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
