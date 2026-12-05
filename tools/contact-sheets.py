#!/usr/bin/env python3
"""Build compact visual indexes from actual QEMU screenshots."""
import json
from pathlib import Path
from PIL import Image, ImageDraw

root = Path(__file__).resolve().parents[1]
themes = json.loads((root / 'themes.json').read_text())
for resolution in ['1920x1080', '1024x768']:
    width, height = 384, 216 if resolution == '1920x1080' else 288
    sheet = Image.new('RGB', (width * 4, (height + 28) * ((len(themes) + 3) // 4)), '#121823')
    draw = ImageDraw.Draw(sheet)
    for index, theme in enumerate(themes):
        x, y = index % 4 * width, index // 4 * (height + 28)
        draw.text((x + 8, y + 7), theme['slug'], fill='white')
        source = root / f'artifacts/qemu/{theme["slug"]}-grub-bios-{resolution}.png'
        with Image.open(source) as image:
            sheet.paste(image.resize((width, height)), (x, y + 28))
    target = root / f'artifacts/qemu/contact-{resolution}.jpg'
    sheet.save(target)
    print(target)
