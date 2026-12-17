# Rehber: Sıfırdan Duyarlı Bir Tanıtım Sitesi

Bu rehberde HTML ve CSS ile, mobil uyumlu, tek sayfalık bir tanıtım (landing page) sitesi baştan sona kodlanır. Sayfada sabit bir menü, büyük bir giriş alanı (hero), hizmet kartları, fiyat tablosu, iletişim formu ve alt bilgi bulunur.

## Klasör yapısı

Proje klasörü şu şekilde düzenlenir: ana klasörde index.html, css klasöründe style.css, js klasöründe app.js ve img klasöründe resimler yer alır. Dosya ve klasör adlarında boşluk ve Türkçe karakter kullanılmaması önerilir.

## HTML iskeleti

Sayfanın HTML kodu semantik etiketlerle yazılır. header içinde logo ve menü, main içinde bölümler, en altta footer bulunur.

```html
<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Pixel Ajans | Web Tasarım ve Yazılım</title>
  <meta name="description" content="Pixel Ajans; kurumsal web sitesi, e-ticaret ve özel yazılım çözümleri sunar.">
  <link rel="stylesheet" href="css/style.css">
  <script src="js/app.js" defer></script>
</head>
<body>
  <header class="navbar">
    <div class="container navbar__ic">
      <a href="#" class="logo">Pixel<span>Ajans</span></a>
      <button class="menu-btn" aria-label="Menüyü aç" aria-expanded="false">☰</button>
      <nav class="menu">
        <ul>
          <li><a href="#hizmetler">Hizmetler</a></li>
          <li><a href="#fiyatlar">Fiyatlar</a></li>
          <li><a href="#iletisim" class="btn btn--kucuk">İletişim</a></li>
        </ul>
      </nav>
    </div>
  </header>

  <main>
    <section class="hero">
      <div class="container">
        <h1>Fikrinizi hızlı ve modern bir web sitesine dönüştürüyoruz</h1>
        <p>Kurumsal siteler, e-ticaret ve özel yazılımlar. Her cihazda kusursuz görünüm.</p>
        <a href="#iletisim" class="btn">Ücretsiz Teklif Al</a>
      </div>
    </section>

    <section id="hizmetler" class="bolum">
      <div class="container">
        <h2 class="bolum__baslik">Hizmetlerimiz</h2>
        <div class="kartlar">
          <article class="kart">
            <div class="kart__ikon">🎨</div>
            <h3>Web Tasarım</h3>
            <p>Markanıza özel, mobil uyumlu ve hızlı web siteleri tasarlıyoruz.</p>
          </article>
          <article class="kart">
            <div class="kart__ikon">🛒</div>
            <h3>E-Ticaret</h3>
            <p>Güvenli ödeme altyapısıyla satışa hazır online mağazalar kuruyoruz.</p>
          </article>
          <article class="kart">
            <div class="kart__ikon">⚙️</div>
            <h3>Özel Yazılım</h3>
            <p>PHP ve JavaScript ile işinize özel paneller ve uygulamalar geliştiriyoruz.</p>
          </article>
        </div>
      </div>
    </section>

    <section id="fiyatlar" class="bolum bolum--gri">
      <div class="container">
        <h2 class="bolum__baslik">Fiyatlar</h2>
        <div class="fiyatlar">
          <div class="paket">
            <h3>Başlangıç</h3>
            <p class="paket__fiyat">9.900 TL</p>
            <ul>
              <li>5 sayfa</li>
              <li>Mobil uyum</li>
              <li>İletişim formu</li>
            </ul>
            <a href="#iletisim" class="btn btn--cizgi">Seç</a>
          </div>
          <div class="paket paket--one-cikan">
            <span class="paket__rozet">En Popüler</span>
            <h3>Kurumsal</h3>
            <p class="paket__fiyat">19.900 TL</p>
            <ul>
              <li>15 sayfa</li>
              <li>Yönetim paneli</li>
              <li>SEO ayarları</li>
            </ul>
            <a href="#iletisim" class="btn">Seç</a>
          </div>
        </div>
      </div>
    </section>

    <section id="iletisim" class="bolum">
      <div class="container container--dar">
        <h2 class="bolum__baslik">İletişim</h2>
        <form class="form" action="iletisim.php" method="post">
          <label for="ad">Ad Soyad</label>
          <input id="ad" name="ad" type="text" required>
          <label for="eposta">E-posta</label>
          <input id="eposta" name="eposta" type="email" required>
          <label for="mesaj">Mesajınız</label>
          <textarea id="mesaj" name="mesaj" rows="5" required></textarea>
          <button type="submit" class="btn">Gönder</button>
        </form>
      </div>
    </section>
  </main>

  <footer class="footer">
    <div class="container">© 2025 Pixel Ajans. Tüm hakları saklıdır.</div>
  </footer>
</body>
</html>
```

## CSS: değişkenler ve temel ayarlar

CSS dosyası reset ve değişkenlerle başlar. Renkler, boşluklar ve köşe yarıçapı değişkenlerde toplandığında tüm siteyi tek yerden değiştirmek mümkün olur.

```css
*, *::before, *::after { box-sizing: border-box; }
* { margin: 0; }

:root {
  --renk-ana: #4f46e5;
  --renk-ana-koyu: #4338ca;
  --renk-metin: #1f2937;
  --renk-soluk: #6b7280;
  --renk-zemin: #ffffff;
  --renk-gri: #f3f4f6;
  --radius: 14px;
  --golge: 0 6px 20px rgba(0, 0, 0, 0.08);
}

html { scroll-behavior: smooth; }
body {
  font-family: system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
  line-height: 1.6;
  color: var(--renk-metin);
  background: var(--renk-zemin);
}
img { max-width: 100%; display: block; }
a { color: inherit; text-decoration: none; }

.container { width: 100%; max-width: 1140px; margin-inline: auto; padding-inline: 20px; }
.container--dar { max-width: 640px; }
```

## CSS: buton bileşeni

Butonlar tek bir temel sınıf ve değiştirici sınıflarla yazılır. Böylece aynı stil her yerde tekrar kullanılır.

```css
.btn {
  display: inline-block;
  padding: 12px 24px;
  border-radius: 10px;
  background: var(--renk-ana);
  color: #fff;
  font-weight: 600;
  border: 2px solid var(--renk-ana);
  cursor: pointer;
  transition: background-color 0.2s, transform 0.2s;
}
.btn:hover { background: var(--renk-ana-koyu); transform: translateY(-2px); }
.btn:focus-visible { outline: 3px solid #a5b4fc; outline-offset: 2px; }
.btn--kucuk { padding: 8px 16px; }
.btn--cizgi { background: transparent; color: var(--renk-ana); }
.btn--cizgi:hover { background: var(--renk-ana); color: #fff; }
```

## CSS: yapışkan menü

Menü position sticky ile sayfanın üstünde sabit kalır. Flexbox ile logo sola, bağlantılar sağa yerleşir.

```css
.navbar {
  position: sticky;
  top: 0;
  z-index: 100;
  background: rgba(255, 255, 255, 0.9);
  backdrop-filter: blur(8px);
  border-bottom: 1px solid #e5e7eb;
}
.navbar__ic { display: flex; align-items: center; justify-content: space-between; height: 68px; }
.logo { font-size: 1.4rem; font-weight: 800; }
.logo span { color: var(--renk-ana); }
.menu ul { display: flex; align-items: center; gap: 28px; list-style: none; padding: 0; }
.menu a:not(.btn):hover { color: var(--renk-ana); }
.menu-btn { display: none; font-size: 1.6rem; background: none; border: 0; cursor: pointer; }
```

## CSS: hero alanı

Hero alanı gradyan arka plan, ortalanmış metin ve akıcı başlık boyutuyla yapılır. clamp fonksiyonu sayesinde başlık ekran büyüdükçe büyür ama sınırlar içinde kalır.

```css
.hero {
  min-height: 75vh;
  display: grid;
  place-items: center;
  text-align: center;
  padding-block: 80px;
  color: #fff;
  background: linear-gradient(135deg, #4f46e5 0%, #06b6d4 100%);
}
.hero h1 { font-size: clamp(2rem, 4vw + 1rem, 3.6rem); line-height: 1.15; max-width: 800px; margin: 0 auto 18px; }
.hero p { font-size: 1.2rem; opacity: 0.9; max-width: 600px; margin: 0 auto 28px; }
.hero .btn { background: #fff; color: var(--renk-ana); border-color: #fff; }
```

## CSS: bölümler ve kart ızgarası

Kartlar CSS Grid ile auto-fit ve minmax kullanılarak dizilir. Bu yöntem media query yazmadan masaüstünde üç, tablette iki, telefonda tek sütun oluşturur.

```css
.bolum { padding-block: 90px; }
.bolum--gri { background: var(--renk-gri); }
.bolum__baslik { text-align: center; font-size: 2rem; margin-bottom: 48px; }

.kartlar {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(260px, 1fr));
  gap: 24px;
}
.kart {
  background: #fff;
  padding: 32px;
  border-radius: var(--radius);
  box-shadow: var(--golge);
  transition: transform 0.25s, box-shadow 0.25s;
}
.kart:hover { transform: translateY(-6px); box-shadow: 0 14px 30px rgba(0, 0, 0, 0.12); }
.kart__ikon { font-size: 2.2rem; margin-bottom: 12px; }
.kart h3 { margin-bottom: 8px; }
.kart p { color: var(--renk-soluk); }
```

## CSS: fiyat tablosu

Fiyat paketleri Flexbox ile yan yana dizilir ve flex-wrap sayesinde dar ekranda alt alta geçer. Öne çıkan paket, kenarlık ve rozetle vurgulanır.

```css
.fiyatlar { display: flex; flex-wrap: wrap; justify-content: center; gap: 24px; }
.paket {
  position: relative;
  flex: 1 1 280px;
  max-width: 360px;
  background: #fff;
  padding: 36px 28px;
  border-radius: var(--radius);
  border: 2px solid transparent;
  text-align: center;
  display: flex;
  flex-direction: column;
}
.paket--one-cikan { border-color: var(--renk-ana); transform: scale(1.04); }
.paket__rozet {
  position: absolute;
  top: -14px;
  left: 50%;
  transform: translateX(-50%);
  background: var(--renk-ana);
  color: #fff;
  font-size: 0.8rem;
  padding: 4px 12px;
  border-radius: 999px;
}
.paket__fiyat { font-size: 2.2rem; font-weight: 800; margin: 12px 0 20px; }
.paket ul { list-style: none; padding: 0; margin-bottom: 24px; display: grid; gap: 8px; }
.paket .btn { margin-top: auto; }
```

## CSS: form

Form alanları grid ile alt alta dizilir. Odaklanınca kenarlık rengi değişir ve yumuşak bir halka belirir.

```css
.form { display: grid; gap: 10px; }
.form label { font-weight: 600; font-size: 0.92rem; margin-top: 6px; }
.form input, .form textarea {
  width: 100%;
  padding: 12px 14px;
  font: inherit;
  border: 1px solid #d1d5db;
  border-radius: 10px;
}
.form input:focus, .form textarea:focus {
  outline: none;
  border-color: var(--renk-ana);
  box-shadow: 0 0 0 4px rgba(79, 70, 229, 0.15);
}
.form textarea { resize: vertical; }
.form .btn { margin-top: 12px; justify-self: start; }
```

## CSS: alt bilgi ve mobil uyum

Mobilde menü gizlenir ve hamburger butonu görünür. Menü, butona tıklanınca JavaScript ile eklenen acik sınıfıyla açılır.

```css
.footer { background: #111827; color: #9ca3af; padding-block: 28px; text-align: center; }

@media (max-width: 768px) {
  .menu-btn { display: block; }
  .menu {
    display: none;
    position: absolute;
    top: 68px;
    left: 0;
    right: 0;
    background: #fff;
    border-bottom: 1px solid #e5e7eb;
  }
  .menu.acik { display: block; }
  .menu ul { flex-direction: column; align-items: stretch; gap: 0; padding: 12px 20px; }
  .menu li a { display: block; padding: 12px 0; }
  .paket--one-cikan { transform: none; }
  .bolum { padding-block: 60px; }
}
```

## JavaScript: menüyü açıp kapatma

```js
const menuBtn = document.querySelector('.menu-btn');
const menu = document.querySelector('.menu');

menuBtn.addEventListener('click', () => {
  const acik = menu.classList.toggle('acik');
  menuBtn.setAttribute('aria-expanded', acik);
});

menu.addEventListener('click', (e) => {
  if (e.target.closest('a')) menu.classList.remove('acik');
});
```

## Sonuç

Bu sayfada kullanılan teknikler: semantik HTML, CSS değişkenleri, BEM benzeri sınıf adları, sticky menü, gradyanlı hero, clamp ile akıcı başlık, auto-fit ve minmax ile duyarlı kart ızgarası, flex-wrap ile fiyat tablosu, erişilebilir form ve odak stilleri, media query ile mobil menü. Aynı yapı kurumsal siteler, ürün tanıtım sayfaları ve kişisel portföyler için temel olarak kullanılabilir.
