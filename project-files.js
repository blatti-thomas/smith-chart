'use strict';
// Project folder of the desktop application.
//
// A project lives in its own folder "Name/": Name.json plus the exports (images/, data/,
// netlists/). The page cannot touch the disk itself: it asks this module through preload.js
// (window.smithDesktop.project). The module keeps one open folder (root) and writes only inside
// it.
//
// The main process alone decides which folders may be opened or written:
// - a folder becomes the root only after the user picked it in a native dialog (open, or the
//   location of a new project), or picked it earlier: the recent folders are kept here, in
//   userData/recent-projects.json, and the list the page shows is for display only;
// - opening is done in two steps: read (the page receives the text and checks it), then
//   activate; a project the page cannot read never changes the root;
// - every write names the folder the page believes is open; a write for another folder is
//   refused, so a late save of the previous project never lands in the new one.
//
// Every handler answers an object: { ok: true, ... } or { ok: false, error } where error is a
// short code the page translates (exists, name, parent, path, none, root, denied, write, io).
//
// Everything except setupProjectFiles() runs without Electron, so tests.mjs checks it under
// plain Node.
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const { pathToFileURL, fileURLToPath } = require('url');

const NAME_MAX = 100;
const SEGMENT_MAX = 255;                 // one file or folder name inside the project
const RECENT_MAX = 8;
const MAX_WRITE = 64 * 1024 * 1024;      // one file written by the page, 64 MB at most
const MAX_READ = 16 * 1024 * 1024;       // a project file larger than this is not a project

/** True if `name` can be used as a file or folder name on Windows, macOS and Linux: no
 *  forbidden or control character (":" also excludes NTFS alternate streams), no space at
 *  either end, no final dot, no device name of Windows (with or without extension). */
const validSegment = (name, max = SEGMENT_MAX) => typeof name === 'string'
  && name.length > 0 && name.length <= max
  && name === name.trim()
  && !/[<>:"/\\|?*\u0000-\u001f]/.test(name)
  && !/\.$/.test(name)
  && !/^(con|prn|aux|nul|com[1-9]|lpt[1-9])(\..*)?$/i.test(name);

/** Project name: same rule as io.checkProjectName in index.html. */
const validName = (name) => validSegment(name, NAME_MAX);

/** Absolute path of `rel` inside the folder `root`, or null when `rel` is not a plain relative
 *  path that stays inside it: absolute paths (POSIX, Windows, UNC, drive-relative), "..",
 *  empty segments, NUL characters and any segment that is not a valid name are refused, then
 *  the resolved path is checked again. Links are checked by prepareTarget. */
const resolveInside = (root, rel, p = path) => {
  if (typeof root !== 'string' || !root || typeof rel !== 'string' || !rel) return null;
  if (rel.includes('\0') || rel.length > 1024) return null;
  if (path.posix.isAbsolute(rel) || path.win32.isAbsolute(rel) || /^[a-zA-Z]:/.test(rel)) return null;
  const parts = rel.split(/[\\/]/);
  if (parts.some((s) => s === '' || s === '.' || s === '..' || !validSegment(s))) return null;
  const base = p.resolve(root);
  const full = p.resolve(base, ...parts);
  return full.startsWith(base.endsWith(p.sep) ? base : base + p.sep) ? full : null;
};

const lstatOrNull = (file, f) => {
  try { return f.lstatSync(file); } catch (err) { if (err.code === 'ENOENT') return null; throw err; }
};
const isInside = (dir, base) => dir === base || dir.startsWith(base.endsWith(path.sep) ? base : base + path.sep);

/** Path where `rel` may be written inside `root`, creating the missing folders, or null.
 *  The folders are walked one by one from the real path of the root: a folder or a target
 *  that is a link (symbolic link or junction) is refused before anything is created through
 *  it, and the real path of the target's folder must still be inside the real root. */
const prepareTarget = (root, rel, f = fs) => {
  if (!resolveInside(root, rel)) return null;
  const realRoot = f.realpathSync(root);
  const parts = rel.split(/[\\/]/);
  let dir = realRoot;
  for (const seg of parts.slice(0, -1)) {
    dir = path.join(dir, seg);
    const st = lstatOrNull(dir, f);
    if (!st) f.mkdirSync(dir);
    else if (st.isSymbolicLink() || !st.isDirectory()) return null;
  }
  const target = path.join(dir, parts[parts.length - 1]);
  const st = lstatOrNull(target, f);
  if (st && (st.isSymbolicLink() || !st.isFile())) return null;
  return isInside(f.realpathSync(dir), realRoot) ? target : null;
};

/** Size in bytes of what the page sends: UTF-8 length of a string, length of bytes, or null. */
const byteLength = (data) => {
  if (typeof data === 'string') return Buffer.byteLength(data, 'utf8');
  if (data instanceof Uint8Array) return data.byteLength;
  return null;
};

const pause = (ms) => Atomics.wait(new Int32Array(new SharedArrayBuffer(4)), 0, 0, ms);
const RETRY_CODES = new Set(['EPERM', 'EBUSY', 'EACCES']);

/** Writes `data` (string as UTF-8, or bytes) to `full` through a temporary file, so that an
 *  interrupted write never leaves a truncated file behind. The rename is tried again a few
 *  times when Windows refuses it for a moment (antivirus, indexer, synchronization); the
 *  temporary file is removed whatever happens. */
const writeAtomic = (full, data, f = fs, { retries = 5, delay = 40 } = {}) => {
  const tmp = `${full}.${crypto.randomBytes(4).toString('hex')}.tmp`;
  try {
    f.writeFileSync(tmp, typeof data === 'string' ? data : Buffer.from(data.buffer, data.byteOffset, data.byteLength), { flag: 'wx' });
    for (let attempt = 0; ; attempt += 1) {
      try {
        f.renameSync(tmp, full);
        return;
      } catch (err) {
        if (!RETRY_CODES.has(err.code) || attempt >= retries) throw err;
        pause(delay);
      }
    }
  } finally {
    try { if (f.existsSync(tmp)) f.unlinkSync(tmp); } catch (err) { /* nothing more to do */ }
  }
};

/** Project file of a folder: "<folder name>.json" if present, else the only .json file. */
const projectFileOf = (dir) => {
  const own = path.join(dir, `${path.basename(dir)}.json`);
  if (fs.existsSync(own)) return own;
  const json = fs.readdirSync(dir).filter((f) => f.toLowerCase().endsWith('.json'));
  return json.length === 1 ? path.join(dir, json[0]) : null;
};

/** { dir, name, text } of the project at `target` (a project folder or its .json file). */
const readProject = (target) => {
  const stat = fs.statSync(target);
  const file = stat.isDirectory() ? projectFileOf(target) : target;
  if (!file || !file.toLowerCase().endsWith('.json')) return null;
  if (fs.statSync(file).size > MAX_READ) return null;
  return {
    dir: path.dirname(file),
    name: path.basename(file, path.extname(file)),
    text: fs.readFileSync(file, 'utf8'),
  };
};

const sameFile = (a, b) => (process.platform === 'win32' || process.platform === 'darwin'
  ? a.toLowerCase() === b.toLowerCase() : a === b);

/** True if `url` is the page `file` itself (query and fragment ignored). */
const sameDocument = (url, file) => {
  try {
    const u = new URL(url);
    if (u.protocol !== 'file:') return false;
    u.hash = '';
    u.search = '';
    return u.href === pathToFileURL(file).href || sameFile(fileURLToPath(u), path.resolve(file));
  } catch (err) {
    return false;
  }
};

/** Recent folders, shared by the stores of every window; kept in `stateFile` (none: memory only). */
function createRecents({ stateFile = null } = {}) {
  const load = () => {
    try {
      const list = JSON.parse(fs.readFileSync(stateFile, 'utf8')).recent;
      return Array.isArray(list)
        ? list.filter((d) => typeof d === 'string' && path.isAbsolute(d)).map((d) => path.resolve(d)).slice(0, RECENT_MAX)
        : [];
    } catch (err) {
      return [];
    }
  };
  let list = stateFile ? load() : [];
  return {
    list: () => [...list],
    has: (dir) => list.some((d) => sameFile(d, dir)),
    remove(dir) {
      list = list.filter((d) => !sameFile(d, dir));
      if (stateFile) {
        fs.mkdirSync(path.dirname(stateFile), { recursive: true });
        writeAtomic(stateFile, JSON.stringify({ recent: list }, null, 2));
      }
    },
    clear() {
      list = [];
      if (stateFile) {
        fs.mkdirSync(path.dirname(stateFile), { recursive: true });
        writeAtomic(stateFile, JSON.stringify({ recent: list }, null, 2));
      }
    },
    add(dir) {
      list = [dir, ...list.filter((d) => !sameFile(d, dir))].slice(0, RECENT_MAX);
      if (stateFile) {
        fs.mkdirSync(path.dirname(stateFile), { recursive: true });
        writeAtomic(stateFile, JSON.stringify({ recent: list }, null, 2));
      }
    },
  };
}

/** Open folder and rules of the handlers for one window, without Electron.
 *  stateFile: JSON file keeping the recent folders (none: kept in memory only);
 *  recents: recent folders shared with the other windows (default: made from stateFile);
 *  isOpenElsewhere(dir): true if another window already has this folder open. */
function createProjectStore({ stateFile = null, recents = null, isOpenElsewhere = () => false, maxWrite = MAX_WRITE } = {}) {
  let root = null;                                   // open project folder
  let pending = null;                                // folder read, waiting for activate()
  const parents = new Set();                         // folders where a project may be created
  const shared = recents || createRecents({ stateFile });
  const isRecent = (dir) => shared.has(dir);
  const remember = (dir) => shared.add(dir);
  const read = (target) => {
    const project = readProject(target);
    if (!project) return { ok: false, error: 'none' };
    pending = path.resolve(project.dir);
    return { ok: true, ...project, dir: pending };
  };

  return {
    get root() { return root; },
    recent: () => shared.list(),
    clearRecent: () => { shared.clear(); return { ok: true }; },
    addParent: (dir) => { parents.add(path.resolve(dir)); },
    /** A file or folder the user picked in a native dialog. */
    read,
    /** A recent folder named by the page: only one this process remembers. */
    readRecent(dir) {
      if (typeof dir !== 'string' || !path.isAbsolute(dir)) return { ok: false, error: 'none' };
      const full = path.resolve(dir);
      if (!isRecent(full)) return { ok: false, error: 'denied' };
      if (!fs.existsSync(full) || !fs.statSync(full).isDirectory()) return { ok: false, error: 'none' };
      return read(full);
    },
    /** The page could read the project last returned by read(): its folder becomes the root. */
    activate(dir) {
      if (typeof dir !== 'string' || !pending || !sameFile(path.resolve(dir), pending)) return { ok: false, error: 'denied' };
      if (isOpenElsewhere(pending)) return { ok: false, error: 'open' };   // one window per project
      root = pending;
      pending = null;
      remember(root);
      return { ok: true, dir: root };
    },
    create(parent, name) {
      if (!validName(name)) return { ok: false, error: 'name' };
      if (typeof parent !== 'string' || !parent) return { ok: false, error: 'parent' };
      const base = path.resolve(parent);
      if (!parents.has(base)) return { ok: false, error: 'parent' };   // only a folder the user chose
      const dir = path.join(base, name);
      if (fs.existsSync(path.join(dir, `${name}.json`))) return { ok: false, error: 'exists' };
      const st = lstatOrNull(dir, fs);
      if (st && (st.isSymbolicLink() || !st.isDirectory())) return { ok: false, error: 'path' };
      if (isOpenElsewhere(dir)) return { ok: false, error: 'open' };
      fs.mkdirSync(dir, { recursive: true });
      root = dir;
      pending = null;
      remember(dir);
      return { ok: true, dir };
    },
    /** Writes `rel` in the open folder, which must be `expected`. */
    write(expected, rel, data) {
      if (!root) return { ok: false, error: 'none' };
      if (typeof expected !== 'string' || !expected || !sameFile(path.resolve(expected), root)) return { ok: false, error: 'root' };
      const size = byteLength(data);
      if (size === null || size > maxWrite) return { ok: false, error: 'write' };
      // the folder was deleted or moved while the project stayed open: it is made again (its parent must exist)
      if (!fs.existsSync(root) && fs.existsSync(path.dirname(root))) fs.mkdirSync(root);
      const full = prepareTarget(root, rel);
      if (!full) return { ok: false, error: 'path' };
      writeAtomic(full, data);
      return { ok: true };
    },
    /** Renames the open project: its folder becomes `newName/`, `oldName.json` becomes `newName.json`
     *  and the netlists named after the project follow. The rest of the folder is kept as it is. */
    rename(expected, oldName, newName) {
      if (!root) return { ok: false, error: 'none' };
      if (typeof expected !== 'string' || !expected || !sameFile(path.resolve(expected), root)) return { ok: false, error: 'root' };
      if (!validName(newName) || !validName(oldName)) return { ok: false, error: 'name' };
      const dir = path.join(path.dirname(root), newName);
      const same = sameFile(dir, root);
      if (!same && fs.existsSync(dir)) return { ok: false, error: 'exists' };
      if (!same || dir !== root) fs.renameSync(root, dir);          // also changes the case of the name
      const from = root;
      root = dir;
      shared.remove(from);
      remember(dir);
      for (const ext of ['.json', '.cir', '.ckt']) {
        const rel = ext === '.json' ? [''] : ['netlists/'];
        const src = path.join(dir, `${rel[0]}${oldName}${ext}`);
        const dst = path.join(dir, `${rel[0]}${newName}${ext}`);
        if (src !== dst && fs.existsSync(src) && (!fs.existsSync(dst) || sameFile(src, dst))) fs.renameSync(src, dst);
      }
      return { ok: true, dir };
    },
    close() {
      root = null;
      pending = null;
      return { ok: true };
    },
  };
}

/** windowOf(webContents): the BrowserWindow of a page; isAppWindow(win): true for a window of
 *  the application. One store per window, created on first use and dropped when it closes. */
function setupProjectFiles({ windowOf, isAppWindow }) {
  const { app, dialog, ipcMain, shell } = require('electron');
  const INDEX = path.join(__dirname, 'index.html');
  const recents = createRecents({ stateFile: path.join(app.getPath('userData'), 'recent-projects.json') });
  const stores = new Map();                          // webContents id -> { store, win }
  const holderOf = (dir, except) => {
    for (const [id, entry] of stores) {
      if (id !== except && entry.store.root && sameFile(entry.store.root, dir)) return entry;
    }
    return null;
  };
  const entryFor = (contents) => {
    const id = contents.id;
    let entry = stores.get(id);
    if (!entry) {
      const win = windowOf(contents);
      entry = { win, store: createProjectStore({ recents, isOpenElsewhere: (dir) => Boolean(holderOf(dir, id)) }) };
      stores.set(id, entry);
      if (win) win.once('closed', () => stores.delete(id));
    }
    return entry;
  };
  const entryOf = (event) => entryFor(event.sender);

  const owner = (event) => {
    const win = windowOf(event.sender);
    return win && !win.isDestroyed() ? win : undefined;
  };
  // Only the application page, in the main frame of an application window, may use the disk.
  const fromApp = (event) => {
    const win = owner(event);
    const frame = event.senderFrame;
    return Boolean(win && isAppWindow(win) && frame && frame === win.webContents.mainFrame && sameDocument(frame.url, INDEX));
  };
  const fail = (err) => ({ ok: false, error: 'io', message: String((err && err.message) || err).split('\n')[0] });
  // fn(ctx, ...args) with ctx = { store, win, event }
  const guarded = (fn) => (event, ...args) => {
    if (!fromApp(event)) return { ok: false, error: 'denied' };
    try {
      return fn({ store: entryOf(event).store, win: owner(event), event }, ...args);
    } catch (err) {
      return fail(err);
    }
  };
  const handle = (channel, fn) => {
    const run = guarded(fn);
    ipcMain.handle(channel, async (event, ...args) => {
      try { return await run(event, ...args); } catch (err) { return fail(err); }
    });
  };
  const documents = (store) => {
    const dir = app.getPath('documents');
    store.addParent(dir);
    return dir;
  };

  handle('project:default-dir', ({ store }) => ({ ok: true, dir: documents(store) }));

  handle('project:pick-dir', async ({ store, win }, start) => {
    const res = await dialog.showOpenDialog(win, {
      defaultPath: typeof start === 'string' && start ? start : documents(store),
      properties: ['openDirectory', 'createDirectory'],
    });
    if (res.canceled || !res.filePaths.length) return { ok: false, error: 'cancel' };
    const dir = path.resolve(res.filePaths[0]);
    store.addParent(dir);
    return { ok: true, dir };
  });

  handle('project:create', ({ store }, parent, name) => {
    documents(store);
    return store.create(parent, name);
  });

  handle('project:write', ({ store }, expected, rel, data) => store.write(expected, rel, data));
  // Last save while the window closes: synchronous, so it ends before the page goes away.
  ipcMain.on('project:write-sync', (event, expected, rel, data) => {
    event.returnValue = guarded(({ store }, e, r, d) => store.write(e, r, d))(event, expected, rel, data);
  });

  handle('project:open', async ({ store, win }, folder) => {
    const start = store.root || documents(store);
    const res = await dialog.showOpenDialog(win, folder
      ? { defaultPath: start, properties: ['openDirectory'] }
      : { defaultPath: start, properties: ['openFile'], filters: [{ name: 'Smith project', extensions: ['json'] }] });
    if (res.canceled || !res.filePaths.length) return { ok: false, error: 'cancel' };
    return store.read(res.filePaths[0]);
  });

  handle('project:open-path', ({ store }, dir) => store.readRecent(dir));
  handle('project:activate', ({ store, event }, dir) => {
    const res = store.activate(dir);
    if (!res.ok && res.error === 'open') {
      // already open in another window: bring that one forward
      const holder = holderOf(path.resolve(dir), event.sender.id);
      if (holder && holder.win && !holder.win.isDestroyed()) {
        if (holder.win.isMinimized()) holder.win.restore();
        holder.win.focus();
      }
    }
    return res;
  });
  handle('project:close', ({ store }) => store.close());
  handle('project:rename', ({ store }, expected, oldName, newName) => store.rename(expected, oldName, newName));
  handle('project:clear-recent', ({ store }) => store.clearRecent());

  handle('project:reveal', async ({ store }) => {
    if (!store.root) return { ok: false, error: 'none' };
    const err = await shell.openPath(store.root);
    return err ? { ok: false, error: 'io', message: err } : { ok: true };
  });

  // the folder open in a window, for the MCP window list
  return {
    rootOf: (id) => (stores.has(id) ? stores.get(id).store.root : null),
    /** For the MCP host, which checked that `target` is inside the folder shared with agents: reads a project
     *  for the window `id`; the page then opens it with project:activate, as for a file the user picked. */
    prepareOpen(id, target) {
      const contents = require('electron').webContents.fromId(id);
      if (!contents || contents.isDestroyed()) return { ok: false, error: 'none' };
      try { return entryFor(contents).store.read(target); } catch (err) { return fail(err); }
    },
    /** A folder inside the shared folder where an agent may create a project for the window `id`. */
    allowParent(id, dir) {
      const contents = require('electron').webContents.fromId(id);
      if (contents && !contents.isDestroyed()) entryFor(contents).store.addParent(dir);
    },
  };
}

module.exports = {
  setupProjectFiles, createProjectStore, createRecents, resolveInside, prepareTarget, writeAtomic, byteLength,
  validName, validSegment, readProject, sameDocument,
};
