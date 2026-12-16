#!/usr/bin/env python3
"""Validate PF2 text and component geometry at common GRUB resolutions."""
import json
from pathlib import Path
import re
import struct

ROOT = Path(__file__).resolve().parents[1]
RESOLUTIONS = [(1024, 768), (1366, 768), (1920, 1080), (2560, 1440)]


def chunks(binary):
    offset, result = 0, {}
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
        for offset in range(0, len(parts[b'CHIX']), 9):
            codepoint = int.from_bytes(parts[b'CHIX'][offset:offset + 4], 'big')
            position = int.from_bytes(parts[b'CHIX'][offset + 5:offset + 9], 'big')
            if codepoint <= 0x10ffff and position + 10 <= len(binary):
                advances[chr(codepoint)] = struct.unpack_from('>HHhhh', binary, position)[4]
        fonts[parts[b'NAME'].rstrip(b'\0').decode()] = advances
    return fonts


def props(block):
    return {m[1]: m[2] if m[2] is not None else m[3]
            for m in re.finditer(r'^\s*([a-z_]+)\s*=\s*(?:"([^"]*)"|([^\s#]+))', block, re.M)}


def coordinate(raw, extent, default=0):
    if raw is None:
        return default
    return extent * int(raw[:-1]) // 100 if raw.endswith('%') else int(raw)


def edge_width(folder, pattern):
    if not pattern:
        return 0
    return sum(int.from_bytes((folder / pattern.replace('*', side)).read_bytes()[16:20], 'big')
               for side in ['nw', 'ne'])


def text_width(fonts, name, value, slug):
    if name not in fonts:
        raise SystemExit(f'{slug}: bundled PF2 font not found: {name}')
    missing = sorted(set(value) - set(fonts[name]))
    if missing:
        raise SystemExit(f'{slug}: {name} lacks glyphs {missing!r}')
    return sum(fonts[name][character] for character in value)


manifest = json.loads((ROOT / 'themes.json').read_text())
checks = 0
for theme in manifest:
    slug = theme['slug']
    folder = ROOT / slug
    source = (folder / 'theme.txt').read_text()
    fonts = font_widths(folder)
    components = re.findall(r'\+\s*(boot_menu|label|progress_bar)\s*\{([^}]+)\}', source)
    for screen_width, screen_height in RESOLUTIONS:
        for component, content in components:
            values = props(content)
            left = coordinate(values.get('left'), screen_width)
            top = coordinate(values.get('top'), screen_height)
            width = coordinate(values.get('width'), screen_width, screen_width)
            height = coordinate(values.get('height'), screen_height, 1)
            if min(left, top, width, height) < 0 or left + width > screen_width or top + height > screen_height:
                raise SystemExit(f'{slug} {screen_width}x{screen_height}: {component} is outside the canvas')
            if component == 'progress_bar':
                checks += 1
                continue
            if component == 'label':
                text = values.get('text', '')
                required = text_width(fonts, values['font'], text, slug)
                if required > width:
                    raise SystemExit(f'{slug} {screen_width}px label: {text!r} needs {required}px; only {width}px available')
                checks += 1
                continue
            frame_edges = edge_width(folder, values.get('menu_pixmap_style'))
            row_edges = max(edge_width(folder, values.get('item_pixmap_style')),
                            edge_width(folder, values.get('selected_item_pixmap_style')))
            padding = 2 * int(values.get('item_padding', 0))
            icon = int(values.get('icon_width', 0)) + int(values.get('item_icon_space', 0))
            available = width - frame_edges - row_edges - padding - icon
            for entry in theme['menu']['entries']:
                required = text_width(fonts, values['item_font'], entry, slug)
                if required > available:
                    raise SystemExit(f'{slug} {screen_width}px menu: {entry!r} needs {required}px; only {available}px available')
                checks += 1
            item_height = int(values.get('item_height', 52))
            spacing = int(values.get('item_spacing', 0))
            row_edge_height = max(
                (sum(int.from_bytes((folder / pattern.replace('*', side)).read_bytes()[20:24], 'big')
                     for side in ['nw', 'se'])
                 for pattern in [values.get('item_pixmap_style'), values.get('selected_item_pixmap_style')]
                 if pattern), default=0)
            frame_height = max(
                (sum(int.from_bytes((folder / values['menu_pixmap_style'].replace('*', side)).read_bytes()[20:24], 'big')
                     for side in ['nw', 'se']) if values.get('menu_pixmap_style') else 0), 0)
            capacity = max(1, (height - frame_height + spacing) // (item_height + row_edge_height + spacing))
            if capacity < min(2, len(theme['menu']['entries'])):
                raise SystemExit(f'{slug} {screen_width}x{screen_height}: menu exposes only {capacity} row(s)')

print(f'PASS: {checks} PF2 and geometry checks across {len(manifest)} themes at '
      + ', '.join(f'{w}x{h}' for w, h in RESOLUTIONS) + '.')
