/* Electron main process: window, save files, Steam. */
'use strict';
const { app, BrowserWindow, ipcMain, Menu } = require('electron');
const path = require('path');
const fs = require('fs');

// ---- stable, Steam-Auto-Cloud-friendly save location:  <AppData>/PinwheelFunCenter/saves/
app.setPath('userData', path.join(app.getPath('appData'), 'PinwheelFunCenter'));
const SAVE_DIR = path.join(app.getPath('userData'), 'saves');
const saveFile = (slot) => path.join(SAVE_DIR, slot === 'auto' ? 'pinwheel_save_v1.json' : 'pinwheel_save_slot' + slot + '.json'); // autosave keeps its v1 name
const okSlot = (slot) => typeof slot === 'string' && /^(auto|[1-3])$/.test(slot);

// ---- Steam (optional: the game also runs without Steam for development)
let steam = null;
function readAppId() {
  try { return parseInt(fs.readFileSync(path.join(__dirname, 'steam_appid.txt'), 'utf8').trim(), 10); } catch (e) { return 480; }
}
try {
  const sw = require('steamworks.js');
  try { sw.electronEnableSteamOverlay(); } catch (e) { /* older versions: ignore */ }
  steam = sw.init(readAppId());           // throws if the Steam client isn't running
  console.log('[steam] connected as', steam.localplayer.getName());
} catch (e) {
  console.warn('[steam] not available (' + e.message + '). Running without Steam features.');
}

function createWindow() {
  Menu.setApplicationMenu(null);
  const win = new BrowserWindow({
    width: 1366, height: 768, minWidth: 1180, minHeight: 680,
    backgroundColor: '#1d1a2e', title: 'Pinwheel Fun Center', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.js'), contextIsolation: true, nodeIntegration: false, sandbox: true, webSecurity: true, allowRunningInsecureContent: false, spellcheck: false, devTools: !app.isPackaged },
  });
  // no permissions (camera, notifications, ...) and no <webview>: this is an offline game
  win.webContents.session.setPermissionRequestHandler((_wc, _perm, cb) => cb(false));
  win.webContents.on('will-attach-webview', (e) => e.preventDefault());
  win.webContents.on('render-process-gone', (_e, d) => { console.warn('[crash] renderer gone:', d && d.reason); try { win.reload(); } catch (err) { /* ignore */ } });
  win.webContents.on('unresponsive', () => console.warn('[crash] renderer unresponsive'));
  win.once('ready-to-show', () => win.show());
  win.loadFile('index.html');
  // never navigate away or open new windows from game content
  win.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  win.webContents.on('will-navigate', (e) => e.preventDefault());
  return win;
}

ipcMain.on('app:info', (e) => { e.returnValue = { isSteam: !!steam, version: app.getVersion() }; });
// Only our own bundled page (file://.../index.html) may talk to the main process.
const trusted = (e) => { try { const u = (e.senderFrame && e.senderFrame.url) || e.sender.getURL(); return typeof u === 'string' && u.startsWith('file://'); } catch (err) { return false; } };
ipcMain.handle('save:write', async (e, json, slot) => {
  slot = slot || 'auto';
  if (!trusted(e) || typeof json !== 'string' || json.length < 2 || json.length > 5e6 || !okSlot(slot)) return false;
  try {
    fs.mkdirSync(SAVE_DIR, { recursive: true });
    const file = saveFile(slot), tmp = file + '.tmp';
    fs.writeFileSync(tmp, json, 'utf8');
    try { if (fs.existsSync(file)) fs.copyFileSync(file, file + '.bak'); } catch (err) { /* backup is best-effort */ }
    fs.renameSync(tmp, file); // atomic-ish: never leave a half-written save
    return true;
  } catch (err) { console.warn('[save] write failed:', err.message); return false; } // disk full / permissions: the game shows "Save failed"
});
ipcMain.handle('save:read', async (e, slot) => {
  slot = slot || 'auto'; if (!trusted(e) || !okSlot(slot)) return null;
  const read = (f) => { const st = fs.statSync(f); if (st.size > 5e6) return null; return fs.readFileSync(f, 'utf8'); };
  try { return read(saveFile(slot)); } catch (err) { /* missing or unreadable: fall back to the last good copy */ }
  try { return read(saveFile(slot) + '.bak'); } catch (err) { return null; }
});
// Local crash log (bounded): <userData>/crash.log
ipcMain.on('log:crash', (e, line) => {
  if (!trusted(e) || typeof line !== 'string') return;
  try {
    fs.mkdirSync(app.getPath('userData'), { recursive: true });
    const f = path.join(app.getPath('userData'), 'crash.log');
    try { if (fs.statSync(f).size > 512 * 1024) fs.renameSync(f, f + '.old'); } catch (err) { /* no log yet */ }
    fs.appendFileSync(f, line.slice(0, 8000).replace(/\u0000/g, '') + '\n');
  } catch (err) { /* logging must never crash the app */ }
});
ipcMain.on('win:fullscreen', (e, on) => { const w = BrowserWindow.fromWebContents(e.sender); if (w) w.setFullScreen(!!on); });
ipcMain.on('app:quit', () => app.quit());
ipcMain.on('steam:ach', (_e, id) => {
  if (!steam || typeof id !== 'string' || !/^[A-Z0-9_]{1,64}$/.test(id)) return;
  try { steam.achievement.activate(id); } catch (err) { console.warn('[steam] achievement failed', id, err.message); }
});
ipcMain.on('steam:rp', (_e, text) => {
  if (!steam || typeof text !== 'string') return;
  try { steam.localplayer.setRichPresence('steam_display', '#Status'); steam.localplayer.setRichPresence('status', text.slice(0, 100)); } catch (err) { /* API name varies by steamworks.js version */ }
});

// one copy at a time: two instances would fight over the same save files
if (!app.requestSingleInstanceLock()) app.quit();
else app.on('second-instance', () => { const w = BrowserWindow.getAllWindows()[0]; if (w) { if (w.isMinimized()) w.restore(); w.focus(); } });

app.whenReady().then(() => {
  const win = createWindow();
  if (process.argv.includes('--fullscreen')) win.setFullScreen(true);
  app.on('activate', () => { if (BrowserWindow.getAllWindows().length === 0) createWindow(); });
});
app.on('window-all-closed', () => { app.quit(); });
