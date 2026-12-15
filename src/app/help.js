  /* Documentation: every sentence is a translatable key; the HTML inside a key is kept as it is. */
  const helpHtml = () => {
    const P = (s) => `<p>${s}</p>`;
    const H = (id, s) => `<h3 id="${id}">${s}</h3>`;
    const LIST = (tag, items) => `<${tag}>${items.map((s) => `<li>${s}</li>`).join('')}</${tag}>`;
    const TABLE = (head, rows) => `<table><tr>${head.map((h) => `<th>${h}</th>`).join('')}</tr>${rows.map((r) => `<tr>${r.map((c) => `<td>${c}</td>`).join('')}</tr>`).join('')}</table>`;
    return [
      H('h-start', tr('Getting started')),
      P(tr('Smith Chart is an interactive Smith chart for impedance matching. You describe a load, add elements to it one by one, and the chart shows the path followed by the impedance up to the network input.')),
      P(tr('The tool starts on an empty project: a 50 Ω load, no element. <b>File, New project</b> returns to it at any time.')),

      H('h-build', tr('Building a network')),
      P(tr('The network is built <b>from the load towards the source</b>. The first element touches the load; the input impedance is the one seen after the last element.')),
      LIST('ol', [
        tr('Set <b>Z0</b> and <b>f0</b> in the top bar.'),
        tr('Click the load in the schematic and enter it: Z, Y, normalized values, Γ, S11, R-L-C circuit, or imported Z(f) table.'),
        tr('Add elements with the "Series" and "Shunt" buttons. The new element is inserted after the selected element, on the source side.'),
      ]),
      P(tr('Available elements: R, L and C in series or in shunt, transmission line (lossless or lossy), open or short-circuited stub, ideal transformer, compound R-L-C. A transformer of ratio n gives Zin = n² · Z.')),

      H('h-values', tr('Entering and tuning a value')),
      P(tr('Entry accepts engineering notation: <code>6.8p</code>, <code>6,8 pF</code>, <code>15n</code>, <code>869M</code>, <code>2k2</code>, <code>4R7</code>, <code>1e-9</code>. Prefixes are case-sensitive: <code>m</code> is milli, <code>M</code> is mega.')),
      TABLE([tr('Gesture'), tr('Effect')], [
        [tr('Mouse wheel or up and down arrows on a field'), tr('Plus or minus 1 % (1° for an angle). Shift multiplies the step by 10, Alt divides it by 10.')],
        [tr('"Adjustment" slider'), tr('"Whole locus" range: the two ends of the slider are the two ends of the element locus. Narrower ranges are offered next to it.')],
        [tr('Drag a TP point on the chart'), tr('Tunes the element that ends at this point, along its locus.')],
        [tr('Drag the active DP'), tr('Moves a fixed load.')],
        [tr('Double-click the chart'), tr('Adds a data point there and makes it the load. The other data points stay on the chart; the "Points" table activates or removes them.')],
        [tr('"Normalize" buttons E12, E24, E96'), tr('Round the value to the chosen series, after a free adjustment.')],
      ]),

      H('h-chart', tr('Reading the chart')),
      P(tr('The Z plane is red, the Y plane blue, the sweep green. Trajectories, circles and selection are drawn in ink. These colors can be changed in the settings.')),
      LIST('ul', [
        tr('Wheel: zoom. Drag the background: pan. Key <kbd>0</kbd> or "Fit" button: fit the view. Double-click: add a data point.'),
        tr('The readout panel gives Z, Y, Γ (magnitude in dB), VSWR, return loss, mismatch loss, Q, the normalized values and the equivalent components of the hovered point, or of the network input by default.'),
        tr('Points are called DP (load), TP (transformed points) and SP (sweep points), as in Smith.'),
        tr('<b>Extended chart</b> (View menu) shows the negative-resistance region, up to |Γ| = 2.'),
      ]),

      H('h-panels', tr('Right-hand panels')),
      TABLE([tr('Panel'), tr('Role')], [
        [tr('Element'), tr('Value, losses and tuning of the selected element or load.')],
        [tr('Points'), tr('Table of the DP and TP points with Z and Q.')],
        [tr('Automatic matching'), tr('Proposes L, π, T, stub, quarter-wave or line-and-reactance networks, ranked by bandwidth or by Q.')],
        [tr('Preferred values'), tr('Rounds all R, L and C to an E series and shows the effect on the match.')],
        [tr('Frequency sweep'), tr('Plots the network input over a frequency range, with three plots. The menu at the top left of each plot picks its format, as on a network analyzer: Log Mag (|S11| in dB), Lin Mag (|Γ|), phase, VSWR, return loss, mismatch loss, real part, imaginary part and magnitude of Zin, group delay of Γ.')],
        [tr('Multi-band'), tr('Up to 8 bands to cover at once: trace of each band on the chart (B1, B2…), bands shaded on the plots, worst RL and VSWR per band against the RL goal. "Optimize" tunes the elements checked "Optimize" in their editor to maximize the worst RL over all the bands; the topology stays yours.')],
        [tr('Circles'), tr('VSWR circles, |Γ| circles and Q loci, with presets, and the choice of displayed labels.')],
        [tr('Amplifier (S-parameters)'), tr('Stability, gain and noise of a two-port described by its S parameters; table and per-frequency plots after importing an .s2p or CITI file.')],
        [tr('Settings'), tr('Defaults, display, colors and line widths.')],
        [tr('Files and exports'), tr('Project, imported measurements, exports.')],
        [tr('Comparison'), tr('Up to 4 files (.s1p, .s2p, CITI, CSV) drawn over the chart (T1, T2…) and the plots without changing the load, e.g. a measurement against the simulated network or against a theoretical file. Table of the gaps |ΔΓ|, Δ|Γ| and Δφ at f0, at each marker and over the whole trace, to the input of the network or to the trace marked "Reference".')],
      ]),
      P(tr('The <b>Panels</b> menu shows or hides the schematic, the element palette, the frequency plots, the right-hand column and each of its panels; the chart takes the space left free. The choice is kept on this computer.')),

      H('h-files', tr('Files')),
      LIST('ul', [
        tr('<b>Project</b>: "New project" asks for a name, Z0, f0, the starting load, an author, a description and a template. "Copy link" encodes the project in an address.'),
        tr('<b>Desktop application</b>: a project is a folder <code>Name/</code> holding <code>Name.json</code>, <code>images/</code> (chart, schematic, plots), <code>data/</code> (CSV files) and <code>netlists/</code>. Save writes all of it; <code>Name.json</code> alone is saved again 3 s after each change. Open reads <code>Name.json</code> or the folder; the File menu lists the recent projects.'),
        tr('<b>Browser</b>: Save downloads <code>Name.zip</code> with the same folders; Open reads <code>Name.json</code>. There is no automatic save.'),
        tr('<b>Measurements</b>: Touchstone .s1p and .s2p files, CITI files, or a CSV table "frequency, R, X". The measurement becomes the load of the project.'),
        tr('<b>Exports</b>: chart as SVG or PNG, schematic as SVG, points, sweep and circles as CSV, LTspice netlist (.cir) and Smith-format netlist (.ckt).'),
        tr('A file dropped on the window opens directly: .json as a project, anything else as a measurement.'),
      ]),

      H('h-prefs', tr('Settings')),
      P(tr('The "Settings" panel (Options menu) sets the Z0 and frequency of a new project, the vertical schematic, the extended chart, the colors, the line widths, the slider range and the default E series. Settings are stored on this computer, not in the project. "Reset to defaults" returns to the starting palette, chosen to stay readable with color-vision deficiency.')),

      H('h-updates', tr('Updates')),
      P(tr('The desktop application checks for a new version at startup; <b>Help, Check for updates…</b> checks on demand. With the Windows installer and the Linux AppImage, "Install" downloads the update and "Restart now" installs it. On macOS and with the portable versions, "Download" opens the download page.')),

      H('h-keys', tr('Keyboard shortcuts')),
      TABLE([tr('Key'), tr('Action')], [
        ['<kbd>Ctrl</kbd> + <kbd>Z</kbd>, <kbd>Ctrl</kbd> + <kbd>Y</kbd>', tr('Undo, redo')],
        ['<kbd>Ctrl</kbd> + <kbd>S</kbd>, <kbd>Ctrl</kbd> + <kbd>O</kbd>', tr('Save, open a project')],
        [`<kbd>${tr('Del')}</kbd>`, tr('Delete the selected element')],
        [`<kbd>${tr('Esc')}</kbd>`, tr('Deselect, close a menu')],
        [tr('<kbd>+</kbd>, <kbd>-</kbd>, <kbd>0</kbd> and arrows on the chart'), tr('Zoom, fit, pan')],
        ['<kbd>F1</kbd>', tr('This documentation')],
      ]),

      H('h-rf', tr('RF conventions')),
      LIST('ul', [
        tr('Γ = (Z - Z0) / (Z + Z0), with Z0 real. VSWR = (1 + |Γ|) / (1 - |Γ|). Return loss = -20 · log|Γ|, positive.'),
        tr('Q of a point = |X| / R.'),
        tr('A series element moves the point along an r circle; a shunt element, along a g circle.'),
        tr('A line keeps its physical length when the frequency varies; its electrical length is defined at a reference frequency. Losses α are in dB per metre.'),
        tr('During a sweep, a fixed impedance stays fixed, an R-L-C circuit varies, a table is interpolated.'),
      ]),

      H('h-limits', tr('Known limitations')),
      LIST('ul', [
        tr('The characteristic impedance of a lossy line stays real.'),
        tr('Automatic matching assumes lossless elements and matches at f0 only.'),
        tr('Touchstone 1.x files with one or two ports; no version 2.0. Only one block is read from a CITI file.'),
        tr('The LTspice netlist is checked by an independent solver, not by LTspice itself.'),
        tr('Smith .xmlsc projects are not read.'),
        tr('The direction of the transformer ratio could not be compared with Smith.'),
      ]),
    ].join('');
  };
  const renderMenubar = () => {
    menubar.innerHTML = MENUS.map(([name], i) => `<button type="button" role="menuitem" aria-haspopup="true" aria-expanded="false" data-menu="${i}">${esc(name)}</button>`).join('');
  };
  const renderHelp = () => {
    $('help-text').innerHTML = helpHtml();
    $('help-toc').innerHTML = [...$('help-text').querySelectorAll('h3')].map((h) => `<button type="button" data-goto="${h.id}">${esc(h.textContent)}</button>`).join('');
  };
  langHooks.push(() => { closeMenu(); MENUS = buildMenus(); renderMenubar(); renderHelp(); });
  langHooks[langHooks.length - 1]();

