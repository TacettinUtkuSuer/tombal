# Yılbaşı Tombalası

TV ekranı için sunucusuz tombala. Derleme adımı yok: düz HTML, CSS ve JavaScript.

- **Modlar:** Manuel, otomatik (3/5/8/10 sn) ve gerçek torba (çıkan taş panodan işaretlenir).
- **Kart kontrol:** Okunan sayılara dokun ya da dijital kartın kodunu yaz.
- **Dijital kart:** QR kod `kart.html` sayfasını açar. Kart, 5 karakterlik koddan üretilir; TV aynı koddan aynı kartı kurar.
- **Telefon kumandası (isteğe bağlı):** TV'deki “Kumanda” QR'ını okutan telefon taş çeker; aynı ağ gerekmez. Komutlar herkese açık MQTT aktarıcılarından (EMQX, HiveMQ) AES-GCM ile şifreli geçer. Taşı hep TV çeker; bağlantı koparsa oyun TV'den sürer. Kumanda açılmadıkça hiçbir yere bağlanılmaz.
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

Anonslar hazır mp3 dosyalarıdır: `audio/1.mp3` – `audio/90.mp3` ve espriler için `audio/espri-N.mp3`.
Site çalışırken model veya dış servis kullanmaz. Dosya çalınamazsa tarayıcının Türkçe sesi devreye girer.

Sesler yapay zekâ ile üretildi (Supertonic 3, OpenRAIL-M lisansı). `js/quips.js` içinde bir metni değiştirince sesini yenile:

```bash
python tools/ses-uret.py espri-7
```

Kendi sesini kullanmak için aynı adla mp3 koyman yeterli. Her ses değişikliğinde `sw.js` içindeki `CACHE` sürümünü artır.

Yazı tipi: Rubik (OFL, `fonts/LICENSE-Rubik.txt`). QR: qrcode-generator (MIT).
