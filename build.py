#!/usr/bin/env python3
# Kozalak — Copyright (C) 2026 Oktobus
# SPDX-License-Identifier: GPL-3.0-or-later
"""src/ klasöründeki dosyaları (Kozalak MR dahil) ve assets/ içindeki logoyu tek bir Kozalak.html dosyasında birleştirir."""
import base64
import json
import re
from pathlib import Path
root = Path(__file__).parent
src = root / 'src'
html = (src / 'index.html').read_text(encoding='utf-8')
key_mr = '/*__MR__*/'
for key, name in (('/*__STYLE__*/', 'style.css'), ('/*__ENGINE__*/', 'engine.js'), ('/*__APP__*/', 'app.js')):
    part = (src / name).read_text(encoding='utf-8')
    assert '</script' not in part.lower() and '</style' not in part.lower(), name
    html = html.replace(key, part, 1)
# Kozalak MR ayrı bir HTML belgesidir; uygulamaya kaçışlı bir JS dizgesi olarak gömülür
# ve çalışma anında iframe içinde açılır ('<' kaçışlanır, betik etiketi erken kapanmaz).
mr = (src / 'mr.html').read_text(encoding='utf-8')
mr_js = 'const MR_HTML = ' + json.dumps(mr, ensure_ascii=False).replace('<', '\\u003c') + ';'
assert key_mr in html
html = html.replace(key_mr, mr_js, 1)
# Sürüm numarası tek yerde, SURUM dosyasında tutulur (anlamsal sürümleme: ANA.ALT.YAMA)
surum = (root / 'SURUM').read_text(encoding='utf-8').strip()
assert re.fullmatch(r'\d+\.\d+\.\d+', surum), surum
assert '__SURUM__' in html
html = html.replace('__SURUM__', surum)
for key, name, mime in (('__LOGO_URI__', 'kozalak-logo.webp', 'image/webp'), ('__FAVICON_URI__', 'kozalak-favicon.png', 'image/png')):
    data = base64.b64encode((root / 'assets' / name).read_bytes()).decode('ascii')
    assert key in html, key
    html = html.replace(key, f'data:{mime};base64,{data}')
(root / 'Kozalak.html').write_text(html, encoding='utf-8')
print(f'Kozalak.html oluşturuldu: {len(html) // 1024} KB, sürüm {surum}')
