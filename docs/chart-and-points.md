# Chart and points

## Planes and grid

The chart shows the Z plane, the Y plane, or both superimposed (both by default; the choice is in Options → Settings, Displayed planes). The grid density adapts to the
zoom level. Labels are normalized or in Ω / mS.

The Smith / Z (R, X) / Y (G, B) / Polar (Γ) buttons above the chart change the plane itself. The trajectories,
the sweep, the circles and the points are all projected onto it, and points are dragged there as on the
Smith chart. A marker shows the coordinates of the plane first.

- Z and Y are Cartesian planes: R and X, G and B. Each axis fills the window, so circles may look like
  ellipses. The 1:1 button gives both axes the same scale.
- Polar shows Γ, as the Polar format of a network analyzer: circles of constant
  |Γ| and rays of constant phase. The Smith chart is the same plane under another grid, so a curve has the
  same shape on both. The axes are graduated in Re Γ and Im Γ, the rim in degrees, and a marker gives the real
  part, the imaginary part and the angle.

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
- Math: the [math traces](#math-traces)

The chosen formats are a user setting, kept from one session to the next; they are not part of the
project. Hovering over a plot moves the cursor on the chart, and the other way round.

## Measurement cursors

The **Cursors** button above the chart shows two cursors, A and B, on the chart and on the three plots, as on
an oscilloscope. Drag them on the chart or on a plot. The "Measurements" panel chooses the curve they follow
(sweep, measured load, comparison trace or math trace) and the plot that is measured.

| Mode | Behaviour |
|---|---|
| **Snap to curve** on (default) | A and B slide along the curve, at the same frequencies on the chart and on the plots |
| **Snap to curve** off | A and B are free points of the chart; the levels Y1 and Y2 can also be dragged on the plots |
| Alt while dragging on the chart | The opposite of Snap to curve |
| Shift while dragging | Nearest minimum of the curve |

The table gives the frequency, R, X and Γ at A and B, their differences, then for the measured plot the
values, the slope, the minimum, the maximum, the mean, the peak-to-peak value and the band. The band is the
range around the minimum that stays at or under the **Threshold** (around the maximum, at or above it, for
the return loss). It is searched between A and B only: ≤ or ≥ before a frequency means that it goes further.
Values between two samples of the sweep are interpolated linearly. The cursors are saved in the project.

## Math traces

The "Math" panel computes up to four traces from the sweep, which must be on. They are drawn on the plots set
to the **Math** format; the first one sets the third plot to it when no plot has it. The cursors can follow them.

| Element | Meaning |
|---|---|
| `S11`, `Z`, `Y` | Reflection coefficient, impedance (Ω) and admittance (S) at the network input, complex |
| `T1`, `T2`… | S11 of the comparison traces, in their order, at the same frequencies |
| `f`, `Z0`, `pi`, `j` | Frequency (Hz), reference impedance, constants |
| `+ - * / ^` and brackets | Complex arithmetic |
| `abs`, `re`, `im`, `phase`, `conj` | Magnitude, parts, phase (degrees, unwrapped), conjugate |
| `db`, `log`, `log10`, `exp`, `sqrt` | 20·log10 of the magnitude, natural and decimal logarithms, exponential, square root |
| `min`, `max` | With one argument, the extreme over the sweep; with several, the extreme at each frequency |
| `deriv` | Derivative with respect to the frequency, per hertz |

Examples: `abs(S11 - T1)` (distance to a comparison trace), `im(Z)/(2*pi*f)*1e9` (equivalent series
inductance in nH), `db(S11) - min(db(S11))`. When the result is complex, its real part is drawn and a note
says so. The expressions are saved in the project.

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
