# Chart and points

## Planes and grid

The chart shows the Z plane, the Y plane, or both superimposed (both by default; the choice is in Options → Settings, Displayed planes). The grid density adapts to the
zoom level. Labels are normalized or in Ω / mS.

The "Extended chart" option shows the chart up to |Γ| = 2, with the grid of the r < 0 region. Points with
|Γ| > 1 are flagged "active / unstable".

The chart uses three hues by default: Z in red, Y in blue, the frequency sweep in green. Trajectories,
circles and the selection are drawn in ink and told apart by stroke style and a label. This palette was
checked for colour-blindness. You can change it in the [settings](settings.md).

## Navigate

| Gesture | Effect |
|---|---|
| Mouse wheel | Zoom, centred on the pointer |
| Drag the background | Pan |
| `0` or the Fit button | Fit |
| Double-click on the chart | Add a data point; on the curve of a measured or R-L-C load, set f0 |
| `+` `−` and arrows | Zoom and pan from the keyboard |

## Points

The tool uses the same names as Smith:

| Point | Meaning |
|---|---|
| **DP** (data point) | A load point that you enter. The active DP (DP1 by default) is the project load. |
| **TP** (transformed point) | The impedance after each element: TP2 follows the first element, TP3 the second, and so on. |
| **SP** (sweep point) | A sample of the frequency sweep. |

Dragging a TP point tunes the element that ends at this point, along its locus. Dragging the active DP
moves a fixed load.

Click the load or an element (chart point, schematic symbol or table row) to edit its values in a window next to it; Esc closes it. The **Conjugate** button of the load replaces it by its complex conjugate (an R-L-C load becomes the fixed conjugate impedance at f0).

An R-L-C element has three values: choose in its window which one **Drag** changes (R, L or C), or press that key while dragging its TP point. The dashed curve shows where the point can go.

### Several data points

A double-click inside the chart adds a data point at that position (its impedance is read from Γ, at the
current zoom) and makes it the load. Nothing is added outside the disc |Γ| ≤ 1, and a project holds at most
100 data points. The new point is named DPn, n being its place in the list: after a removal, a number can
be used again.

With a measured (Z(f)) or R-L-C load, a double-click never replaces the load. On the curve, it sets f0
(shown as "f0 / fmatch" in the top bar) to the frequency of that point, which becomes the starting point of
the match. Elsewhere it does nothing.

The other data points stay on the chart, in ink with their label; a click makes one the load and opens its values.
The "Points" table lists them: click a row to make that point the load, or remove it with its × button
(the last one stays). Activating or adding a point replaces an R-L-C or Z(f) load by a fixed impedance; a
message says so, and undo brings the load back. The list is saved in the project file and the link; an
older project opens with one data point, its load.

## Readout

The readout panel gives Z, Y, Γ (magnitude in dB and phase), VSWR, return loss, mismatch loss, Q, the
normalized values and the equivalent series and parallel components. It shows the values for the cursor,
a hovered point, a sweep sample or, by default, the network input.

## Frequency sweep and plots

The "Frequency sweep" panel sets the start, end and number of points, on a linear or log scale. The sweep
is drawn on the chart in green, with an arrow for increasing frequency, and is recomputed live while you
tune.

Each of the three frequency plots has a format menu, as on a network analyzer:

- Log Mag (|S11| in dB) and Lin Mag (|Γ|)
- Phase of Γ
- VSWR, return loss, mismatch loss
- Real part, imaginary part and magnitude of Zin
- Group delay of Γ (−dφ/dω, in ns)

The chosen formats are a user setting, kept from one session to the next; they are not part of the
project. Hovering over a plot moves the cursor on the chart, and the other way round.

## Frequency markers

Markers M1 … M8 pin chosen frequencies, for instance where a band should be matched. Click a frequency plot, or
Shift+click the sweep or band curve on the chart, to place one; the "Markers" panel (Design tab) also adds
them and takes an exact frequency. The panel lists Z, return loss and VSWR at the input for each marker.

- Drag a marker on a plot to change its frequency; hold Shift to snap to a dip of |S11|. The **Dip** button
  does the same from the panel.
- Drag a marker on the chart to tune the selected element (by default the last one that can be tuned) at the
  marker's frequency. The dashed curve shows where the point can go, and the other markers follow.

Click a marker (chart, plot or its row in the panel) to select it: f0 takes its frequency, so the points and the
matching work there, and f0 follows that marker when it moves. Undo restores the previous f0. Bringing a marker to the centre matches that frequency, but the bottom of the dip may sit
slightly aside. Markers are saved in the project.

## Circles

The "Circles" panel draws constant-VSWR, constant-|Γ| and constant-Q circles, with preset buttons
(VSWR 1.2 … 10, |Γ| −20 … −3 dB, entered in dB, Q 0.2 … 10) and switches for the chart labels.

## Course mode

Course mode shows, for each element, the constant-r or constant-g circle it follows, with a Δx / Δb label
as on the course slides, and the z ↔ y symmetry about the centre.
