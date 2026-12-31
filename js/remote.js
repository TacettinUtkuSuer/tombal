/* TV tarafı: telefondan gelen isteği doğrular ve oyuna iletir. Taşı her zaman TV çeker.
   Buradaki hiçbir hata oyunu durdurmamalı. */
(function () {
  'use strict';

  var KEY = 'tombala-kumanda', PHONE_MS = 25000;
  var link = null, key = null, online = false, phoneAt = 0, hadPhone = false, game = null, timer = 0;
  // Her açılışta yenilenir: eski, kaydedilmiş komutlar tekrar oynatılamaz
  var boot = Math.random().toString(36).slice(2) + Date.now().toString(36);

  function hasPhone() { return Date.now() - phoneAt < PHONE_MS; }

  function notify() {
    hadPhone = hasPhone();
    game.onStatus({ on: !!link, online: online, phone: hadPhone });
  }

  function push() {
    timer = 0;
    if (!link || !hasPhone()) return;
    var s = game.getState();
    s.boot = boot;
    link.send(s);
  }

  function receive(m) {
    var isNew = !hasPhone();
    phoneAt = Date.now();
    if (isNew) notify();
    // n: telefonun gördüğü taş sayısı. Geciken ya da iki telefondan aynı anda gelen istek ikinci taşı çekmez.
    if (m.t !== 'hello' && m.boot === boot && m.n === game.getState().count) game.onCommand(m.t);
    changed();
  }

  function changed() { if (link && !timer) timer = setTimeout(push, 60); }

  function start(k) {
    link = Link.connect(k, 'tv', function (up) { online = up; notify(); }, receive);
    if (!link) return false;
    key = k;
    try { localStorage.setItem(KEY, k); } catch (e) { /* kayıt kapalı */ }
    notify();
    return true;
  }

  window.Remote = {
    init: function (g) {
      game = g;
      var saved = null;
      try { saved = localStorage.getItem(KEY); } catch (e) { /* kayıt kapalı */ }
      if (saved) start(saved);
      setInterval(function () { if (link && hadPhone !== hasPhone()) notify(); }, 3000);
    },
    // Açar ve telefona verilecek anahtarı döndürür; tarayıcı desteklemiyorsa null
    enable: function () { return link || start(Link.newKey()) ? key : null; },
    disable: function () {
      if (link) link.close();
      link = key = null;
      online = false;
      phoneAt = 0;
      try { localStorage.removeItem(KEY); } catch (e) { /* kayıt kapalı */ }
      notify();
    },
    changed: changed,
    wake: function () { if (link) link.wake(); }
  };
})();
