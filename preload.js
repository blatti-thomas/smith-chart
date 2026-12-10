'use strict';
// Bridge between the page and the main process. The page sees window.smithDesktop only in the
// desktop application; in a browser the object is absent and the update and project-folder
// features stay hidden.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('smithDesktop', {
  getUpdateState: () => ipcRenderer.invoke('update:state'),
  checkForUpdates: () => ipcRenderer.invoke('update:check'),
  installUpdate: () => ipcRenderer.invoke('update:install'),
  onUpdateState: (callback) => {
    ipcRenderer.on('update:state', (_event, state) => callback(state));
  },
  newWindow: () => ipcRenderer.invoke('window:new'),
  // Project folder (project-files.js): every call answers { ok, ... } or { ok: false, error }.
  project: {
    defaultDir: () => ipcRenderer.invoke('project:default-dir'),
    pickDir: (start) => ipcRenderer.invoke('project:pick-dir', start),
    create: (parent, name) => ipcRenderer.invoke('project:create', parent, name),
    // dir: the folder the page believes is open; the main process refuses a write for another one
    write: (dir, rel, data) => ipcRenderer.invoke('project:write', dir, rel, data),
    writeSync: (dir, rel, data) => ipcRenderer.sendSync('project:write-sync', dir, rel, data),
    // open and openPath read a project without opening its folder; activate opens it
    open: (folder) => ipcRenderer.invoke('project:open', Boolean(folder)),
    openPath: (dir) => ipcRenderer.invoke('project:open-path', dir),
    activate: (dir) => ipcRenderer.invoke('project:activate', dir),
    close: () => ipcRenderer.invoke('project:close'),
    reveal: () => ipcRenderer.invoke('project:reveal'),
  },
});
