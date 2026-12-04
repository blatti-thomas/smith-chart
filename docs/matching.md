# Automatic matching

## Synthesis

The "Matching" panel synthesizes a network that matches the load to Z0, or to any impedance (conjugate
matching), at f0. The families are:

| Family | Detail |
|---|---|
| L network | Up to 4 solutions, depending on the load region |
| π and T | At an imposed Q; two solutions each |
| Single stub | Open or short-circuited, two positions |
| Double stub | Imposed spacing; the forbidden zone is flagged. Both stubs are of the same type. |
| λ/4 transformer | Real load, or approach line + λ/4 for a complex load |
| Series line + reactance | |
| Single series line | Line of computed impedance |

For π and T, Q is the highest node Q inside the network.

## Ranking the solutions

Solutions are ranked by maximum node Q and by actual bandwidth. The bandwidth is the range around f0 where
the return loss stays above a threshold. It is measured by sweeping the synthesized network with the
project's load model. Each solution also shows whether it is low-pass or high-pass and whether it passes or
blocks DC.

## Preferred values

The "Preferred values" panel rounds element values to the E12, E24 or E96 series, per element or for the
whole network. Γ, return loss and VSWR are shown before and after rounding. Rounding takes the nearest value
on a log scale; lines are not rounded.

## Multi-band matching

The "Multi-band" panel takes up to 8 bands (for example 863 … 870 MHz and 2.4 … 2.4835 GHz) and a return
loss goal. Each band is traced on the chart (thick green stroke, labels B1, B2…) and shaded on the plots.
A table gives the worst return loss and the worst VSWR of each band.
Once a band is set, the sweep curve outside the bands is drawn at minimal width.

To optimize:

1. Build a topology, for example two L-C cells or two line sections.
2. Check "Optimize" in the editor of each element to tune.
3. Click "Optimize". The tool looks for the values that maximize the worst return loss over all the bands
   at once.
4. Undo the result with `Ctrl+Z` if needed.

The optimizer tunes R, L and C values, transformer ratios, and the length (0 to 360°) and impedance
(Z0/5 to 5·Z0) of lines and stubs. It does not tune R-L-C circuits. It is a numerical search, with no
guarantee of a global optimum. See the [limitations](limitations.md).

Limits and preferred values: in Settings, "Optimizer limits" gives a minimum and a maximum for R, L, C, line
impedance and transformer ratio (empty: no limit), and E12, E24 or E96 for R, L and C. An element checked
"Optimize" can have its own limits in its editor; they take precedence. With a series, the result also states
the worst return loss before rounding.

Each band has its own color, width and line style on the chart (the color also shades the plots); they are saved
with the project.
