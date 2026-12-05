import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateManifest, validateOverlayOrder } from '../tools/manifest.mjs';
const root = new URL('../', import.meta.url).pathname;
const source = JSON.parse(readFileSync(new URL('../themes.json', import.meta.url)));
test('repository manifest is complete', () => assert.doesNotThrow(() => validateManifest(source, root)));
for (const [name, mutate, expected] of [
  ['duplicate slug', t => t.push(structuredClone(t[0])), /duplicate slug/],
  ['missing theme', t => t.pop(), /theme missing from manifest/],
  ['empty entries', t => { t[0].menu.entries = []; }, /menu entries/],
  ['invalid selection', t => { t[0].menu.selected = -1; }, /selected index/],
  ['path traversal', t => { t[0].slug = '../'; }, /invalid slug/],
  ['external background', t => { t[0].background = '../outside.png'; }, /background must exist inside/],
  ['missing title', t => { delete t[0].title; }, /missing title/],
  ['missing attribution', t => { delete t[0].attribution; }, /attribution/],
  ['missing font notice', t => { t[0].attribution.fonts.files[0].notice = 'miku/fonts/licenses/missing.txt'; }, /font notice must exist/],
  ['escaped font notice', t => { t[0].attribution.fonts.files[0].notice = '../outside.txt'; }, /font notice must exist/],
  ['missing test runs', t => { delete t[0].testing; }, /testing.runs/],
  ['bad test resolution', t => { t[0].testing.runs = [{engine:'grub-bios',resolution:'auto',status:'captured',date:'2026-12-05'}]; }, /invalid testing run/],
  ['verified without provenance', t => { t[0].attribution.artwork.status = 'verified'; delete t[0].attribution.artwork.author; }, /verified attribution/],
  ['incorrect companion flag', t => { t[0].refind = !t[0].refind; }, /rEFInd metadata/],
]) test(name, () => { const data = structuredClone(source); mutate(data); assert.throws(() => validateManifest(data, root), expected); });

for (const type of ['label', 'boot_menu']) {
  test(`rejects overlay covering ${type}`, () => assert.throws(() => validateOverlayOrder(`+ image { file = "overlay.png" }\n+ ${type} { text = "Live" }`), /reverse source order/));
  test(`allows overlay behind ${type}`, () => assert.doesNotThrow(() => validateOverlayOrder(`+ ${type} { text = "Live" }\n+ image { file = "overlay.png" }`)));
}
