#!/bin/sh
# Yerel YZ'yi yerel bir adresten (localhost) açar. İnternet kullanılmaz.
# Normalde YerelYZ.html dosyasına çift tıklamak yeterlidir; tarayıcın
# dosyadan açılan sayfalarda modelleri kaydetmiyorsa bu betiği kullan.
cd "$(dirname "$0")"
PORT=8777
python3 -m http.server $PORT --bind 127.0.0.1 >/dev/null 2>&1 &
SERVER=$!
sleep 1
xdg-open "http://127.0.0.1:$PORT/YerelYZ.html" 2>/dev/null || echo "Tarayıcıda aç: http://127.0.0.1:$PORT/YerelYZ.html"
echo "Yerel YZ çalışıyor. Kapatmak için Enter'a bas."
read _
kill $SERVER
