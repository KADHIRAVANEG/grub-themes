# Strengthen implementation

Policy: planning=deep; context_depth=dependency; verification_depth=impact;
delegation=none. Scope: repository code, isolated test roots, local preview.
No host bootloader modification or publication.

Acceptance:
1. Transactional GRUB uninstall; purge only after regeneration.
2. Staged rEFInd install, managed include, rollback, uninstall.
3. Asset-inclusive CI and validation-gated Pages deployment.
4. Real subprocess installer failure tests against disposable paths.
5. Ordered, resolution-aware browser rendering plus QEMU screenshots.
6. Browser-rendered snapshots with the complete menu.
7. Accessible search, dialog, simulator, and scoped keyboard handling.
8. Manifest schema, cross-file validation, honest provenance and test metadata.

Initial visual direction retained the dark shell; user feedback requested a
more substantial visual redesign. See the final visual revision below.
Functional improvements and existing interactions remain intact.

Validation: static assets/catalog; ShellCheck; installer failure tests;
manifest negative cases; browser keyboard/mobile/offline checks; isolated
QEMU theme matrix and screenshots. Record limitations explicitly.

## Observed results

- 32 themes captured at 1920×1080 and 1024×768 in BIOS and UEFI GRUB.
- Four rEFInd companions captured at both resolutions: 136 VM runs total.
- Recorded screenshots have the expected resolution and differ after a
  selection key. Compact evidence and screenshot hashes: [qemu-results.json](qemu-results.json).
- Website tests cover every theme, search/filter behavior, selected fonts,
  measured styled-box slices, source component order, accessible controls,
  keyboard scope, mobile overflow, offline catalog loading, and local HTTP.
- Celebrate uses unchanged original artwork with its live menu in the blank
  upper region, avoiding duplicated baked-in menu text.
- Six narrow menus now fit standard manifest entries at 1024×768 and 1920×1080.
- Font-family notices are bundled and artwork is owner-confirmed. Schema
  validation checks the supporting records and prevents missing font notices.

Review locally at http://127.0.0.1:8000. Full screenshots and contact sheets
are under ignored `artifacts/qemu/`; browser captures are under
`artifacts/browser/`. No host bootloader install, upload, or deployment ran.

## Visual revision

The first refresh retained too much of the old appearance. At the user's
request, the final visual pass changes presentation only and preserves all
existing interactions. The new direction uses a cool silver page (#f1f4f5),
white surfaces (#ffffff), ink (#192b31), muted slate (#5e7075), and deep teal
(#176c5b). Space Grotesk is the main typeface, with monospace for commands.
A split hero pairs a short headline with a monitor-framed existing theme
preview; the gallery has large artwork, quiet metadata, and clearer spacing.
No additional feature or interaction is introduced in this visual pass.

Final checks: 14 installer recovery tests and 13 manifest tests passed;
ShellCheck and static asset/catalog validation passed. Browser regression
passed for all 32 themes on local HTTP and the offline catalog. The visual
redesign was inspected at 1440px and 390px, with no horizontal overflow.

## Preview visibility and focus correction

The first renderer revision used forward source order. QEMU comparison showed
that GRUB paints canvas children in reverse source order. The browser now
mirrors that behavior, keeping decorative panels behind live menus/labels.
A validator and regression cases prevent placing `overlay.png` before live
content in theme source. Ten layered themes were recaptured in BIOS/UEFI at
both resolutions. YoRHa secondary text is darker for contrast on its pale panel.

Opening a preview now focuses its simulator immediately, so arrow navigation
works without an extra click. Copy/Close buttons retain their normal keyboard
behavior. Autoplay still cycles every ten seconds.

## Compact menu and credit follow-up

Six narrow-panel themes now disable unused GRUB icon space and use compact
PF2 fonts and padding. `tests/compact-layout.py` measures actual PF2 advances
against menu interiors and label widths at 1024px and 1920px. It checks all
standard manifest entries and fixed labels; arbitrary custom names are not
guaranteed to fit. Original background and overlay artwork is unchanged.

Font-family notices are bundled in every theme, with TTF hashes, embedded
metadata, pinned notice URLs, and a reproducible compact-font recipe.
Artwork is credited to KADHIRAVANEG based on owner confirmation on 2026-12-05;
`owner-confirmed` records that source without presenting it as an independent
license audit. See [asset credits](ASSET-CREDITS.md).
