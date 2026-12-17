#!/usr/bin/env python3
# Kozalak — Copyright (C) 2026 Oktobus
# SPDX-License-Identifier: GPL-3.0-or-later
"""Referans tablolarından soru-cevap eğitim dosyaları üretir.

Çıktılar ../ornek-egitim-verileri/yazilim-ve-kodlama/ klasörüne yazılır. Bu betik eğitim
klasörünün DIŞINDA durur ki modelin eğitim verisine karışmasın.
"""
from pathlib import Path

OUT = Path(__file__).resolve().parent.parent / 'ornek-egitim-verileri' / 'yazilim-ve-kodlama'

# ----------------------------------------------------------------------
# HTML ETİKETLERİ: (etiket, açıklama, örnek)
# ----------------------------------------------------------------------
HTML = [
    ('html', 'sayfanın kök elemanıdır; diğer tüm etiketler bunun içinde yer alır. lang özelliğiyle sayfanın dili belirtilir.', '<html lang="tr">\n  ...\n</html>'),
    ('head', 'sayfa hakkındaki bilgileri (başlık, karakter seti, meta etiketleri, CSS ve JS bağlantıları) içerir ve ekranda görünmez.', '<head>\n  <meta charset="UTF-8">\n  <title>Sayfam</title>\n</head>'),
    ('body', 'sayfada görünen tüm içeriği kapsar.', '<body>\n  <h1>Merhaba</h1>\n</body>'),
    ('title', 'tarayıcı sekmesinde ve arama sonuçlarında görünen sayfa başlığını belirler. SEO için her sayfada benzersiz olmalıdır.', '<title>Hakkımızda | Firma Adı</title>'),
    ('meta', 'sayfa hakkında ek bilgiler verir: karakter seti, viewport, açıklama, yazar gibi. Kendiliğinden kapanır.', '<meta name="description" content="Sayfanın kısa açıklaması">'),
    ('link', 'sayfaya dış kaynak bağlar; en çok CSS dosyası ve favicon eklemek için kullanılır.', '<link rel="stylesheet" href="style.css">'),
    ('style', 'sayfa içinde CSS kuralları yazmayı sağlar. Genellikle head içinde kullanılır; büyük projelerde harici CSS dosyası tercih edilir.', '<style>\n  body { font-family: sans-serif; }\n</style>'),
    ('script', 'JavaScript kodu ekler veya harici bir JS dosyasını yükler.', '<script src="app.js" defer></script>'),
    ('h1', 'sayfanın en önemli başlığıdır. Her sayfada genellikle bir tane olur ve SEO açısından önemlidir.', '<h1>Web Tasarım Hizmetleri</h1>'),
    ('h2', 'ikinci seviye başlıktır; sayfadaki ana bölümlerin başlıkları için kullanılır.', '<h2>Hizmetlerimiz</h2>'),
    ('h3', 'üçüncü seviye başlıktır; h2 altındaki alt bölümler veya kart başlıkları için kullanılır.', '<h3>Kurumsal Web Sitesi</h3>'),
    ('p', 'paragraf oluşturur. Metin blokları için temel etikettir.', '<p>Bu bir paragraftır.</p>'),
    ('a', 'bağlantı (link) oluşturur. href özelliği gidilecek adresi belirtir.', '<a href="iletisim.html">İletişim</a>'),
    ('img', 'resim ekler. src resmin yolunu, alt ise açıklama metnini belirtir. Kendiliğinden kapanır.', '<img src="logo.png" alt="Firma logosu" width="120" height="40">'),
    ('br', 'satır sonu ekler. Kendiliğinden kapanır; boşluk vermek için değil, adres veya şiir gibi satır kırılması anlam taşıyan metinlerde kullanılır.', 'Atatürk Cad. No: 5<br>İzmir'),
    ('hr', 'konu değişimini gösteren yatay bir ayırıcı çizgi ekler.', '<p>Birinci konu</p>\n<hr>\n<p>İkinci konu</p>'),
    ('div', 'anlamı olmayan genel amaçlı blok kapsayıcıdır. Stil ve düzen için elemanları gruplamada kullanılır.', '<div class="kapsayici">\n  <p>İçerik</p>\n</div>'),
    ('span', 'anlamı olmayan genel amaçlı satır içi kapsayıcıdır. Metnin bir kısmına stil vermek için kullanılır.', '<p>Fiyat: <span class="fiyat">99 TL</span></p>'),
    ('ul', 'sırasız (madde işaretli) liste oluşturur. Menüler de genellikle ul ile yapılır.', '<ul>\n  <li>HTML</li>\n  <li>CSS</li>\n</ul>'),
    ('ol', 'sıralı (numaralı) liste oluşturur. start ve reversed özellikleri numaralandırmayı değiştirir.', '<ol>\n  <li>Kaydol</li>\n  <li>Giriş yap</li>\n</ol>'),
    ('li', 'ul veya ol içindeki her bir liste elemanını tanımlar.', '<li>Liste elemanı</li>'),
    ('dl', 'tanım listesi oluşturur; dt terimi, dd açıklamayı içerir. Sözlük ve SSS benzeri içeriklerde kullanılır.', '<dl>\n  <dt>HTML</dt>\n  <dd>İşaretleme dili</dd>\n</dl>'),
    ('table', 'tablo oluşturur. Yalnızca tablo halindeki veriler için kullanılmalıdır.', '<table>\n  <tr><th>Ad</th><th>Yaş</th></tr>\n  <tr><td>Ali</td><td>30</td></tr>\n</table>'),
    ('tr', 'tablo satırı oluşturur.', '<tr><td>Kalem</td><td>15 TL</td></tr>'),
    ('th', 'tablo başlık hücresi oluşturur; varsayılan olarak kalın ve ortalıdır. scope özelliği erişilebilirliği artırır.', '<th scope="col">Fiyat</th>'),
    ('td', 'tablo veri hücresi oluşturur. colspan ve rowspan ile hücre birleştirilebilir.', '<td colspan="2">Toplam</td>'),
    ('thead', 'tablonun başlık satırlarını gruplar.', '<thead>\n  <tr><th>Ürün</th><th>Fiyat</th></tr>\n</thead>'),
    ('tbody', 'tablonun gövde satırlarını gruplar.', '<tbody>\n  <tr><td>Defter</td><td>40 TL</td></tr>\n</tbody>'),
    ('caption', 'tabloya başlık ekler; table etiketinin hemen ardından yazılır.', '<table>\n  <caption>2025 Fiyat Listesi</caption>\n  ...\n</table>'),
    ('form', 'kullanıcıdan veri toplayan formu oluşturur. action gönderilecek adresi, method gönderim yöntemini belirtir.', '<form action="kaydet.php" method="post">\n  ...\n</form>'),
    ('input', 'tek satırlık veri giriş alanı oluşturur. type özelliği alan türünü (text, email, password, checkbox...) belirler.', '<input type="email" name="eposta" placeholder="ornek@mail.com" required>'),
    ('label', 'bir form alanının etiketidir. for özelliği alanın id değeriyle eşleşir.', '<label for="ad">Adınız</label>\n<input id="ad" name="ad">'),
    ('button', 'tıklanabilir bir düğme oluşturur. Formlarda varsayılan türü submit olduğundan, JavaScript butonlarına type="button" yazılmalıdır.', '<button type="submit">Gönder</button>'),
    ('textarea', 'çok satırlı metin giriş alanı oluşturur.', '<textarea name="mesaj" rows="5"></textarea>'),
    ('select', 'açılır seçim listesi oluşturur; seçenekler option ile yazılır.', '<select name="il">\n  <option value="34">İstanbul</option>\n  <option value="35">İzmir</option>\n</select>'),
    ('option', 'select veya datalist içindeki bir seçeneği tanımlar. selected ile varsayılan seçilir.', '<option value="tr" selected>Türkçe</option>'),
    ('fieldset', 'ilgili form alanlarını bir çerçeve içinde gruplar; legend ile grup başlığı verilir.', '<fieldset>\n  <legend>Teslimat Adresi</legend>\n  ...\n</fieldset>'),
    ('datalist', 'bir input için önerilen seçenekler listesi sunar; kullanıcı yine de serbest yazabilir.', '<input list="diller" name="dil">\n<datalist id="diller">\n  <option value="HTML">\n  <option value="CSS">\n</datalist>'),
    ('header', 'sayfanın veya bir bölümün üst kısmını belirtir; genellikle logo ve menü içerir.', '<header class="site-header">\n  <a href="/" class="logo">Logo</a>\n  <nav>...</nav>\n</header>'),
    ('nav', 'sayfanın ana gezinme bağlantılarını gruplar.', '<nav>\n  <ul>\n    <li><a href="/">Ana Sayfa</a></li>\n    <li><a href="/blog">Blog</a></li>\n  </ul>\n</nav>'),
    ('main', 'sayfanın ana ve benzersiz içeriğini kapsar. Sayfada yalnızca bir tane görünür main olmalıdır.', '<main>\n  <h1>Başlık</h1>\n  ...\n</main>'),
    ('section', 'başlığı olan tematik bir bölüm oluşturur.', '<section id="hizmetler">\n  <h2>Hizmetlerimiz</h2>\n  ...\n</section>'),
    ('article', 'kendi başına anlamlı ve bağımsız içeriği (blog yazısı, haber, ürün kartı, yorum) kapsar.', '<article class="yazi">\n  <h2>Yazı Başlığı</h2>\n  <p>İçerik...</p>\n</article>'),
    ('aside', 'ana içerikle dolaylı ilgili yan içeriği (kenar çubuğu, ilgili bağlantılar, reklam) belirtir.', '<aside class="kenar">\n  <h3>Popüler Yazılar</h3>\n</aside>'),
    ('footer', 'sayfanın veya bölümün alt bilgisini (telif, iletişim, bağlantılar) içerir.', '<footer>\n  <p>© 2025 Firma Adı</p>\n</footer>'),
    ('figure', 'görsel, grafik veya kod örneği gibi bağımsız bir içeriği açıklamasıyla birlikte gruplar.', '<figure>\n  <img src="grafik.png" alt="Satış grafiği">\n  <figcaption>Aylık satışlar</figcaption>\n</figure>'),
    ('figcaption', 'figure içindeki içeriğin açıklamasını yazar.', '<figcaption>Şekil 1: Sistem mimarisi</figcaption>'),
    ('strong', 'metnin önemli olduğunu belirtir ve kalın gösterir.', '<p><strong>Uyarı:</strong> İşlem geri alınamaz.</p>'),
    ('em', 'metne vurgu yapar ve eğik gösterir.', '<p>Bunu <em>mutlaka</em> okuyun.</p>'),
    ('mark', 'metnin işaretlenmiş (vurgulanmış) kısmını gösterir; arama sonuçlarında eşleşen kelimeyi vurgulamak için idealdir.', '<p>Aranan kelime: <mark>flexbox</mark></p>'),
    ('small', 'yan notlar ve küçük yazılar (telif, yasal uyarı) için kullanılır.', '<small>Fiyatlara KDV dahildir.</small>'),
    ('code', 'satır içi kod parçasını gösterir.', '<p><code>display: flex</code> yazın.</p>'),
    ('pre', 'metni boşlukları ve satır sonlarıyla birlikte olduğu gibi gösterir; kod blokları için code ile birlikte kullanılır.', '<pre><code>function selam() {\n  return "Merhaba";\n}</code></pre>'),
    ('blockquote', 'başka bir kaynaktan alınmış uzun alıntıyı gösterir.', '<blockquote cite="https://kaynak.com">\n  <p>Alıntı metni.</p>\n</blockquote>'),
    ('abbr', 'kısaltmayı belirtir; title özelliğinde açılımı yazılır.', '<abbr title="Cascading Style Sheets">CSS</abbr>'),
    ('time', 'tarih veya saati makinenin okuyabileceği biçimde belirtir.', '<time datetime="2025-12-17">17 Aralık 2025</time>'),
    ('address', 'iletişim bilgilerini belirtir.', '<address>\n  <a href="mailto:info@firma.com">info@firma.com</a>\n</address>'),
    ('iframe', 'başka bir sayfayı mevcut sayfanın içinde gösterir; harita ve video yerleştirmede kullanılır.', '<iframe src="https://www.youtube.com/embed/VIDEO_ID" title="Tanıtım videosu" allowfullscreen></iframe>'),
    ('video', 'video oynatıcı ekler. controls oynatma düğmelerini gösterir.', '<video src="tanitim.mp4" controls poster="kapak.jpg"></video>'),
    ('audio', 'ses oynatıcı ekler.', '<audio src="podcast.mp3" controls></audio>'),
    ('source', 'video, audio veya picture için alternatif kaynak dosyaları belirtir; tarayıcı desteklediği ilk kaynağı kullanır.', '<video controls>\n  <source src="video.webm" type="video/webm">\n  <source src="video.mp4" type="video/mp4">\n</video>'),
    ('picture', 'ekran boyutuna veya biçim desteğine göre farklı resimler sunmayı sağlar.', '<picture>\n  <source srcset="foto.webp" type="image/webp">\n  <img src="foto.jpg" alt="Fotoğraf">\n</picture>'),
    ('canvas', 'JavaScript ile çizim yapılabilen bir alan oluşturur; grafik ve oyunlar için kullanılır.', '<canvas id="tuval" width="400" height="200"></canvas>'),
    ('svg', 'vektörel grafik çizer; ikon ve logolar için idealdir ve büyütülünce bozulmaz.', '<svg width="24" height="24" viewBox="0 0 24 24">\n  <circle cx="12" cy="12" r="10" fill="currentColor"/>\n</svg>'),
    ('details', 'açılıp kapanabilen bir içerik bölümü oluşturur; başlığı summary ile verilir.', '<details>\n  <summary>Kargo süresi nedir?</summary>\n  <p>2-3 iş günü.</p>\n</details>'),
    ('summary', 'details elemanının her zaman görünen, tıklanabilir başlığıdır.', '<summary>Daha fazla bilgi</summary>'),
    ('dialog', 'açılır pencere (modal) oluşturur; JavaScript ile showModal() ve close() kullanılır.', '<dialog id="modal">\n  <p>Emin misiniz?</p>\n  <form method="dialog"><button>Kapat</button></form>\n</dialog>'),
    ('template', 'sayfada görünmeyen, JavaScript ile kopyalanıp kullanılacak bir HTML şablonu tutar.', '<template id="kart-sablon">\n  <div class="kart"><h3></h3></div>\n</template>'),
    ('noscript', 'JavaScript kapalıysa gösterilecek içeriği belirtir.', '<noscript>Bu site JavaScript gerektirir.</noscript>'),
    ('progress', 'bir işlemin ilerleme durumunu gösteren çubuk oluşturur.', '<progress value="70" max="100">%70</progress>'),
    ('meter', 'bilinen bir aralıktaki ölçümü (disk doluluğu, puan) gösterir.', '<meter value="0.6" min="0" max="1">%60</meter>'),
    ('sup', 'üst simge yazar (üs, dipnot numarası).', '<p>x<sup>2</sup> + y<sup>2</sup></p>'),
    ('sub', 'alt simge yazar (kimyasal formüller).', '<p>H<sub>2</sub>O</p>'),
    ('del', 'silinmiş metni üstü çizili gösterir; indirimli fiyatlarda eski fiyat için kullanılır.', '<p><del>200 TL</del> <ins>150 TL</ins></p>'),
    ('kbd', 'klavye girişini gösterir.', '<p>Kaydetmek için <kbd>Ctrl</kbd> + <kbd>S</kbd> tuşlarına basın.</p>'),
    ('q', 'kısa, satır içi alıntı yapar ve otomatik tırnak işareti ekler.', '<p>Atasözü der ki: <q>Damlaya damlaya göl olur.</q></p>'),
    ('base', 'sayfadaki tüm göreli adresler için temel adresi belirler; head içinde bir kez kullanılır.', '<base href="https://site.com/">'),
    ('object', 'PDF gibi harici bir kaynağı sayfaya gömer.', '<object data="katalog.pdf" type="application/pdf" width="100%" height="600"></object>'),
]

HTML_Q = [
    '<{t}> etiketi ne işe yarar?',
    'HTML\'de {t} etiketi nedir?',
    '{t} etiketi nasıl kullanılır?',
]

# ----------------------------------------------------------------------
# CSS ÖZELLİKLERİ: (özellik, açıklama, sık değerler, örnek)
# ----------------------------------------------------------------------
CSS = [
    ('color', 'metin rengini belirler.', 'renk adı, #hex, rgb(), hsl(), currentColor', 'p { color: #374151; }'),
    ('background-color', 'elemanın arka plan rengini belirler.', 'renk değerleri, transparent', '.kutu { background-color: #f3f4f6; }'),
    ('background', 'arka planın tüm özelliklerini (renk, resim, konum, boyut, tekrar) tek satırda yazmayı sağlar.', 'renk, url(), gradyan, konum / boyut', '.hero { background: #000 url("img/bg.jpg") center / cover no-repeat; }'),
    ('background-image', 'arka plana resim veya gradyan ekler.', 'url(), linear-gradient(), radial-gradient()', '.banner { background-image: url("img/banner.jpg"); }'),
    ('background-size', 'arka plan resminin boyutunu belirler.', 'cover, contain, auto, 100% auto', '.hero { background-size: cover; }'),
    ('background-position', 'arka plan resminin konumunu belirler.', 'center, top, bottom, left, right, yüzdeler', '.hero { background-position: center top; }'),
    ('background-repeat', 'arka plan resminin tekrarlanıp tekrarlanmayacağını belirler.', 'repeat, no-repeat, repeat-x, repeat-y', '.desen { background-repeat: repeat-x; }'),
    ('background-attachment', 'arka plan resminin sayfayla kayıp kaymayacağını belirler; fixed ile paralaks benzeri etki elde edilir.', 'scroll, fixed, local', '.paralaks { background-attachment: fixed; }'),
    ('font-family', 'yazı tipini belirler. Virgülle birden fazla yedek font yazılır ve sonuna genel aile eklenir.', 'font adları, sans-serif, serif, monospace, system-ui', 'body { font-family: "Segoe UI", Roboto, Arial, sans-serif; }'),
    ('font-size', 'yazı boyutunu belirler.', 'px, rem, em, %, clamp()', 'h1 { font-size: 2.5rem; }'),
    ('font-weight', 'yazı kalınlığını belirler.', '100-900 arası sayılar, normal (400), bold (700)', 'strong { font-weight: 700; }'),
    ('font-style', 'yazının eğik olup olmayacağını belirler.', 'normal, italic', 'em { font-style: italic; }'),
    ('line-height', 'satır yüksekliğini belirler. Okunabilirlik için gövde metninde 1.5-1.7 arası birimsiz değer önerilir.', 'birimsiz sayı, px, rem', 'body { line-height: 1.6; }'),
    ('letter-spacing', 'harfler arasındaki boşluğu ayarlar.', 'px, em, negatif değerler', '.etiket { letter-spacing: 0.05em; text-transform: uppercase; }'),
    ('word-spacing', 'kelimeler arasındaki boşluğu ayarlar.', 'px, em', 'p { word-spacing: 2px; }'),
    ('text-align', 'metnin yatay hizasını belirler.', 'left, center, right, justify, start, end', '.ortala { text-align: center; }'),
    ('text-decoration', 'metne alt çizgi, üst çizgi veya üstü çizili gibi süslemeler ekler veya kaldırır.', 'none, underline, line-through, overline', 'a { text-decoration: none; }'),
    ('text-transform', 'metnin büyük-küçük harf biçimini değiştirir.', 'none, uppercase, lowercase, capitalize', '.baslik { text-transform: uppercase; }'),
    ('text-shadow', 'metne gölge verir.', 'yatay dikey bulanıklık renk', 'h1 { text-shadow: 0 2px 4px rgba(0,0,0,.3); }'),
    ('text-overflow', 'taşan metnin nasıl gösterileceğini belirler; üç nokta için overflow ve white-space ile birlikte kullanılır.', 'clip, ellipsis', '.kisalt { white-space: nowrap; overflow: hidden; text-overflow: ellipsis; }'),
    ('text-indent', 'paragrafın ilk satırına girinti verir.', 'px, em, %', 'p { text-indent: 2em; }'),
    ('white-space', 'boşlukların ve satır sonlarının nasıl işleneceğini belirler.', 'normal, nowrap, pre, pre-wrap, pre-line', '.tek-satir { white-space: nowrap; }'),
    ('word-break', 'kelimelerin satır sonunda nasıl bölüneceğini belirler.', 'normal, break-all, keep-all', '.url { word-break: break-all; }'),
    ('overflow-wrap', 'çok uzun kelimelerin taşmak yerine bölünmesini sağlar.', 'normal, break-word, anywhere', 'p { overflow-wrap: break-word; }'),
    ('vertical-align', 'satır içi ve tablo hücresi elemanlarının dikey hizasını belirler.', 'baseline, middle, top, bottom, text-top', 'img.ikon { vertical-align: middle; }'),
    ('width', 'elemanın genişliğini belirler.', 'px, %, rem, vw, auto, fit-content', '.kutu { width: 50%; }'),
    ('height', 'elemanın yüksekliğini belirler. İçerik değişebiliyorsa sabit yükseklik yerine min-height tercih edilir.', 'px, %, vh, auto', '.banner { height: 300px; }'),
    ('max-width', 'elemanın en fazla ne kadar genişleyebileceğini belirler; duyarlı tasarımın temel araçlarındandır.', 'px, %, rem, ch, none', '.container { max-width: 1200px; margin: 0 auto; }'),
    ('min-width', 'elemanın en az genişliğini belirler. Flex öğelerinde taşmayı önlemek için min-width: 0 sık kullanılır.', 'px, %, 0', '.btn { min-width: 120px; }'),
    ('max-height', 'elemanın en fazla yüksekliğini belirler; overflow ile birlikte kaydırılabilir alanlar yapılır.', 'px, vh, none', '.liste { max-height: 300px; overflow-y: auto; }'),
    ('min-height', 'elemanın en az yüksekliğini belirler; içerik büyürse eleman da büyür.', 'px, vh, 100vh', '.sayfa { min-height: 100vh; }'),
    ('margin', 'elemanın dışındaki boşluğu belirler. auto değeri yatay ortalamada kullanılır.', 'px, rem, %, auto; 1-4 değer', '.kart { margin: 0 auto 24px; }'),
    ('padding', 'elemanın içeriği ile kenarlığı arasındaki iç boşluğu belirler.', 'px, rem, %; 1-4 değer', '.btn { padding: 12px 24px; }'),
    ('border', 'kenarlığın kalınlığını, stilini ve rengini tek satırda belirler.', 'kalınlık stil renk; solid, dashed, dotted, none', '.kutu { border: 1px solid #e5e7eb; }'),
    ('border-radius', 'köşeleri yuvarlar. 50% değeri kare elemanı daireye çevirir.', 'px, %, rem; köşe başına ayrı değer', '.avatar { border-radius: 50%; }'),
    ('outline', 'kenarlığın dışında, yer kaplamayan bir çerçeve çizer; odak göstergesi için kullanılır.', 'kalınlık stil renk, none', 'button:focus-visible { outline: 3px solid #4f46e5; }'),
    ('outline-offset', 'outline ile eleman arasındaki boşluğu belirler.', 'px', 'a:focus-visible { outline-offset: 3px; }'),
    ('box-shadow', 'kutuya gölge ekler; inset ile iç gölge yapılır.', 'yatay dikey bulanıklık yayılma renk', '.kart { box-shadow: 0 4px 12px rgba(0,0,0,.08); }'),
    ('box-sizing', 'width ve height değerlerinin padding ve border\'ı kapsayıp kapsamayacağını belirler.', 'content-box, border-box', '*, *::before, *::after { box-sizing: border-box; }'),
    ('display', 'elemanın nasıl görüntüleneceğini ve çocuklarını nasıl yerleştireceğini belirler.', 'block, inline, inline-block, flex, grid, none', '.menu { display: flex; }'),
    ('position', 'elemanın konumlandırma yöntemini belirler.', 'static, relative, absolute, fixed, sticky', '.rozet { position: absolute; top: 8px; right: 8px; }'),
    ('top', 'konumlandırılmış elemanın üstten uzaklığını belirler; right, bottom ve left de benzer çalışır.', 'px, %, rem, auto', '.header { position: sticky; top: 0; }'),
    ('inset', 'top, right, bottom ve left değerlerini tek satırda verir.', '0, px, %; 1-4 değer', '.kaplama { position: absolute; inset: 0; }'),
    ('z-index', 'üst üste binen konumlandırılmış elemanların sırasını belirler; büyük değer öndedir.', 'tam sayılar, auto', '.modal { position: fixed; z-index: 1000; }'),
    ('float', 'elemanı sola veya sağa yaslayıp metnin etrafından akmasını sağlar. Sayfa düzeni için artık Flexbox ve Grid kullanılır.', 'left, right, none', 'img.sol { float: left; margin-right: 16px; }'),
    ('clear', 'elemanın float edilmiş elemanların yanına gelmesini engeller.', 'left, right, both, none', '.temizle { clear: both; }'),
    ('overflow', 'taşan içeriğin nasıl davranacağını belirler.', 'visible, hidden, scroll, auto, clip', '.tablo-alani { overflow-x: auto; }'),
    ('visibility', 'elemanı gizler ama yerini korur.', 'visible, hidden, collapse', '.gizli { visibility: hidden; }'),
    ('opacity', 'elemanın saydamlığını belirler; 0 tamamen şeffaf, 1 tamamen opaktır.', '0 ile 1 arası sayı', '.soluk { opacity: 0.5; }'),
    ('cursor', 'fare imlecinin görünümünü belirler.', 'pointer, default, not-allowed, text, move, grab', '.tiklanabilir { cursor: pointer; }'),
    ('pointer-events', 'elemanın fare olaylarına tepki verip vermeyeceğini belirler.', 'auto, none', '.devre-disi { pointer-events: none; opacity: .5; }'),
    ('user-select', 'kullanıcının metni seçip seçemeyeceğini belirler.', 'auto, none, all, text', '.btn { user-select: none; }'),
    ('list-style', 'liste işaretlerinin türünü, konumunu ve resmini belirler.', 'none, disc, circle, square, decimal', 'ul.menu { list-style: none; padding: 0; }'),
    ('flex-direction', 'flex kapsayıcıdaki öğelerin hangi yönde dizileceğini belirler.', 'row, row-reverse, column, column-reverse', '.dikey { display: flex; flex-direction: column; }'),
    ('justify-content', 'flex veya grid öğelerini ana eksende hizalar ve aralarındaki boşluğu dağıtır.', 'flex-start, center, flex-end, space-between, space-around, space-evenly', '.navbar { display: flex; justify-content: space-between; }'),
    ('align-items', 'flex veya grid öğelerini çapraz eksende hizalar.', 'stretch, center, flex-start, flex-end, baseline', '.satir { display: flex; align-items: center; }'),
    ('align-self', 'tek bir flex veya grid öğesinin çapraz eksen hizasını değiştirir.', 'auto, center, flex-start, flex-end, stretch', '.ozel { align-self: flex-end; }'),
    ('align-content', 'birden fazla satıra yayılmış flex veya grid içeriğinin satırlarını hizalar.', 'flex-start, center, space-between, stretch', '.galeri { display: flex; flex-wrap: wrap; align-content: flex-start; }'),
    ('flex-wrap', 'flex öğelerinin sığmadığında alt satıra geçip geçmeyeceğini belirler.', 'nowrap, wrap, wrap-reverse', '.etiketler { display: flex; flex-wrap: wrap; gap: 8px; }'),
    ('flex', 'flex-grow, flex-shrink ve flex-basis özelliklerinin kısa yazımıdır.', '1, auto, none, 0 0 200px', '.sutun { flex: 1; }'),
    ('flex-grow', 'flex öğesinin boş alandan ne oranda pay alacağını belirler.', '0, 1, 2...', '.icerik { flex-grow: 1; }'),
    ('flex-shrink', 'yer yetmediğinde flex öğesinin ne oranda küçüleceğini belirler; 0 küçülmez.', '0, 1...', '.logo { flex-shrink: 0; }'),
    ('flex-basis', 'flex öğesinin başlangıç boyutunu belirler.', 'px, %, auto', '.kart { flex-basis: 300px; }'),
    ('order', 'flex veya grid öğesinin görsel sırasını değiştirir; HTML sırası değişmez.', 'tam sayılar', '.ilk { order: -1; }'),
    ('gap', 'flex ve grid öğeleri arasındaki boşluğu belirler.', 'px, rem; satır sütun', '.grid { display: grid; gap: 24px; }'),
    ('grid-template-columns', 'grid sütunlarının sayısını ve genişliklerini tanımlar.', 'px, fr, repeat(), minmax(), auto-fit', '.kartlar { display: grid; grid-template-columns: repeat(auto-fit, minmax(250px, 1fr)); }'),
    ('grid-template-rows', 'grid satırlarının yüksekliklerini tanımlar.', 'auto, fr, px, minmax()', 'body { display: grid; grid-template-rows: auto 1fr auto; }'),
    ('grid-template-areas', 'grid alanlarına isim vererek düzeni görsel olarak tanımlar.', 'tırnak içinde alan adları', '.sayfa { grid-template-areas: "header header" "sidebar main"; }'),
    ('grid-area', 'öğeyi isimlendirilmiş bir grid alanına yerleştirir.', 'alan adı veya satır/sütun çizgileri', 'main { grid-area: main; }'),
    ('grid-column', 'öğenin hangi sütun çizgileri arasında yer alacağını belirler.', '1 / 3, span 2, 1 / -1', '.genis { grid-column: span 2; }'),
    ('grid-row', 'öğenin hangi satır çizgileri arasında yer alacağını belirler.', '1 / 3, span 2', '.uzun { grid-row: span 2; }'),
    ('place-items', 'align-items ve justify-items özelliklerinin kısa yazımıdır; grid ile ortalamada çok kullanılır.', 'center, start, end, stretch', '.ortala { display: grid; place-items: center; }'),
    ('transition', 'özellik değişimlerinin yumuşak bir geçişle olmasını sağlar.', 'özellik süre zamanlama gecikme', '.btn { transition: background-color .2s ease, transform .2s ease; }'),
    ('transform', 'elemanı taşır, döndürür, ölçekler veya eğer; akışı etkilemez ve animasyonlarda performanslıdır.', 'translate(), rotate(), scale(), skew()', '.kart:hover { transform: translateY(-4px) scale(1.02); }'),
    ('transform-origin', 'dönüşümün merkez noktasını belirler.', 'center, top left, yüzdeler', '.ibre { transform-origin: bottom center; }'),
    ('animation', '@keyframes ile tanımlanan animasyonu elemana uygular.', 'ad süre zamanlama gecikme tekrar yön', '.yukleniyor { animation: don 1s linear infinite; }'),
    ('filter', 'elemana bulanıklık, parlaklık, gri ton gibi görsel filtreler uygular.', 'blur(), brightness(), grayscale(), contrast(), drop-shadow()', 'img.pasif { filter: grayscale(100%); }'),
    ('backdrop-filter', 'elemanın arkasında kalan alana filtre uygular; buzlu cam efekti için kullanılır.', 'blur(), saturate()', '.cam { background: rgba(255,255,255,.6); backdrop-filter: blur(10px); }'),
    ('object-fit', 'resim ve videonun kutusuna nasıl sığacağını belirler.', 'fill, cover, contain, none, scale-down', '.kart img { width: 100%; height: 200px; object-fit: cover; }'),
    ('object-position', 'object-fit ile sığdırılan içeriğin konumunu belirler.', 'center, top, yüzdeler', 'img { object-fit: cover; object-position: top; }'),
    ('aspect-ratio', 'elemanın en-boy oranını sabitler.', '16 / 9, 4 / 3, 1', '.video { aspect-ratio: 16 / 9; width: 100%; }'),
    ('content', '::before ve ::after sözde elemanlarına içerik ekler.', '"metin", "", attr(), counter()', '.yeni::after { content: "Yeni"; }'),
    ('resize', 'kullanıcının elemanı yeniden boyutlandırıp boyutlandıramayacağını belirler.', 'none, both, horizontal, vertical', 'textarea { resize: vertical; }'),
    ('scroll-behavior', 'kaydırma davranışını belirler; smooth ile yumuşak kaydırma yapılır.', 'auto, smooth', 'html { scroll-behavior: smooth; }'),
    ('scroll-margin-top', 'bağlantıyla kaydırılan hedefin üstünde boşluk bırakır; sabit header altında kalmayı önler.', 'px, rem', 'section { scroll-margin-top: 80px; }'),
    ('accent-color', 'checkbox, radio ve range gibi form kontrollerinin vurgu rengini değiştirir.', 'renk değerleri', 'input { accent-color: #4f46e5; }'),
    ('caret-color', 'metin alanındaki yanıp sönen imlecin rengini belirler.', 'renk değerleri', 'input { caret-color: #4f46e5; }'),
    ('table-layout', 'tablo sütun genişliklerinin nasıl hesaplanacağını belirler; fixed hızlı ve öngörülebilirdir.', 'auto, fixed', 'table { table-layout: fixed; width: 100%; }'),
    ('border-collapse', 'tablo hücre kenarlıklarının birleşip birleşmeyeceğini belirler.', 'collapse, separate', 'table { border-collapse: collapse; }'),
    ('columns', 'metni gazete gibi birden fazla sütuna böler.', 'sütun sayısı, genişlik', '.makale { columns: 2 300px; column-gap: 32px; }'),
    ('mix-blend-mode', 'elemanın altındaki içerikle renk karışım modunu belirler.', 'normal, multiply, screen, overlay, difference', '.yazi { mix-blend-mode: difference; }'),
    ('clip-path', 'elemanı belirli bir şekle göre kırpar.', 'circle(), polygon(), inset()', '.ucgen { clip-path: polygon(50% 0, 100% 100%, 0 100%); }'),
    ('will-change', 'tarayıcıya hangi özelliğin değişeceğini önceden bildirerek animasyonu optimize eder; sadece gerektiğinde kullanılmalıdır.', 'transform, opacity', '.kayan { will-change: transform; }'),
    ('container-type', 'elemanı container query için kapsayıcı yapar.', 'inline-size, size, normal', '.kart-alani { container-type: inline-size; }'),
]

CSS_Q = [
    '{p} özelliği ne işe yarar?',
    'CSS\'te {p} nedir?',
    '{p} nasıl kullanılır?',
]

# ----------------------------------------------------------------------
# JAVASCRIPT METOTLARI: (metot, açıklama, örnek)
# ----------------------------------------------------------------------
JS = [
    ('push', 'dizinin sonuna bir veya daha fazla eleman ekler ve yeni uzunluğu döndürür.', 'const sepet = ["elma"];\nsepet.push("armut");  // ["elma", "armut"]'),
    ('pop', 'dizinin son elemanını çıkarır ve onu döndürür.', 'const son = sepet.pop();'),
    ('shift', 'dizinin ilk elemanını çıkarır ve onu döndürür.', 'const ilk = kuyruk.shift();'),
    ('unshift', 'dizinin başına eleman ekler.', 'liste.unshift("yeni");'),
    ('splice', 'diziden belirli konumdaki elemanları siler veya araya ekler; orijinal diziyi değiştirir.', 'const d = [1, 2, 3, 4];\nd.splice(1, 2);  // d artık [1, 4]'),
    ('slice', 'dizinin veya metnin bir parçasının kopyasını döndürür; orijinali değiştirmez.', '[1, 2, 3, 4].slice(1, 3);  // [2, 3]'),
    ('map', 'dizinin her elemanını dönüştürerek aynı uzunlukta yeni bir dizi döndürür.', 'const fiyatlar = [10, 20];\nconst kdvli = fiyatlar.map(f => f * 1.2);  // [12, 24]'),
    ('filter', 'koşulu sağlayan elemanlardan oluşan yeni bir dizi döndürür.', 'const stokta = urunler.filter(u => u.stok > 0);'),
    ('reduce', 'diziyi bir biriktirici ile tek bir değere indirger; toplam hesaplamada çok kullanılır.', 'const toplam = sepet.reduce((t, u) => t + u.fiyat * u.adet, 0);'),
    ('find', 'koşulu sağlayan ilk elemanı döndürür; bulamazsa undefined döner.', 'const urun = urunler.find(u => u.id === 5);'),
    ('findIndex', 'koşulu sağlayan ilk elemanın indeksini döndürür; bulamazsa -1 döner.', 'const i = urunler.findIndex(u => u.id === 5);'),
    ('some', 'en az bir eleman koşulu sağlıyorsa true döndürür.', 'const tukenenVar = urunler.some(u => u.stok === 0);'),
    ('every', 'tüm elemanlar koşulu sağlıyorsa true döndürür.', 'const hepsiDolu = alanlar.every(a => a.value.trim() !== "");'),
    ('includes', 'dizide veya metinde bir değerin bulunup bulunmadığını kontrol eder.', '["html", "css"].includes("css");  // true\n"merhaba".includes("ha");  // true'),
    ('indexOf', 'bir değerin dizideki veya metindeki ilk konumunu döndürür; yoksa -1 döner.', '["a", "b", "c"].indexOf("b");  // 1'),
    ('sort', 'diziyi yerinde sıralar. Sayılar için karşılaştırma fonksiyonu verilmelidir, yoksa metin gibi sıralanır.', 'sayilar.sort((a, b) => a - b);\nadlar.sort((a, b) => a.localeCompare(b, "tr"));'),
    ('reverse', 'dizinin sırasını yerinde tersine çevirir.', '[1, 2, 3].reverse();  // [3, 2, 1]'),
    ('join', 'dizi elemanlarını belirtilen ayırıcıyla birleştirip metin döndürür.', '["HTML", "CSS", "JS"].join(", ");  // "HTML, CSS, JS"'),
    ('split', 'metni belirtilen ayırıcıya göre bölüp dizi döndürür.', '"elma,armut,muz".split(",");  // ["elma", "armut", "muz"]'),
    ('forEach', 'dizinin her elemanı için bir fonksiyon çalıştırır; değer döndürmez.', 'urunler.forEach((u, i) => console.log(i, u.ad));'),
    ('concat', 'dizileri birleştirip yeni bir dizi döndürür.', 'const hepsi = a.concat(b);'),
    ('flat', 'iç içe dizileri belirtilen derinliğe kadar düzleştirir.', '[1, [2, [3]]].flat(2);  // [1, 2, 3]'),
    ('Array.from', 'dizi benzeri veya yinelenebilir bir yapıdan gerçek bir dizi oluşturur.', 'const kartlar = Array.from(document.querySelectorAll(".kart"));'),
    ('Array.isArray', 'bir değerin dizi olup olmadığını kontrol eder.', 'Array.isArray([1, 2]);  // true'),
    ('trim', 'metnin başındaki ve sonundaki boşlukları siler.', 'const ad = girdi.value.trim();'),
    ('toUpperCase', 'metni büyük harfe çevirir. Türkçe için toLocaleUpperCase("tr") kullanılır.', '"istanbul".toLocaleUpperCase("tr");  // "İSTANBUL"'),
    ('toLowerCase', 'metni küçük harfe çevirir. Türkçe için toLocaleLowerCase("tr") kullanılır.', '"IŞIK".toLocaleLowerCase("tr");  // "ışık"'),
    ('replace', 'metindeki bir parçayı değiştirir; tüm eşleşmeler için replaceAll veya /g bayraklı regex kullanılır.', '"a-b-c".replaceAll("-", " ");  // "a b c"'),
    ('startsWith', 'metnin belirli bir parçayla başlayıp başlamadığını kontrol eder.', 'url.startsWith("https://");'),
    ('padStart', 'metni belirtilen uzunluğa kadar baştan doldurur; saat ve tarih biçimlemede kullanılır.', 'String(5).padStart(2, "0");  // "05"'),
    ('toFixed', 'sayıyı belirtilen ondalık basamakla metne çevirir.', '(19.987).toFixed(2);  // "19.99"'),
    ('parseInt', 'metni tam sayıya çevirir.', 'parseInt("42px", 10);  // 42'),
    ('Math.random', '0 ile 1 arasında rastgele bir sayı üretir.', 'const zar = Math.floor(Math.random() * 6) + 1;'),
    ('Math.round', 'sayıyı en yakın tam sayıya yuvarlar; Math.floor aşağı, Math.ceil yukarı yuvarlar.', 'Math.round(4.6);  // 5'),
    ('Object.keys', 'nesnenin anahtarlarını dizi olarak döndürür.', 'Object.keys({ ad: "Ali", yas: 30 });  // ["ad", "yas"]'),
    ('Object.entries', 'nesnenin anahtar-değer çiftlerini dizi olarak döndürür.', 'for (const [k, v] of Object.entries(ayarlar)) console.log(k, v);'),
    ('JSON.stringify', 'JavaScript nesnesini JSON metnine çevirir.', 'localStorage.setItem("sepet", JSON.stringify(sepet));'),
    ('JSON.parse', 'JSON metnini JavaScript nesnesine çevirir.', 'const sepet = JSON.parse(localStorage.getItem("sepet")) || [];'),
    ('querySelector', 'CSS seçicisine uyan ilk elemanı döndürür; bulamazsa null döner.', 'const baslik = document.querySelector("h1");'),
    ('querySelectorAll', 'CSS seçicisine uyan tüm elemanları NodeList olarak döndürür.', 'document.querySelectorAll(".kart").forEach(k => k.classList.add("hazir"));'),
    ('getElementById', 'id değerine göre elemanı döndürür.', 'const form = document.getElementById("iletisim");'),
    ('addEventListener', 'elemana bir olay dinleyicisi ekler.', 'btn.addEventListener("click", () => alert("Tıklandı"));'),
    ('removeEventListener', 'daha önce eklenen olay dinleyicisini kaldırır; aynı fonksiyon referansı verilmelidir.', 'btn.removeEventListener("click", tiklaFonksiyonu);'),
    ('createElement', 'yeni bir HTML elemanı oluşturur.', 'const li = document.createElement("li");'),
    ('append', 'elemanın sonuna bir veya daha fazla düğüm veya metin ekler.', 'liste.append(li);'),
    ('prepend', 'elemanın başına düğüm veya metin ekler.', 'liste.prepend(yeniOge);'),
    ('remove', 'elemanı DOM\'dan kaldırır.', 'document.querySelector(".bildirim").remove();'),
    ('closest', 'elemanın kendisinden başlayarak seçiciye uyan en yakın üst elemanı bulur.', 'const kart = e.target.closest(".kart");'),
    ('matches', 'elemanın bir CSS seçicisine uyup uymadığını kontrol eder.', 'if (e.target.matches(".sil-btn")) { ... }'),
    ('setAttribute', 'elemanın bir özelliğini ayarlar; getAttribute okur, removeAttribute siler.', 'btn.setAttribute("aria-expanded", "true");'),
    ('classList.toggle', 'sınıf varsa kaldırır, yoksa ekler.', 'menu.classList.toggle("acik");'),
    ('scrollIntoView', 'elemanı görünür alana kaydırır.', 'hedef.scrollIntoView({ behavior: "smooth" });'),
    ('insertAdjacentHTML', 'belirtilen konuma HTML metni ekler; kullanıcı verisiyle kullanırken XSS\'e dikkat edilmelidir.', 'liste.insertAdjacentHTML("beforeend", "<li>Yeni</li>");'),
    ('fetch', 'ağ isteği gönderir ve Promise döndürür.', 'const veri = await (await fetch("api/urunler.php")).json();'),
    ('setTimeout', 'bir fonksiyonu belirtilen milisaniye sonra bir kez çalıştırır.', 'setTimeout(() => bildirim.remove(), 3000);'),
    ('setInterval', 'bir fonksiyonu belirtilen aralıklarla tekrar tekrar çalıştırır.', 'const id = setInterval(saatGuncelle, 1000);\n// clearInterval(id) ile durdurulur'),
    ('preventDefault', 'olayın varsayılan davranışını (form gönderimi, link takibi) engeller.', 'form.addEventListener("submit", e => { e.preventDefault(); });'),
    ('stopPropagation', 'olayın üst elemanlara yayılmasını durdurur.', 'icBtn.addEventListener("click", e => e.stopPropagation());'),
    ('localStorage.setItem', 'tarayıcıda kalıcı olarak anahtar-değer verisi saklar.', 'localStorage.setItem("tema", "koyu");'),
    ('structuredClone', 'bir nesnenin derin kopyasını oluşturur.', 'const kopya = structuredClone(ayarlar);'),
]

JS_Q = [
    'JavaScript\'te {m} ne yapar?',
    '{m} metodu nasıl kullanılır?',
    'JS {m} örneği verir misin?',
]

# ----------------------------------------------------------------------
# PHP FONKSİYONLARI: (fonksiyon, açıklama, örnek)
# ----------------------------------------------------------------------
PHP = [
    ('echo', 'ekrana çıktı verir.', 'echo "Merhaba Dünya";'),
    ('var_dump', 'değişkenin türünü ve değerini ayrıntılı gösterir; hata ayıklamada kullanılır.', 'var_dump($_POST);'),
    ('print_r', 'dizi ve nesneleri okunabilir biçimde yazdırır.', 'echo "<pre>"; print_r($dizi); echo "</pre>";'),
    ('isset', 'değişkenin tanımlı ve null olmadığını kontrol eder.', 'if (isset($_GET["id"])) { $id = (int)$_GET["id"]; }'),
    ('empty', 'değişkenin boş olup olmadığını kontrol eder; "", 0, "0", null, false ve boş dizi boş sayılır.', 'if (empty($_POST["ad"])) { $hata = "Ad zorunlu"; }'),
    ('unset', 'değişkeni veya dizi elemanını siler.', 'unset($_SESSION["sepet"]);'),
    ('count', 'dizinin eleman sayısını döndürür.', 'echo count($urunler) . " ürün bulundu";'),
    ('strlen', 'metnin bayt cinsinden uzunluğunu döndürür; Türkçe karakterler için mb_strlen kullanılmalıdır.', 'mb_strlen("Işık");  // 4'),
    ('mb_strtolower', 'metni çok baytlı karakterleri doğru işleyerek küçük harfe çevirir.', 'mb_strtolower("İSTANBUL", "UTF-8");'),
    ('trim', 'metnin başındaki ve sonundaki boşlukları siler.', '$ad = trim($_POST["ad"] ?? "");'),
    ('str_replace', 'metindeki bir parçayı başka bir parçayla değiştirir.', 'str_replace(" ", "-", "merhaba dünya");  // "merhaba-dünya"'),
    ('str_contains', 'metnin belirli bir parçayı içerip içermediğini kontrol eder (PHP 8).', 'if (str_contains($eposta, "@")) { ... }'),
    ('explode', 'metni ayırıcıya göre bölüp dizi döndürür.', '$etiketler = explode(",", "html,css,php");'),
    ('implode', 'dizi elemanlarını ayırıcıyla birleştirip metin döndürür.', 'echo implode(", ", $etiketler);'),
    ('substr', 'metnin bir parçasını döndürür; Türkçe için mb_substr kullanılmalıdır.', 'echo mb_substr($yazi, 0, 150) . "...";'),
    ('ucfirst', 'metnin ilk harfini büyütür.', 'echo ucfirst("merhaba");  // Merhaba'),
    ('sprintf', 'biçimlendirilmiş metin üretir.', 'echo sprintf("%s adlı ürün %.2f TL", $ad, $fiyat);'),
    ('number_format', 'sayıyı binlik ve ondalık ayırıcılarla biçimlendirir.', 'echo number_format(1234.5, 2, ",", ".");  // 1.234,50'),
    ('htmlspecialchars', 'özel HTML karakterlerini entity\'lere çevirerek XSS saldırılarını önler.', 'echo htmlspecialchars($yorum, ENT_QUOTES, "UTF-8");'),
    ('strip_tags', 'metindeki HTML etiketlerini temizler. Güvenlik için tek başına yeterli değildir; çıktıda htmlspecialchars kullanılmalıdır.', '$duz = strip_tags($html);'),
    ('filter_var', 'veriyi doğrular veya temizler; e-posta, URL ve sayı kontrolünde kullanılır.', 'if (!filter_var($eposta, FILTER_VALIDATE_EMAIL)) { $hata = "Geçersiz e-posta"; }'),
    ('in_array', 'bir değerin dizide olup olmadığını kontrol eder; katı karşılaştırma için üçüncü parametre true verilir.', 'if (in_array($rol, ["admin", "editor"], true)) { ... }'),
    ('array_key_exists', 'dizide bir anahtarın olup olmadığını kontrol eder.', 'array_key_exists("fiyat", $urun);'),
    ('array_push', 'dizinin sonuna eleman ekler; tek eleman için $dizi[] = $deger daha yaygındır.', 'array_push($sepet, $urun);'),
    ('array_merge', 'dizileri birleştirir.', '$hepsi = array_merge($a, $b);'),
    ('array_map', 'dizinin her elemanına bir fonksiyon uygular ve yeni dizi döndürür.', '$kdvli = array_map(fn($f) => $f * 1.2, $fiyatlar);'),
    ('array_filter', 'koşulu sağlayan elemanları döndürür.', '$stokta = array_filter($urunler, fn($u) => $u["stok"] > 0);'),
    ('array_column', 'çok boyutlu diziden tek bir sütunu çeker.', '$adlar = array_column($urunler, "ad");'),
    ('array_sum', 'dizideki sayıların toplamını döndürür.', 'echo array_sum([10, 20, 30]);  // 60'),
    ('sort', 'diziyi küçükten büyüğe sıralar; rsort tersini yapar, usort özel karşılaştırma alır.', 'usort($urunler, fn($a, $b) => $a["fiyat"] <=> $b["fiyat"]);'),
    ('json_encode', 'PHP dizisini veya nesnesini JSON metnine çevirir.', 'echo json_encode($veri, JSON_UNESCAPED_UNICODE);'),
    ('json_decode', 'JSON metnini PHP dizisine veya nesnesine çevirir; true parametresi dizi döndürür.', '$veri = json_decode(file_get_contents("php://input"), true);'),
    ('date', 'tarihi ve saati biçimlendirir.', 'echo date("d.m.Y H:i");'),
    ('time', 'şu anki Unix zaman damgasını (saniye) döndürür.', '$birHaftaSonra = time() + 7 * 24 * 60 * 60;'),
    ('strtotime', 'metinsel tarih ifadesini zaman damgasına çevirir.', 'echo date("d.m.Y", strtotime("+1 month"));'),
    ('header', 'HTTP başlığı gönderir; yönlendirme ve içerik türü belirtmede kullanılır. Öncesinde çıktı olmamalıdır.', 'header("Location: tesekkurler.php");\nexit;'),
    ('session_start', 'oturumu başlatır veya mevcut oturumu sürdürür; $_SESSION kullanmadan önce çağrılmalıdır.', 'session_start();\n$_SESSION["uye_id"] = 5;'),
    ('session_destroy', 'oturumu sonlandırır; çıkış işleminde kullanılır.', 'session_start();\n$_SESSION = [];\nsession_destroy();'),
    ('setcookie', 'tarayıcıya çerez gönderir.', 'setcookie("dil", "tr", time() + 86400 * 30, "/");'),
    ('password_hash', 'şifreyi güvenli bir şekilde hash\'ler.', '$hash = password_hash($sifre, PASSWORD_DEFAULT);'),
    ('password_verify', 'girilen şifrenin hash ile eşleşip eşleşmediğini kontrol eder.', 'if (password_verify($girilen, $hash)) { /* giriş başarılı */ }'),
    ('random_bytes', 'kriptografik olarak güvenli rastgele baytlar üretir; token oluşturmada bin2hex ile kullanılır.', '$token = bin2hex(random_bytes(32));'),
    ('file_get_contents', 'dosyanın veya adresin içeriğini metin olarak okur.', '$icerik = file_get_contents(__DIR__ . "/veri.txt");'),
    ('file_put_contents', 'metni dosyaya yazar; FILE_APPEND ile sonuna ekler.', 'file_put_contents("log.txt", $satir . PHP_EOL, FILE_APPEND);'),
    ('file_exists', 'dosyanın veya klasörün var olup olmadığını kontrol eder.', 'if (file_exists($yol)) { ... }'),
    ('move_uploaded_file', 'yüklenen geçici dosyayı kalıcı konumuna taşır.', 'move_uploaded_file($_FILES["dosya"]["tmp_name"], "uploads/" . $yeniAd);'),
    ('mail', 'sunucunun e-posta servisiyle e-posta gönderir; güvenilir gönderim için PHPMailer ve SMTP önerilir.', 'mail("info@site.com", "Yeni mesaj", $mesaj, "From: site@site.com");'),
    ('require_once', 'bir dosyayı yalnızca bir kez dahil eder; dosya yoksa ölümcül hata verir.', 'require_once __DIR__ . "/inc/db.php";'),
    ('intval', 'değeri tam sayıya çevirir; (int) dönüştürmesiyle aynı işi yapar.', '$id = intval($_GET["id"] ?? 0);'),
    ('round', 'sayıyı yuvarlar; ikinci parametre ondalık basamak sayısıdır.', 'echo round(19.987, 2);  // 19.99'),
    ('rand', 'rastgele tam sayı üretir; güvenlik gerektiren durumlarda random_int kullanılır.', '$kod = random_int(100000, 999999);'),
    ('preg_match', 'metnin düzenli ifadeye uyup uymadığını kontrol eder.', 'if (preg_match("/^[0-9]{11}$/", $tc)) { ... }'),
    ('exit', 'betiğin çalışmasını durdurur; yönlendirmeden sonra mutlaka kullanılmalıdır.', 'header("Location: giris.php");\nexit;'),
]

PHP_Q = [
    'PHP\'de {f} ne işe yarar?',
    '{f} fonksiyonu nasıl kullanılır?',
    'PHP {f} örneği verir misin?',
]


def pairs_to_text(pairs):
    blocks = []
    for q, a in pairs:
        a = a.strip()
        assert '\n\n' not in a, ('Cevapta boş satır olmamalı', q)
        blocks.append(f'Soru: {q}\nCevap: {a}')
    return '\n\n'.join(blocks) + '\n'


def build():
    files = {}

    p = []
    for t, d, ex in HTML:
        ans = f'<{t}> etiketi {d}\nÖrnek:\n{ex}'
        for q in HTML_Q:
            p.append((q.format(t=t), ans))
    files['10-html-etiketleri.txt'] = p

    p = []
    for prop, d, vals, ex in CSS:
        ans = f'{prop} özelliği {d}\nSık kullanılan değerler: {vals}.\nÖrnek:\n{ex}'
        for q in CSS_Q:
            p.append((q.format(p=prop), ans))
    files['11-css-ozellikleri.txt'] = p

    p = []
    for m, d, ex in JS:
        ans = f'{m}() {d}\nÖrnek:\n{ex}'
        for q in JS_Q:
            p.append((q.format(m=m), ans))
    files['12-js-metotlari.txt'] = p

    p = []
    for f, d, ex in PHP:
        ad = f if f in ('echo', 'exit') else f + '()'
        ans = f'{ad} {d}\nÖrnek:\n{ex}'
        for q in PHP_Q:
            p.append((q.format(f=f), ans))
    files['13-php-fonksiyonlari.txt'] = p

    OUT.mkdir(exist_ok=True)
    for name, prs in files.items():
        (OUT / name).write_text(pairs_to_text(prs), encoding='utf-8')
        print(f'{name}: {len(prs)} soru-cevap')
    return files


if __name__ == '__main__':
    build()
