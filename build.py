#!/usr/bin/env python3
"""src/ klasöründeki dosyaları tek bir Kozalak.html dosyasında birleştirir."""
from pathlib import Path
root = Path(__file__).parent
src = root / 'src'
html = (src / 'index.html').read_text(encoding='utf-8')
for key, name in (('/*__STYLE__*/', 'style.css'), ('/*__ENGINE__*/', 'engine.js'), ('/*__APP__*/', 'app.js')):
    part = (src / name).read_text(encoding='utf-8')
    assert '</script' not in part.lower() and '</style' not in part.lower(), name
    html = html.replace(key, part, 1)
(root / 'Kozalak.html').write_text(html, encoding='utf-8')
print('Kozalak.html oluşturuldu:', len(html) // 1024, 'KB')
