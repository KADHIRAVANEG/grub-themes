# Asset credits and font notices

## Fonts

Font-family license notices are now included under `fonts/licenses/` and copied
into each theme's `fonts/licenses/` directory, so a normal installation includes
the notices with its PF2 files. `fonts/licenses/index.json` records bundled TTF
hashes, copyright/version/license metadata, and pinned upstream notice URLs.

Ten source TTF families declare SIL OFL 1.1 in their own name tables. Notices
were retrieved from Google Fonts revision
`4662aa00aa3cbe69de11428b65ead922c2ab9683`. DejaVu's Bitstream Vera/Arev notice
and Liberation's OFL notice were collected from the installed font packages and
checked against the upstream license pages.

- [Google Fonts notice sources](../fonts/licenses/index.json)
- [DejaVu upstream license](https://dejavu-fonts.github.io/License.html)
- [Liberation upstream license](https://github.com/liberationfonts/liberation-fonts/blob/main/LICENSE)

The theme manifest records font families and individual notice paths. These
records verify the named family's license documentation, not the exact ancestry
of historical PF2 conversions. Newly generated compact PF2 fonts use the bundled
source TTFs; their generation recipe is recorded in `tools/compact-fonts.json`.

## Artwork

Artwork is credited to **KADHIRAVANEG**, based on the repository owner’s
confirmation during the project review on 2026-12-05. The wallpapers are
preserved unchanged and included with the owner’s permission. No separate
standard artwork license has been specified.

The manifest uses `owner-confirmed` to distinguish this owner-provided
attribution from font license verification. [Artwork provenance inventory](artwork-provenance.json)
retains the confirmation, background filenames, hashes, earliest recorded
commits, and available metadata keys.

## Rebuild font inventory

```bash
python3 tools/font-licenses.py
node tools/generate-catalog.mjs
bash tools/test-env.sh check
```
