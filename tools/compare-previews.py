#!/usr/bin/env python3
"""Compare browser theme snapshots with actual GRUB QEMU framebuffers."""
import argparse
import json
from pathlib import Path
from PIL import Image, ImageChops, ImageStat

ROOT = Path(__file__).resolve().parents[1]
parser = argparse.ArgumentParser(description=__doc__)
parser.add_argument('--resolution', default='1024x768')
parser.add_argument('--threshold', type=float, default=0.12,
                    help='maximum normalized mean pixel difference (default: 0.12)')
args = parser.parse_args()

themes = json.loads((ROOT / 'themes.json').read_text())
failures, scores = [], []
diff_dir = ROOT / 'artifacts/preview-diffs'
diff_dir.mkdir(parents=True, exist_ok=True)
for theme in themes:
    slug = theme['slug']
    browser_path = ROOT / f'artifacts/snapshots/{slug}-{args.resolution}.png'
    grub_path = ROOT / f'artifacts/qemu/{slug}-grub-bios-{args.resolution}.png'
    if not browser_path.exists() or not grub_path.exists():
        failures.append(f'{slug}: missing browser or QEMU snapshot')
        continue
    with Image.open(browser_path).convert('RGB') as browser, Image.open(grub_path).convert('RGB') as grub:
        if browser.size != grub.size:
            failures.append(f'{slug}: dimensions differ ({browser.size} vs {grub.size})')
            continue
        difference = ImageChops.difference(browser, grub)
        score = sum(ImageStat.Stat(difference).mean) / (3 * 255)
        scores.append((score, slug))
        if score > args.threshold:
            difference.save(diff_dir / f'{slug}-{args.resolution}.png')
            failures.append(f'{slug}: normalized mean difference {score:.4f} > {args.threshold:.4f}')

if failures:
    raise SystemExit('PREVIEW COMPARISON FAILED\n' + '\n'.join(failures))
worst_score, worst_slug = max(scores, default=(0, 'none'))
print(f'PASS: {len(scores)} browser previews track QEMU at {args.resolution}; '
      f'worst normalized difference {worst_score:.4f} ({worst_slug}), threshold {args.threshold:.4f}.')
