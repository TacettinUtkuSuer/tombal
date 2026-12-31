/* Çevrimdışı destek. Kod dosyaları önce ağdan (güncel kalsın), ses ve yazı tipleri önce önbellekten.
   Ses veya yazı tipi dosyası değişirse CACHE sürümünü artır. */
importScripts('js/quips.js');
var CACHE = 'tombala-v3';
var FILES = ['./', 'index.html', 'kart.html', 'kumanda.html', 'css/fonts.css', 'css/style.css', 'css/kart.css', 'css/kumanda.css', 'icon.svg', 'manifest.webmanifest',
  'js/vendor/qrcode.js', 'js/game.js', 'js/card.js', 'js/quips.js', 'js/audio.js', 'js/fx.js', 'js/app.js', 'js/kart.js', 'js/link.js', 'js/remote.js', 'js/kumanda.js'];
[500, 700, 900].forEach(function (w) {
  FILES.push('fonts/rubik-latin-' + w + '-normal.woff2', 'fonts/rubik-latin-ext-' + w + '-normal.woff2');
});
for (var n = 1; n <= 90; n++) FILES.push('audio/' + n + '.mp3');
Object.keys(QUIPS).forEach(function (q) { FILES.push('audio/espri-' + q + '.mp3'); });

self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(FILES); }).then(function () { return self.skipWaiting(); }));
});

self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return k.indexOf('tombala-') === 0 && k !== CACHE; })
      .map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});

function fromNetwork(req) {
  return fetch(req).then(function (res) {
    if (res.status === 200) {
      var copy = res.clone();
      caches.open(CACHE).then(function (c) { c.put(req, copy); });
    }
    return res;
  });
}

self.addEventListener('fetch', function (e) {
  var req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;
  var cached = caches.match(req, { ignoreSearch: true });
  if (/\.(mp3|woff2)$/.test(url.pathname)) {
    e.respondWith(cached.then(function (hit) { return hit || fetch(req); }));
    return;
  }
  // Ağ 3 saniyede yanıt vermezse önbellekteki sürümle aç
  e.respondWith(new Promise(function (resolve, reject) {
    var useCache = function () { return cached.then(function (hit) { if (hit) resolve(hit); return hit; }); };
    var timer = setTimeout(useCache, 3000);
    fromNetwork(req).then(function (res) { clearTimeout(timer); resolve(res); }, function (err) {
      clearTimeout(timer);
      useCache().then(function (hit) { if (!hit) reject(err); });
    });
  }));
});
