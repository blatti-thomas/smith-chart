# Limitations

## Calculation

- The characteristic impedance of a lossy line stays real (low-loss approximation).
- The series resistance of a finite-Q component does not vary with frequency.
- Matching synthesis assumes lossless elements and air-filled lines (εr = 1), and matches at f0 only.
  Double stub: both stubs are of the same type. π and T: two solutions.
- Multi-band optimizer: numerical search (Nelder-Mead from the current values and 12 random starting
  points, fixed seed), with no guarantee of a global optimum.
    - It tunes R, L and C values, transformer ratios, and the length (0 to 360°) and impedance (Z0/5 to
      5·Z0) of lines and stubs; not R-L-C circuits.
    - It uses 15 points per band during the search and 41 for the table; the match targets Z0.
    - With 4 elements or more, the search blocks the interface for a few seconds.
    - A starting value outside these ranges (for example a line longer than 360°) is brought back into
      them, so the element may change slightly.
- E-series rounding takes the nearest value; lines are not rounded.
- Amplifier: circles for one frequency at a time; no unilateral figure of merit.

## Files

- Touchstone 1.x with 1 or 2 ports only: no version 2.0, no H or G parameters, no Z or Y for 2 ports.
- CSV tables do not accept the decimal comma.
- The LTspice netlist is checked by an independent solver, not by LTspice itself. A fixed or tabulated
  load is replaced by its series equivalent at f0; line losses are constant.
- Smith-format netlist: the transformer direction is not documented by Dellsperger, and the series
  resistances of components are not written.
- Smith `.xmlsc` projects are not read. A CITI file is read for its first data block only, and is not
  converted to Touchstone.
- A link is limited to about 6000 characters.
- The display mode (Z / Y, graduations, theme) and the undo history are not saved.

## Interface

- No grid outside the disc (|Γ| > 1), except in the extended chart: active points are placed there and
  flagged.
- A grid label may be hidden by a trajectory.
- The sweep plots the network input only; the VSWR axis is capped at 10.
- In course mode, a resistor shows no circle (it follows an x or b arc).
- Only the chart image can be copied to the clipboard; the schematic is exported as SVG.
- Dragging a point needs a mouse or a touch screen; with the keyboard, edit the value in its field.
- Not verified: Firefox and Safari, touch screens, paper printing, and opening `index.html` directly from
  `file://`.
- The German, Italian and Spanish translations were not reviewed by native speakers.

## Not included

These Smith functions are excluded on purpose:

- S → H / Z / Y / A conversion and re-export, polar plot of S12 / S21;
- CITI → Touchstone conversion;
- Touchstone 2.0 and files with more than 2 ports;
- tolerance analysis (Monte Carlo) and microstrip models.
