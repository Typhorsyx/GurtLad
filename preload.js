// The exe only: the two things the page cannot do itself (both are implemented in main.js).
const { contextBridge, ipcRenderer } = require('electron');
contextBridge.exposeInMainWorld('songDesktop', {
  signIn: () => ipcRenderer.invoke('google-sign-in'),    // { idToken } or { error }
  serverDate: () => ipcRenderer.invoke('server-date')    // Date header of the web app's host, or null
});
