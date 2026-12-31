(function () {
  'use strict';
  var $ = function (id) { return document.getElementById(id); };
  var TV_MS = 14000;
  var tv = null, tvAt = 0, up = false, waiting = 0, missed = false;
  var key = location.hash.slice(1);

  function status(text, ok) {
    if ($('status').textContent !== text) $('status').textContent = text;
    $('status').className = ok ? 'ok' : '';
  }

  function render() {
    var alive = up && tv && Date.now() - tvAt < TV_MS;
    if (!up) status('İnternete bağlanıyor…');
    else if (!alive) status('TV aranıyor…');
    else if (!tv.ready) status('TV’de “Oyuna başla”ya bas');
    else if (tv.checking) status('TV’de kart kontrol açık');
    else if (missed) status('TV yanıt vermedi, tekrar dene');
    else status('TV’ye bağlı', true);

    var can = alive && tv.ready && !tv.checking && !waiting && !tv.spin;
    var auto = tv && tv.mode === 'auto', done = tv && tv.count === Game.TOTAL;
    // Duraklat, taş çekilirken de basılabilmeli
    $('main').disabled = !(auto && tv.running ? alive && !waiting : can && !done) || tv.mode === 'bag';
    $('main').textContent = done ? 'Torba boş' : !auto ? 'Taş çek' : tv.running ? 'Duraklat' : tv.count ? 'Devam et' : 'Başlat';
    $('undo').disabled = !can || !tv.count;
    Array.prototype.forEach.call(document.querySelectorAll('.party'), function (b) { b.disabled = !can; });
    if (!tv) return;
    $('token').className = (tv.last ? '' : 'empty ') + (tv.spin ? 'spin' : '');
    $('number').textContent = tv.spin ? '' : tv.last || '';
    $('words').textContent = tv.spin ? 'Çekiliyor…' : tv.last ? Game.toWords(tv.last) : 'Torba hazır';
    $('info').textContent = tv.mode === 'bag' ? 'Gerçek torba modunda taşlar TV’den işaretlenir.' :
      tv.count + '/90 çıktı' + (tv.prev.length ? ', önceki: ' + tv.prev.join(', ') : '');
  }

  var link = Link.parseKey(key) && Link.connect(key, 'tel', function (v) {
    up = v;
    if (v) hello();
    render();
  }, function (m) {
    tv = m;
    tvAt = Date.now();
    clearTimeout(waiting);
    waiting = 0;
    missed = false;
    render();
  });

  if (!link) return status(Link.parseKey(key) ? 'Bu tarayıcı kumandayı desteklemiyor' : 'TV’deki “Kumanda” kodunu yeniden okut');

  function hello() { link.send({ t: 'hello' }); }

  function command(t) {
    if (!tv) return;
    link.send({ t: t, boot: tv.boot, n: tv.count });
    if (navigator.vibrate) navigator.vibrate(30);
    clearTimeout(waiting);
    waiting = setTimeout(function () { waiting = 0; missed = true; render(); }, 5000);
    render();
  }

  $('main').addEventListener('click', function () {
    command(tv.mode === 'auto' ? tv.running ? 'pause' : 'run' : 'draw');
  });
  $('undo').addEventListener('click', function () { command('undo'); });
  Array.prototype.forEach.call(document.querySelectorAll('.party'), function (b) {
    b.addEventListener('click', function () { command(b.dataset.win); });
  });

  setInterval(function () { hello(); render(); }, 5000);
  document.addEventListener('visibilitychange', function () {
    if (document.visibilityState !== 'visible') return;
    link.wake();
    hello();
  });
  window.addEventListener('hashchange', function () { location.reload(); });
  render();
})();
