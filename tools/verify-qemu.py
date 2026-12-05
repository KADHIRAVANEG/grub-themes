#!/usr/bin/env python3
"""Verify recorded framebuffers and retain a compact, reproducible evidence index."""
import hashlib
import json
import subprocess
from pathlib import Path
from PIL import Image, ImageChops

root = Path(__file__).resolve().parents[1]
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
(root / 'docs/qemu-results.json').write_text(json.dumps(report, indent=2) + '\n')
print(f'VERDICT: PASS — {len(themes)} themes, {len(runs)} captures, exact resolutions and changed selections verified')
