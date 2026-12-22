# MCP server (AI agents)

The desktop application can be driven by an AI agent (Claude Code, Codex, Antigravity, any client of the
[Model Context Protocol](https://modelcontextprotocol.io)): the agent reads the open projects, edits the
network, runs the optimizer and fetches the exports.

## Turn it on

1. **Settings → MCP server**: tick *Turn on the MCP server*. It is off by default.
2. Tick *Allow agents to modify projects* if the agent may change a project. Without it, the agent can only read: every tool marked *yes* below is refused, and so is a `batch`. The setting is global (all windows), off by default, and you can turn it off at any moment.
3. Copy the configuration for your agent with the buttons below the options, and paste it into the agent:

| Agent | What to do |
|---|---|
| Claude Code | Run the copied `claude mcp add smith-chart -- node …` command |
| Codex | Paste the copied block into `~/.codex/config.toml` |
| Antigravity and other clients | Paste the copied JSON into the `mcpServers` of the MCP configuration (Antigravity: `~/.gemini/config/mcp_config.json`) |

The agent needs [Node.js](https://nodejs.org) 18 or later to start the bridge (`~/.smith-chart/mcp-bridge.js`, copied
by the application at startup).

## What the agent can do

One window holds one project: the agent lists the windows (`list_windows`) and names the one it works on.

| Tool | Changes the project | Purpose |
|---|---|---|
| `list_windows`, `get_schema`, `get_project`, `get_results` | no | Windows and projects open, format of a project, computed values (Z, Γ, VSWR, RL, Q, bands, sweep) |
| `export_data` | no | Points, sweep and circles (CSV), LTspice and Smith netlists, chart, plots and schematic as SVG, PNG (width, height, dpi, transparent, crop, legend) or vector PDF, link; `path` writes into the shared folder |
| `set_view` | no | Display only: fit, zoom, centre, plane (Smith, Z, Y, polar Γ), axis scales, Z / Y grids, units, labels, extended chart, theme, plots |
| `analyze` | no | S11 and VSWR at the best match and the worst point, frequency of the minimum, bands where the return loss reaches a goal (fmin, fmax, width), for the network or a comparison trace |
| `measure` | no | Values of a curve at two frequencies, difference, slope, minimum, maximum, mean, peak to peak and band at a threshold, for the network, a comparison trace or a math expression |
| `tolerance` | no | Spread of the response under component tolerances (corners or seeded Monte-Carlo, `rel` or `abs`), drawn on the chart and the plots |
| `optimize_discrete` | yes | Best values from E12 / E24 / E96 or from a list of your own, for chosen elements |
| `set_project`, `update_project`, `add_element`, `update_element`, `remove_element` | yes | Edit the project |
| `optimize`, `import_measurement`, `undo`, `redo`, `save_project` | yes | Optimizer, measured load, history, save (with `path`: a new project folder in the shared folder) |
| `new_window`, `close_window`, `open_project` | yes | Open or close a window, open a project of the shared folder (a project open in another window is refused) |
| `batch` | yes | Several calls as one undo step, all or nothing |
| `add_overlay` | yes | Comparison trace over the chart and the plots; its gaps are in `get_results` |
| `move_element`, `reorder_elements`, `duplicate_element` | yes | Move, reorder or copy elements |
| `update_overlay`, `remove_overlay` | yes | Name, colour, style (width, dash, markers), reference, removal of a comparison trace (up to 16) |
| `edit_collection` | yes | Add, change or remove data points, markers, frequency markers, circles, bands; change the sweep and the amplifier; every item takes a `label` |

Tools that change the project answer in a few lines; `verbose: true` adds the computed values. A line or stub can be given by `length_mm` with `er` / `eps_eff` and `fref`; both descriptions are returned.

Each change by an agent is one undo step (`Ctrl+Z`).

## Security

- The server listens on `127.0.0.1` only, with a random port and a token that change at every start. They are
  written to `~/.smith-chart/mcp.json`, readable by your user only.
- An agent reaches no file by default. *Settings → MCP server → Browse…* shares one folder: the `path` of `add_overlay` and `import_measurement` (S1P, S2P, CITI, CSV, with `max_points` to thin the data) and the files an agent writes are limited to it, links leading out of it are refused. Until you choose a folder, no file is read or written.
- To reach the application from another machine or from WSL when the application runs on Windows, set
  `SMITH_MCP_HOST`, `SMITH_MCP_PORT` and `SMITH_MCP_TOKEN` in the environment of the bridge. The server still listens on
  the local machine only: from WSL this works only with mirrored networking.
