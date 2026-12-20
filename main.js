'use strict';
const { app, BrowserWindow, Menu, ipcMain, shell } = require('electron');
const path = require('path');
const { setupUpdates } = require('./updater');
const { setupProjectFiles, sameDocument } = require('./project-files');
const { setupMcp } = require('./mcp-host');

const INDEX = path.join(__dirname, 'index.html');
const PRELOAD = path.join(__dirname, 'preload.js');
// One window per project: each has its own page state and its own project folder
// (project-files.js keeps one store per window).
const windows = new Set();
const MAX_WINDOWS = 12;
/** The window the user works in: focused one, else any still alive (updates, dialogs). */
const currentWindow = () => {
  const focused = BrowserWindow.getFocusedWindow();
  if (focused && windows.has(focused)) return focused;
  for (const win of windows) if (!win.isDestroyed()) return win;
  return null;
};

function isExternal(url) {
  return /^https?:\/\//i.test(url);
}

function createWindow() {
  const from = currentWindow();
  const origin = from && !from.isDestroyed() && !from.isMaximized() ? from.getPosition() : null;
  const win = new BrowserWindow({
    width: 1400,
    height: 900,
    ...(origin ? { x: origin[0] + 32, y: origin[1] + 32 } : {}),
    minWidth: 900,
    minHeight: 600,
    show: false,
    autoHideMenuBar: true,
    backgroundColor: '#ffffff',
    webPreferences: {
      contextIsolation: true,
      nodeIntegration: false,
      sandbox: true,
      preload: PRELOAD,
    },
  });

  win.once('ready-to-show', () => win.show());

  // Links with target=_blank or window.open: system browser for http(s), nothing else.
  win.webContents.setWindowOpenHandler(({ url }) => {
    if (isExternal(url)) shell.openExternal(url);
    return { action: 'deny' };
  });

  // Block any in-window navigation away from the app page.
  win.webContents.on('will-navigate', (event, url) => {
    if (url === win.webContents.getURL()) return;
    event.preventDefault();
    if (isExternal(url)) shell.openExternal(url);
  });

  windows.add(win);
  win.on('closed', () => windows.delete(win));
  win.loadFile(INDEX);
  return win;
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    // Standard menu keeps copy/paste, window and quit shortcuts working.
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' },
      { role: 'editMenu' },
      { role: 'viewMenu' },
      { role: 'windowMenu' },
    ]));
  } else {
    Menu.setApplicationMenu(null);
  }
  createWindow();
  setupUpdates(currentWindow);
  const windowOf = (contents) => BrowserWindow.fromWebContents(contents);
  const isAppWindow = (win) => windows.has(win);
  const { rootOf, prepareOpen, allowParent } = setupProjectFiles({ windowOf, isAppWindow });
  setupMcp({
    windows: () => windows, isAppWindow, windowOf, rootOf, sameDocument, indexFile: INDEX, userData: app.getPath('userData'), prepareOpen, allowParent,
    openWindow: () => {
      if (windows.size >= MAX_WINDOWS) throw new Error(`At most ${MAX_WINDOWS} windows.`);
      return createWindow().webContents.id;
    },
    closeWindow: (id) => { for (const w of windows) if (!w.isDestroyed() && w.webContents.id === id) w.close(); },
  });
  // "New window" of the File menu: only the application page may ask for it.
  ipcMain.handle('window:new', (event) => {
    const win = BrowserWindow.fromWebContents(event.sender);
    if (!win || !windows.has(win) || windows.size >= MAX_WINDOWS) return { ok: false };
    if (!event.senderFrame || event.senderFrame !== win.webContents.mainFrame || !event.senderFrame.url.startsWith('file:')) return { ok: false };
    createWindow();
    return { ok: true };
  });
  app.on('activate', () => {
    if (BrowserWindow.getAllWindows().length === 0) createWindow();
  });
});

app.on('window-all-closed', () => {
  if (process.platform !== 'darwin') app.quit();
});
