// tests-mcp.mjs — tests of the MCP access (mcp-host.js, mcp-bridge.js) and of the tool registry
// of index.html. Run with:  node tests-mcp.mjs        (Node >= 18, no dependency)
//
// The page itself (the handlers of MCP_TOOLS) needs a browser: what is checked here is the routing
// and the rules of the host, the bridge on a real stdio pipe, and that the registry keeps up with
// the application (every FILE_ACTIONS entry is covered by a tool or excluded with a reason).
import { readFileSync } from 'node:fs';
import { spawn } from 'node:child_process';
import { EventEmitter } from 'node:events';
import net from 'node:net';
import { dirname, join } from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const html = readFileSync(join(here, 'index.html'), 'utf8');
const { createMcpHost, listen } = createRequire(import.meta.url)('./mcp-host.js');

let passed = 0;
const failures = [];
const test = async (name, fn) => {
  try {
    await fn();
    passed += 1;
    console.log(`  ok    ${name}`);
  } catch (err) {
    failures.push(name);
    console.log(`  FAIL  ${name}\n        ${err.message}`);
  }
};
const ok = (cond, msg) => { if (!cond) throw new Error(msg); };
const same = (a, b, label = '') => { if (JSON.stringify(a) !== JSON.stringify(b)) throw new Error(`${label} expected ${JSON.stringify(b)}, got ${JSON.stringify(a)}`); };

console.log('\nMCP');

/* --- the registry follows the application ------------------------------------------------- */

const appBlock = /<script id="smith-app">([\s\S]*?)<\/script>/.exec(html)[1];
const fileActions = new Set([
  ...[...(/const FILE_ACTIONS = \{([\s\S]*?)\n  \};/.exec(appBlock)[1]).matchAll(/^    '(f-[a-z]+)':/gm)].map((m) => m[1]),
  ...[...appBlock.matchAll(/FILE_ACTIONS\['(f-[a-z]+)'\] =/g)].map((m) => m[1]),
]);
const registry = /const MCP_TOOLS = \[([\s\S]*?)\n  \];/.exec(appBlock)[1];
const toolNames = [...registry.matchAll(/^ {6}name: '([a-z_]+)'/gm)].map((m) => m[1]);
const covered = new Set([...registry.matchAll(/covers: \[([^\]]*)\]/g)].flatMap((m) => [...m[1].matchAll(/'(f-[a-z]+)'/g)].map((x) => x[1])));
const excluded = Object.fromEntries([...(/const MCP_NOT_EXPOSED = \{([\s\S]*?)\n  \};/.exec(appBlock)[1]).matchAll(/'(f-[a-z]+)': '([^']+)'/g)].map((m) => [m[1], m[2]]));

await test('tool registry: every File menu action has a tool or a written reason not to', () => {
  ok(fileActions.size >= 10, `only ${fileActions.size} actions found: the pattern no longer matches`);
  const missing = [...fileActions].filter((a) => !covered.has(a) && !excluded[a]);
  ok(!missing.length, `no MCP tool for ${missing.join(', ')}: add a tool (covers) or an entry of MCP_NOT_EXPOSED in index.html`);
});

await test('tool registry: no stale entry (covered or excluded actions still exist)', () => {
  const stale = [...covered, ...Object.keys(excluded)].filter((a) => !fileActions.has(a));
  ok(!stale.length, `unknown actions: ${stale.join(', ')}`);
  ok(![...covered].some((a) => excluded[a]), 'an action is both covered and excluded');
});

await test('tool registry: unique names, description and schema on each tool, writes marked', () => {
  ok(toolNames.length >= 10, `${toolNames.length} tools found`);
  same(new Set(toolNames).size, toolNames.length, 'unique names');
  const entries = registry.split(/\n    \{\n/).slice(1);
  same(entries.length, toolNames.length, 'entries');
  for (const e of entries) {
    ok(/description: /.test(e) && /inputSchema: /.test(e) && /write: (true|false)/.test(e) && /run: /.test(e), `incomplete tool:\n${e.slice(0, 80)}`);
  }
  ok(!toolNames.includes('list_windows'), 'list_windows belongs to the host');
});

/* --- routing and rules of the host ---------------------------------------------------------- */

const TOKEN = 'secret-token';
const TOOLS = [
  { name: 'get_project', description: 'read', inputSchema: { type: 'object', properties: {} }, write: false },
  { name: 'add_element', description: 'write', inputSchema: { type: 'object', properties: { kind: { type: 'string' } } }, write: true },
];
const makeHost = (settings, wins) => {
  const calls = [];
  const handle = createMcpHost({
    token: TOKEN,
    windows: () => wins,
    getSettings: () => settings,
    callWindow: async (id, message) => {
      calls.push({ id, message });
      if (message.op === 'list') return { tools: TOOLS };
      if (message.args && message.args.message === 'boom') throw new Error('page failed');
      return { echo: message.tool, args: message.args, allowWrite: message.allowWrite };
    },
  });
  return { handle, calls };
};
const W1 = { id: 1, title: 'A', project: '/p/A', focused: false };
const W2 = { id: 2, title: 'B', project: null, focused: true };

await test('host: refuses a wrong token and a stopped server', async () => {
  const { handle } = makeHost({ enabled: true, allowWrite: true }, [W1]);
  same((await handle({ id: 1, token: 'nope', op: 'list' })).ok, false, 'wrong token');
  same((await handle({ id: 1, op: 'list' })).ok, false, 'no token');
  same((await handle(null)).ok, false, 'not an object');
  const off = makeHost({ enabled: false, allowWrite: true }, [W1]);
  const res = await off.handle({ id: 1, token: TOKEN, op: 'list' });
  ok(!res.ok && /turned off/.test(res.error), 'server off');
});

await test('host: the list adds list_windows and a window argument to every tool', async () => {
  const { handle } = makeHost({ enabled: true, allowWrite: false }, [W1, W2]);
  const res = await handle({ id: 7, token: TOKEN, op: 'list' });
  ok(res.ok && res.id === 7, 'ok');
  same(res.result.tools.map((t) => t.name), ['list_windows', 'new_window', 'close_window', 'open_project', 'get_project', 'add_element']);
  ok(res.result.tools[4].inputSchema.properties.window.type === 'integer', 'window argument');
  ok(res.result.tools[5].inputSchema.properties.kind, 'own arguments kept');
});

await test('host: window choice (named, focused, only one) and list_windows', async () => {
  const two = makeHost({ enabled: true, allowWrite: true }, [W1, W2]);
  same((await two.handle({ token: TOKEN, op: 'call', tool: 'get_project', args: {} })).ok, true);
  same(two.calls.at(-1).id, 2, 'focused window by default');
  await two.handle({ token: TOKEN, op: 'call', tool: 'get_project', args: { window: 1 } });
  same(two.calls.at(-1).id, 1, 'named window');
  same('window' in two.calls.at(-1).message.args, false, 'window removed from the arguments');
  const bad = await two.handle({ token: TOKEN, op: 'call', tool: 'get_project', args: { window: 9 } });
  ok(!bad.ok && /No window 9/.test(bad.error), 'unknown window');
  const one = makeHost({ enabled: true, allowWrite: true }, [W1]);
  await one.handle({ token: TOKEN, op: 'call', tool: 'get_project' });
  same(one.calls.at(-1).id, 1, 'only window');
  const listed = await two.handle({ token: TOKEN, op: 'call', tool: 'list_windows' });
  same(listed.result.map((w) => w.id), [1, 2]);
  const none = await makeHost({ enabled: true, allowWrite: true }, []).handle({ token: TOKEN, op: 'call', tool: 'get_project' });
  ok(!none.ok && /No window is open/.test(none.error), 'no window');
});

await test('host: the write permission travels with every call, a failing page is an error', async () => {
  const locked = makeHost({ enabled: true, allowWrite: false }, [W1]);
  const res = await locked.handle({ token: TOKEN, op: 'call', tool: 'add_element', args: { kind: 'L' } });
  ok(!res.ok && /not allowed/.test(res.error), 'the host refuses a write tool itself');
  same(locked.calls.some((c) => c.message.op === 'call'), false, 'the page never saw it');
  same((await locked.handle({ token: TOKEN, op: 'call', tool: 'get_project' })).result.allowWrite, false, 'a read tool runs');
  ok(!(await locked.handle({ token: TOKEN, op: 'call', tool: 'made_up' })).ok, 'unknown tool refused');
  const open = makeHost({ enabled: true, allowWrite: true }, [W1]);
  same((await open.handle({ token: TOKEN, op: 'call', tool: 'add_element', args: {} })).result.allowWrite, true);
  const failing = await open.handle({ token: TOKEN, op: 'call', tool: 'x', args: { message: 'boom' } });
  ok(!failing.ok && /page failed/.test(failing.error), 'error forwarded');
  ok(!(await open.handle({ token: TOKEN, op: 'nope' })).ok, 'unknown op');
});

/* --- sockets and the bridge, end to end ------------------------------------------------------ */

const lineClient = (port) => new Promise((resolve) => {
  const socket = net.connect({ host: '127.0.0.1', port }, () => {
    let buffer = '';
    const waiting = [];
    socket.setEncoding('utf8');
    socket.on('data', (c) => { buffer += c; let i; while ((i = buffer.indexOf('\n')) >= 0) { waiting.shift()(JSON.parse(buffer.slice(0, i))); buffer = buffer.slice(i + 1); } });
    resolve({ ask: (m) => new Promise((r) => { waiting.push(r); socket.write(`${JSON.stringify(m)}\n`); }), close: () => socket.destroy() });
  });
});

const { handle: liveHandle } = makeHost({ enabled: true, allowWrite: true }, [W1]);
const server = await listen(liveHandle);

await test('server: loopback only, one JSON line per request, bad lines answered', async () => {
  const c = await lineClient(server.port);
  same((await c.ask({ id: 3, token: TOKEN, op: 'call', tool: 'get_project' })).result.echo, 'get_project');
  same((await c.ask({ id: 4, token: 'bad', op: 'list' })).ok, false);
  const raw = await new Promise((resolve) => {
    const s = net.connect({ host: '127.0.0.1', port: server.port }, () => s.write('not json\n'));
    s.setEncoding('utf8');
    s.once('data', (d) => { s.destroy(); resolve(JSON.parse(d)); });
  });
  same(raw.ok, false, 'invalid JSON refused');
  c.close();
});

/** Starts the bridge and returns { rpc(method, params), stop() }. */
const startBridge = (env) => {
  const child = spawn(process.execPath, [join(here, 'mcp-bridge.js')], { env: { ...process.env, ...env }, stdio: ['pipe', 'pipe', 'inherit'] });
  let buffer = '';
  const waiting = new Map();
  const notes = [];
  child.stdout.setEncoding('utf8');
  child.stdout.on('data', (c) => {
    buffer += c;
    let i;
    while ((i = buffer.indexOf('\n')) >= 0) {
      const msg = JSON.parse(buffer.slice(0, i));
      buffer = buffer.slice(i + 1);
      if (msg.id !== undefined && waiting.has(msg.id)) { waiting.get(msg.id)(msg); waiting.delete(msg.id); } else notes.push(msg);
    }
  });
  let n = 0;
  return {
    notes,
    rpc: (method, params) => new Promise((resolve) => { n += 1; waiting.set(n, resolve); child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', id: n, method, params })}\n`); }),
    notify: (method) => child.stdin.write(`${JSON.stringify({ jsonrpc: '2.0', method })}\n`),
    stop: () => child.kill(),
  };
};

await test('bridge: initialize, tools/list and tools/call go through the application', async () => {
  const b = startBridge({ SMITH_MCP_PORT: String(server.port), SMITH_MCP_TOKEN: TOKEN });
  try {
    const init = await b.rpc('initialize', { protocolVersion: '2025-03-26', capabilities: {}, clientInfo: { name: 't', version: '0' } });
    same(init.result.protocolVersion, '2025-03-26', 'version echoed');
    ok(init.result.capabilities.tools, 'tools capability');
    const odd = await b.rpc('initialize', { protocolVersion: '1999-01-01' });
    ok(/^20\d\d-/.test(odd.result.protocolVersion), 'unknown version answered with a known one');
    b.notify('notifications/initialized');
    same((await b.rpc('ping')).result, {}, 'ping');
    const list = await b.rpc('tools/list');
    same(list.result.tools.map((t) => t.name), ['list_windows', 'new_window', 'close_window', 'open_project', 'get_project', 'add_element']);
    ok(!('write' in list.result.tools[1]), 'only the MCP fields are sent to the client');
    const call = await b.rpc('tools/call', { name: 'get_project', arguments: { window: 1 } });
    same(JSON.parse(call.result.content[0].text).echo, 'get_project', 'result as JSON text');
    same(call.result.isError, false);
    const err = await b.rpc('tools/call', { name: 'x', arguments: { message: 'boom' } });
    ok(err.result.isError && /page failed/.test(err.result.content[0].text), 'tool error reported as isError');
    ok((await b.rpc('nope')).error.code === -32601, 'unknown method');
  } finally { b.stop(); }
});

await test('bridge: application not running gives a status tool, then tells the client when it appears', async () => {
  const free = await new Promise((resolve) => { const s = net.createServer().listen(0, '127.0.0.1', () => { const p = s.address().port; s.close(() => resolve(p)); }); });
  const b = startBridge({ SMITH_MCP_PORT: String(free), SMITH_MCP_TOKEN: TOKEN });
  try {
    const list = await b.rpc('tools/list');
    same(list.result.tools.map((t) => t.name), ['smith_status']);
    const st = await b.rpc('tools/call', { name: 'smith_status', arguments: {} });
    ok(st.result.isError && /Cannot reach/.test(st.result.content[0].text), 'status explains');
    const late = await listen(liveHandle, { port: free });
    try {
      for (let i = 0; i < 40 && !b.notes.some((m) => m.method === 'notifications/tools/list_changed'); i += 1) await new Promise((r) => setTimeout(r, 100));
      ok(b.notes.some((m) => m.method === 'notifications/tools/list_changed'), 'list_changed sent');
    } finally { await late.close(); }
  } finally { b.stop(); }
});

/* --- files: only the shared folder ------------------------------------------------------------ */

const fsx = await import('node:fs');
const osx = await import('node:os');
const share = fsx.mkdtempSync(join(osx.tmpdir(), 'smith-share-'));
const outside = fsx.mkdtempSync(join(osx.tmpdir(), 'smith-out-'));
fsx.writeFileSync(join(share, 'ant.s1p'), '# GHZ S MA R 50\n1 0.5 -30\n');
fsx.writeFileSync(join(outside, 'secret.s1p'), 'secret');
try { fsx.symlinkSync(join(outside, 'secret.s1p'), join(share, 'link.s1p')); } catch (err) { /* no symlink right on this system */ }
const withTools = (extra) => { const tools = [...TOOLS, ...extra]; return tools; };
const callWith = async (settings, tool, args) => {
  const calls = [];
  const handle = createMcpHost({
    token: TOKEN, windows: () => [W2], getSettings: () => settings,
    callWindow: async (id, message) => { calls.push(message); return message.op === 'list' ? { tools: [{ name: tool, description: 'x', inputSchema: { type: 'object' }, write: true }] } : { ok: true }; },
  });
  const res = await handle({ id: 1, token: TOKEN, op: 'call', tool, args });
  return { res, calls: calls.filter((m) => m.op === 'call') };
};

await test('host: a path is read from the shared folder and given to the page as text and name', async () => {
  const s = { enabled: true, allowWrite: true, allowedDir: share };
  for (const wanted of ['ant.s1p', join(share, 'ant.s1p')]) {
    const { res, calls } = await callWith(s, 'add_overlay', { path: wanted, max_points: 5 });
    ok(res.ok, res.error);
    same(calls[0].args.name, 'ant.s1p', 'name'); ok(calls[0].args.text.startsWith('# GHZ'), 'text'); ok(!('path' in calls[0].args), 'path removed'); same(calls[0].args.max_points, 5, 'other args kept');
  }
  same((await callWith(s, 'import_measurement', { path: 'ant.s1p', name: 'mine.s1p' })).calls[0].args.name, 'mine.s1p', 'given name kept');
});

await test('host: refuses a path outside the shared folder, a link out of it, text with path, no shared folder', async () => {
  const s = { enabled: true, allowWrite: true, allowedDir: share };
  for (const bad of [join(outside, 'secret.s1p'), '../' + outside.split(/[\\/]/).pop() + '/secret.s1p', 'link.s1p']) {
    if (bad === 'link.s1p' && !fsx.existsSync(join(share, 'link.s1p'))) continue;
    const { res, calls } = await callWith(s, 'add_overlay', { path: bad });
    ok(!res.ok && /outside/.test(res.error), `${bad}: ${res.error}`);
    same(calls.length, 0, 'the page is not called');
  }
  ok(/not both/.test((await callWith(s, 'add_overlay', { path: 'ant.s1p', text: 'x' })).res.error), 'text and path');
  ok(/No folder is shared/.test((await callWith({ enabled: true, allowWrite: true, allowedDir: '' }, 'add_overlay', { path: 'ant.s1p' })).res.error), 'no folder');
  ok(/Cannot read/.test((await callWith(s, 'add_overlay', { path: 'missing.s1p' })).res.error), 'missing file');
});

await test('host: export_data with a path writes the file in the shared folder (png, svg, text, pdf), nothing else', async () => {
  const s = { enabled: true, allowWrite: false, allowedDir: share };
  const run = async (args, answer, svgToPdf) => {
    const calls = [];
    const handle = createMcpHost({
      token: TOKEN, windows: () => [W2], getSettings: () => s, svgToPdf,
      callWindow: async (id, message) => { calls.push(message); return message.op === 'list' ? { tools: [{ name: 'export_data', write: false }] } : answer; },
    });
    return { res: await handle({ id: 1, token: TOKEN, op: 'call', tool: 'export_data', args }), calls: calls.filter((m) => m.op === 'call') };
  };
  const png = Buffer.from([137, 80, 78, 71]).toString('base64');
  let r = await run({ format: 'image_png', path: 'out/../chart.png' }, { encoding: 'base64', data: png });
  ok(r.res.ok, r.res.error);
  same(r.calls[0].args.output, 'png', 'extension given to the page'); ok(!('path' in r.calls[0].args), 'path removed');
  same(fsx.readFileSync(join(share, 'chart.png')).length, 4, 'png bytes');
  r = await run({ format: 'points_csv', path: 'p.csv' }, { encoding: 'utf8', data: 'a;b\n' });
  same(fsx.readFileSync(join(share, 'p.csv'), 'utf8'), 'a;b\n', 'csv');
  r = await run({ format: 'image_pdf', path: 'c.pdf' }, { svg: '<svg/>', w: 10, h: 20 }, async (svg, w, h) => Buffer.from(`%PDF ${svg} ${w}x${h}`));
  same(fsx.readFileSync(join(share, 'c.pdf'), 'utf8'), '%PDF <svg/> 10x20', 'pdf through the converter');
  for (const bad of ['run.bat', 'noext', '../x.png', join(outside, 'x.png'), 'missing/dir/x.png']) {
    r = await run({ format: 'image_png', path: bad }, { encoding: 'base64', data: png });
    ok(!r.res.ok, `${bad} refused`); same(r.calls.length, 0, `${bad}: the page is not called`);
  }
  ok(!fsx.existsSync(join(outside, 'x.png')), 'nothing written outside');
});

/* --- windows, open_project, save_project path, batch ------------------------------------------- */

const winHost = (settings, extra = {}) => {
  const calls = []; const hostCalls = [];
  const handle = createMcpHost({
    token: TOKEN, windows: () => [W1, W2], getSettings: () => settings,
    callWindow: async (id, message) => { calls.push({ id, ...message }); return message.op === 'list' ? { tools: [{ name: 'batch', write: true }, { name: 'save_project', write: true }, { name: '_open_project', write: true }, { name: 'get_project', write: false }] } : { ok: true }; },
    prepareOpen: (id, file) => { hostCalls.push(['prepareOpen', id, file]); return { ok: true, dir: join(share, 'P'), name: 'P', text: '{}' }; },
    allowParent: (id, dir) => hostCalls.push(['allowParent', id, dir]),
    openWindow: () => { hostCalls.push(['openWindow']); return 9; },
    closeWindow: (id) => hostCalls.push(['closeWindow', id]),
    readyTries: 2, ...extra,
  });
  const run = (tool, args) => handle({ id: 1, token: TOKEN, op: 'call', tool, args });
  return { run, calls, hostCalls };
};
fsx.mkdirSync(join(share, 'P'), { recursive: true });

await test('host: new_window, close_window and open_project need the write permission and the shared folder', async () => {
  const off = winHost({ enabled: true, allowWrite: false, allowedDir: share });
  for (const [t, a] of [['new_window', {}], ['close_window', { window: W2.id }], ['open_project', { path: 'P' }], ['batch', { calls: [{ tool: 'get_project' }] }]]) {
    const r = await off.run(t, a);
    ok(!r.ok && /not allowed/.test(r.error), `${t} refused without the permission: ${r.error}`);
  }
  const on = winHost({ enabled: true, allowWrite: true, allowedDir: share });
  same((await on.run('new_window', {})).result, { window: 9 });
  ok((await on.run('close_window', { window: W2.id })).ok && on.hostCalls.some((c) => c[0] === 'closeWindow' && c[1] === W2.id), 'closed');
  ok(/No window/.test((await on.run('close_window', { window: 77 })).error), 'unknown window');
  const opened = await on.run('open_project', { path: 'P', window: W2.id });
  ok(opened.ok, opened.error);
  const call = on.calls.find((c) => c.tool === '_open_project');
  ok(call && call.internal === true && call.args.name === 'P' && call.id === W2.id, 'the page is told to open what the host read');
  ok(!(await on.run('open_project', { path: join(outside, 'secret.s1p') })).ok, 'outside the shared folder');
  ok(/Unknown tool/.test((await on.run('_open_project', { dir: 'x', name: 'x', text: '{}' })).error), 'internal tool refused for agents');
});

await test('host: the last window cannot be closed', async () => {
  const one = winHost({ enabled: true, allowWrite: true, allowedDir: share }, { windows: () => [W1] });
  ok(/last window/.test((await one.run('close_window', { window: W1.id })).error));
});

await test('host: save_project path becomes parent and name; an agent cannot give them itself', async () => {
  const h = winHost({ enabled: true, allowWrite: true, allowedDir: share });
  ok((await h.run('save_project', { path: 'New' })).ok);
  const c = h.calls.filter((x) => x.op === 'call').pop();
  same(c.args.name, 'New'); same(c.args.parent, fsx.realpathSync(share)); ok(!('path' in c.args), 'path removed');
  ok(h.hostCalls.some((x) => x[0] === 'allowParent'), 'parent allowed for the window');
  await h.run('save_project', { parent: outside, name: 'x' });
  const d = h.calls.filter((x) => x.op === 'call').pop();
  ok(!('parent' in d.args) && !('name' in d.args), 'parent and name dropped');
  ok(!(await h.run('save_project', { path: join(outside, 'x') })).ok, 'outside the shared folder');
});

await test('host: batch calls read files from the shared folder and refuse what cannot be batched', async () => {
  const h = winHost({ enabled: true, allowWrite: true, allowedDir: share });
  const r = await h.run('batch', { calls: [{ tool: 'add_overlay', args: { path: 'ant.s1p', window: 5 } }, { tool: 'get_project' }] });
  ok(r.ok, r.error);
  const c = h.calls.filter((x) => x.op === 'call').pop().args.calls;
  ok(c[0].args.text.startsWith('# GHZ') && !('path' in c[0].args) && !('window' in c[0].args), 'file read by the host');
  for (const t of ['batch', 'export_data', 'save_project', 'undo', '_open_project']) ok(!(await h.run('batch', { calls: [{ tool: t }] })).ok, `${t} refused in a batch`);
  ok(!(await h.run('batch', { calls: [{ tool: 'add_overlay', args: { path: join(outside, 'secret.s1p') } }] })).ok, 'outside path refused in a batch');
});


await test('host: a tab of the application answers its first request; closing it ends the pending ones', async () => {
  const require = createRequire(import.meta.url);
  const Module = require('node:module');
  const home = fsx.mkdtempSync(join(share, 'home-'));
  const saved = { load: Module._load, HOME: process.env.HOME, USERPROFILE: process.env.USERPROFILE };
  const handlers = {};
  let quit = () => {};
  const frame = { url: 'index' };
  let answers = true;
  // same shape as the tabs of main.js: the events are those of webContents only
  const contents = Object.assign(new EventEmitter(), {
    id: 7, mainFrame: frame, isLoading: () => false,
    send: (_channel, id) => { if (answers) setImmediate(() => handlers['mcp:reply']({ sender: contents, senderFrame: frame }, id, { ok: true, result: { tools: TOOLS } })); },
  });
  const tab = { webContents: contents, isDestroyed: () => false, getTitle: () => 'Tab' };
  process.env.HOME = home; process.env.USERPROFILE = home;           // mcp.json goes there, not in the real home
  Module._load = (name, ...rest) => (name === 'electron'
    ? { BrowserWindow: class {}, dialog: {}, ipcMain: { handle: (k, fn) => { handlers[k] = fn; } }, app: { getVersion: () => '0', on: (_e, fn) => { quit = fn; } } }
    : saved.load(name, ...rest));
  try {
    fsx.writeFileSync(join(home, 'mcp-settings.json'), JSON.stringify({ enabled: true }));
    await require('./mcp-host.js').setupMcp({
      windows: () => [tab], focusedWindow: () => tab, isAppWindow: () => true, windowOf: () => tab, rootOf: () => null,
      sameDocument: () => true, indexFile: 'index', userData: home,
    });
    const info = JSON.parse(fsx.readFileSync(join(home, '.smith-chart', 'mcp.json'), 'utf8'));
    const ask = (msg) => new Promise((resolve, reject) => {
      const s = net.connect({ host: info.host, port: info.port }, () => s.write(`${JSON.stringify({ id: 1, token: info.token, ...msg })}\n`));
      let text = '';
      s.on('data', (d) => { text += d; if (text.includes('\n')) { s.end(); resolve(JSON.parse(text)); } });
      s.on('error', reject);
    });
    const first = await ask({ op: 'list' });
    ok(first.ok, `first request: ${first.error}`);
    answers = false;
    const waiting = ask({ op: 'call', tool: 'get_project' });
    setTimeout(() => contents.emit('destroyed'), 100);
    ok(/closed or reloaded/.test((await waiting).error), 'pending request ended');
  } finally {
    await quit();
    Module._load = saved.load;
    for (const k of ['HOME', 'USERPROFILE']) if (saved[k] === undefined) delete process.env[k]; else process.env[k] = saved[k];
  }
});

fsx.rmSync(share, { recursive: true, force: true }); fsx.rmSync(outside, { recursive: true, force: true });
await server.close();

const total = passed + failures.length;
console.log(`\n${total} tests: ${passed} passed, ${failures.length} failed`);
if (failures.length) {
  failures.forEach((name) => console.log(`  - ${name}`));
  process.exit(1);
}
