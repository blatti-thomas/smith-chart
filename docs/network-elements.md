# Network elements

The network is built from the load towards the source. A series element moves the impedance along a
constant-r circle; a shunt element moves it along a constant-g circle. Each element draws its trajectory
on the chart, sampled from zero to its value.

## Editing the schematic

Drag an element from the palette onto the schematic: a bar shows where it will be inserted. Dropping it on the
middle of an element replaces that element (the same kind keeps its values and only changes connection).
Drag an element of the schematic to move it, or out of the schematic to delete it. The selected element also
has a × button. Esc cancels a drag; Undo (Ctrl+Z) reverts any of these. A click on the palette still inserts
after the selected element.

## Magnetic steps

With **Snap** on (button next to the element palette, on by default), dragging a point or a marker on the chart,
or using an element's slider, moves in steps: preferred values of the chosen E series for R, L and C, 5° for
lines and stubs, 0.1 for a transformer ratio. On a plot, a marker is pulled to a dip, a band edge or f0, and
otherwise to round frequencies. Hold Alt to drag freely. Typed values are never rounded.

## Load

The load (the active data point, DP1 by default) can be:

- a fixed impedance, entered as Z, Y, normalized value, Γ or S11 (dB and phase);
- a series or parallel R-L-C circuit;
- a Z(f) table, imported from a Touchstone, CITI or CSV file.

During a sweep, a fixed impedance stays fixed (as in Smith), an R-L-C circuit varies with frequency, and a
table is interpolated linearly on Γ, without extrapolation.

## Lumped elements

R, L and C, in series or shunt. L and C accept a finite Q: the series resistance is given directly, or
derived from a Q at one frequency. This resistance is constant over frequency.

Z_L = jωL, Z_C = 1/(jωC), ω = 2πf.

## Lines

A series transmission line has a characteristic impedance Zc, an effective permittivity εr_eff and a
length given as the rotation of arg Γ in degrees (a full turn is λ/2, so 180° is λ/4 and the length in λ/4 is
arg Γ / 180), in λ/4, in λ, or in mm (electrical or physical).

- The electrical length is defined at a reference frequency. The line keeps its physical length when the
  frequency varies.
- Physical length = electrical length / √εr_eff.
- Loss α is in dB per metre of physical length. By default it follows α·√(f/f_ref) (conductor loss); it
  can also be constant.
- The trajectory is drawn even with losses.

## Stubs

Open or short-circuited shunt stubs, with optional losses:

- open stub: Y = tanh(γl)/Zc;
- short-circuited stub: Y = coth(γl)/Zc.

## Ideal transformer

An ideal transformer of ratio n gives Zin = n²·Z, with n = turns on the source side / turns on the load
side. The direction of the ratio is shown in the interface.

## R-L-C combinations

Two R-L-C macro-components can be inserted, as in Smith: a parallel R-L-C in series and a series R-L-C
in shunt. The circuit follows the connection: switching an R-L-C from series to shunt turns it into a
series R-L-C, and back. The other two combinations need no macro-component: a series R-L-C in series is
R, L and C in series one after the other, and a parallel R-L-C in shunt is R, L and C in shunt one after
the other. A project saved by an earlier version with one of them opens with these equivalent R, L and C
elements.

The point an R-L-C moves to depends on the frequency, as for L and C: on one side of resonance L
dominates, on the other side C. At resonance L and C cancel out and the point lies on the real axis, set
by R.

## Zero and infinite values

A zero or infinite element value is accepted: the element becomes transparent or blocking. The engine
handles short circuits and open circuits exactly, without division before display.
