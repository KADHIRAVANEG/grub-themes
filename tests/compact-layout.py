#!/usr/bin/env python3
"""Check actual PF2 glyph advances against compact theme menu/label widths."""
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]


def chunks(binary):
    offset = 0
    result = {}
    while offset + 8 <= len(binary):
        tag = binary[offset:offset + 4]
        size = int.from_bytes(binary[offset + 4:offset + 8], 'big')
        if size == 0xffffffff:
            break
        result[tag] = binary[offset + 8:offset + 8 + size]
        offset += 8 + size
    return result


def font_widths(folder):
    fonts = {}
    for path in (folder / 'fonts').glob('*.pf2'):
        binary = path.read_bytes()
        parts = chunks(binary)
        advances = {}
        index = parts[b'CHIX']
        for offset in range(0, len(index), 9):
            codepoint = int.from_bytes(index[offset:offset + 4], 'big')
            position = int.from_bytes(index[offset + 5:offset + 9], 'big')
            advances[chr(codepoint)] = struct.unpack_from('>HHhhh', binary, position)[4]
        fonts[parts[b'NAME'].rstrip(b'\0').decode()] = advances
    return fonts


def props(block):
    return {m[1]: m[2] if m[2] is not None else m[3] for m in re.finditer(r'^\s*([a-z_]+)\s*=\s*(?:"([^"]*)"|([^\s#]+))', block, re.M)}


def edge_width(folder, pattern):
    if not pattern:
        return 0
    # PNG IHDR dimensions are deterministic, without Pillow as a CI dependency.
    return sum(int.from_bytes((folder / pattern.replace('*', side)).read_bytes()[16:20], 'big') for side in ['nw', 'ne'])


manifest = json.loads((ROOT / 'themes.json').read_text())
slugs = {slug for item in json.loads((ROOT / 'tools/compact-fonts.json').read_text())['fonts'] for slug in item['themes']}
checks = 0
for theme in manifest:
    if theme['slug'] not in slugs:
        continue
    folder = ROOT / theme['slug']
    source = (folder / 'theme.txt').read_text()
    fonts = font_widths(folder)
    for resolution in [1024, 1920]:
        for component, content in re.findall(r'\+\s*(boot_menu|label)\s*\{([^}]+)\}', source):
            values = props(content)
            raw_width = values['width']
            width = resolution * int(raw_width[:-1]) // 100 if raw_width.endswith('%') else int(raw_width)
            if component == 'boot_menu':
                assert values.get('icon_width') == '0' and values.get('item_icon_space') == '0', theme['slug']
                width -= edge_width(folder, values.get('menu_pixmap_style'))
                width -= max(edge_width(folder, values.get('item_pixmap_style')), edge_width(folder, values.get('selected_item_pixmap_style')))
                width -= 2 * int(values.get('item_padding', 0))
                entries = theme['menu']['entries']
                font = values['item_font']
            else:
                entries = [values['text']]
                font = values['font']
            for entry in entries:
                actual = sum(fonts[font][character] for character in entry)
                if actual > width:
                    raise SystemExit(f'{theme["slug"]} {resolution}px {component}: {entry!r} needs {actual}px; only {width}px available')
                checks += 1
print(f'PASS: {checks} PF2 menu/label width checks across {len(slugs)} themes at 1024px and 1920px.')
