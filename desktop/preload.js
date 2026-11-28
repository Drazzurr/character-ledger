const { contextBridge, ipcRenderer } = require("electron");
contextBridge.exposeInMainWorld("ledgerDesktop", {
  version: () => ipcRenderer.invoke("upd-version"),
  check: () => ipcRenderer.invoke("upd-check"),
  install: () => ipcRenderer.invoke("upd-install"),
  setTitleBar: o => ipcRenderer.invoke("set-titlebar", o)
});
