# JOKER53's GRUB

> A curated collection of source-driven GRUB2 boot-menu themes for Linux, with faithful browser previews and a transactional installer.

[![ShellCheck](https://github.com/KADHIRAVANEG/grub-themes/actions/workflows/shellcheck.yml/badge.svg)](https://github.com/KADHIRAVANEG/grub-themes/actions/workflows/shellcheck.yml)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**Preview every theme before touching your bootloader →** [kadhiravaneg.github.io/grub-themes](https://kadhiravaneg.github.io/grub-themes/)

```bash
git clone https://github.com/KADHIRAVANEG/grub-themes.git gorgeous-grub
cd gorgeous-grub
sudo ./install.sh
```

Pick a theme from the dropdown, reboot, enjoy.

---

## What you get

Each theme ships its original background image, bundled GRUB font, selection assets, and a hand-written `theme.txt`. Newer themes also use a transparent `overlay.png` so substantial interface artwork can be added without modifying or dimming the supplied background.

| #  | Slug          | Vibe                                                        | Status |
| -- | ------------- | ----------------------------------------------------------- | ------ |
| 01 | `miku`        | Centered cyan hologram panel, vocaloid energy               | ✅ |
| 02 | `penguin`     | ASCII Tux terminal, classic GNU/Linux feel                  | ✅ |
| 03 | `nes`         | 8-bit cartridge select screen, PRESS START                  | ✅ |
| 04 | `street`      | Cyberpunk right-rail terminal, magenta neon glitch          | ✅ |
| 05 | `noir`        | Spider-Noir comic panel, halftone rain, hard-boiled menu    | ✅ |
| 06 | `bmw`         | Cinematic automotive HUD, telemetry bars and throttle       | ✅ |
| 07 | `nimbus`      | Soft-sky bottom menu & rEFInd horizontal dock (Maintenance) | 🔧 |
| 08 | `gas_station` | Retro pump display & rEFInd horizontal dock (Maintenance)   | 🔧 |
| 09 | `celebrate`   | Hand-drawn lineup & rEFInd horizontal dock (Maintenance)    | 🔧 |
| 10 | `ben`         | Ben 10 Omnitrix dial & rEFInd horizontal dock (Maintenance) | 🔧 |
| 11 | `motorcycle`  | Framed ignition console and road-status instrumentation     | ✅ |
| 12 | `spider`      | Angled right-side hero rail                                 | ✅ |
| 13 | `comic_spider`| Offset comic issue frame and chapter stack                  | ✅ |
| 14 | `bmw_gtr`     | Right telemetry console with a motorsport graph             | ✅ |
| 15 | `money`       | Circular fortune dial and centered editorial composition    | ✅ |
| 16 | `yorha`       | Translucent monochrome system readout                       | ✅ |
| 17 | `batman_signal` | Angular signal-response console                           | ✅ |
| 18 | `whisky`      | Double-bordered vintage reserve card                        | ✅ |
| 19 | `batman_city` | Low cinematic command strip                                 | ✅ |
| 20 | `thugs`       | Full-height afterlife terminal                              | ✅ |
| 21 | `brutalist`   | Centered Swiss-Brutalist cream canvas & crimson selector    | ✅ |
| 22 | `wiz`         | Cloud-white Wiz canvas, cobalt selector & wizard artwork    | ✅ |
| 23 | `epaper`      | Matte monochrome EPD reader, inverted ink & ridge engraving | ✅ |
| 24 | `blocks`      | Dark pixel grid over world map canvas & foreground blocks   | ✅ |
| 25 | `win95`       | Classic 1995 beveled desktop dialog & Start taskbar         | ✅ |
| 26 | `cassette`    | 90s Walkman chrome cassette tape & printed SIDE A J-card    | ✅ |
| 27 | `blueprint`   | Prussian blue CAD motherboard schematic & DWG title block   | ✅ |
| 28 | `nothing`     | Matte OLED black, DotGothic heading & Glyph LED matrix      | ✅ |
| 29 | `synth`       | Anodized hardware synth deck, encoders & recessed OLED menu | ✅ |
| 30 | `amber`       | Vintage CRT amber phosphor mainframe & oscilloscope trace   | ✅ |
| 31 | `kyoto`       | Warm washi paper, sumi-e bamboo scroll & vermilion seal     | ✅ |
| 32 | `neobrutal`   | Thick black borders, pastel window stack & hard shadows     | ✅ |

✅ = fully working (GRUB2 standard vertical) | 🔧 = maintenance (horizontal dock / rEFInd companion)

> [!NOTE]
> **Bootloader Navigation: GRUB2 Vertical vs. rEFInd Horizontal**
> - **GNU GRUB2 (Standard / Universal)**: GRUB2 natively renders vertical boot menus (`↑` / `↓`) across all Linux distributions, Legacy BIOS, and UEFI.
> - **rEFInd Companion (Native Horizontal Icon Docks)**: For UEFI systems desiring a native horizontal icon dock (`←` / `→`), companion themes (`refind/theme.conf`) are provided for select themes (`nimbus`, `gas_station`, `celebrate`, `ben`). Install with:
>   ```bash
>   sudo ./install.sh -r <theme>
>   ```

---

## Theme Previews

<table>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/miku.jpg"><img src="./docs/previews/miku.jpg" alt="miku" width="280"/></a><br/>
      <b>01 · <code>miku</code></b><br/>
      <sub>Centered cyan hologram panel</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/penguin.jpg"><img src="./docs/previews/penguin.jpg" alt="penguin" width="280"/></a><br/>
      <b>02 · <code>penguin</code></b><br/>
      <sub>ASCII Tux terminal</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/nes.jpg"><img src="./docs/previews/nes.jpg" alt="nes" width="280"/></a><br/>
      <b>03 · <code>nes</code></b><br/>
      <sub>8-bit cartridge select screen</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/street.jpg"><img src="./docs/previews/street.jpg" alt="street" width="280"/></a><br/>
      <b>04 · <code>street</code></b><br/>
      <sub>Cyberpunk right-rail terminal</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/noir.jpg"><img src="./docs/previews/noir.jpg" alt="noir" width="280"/></a><br/>
      <b>05 · <code>noir</code></b><br/>
      <sub>Spider-Noir comic panel</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/bmw.jpg"><img src="./docs/previews/bmw.jpg" alt="bmw" width="280"/></a><br/>
      <b>06 · <code>bmw</code></b><br/>
      <sub>Cinematic automotive HUD</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/nimbus.jpg"><img src="./docs/previews/nimbus.jpg" alt="nimbus" width="280"/></a><br/>
      <b>07 · <code>nimbus</code></b><br/>
      <sub>Soft-sky bottom menu (rEFInd 🔧)</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/gas_station.jpg"><img src="./docs/previews/gas_station.jpg" alt="gas_station" width="280"/></a><br/>
      <b>08 · <code>gas_station</code></b><br/>
      <sub>Retro pump display (rEFInd 🔧)</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/celebrate.jpg"><img src="./docs/previews/celebrate.jpg" alt="celebrate" width="280"/></a><br/>
      <b>09 · <code>celebrate</code></b><br/>
      <sub>Hand-drawn lineup (rEFInd 🔧)</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/ben.jpg"><img src="./docs/previews/ben.jpg" alt="ben" width="280"/></a><br/>
      <b>10 · <code>ben</code></b><br/>
      <sub>Ben 10 Omnitrix dial (rEFInd 🔧)</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/motorcycle.jpg"><img src="./docs/previews/motorcycle.jpg" alt="motorcycle" width="280"/></a><br/>
      <b>11 · <code>motorcycle</code></b><br/>
      <sub>Framed ignition console</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/spider.jpg"><img src="./docs/previews/spider.jpg" alt="spider" width="280"/></a><br/>
      <b>12 · <code>spider</code></b><br/>
      <sub>Angled right-side hero rail</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/comic_spider.jpg"><img src="./docs/previews/comic_spider.jpg" alt="comic_spider" width="280"/></a><br/>
      <b>13 · <code>comic_spider</code></b><br/>
      <sub>Offset comic issue frame</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/bmw_gtr.jpg"><img src="./docs/previews/bmw_gtr.jpg" alt="bmw_gtr" width="280"/></a><br/>
      <b>14 · <code>bmw_gtr</code></b><br/>
      <sub>Right telemetry console</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/money.jpg"><img src="./docs/previews/money.jpg" alt="money" width="280"/></a><br/>
      <b>15 · <code>money</code></b><br/>
      <sub>Circular fortune dial</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/yorha.jpg"><img src="./docs/previews/yorha.jpg" alt="yorha" width="280"/></a><br/>
      <b>16 · <code>yorha</code></b><br/>
      <sub>Translucent monochrome readout</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/batman_signal.jpg"><img src="./docs/previews/batman_signal.jpg" alt="batman_signal" width="280"/></a><br/>
      <b>17 · <code>batman_signal</code></b><br/>
      <sub>Angular signal-response console</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/whisky.jpg"><img src="./docs/previews/whisky.jpg" alt="whisky" width="280"/></a><br/>
      <b>18 · <code>whisky</code></b><br/>
      <sub>Double-bordered vintage reserve</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/batman_city.jpg"><img src="./docs/previews/batman_city.jpg" alt="batman_city" width="280"/></a><br/>
      <b>19 · <code>batman_city</code></b><br/>
      <sub>Low cinematic command strip</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/thugs.jpg"><img src="./docs/previews/thugs.jpg" alt="thugs" width="280"/></a><br/>
      <b>20 · <code>thugs</code></b><br/>
      <sub>Full-height afterlife terminal</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/brutalist.jpg"><img src="./docs/previews/brutalist.jpg" alt="brutalist" width="280"/></a><br/>
      <b>21 · <code>brutalist</code></b><br/>
      <sub>Swiss-Brutalist cream canvas</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/wiz.jpg"><img src="./docs/previews/wiz.jpg" alt="wiz" width="280"/></a><br/>
      <b>22 · <code>wiz</code></b><br/>
      <sub>Cloud-white Wiz &amp; cobalt selector</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/epaper.jpg"><img src="./docs/previews/epaper.jpg" alt="epaper" width="280"/></a><br/>
      <b>23 · <code>epaper</code></b><br/>
      <sub>Matte monochrome EPD reader</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/blocks.jpg"><img src="./docs/previews/blocks.jpg" alt="blocks" width="280"/></a><br/>
      <b>24 · <code>blocks</code></b><br/>
      <sub>Dark pixel grid &amp; world map</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/win95.jpg"><img src="./docs/previews/win95.jpg" alt="win95" width="280"/></a><br/>
      <b>25 · <code>win95</code></b><br/>
      <sub>1995 beveled desktop dialog</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/cassette.jpg"><img src="./docs/previews/cassette.jpg" alt="cassette" width="280"/></a><br/>
      <b>26 · <code>cassette</code></b><br/>
      <sub>Chrome tape &amp; SIDE A J-card</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/blueprint.jpg"><img src="./docs/previews/blueprint.jpg" alt="blueprint" width="280"/></a><br/>
      <b>27 · <code>blueprint</code></b><br/>
      <sub>CAD motherboard schematic</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/nothing.jpg"><img src="./docs/previews/nothing.jpg" alt="nothing" width="280"/></a><br/>
      <b>28 · <code>nothing</code></b><br/>
      <sub>Matte OLED &amp; Glyph LED matrix</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/synth.jpg"><img src="./docs/previews/synth.jpg" alt="synth" width="280"/></a><br/>
      <b>29 · <code>synth</code></b><br/>
      <sub>Anodized hardware synth deck</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/amber.jpg"><img src="./docs/previews/amber.jpg" alt="amber" width="280"/></a><br/>
      <b>30 · <code>amber</code></b><br/>
      <sub>Vintage CRT amber phosphor</sub>
    </td>
  </tr>
  <tr>
    <td align="center" width="33%">
      <a href="./docs/previews/kyoto.jpg"><img src="./docs/previews/kyoto.jpg" alt="kyoto" width="280"/></a><br/>
      <b>31 · <code>kyoto</code></b><br/>
      <sub>Washi paper &amp; sumi-e scroll</sub>
    </td>
    <td align="center" width="33%">
      <a href="./docs/previews/neobrutal.jpg"><img src="./docs/previews/neobrutal.jpg" alt="neobrutal" width="280"/></a><br/>
      <b>32 · <code>neobrutal</code></b><br/>
      <sub>Pastel window stack &amp; hard shadows</sub>
    </td>
    <td width="33%"></td>
  </tr>
</table>

---

## How it works

`install.sh`:

1. Detects your GRUB layout (`/boot/grub` on Debian/Ubuntu/Arch, `/boot/grub2` on Fedora/RHEL).
2. Runs pre-flight checks — verifies GRUB is installed, `theme.txt` exists and is non-empty, and `/boot` has enough free space before writing anything.
3. Backs up `/etc/default/grub` → `/etc/default/grub.gorgeous.bak` **on first run only**.
4. Copies the chosen theme into `/boot/grub/themes/<slug>/`.
5. Upserts these keys in `/etc/default/grub`:
   - `GRUB_THEME=/boot/grub/themes/<slug>/theme.txt`
   - `GRUB_TIMEOUT=15`
   - `GRUB_GFXMODE=auto`
   - `GRUB_GFXPAYLOAD_LINUX=keep`
   - `GRUB_TERMINAL_OUTPUT=gfxterm`
6. Regenerates GRUB config with `update-grub` or `grub[2]-mkconfig`.

---

## Commands

```bash
sudo ./install.sh                  # interactive dropdown
sudo ./install.sh miku             # install specific theme by slug
sudo ./install.sh -t 10            # set boot timeout to 10 seconds
sudo ./install.sh -t 10 miku       # set timeout AND install theme
sudo ./install.sh -r nimbus        # install rEFInd companion theme (native horizontal dock)
sudo ./install.sh -l               # list all themes
sudo ./install.sh -u               # restore original /etc/default/grub
sudo ./install.sh -u --purge       # restore config AND delete theme files
sudo ./install.sh -h               # help
```

---

## Requirements

- GRUB2 installed (`update-grub`, `grub-mkconfig`, or `grub2-mkconfig` on `$PATH`)
- `bash` 4+, `sed`, `find`, `cp`, `install`, `df`, `du`
- Root — writes to `/etc/default/grub` and `/boot/`
- Node.js — only needed when regenerating the offline website catalog
- ImageMagick — only needed when authoring or regenerating raster interface assets

## Theme architecture and preview accuracy

The browser does not use a separately designed mock-up. It parses the same `theme.txt` installed by GRUB and renders its desktop image, image layers, labels, boot-menu layers, styled boxes, item spacing, class icons, fonts, colors, and timeout bar. Menu-frame and row-slice dimensions are included in the browser geometry so the preview follows GRUB's real nine-slice layout. `catalog.generated.js` embeds those files so the gallery also works when `index.html` is opened directly with a `file://` URL.

The new themes separate artwork into two layers:

- `background.jpg` or `background.png` is the untouched supplied wallpaper.
- `overlay.png` is a transparent 1920×1080 interface layer referenced by a GRUB `image` component.

GRUB presents entries as a vertical list (`↑` / `↓`). Dramatically different designs are created around that list with interface overlays, styled boxes, multiple menu layers, labels, images, frames, spacing, and selection assets. For native horizontal icon docks (`←` / `→`), use the companion rEFInd mode (`sudo ./install.sh -r <theme>`). Standard GRUB themes do not play GIF or video backgrounds.

Every theme includes normal and selected row artwork plus 18×18 class icons for Linux distributions, Windows, firmware, and recovery entries. Geometry is checked at 1024×768, 1366×768, 1920×1080, and 2560×1440. The supplied background files remain unchanged; interface artwork stays in separate transparent overlays and styled-box assets.

---

## Tested on

Debian, Ubuntu, Arch, Manjaro, Fedora, CachyOS.

---

## Troubleshooting

**Theme looks pixelated or screen goes blank**
GRUB_GFXMODE=1920x1080x32
Edit `/etc/default/grub`, replace with your resolution, then `sudo update-grub`.

**Windows or other OS entries disappeared**
Make sure `GRUB_DISABLE_OS_PROBER=true` is not set in `/etc/default/grub`.
```bash
sudo pacman -S os-prober        # Arch/CachyOS
sudo apt install os-prober      # Debian/Ubuntu
sudo dnf install os-prober      # Fedora
```

**Theme doesn't appear with Secure Boot enabled**
Graphical GRUB themes require `gfxterm` which can conflict with Secure Boot. See your distro's docs.

**"no themes found" error**
Run from the cloned repo root:
```bash
cd gorgeous-grub
sudo ./install.sh
```

**"/boot has insufficient space"**
```bash
sudo pacman -Sc      # Arch/CachyOS
sudo apt autoremove  # Debian/Ubuntu
sudo dnf autoremove  # Fedora
```

---

## Browse before you install

The repo root is a self-contained static site. It can be opened directly:

```text
file:///path/to/grub-themes/index.html
```

After changing `themes.json` or any `theme.txt`, regenerate the offline catalog:

```bash
node tools/generate-catalog.mjs
```

For a complete code-level check without installing anything:

```bash
npm test
npm run test:browser
npm run test:visual
python3 tools/verify-qemu.py
```

Alternatively, serve it over HTTP:

Run locally:
```bash
python3 -m http.server 8000
# open http://localhost:8000
```

---

## Add your own theme

```bash
mkdir my-theme
# drop background.png (1920×1080) into the folder
# write theme.txt — see GRUB Theme Reference:
# https://www.gnu.org/software/grub/manual/grub/html_node/Theme-file-format.html
```

Register in gallery by adding an entry to `themes.json`, then:
```bash
node tools/generate-catalog.mjs
bash tests/validate.sh
```

See [Theme authoring](docs/THEME-AUTHORING.md) for the supported structure, layered-layout examples, preview contract, asset rules, and checklist.

---

## Undo

```bash
sudo ./install.sh -u               # restore /etc/default/grub
sudo ./install.sh -u --purge       # restore + delete theme files from /boot
```

---

## Development & Test Environment

You can test themes, scripts, and preview rendering locally without touching your system's bootloader:

```bash
# Run ShellCheck and the static validation suite
./tools/test-env.sh check

# Start a local web server to preview themes in browser (http://localhost:8000)
./tools/test-env.sh serve

# Render a high-resolution PNG snapshot of any theme
./tools/test-env.sh snapshot nimbus

# Launch an isolated virtual machine to test real GRUB theme rendering
./tools/test-env.sh qemu miku
```

---

## Repo layout
```
.
├── install.sh # interactive installer
├── README.md
├── LICENSE
├── index.html # GitHub Pages gallery
├── styles.css
├── app.js
├── themes.json # gallery manifest
├── catalog.generated.js # offline catalog generated from themes.json + theme.txt
├── tools/generate-catalog.mjs
├── tests/validate.sh
├── docs/THEME-AUTHORING.md
├── fonts/ # source TTF + converted pf2 fonts
├── miku/ # theme folders
├── penguin/
├── nes/
├── street/
├── noir/
├── bmw/
├── nimbus/
├── gas_station/
├── celebrate/
├── ben/
├── motorcycle/ # newer layered theme folders
├── spider/
└── ...
```
---

## Author

**KADHIRAVANEG** (alias **Kadhiravan E.G.**)
- GitHub: [@KADHIRAVANEG](https://github.com/KADHIRAVANEG)

## License

MIT for the code (`install.sh`, static site). See [LICENSE](./LICENSE).
Artwork is credited to KADHIRAVANEG based on the repository owner’s confirmation on 2026-12-05. Font-family notices are included with each theme; see [asset credits](docs/ASSET-CREDITS.md). The code’s MIT license and the separate font/artwork records are tracked in `themes.json`.
PRs welcome.

## Strengthen branch validation

See [Testing and local preview](docs/TESTING.md) for isolated installer tests, complete browser snapshots, and BIOS/UEFI QEMU captures across all themes. The gallery includes engine filters, resolution previews, accessible entry controls, and explicit test evidence. Disable a managed rEFInd theme with `sudo ./install.sh --uninstall-refind`; this preserves unrelated settings and leaves assets on disk.
