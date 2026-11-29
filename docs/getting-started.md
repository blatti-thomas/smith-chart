# Getting started

## The window

On first start the "New project" dialog opens. Give the project a name, a location (desktop app), Z0, f0,
the starting load R + jX and, if you like, an author and a description. The template "Example: BFG33G at 2 GHz"
loads the amplifier example. The same dialog opens from the "New project" button and the File menu.

The menu bar holds:

| Menu | Content |
|---|---|
| File | Open, save, link, import, exports |
| Edit | Undo, redo, delete |
| View | Planes (Z, Y, Z+Y), graduations, extended chart, vertical schematic, course mode, plots, theme |
| Panels | Show or hide the schematic, the palette, the plots, the right column and each panel |
| Options | Settings |
| Help | Documentation, keyboard shortcuts, RF conventions, About |

`F1` opens the built-in documentation, in the interface language. The "Language" menu switches the
interface language. The browser language is used by default, and the choice is remembered.

## Build a network

The network is built **from the load towards the source**. The first element touches the load; the input
impedance is seen after the last element.

1. Set `Z0` and `f0` in the top bar ("f0 / fmatch": with a measured load, f0 is also the frequency
   the match starts from).
2. Click the load in the schematic and enter it: Z, Y, normalized value, Γ, S11, R-L-C circuit or Z(f)
   table. You can also drag the active data point (DP1 by default) on the chart.
3. Add elements with the "Series" and "Shunt" buttons. The new element is inserted after the selected
   element, on the source side. Its value field gets the focus: type the value, then press Enter.

## Enter a value

Values use free engineering notation: `6.8p`, `6,8 pF`, `15n`, `869M`, `2k2`, `4R7`, `1e-9`. The point and
the comma are both accepted as the decimal separator.

Prefixes and units are case-sensitive: `m` is milli, `M` is mega. An ambiguous entry such as `869mhz` is
rejected.

## Tune a value

| Gesture | Effect |
|---|---|
| Mouse wheel or ↑ ↓ arrows on a field | ± 1 % (± 1° for an angle); Shift: × 10; Alt: ÷ 10 |
| "Adjustment" slider | Sweeps the range chosen next to it (by default the whole locus, from zero to infinity); returns to the centre when released |
| Drag a TP point on the chart | Tunes the element that ends at this point, along its locus |
| Drag the active DP (DP1 by default) | Moves a fixed load |

## Keyboard shortcuts

| Key | Action |
|---|---|
| `F1` | Documentation |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |
| `Ctrl+S` | Save the project folder (a `.zip` in a browser) |
| `Ctrl+O` | Open a project |
| `Del` | Delete the selected element |
| `Esc` | Deselect, or close a menu |
| ← → | Move through the schematic |
| `+` `−` `0` and arrows | Zoom, fit and pan the chart |

## Share a project

The project is encoded in the page address, so "Copy link" is enough to share it. "Save" writes the whole
project folder; see [Files and exports](files-and-exports.md).
