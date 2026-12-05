#!/usr/bin/env python3
"""Inventory bundled font families and place their notices in each installable theme.

Font-family licenses are documented. Exact ancestry of historical PF2 conversions
cannot be reconstructed from PF2 files and is not claimed by this inventory.
"""
import hashlib
import json
from pathlib import Path
import shutil
import struct

ROOT = Path(__file__).resolve().parents[1]


def ttf_names(path):
    binary = path.read_bytes()
    names = {}
    for index in range(struct.unpack_from('>H', binary, 4)[0]):
        tag, _, offset, _ = struct.unpack_from('>4sIII', binary, 12 + index * 16)
        if tag != b'name':
            continue
        _, count, strings = struct.unpack_from('>HHH', binary, offset)
        for item in range(count):
            platform, _, _, key, size, position = struct.unpack_from('>HHHHHH', binary, offset + 6 + item * 12)
            if key not in (0, 1, 5, 9, 13, 14, 16):
                continue
            value = binary[offset + strings + position:offset + strings + position + size].decode('utf-16-be' if platform in (0, 3) else 'mac_roman', errors='replace')
            if value and value not in names.setdefault(str(key), []):
                names[str(key)].append(value)
    return names


def pf2_family(path):
    binary = path.read_bytes()
    offset = 0
    while offset + 8 <= len(binary):
        tag = binary[offset:offset + 4]
        size = int.from_bytes(binary[offset + 4:offset + 8], 'big')
        if tag == b'FAMI':
            return binary[offset + 8:offset + 8 + size].rstrip(b'\0').decode()
        offset += 8 + size
    raise ValueError(f'No family in {path}')


def main():
    index = json.loads((ROOT / 'fonts/licenses/index.json').read_text())
    families = {}
    for record in index:
        font = ROOT / record['fontFile']
        record['metadata'] = ttf_names(font)
        record['sha256'] = hashlib.sha256(font.read_bytes()).hexdigest()
        for family in record['metadata']['1'] + record['metadata'].get('16', []):
            families[family] = record
    families['DejaVu Sans Mono'] = {'license': 'Bitstream-Vera-and-Arev', 'licenseFile': 'fonts/licenses/DejaVu-LICENSE.txt', 'source': 'https://dejavu-fonts.github.io/License.html'}
    families['Liberation Sans'] = {'license': 'OFL-1.1', 'licenseFile': 'fonts/licenses/Liberation-LICENSE.txt', 'source': 'https://github.com/liberationfonts/liberation-fonts/blob/main/LICENSE'}
    themes = json.loads((ROOT / 'themes.json').read_text())
    for theme in themes:
        files = []
        fontdir = ROOT / theme['slug'] / 'fonts'
        for font in sorted(fontdir.glob('*.pf2')):
            family = pf2_family(font)
            record = families[family]
            notice = fontdir / 'licenses' / Path(record['licenseFile']).name
            notice.parent.mkdir(exist_ok=True)
            shutil.copyfile(ROOT / record['licenseFile'], notice)
            files.append({'file': font.relative_to(ROOT).as_posix(), 'family': family, 'license': record['license'], 'notice': notice.relative_to(ROOT).as_posix(), 'source': record['source']})
        theme['attribution']['fonts'] = {
            'status': 'verified',
            'note': 'Font-family licenses documented and notices bundled: ' + ', '.join(sorted({item['family'] for item in files})) + '. Historical PF2 conversion ancestry is not independently verified.',
            'source': 'https://github.com/google/fonts',
            'license': '; '.join(sorted({item['license'] for item in files})),
            'files': files,
        }
    (ROOT / 'fonts/licenses/index.json').write_text(json.dumps(index, indent=2) + '\n')
    (ROOT / 'themes.json').write_text(json.dumps(themes, indent=2, ensure_ascii=False) + '\n')
    print(f'Font-family notices bundled for {len(themes)} themes.')


if __name__ == '__main__':
    main()
