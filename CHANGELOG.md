# Changelog

Changes of each version, newest first.

## 0.12.0 - 2026-12-22

- The Γ plane is now Polar, as on a network analyzer: circles of |Γ|, phase rays, axes graduated in Re Γ and Im Γ
- Markers first show the values of the plane drawn: real part, imaginary part and angle in Polar, Z or Y in the other planes
- Z and Y planes: each axis has its own scale, with a 1:1 button for the same scale on both

## 0.11.0 - 2026-12-22

- Smith, Z, Y and Γ planes that project the trajectories, sweep, circles and points, not only the axes
- Measurement cursors A and B on the chart and plots, snapped to a curve or free, with differences, slope, extremes, mean and band
- Math traces computed from S11, Z, Y and the comparison traces, drawn on the plots
- MCP: new measure tool, and the first request sent to a project tab is now answered

## 0.10.1 - 2026-12-21

- Animated dock previews, grouped panel tabs and clearer controls for compact layouts
- A resizable schematic panel with an integrated component palette
- Visibility controls for imported measured loads and clearer lock icons
- Consistent project tabs, localized panels and language selection in the Options menu

## 0.10.0 - 2026-12-21

- Project tabs, resizable dockable panels and an automatic compact layout
- Sweep plot zoom, enlarged plots, a complex plane and angle measurements
- Curve-snapped markers with frequency controls, point visibility and movement locks
- Replacement of automatic π/T networks and component removal with Delete

## 0.9.0 - 2026-12-20

- Optional labels on points, elements, markers, circles, bands and comparison traces, up to 16 traces
- MCP: full editing of elements and lists, physical line length, shared folder for files, view and image export options (PDF, crop, layers)
- MCP: trace analysis, tolerance spread, optimizer variables, discrete optimization, window tools and batch

## 0.8.1 - 2026-12-15

- Eye and target icons for the visibility and reference buttons of the comparison traces
- Translate the What's new notes into the four interface languages

## 0.8.0 - 2026-12-15

- Add a What's new window (Help menu) listing the changes of each version, shown once after an update

## 0.7.2 - 2026-12-15

- Shorten the load file import button and move the detail to a help line

## 0.7.1 - 2026-12-15

- Make the comparison button work and clarify the load file labels

## 0.7.0 - 2026-12-15

- Overlay traces to compare measured and simulated data

## 0.6.3 - 2026-12-11

- Show the entered rotation of arg Γ as the line and stub angle
- Keep the vertical scale of the plots steady while a point or the slider is dragged

## 0.6.2 - 2026-12-11

- Redraw the series and parallel RLC symbols
- Upright series RLC symbol, larger palette icons with a thinner stroke

## 0.6.1 - 2026-12-11

- Gear icon for the settings, larger and more spaced palette symbols

## 0.6.0 - 2026-12-11

- Component symbols in the palette (letters in the settings), menu icons, one Export submenu, stronger menu separators

## 0.5.3 - 2026-12-11

- Keep only the λ/4 length field for lines

## 0.5.2 - 2026-12-10

- Rename the project (folder, JSON and netlists) from the project properties

## 0.5.1 - 2026-12-10

- Show the cause when a full save fails
- Clear recent projects, recreate a deleted project folder on save, both planes by default

## 0.5.0 - 2026-12-10

- Save state indicator, settings window, line length as arg Γ in λ/4

## 0.4.0 - 2026-12-10

- Open several projects at once, one window per project
- Add MCP server for AI agents (Claude Code, Codex, Antigravity)

## 0.3.11 - 2026-12-04

- Add optimizer limits, E series rounding and per band line style

## 0.3.10 - 2026-12-04

- Drag and drop to insert, replace, move and delete elements
- Click a marker to select it as the matching frequency, larger hit area
- Magnetic steps while dragging values and markers

## 0.3.9 - 2026-12-04

- Frequency markers on sweep and bands, drag one to tune an element at its frequency

## 0.3.8 - 2026-12-03

- Drag the point of an R-L-C element along its R, L or C locus

## 0.3.7 - 2026-12-03

- Edit values on click, conjugate the load and group panels in tabs

## 0.3.6 - 2026-12-01

- Tie R-L-C topology to its connection and show |Γ| in dB
- Enter and show constant |Γ| circles in dB

## 0.3.5 - 2026-11-29

- Apply feedback on circles, measurement import and match frequency

## 0.3.4 - 2026-11-28

- Use Stub consistently in the German interface

## 0.3.3 - 2026-11-28

- Add data points by double-clicking the chart
- Add a New project dialog that saves to a project folder

## 0.3.2 - 2026-11-27

- Add menu to show or hide panels

## 0.3.1 - 2026-11-27

- Add shunt or parallel wording option

## 0.3.0 - 2026-11-27

- Add multi-band matching optimizer and VNA plot formats
- Add in-app update check and install

## 0.2.1 - 2026-11-19

- Maintenance release.

## 0.2.0 - 2026-11-19

- File menu in the top bar, toast for status messages
- Port menu bar, documentation, settings, CITI import and amplifier plots
- Add Linux AppImage and tar.gz builds
- Prepare Windows code signing through SignPath

## 0.1.0 - 2026-11-17

- Add numerical engine and test suite (phase 1)
- Render the Smith chart with adaptive Z/Y grids (phase 2)
- Add network editor, inspector, sweep, linked plots and undo (phase 3)
- Keep the engine free of page identifiers
- Add matching synthesis, E-series, Touchstone, netlists and links
- Add matching panel, preferred values, files, link and course mode (phase 4)
- Add stability, gain and noise circles (phase 4b)
- English source and multilingual UI (en, fr, de, it, es)
- Remove course slide examples, add New project button

