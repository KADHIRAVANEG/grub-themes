#!/usr/bin/env bash
set -euo pipefail
python3 tools/qemu-test.py all --engines grub-bios grub-uefi --record --resume
node tools/generate-catalog.mjs
