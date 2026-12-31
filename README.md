# Yılbaşı Tombalası

TV ekranı için sunucusuz tombala. Derleme adımı yok: düz HTML, CSS ve JavaScript.

- **Modlar:** Manuel, otomatik (3/5/8/10 sn) ve gerçek torba (çıkan taş panodan işaretlenir).
- **Kart kontrol:** Okunan sayılara dokun ya da dijital kartın kodunu yaz.
- **Dijital kart:** QR kod `kart.html` sayfasını açar. Kart, 5 karakterlik koddan üretilir; TV aynı koddan aynı kartı kurar.
- **Kalıcılık:** Oyun `localStorage` içinde saklanır, sayfa yenilense de sürer. İlk açılıştan sonra internetsiz çalışır.

| Tuş | İşlev |
| --- | --- |
| Space | Taş çek (otomatik modda başlat/duraklat) |
| P | Otomatik modu duraklat / devam et |
| U | Son taşı geri al |
| K | Kart kontrol |
| M | Sessiz |
| F | Tam ekran |

## Yerelde çalıştırma

```bash
python3 -m http.server 8000
```

```bash
node --test tests/*.test.js
```

## Yayınlama

Settings → Pages → Source: **GitHub Actions**. Ardından `main` dalına her gönderim siteyi yayınlar.

## Sesler

Tarayıcıda Türkçe ses varsa anons onunla yapılır, yoksa `audio/1.mp3` – `audio/90.mp3` çalınır (espeak-ng ile üretildi).
Kendi sesini kullanmak için aynı adla kaydedip değiştir ve `sw.js` içindeki `CACHE` sürümünü artır.

Yazı tipi: Rubik (OFL, `fonts/LICENSE-Rubik.txt`). QR: qrcode-generator (MIT).
