# Amplifier

![Amplifier panel with stability circles on the chart](screenshots/amplifier-light.png#only-light)
![Amplifier panel with stability circles on the chart](screenshots/amplifier-dark.png#only-dark)

*The amplifier panel with the BFG33G example: S parameters, stability circles, gain and noise figure.*

The "Amplifier" panel takes the S parameters of a transistor, entered by hand or read from an imported
`.s2p` or CITI file. It draws on the chart:

- the input and output stability circles;
- constant-gain circles;
- constant noise-figure circles (when noise parameters are available).

It gives the stability factors K and μ, and the maximum gains MAG and MSG.

For an imported `.s2p` or CITI file, the panel also shows a gain table per frequency (K, μ, MAG, MSG) and
plots of gain, stability and return loss against frequency.

## How the network connects

The source seen by the transistor is the network input. Start from 50 Ω as the "load" and build the network
towards the transistor (method 2 of Dellsperger's example 14).

## Limits

The circles are drawn for one frequency at a time; the gain table and plots cover all the frequencies of an
imported file. There is no unilateral figure of merit.
