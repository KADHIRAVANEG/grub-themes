#!/usr/bin/env python3
"""Capture actual GRUB menus in isolated BIOS/UEFI VMs. Never touches /boot.

Screenshots are rendering evidence, not proof that an OS boots or that every
layout is readable. Review contact sheets before marking a run reviewed.
"""
import argparse
from datetime import date
import json
from pathlib import Path
import shutil
import socket
import subprocess
import tempfile
import time

REPO = Path(__file__).resolve().parents[1]


def entry_classes(entry):
    value = entry.lower()
    if 'windows' in value:
        return ['windows', 'os']
    if any(token in value for token in ['firmware', 'uefi', 'bios']):
        return ['firmware', 'efi']
    if any(token in value for token in ['advanced', 'recovery', 'rollback', 'snapshot']):
        return ['recovery', 'gnu-linux', 'os']
    for distro in ['ubuntu', 'fedora', 'debian', 'nixos', 'arch']:
        if distro in value or (distro == 'arch' and 'cachyos' in value):
            return [distro, 'gnu-linux', 'os']
    return ['gnu-linux', 'os']


def qmp_call(stream, execute, arguments=None):
    stream.write((json.dumps({"execute": execute, "arguments": arguments or {}}) + "\n").encode())
    stream.flush()
    while True:
        line = stream.readline()
        if not line:
            raise RuntimeError("QMP disconnected")
        response = json.loads(line)
        if "error" in response:
            raise RuntimeError(str(response["error"]))
        if "return" in response:
            return response["return"]


def capture(theme, resolution, engine, output, refind_assets=None):
    from PIL import Image, ImageChops
    with tempfile.TemporaryDirectory(prefix="gorgeous-vm-") as temp:
        work = Path(temp)
        grub = work / "iso/boot/grub"
        grub.mkdir(parents=True)
        shutil.copytree(REPO / theme["slug"], grub / "themes" / theme["slug"])
        fonts = sorted((grub / "themes" / theme["slug"]).rglob("*.pf2"))
        shutil.copyfile('/usr/share/grub/unicode.pf2', grub / 'unicode.pf2')
        config = ['serial --unit=0 --speed=115200', 'terminal_output serial',
                  'insmod all_video', 'insmod gfxterm', 'insmod gfxmenu', 'insmod png', 'insmod jpeg',
                  f'set gfxmode={resolution}', 'set gfxpayload=keep']
        config += [f'loadfont /boot/grub/{font.relative_to(grub).as_posix()}' for font in fonts]
        config += ['loadfont /boot/grub/unicode.pf2', 'set gfxterm_font="Unifont Regular 16"', f'set theme=/boot/grub/themes/{theme["slug"]}/theme.txt',
                   'set timeout=-1', 'set timeout_style=menu',
                   f'echo GORGEOUS_READY_{theme["slug"]}', 'terminal_output gfxterm']
        for entry in theme['menu']['entries']:
            safe = entry.replace('"', '').replace('\\', '').replace('$', '')
            classes = ' '.join(f'--class {name}' for name in entry_classes(entry))
            config += [f'menuentry "{safe}" {classes} {{', '  echo "Preview only; no OS is installed in this VM"', '}']
        (grub / 'grub.cfg').write_text('\n'.join(config) + '\n')
        iso = work / 'theme.iso'
        build = subprocess.run(['grub-mkrescue', '-o', str(iso), str(work / 'iso')], capture_output=True, text=True)
        if build.returncode:
            raise RuntimeError(build.stderr)
        sockpath = work / 'qmp.sock'
        serial = work / 'serial.log'
        command = ['qemu-system-x86_64', '-accel', 'tcg', '-m', '256', '-vga', 'std', '-display', 'none',
                   '-qmp', f'unix:{sockpath},server=on,wait=off',
                   '-serial', f'file:{serial}', '-no-reboot', '-nic', 'none']
        if engine == 'refind-uefi':
            if not refind_assets or not (refind_assets / 'refind_x64.efi').exists():
                raise RuntimeError('rEFInd test requires --refind-assets pointing to its binary and icons directory')
            boot = work / 'fat/EFI/BOOT'
            boot.mkdir(parents=True)
            shutil.copyfile(refind_assets / 'refind_x64.efi', boot / 'bootx64.efi')
            shutil.copytree(refind_assets / 'icons', boot / 'icons')
            shutil.copytree(REPO / theme['slug'], boot / 'themes' / theme['slug'])
            width, height = resolution.split('x')
            refind_conf = [f'resolution {width} {height}', 'timeout 0', 'scanfor manual',
                           f'include themes/{theme["slug"]}/refind/theme.conf']
            for entry in theme['menu']['entries'][:5]:
                refind_conf += [f'menuentry "{entry}" {{', 'loader /EFI/BOOT/bootx64.efi', 'icon /EFI/BOOT/icons/os_linux.png', '}']
            (boot / 'refind.conf').write_text('\n'.join(refind_conf) + '\n')
            command += ['-drive', f'file=fat:rw:{work / "fat"},format=raw']
        else:
            command += ['-boot', 'd', '-cdrom', str(iso)]
        if engine in ('grub-uefi', 'refind-uefi'):
            firmware = Path('/usr/share/edk2/x64/OVMF.4m.fd')
            if firmware.exists():
                command += ['-bios', str(firmware)]
            else:
                pair = next(((Path('/usr/share/OVMF') / code, Path('/usr/share/OVMF') / variables)
                             for code, variables in [('OVMF_CODE_4M.fd', 'OVMF_VARS_4M.fd'), ('OVMF_CODE.fd', 'OVMF_VARS.fd')]
                             if (Path('/usr/share/OVMF') / code).exists() and (Path('/usr/share/OVMF') / variables).exists()), None)
                if pair is None:
                    raise RuntimeError('OVMF firmware not installed')
                private_vars = work / 'OVMF_VARS.fd'
                shutil.copyfile(pair[1], private_vars)
                command += ['-drive', f'if=pflash,format=raw,readonly=on,file={pair[0]}',
                            '-drive', f'if=pflash,format=raw,file={private_vars}']
        with (output / f'{theme["slug"]}-{engine}-{resolution}.log').open('w') as log:
            process = subprocess.Popen(command, stdout=log, stderr=log)
            try:
                deadline = time.monotonic() + 35
                while time.monotonic() < deadline:
                    if process.poll() is not None:
                        raise RuntimeError('QEMU exited; see log')
                    if engine == 'refind-uefi' and sockpath.exists():
                        break
                    if serial.exists() and f'GORGEOUS_READY_{theme["slug"]}' in serial.read_text(errors='replace'):
                        break
                    time.sleep(0.1)
                else:
                    raise RuntimeError('GRUB readiness marker timed out')
                connection = socket.socket(socket.AF_UNIX)
                connection.settimeout(10)
                connection.connect(str(sockpath))
                with connection, connection.makefile('rwb') as stream:
                    stream.readline()
                    qmp_call(stream, 'qmp_capabilities')
                    target = output / f'{theme["slug"]}-{engine}-{resolution}.png'
                    ppm = work / 'screen.ppm'
                    expected = tuple(map(int, resolution.split('x')))
                    for _ in range(150):
                        time.sleep(0.2)
                        qmp_call(stream, 'screendump', {'filename': str(ppm)})
                        with Image.open(ppm) as screen:
                            if screen.size == expected:
                                break
                    else:
                        raise RuntimeError(f'Expected {expected}; got {screen.size}')
                    # Give firmware and rEFInd time to finish before capturing its menu.
                    if engine == 'refind-uefi':
                        time.sleep(5)
                    for _ in range(60):
                        time.sleep(0.25)
                        qmp_call(stream, 'screendump', {'filename': str(ppm)})
                        with Image.open(ppm) as screen:
                            ready = screen.size == expected and max(hi - lo for lo, hi in screen.getextrema()) >= 20
                            if ready:
                                screen.save(target)
                                break
                    else:
                        with Image.open(ppm) as screen:
                            screen.save(output / f'{theme["slug"]}-{engine}-{resolution}-failed.png')
                        raise RuntimeError('Blank framebuffer after 15 seconds')
                    time.sleep(0.5)
                    qmp_call(stream, 'human-monitor-command', {'command-line': 'sendkey right' if engine == 'refind-uefi' else 'sendkey down'})
                    time.sleep(0.3)
                    qmp_call(stream, 'screendump', {'filename': str(ppm)})
                    with Image.open(ppm) as screen:
                        screen.save(output / f'{theme["slug"]}-{engine}-{resolution}-selected.png')
                        with Image.open(target) as original:
                            if ImageChops.difference(original, screen).getbbox() is None:
                                raise RuntimeError('Selection key did not change framebuffer')
                return {'engine': engine, 'resolution': resolution, 'status': 'captured', 'date': date.today().isoformat(), 'harnessVersion': 2, 'screenshot': target.relative_to(REPO).as_posix()}
            finally:
                (output / f'{theme["slug"]}-{engine}-{resolution}-serial.log').write_text(serial.read_text(errors='replace') if serial.exists() else '')
                process.terminate()
                try:
                    process.wait(timeout=5)
                except subprocess.TimeoutExpired:
                    process.kill()
                    process.wait()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('theme', nargs='?', default='all')
    parser.add_argument('--resolutions', nargs='+', default=['1920x1080', '1024x768'])
    parser.add_argument('--engines', nargs='+', choices=['grub-bios', 'grub-uefi', 'refind-uefi'], default=['grub-bios'])
    parser.add_argument('--refind-assets', type=Path, help='Directory containing refind_x64.efi and icons; no host installation required')
    parser.add_argument('--resume', action='store_true', help='Skip successful captures made with this harness version')
    parser.add_argument('--record', action='store_true', help='Update manifest with captured evidence, not reviewed claims')
    args = parser.parse_args()
    themes = json.loads((REPO / 'themes.json').read_text())
    selected = themes if args.theme == 'all' else [t for t in themes if t['slug'] == args.theme]
    if args.engines == ['refind-uefi']:
        selected = [t for t in selected if t.get('refind')]
    if not selected:
        parser.error('unknown theme')
    for resolution in args.resolutions:
        import re
        if not re.fullmatch(r'[1-9][0-9]{2,3}x[1-9][0-9]{2,3}', resolution):
            parser.error('invalid resolution')
    output = REPO / 'artifacts/qemu'
    output.mkdir(parents=True, exist_ok=True)
    results = []
    for theme in selected:
        for engine in args.engines:
            for resolution in args.resolutions:
                existing = next((r for r in theme['testing']['runs'] if r['engine'] == engine and r['resolution'] == resolution and r.get('harnessVersion') == 2 and r['status'] == 'captured'), None)
                if args.resume and existing:
                    results.append({'slug': theme['slug'], **existing})
                    continue
                try:
                    run = capture(theme, resolution, engine, output, args.refind_assets)
                    print(f'CAPTURED {theme["slug"]} {engine} {resolution}', flush=True)
                except (OSError, RuntimeError, subprocess.SubprocessError) as error:
                    run = {'engine': engine, 'resolution': resolution, 'status': 'failed', 'date': date.today().isoformat(), 'error': str(error)}
                    print(f'FAILED {theme["slug"]} {engine} {resolution}: {error}', flush=True)
                results.append({'slug': theme['slug'], **run})
                if args.record:
                    previous = theme['testing']['runs']
                    previous[:] = [r for r in previous if (r['engine'], r['resolution']) != (engine, resolution)]
                    previous.append(run)
        (output / ('report-refind.json' if args.engines == ['refind-uefi'] else 'report.json')).write_text(json.dumps(results, indent=2) + '\n')
        if args.record:
            (REPO / 'themes.json').write_text(json.dumps(themes, indent=2, ensure_ascii=False) + '\n')
    if any(r['status'] == 'failed' for r in results):
        raise SystemExit(1)


if __name__ == '__main__':
    main()
