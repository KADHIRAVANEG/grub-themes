#!/usr/bin/env python3
"""Verify recorded framebuffers and retain a compact, reproducible evidence index."""
import argparse
import hashlib
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageChops

root = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--update', action='store_true', help='replace the reviewed hash baseline after visual review')
args = parser.parse_args()
themes = json.loads((root / 'themes.json').read_text())
runs = []
for theme in themes:
    expected = {(engine, resolution) for engine in ['grub-bios', 'grub-uefi'] + (['refind-uefi'] if theme.get('refind') else []) for resolution in ['1920x1080', '1024x768']}
    actual = {(run['engine'], run['resolution']) for run in theme['testing']['runs']}
    if actual != expected:
        raise SystemExit(f'{theme["slug"]}: incomplete capture matrix')
    for run in theme['testing']['runs']:
        if run['status'] != 'captured':
            raise SystemExit(f'{theme["slug"]}: {run}')
        screenshot = root / run['screenshot']
        selected = screenshot.with_name(screenshot.stem + '-selected.png')
        with Image.open(screenshot) as initial, Image.open(selected) as changed:
            expected_size = tuple(map(int, run['resolution'].split('x')))
            if initial.size != expected_size or changed.size != expected_size:
                raise SystemExit(f'{screenshot}: wrong resolution')
            if ImageChops.difference(initial, changed).getbbox() is None:
                raise SystemExit(f'{screenshot}: selection did not change')
        runs.append({'slug': theme['slug'], **run,
                     'sha256': hashlib.sha256(screenshot.read_bytes()).hexdigest(),
                     'selectedSha256': hashlib.sha256(selected.read_bytes()).hexdigest()})
report = {'meaning': 'Captured menus and changed selections; not OS-boot certification. Font-family license notices and owner-confirmed artwork credits are recorded in themes.json.',
          'environment': {'qemu': subprocess.check_output(['qemu-system-x86_64', '--version'], text=True).splitlines()[0], 'grub': subprocess.check_output(['grub-mkrescue', '--version'], text=True).strip(), 'refind': 'Local package provenance: docs/TESTING.md', 'acceleration': 'TCG', 'vga': 'std'},
          'themeCount': len(themes), 'captureCount': len(runs), 'runs': runs}
baseline_path = root / 'docs/qemu-results.json'
if args.update:
    baseline_path.write_text(json.dumps(report, indent=2) + '\n')
    action = 'updated after visual review'
else:
    baseline = json.loads(baseline_path.read_text())
    expected = {(run['slug'], run['engine'], run['resolution']): (run['sha256'], run['selectedSha256'])
                for run in baseline['runs']}
    actual = {(run['slug'], run['engine'], run['resolution']): (run['sha256'], run['selectedSha256'])
              for run in runs}
    if actual != expected:
        changed = sorted(set(actual) ^ set(expected) | {key for key in set(actual) & set(expected) if actual[key] != expected[key]})
        raise SystemExit('QEMU screenshot regression; visually review and run verify-qemu.py --update: ' + ', '.join('/'.join(key) for key in changed))
    action = 'matches reviewed hash baseline'
print(f'VERDICT: PASS — {len(themes)} themes, {len(runs)} captures, exact resolutions, changed selections, {action}')
