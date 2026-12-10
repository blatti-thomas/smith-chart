#!/usr/bin/env node
'use strict';
// MCP server of Smith Chart for Claude Code, Codex, Antigravity and any other MCP client.
// Transport: stdio (one JSON-RPC message per line). No dependency, only Node >= 18.
//
// The bridge holds no tool: it asks the running application (mcp-host.js) for the list and
// forwards every call, so a new feature of the application needs no change here. The application
// copies this file to ~/.smith-chart/mcp-bridge.js at startup, with the port and the token in
// ~/.smith-chart/mcp.json. For an application reached through another address (for instance a
// Windows application seen from WSL), set SMITH_MCP_HOST, SMITH_MCP_PORT and SMITH_MCP_TOKEN.
const fs = require('fs');
const net = require('net');
const os = require('os');
const path = require('path');
const readline = require('readline');

const VERSIONS = ['2025-06-18', '2025-03-26', '2024-11-05'];
const CALL_TIMEOUT_MS = 130 * 1000;
const RETRY_MS = 3000;

const connection = () => {
  const env = process.env;
  if (env.SMITH_MCP_PORT && env.SMITH_MCP_TOKEN) {
    return { host: env.SMITH_MCP_HOST || '127.0.0.1', port: Number(env.SMITH_MCP_PORT), token: env.SMITH_MCP_TOKEN };
  }
  const file = path.join(os.homedir(), '.smith-chart', 'mcp.json');
  let info;
  try { info = JSON.parse(fs.readFileSync(file, 'utf8')); } catch (err) {
    throw new Error('Smith Chart is not running, or its MCP server is turned off (Settings, MCP).');
  }
  return info;
};

/** One request to the application: connects, sends one line, waits for the answer line. */
const ask = (message) => new Promise((resolve, reject) => {
  let info;
  try { info = connection(); } catch (err) { reject(err); return; }
  const socket = net.connect({ host: info.host, port: info.port });
  let buffer = '';
  const timer = setTimeout(() => { socket.destroy(); reject(new Error('Smith Chart did not answer in time.')); }, CALL_TIMEOUT_MS);
  const done = (fn, value) => { clearTimeout(timer); socket.destroy(); fn(value); };
  socket.setEncoding('utf8');
  socket.on('connect', () => socket.write(`${JSON.stringify({ id: 1, token: info.token, ...message })}\n`));
  socket.on('data', (chunk) => {
    buffer += chunk;
    const cut = buffer.indexOf('\n');
    if (cut < 0) return;
    let res;
    try { res = JSON.parse(buffer.slice(0, cut)); } catch (err) { done(reject, new Error('Invalid answer from Smith Chart.')); return; }
    if (res.ok) done(resolve, res.result); else done(reject, new Error(res.error));
  });
  socket.on('error', () => done(reject, new Error('Cannot reach Smith Chart: start the application and turn on the MCP server in its settings.')));
  socket.on('close', () => { clearTimeout(timer); reject(new Error('Smith Chart closed the connection.')); });
});

const STATUS_TOOL = {
  name: 'smith_status',
  description: 'Tells whether Smith Chart is running with its MCP server turned on. The other tools appear once it is.',
  inputSchema: { type: 'object', properties: {}, additionalProperties: false },
};

const send = (message) => process.stdout.write(`${JSON.stringify({ jsonrpc: '2.0', ...message })}\n`);
const textResult = (text, isError = false) => ({ content: [{ type: 'text', text }], isError });

let retry = null;
/** While the application is unreachable, tell the client when it comes back. */
const watch = () => {
  if (retry) return;
  retry = setInterval(() => {
    ask({ op: 'list' }).then(() => {
      clearInterval(retry);
      retry = null;
      send({ method: 'notifications/tools/list_changed' });
    }).catch(() => {});
  }, RETRY_MS);
  retry.unref();
};

const listTools = async () => {
  try {
    const { tools } = await ask({ op: 'list' });
    return tools.map((t) => ({ name: t.name, description: t.description, inputSchema: t.inputSchema }));
  } catch (err) {
    watch();
    return [STATUS_TOOL];
  }
};

const callTool = async ({ name, arguments: args }) => {
  if (name === STATUS_TOOL.name) {
    try {
      const windows = await ask({ op: 'call', tool: 'list_windows' });
      return textResult(`Smith Chart is running with ${windows.length} window(s).`);
    } catch (err) {
      return textResult(err.message, true);
    }
  }
  try {
    const result = await ask({ op: 'call', tool: name, args: args || {} });
    // a tool answers plain data, or { _mcp: [content items] } for text and images
    if (result && Array.isArray(result._mcp)) return { content: result._mcp, isError: false };
    return textResult(JSON.stringify(result, null, 2));
  } catch (err) {
    return textResult(err.message, true);
  }
};

const handle = async (msg) => {
  const { id, method, params } = msg;
  const reply = (result) => { if (id !== undefined) send({ id, result }); };
  const fail = (code, message) => { if (id !== undefined) send({ id, error: { code, message } }); };
  switch (method) {
    case 'initialize': {
      const asked = params && params.protocolVersion;
      reply({
        protocolVersion: VERSIONS.includes(asked) ? asked : VERSIONS[0],
        capabilities: { tools: { listChanged: true } },
        serverInfo: { name: 'smith-chart', version: '1' },
        instructions: 'Smith chart and impedance matching tool. One window holds one project: call list_windows, then pass "window" to the other tools. Read with get_project and get_results; changes need the user to allow them in the settings of Smith Chart.',
      });
      break;
    }
    case 'ping': reply({}); break;
    case 'tools/list': reply({ tools: await listTools() }); break;
    case 'tools/call': reply(await callTool(params || {})); break;
    default:
      if (id !== undefined) fail(-32601, `Method not found: ${method}`);   // notifications get no answer
  }
};

const lines = readline.createInterface({ input: process.stdin });
lines.on('line', (line) => {
  if (!line.trim()) return;
  let msg;
  try { msg = JSON.parse(line); } catch (err) { send({ id: null, error: { code: -32700, message: 'Parse error' } }); return; }
  handle(msg).catch((err) => { if (msg.id !== undefined) send({ id: msg.id, error: { code: -32603, message: String((err && err.message) || err) } }); });
});
lines.on('close', () => process.exit(0));
