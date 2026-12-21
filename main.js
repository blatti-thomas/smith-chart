'use strict';
const { app, BrowserWindow, WebContentsView, Menu, ipcMain, screen, shell } = require('electron');
const path = require('path');
const { setupUpdates } = require('./updater');
const { setupProjectFiles, sameDocument } = require('./project-files');
const { setupMcp } = require('./mcp-host');

const INDEX = path.join(__dirname, 'index.html');
const TABS = path.join(__dirname, 'tabs.html');
const MAX_TABS = 12;
const TAB_HEIGHT = 38;
const tabs = new Map();
let host = null;
let selected = null;
let closing = false;

function externalOnly(contents) {
  const openExternal = (url) => { if (/^https?:\/\//i.test(url)) shell.openExternal(url); };
  contents.setWindowOpenHandler(({ url }) => { openExternal(url); return { action: 'deny' }; });
  contents.on('will-navigate', (event, url) => {
    if (url === contents.getURL()) return;
    event.preventDefault();
    openExternal(url);
  });
}

function publishTabs() {
  if (!host || host.isDestroyed() || host.webContents.isLoadingMainFrame()) return;
  host.webContents.send('tabs:state', {
    tabs: [...tabs.values()].map((t) => ({ id: t.webContents.id, name: t.name, dirty: t.dirty })),
    active: selected?.webContents.id,
    full: tabs.size >= MAX_TABS,
    lang: selected?.lang || app.getLocale(),
    theme: selected?.theme || 'auto',
  });
}

function resizeViews() {
  if (!host || host.isDestroyed()) return;
  const [width, height] = host.getContentSize();
  const { workArea } = screen.getDisplayMatching(host.getBounds());
  const halfScreen = width <= workArea.width * 0.53;
  for (const t of tabs.values()) {
    t.view.setBounds({ x: 0, y: TAB_HEIGHT, width, height: Math.max(0, height - TAB_HEIGHT) });
    if (!t.webContents.isLoadingMainFrame()) t.webContents.send('tabs:compact', halfScreen);
  }
}

function activateTab(tab) {
  if (!tab || tab.isDestroyed() || !host || closing) return;
  selected = tab;
  for (const other of tabs.values()) other.view.setVisible(other === tab);
  if (host.isMinimized()) host.restore();
  host.focus();
  tab.webContents.focus();
  host.setTitle(tab.getTitle());
  publishTabs();
}

function createTab() {
  if (!host || closing || tabs.size >= MAX_TABS) return null;
  const view = new WebContentsView({
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'preload.js') },
  });
  const contents = view.webContents;
  const id = contents.id;
  const tab = {
    view, webContents: contents, host,
    getTitle: () => contents.getTitle() || 'Smith Chart',
    isDestroyed: () => contents.isDestroyed(),
    focus: () => activateTab(tab),
  };
  const close = () => { if (!tab.isDestroyed()) contents.close({ waitForBeforeUnload: true }); };
  tab.close = close;
  externalOnly(contents);
  contents.on('page-title-updated', () => {
    if (selected === tab && host && !closing) host.setTitle(tab.getTitle());
    publishTabs();
  });
  contents.on('did-finish-load', resizeViews);
  contents.once('destroyed', () => {
    const order = [...tabs.values()];
    const index = order.indexOf(tab);
    tabs.delete(id);
    if (host && !host.isDestroyed()) host.contentView.removeChildView(view);
    if (selected === tab) selected = null;
    if (closing) {
      if (tabs.size === 0 && host && !host.isDestroyed()) host.destroy();
    } else if (!selected) {
      const next = order[index + 1] || order[index - 1];
      if (next) activateTab(next);
      else if (host) host.close();
    } else publishTabs();
  });
  contents.on('before-input-event', (event, input) => {
    if (input.type !== 'keyDown') return;
    if ((input.control || input.meta) && ['t', 'w'].includes(input.key.toLowerCase())) {
      event.preventDefault();
      if (input.key.toLowerCase() === 't') createTab();
      else close();
    } else if (input.control && input.key === 'Tab') {
      event.preventDefault();
      const order = [...tabs.values()];
      activateTab(order[(order.indexOf(tab) + (input.shift ? order.length - 1 : 1)) % order.length]);
    }
  });
  tabs.set(id, tab);
  host.contentView.addChildView(view);
  resizeViews();
  contents.loadFile(INDEX).catch(console.error);
  activateTab(tab);
  return tab;
}

function createHost() {
  if (host && !host.isDestroyed()) return;
  closing = false;
  const win = new BrowserWindow({
    width: 1400, height: 900, minWidth: 480, minHeight: 400, show: false, autoHideMenuBar: true,
    webPreferences: { contextIsolation: true, nodeIntegration: false, sandbox: true, preload: path.join(__dirname, 'tabs-preload.js') },
  });
  host = win;
  externalOnly(win.webContents);
  win.webContents.on('did-finish-load', publishTabs);
  win.on('resize', resizeViews);
  win.on('move', resizeViews);
  win.once('ready-to-show', () => { win.show(); selected?.webContents.focus(); });
  win.on('close', (event) => {
    if (!tabs.size) return;
    event.preventDefault();
    if (closing) return;
    closing = true;
    for (const tab of [...tabs.values()]) tab.close();
  });
  win.on('closed', () => {
    host = null;
    selected = null;
    for (const tab of [...tabs.values()]) tab.webContents.close();
  });
  win.loadFile(TABS).catch(console.error);
  createTab();
}

app.whenReady().then(() => {
  if (process.platform === 'darwin') {
    Menu.setApplicationMenu(Menu.buildFromTemplate([
      { role: 'appMenu' }, { role: 'editMenu' }, { role: 'viewMenu' }, { role: 'windowMenu' },
    ]));
  } else Menu.setApplicationMenu(null);
  const windowOf = (contents) => tabs.get(contents.id);
  const isAppWindow = (tab) => Boolean(tab && tabs.get(tab.webContents.id) === tab);
  const fromTab = (event) => isAppWindow(windowOf(event.sender)) && event.senderFrame && event.senderFrame === event.sender.mainFrame && sameDocument(event.senderFrame.url, INDEX);
  const fromShell = (event) => host && event.sender === host.webContents && event.senderFrame && event.senderFrame === event.sender.mainFrame && sameDocument(event.senderFrame.url, TABS);
  const { rootOf, prepareOpen, allowParent } = setupProjectFiles({ windowOf, isAppWindow });
  setupUpdates(() => selected);
  setupMcp({
    windows: () => tabs.values(), focusedWindow: () => host?.isFocused() ? selected : null,
    isAppWindow, windowOf, rootOf, sameDocument, indexFile: INDEX, userData: app.getPath('userData'), prepareOpen, allowParent,
    openWindow: () => {
      const tab = createTab();
      if (!tab) throw new Error(`At most ${MAX_TABS} project tabs.`);
      return tab.webContents.id;
    },
    closeWindow: (id) => tabs.get(id)?.close(),
  });
  ipcMain.handle('window:new', (event) => ({ ok: Boolean((fromTab(event) || fromShell(event)) && createTab()) }));
  ipcMain.on('tabs:activate', (event, id) => { if (fromShell(event)) activateTab(tabs.get(id)); });
  ipcMain.on('tabs:close', (event, id) => { if (fromShell(event)) tabs.get(id)?.close(); });
  ipcMain.on('tabs:language', (event, lang) => {
    if (!fromTab(event) || !['en', 'fr', 'de', 'it', 'es'].includes(lang)) return;
    windowOf(event.sender).lang = lang;
    publishTabs();
  });
  ipcMain.on('tabs:project', (event, name, dirty) => {
    if (!fromTab(event) || typeof name !== 'string') return;
    const tab = windowOf(event.sender);
    tab.name = name.slice(0, 100);
    tab.dirty = dirty === true;
    publishTabs();
  });
  ipcMain.on('tabs:theme', (event, theme) => {
    if (!fromTab(event) || !['auto', 'light', 'dark'].includes(theme)) return;
    windowOf(event.sender).theme = theme;
    if (selected === windowOf(event.sender)) publishTabs();
  });
  createHost();
  app.on('activate', createHost);
});
app.on('window-all-closed', () => { if (process.platform !== 'darwin') app.quit(); });
