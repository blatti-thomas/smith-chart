# Files and exports

## Projects

| Action | Result |
|---|---|
| Save (`Ctrl+S`) | Writes the project folder (desktop app) or downloads it as `Name.zip` (browser) |
| Open (`Ctrl+O`) | Reads `Name.json`; the desktop app also opens a project folder |
| New window (`Ctrl+Shift+N`) | Desktop app: opens another window, one project per window. A project already open in a window is not opened twice: that window comes to the front |
| Rename (File → Project properties) | Changes the project name: the folder, `Name.json` and the netlists are renamed. Refused if a project of that name already exists in the same location |
| Copy link | Encodes the project in the page address |

Saving is automatic in the desktop app: three seconds after the last change, `Name.json` is written again
(the delay restarts at each change), and once more when the window closes. `Ctrl+S` writes everything: the
JSON, `images/`, `data/` and `netlists/`. The top bar shows the project name and its state: Saved,
Saving…, Unsaved changes or Save failed; the window title shows the name, with a dot while changes are
not saved. The browser has no automatic save: `Ctrl+S` downloads `Name.zip`.

The project folder holds:

```
Name/
  Name.json
  images/    chart, schematic and plots, as SVG and PNG
  data/      points.csv, sweep.csv, circles.csv
  netlists/  Name.cir (LTspice), Name.ckt (Smith format)
```

An output that cannot be produced is skipped, and the status message says which. In the desktop app,
`Name.json` is saved again about 3 s after each change, the window title shows `Name •` until the project
is saved, and the File menu lists the recent projects. The app writes only inside the open project folder.

A link is limited to about 6000 characters: share a large tabulated load through the JSON file instead.
The display mode (Z / Y, graduations, theme) and the undo history are not saved in the project.

## Imports

These files are imported as the load:

- Touchstone `.s1p` and `.s2p` (version 1.x, MA / DB / RI formats, units Hz to GHz). For an `.s2p`, port 2
  is terminated in a load of your choice.
- CITI files, including noise parameters. Only the first data block is read.
- CSV tables "frequency, R, X". This covers EZNEC `LastZ.txt` files.

The sweep takes the frequency range of the file, with one point per measured point (2001 at most), so the
curve goes through every measured point. f0 picks the point of the measurement the match starts from:
type it in the top bar, or double-click on the curve.

A file dropped on the window opens directly: a `.json` file as a project, anything else as a measurement.

## Exports

All exports are in one **Export** button of the "Files and exports" panel, and in **File, Export**.

| Export | Format |
|---|---|
| Chart | SVG, PNG, clipboard |
| Schematic | SVG |
| Points, sweep and circles | CSV (separator `;` or `,`) |
| LTspice netlist | `.cir` |
| Smith-format netlist | `.ckt` (Dellsperger's format) |

The circles CSV gives the centre and radius of each circle in the Γ plane; for a |Γ| circle, the note column gives its value in dB.

!!! warning "LTspice netlist"
    The LTspice netlist is checked by an independent solver, not by LTspice itself. A fixed or tabulated
    load is replaced by its series equivalent at f0, and line losses are constant.
