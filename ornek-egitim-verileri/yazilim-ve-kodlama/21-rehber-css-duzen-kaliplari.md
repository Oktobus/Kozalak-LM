# Rehber: Sık Kullanılan CSS Düzen Kalıpları

Web sayfalarının büyük çoğunluğu birkaç temel düzen kalıbından oluşur. Bu rehberde her kalıp için kısa bir HTML yapısı ve onu oluşturan CSS kodu açıklanır.

## 1. Her şeyi ortalamak

Bir elemanı hem yatay hem dikey ortalamanın en kısa yolu grid ve place-items kullanmaktır. Kapsayıcının yüksekliği olmalıdır; aksi halde dikey ortalama fark edilmez.

```css
.ortala {
  display: grid;
  place-items: center;
  min-height: 100vh;
}
```

Flexbox ile aynı sonuç şöyle elde edilir:

```css
.ortala {
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}
```

## 2. Kenar çubuklu düzen (sidebar)

Solda sabit genişlikte bir kenar çubuğu, sağda esneyen bir içerik alanı. Grid ile iki sütun tanımlanır: ilk sütun 260px, ikinci sütun kalan alanın tamamı. Mobilde tek sütuna düşer.

```html
<div class="duzen">
  <aside class="kenar">Menü</aside>
  <main class="icerik">İçerik</main>
</div>
```

```css
.duzen {
  display: grid;
  grid-template-columns: 260px 1fr;
  gap: 24px;
}
@media (max-width: 800px) {
  .duzen { grid-template-columns: 1fr; }
}
```

## 3. Kutsal kase düzeni (header, iki kenar, içerik, footer)

Klasik "holy grail" düzeni grid-template-areas ile okunaklı biçimde yazılır. Alan adları sayesinde düzen kodun içinde adeta çizilir.

```css
.sayfa {
  display: grid;
  min-height: 100vh;
  grid-template-columns: 220px 1fr 220px;
  grid-template-rows: auto 1fr auto;
  grid-template-areas:
    "ust ust ust"
    "sol orta sag"
    "alt alt alt";
}
.sayfa > header { grid-area: ust; }
.sayfa > nav { grid-area: sol; }
.sayfa > main { grid-area: orta; }
.sayfa > aside { grid-area: sag; }
.sayfa > footer { grid-area: alt; }

@media (max-width: 900px) {
  .sayfa {
    grid-template-columns: 1fr;
    grid-template-areas: "ust" "sol" "orta" "sag" "alt";
  }
}
```

## 4. Yapışkan alt bilgi (sticky footer)

İçerik az olduğunda footer'ın ekranın ortasında kalması istenmez. body'yi üç satırlı bir grid yapmak, ortadaki main elemanının boş alanı doldurmasını sağlar.

```css
body {
  min-height: 100vh;
  display: grid;
  grid-template-rows: auto 1fr auto;
}
```

## 5. Duyarlı kart ızgarası

Kart listelerinde sütun sayısını ekran genişliğine bırakmak için auto-fit ve minmax birlikte kullanılır. Her kart en az 240px olur; sığabildiği kadar sütun oluşur.

```css
.izgara {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(240px, 1fr));
  gap: 20px;
}
```

Eğer bir kartın taşma yapmaması gerekiyorsa minmax(min(240px, 100%), 1fr) yazılır; böylece 240px'ten dar ekranlarda da kart ekrana sığar.

## 6. Medya nesnesi (resim ve yanında metin)

Yorumlar, bildirimler ve kullanıcı listelerinde solda küçük bir resim, sağda metin bulunur. Flexbox ile resim küçülmez, metin kalan alanı kaplar.

```html
<div class="medya">
  <img src="avatar.jpg" alt="Ayşe Yılmaz" class="medya__resim">
  <div class="medya__govde">
    <strong>Ayşe Yılmaz</strong>
    <p>Harika bir yazı olmuş, teşekkürler!</p>
  </div>
</div>
```

```css
.medya { display: flex; gap: 14px; align-items: flex-start; }
.medya__resim { width: 48px; height: 48px; border-radius: 50%; object-fit: cover; flex-shrink: 0; }
.medya__govde { flex: 1; min-width: 0; }
```

min-width: 0, flex öğesinin içindeki uzun kelimelerin veya bağlantıların kutuyu taşırmasını engeller.

## 7. Eşit yükseklikte kartlar ve alta yaslı buton

Kartların içerik uzunlukları farklı olduğunda butonların aynı hizada durması için kart dikey bir flex kapsayıcı yapılır ve butona margin-top: auto verilir.

```css
.kart { display: flex; flex-direction: column; }
.kart__govde { flex: 1; display: flex; flex-direction: column; }
.kart__govde .btn { margin-top: auto; }
```

## 8. Tam ekran arka planlı bölüm

Resmin üzerine okunabilir metin koymak için resim arka plana konur ve üzerine yarı saydam bir gradyan katmanı eklenir.

```css
.kapak {
  min-height: 70vh;
  display: grid;
  place-items: center;
  color: #fff;
  text-align: center;
  background:
    linear-gradient(rgba(0, 0, 0, 0.55), rgba(0, 0, 0, 0.55)),
    url("img/kapak.jpg") center / cover no-repeat;
}
```

## 9. Galeri ve büyük öğeler

Grid ile bazı resimleri iki sütun veya iki satır kaplayacak şekilde büyütmek mümkündür. grid-auto-flow: dense boşlukları doldurur.

```css
.galeri {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  grid-auto-rows: 180px;
  grid-auto-flow: dense;
  gap: 10px;
}
.galeri img { width: 100%; height: 100%; object-fit: cover; border-radius: 10px; }
.galeri .genis { grid-column: span 2; }
.galeri .uzun { grid-row: span 2; }
```

## 10. Yatay kaydırılan liste

Mobilde kartların yan yana kaydırılması için flex, overflow-x ve scroll-snap birlikte kullanılır. Kaydırma bırakılınca kartlar hizaya oturur.

```css
.kaydirma {
  display: flex;
  gap: 16px;
  overflow-x: auto;
  scroll-snap-type: x mandatory;
  padding-bottom: 8px;
}
.kaydirma > * {
  flex: 0 0 80%;
  scroll-snap-align: start;
}
@media (min-width: 768px) {
  .kaydirma > * { flex-basis: 30%; }
}
```

## 11. Sabit oranlı video veya harita

aspect-ratio ile iframe ve videolar her ekranda doğru oranda kalır.

```css
.video-kutu iframe {
  width: 100%;
  aspect-ratio: 16 / 9;
  border: 0;
  border-radius: 12px;
}
```

## 12. Rozet ve köşe etiketi

Bir kartın köşesine "Yeni" veya "İndirim" etiketi yerleştirmek için kart relative, etiket absolute konumlandırılır.

```css
.urun { position: relative; }
.urun__etiket {
  position: absolute;
  top: 12px;
  left: 12px;
  background: #dc2626;
  color: #fff;
  font-size: 0.75rem;
  font-weight: 700;
  padding: 4px 10px;
  border-radius: 999px;
}
```

## 13. Bildirim kutusu (toast)

Ekranın sağ altında beliren bildirimler position fixed ile sabitlenir ve animasyonla içeri kayar.

```css
.toast {
  position: fixed;
  right: 20px;
  bottom: 20px;
  background: #111827;
  color: #fff;
  padding: 14px 18px;
  border-radius: 10px;
  box-shadow: 0 10px 30px rgba(0, 0, 0, 0.25);
  animation: icerKay 0.3s ease-out;
}
@keyframes icerKay {
  from { transform: translateY(20px); opacity: 0; }
  to { transform: translateY(0); opacity: 1; }
}
```

## 14. Akordiyon (SSS) bölümü

JavaScript gerektirmeyen details ve summary etiketleri CSS ile güzelleştirilir.

```css
details {
  border: 1px solid #e5e7eb;
  border-radius: 10px;
  padding: 14px 18px;
  margin-bottom: 10px;
}
summary { cursor: pointer; font-weight: 600; list-style: none; }
summary::after { content: "+"; float: right; font-size: 1.2rem; }
details[open] summary::after { content: "−"; }
details[open] summary { margin-bottom: 8px; }
```

## 15. Adım göstergesi (stepper)

Sipariş veya kayıt adımlarını gösteren yatay gösterge, flex ve sözde elemanlarla çizilir.

```css
.adimlar { display: flex; list-style: none; padding: 0; counter-reset: adim; }
.adimlar li {
  flex: 1;
  position: relative;
  text-align: center;
  counter-increment: adim;
  color: #9ca3af;
}
.adimlar li::before {
  content: counter(adim);
  display: grid;
  place-items: center;
  width: 32px;
  height: 32px;
  margin: 0 auto 6px;
  border-radius: 50%;
  background: #e5e7eb;
}
.adimlar li.tamam { color: #4f46e5; }
.adimlar li.tamam::before { background: #4f46e5; color: #fff; }
```

## Özet

Tek boyutlu dizilimler için Flexbox, iki boyutlu düzenler için Grid kullanılır. Ortalamada place-items, duyarlı ızgaralarda auto-fit ve minmax, alt bilgi için üç satırlı grid, eşit kartlar için margin-top: auto, üst üste bindirmede relative ve absolute ikilisi en çok başvurulan tekniklerdir. Bu kalıpları ezberlemek yerine her birini küçük bir sayfada deneyerek öğrenmek kalıcı olur.
