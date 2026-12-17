#!/bin/sh
# Kozalak — Copyright (C) 2026 Oktobus
# SPDX-License-Identifier: GPL-3.0-or-later
# Kozalak'ı yerel bir adresten (localhost) açar. İnternet kullanılmaz.
# Normalde Kozalak.html dosyasına çift tıklamak yeterlidir; tarayıcınız
# dosyadan açılan sayfalarda modelleri kaydetmiyorsa bu betiği kullanın.
cd "$(dirname "$0")"
PORT=8777
python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
sleep 1
xdg-open "http://127.0.0.1:$PORT/Kozalak.html" 2>/dev/null || echo "Tarayıcıda aç: http://127.0.0.1:$PORT/Kozalak.html"
echo "Kozalak çalışıyor. Kapatmak için Enter tuşuna basın."
read _
kill $SERVER
