# Rehber: PHP ve MySQL ile Ziyaretçi Defteri

Bu rehberde HTML, CSS, PHP ve MySQL birlikte kullanılarak ziyaretçilerin mesaj bırakabildiği küçük bir uygulama yapılır. Uygulama; veritabanı bağlantısı, form işleme, doğrulama, güvenli kayıt ve listeleme adımlarını kapsar.

## Veritabanı tablosu

Önce phpMyAdmin veya MySQL komut satırında bir veritabanı ve tablo oluşturulur. utf8mb4 karakter seti Türkçe karakterleri ve emojileri doğru saklar.

```sql
CREATE DATABASE defter CHARACTER SET utf8mb4 COLLATE utf8mb4_turkish_ci;
USE defter;
CREATE TABLE mesajlar (
  id INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
  ad VARCHAR(80) NOT NULL,
  mesaj TEXT NOT NULL,
  tarih DATETIME DEFAULT CURRENT_TIMESTAMP
);
```

## Bağlantı dosyası

Bağlantı bilgileri ayrı bir dosyada tutulur ve diğer sayfalar bu dosyayı require_once ile dahil eder. PDO hata modunu exception yapmak, hataların gözden kaçmasını önler.

```php
<?php
// db.php
$pdo = new PDO(
    'mysql:host=localhost;dbname=defter;charset=utf8mb4',
    'root',
    '',
    [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
    ]
);
```

XAMPP'ta varsayılan MySQL kullanıcı adı root, şifresi boştur. Canlı sunucuda mutlaka güçlü bir şifreye sahip ayrı bir kullanıcı oluşturulmalıdır.

## Formu işleme ve kaydetme

Sayfa hem formu gösterir hem de gönderilen veriyi işler. POST isteği geldiğinde veriler temizlenir, doğrulanır ve hazırlanmış ifadeyle kaydedilir. Kayıttan sonra aynı sayfaya yönlendirmek, sayfa yenilendiğinde formun tekrar gönderilmesini engeller. Bu yönteme PRG (Post/Redirect/Get) denir.

```php
<?php
// index.php
require_once __DIR__ . '/db.php';

function e($metin) {
    return htmlspecialchars((string)$metin, ENT_QUOTES, 'UTF-8');
}

$hatalar = [];
$ad = '';
$mesaj = '';

if ($_SERVER['REQUEST_METHOD'] === 'POST') {
    $ad = trim($_POST['ad'] ?? '');
    $mesaj = trim($_POST['mesaj'] ?? '');

    if ($ad === '' || mb_strlen($ad) > 80) {
        $hatalar[] = 'Ad 1-80 karakter olmalıdır.';
    }
    if (mb_strlen($mesaj) < 3 || mb_strlen($mesaj) > 1000) {
        $hatalar[] = 'Mesaj 3-1000 karakter olmalıdır.';
    }

    if (!$hatalar) {
        $stmt = $pdo->prepare('INSERT INTO mesajlar (ad, mesaj) VALUES (?, ?)');
        $stmt->execute([$ad, $mesaj]);
        header('Location: index.php?ok=1');
        exit;
    }
}

$mesajlar = $pdo->query('SELECT ad, mesaj, tarih FROM mesajlar ORDER BY id DESC LIMIT 50')->fetchAll();
?>
```

## Sayfanın HTML kısmı

PHP değişkenleri ekrana basılırken her zaman e() fonksiyonundan geçirilir. Böylece bir ziyaretçi mesajına script etiketi yazsa bile kod çalışmaz, sadece metin olarak görünür. nl2br fonksiyonu mesajdaki satır sonlarını br etiketine çevirir.

```php
<!DOCTYPE html>
<html lang="tr">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>Ziyaretçi Defteri</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="kutu">
    <h1>Ziyaretçi Defteri</h1>

    <?php if (isset($_GET['ok'])): ?>
      <p class="basari">Mesajınız eklendi, teşekkürler!</p>
    <?php endif; ?>

    <?php foreach ($hatalar as $h): ?>
      <p class="hata"><?= e($h) ?></p>
    <?php endforeach; ?>

    <form method="post" class="form">
      <label for="ad">Adınız</label>
      <input id="ad" name="ad" value="<?= e($ad) ?>" maxlength="80" required>
      <label for="mesaj">Mesajınız</label>
      <textarea id="mesaj" name="mesaj" rows="4" required><?= e($mesaj) ?></textarea>
      <button type="submit">Gönder</button>
    </form>

    <section class="liste">
      <?php foreach ($mesajlar as $m): ?>
        <article class="mesaj">
          <header>
            <strong><?= e($m['ad']) ?></strong>
            <time><?= date('d.m.Y H:i', strtotime($m['tarih'])) ?></time>
          </header>
          <p><?= nl2br(e($m['mesaj'])) ?></p>
        </article>
      <?php endforeach; ?>
    </section>
  </main>
</body>
</html>
```

PHP'nin alternatif sözdizimi (if: ... endif; ve foreach: ... endforeach;) HTML ile karışık yazılan şablonlarda kodu daha okunur hale getirir.

## Stil dosyası

```css
* { box-sizing: border-box; }
body { margin: 0; font-family: system-ui, sans-serif; background: #f3f4f6; color: #1f2937; }
.kutu { max-width: 640px; margin: 40px auto; padding: 0 16px; }
h1 { text-align: center; }
.form { display: grid; gap: 8px; background: #fff; padding: 20px; border-radius: 12px; }
.form input, .form textarea { padding: 10px; font: inherit; border: 1px solid #d1d5db; border-radius: 8px; }
.form button { padding: 10px; border: 0; border-radius: 8px; background: #4f46e5; color: #fff; font-weight: 600; cursor: pointer; }
.basari { background: #dcfce7; color: #166534; padding: 10px 14px; border-radius: 8px; }
.hata { background: #fee2e2; color: #991b1b; padding: 10px 14px; border-radius: 8px; }
.liste { margin-top: 24px; display: grid; gap: 12px; }
.mesaj { background: #fff; padding: 16px; border-radius: 12px; }
.mesaj header { display: flex; justify-content: space-between; color: #6b7280; font-size: 0.9rem; }
.mesaj p { margin: 8px 0 0; overflow-wrap: break-word; }
```

## Çalıştırma

Dosyalar XAMPP'ın htdocs klasöründe "defter" adlı bir klasöre konur ve tarayıcıda http://localhost/defter/ adresi açılır. Alternatif olarak klasörde php -S localhost:8000 komutu çalıştırılabilir; bu durumda MySQL sunucusunun ayrıca çalışıyor olması gerekir.

## Güvenlik özeti

Bu küçük uygulamada üç temel güvenlik önlemi uygulanmıştır: hazırlanmış ifadeler sayesinde SQL injection engellenir, htmlspecialchars sayesinde XSS engellenir, sunucu tarafı doğrulama sayesinde boş veya aşırı uzun veriler reddedilir. Gerçek bir projede bunlara ek olarak CSRF token, istek sınırlama (spam koruması) ve yönetici için mesaj silme paneli eklenmelidir.
