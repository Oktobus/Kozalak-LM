#!/usr/bin/env python3
# Kozalak — Copyright (C) 2026 Oktobus
# SPDX-License-Identifier: GPL-3.0-or-later
"""kozalak-kaynak.webp görselinden uygulama logosunu üretir.

Görselin arka planı zaten saydamdır. Betik kozalağı kırpar, kare bir alana
ortalar ve iki boyut üretir:
  kozalak-logo.webp     256x256, arayüzdeki logo
  kozalak-favicon.png    64x64, tarayıcı sekmesi simgesi
"""
from pathlib import Path
from PIL import Image

here = Path(__file__).resolve().parent
img = Image.open(here / 'kozalak-kaynak.webp').convert('RGBA')

box = img.getchannel('A').point(lambda v: 255 if v > 20 else 0).getbbox()
img = img.crop(box)
side = int(max(img.size) * 1.04)
canvas = Image.new('RGBA', (side, side), (0, 0, 0, 0))
canvas.paste(img, ((side - img.width) // 2, (side - img.height) // 2), img)

canvas.resize((256, 256), Image.LANCZOS).save(here / 'kozalak-logo.webp', 'WEBP', quality=88, method=6)
canvas.resize((64, 64), Image.LANCZOS).save(here / 'kozalak-favicon.png', optimize=True)
print('Logo üretildi: kırpma', box, '->', side, 'px kare')
