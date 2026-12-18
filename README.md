<p align="center">
  <img src="assets/kozalak-logo.webp" width="128" alt="Kozalak logosu">
</p>

<h1 align="center">Kozalak</h1>

<p align="center">
  <b>Kendi verilerinizle, kendi bilgisayarınızda, sıfırdan dil modeli eğitin.</b><br>
  Tek bir HTML dosyası · Kurulum yok · İnternet yok · Hazır model yok
</p>

<p align="center">
  <img src="https://img.shields.io/badge/lisans-GPL%20v3-1F6F8B" alt="Lisans: GPL v3">
  <img src="https://img.shields.io/badge/internet-gerekmez-B8692E" alt="İnternet gerekmez">
  <img src="https://img.shields.io/badge/ba%C4%9F%C4%B1ml%C4%B1l%C4%B1k-yok-2F7D4E" alt="Bağımlılık yok">
  <img src="https://img.shields.io/badge/kurulum-tek%20HTML%20dosyas%C4%B1-2D4868" alt="Kurulum: tek HTML dosyası">
</p>

<p align="center">
  <img src="docs/tanitim.png" width="860" alt="Kozalak: kendi verilerinizle sıfırdan dil modeli eğitin">
</p>

---

Kozalak, bir klasördeki metin dosyalarından **GPT tipi bir dil modelini sıfırdan eğiten** ve ardından bu modelle sohbet etmenizi sağlayan bir masaüstü tarzı web uygulamasıdır. Hazır bir yapay zeka modeli indirmez, hiçbir sunucuya bağlanmaz. Tokenizer, Transformer, geri yayılım ve optimizasyon dahil her şey saf JavaScript ile yazılmıştır ve tamamen tarayıcınızda çalışır.

Adı, içinde tohum taşıyan kozalaktan gelir: verdiğiniz veri tohumdur, Kozalak ondan kendi modelinizi büyütür.

## Özellikler

- **Sıfırdan eğitim.** Model rastgele ağırlıklarla başlar ve yalnızca sizin verinizden öğrenir. Başkasının modeli kullanılmaz.
- **Tamamen çevrim dışı.** Verileriniz bilgisayarınızdan çıkmaz; eğitim ve sohbet tarayıcı içinde yapılır.
- **Tek dosya.** `Kozalak.html` dosyasını açmanız yeterli. Kurulum, Python, Node.js veya ekran kartı gerekmez.
- **Çok çekirdekli eğitim.** İşlemcinin tüm çekirdeklerini Web Worker'larla paralel kullanır.
- **Geniş dosya desteği.** `.txt`, `.md`, `.docx`, `.odt`, `.pptx`, `.pdf`, `.html`, `.rtf`, `.csv`, `.json` ve `.jsonl` dosyalarını okur.
- **Akıllı cevaplama.** Soru-cevap verisini ve belgelerinizi arar; emin değilse bunu söyler, uydurmaz.
- **Taşınabilir modeller.** Eğittiğiniz modeli tek bir `.kzm` dosyası olarak dışa aktarıp başka bir bilgisayarda içe aktarabilir, eğitime kaldığı yerden devam edebilirsiniz.
- **Açık ve koyu tema.** Göz yormayan yumuşak renkler; tema ilk açılışta sistem ayarınızı izler, başlık çubuğundaki düğmeyle değiştirilebilir ve seçiminiz hatırlanır.

## Ekran görüntüleri

| Başlangıç | Model oluşturma |
|:---:|:---:|
| <img src="docs/ekran-goruntuleri/baslangic.png" alt="Başlangıç ekranı"> | <img src="docs/ekran-goruntuleri/model-olustur.png" alt="Model oluşturma ekranı"> |
| **Eğitim** | **Model kitaplığı** |
| <img src="docs/ekran-goruntuleri/egitim.png" alt="Eğitim ekranı ve kayıp grafiği"> | <img src="docs/ekran-goruntuleri/kitaplik.png" alt="Model kitaplığı"> |

<p align="center"><b>Sohbet</b><br><img src="docs/ekran-goruntuleri/sohbet.png" width="860" alt="Sohbet ekranı"></p>

### Koyu tema

| Başlangıç | Sohbet |
|:---:|:---:|
| <img src="docs/ekran-goruntuleri/baslangic-koyu.png" alt="Koyu temada başlangıç ekranı"> | <img src="docs/ekran-goruntuleri/sohbet-koyu.png" alt="Koyu temada sohbet ekranı"> |
| **Model oluşturma** | **Model kitaplığı** |
| <img src="docs/ekran-goruntuleri/model-olustur-koyu.png" alt="Koyu temada model oluşturma ekranı"> | <img src="docs/ekran-goruntuleri/kitaplik-koyu.png" alt="Koyu temada model kitaplığı"> |

## Hızlı başlangıç

1. Bu depoyu indirin (**Code → Download ZIP**) veya klonlayın:
   ```bash
   git clone https://github.com/Oktobus/kozalak.git
   ```
2. `Kozalak.html` dosyasını güncel bir tarayıcıda (Firefox, Chrome, Edge) açın.
3. **Model Oluştur** sekmesinde bir klasör seçin. Denemek için `ornek-egitim-verileri/gundelik-sohbet` klasörünü kullanabilirsiniz.
4. Model boyutunu ve süreyi seçip **Eğitimi Başlat** düğmesine basın. Bittiğinde **Sohbet** sekmesinden modelinizle konuşun.

> Tarayıcınız dosyadan açılan sayfalarda modelleri kaydetmiyorsa, uygulamayı yerel bir adresten açın. Linux ve macOS'ta `./baslat.sh`, diğer sistemlerde proje klasöründe `python3 -m http.server 8777` komutunu çalıştırıp `http://127.0.0.1:8777/Kozalak.html` adresine gidin. Bu sunucu yalnızca sizin bilgisayarınızda çalışır.

## Örnek eğitim verileri

`ornek-egitim-verileri/` klasöründe hemen kullanılabilecek üç veri seti vardır:

| Klasör | İçerik | Soru-cevap |
|---|---|---:|
| [`gundelik-sohbet`](ornek-egitim-verileri/gundelik-sohbet) | Selamlaşma, hal hatır, duygular, günlük yaşam, öneriler, bilmeceler | 339 |
| [`yazilim-ve-kodlama`](ornek-egitim-verileri/yazilim-ve-kodlama) | HTML ve CSS ağırlıklı; JavaScript, PHP, SQL, Git ve rehber belgeler | 1.264 |
| [`firin-isletmesi`](ornek-egitim-verileri/firin-isletmesi) | Hayali bir fırının SSS, ürün listesi (CSV) ve tanıtım metni | 26 |

## Eğitim verisi nasıl hazırlanır?

En iyi sonucu soru-cevap biçimindeki veriler verir:

```text
Soru: Mağaza kaçta açılıyor?
Cevap: Hafta içi her gün 09:00'da açılıyor.

Soru: Kargo ücreti ne kadar?
Cevap: 500 TL üzeri siparişlerde kargo ücretsizdir.
```

`Kullanıcı: / Asistan:` ve `S: / C:` biçimleri de tanınır. Diğer seçenekler:

- **JSON / JSONL:** `{"soru": "...", "cevap": "..."}`, `{"instruction": "...", "output": "..."}` veya `messages` dizisi
- **CSV:** `soru,cevap` sütunları; başka sütunlar varsa her satır "başlık: değer" cümlelerine çevrilir
- **Belgeler:** Model düz metinlerden dil öğrenir, sohbette de bu belgelerde arama yapar

Birkaç sayfa metin veya 50'den fazla soru-cevap ile başlayabilirsiniz. Veri ne kadar çok ve temizse sonuç o kadar iyi olur.

## Model boyutları

| Boyut | Parametre | Katman | Bağlam | Önerilen eğitim süresi |
|---|---:|---:|---:|---|
| Hızlı | ~1 milyon | 4 | 128 token | birkaç dakika |
| Dengeli | ~2,6 milyon | 5 | 192 token | 30 dakika ve üzeri |
| Güçlü | ~5,2 milyon | 6 | 256 token | 2 saat ve üzeri |

Parametre sayısı, verinize göre otomatik belirlenen sözlük boyutuyla biraz değişir.

## Nasıl çalışır?

```mermaid
flowchart LR
    A[Klasör seçimi] --> B[Dosya okuyucu<br>txt, docx, pdf, csv...]
    B --> C[BPE tokenizer<br>kendi sözlüğünü kurar]
    C --> D[Transformer eğitimi<br>çok çekirdekli]
    D --> E[(Model<br>IndexedDB / .kzm)]
    E --> F[Sohbet]
    B --> G[Arama dizini<br>TF-IDF]
    G --> F
```

1. **Okuma:** Dosyalar tarayıcıda okunur. Soru-cevap çiftleri ve belgeler ayrılır.
2. **Tokenizer:** Bayt düzeyinde BPE ile verideki en sık harf gruplarından bir sözlük kurulur. GPT ve Llama da aynı yöntemi kullanır.
3. **Model:** Yalnızca kod çözücüden (decoder-only) oluşan bir Transformer. Dikkat katmanları, ileri ve geri yayılım elle yazılmıştır.
4. **Eğitim:** Model metindeki bir sonraki parçayı tahmin etmeyi öğrenir. AdamW, gradyan kırpma, ısınma ve kosinüs öğrenme oranı kullanılır. Her çekirdek verinin bir kısmını işler, gradyanlar birleştirilir.
5. **Sohbet:** Önce soru-cevap verisinde ve belgelerde arama yapılır (RAG). Güvenilir bir eşleşme yoksa model cevabı kelime kelime üretir ve bunu "düşük güven" olarak işaretler.

## `.kzm` model dosyası

Kozalak'a özel, basit bir ikili biçimdir: `KZM1` imzası, JSON başlık (model ayarları, sözlük, soru-cevap listesi, belge parçaları) ve ardından 4 bayta hizalanmış ham diziler (ağırlıklar ve token dizileri). Dosya, modeli başka bir bilgisayarda hem sohbet için hem de eğitime devam etmek için kullanmaya yeter. Önceki sürümlerin ürettiği `.yzm` dosyaları da içe aktarılabilir.

## Proje yapısı

```text
Kozalak.html              Kullanıma hazır uygulama (build.py ile üretilir)
src/
  index.html              Arayüz iskeleti ve ikon seti
  style.css               Tema
  app.js                  Ekranlar, dosya okuma, arama, sohbet
  engine.js               Tokenizer, Transformer, eğitim ve üretim motoru
assets/                   Logo ve logoyu hazırlayan betik
docs/                     README ekran görüntüleri ve tanıtım görseli
ornek-egitim-verileri/    Hazır örnek veri setleri
veri-uretici/             Örnek veri setlerini üreten betikler
test/test.html            Gradyan kontrolü, ezber testi ve hız ölçümü
build.py                  src/ ve assets/ içeriğini tek HTML dosyasında birleştirir
baslat.sh                 Uygulamayı yerel bir adresten açar
```

## Geliştirme

```bash
python3 build.py              # src/ değişikliklerinden sonra Kozalak.html'i yeniden üretir
python3 veri-uretici/uret.py         # yazılım veri setini yeniden üretir
python3 veri-uretici/sohbet_uret.py  # gündelik sohbet veri setini yeniden üretir
```

Motorun doğruluğunu kontrol etmek için proje klasöründe yerel bir sunucu başlatıp `test/test.html` sayfasını açın. Sayfa gradyanları sayısal türevle karşılaştırır, küçük bir metni ezberletir ve işlemci hızını ölçer.

## Sınırlamalar

- Modeller birkaç milyon parametrelidir; büyük ticari sohbet modellerinin yerini tutmaz. Cevap kalitesi büyük ölçüde verinin kalitesine, miktarına ve eğitim süresine bağlıdır.
- Eğitim işlemcide yapılır; ekran kartı kullanılmaz.
- PDF desteği temel düzeydedir. Taranmış veya karmaşık PDF'ler için metni `.txt` olarak kaydetmeniz önerilir.
- Modeller tarayıcının yerel deposunda saklanır. Tarayıcı verilerini silmeden önce modellerinizi `.kzm` olarak dışa aktarın.

## Lisans

Kozalak, [GNU Genel Kamu Lisansı sürüm 3 (GPL v3)](LICENSE) ile dağıtılan özgür bir yazılımdır.

**Serbestçe yapabilecekleriniz:** Kozalak'ı kişisel veya ticari amaçla kullanabilir, kopyalayabilir, değiştirebilir ve dağıtabilirsiniz.

**Zorunlu olanlar:** Kozalak'ı veya değiştirilmiş bir sürümünü başkalarıyla paylaştığınızda ya da bir web sitesinde yayımladığınızda:

- Orijinal telif bildirimini (`© 2026 Oktobus`) ve uygulamadaki lisans bildirimini korumalı, projeye atıf yapmalısınız.
- Yaptığınız değişikliklerin kaynak kodunu da aynı GPL v3 lisansıyla açık kaynak olarak paylaşmalısınız.
- Değişiklik yaptığınızı ve ne zaman yaptığınızı belirtmelisiniz.

Önerilen atıf: `Bu proje Kozalak (https://github.com/Oktobus/kozalak) tabanlıdır.`
