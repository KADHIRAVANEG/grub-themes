#!/usr/bin/env python3
"""Record traceable artwork evidence without inferring artists from commit authors."""
import hashlib
import json
from pathlib import Path
import subprocess
from PIL import Image

root = Path(__file__).resolve().parents[1]
rows = []
for theme in json.loads((root / 'themes.json').read_text()):
    folder = root / theme['slug']
    assets = []
    for path in sorted(folder.glob('background*')):
        if path.suffix.lower() not in ('.jpg', '.jpeg', '.png'):
            continue
        relative = path.relative_to(root).as_posix()
        commit = subprocess.check_output(['git', 'log', '--follow', '--diff-filter=A', '--format=%H', '--', relative], cwd=root, text=True).strip().splitlines()
        with Image.open(path) as image:
            metadata_keys = sorted(image.info)
        assets.append({'file': relative, 'sha256': hashlib.sha256(path.read_bytes()).hexdigest(), 'firstRecordedCommit': commit[-1] if commit else None, 'metadataKeys': metadata_keys})
    rows.append({'slug': theme['slug'], 'status': theme['attribution']['artwork']['status'], 'artist': theme['attribution']['artwork'].get('author'), 'originalSource': theme['attribution']['artwork'].get('source'), 'license': theme['attribution']['artwork'].get('license'),
                 'evidence': theme['attribution']['artwork']['note'], 'assets': assets})
(root / 'docs/artwork-provenance.json').write_text(json.dumps(rows, indent=2) + '\n')
print(f'Artwork provenance inventory: {len(rows)} themes; owner-provided attribution retained.')
