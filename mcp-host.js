'use strict';
// MCP access to the desktop application.
//
// Three parts:
// - mcp-bridge.js: the MCP server an agent starts (stdio, no dependency). It knows no tool: it
//   asks the application for the list and forwards every call;
// - this module, in the main process: a server on 127.0.0.1 (random port, token) that routes a
//   request to the window it names and, while changes are not allowed, runs only the tools the
//   page lists as read-only (the page is our own code: it is the authority on its tools);
// - the tool registry (MCP_TOOLS) in index.html, one entry per tool, run by the page itself.
//
// The application writes the port and the token to ~/.smith-chart/mcp.json (readable by the user
// only) and copies the bridge to ~/.smith-chart/mcp-bridge.js, so the command to give to an agent
// does not change from one version to the next.
//
// Wire format, one JSON object per line, both ways:
//   request  { id, token, op: 'list' | 'call', tool?, args?, window? }
//   response { id, ok: true, result } or { id, ok: false, error }
//
// createMcpHost() runs without Electron, so tests.mjs checks the routing under plain Node.
const crypto = require('crypto');
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');

const HOST = '127.0.0.1';
const MAX_LINE = 32 * 1024 * 1024;       // a PNG comes back as base64
const CALL_TIMEOUT_MS = 120 * 1000;      // the optimizer can take a while
const SHARED_DIR = () => path.join(os.homedir(), '.smith-chart');

const WINDOW_PROP = {
  type: 'integer',
  description: 'Window id (see list_windows). Default: the focused window, or the only one.',
};
/** The tool the host answers itself: which windows (projects) are open. */
const HOST_TOOLS = [{
  name: 'list_windows',
  description: 'List the open windows of Smith Chart: id, project name, project folder. One window holds one project; pass its id as "window" to any other tool.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  write: false,
}, {
  name: 'new_window',
  description: 'Opens a new Smith Chart window with an empty project and returns its id. Pass the id as "window" to the other tools. At most 12 windows.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  write: true,
}, {
  name: 'close_window',
  description: 'Closes a window (its id comes from list_windows). The last window cannot be closed. A project with a folder is saved by the application when it closes.',
  inputSchema: { type: 'object', properties: { window: { type: 'integer', description: 'Id of the window to close (required).' } }, required: ['window'], additionalProperties: false },
  write: true,
}, {
  name: 'open_project',
  description: 'Opens a project in a window from the folder shared with agents: path is a project folder or its .json file (absolute, or relative to the shared folder). The current project of the window is replaced (its pending save is written first). A project already open in another window is refused.',
  inputSchema: { type: 'object', properties: { window: { type: 'integer' }, path: { type: 'string' } }, required: ['path'], additionalProperties: false },
  write: true,
}];
/** Page-side tools the host calls itself: never offered to an agent, never callable by one. */
const isInternal = (name) => name.startsWith('_');
/** Tools that cannot run inside a batch: they need the host or leave the project file or the window. */
const BATCH_REFUSED = new Set(['batch', 'undo', 'redo', 'save_project', 'open_project', 'new_window', 'close_window', 'list_windows', 'export_data']);

/* --- Files: an agent reaches only the folder the user shared in the settings ----------------- */

const MAX_FILE = 64 * 1024 * 1024;
const insideDir = (dir, file) => {
  const rel = path.relative(dir, file);
  return rel === '' || (!rel.startsWith('..') && !path.isAbsolute(rel));
};
/** The real path of `wanted` (relative to the shared folder, or absolute inside it), or an Error.
 *  `forWrite`: the file may not exist yet, its folder must (and be inside, links resolved). */
const sharedPath = (dir, wanted, forWrite) => {
  if (typeof dir !== 'string' || !dir) throw new Error('No folder is shared with agents: the user chooses one in the settings of Smith Chart (MCP, Folder for agent files).');
  if (typeof wanted !== 'string' || !wanted || wanted.includes('\0')) throw new Error('path must be a file path.');
  let root;
  try { root = fs.realpathSync(dir); } catch (err) { throw new Error('The folder shared with agents does not exist any more: choose it again in the settings.'); }
  const full = path.resolve(root, wanted);
  try {
    if (forWrite) {
      const parent = fs.realpathSync(path.dirname(full));
      if (!insideDir(root, parent)) throw new Error('outside');
      return path.join(parent, path.basename(full));
    }
    const real = fs.realpathSync(full);
    if (!insideDir(root, real)) throw new Error('outside');
    return real;
  } catch (err) {
    if (err.message === 'outside') throw new Error('Refused: the path is outside the folder shared with agents.');
    throw new Error(forWrite ? 'The folder of the file does not exist (inside the folder shared with agents).' : `Cannot read the file: ${err.code || err.message}.`);
  }
};
/** Tools that read a file (path) instead of receiving its text: the host reads it and gives the page text and name. */
const READ_TOOLS = new Set(['add_overlay', 'import_measurement']);
const readInto = (args, dir) => {
  if (args.path === undefined) return;
  if (args.text !== undefined) throw new Error('Give text or path, not both.');
  const file = sharedPath(dir, args.path, false);
  const size = fs.statSync(file).size;
  if (size > MAX_FILE) throw new Error(`The file is too large (${MAX_FILE / 1048576} MB at most).`);
  args.text = fs.readFileSync(file, 'utf8');
  if (args.name === undefined) args.name = path.basename(file);
  delete args.path;
};

/** An export written to the shared folder instead of being returned: only these extensions, so that an agent cannot drop a script. */
const OUT_EXT = new Set(['png', 'svg', 'pdf', 'csv', 'cir', 'ckt', 'txt']);
const outputExt = (file) => {
  const ext = path.extname(file).slice(1).toLowerCase();
  if (!OUT_EXT.has(ext)) throw new Error(`The file must end with one of: ${[...OUT_EXT].map((e) => `.${e}`).join(', ')}.`);
  return ext;
};
/** Writes the answer of the page (encoding base64 | utf8, or an svg to turn into a PDF) to `file`. */
const writeOut = async (file, answer, svgToPdf) => {
  if (!answer || typeof answer !== 'object') throw new Error('The window gave no data to write.');
  let bytes;
  if (typeof answer.svg === 'string') {
    if (!svgToPdf) throw new Error('PDF export is not available here.');
    bytes = await svgToPdf(answer.svg, answer.w, answer.h);
  } else if (typeof answer.data === 'string') bytes = answer.encoding === 'base64' ? Buffer.from(answer.data, 'base64') : Buffer.from(answer.data, 'utf8');
  else throw new Error('The window gave no data to write.');
  if (bytes.length > MAX_FILE) throw new Error('The export is too large.');
  fs.writeFileSync(file, bytes);
  return bytes.length;
};

const sameToken = (a, b) => {
  const x = Buffer.from(String(a || ''));
  const y = Buffer.from(String(b || ''));
  return x.length === y.length && crypto.timingSafeEqual(x, y);
};

/** Routing and rules, without sockets.
 *  windows(): [{ id, title, project (folder or null), focused }]
 *  callWindow(id, message): promise of the answer of that window's page
 *  getSettings(): { enabled, allowWrite } */
function createMcpHost({ token, windows, callWindow, getSettings, svgToPdf, prepareOpen, allowParent, openWindow, closeWindow, readyTries = 60 }) {
  const pick = (wanted) => {
    const list = windows();
    if (wanted !== undefined && wanted !== null) {
      const found = list.find((w) => w.id === wanted);
      if (!found) throw new Error(`No window ${wanted}: use list_windows.`);
      return found;
    }
    const chosen = list.find((w) => w.focused) || list[0];
    if (!chosen) throw new Error('No window is open.');
    return chosen;
  };
  const withWindowProp = (tool) => ({
    ...tool,
    inputSchema: {
      ...tool.inputSchema,
      properties: { window: WINDOW_PROP, ...((tool.inputSchema && tool.inputSchema.properties) || {}) },
    },
  });

  return async function handle(req) {
    const id = req && req.id;
    try {
      if (!req || typeof req !== 'object' || !sameToken(req.token, token)) throw new Error('Refused: wrong token.');
      const settings = getSettings();
      if (!settings.enabled) throw new Error('The MCP server is turned off in the settings of Smith Chart.');
      if (req.op === 'list') {
        let tools = [];
        if (windows().length) {
          const answer = await callWindow(pick(req.window).id, { op: 'list' });
          tools = (answer.tools || []).filter((t) => !isInternal(t.name)).map(withWindowProp);
        }
        return { id, ok: true, result: { tools: [...HOST_TOOLS, ...tools], allowWrite: Boolean(settings.allowWrite) } };
      }
      if (req.op === 'call') {
        if (typeof req.tool !== 'string') throw new Error('Missing tool name.');
        if (req.tool === 'list_windows') return { id, ok: true, result: windows().map(({ id: wid, title, project, focused }) => ({ id: wid, title, project, focused })) };
        if (isInternal(req.tool)) throw new Error(`Unknown tool: ${req.tool}`);
        const args = req.args && typeof req.args === 'object' && !Array.isArray(req.args) ? { ...req.args } : {};
        const needWrite = () => { if (!settings.allowWrite) throw new Error('Changes by agents are not allowed: the user turns this on in the settings of Smith Chart (MCP).'); };
        if (req.tool === 'new_window') {
          needWrite();
          if (!openWindow) throw new Error('Not available here.');
          const wid = await openWindow();
          let last = null;
          for (let i = 0; i < readyTries; i += 1) {        // the page answers once its script has run
            try { await callWindow(wid, { op: 'list' }); last = null; break; } catch (err) { last = err; await new Promise((r) => setTimeout(r, 250)); }
          }
          if (last) throw new Error('The new window did not start.');
          return { id, ok: true, result: { window: wid } };
        }
        if (req.tool === 'close_window') {
          needWrite();
          const list = windows();
          if (!Number.isInteger(args.window) || !list.some((w) => w.id === args.window)) throw new Error(`No window ${args.window}: use list_windows.`);
          if (list.length < 2) throw new Error('The last window cannot be closed.');
          if (!closeWindow) throw new Error('Not available here.');
          closeWindow(args.window);
          return { id, ok: true, result: { closed: args.window } };
        }
        const target = pick(args.window !== undefined ? args.window : req.window);
        delete args.window;
        if (req.tool === 'open_project') {
          needWrite();
          if (!prepareOpen) throw new Error('Not available here.');
          if (typeof args.path !== 'string' || !args.path) throw new Error('path: the project folder or its .json file.');
          const read = prepareOpen(target.id, sharedPath(settings.allowedDir, args.path, false));
          if (!read || !read.ok) throw new Error(read && read.error === 'none' ? 'No project there (a folder with its .json file, or a .json file).' : 'The project could not be read.');
          const opened = await callWindow(target.id, { op: 'call', tool: '_open_project', internal: true, args: { dir: read.dir, name: read.name, text: read.text }, allowWrite: true });
          return { id, ok: true, result: opened };
        }
        if (req.tool === 'save_project') {
          delete args.parent;
          delete args.name;
          if (args.path !== undefined) {
            needWrite();
            if (!allowParent) throw new Error('Not available here.');
            const full = sharedPath(settings.allowedDir, args.path, true);
            allowParent(target.id, path.dirname(full));
            delete args.path;
            args.parent = path.dirname(full);
            args.name = path.basename(full);
          }
        }
        if (READ_TOOLS.has(req.tool)) readInto(args, settings.allowedDir);
        if (req.tool === 'batch' && Array.isArray(args.calls)) {
          args.calls = args.calls.map((c) => {
            if (!c || typeof c !== 'object' || typeof c.tool !== 'string') throw new Error('Each call of a batch is { tool, args }.');
            if (isInternal(c.tool) || BATCH_REFUSED.has(c.tool)) throw new Error(`${c.tool} cannot be used inside a batch.`);
            const inner = c.args && typeof c.args === 'object' && !Array.isArray(c.args) ? { ...c.args } : {};
            delete inner.window;
            if (READ_TOOLS.has(c.tool)) readInto(inner, settings.allowedDir);
            return { tool: c.tool, args: inner };
          });
        }
        let outFile = null;
        if (req.tool === 'export_data' && args.path !== undefined) {
          outFile = sharedPath(settings.allowedDir, args.path, true);
          args.output = outputExt(outFile);
          delete args.path;
        }
        if (!settings.allowWrite) {
          // changes are off: only a tool the page itself lists as read-only may run
          const known = (await callWindow(target.id, { op: 'list' })).tools || [];
          const tool = known.find((t) => t.name === req.tool);
          if (!tool) throw new Error(`Unknown tool: ${req.tool}`);
          if (tool.write !== false) throw new Error('Changes by agents are not allowed: the user turns this on in the settings of Smith Chart (MCP).');
        }
        const result = await callWindow(target.id, { op: 'call', tool: req.tool, args, allowWrite: Boolean(settings.allowWrite) });
        if (outFile) return { id, ok: true, result: { ok: true, path: outFile, bytes: await writeOut(outFile, result, svgToPdf) } };
        return { id, ok: true, result };
      }
      throw new Error('Unknown request.');
    } catch (err) {
      return { id, ok: false, error: String((err && err.message) || err).split('\n')[0] };
    }
  };
}

/** Listens on the loopback interface; every line is one request. Resolves { port, close }. */
function listen(handle, { port = 0 } = {}) {
  const server = net.createServer((socket) => {
    let buffer = '';
    socket.setEncoding('utf8');
    socket.on('error', () => socket.destroy());
    socket.on('data', (chunk) => {
      buffer += chunk;
      if (buffer.length > MAX_LINE) { socket.destroy(); return; }
      let cut;
      while ((cut = buffer.indexOf('\n')) >= 0) {
        const line = buffer.slice(0, cut);
        buffer = buffer.slice(cut + 1);
        if (!line.trim()) continue;
        let req = null;
        try { req = JSON.parse(line); } catch (err) { /* answered below */ }
        Promise.resolve(handle(req)).then((res) => { if (!socket.destroyed) socket.write(`${JSON.stringify(res)}\n`); });
      }
    });
  });
  return new Promise((resolve, reject) => {
    server.once('error', reject);
    server.listen(port, HOST, () => {
      const sockets = new Set();
      server.on('connection', (s) => { sockets.add(s); s.on('close', () => sockets.delete(s)); });
      resolve({
        port: server.address().port,
        close: () => new Promise((done) => { for (const s of sockets) s.destroy(); server.close(() => done()); }),
      });
    });
  });
}

/** Writes `text` to `file` for the user only. */
const writePrivate = (file, text) => {
  fs.mkdirSync(path.dirname(file), { recursive: true, mode: 0o700 });
  fs.writeFileSync(file, text, { mode: 0o600 });
  try { fs.chmodSync(file, 0o600); } catch (err) { /* not supported on this system */ }
};

/** Quotes for the configuration snippets shown to the user. */
const snippets = (bridge) => ({
  claude: `claude mcp add smith-chart -- node ${JSON.stringify(bridge)}`,
  codex: `[mcp_servers.smith-chart]\ncommand = "node"\nargs = [${JSON.stringify(bridge)}]`,
  json: JSON.stringify({ mcpServers: { 'smith-chart': { command: 'node', args: [bridge] } } }, null, 2),
});

function setupMcp({ windows, focusedWindow, isAppWindow, rootOf, windowOf, sameDocument, indexFile, userData, prepareOpen, allowParent, openWindow, closeWindow }) {
  const { BrowserWindow, app, ipcMain, dialog } = require('electron');
  const settingsFile = path.join(userData, 'mcp-settings.json');
  const readSettings = () => {
    try {
      const raw = JSON.parse(fs.readFileSync(settingsFile, 'utf8'));
      return { enabled: raw.enabled === true, allowWrite: raw.allowWrite === true, allowedDir: typeof raw.allowedDir === 'string' ? raw.allowedDir : '' };
    } catch (err) {
      return { enabled: false, allowWrite: false, allowedDir: '' };     // off until the user turns it on
    }
  };
  let settings = readSettings();
  let running = null;                                    // { port, close }
  let token = null;
  const pending = new Map();                             // request id -> { resolve, reject, timer, contentsId }
  let nextId = 1;
  const watched = new WeakSet();

  const callWindow = (winId, message) => new Promise((resolve, reject) => {
    const win = [...windows()].find((w) => !w.isDestroyed() && w.webContents.id === winId);
    if (!win) { reject(new Error(`No window ${winId}.`)); return; }
    if (win.webContents.isLoading()) { reject(new Error('The window is still loading: try again.')); return; }
    const reqId = nextId++;
    const timer = setTimeout(() => { pending.delete(reqId); reject(new Error('The window did not answer in time.')); }, CALL_TIMEOUT_MS);
    pending.set(reqId, { resolve, reject, timer, contentsId: winId });
    if (!watched.has(win)) {
      watched.add(win);
      const drop = () => {
        for (const [k, e] of pending) if (e.contentsId === winId) { clearTimeout(e.timer); pending.delete(k); e.reject(new Error('The window was closed or reloaded.')); }
      };
      win.webContents.once('destroyed', drop);           // win is a tab of main.js, not a BrowserWindow: no events of its own
      win.webContents.on('did-start-navigation', (_e, _url, _inPlace, isMainFrame) => { if (isMainFrame) drop(); });
    }
    win.webContents.send('mcp:request', reqId, message);
  });

  const fromApp = (event) => {
    const win = windowOf(event.sender);
    const frame = event.senderFrame;
    return Boolean(win && isAppWindow(win) && frame && frame === win.webContents.mainFrame && sameDocument(frame.url, indexFile));
  };
  ipcMain.handle('mcp:reply', (event, reqId, answer) => {
    const entry = pending.get(reqId);
    if (!entry || !fromApp(event) || event.sender.id !== entry.contentsId) return;
    clearTimeout(entry.timer);
    pending.delete(reqId);
    if (answer && answer.ok) entry.resolve(answer.result);
    else entry.reject(new Error((answer && answer.error) || 'The window refused the request.'));
  });

  const listWindows = () => {
    const focused = focusedWindow();
    return [...windows()].filter((w) => !w.isDestroyed()).map((w) => ({
      id: w.webContents.id, title: w.getTitle(), project: rootOf(w.webContents.id) || null, focused: w === focused,
    }));
  };

  /** A vector PDF of an SVG: a hidden window prints it on a page of the same size (1 px = 1/96 inch). */
  const svgToPdf = async (svg, w, h) => {
    const win = new BrowserWindow({ show: false, webPreferences: { sandbox: true, javascript: false } });
    try {
      const body = svg.replace(/^<\?xml[^>]*\?>\s*/, '');
      await win.loadURL(`data:text/html;charset=utf-8,${encodeURIComponent(`<!DOCTYPE html><meta charset="utf-8"><style>@page{margin:0}html,body{margin:0;background:none}svg{display:block}</style>${body}`)}`);
      return await win.webContents.printToPDF({ pageSize: { width: w / 96, height: h / 96 }, printBackground: true, margins: { marginType: 'none' } });
    } finally { win.destroy(); }
  };

  const bridgeFile = path.join(SHARED_DIR(), 'mcp-bridge.js');
  const start = async () => {
    if (running) return;
    token = crypto.randomBytes(32).toString('hex');
    const handle = createMcpHost({ token, windows: listWindows, callWindow, getSettings: () => settings, svgToPdf, prepareOpen, allowParent, openWindow, closeWindow });
    running = await listen(handle);
    // the bridge inside the application archive cannot be run by an agent: keep a copy
    fs.mkdirSync(SHARED_DIR(), { recursive: true, mode: 0o700 });
    fs.copyFileSync(path.join(__dirname, 'mcp-bridge.js'), bridgeFile);
    writePrivate(path.join(SHARED_DIR(), 'mcp.json'), JSON.stringify({ host: HOST, port: running.port, token, pid: process.pid, version: app.getVersion() }));
  };
  const stop = async () => {
    const current = running;
    running = null;
    token = null;
    try { fs.unlinkSync(path.join(SHARED_DIR(), 'mcp.json')); } catch (err) { /* already gone */ }
    for (const [reqId, entry] of pending) { clearTimeout(entry.timer); entry.reject(new Error('The MCP server stopped.')); pending.delete(reqId); }
    if (current) await current.close();
  };
  const state = () => ({
    ...settings, running: Boolean(running), port: running ? running.port : 0, bridge: bridgeFile, snippets: snippets(bridgeFile),
  });
  let queue = Promise.resolve();                         // start and stop never overlap
  const apply = () => {
    queue = queue.catch(() => {}).then(async () => {
      if (settings.enabled && !running) await start();
      else if (!settings.enabled && running) await stop();
    });
    return queue;
  };

  ipcMain.handle('mcp:choose-dir', async (event) => {
    if (!fromApp(event)) return null;
    const win = windowOf(event.sender).host;
    const answer = await dialog.showOpenDialog(win, { properties: ['openDirectory', 'createDirectory'], defaultPath: settings.allowedDir || undefined });
    return answer.canceled || !answer.filePaths.length ? null : answer.filePaths[0];
  });
  ipcMain.handle('mcp:get', (event) => (fromApp(event) ? state() : null));
  ipcMain.handle('mcp:set', async (event, patch) => {
    if (!fromApp(event) || !patch || typeof patch !== 'object') return null;
    const next = { ...settings };
    if (typeof patch.enabled === 'boolean') next.enabled = patch.enabled;
    if (typeof patch.allowWrite === 'boolean') next.allowWrite = patch.allowWrite;
    if (typeof patch.allowedDir === 'string') next.allowedDir = patch.allowedDir.length <= 1024 && !/[\u0000-\u001f]/.test(patch.allowedDir) ? patch.allowedDir : '';
    settings = next;
    fs.mkdirSync(userData, { recursive: true });
    fs.writeFileSync(settingsFile, JSON.stringify(settings));
    try { await apply(); } catch (err) { settings = { ...settings, enabled: false }; return { ...state(), error: String((err && err.message) || err) }; }
    return state();
  });
  app.on('will-quit', () => { stop(); });
  return apply().catch(() => { settings = { ...settings, enabled: false }; });
}

module.exports = { sharedPath, writeOut, createMcpHost, listen, setupMcp, snippets, HOST_TOOLS, SHARED_DIR };
