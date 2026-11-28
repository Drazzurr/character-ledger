/* Character Ledger for Windows: a plain window around the live app, so it updates itself like the phone version.
   Your characters are stored in this app's own profile on your PC. The Sync section moves them between devices. */
const { app, BrowserWindow, shell, Menu, ipcMain } = require("electron");
const path = require("path");
const { autoUpdater } = require("electron-updater");
const URL_APP = "https://drazzurr.github.io/character-ledger/";
if (!app.requestSingleInstanceLock()) { app.quit(); }
/* smoother drawing: use the graphics card for painting and scrolling */
app.commandLine.appendSwitch("enable-gpu-rasterization");
app.commandLine.appendSwitch("ignore-gpu-blocklist");
app.commandLine.appendSwitch("enable-zero-copy");
app.commandLine.appendSwitch("enable-features", "CanvasOopRasterization");
let win;
function make() {
  win = new BrowserWindow({
    width: 1360, height: 880, minWidth: 420, minHeight: 600,
    backgroundColor: "#0d0f15", titleBarStyle: "hidden", titleBarOverlay: { color: "#11141c", symbolColor: "#f1f0ed", height: 48 }, show: false, title: "Character Ledger", icon: path.join(__dirname, "icon.png"),
    webPreferences: { preload: path.join(__dirname, "preload.js"), backgroundThrottling: false, contextIsolation: true, sandbox: true, nodeIntegration: false, spellcheck: true }
  });
  Menu.setApplicationMenu(null);
  win.once("ready-to-show", () => win.show());
  setTimeout(() => { if (win && !win.isVisible()) win.show(); }, 4000);
  win.loadURL(URL_APP);
  /* anything that is not the app opens in the normal browser */
  const inApp = u => u.startsWith(URL_APP) || u.startsWith("blob:") || u.startsWith("data:");
  win.webContents.setWindowOpenHandler(({ url }) => { if (!inApp(url)) shell.openExternal(url); return { action: "deny" }; });
  win.webContents.on("will-navigate", (e, url) => { if (!inApp(url)) { e.preventDefault(); shell.openExternal(url); } });
  win.webContents.on("did-fail-load", (_e, code, _d, _u, isMain) => {
    if (isMain && code !== -3) win.loadURL("data:text/html," + encodeURIComponent(
      "<body style='font-family:system-ui;padding:40px;background:#e8edeb;color:#16302b'><h2>Character Ledger needs the internet the first time it opens.</h2><p>Connect, then press Ctrl+R. After one successful start the app works offline.</p>"));
  });
  win.webContents.on("before-input-event", (e, i) => {
    if (i.type === "keyDown" && i.control && i.key.toLowerCase() === "r") win.reload();
    if (i.type === "keyDown" && i.key === "F11") win.setFullScreen(!win.isFullScreen());
  });
}
/* update checks asked for from the Import/Sync screen */
let readyVersion = "";
autoUpdater.on("update-downloaded", info => { readyVersion = info.version; });
ipcMain.handle("set-titlebar", (_e, o) => { try { if (win && o && /^#[0-9a-f]{6}$/i.test(o.color) && /^#[0-9a-f]{6}$/i.test(o.symbolColor)) win.setTitleBarOverlay({ color: o.color, symbolColor: o.symbolColor, height: Math.max(32, Math.min(64, +o.height || 48)) }); } catch (e) {} });
ipcMain.handle("upd-version", () => app.getVersion());
ipcMain.handle("upd-install", () => { autoUpdater.quitAndInstall(); });
ipcMain.handle("upd-check", () => new Promise(resolve => {
  if (!app.isPackaged) return resolve({ state: "none" });
  if (readyVersion) return resolve({ state: "downloaded", version: readyVersion });
  let done = false;
  const fin = r => { if (done) return; done = true; autoUpdater.removeListener("update-not-available", na); autoUpdater.removeListener("update-downloaded", dl); autoUpdater.removeListener("error", er); resolve(r); };
  const na = () => fin({ state: "none" });
  const dl = info => fin({ state: "downloaded", version: info.version });
  const er = () => fin({ state: "error" });
  autoUpdater.on("update-not-available", na); autoUpdater.on("update-downloaded", dl); autoUpdater.on("error", er);
  autoUpdater.checkForUpdates().catch(er);
  setTimeout(() => fin({ state: "downloading" }), 120000);
}));
app.on("second-instance", () => { if (win) { if (win.isMinimized()) win.restore(); win.focus(); } });
app.whenReady().then(() => {
  make();
  /* The app itself updates with the website. This updates the Windows shell: it checks at start and every 6 hours,
     downloads quietly, and installs the next time you close the app. */
  if (app.isPackaged) {
    autoUpdater.autoInstallOnAppQuit = true;
    const check = () => autoUpdater.checkForUpdatesAndNotify().catch(() => {});
    check(); setInterval(check, 6 * 3600 * 1000);
  }
});
app.on("window-all-closed", () => app.quit());
