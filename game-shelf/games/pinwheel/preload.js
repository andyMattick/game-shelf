'use strict';
const { contextBridge, ipcRenderer } = require('electron');
const info = ipcRenderer.sendSync('app:info');
contextBridge.exposeInMainWorld('native', {
  isSteam: !!info.isSteam,
  version: info.version,
  saveGame: (json, slot) => ipcRenderer.invoke('save:write', json, String(slot || 'auto')),
  loadGame: (slot) => ipcRenderer.invoke('save:read', String(slot || 'auto')),
  setFullscreen: (on) => ipcRenderer.send('win:fullscreen', !!on),
  quit: () => ipcRenderer.send('app:quit'),
  logCrash: (line) => ipcRenderer.send('log:crash', String(line).slice(0, 8000)),
  unlockAchievement: (id) => ipcRenderer.send('steam:ach', String(id)),
  setRichPresence: (text) => ipcRenderer.send('steam:rp', String(text)),
});
