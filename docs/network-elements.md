# Network elements

The network is built from the load towards the source. A series element moves the impedance along a
constant-r circle; a shunt element moves it along a constant-g circle. Each element draws its trajectory
on the chart, sampled from zero to its value.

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
length in degrees, in λ, or in mm (electrical or physical).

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

A parallel R-L-C circuit inserted in series, a series R-L-C circuit inserted in shunt, and the other two
combinations.

## Zero and infinite values

A zero or infinite element value is accepted: the element becomes transparent or blocking. The engine
handles short circuits and open circuits exactly, without division before display.
