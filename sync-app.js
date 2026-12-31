// Copies the web files of the project root into ./app (the folder the Windows exe is built from).
// Usage: node sync-app.js            (source = project root)
//        node sync-app.js "D:\path\to\folder with index.html"
// The service worker is left out. preload.js is the exe's bridge to main.js; google-desktop.json (not in git) is its sign-in client.
const fs = require('fs'), path = require('path');
const src = path.resolve(process.argv[2] || __dirname);
if (!fs.existsSync(path.join(src, 'index.html'))) { console.error('index.html not found in: ' + src); process.exit(1); }
const FILES = ['style.css', 'errors.js', 'app.js', 'translate.js', 'ai-import.js', 'backup.js',
               'cloud.js', 'firebase-sdk.js', 'preload.js',
               'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'apple-touch-icon.png'];
const dst = path.join(__dirname, 'app');
// start from an empty folder: files that are no longer copied (cloud.js, ...) must not stay in the exe
if (path.resolve(src) !== path.resolve(dst)) fs.rmSync(dst, { recursive: true, force: true });
fs.mkdirSync(dst, { recursive: true });
let n = 0; const missing = [];
for (const f of FILES) {
  const p = path.join(src, f);
  if (fs.existsSync(p)) { if (path.resolve(p) !== path.resolve(dst, f)) fs.copyFileSync(p, path.join(dst, f)); n++; }
  else missing.push(f);
}
// index.html: no CSP <meta> (main.js sends the Content-Security-Policy header for the exe, one source of truth)
let html = fs.readFileSync(path.join(src, 'index.html'), 'utf8');
html = html.replace(/<meta http-equiv="Content-Security-Policy"[^>]*>\r?\n?/, '');
fs.writeFileSync(path.join(dst, 'index.html'), html); n++;
const client = path.join(src, 'google-desktop.json');
if (fs.existsSync(client)) { fs.copyFileSync(client, path.join(dst, 'google-desktop.json')); n++; }
else console.log('No google-desktop.json: this build cannot sign in to Google.');
// pwa.js without the service worker
fs.writeFileSync(path.join(dst, 'pwa.js'), "if(navigator.storage&&navigator.storage.persist)navigator.storage.persist();\n"); n++;
// fonts/ (local web fonts)
const fdst = path.join(dst, 'fonts'); fs.mkdirSync(fdst, { recursive: true });
if (fs.existsSync(path.join(src, 'fonts'))) for (const f of fs.readdirSync(path.join(src, 'fonts'))) { fs.copyFileSync(path.join(src, 'fonts', f), path.join(fdst, f)); n++; }
else missing.push('fonts/');
console.log('Source: ' + src + '\nCopied ' + n + ' files into app/.' + (missing.length ? ' MISSING: ' + missing.join(', ') : ''));
if (missing.length) process.exit(1);
