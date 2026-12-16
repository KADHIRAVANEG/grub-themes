# Testing and local preview

These commands do not install themes or modify the host bootloader.

## Static checks and installer recovery

Requirements: Bash, Node.js 22+, Python 3, jq, file, strings, ShellCheck.

```bash
bash tools/test-env.sh check
```

Installer subprocess tests use `GORGEOUS_ROOT` pointing to a temporary directory
and `GORGEOUS_UPDATE_CMD` pointing to a mock executable. The mock may deliberately
fail after writing a generated config. Tests check byte-for-byte restoration,
asset retention, successful purge, original backups, slug rejection, and rEFInd
include switching. Never set these variables for a normal system install.

## Browser checks and complete snapshots

```bash
npm ci
npx playwright install chromium
npm run test:browser
./tools/test-env.sh snapshot nimbus 1024x768
```

Snapshots capture the browser's complete theme preview including labels,
selection, menu frames, normal rows, class icons, and GRUB frame insets. They
are browser approximations, not GRUB output.
The gallery and tests also work through `file://` using the generated catalog.
Fonts are served from bundled TTF files rather than requesting Google Fonts.

Optional environment variables: `PLAYWRIGHT_MODULE` points to an existing
Playwright module, `BROWSER_EXECUTABLE` selects a Chromium executable, and
`PREVIEW_URL` selects an HTTP URL for browser regression tests. Only use
`BROWSER_NO_SANDBOX=1` when your container environment requires it.

## Actual GRUB rendering

Requirements: QEMU, grub-mkrescue and its BIOS/UEFI modules, xorriso, Pillow,
`/usr/share/grub/unicode.pf2`, and OVMF for UEFI.

```bash
python3 tools/qemu-test.py all --engines grub-bios grub-uefi --resume
python3 tools/contact-sheets.py
python3 tools/verify-qemu.py
node tools/generate-catalog.mjs
```

For a quick check, replace `all` with a slug. Default resolutions are 1920×1080
and 1024×768. `--record` writes capture metadata to the manifest; `--resume`
skips successful runs with the current harness version. Each VM uses TCG,
no network, a temporary rescue ISO, and no host disks. Output is under
`artifacts/qemu/`, including initial and changed-selection screenshots, logs,
and a JSON report. Readiness requires the requested framebuffer size, visible
pixels, and a changed framebuffer after the selection key. Test entries carry
realistic GRUB `--class` values, so the captures also exercise each theme's
Linux, Windows, firmware, and recovery icons.

Capture status is deliberately **captured**, not **reviewed**. A screenshot and
responsive menu do not prove OS boot, firmware compatibility on physical
hardware, correct colors on all monitors, or readability of every entry.
Review actual screenshots at both resolutions before claiming those properties.

`python3 tools/verify-qemu.py` verifies exact dimensions, changed selections,
and the reviewed screenshot hashes stored in `docs/qemu-results.json`. After a
new matrix has been visually inspected, intentionally replace that baseline
with `python3 tools/verify-qemu.py --update`.

To detect drift between the local website and the reviewed GRUB output, first
generate browser snapshots for all themes and then run:

```bash
npm run test:visual
```

The normalized image comparison is a regression guard, not a claim that a web
browser and GRUB rasterize fonts identically.

`./tools/test-env.sh qemu <slug>` remains available for interactive testing.

## Local website

```bash
./tools/test-env.sh serve 8000
```

Open http://127.0.0.1:8000. Review desktop and mobile browsing, theme dialogs,
resolution changes, selection controls, and test/attribution details before
publishing. Main-branch Pages deployment now depends on successful validation.

The manual **QEMU theme captures** GitHub Actions workflow runs the complete
GRUB matrix and retains screenshots/logs as an artifact. It is separate from
fast pull-request validation because VM rendering takes longer.

### rEFInd companion captures

If rEFInd is installed, use its share directory; otherwise extract a trusted
distro package into a test directory without running its installer:

```bash
python3 tools/qemu-test.py all --engines refind-uefi \
  --refind-assets /usr/share/refind --record
node tools/generate-catalog.mjs
```

Only themes with companions are selected. The VM uses a temporary FAT disk,
manual preview entries, no timeout, and a Right key navigation assertion.
The sample entries launch no installed OS. The local test package was Arch's
rEFInd 0.14.2-3, SHA-256
`7038e41274c675f56a09e62914905a7da3499622dd2feefe9254b3f4b26d1c32`.
It was extracted under ignored test artifacts, not installed on the host.

## Compact menu checks and credits

`bash tools/test-env.sh check` also checks actual PF2 glyph advances and canvas
geometry for every theme at 1024×768, 1366×768, 1920×1080, and 2560×1440.
It covers standard manifest entries, fixed labels, menu frames, row frames,
padding, and icon space; it does not promise unlimited custom entry length.
Compact themes bundle narrower PF2 fonts where required. Generation parameters:
`tools/compact-fonts.json`.

Font-family notices travel with every installed theme. See
[Asset credits](ASSET-CREDITS.md) for upstream sources, embedded TTF metadata,
and the repository owner's artwork confirmation.
