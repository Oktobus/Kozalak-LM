<p align="center">
  <img src="assets/kozalak-logo.webp" width="128" alt="Kozalak logosu">
</p>

<h1 align="center">Kozalak</h1>

<p align="center">
  Kendi metin verilerinizle tarayıcıda sıfırdan küçük bir dil modeli eğiten ve bu modelle sohbet etmenizi sağlayan, çevrim dışı çalışan bir uygulama.
</p>

<p align="center">
  <a href="https://github.com/Oktobus/Kozalak-LM/releases"><img src="https://img.shields.io/github/v/tag/Oktobus/Kozalak-LM?label=s%C3%BCr%C3%BCm&color=2A7591" alt="Sürüm"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/lisans-GPL--3.0--or--later-2A7591" alt="Lisans: GPL-3.0-or-later"></a>
</p>

<p align="center">
  <img src="docs/tanitim.png" width="860" alt="Kozalak sohbet ekranı">
</p>

## Genel bakış

Kozalak, seçtiğiniz bir klasördeki metin dosyalarını okur, bu metinlerden GPT tipi (yalnızca kod çözücülü) bir Transformer modelini rastgele ağırlıklardan başlayarak eğitir ve eğitilen modelle sohbet etmenizi sağlar.

- Hazır eğitilmiş bir model kullanmaz veya indirmez.
- Çalışırken hiçbir sunucuya istek göndermez; veriler bilgisayardan çıkmaz.
- Tokenizer, Transformer, geri yayılım ve optimizasyon harici kütüphane kullanılmadan JavaScript ile yazılmıştır.
- Uygulamanın tamamı tek bir dosyadadır: `Kozalak.html`.

Modeller yaklaşık 0,9 ile 6,3 milyon parametre arasındadır. Bu boyuttaki bir model genel amaçlı bir sohbet modeli değildir; verdiğiniz verinin konusu ve dili dışında anlamlı cevap vermesi beklenmemelidir.

## Özellikler

- **Eğitim:** Klasör veya dosya seçerek model oluşturma; üç model boyutu; eğitim süresi seçimi; canlı kayıp grafiği ve ara örnek çıktılar.
- **Hesaplama kaynakları:** Eğitim işlemcide, ekran kartında (WebGPU) veya ikisinde birden (hibrit) yapılabilir. Çekirdek sayısı ve ekran kartı gücü (%10–100) ayarlanabilir. Kaynak seçimi ve bu ayarlar eğitim sırasında da değiştirilebilir; eğitim kesilmeden sürer.
- **Hibrit dengeleme:** Hibrit modda ekran kartının her adımda işlediği yığın sayısı, işlemci çekirdekleriyle aynı anda bitecek şekilde ölçülerek ayarlanır. Eğitim ekranında her kaynağın hızı ve toplam işteki payı gösterilir.
- **Cevap odaklı eğitim:** İsteğe bağlı olarak soru-cevap verisinde kayıp ağırlıklı olarak cevap tokenlarından hesaplanır (soru ve bağlam %10 ağırlıkla). Soru-cevap ile belge örneklerinin oranı ayarlanabilir.
- **Model günlüğü:** Her eğitim oturumu (tarih, süre, adım, kayıp değişimi, kullanılan kaynak) kaydedilir ve "büyüme halkaları" olarak gösterilir. Eğitim boyunca üretilen örnek çıktılar adım ve kayıp bilgisiyle saklanır.
- **Kozalak MR:** Bir modelin içini 3B olarak gösteren görüntüleyici. Model kitaplığında "MR'da Aç", eğitim ekranında "MR'da İzle" düğmesiyle açılır. Ayrıntılar [aşağıda](#kozalak-mr).
- **Dosya okuma:** `.txt`, `.md`, `.html`, `.xml`, `.rtf`, `.csv`, `.tsv`, `.json`, `.jsonl`, `.docx`, `.odt`, `.odp`, `.pptx` ve metin içeren `.pdf` dosyaları.
- **Sohbet:** Soru-cevap verisinde ve belgelerde arama yapan, gerektiğinde modelin kendi ürettiği cevaba geçen bir cevap modu. Her cevapta kaynağı ve eşleşme türü gösterilir.
- **Model kitaplığı:** Modeller tarayıcıda saklanır; `.kzm` dosyası olarak dışa ve içe aktarılabilir, eğitimine daha sonra devam edilebilir.
- **Tema:** Açık ve koyu tema. İlk açılışta sistem ayarı kullanılır; seçim tarayıcıda saklanır.

## Ekran görüntüleri

| Başlangıç | Model oluşturma |
|:---:|:---:|
| <img src="docs/ekran-goruntuleri/baslangic.png" alt="Başlangıç ekranı"> | <img src="docs/ekran-goruntuleri/model-olustur.png" alt="Model oluşturma ekranı"> |
| **Eğitim** | **Model kitaplığı** |
| <img src="docs/ekran-goruntuleri/egitim.png" alt="Eğitim ekranı ve kayıp grafiği"> | <img src="docs/ekran-goruntuleri/kitaplik.png" alt="Model kitaplığı"> |
| **Kozalak MR** | **Kozalak MR, eğitim sırasında** |
| <img src="docs/ekran-goruntuleri/mr.png" alt="Kozalak MR: tokenlerin 3B yerleşimi ve katman katman tahminler"> | <img src="docs/ekran-goruntuleri/mr-egitim.png" alt="Eğitim sürerken Kozalak MR"> |

<p align="center"><b>Sohbet</b><br><img src="docs/ekran-goruntuleri/sohbet.png" width="860" alt="Sohbet ekranı"></p>

<details>
<summary><b>Koyu tema</b></summary>

| Başlangıç | Sohbet |
|:---:|:---:|
| <img src="docs/ekran-goruntuleri/baslangic-koyu.png" alt="Koyu temada başlangıç ekranı"> | <img src="docs/ekran-goruntuleri/sohbet-koyu.png" alt="Koyu temada sohbet ekranı"> |
| **Model oluşturma** | **Model kitaplığı** |
| <img src="docs/ekran-goruntuleri/model-olustur-koyu.png" alt="Koyu temada model oluşturma ekranı"> | <img src="docs/ekran-goruntuleri/kitaplik-koyu.png" alt="Koyu temada model kitaplığı"> |

</details>

Ekran görüntülerindeki modeller `ornek-egitim-verileri/` klasöründeki verilerle "Hızlı" boyutta eğitilmiştir: eğitim, model kitaplığı ve MR görüntülerinde hibrit modda 2 ve 4 dakika, diğerlerinde işlemcide 1 ve 4 dakika.

## Kullanım

1. Depoyu indirin (**Code → Download ZIP**) veya klonlayın:
   ```bash
   git clone https://github.com/Oktobus/Kozalak-LM.git
   ```
2. `Kozalak.html` dosyasını bir tarayıcıda açın. Uygulama Firefox ve Chromium tabanlı tarayıcılarda denenmiştir.
3. **Model Oluştur** sekmesinde bir klasör seçin. Denemek için `ornek-egitim-verileri/gundelik-sohbet` klasörünü kullanabilirsiniz.
4. Model boyutunu ve eğitim süresini seçip eğitimi başlatın. Eğitim bitince **Sohbet** sekmesinden modeli kullanabilirsiniz.

Tarayıcınız dosyadan açılan sayfalarda verileri saklamıyorsa uygulamayı yerel bir adresten açın. Linux'ta `./baslat.sh` betiği bunu yapar; diğer sistemlerde proje klasöründe şu komutu çalıştırıp `http://127.0.0.1:8777/Kozalak.html` adresini açın:

```bash
python3 -m http.server 8777 --bind 127.0.0.1
```

## Kozalak MR

Kozalak MR, seçilen modelin bir cevabı nasıl ürettiğini adım adım gösterir. Ayrı bir sekmede değil, uygulamanın üzerinde tam ekran açılır; "← Kozalak'a dön" düğmesi veya Esc tuşu ile kapanır.

- **3B token haritası:** Her token, gömme vektörü benzer olan tokenler yakın düşecek biçimde 3 boyuta yerleştirilir (k en yakın komşu ve UMAP benzeri bir yerleşim). Yıldız veya kelime görünümü seçilebilir; yazı boyu tokenin eğitim verisinde ne kadar sık geçtiğini gösterir.
- **Düşünce:** Sorulan sorunun cevabı token token oynatılır. Her token için her katmanın en olası gördüğü tokenler (logit lens), sıradaki token adayları ve dikkat bağlantıları gösterilir. Bir aday seçilerek cevabın o tokenden devam etmesi sağlanabilir.
- **Deney:** Dikkat kafaları tek tek kapatılabilir, bir kelimenin yönü modelin iç durumuna eklenebilir veya bazı kelimeler yasaklanabilir; cevabın değişmeden önceki ve sonraki hali karşılaştırılır.
- **Token:** Bir tokene tıklandığında veya token arandığında; eğitim verisinde kaç kez geçtiği, birleştirildiği BPE parçaları, gömme vektörüne göre en benzer tokenler, yalnızca bu tokeni görünce modelin tahmini, veride ardından gelen tokenler ve geçtiği yerlerden örnekler gösterilir.
- **Eğitim sırasında:** "MR'da İzle" ile açıldığında model yaklaşık 30 saniyede bir yeni ağırlıklarla yenilenir; o anki adım ve kayıp üst kısımda yazar. Yerleşim önceki konumlardan devam eder. Cevap oynatılırken gelen güncelleme, cevap bitince uygulanır. "Canlı güncelle" kutusu ile güncelleme durdurulabilir.

MR'da gösterilen cevap her zaman modelin kendi ürettiği cevaptır; sohbetteki "Akıllı" mod önce kayıtlı cevaplarda arama yaptığı için iki cevap farklı olabilir. MR, WebGL2 gerektirir. `src/mr.html` tek başına açıldığında bir `.kzm` dosyası yüklenerek de kullanılabilir.

## Örnek eğitim verileri

| Klasör | İçerik | Soru-cevap | Karakter |
|---|---|---:|---:|
| [`gundelik-sohbet`](ornek-egitim-verileri/gundelik-sohbet) | Selamlaşma, hal hatır, duygular, günlük yaşam, öneriler, bilmeceler | 339 | 46.117 |
| [`yazilim-ve-kodlama`](ornek-egitim-verileri/yazilim-ve-kodlama) | Ağırlıklı olarak HTML ve CSS; ayrıca JavaScript, PHP ve genel yazılım konuları, üç rehber belge | 1.264 | 328.972 |
| [`firin-isletmesi`](ornek-egitim-verileri/firin-isletmesi) | Kurgusal bir fırın için SSS, ürün listesi (CSV) ve tanıtım metni | 26 | 4.054 |

Bu veriler `veri-uretici/` klasöründeki betiklerle üretilmiştir.

## Eğitim verisi biçimleri

Soru-cevap biçimindeki metinler ayrı olarak tanınır:

```text
Soru: Mağaza kaçta açılıyor?
Cevap: Hafta içi her gün 09:00'da açılıyor.

Soru: Kargo ücreti ne kadar?
Cevap: 500 TL üzeri siparişlerde kargo ücretsizdir.
```

- **Metin:** `Soru:/Cevap:`, `S:/C:`, `Kullanıcı:/Asistan:`, `Q:/A:` gibi satır önekleri.
- **JSON / JSONL:** `soru`/`cevap`, `question`/`answer`, `instruction`/`output`, `prompt`/`response` gibi alan çiftleri veya `messages` dizisi.
- **CSV / TSV:** Soru ve cevap sütunları (`soru`, `cevap`, `question`, `answer` vb.). Bu sütunlar yoksa her satır "sütun adı: değer" biçiminde metne çevrilir.
- **Diğer metinler:** Model bu metinlerden dili öğrenir; sohbet sırasında bu metinlerde arama yapılır.

Veri 5.000 karakterden azsa uygulama uyarı gösterir.

## Model boyutları

| Boyut | Parametre | Katman | Gömme boyutu | Bağlam |
|---|---:|---:|---:|---:|
| Hızlı | 0,86 – 1,19 milyon | 4 | 128 | 128 token |
| Dengeli | 2,34 – 3,05 milyon | 5 | 192 | 192 token |
| Güçlü | 4,91 – 6,34 milyon | 6 | 256 | 256 token |

Parametre sayısı, veri miktarına göre belirlenen sözlük boyutuna bağlıdır.

Eğitim süresi veriye ve donanıma göre değişir. Örnek olarak, 8 çekirdekli bir dizüstü işlemcide (AMD Ryzen 7 5700U) `gundelik-sohbet` verisiyle "Hızlı" model 4 dakikada 156–268 adım eğitildi ve kayıp 2,4 ile 1,0 arasına indi.

Aynı bilgisayarda, işlemcinin tümleşik ekran kartıyla (Firefox 162, WebGPU) `test/gpu-test.html` sayfasında ölçülen eğitim hızları:

| Boyut | Ekran kartı | Tek işlemci çekirdeği |
|---|---:|---:|
| Hızlı | ~10.300 token/sn | ~390 token/sn |
| Dengeli | ~5.100 token/sn | ~150 token/sn |
| Güçlü | ~2.600 token/sn | ~70 token/sn |

Aynı bilgisayarda "Hızlı" modelle yapılan bir eğitimde hibrit mod (4–6 çekirdek ve ekran kartı) saniyede yaklaşık 11.800–12.200 token, yalnızca ekran kartı yaklaşık 10.800 token işledi. Tümleşik ekran kartlarında işlemci ve ekran kartı güç ve bellek bant genişliğini paylaştığından hibrit modun kazancı donanıma göre değişir.

## Nasıl çalışır?

```mermaid
flowchart LR
    A[Dosya seçimi] --> B[Dosya okuma]
    B --> C[BPE tokenizer]
    C --> D[Transformer eğitimi]
    D --> E[(IndexedDB / .kzm)]
    E --> F[Sohbet]
    B --> G[TF-IDF arama dizini]
    G --> F
```

1. **Okuma:** Dosyalar tarayıcıda okunur; soru-cevap çiftleri ile düz metinler ayrılır.
2. **Tokenizer:** Bayt düzeyinde BPE ile veriden bir sözlük oluşturulur.
3. **Model:** Yalnızca kod çözücülü Transformer (çok başlı dikkat, LayerNorm, MLP). İleri ve geri yayılım elle yazılmıştır.
4. **Eğitim:** Sonraki token tahmini. AdamW (ağırlık bozunumu 0,1), gradyan normu kırpma, ısınma ve kosinüs öğrenme oranı. Her işlemci worker'ı ve ekran kartı ayrı veri yığınları işler; gradyanlar kayıp ağırlıklarına göre birleştirilir ve parametreler tek bir yerde güncellenir. Ekran kartı tarafı aynı ileri ve geri yayılımı WGSL hesaplama gölgelendiricileriyle yapar; sonuçları işlemci sürümüyle karşılaştıran bir test vardır.
5. **Sohbet:** Varsayılan "Akıllı" modda soru önce soru-cevap verisinde, sonra belge parçalarında TF-IDF ile aranır. Yeterince benzer bir soru varsa kayıtlı cevap, ilgili bir belge parçası varsa o parçadaki cümleler gösterilir. Eşleşme zayıfsa cevabı model üretir ve cevap "düşük güven" olarak işaretlenir. Hiç eşleşme yoksa bulunamadığı bildirilir. "Yalnızca verimde ara" ve "Yalnızca model üretsin" modları da vardır.

## `.kzm` dosya biçimi

`KZM1` imzası, 4 baytlık başlık uzunluğu, JSON başlık (model ayarları, BPE birleştirmeleri, soru-cevap listesi, belge parçaları) ve 4 bayta hizalanmış ikili diziler (ağırlıklar ve token dizileri). Dosya, modeli sohbet için yüklemeye ve eğitime devam etmeye yeterlidir. Önceki sürümün `.yzm` dosyaları da içe aktarılabilir.

## Proje yapısı

```text
Kozalak.html              Derlenmiş uygulama (build.py üretir)
src/
  index.html              Arayüz iskeleti ve ikonlar
  style.css               Açık ve koyu tema
  app.js                  Ekranlar, dosya okuma, arama, sohbet, eğitim döngüsü
  engine.js               Tokenizer, Transformer, geri yayılım (işlemci ve WebGPU), AdamW, üretim
  mr.html                 Kozalak MR 3B görüntüleyici (uygulamaya gömülür, tek başına da açılır)
assets/                   Logo dosyaları ve logoyu hazırlayan betik
docs/                     README görselleri
ornek-egitim-verileri/    Örnek veri setleri
veri-uretici/             Örnek veri setlerini üreten betikler
test/test.html            Gradyan kontrolü, ezberleme testi ve hız ölçümü
test/gpu-test.html        Ekran kartı ile işlemci sonuçlarının karşılaştırması ve hız ölçümü
build.py                  src/ ve assets/ içeriğini Kozalak.html'de birleştirir (Kozalak MR dahil)
SURUM                     Uygulamanın sürüm numarası (build.py okur)
CHANGELOG.md              Sürümler ve değişiklikler
baslat.sh                 Uygulamayı yerel bir adresten açar (Linux)
```

## Sürümler

Değişiklikler [CHANGELOG.md](CHANGELOG.md) dosyasında sürüm sürüm listelenir. Her sürüm depoda `v1.2.0` biçiminde bir etiketle işaretlenir; belirli bir sürümü [Releases](https://github.com/Oktobus/Kozalak-LM/releases) sayfasından veya etiketinden indirebilirsiniz. Uygulamanın sürümü durum çubuğunda ve başlangıç ekranında yazar.

## Geliştirme

`src/` altındaki dosyalar veya `SURUM` değiştirildikten sonra `Kozalak.html` yeniden üretilmelidir:

```bash
python3 build.py
```

Örnek veri setlerini yeniden üretmek için:

```bash
python3 veri-uretici/uret.py
```

```bash
python3 veri-uretici/sohbet_uret.py
```

`test/test.html` sayfası yerel bir sunucu üzerinden açıldığında gradyanları sayısal türevle karşılaştırır, küçük bir metni ezberletir ve işlem hızını ölçer.

`test/gpu-test.html` sayfası WebGPU destekleyen bir tarayıcıda yerel sunucu üzerinden açıldığında ekran kartının ürettiği kayıp ve gradyanları işlemci sürümüyle karşılaştırır ve "Hızlı" boyutta hızı ölçer. Farklı boyutlar için tarayıcı konsolunda `karsilastir(cfg, B, mikroYigin)` ve `hiz(cfg, B, tekrar)` işlevleri kullanılabilir.

## Sınırlamalar

- Modeller küçüktür; cevap kalitesi verinin miktarına, kalitesine ve eğitim süresine bağlıdır.
- Ekran kartıyla eğitim WebGPU gerektirir. WebGPU desteği tarayıcıya, sürüme ve işletim sistemine göre değişir; desteklenmeyen tarayıcılarda eğitim işlemcide yapılır. Linux'ta Firefox 162'de `about:config` sayfasındaki `dom.webgpu.enabled` ayarının açılması gerekti.
- Sohbet sırasında cevap üretimi işlemcide yapılır.
- Kozalak MR, WebGL2 gerektirir; donanım hızlandırması kapalı tarayıcılarda açılmaz. Eğitim sırasında MR açıkken hesaplama işlemciyi eğitimle paylaşır.
- Eğitime devam edilirken optimizer (AdamW) durumu sıfırdan başlar; bu nedenle devam eğitiminde öğrenme oranı yarıya indirilir ve kısa bir ısınma uygulanır.
- PDF okuma temel düzeydedir; taranmış veya şifreli PDF'lerden metin çıkarılamaz.
- `.xlsx` dosyaları okunmaz; CSV olarak kaydedilmeleri gerekir.
- Modeller tarayıcının yerel deposunda (IndexedDB) saklanır. Tarayıcı verileri silinirse modeller de silinir; yedek için `.kzm` olarak dışa aktarın.

## Lisans

Kozalak, [GNU Genel Kamu Lisansı sürüm 3 veya sonrası](LICENSE) (GPL-3.0-or-later) ile lisanslanmıştır. Telif hakkı © 2026 Oktobus.

Lisansın kısa özeti (bağlayıcı metin `LICENSE` dosyasıdır):

- Yazılım kişisel veya ticari amaçla kullanılabilir, kopyalanabilir, değiştirilebilir ve dağıtılabilir.
- Dağıtılan kopyalarda telif bildirimi ve uygulama içindeki lisans bildirimi korunmalıdır.
- Değiştirilmiş bir sürüm dağıtıldığında (bir web sitesinde yayımlamak dahil), değişikliklerin kaynak kodu aynı lisansla sunulmalı ve değişiklik yapıldığı tarihiyle belirtilmelidir.
