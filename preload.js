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
  // MCP (mcp-host.js): settings, and the requests of an agent that the page answers.
  mcp: {
    get: () => ipcRenderer.invoke('mcp:get'),
    set: (patch) => ipcRenderer.invoke('mcp:set', patch),
    chooseDir: () => ipcRenderer.invoke('mcp:choose-dir'),
    // handler(message) returns a promise of the result; a rejection is sent back as an error
    onRequest: (handler) => {
      ipcRenderer.on('mcp:request', (_event, reqId, message) => {
        Promise.resolve().then(() => handler(message))
          .then((result) => ipcRenderer.invoke('mcp:reply', reqId, { ok: true, result }))
          .catch((err) => ipcRenderer.invoke('mcp:reply', reqId, { ok: false, error: String((err && err.message) || err) }));
      });
    },
  },
  newTab: () => ipcRenderer.invoke('window:new'),
  setTabLanguage: (lang) => ipcRenderer.send('tabs:language', lang),
  setTabTheme: (theme) => ipcRenderer.send('tabs:theme', theme),
  setTabProject: (name, dirty) => ipcRenderer.send('tabs:project', name, dirty),
  onCompactLayout: (callback) => ipcRenderer.on('tabs:compact', (_event, compact) => callback(compact)),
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
    rename: (dir, oldName, newName) => ipcRenderer.invoke('project:rename', dir, oldName, newName),
    clearRecent: () => ipcRenderer.invoke('project:clear-recent'),
    reveal: () => ipcRenderer.invoke('project:reveal'),
  },
});
