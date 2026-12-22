# Değişiklik günlüğü

Bu dosyada Kozalak'ın sürümleri ve her sürümdeki değişiklikler yer alır. Sürüm numaraları [anlamsal sürümleme](https://semver.org/lang/tr/) kuralına uyar (`ANA.ALT.YAMA`):

- **ANA:** Eski `.kzm` dosyalarını veya kayıtlı modelleri kullanılamaz hale getiren değişiklikler.
- **ALT:** Geriye uyumlu yeni özellikler.
- **YAMA:** Yalnızca hata düzeltmeleri.

Sürüm numarası depodaki `SURUM` dosyasında tutulur; `build.py` bu numarayı uygulamaya yazar. `.kzm` dosya biçiminin kendi sürüm numarası (şu an 1) uygulama sürümünden ayrıdır.

## [1.2.0] - 2026-12-22

### Eklenenler
- **Kozalak MR:** Modelin içini 3B olarak gösteren görüntüleyici (`src/mr.html`). Token haritası, katman katman tahminler, dikkat kafaları, deneyler (kafa kapatma, kelime aşılama, kelime yasaklama) ve token ayrıntıları.
- Model kitaplığında "MR'da Aç", eğitim ekranında "MR'da İzle", eğitim bitince "MR'da Aç" düğmeleri.
- Eğitim sırasında MR yaklaşık 30 saniyede bir yeni ağırlıklarla yenilenir.
- Durum çubuğunda ve başlangıç ekranında sürüm numarası; dışa aktarılan `.kzm` dosyasının başlığında dosyayı yazan sürüm (`app`).

## [1.1.0] - 2026-12-20

### Eklenenler
- Ekran kartında (WebGPU) ve hibrit (işlemci ve ekran kartı aynı anda) eğitim.
- Çekirdek sayısı ve ekran kartı gücü ayarı; kaynak ve ayarlar eğitim sırasında değiştirilebilir.
- Hibrit modda işi işlemci ve ekran kartı arasında bölen dengeleyici.
- Cevap odaklı eğitim seçeneği ve soru-cevap / belge oranı ayarı.
- Model günlüğü: eğitim oturumları, büyüme halkaları ve örnek çıktıların geçmişi.
- `test/gpu-test.html`: ekran kartı ile işlemci sonuçlarının karşılaştırması.

## [1.0.0] - 2026-12-18

İlk yayımlanan sürüm.

- Klasör veya dosyalardan sıfırdan GPT tipi model eğitimi, üç model boyutu.
- Sohbet ekranı ve "Akıllı" cevap modu.
- Model kitaplığı; `.kzm` dosyası olarak dışa ve içe aktarma, eğitime devam etme.
- Açık ve koyu tema, örnek eğitim verileri, GPL-3.0-or-later lisansı.

[1.2.0]: https://github.com/Oktobus/Kozalak-LM/compare/v1.1.0...v1.2.0
[1.1.0]: https://github.com/Oktobus/Kozalak-LM/compare/v1.0.0...v1.1.0
[1.0.0]: https://github.com/Oktobus/Kozalak-LM/releases/tag/v1.0.0
