# Smith Chart

Smith Chart is an interactive Smith chart and impedance-matching tool. It was built for the SysRF course
(HEIG-VD, chapter 8) to replace Smith V3.10 by F. Dellsperger. The whole tool is a single HTML file: it needs
no installation and no network connection. The interface is available in English, French, German, Italian
and Spanish.

![L-section matching network, Smith chart and frequency sweep plots](screenshots/main-light.png#only-light)
![L-section matching network, Smith chart and frequency sweep plots](screenshots/main-dark.png#only-dark)

*An L-section network (series 2.055 nH, shunt 4.862 pF) matches a 15 + j10 Ω load to 50 Ω at 1 GHz:
schematic, element trajectories on the chart, VSWR circle, readout panel and frequency sweep plots.*

## What it does

- Build a matching network from the load towards the source, with lumped elements, lines, stubs and an
  ideal transformer, and see each element's trajectory on the chart.
- Read Z, Y, Γ, VSWR, return loss, mismatch loss and Q anywhere on the chart.
- Synthesize matching networks automatically (L, π, T, stubs, λ/4 transformer) and rank the solutions.
- Optimize a network over several frequency bands at once.
- Design an amplifier: stability, gain and noise-figure circles.
- Import Touchstone, CITI and CSV measurements; export the chart, the schematic, CSV data and netlists.

## Download

Desktop builds are attached to every
[release](https://github.com/blatti-thomas/smith-chart/releases/latest). The links below always point to
the latest version.

| Platform | Download |
|---|---|
| Windows (installer) | [Smith-Chart-Windows-Setup-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Setup-x64.exe) |
| Windows (portable, no installation) | [Smith-Chart-Windows-Portable-x64.exe](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Windows-Portable-x64.exe) |
| macOS, Apple Silicon (M1 and later) | [Smith-Chart-macOS-arm64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-arm64.dmg) |
| macOS, Intel | [Smith-Chart-macOS-x64.dmg](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-macOS-x64.dmg) |
| Linux, x86-64 (AppImage) | [Smith-Chart-Linux-x86_64.AppImage](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x86_64.AppImage) |
| Linux, x86-64 (archive) | [Smith-Chart-Linux-x64.tar.gz](https://github.com/blatti-thomas/smith-chart/releases/latest/download/Smith-Chart-Linux-x64.tar.gz) |

You can also skip the installer: download the repository and open `index.html` in a browser. Opening it
directly from `file://` has not been verified; see [Limitations](limitations.md).

### First launch

The builds are not code-signed. They are made by the public GitHub Actions workflow of the repository.

- **Windows:** SmartScreen may warn on first launch. Click "More info", then "Run anyway".
- **macOS:** open the app with right-click → Open the first time, or run
  `xattr -dr com.apple.quarantine "/Applications/Smith Chart.app"`.
- **Linux:** make the AppImage executable (`chmod +x Smith-Chart-Linux-x86_64.AppImage`) and run it. On
  recent Ubuntu releases it needs FUSE 2 (`libfuse2`); otherwise use the archive.

## Source and license

The source code is on [GitHub](https://github.com/blatti-thomas/smith-chart), under the MIT license.
