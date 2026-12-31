// Android only: tells the user when GitHub Releases has a newer APK. Windows updates itself (main.js).
(function () {
  const C = window.Capacitor;
  if (!C || !C.isNativePlatform || !C.isNativePlatform()) return;
  const num = v => String(v).replace(/^v/, '').split('.').reduce((s, x) => s * 100 + (parseInt(x, 10) || 0), 0);
  async function check() {
    try {
      const r = await fetch('https://api.github.com/repos/Typhorsyx/Song-editor/releases/latest');
      if (!r.ok) return;
      const rel = await r.json();
      const apk = (rel.assets || []).find(a => a.name.endsWith('.apk'));
      if (!apk || num(rel.tag_name) <= num(VERSION) || document.getElementById('updBar')) return;
      const bar = document.createElement('div');
      bar.id = 'updBar';
      bar.style.cssText = 'position:fixed;left:12px;right:12px;bottom:calc(12px + var(--safe-area-inset-bottom,0px));z-index:9999;display:flex;gap:8px;padding:10px;border-radius:14px;background:#222;color:#fff;align-items:center';
      const a = document.createElement('a');
      a.href = apk.browser_download_url; a.target = '_blank';
      a.textContent = '⬇ Update ' + rel.tag_name;
      a.style.cssText = 'flex:1;color:#fff;font-weight:700';
      const x = document.createElement('button');
      x.textContent = '✕'; x.onclick = () => bar.remove();
      bar.append(a, x);
      document.body.append(bar);
    } catch (e) { /* offline: try next launch */ }
  }
  window.addEventListener('load', check);
})();
