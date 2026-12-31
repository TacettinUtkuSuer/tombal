(function () {
  'use strict';

  var KEY = 'tombala-v1', SPIN_MS = 1200;
  var $ = function (id) { return document.getElementById(id); };
  var body = document.body;
  var all = function (sel) { return Array.prototype.slice.call(document.querySelectorAll(sel)); };

  function load() {
    var raw = null;
    try { raw = localStorage.getItem(KEY); } catch (e) { /* gizli sekme */ }
    var s = Game.restore(raw);
    if (!raw && window.matchMedia('(prefers-reduced-motion: reduce)').matches) s.light = true;
    return s;
  }
  function save() {
    try { localStorage.setItem(KEY, JSON.stringify(state)); } catch (e) { /* kayıt kapalıysa oyun yine sürer */ }
  }

  var state = load();
  var cells = {};
  var spin = null;          // süren çekiliş animasyonunun zamanlayıcıları
  var running = false;      // otomatik mod akıyor mu
  var waitMs = 0;           // sonraki otomatik çekilişe kalan süre
  var announcing = 0;       // süren anonsun kimliği (0: yok)
  var announceId = 0;
  var checking = false, selected = [];

  /* ---------- Görünüm ---------- */
  function fit() {
    var w = window.innerWidth, h = window.innerHeight;
    var px = w > h ? Math.min(w / 192, h / 108) : Math.min(w / 108, h / 192);
    document.documentElement.style.fontSize = px + 'px';
  }

  function render() {
    var d = state.drawn, last = d[d.length - 1], done = d.length === Game.TOTAL, auto = state.mode === 'auto';
    body.className = [state.mode, state.light ? 'light' : '', state.sound ? '' : 'muted', last ? 'has-number' : '',
      spin ? 'spinning' : '', checking ? 'checking' : ''].join(' ');

    for (var n = 1; n <= Game.TOTAL; n++) {
      var out = d.indexOf(n) >= 0, c = out ? 'drawn' : '';
      if (n === last) c += ' last';
      if (checking && selected.indexOf(n) >= 0) c = out ? 'hit' : 'miss';
      if (cells[n].className !== c) cells[n].className = c;
      cells[n].setAttribute('aria-label', n + (out ? ', çıktı' : ', çıkmadı'));
      cells[n].tabIndex = checking || state.mode === 'bag' ? 0 : -1;
    }

    $('left').textContent = Game.TOTAL - d.length;
    $('drawnCount').textContent = d.length + '/' + Game.TOTAL + ' çıktı';
    $('number').textContent = last || '';
    $('words').textContent = spin ? '' : last ? Game.toWords(last) :
      state.mode === 'bag' ? 'Çıkan taşa panodan dokun' : 'Torba hazır';
    $('quip').textContent = !spin && state.quips && QUIPS[last] || '';
    $('historyList').innerHTML = d.slice(-6, -1).reverse().map(function (x) { return '<li>' + x + '</li>'; }).join('');

    all('#modes button').forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.mode === state.mode); });
    all('#intervals button').forEach(function (b) { b.setAttribute('aria-pressed', +b.dataset.sec === state.interval); });
    $('intervals').hidden = !auto;
    $('mainBtn').hidden = state.mode === 'bag';
    $('mainBtn').disabled = done;
    $('mainLabel').textContent = done ? 'Torba boş' : !auto ? 'Taş çek' : running ? 'Duraklat' : d.length ? 'Devam et' : 'Başlat';
    $('mainKey').hidden = done;
    $('undoBtn').disabled = !d.length;
    $('soundBtn').setAttribute('aria-pressed', state.sound);
    $('soundBtn').querySelector('span').textContent = state.sound ? 'Ses açık' : 'Ses kapalı';
    $('draw').hidden = checking;
    $('check').hidden = !checking;
    drawRing();
    Remote.changed();
  }

  function drawRing() {
    $('ringBar').style.strokeDashoffset = 100 - Math.max(0, waitMs / (state.interval * 1000)) * 100;
  }

  var toastTimer;
  function toast(text) {
    $('toast').textContent = text;
    $('toast').classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { $('toast').classList.remove('show'); }, 2200);
  }

  /* ---------- Çekiliş ---------- */
  function hush() { announcing = 0; Sound.stopSpeech(); }

  function reveal(n) {
    state.drawn.push(n);
    save();
    render();
    body.classList.add('reveal');
    Sound.ding();
    waitMs = state.interval * 1000;
    if (!state.voice || !state.sound) return;
    var id = announcing = ++announceId;
    setTimeout(function () {
      if (announcing !== id) return;
      var items = [{ file: 'audio/' + n + '.mp3', text: Game.toWords(n) + '!' }];
      if (state.quips && QUIPS[n]) items.push({ file: 'audio/espri-' + n + '.mp3', text: QUIPS[n] });
      Sound.say(items).then(function () { if (announcing === id) announcing = 0; });
    }, 450);
  }

  function draw() {
    if (spin || checking) return; // çift basma ikinci taşı çekmesin
    var n = Game.pick(state.drawn);
    if (n === null) { running = false; render(); return; }
    hush();
    spin = {
      slot: setInterval(function () { $('slot').textContent = 1 + Game.randomInt(Game.TOTAL); }, 80),
      end: setTimeout(function () { cancelSpin(); reveal(n); if (state.drawn.length === Game.TOTAL) { running = false; render(); } }, SPIN_MS)
    };
    Sound.rattle(SPIN_MS / 1000);
    render();
  }

  function cancelSpin() {
    if (!spin) return;
    clearInterval(spin.slot);
    clearTimeout(spin.end);
    spin = null;
  }

  function undo() {
    if (spin || checking || !state.drawn.length) return;
    pause();
    hush();
    var n = state.drawn.pop();
    waitMs = 0;
    save();
    render();
    toast(n + ' geri alındı');
  }

  function pause() { running = false; }

  function primary() {
    if (state.mode === 'manual') return draw();
    if (state.mode === 'bag') return toast('Çıkan taşı panodan işaretle');
    if (state.drawn.length === Game.TOTAL) return;
    running = !running;
    render();
  }

  // Otomatik mod: süre, animasyon ve anons bittikten sonra işler
  var lastTick = Date.now();
  setInterval(function () {
    var now = Date.now(), dt = Math.min(now - lastTick, 1500);
    lastTick = now;
    if (!running || spin || announcing) return;
    waitMs -= dt;
    if (waitMs <= 0) { waitMs = 0; draw(); }
    drawRing();
  }, 100);

  function setMode(m) {
    if (m === state.mode) return;
    if (spin) return; // çekilen taş önce yerine otursun
    pause();
    waitMs = 0;
    state.mode = m;
    save();
    render();
  }

  function tapCell(n) {
    if (checking) {
      var i = selected.indexOf(n);
      if (i < 0) selected.push(n); else selected.splice(i, 1);
      $('checkCard').innerHTML = '';
      showVerdict();
      return render();
    }
    if (state.mode !== 'bag') return;
    if (state.drawn.indexOf(n) < 0) { hush(); return reveal(n); }
    $('unmarkText').textContent = n + ' zaten çıktı. İşareti kaldırılsın mı?';
    ask('unmarkDlg', function () {
      hush();
      state.drawn.splice(state.drawn.indexOf(n), 1);
      save();
      render();
    });
  }

  /* ---------- Kart kontrol ---------- */
  function verdict(kind, title, detail) {
    var v = $('verdict');
    v.className = kind;
    v.innerHTML = '<b></b><span></span>';
    v.firstChild.textContent = title;
    v.lastChild.textContent = detail || '';
  }

  function showVerdict() {
    if (!selected.length) return verdict('', 'Hazır', 'Çıkanlar yeşil, çıkmayanlar kırmızı yanar.');
    var r = Game.check(selected, state.drawn), k = selected.length;
    if (r.miss.length) return verdict('bad', r.miss.length + ' sayı çıkmadı', r.miss.join(', '));
    verdict('ok', k === 5 ? 'Çinko doğru' : k === 10 ? '2. Çinko doğru' : k === 15 ? 'Tombala doğru' : 'Hepsi çıktı', k + ' sayı kontrol edildi');
  }

  function setChecking(on) {
    if (on === checking || spin) return;
    pause();
    checking = on;
    selected = [];
    $('checkCard').innerHTML = '';
    $('codeInput').value = '';
    showVerdict();
    render();
  }

  $('codeForm').addEventListener('submit', function (e) {
    e.preventDefault();
    var code = Card.normalize($('codeInput').value);
    selected = [];
    $('checkCard').innerHTML = '';
    if (!code) {
      verdict('bad', 'Kod hatalı', 'Telefondaki 5 karakteri aynen yaz.');
      return render();
    }
    var grid = Card.fromCode(code), rows = Card.fullRows(grid, state.drawn);
    grid.forEach(function (row) {
      row.forEach(function (n) {
        var s = document.createElement('span');
        if (n) {
          s.textContent = n;
          s.className = state.drawn.indexOf(n) >= 0 ? 'hit' : 'miss';
          selected.push(n);
        }
        $('checkCard').appendChild(s);
      });
    });
    $('codeInput').blur();
    verdict(rows ? 'ok' : 'bad', ['Çinko yok', '1. Çinko doğru', '2. Çinko doğru', 'Tombala doğru'][rows], code + ' kartında ' + rows + ' satır tamam');
    render();
  });

  /* ---------- Kutlama ---------- */
  function celebrate(name) {
    if (spin) return;
    pause();
    hush();
    render();
    var big = name === 'Tombala!', b = $('banner');
    b.textContent = name;
    b.classList.remove('show');
    void b.offsetWidth; // animasyonu baştan başlat
    b.classList.add('show');
    Sound.fanfare(big);
    Fx.celebrate(big, state.light);
  }

  /* ---------- Pencereler, tam ekran, uyku ---------- */
  function ask(id, onYes) {
    var dlg = $(id);
    dlg.returnValue = '';
    dlg.onclose = function () { if (dlg.returnValue === 'yes') onYes(); };
    dlg.showModal();
  }

  function newGame() {
    pause();
    render();
    ask('newDlg', function () {
      cancelSpin();
      hush();
      Fx.stop();
      $('banner').classList.remove('show');
      state.drawn = [];
      waitMs = 0;
      checking = false;
      selected = [];
      save();
      render();
    });
  }

  function isFull() { return document.fullscreenElement || document.webkitFullscreenElement; }
  function fullscreen(on) {
    var el = document.documentElement;
    var fn = on ? el.requestFullscreen || el.webkitRequestFullscreen : document.exitFullscreen || document.webkitExitFullscreen;
    if (!fn) return toast('Bu tarayıcı tam ekranı desteklemiyor');
    var p = fn.call(on ? el : document);
    if (p && p.catch) p.catch(function () { toast('Tam ekran açılamadı, F11’i dene'); });
  }

  function keepAwake() {
    if (navigator.wakeLock && document.visibilityState === 'visible' && $('start').hidden) {
      navigator.wakeLock.request('screen').catch(function () { /* pil tasarrufu reddedebilir */ });
    }
  }

  function toggleSound() {
    state.sound = !state.sound;
    Sound.setMuted(!state.sound);
    save();
    render();
  }

  function applyEffects() {
    Fx.snow(!state.light);
    render();
  }

  /* ---------- Telefon kumandası ---------- */
  var COMMANDS = {
    draw: function () { if (state.mode === 'manual') draw(); },
    run: function () { if (state.mode === 'auto' && !running && !checking) primary(); },
    pause: function () { if (running) primary(); },
    undo: undo,
    cinko1: function () { celebrate('1. Çinko'); },
    cinko2: function () { celebrate('2. Çinko'); },
    tombala: function () { celebrate('Tombala!'); }
  };

  function remoteStatus(r) {
    $('remoteBtn').className = r.phone ? 'phone' : '';
    $('remoteBtn').querySelector('span').textContent = r.phone ? 'Bağlı' : 'Kumanda';
    $('remoteText').textContent = r.phone ? 'Telefon bağlı. Kapansa da oyun buradan sürer.' :
      r.online ? 'Kodu telefonunla okut. Aynı ağda olman gerekmez.' :
        'İnternete bağlanılıyor… Bağlanamazsa oyun buradan sürer.';
    if (r.phone && $('remoteDlg').open) {
      $('remoteDlg').close();
      toast('Telefon bağlandı');
    }
  }

  function openRemote() {
    var key = Remote.enable();
    if (!key) return toast('Bu tarayıcı kumandayı desteklemiyor');
    drawQr($('remoteQr'), 'kumanda.html#' + key);
    $('remoteDlg').returnValue = '';
    $('remoteDlg').showModal();
  }

  /* ---------- Kurulum ---------- */
  for (var n = 1; n <= Game.TOTAL; n++) {
    var b = document.createElement('button');
    b.textContent = n;
    b.dataset.n = n;
    cells[n] = $('board').appendChild(b);
  }
  for (var i = 0; i < 40; i++) $('lights').appendChild(document.createElement('i'));
  $('intervals').innerHTML = Game.INTERVALS.map(function (s) { return '<button data-sec="' + s + '">' + s + ' sn</button>'; }).join('');

  function drawQr(el, page) {
    var qr = qrcode(0, 'M');
    qr.addData(new URL(page, location.href).href);
    qr.make();
    el.innerHTML = qr.createSvgTag({ cellSize: 4, margin: 0, scalable: true });
  }
  all('.qr:not(#remoteQr)').forEach(function (el) { drawQr(el, 'kart.html'); });

  $('board').addEventListener('click', function (e) {
    var c = e.target.closest('button');
    if (c) tapCell(+c.dataset.n);
  });
  $('modes').addEventListener('click', function (e) { if (e.target.dataset.mode) setMode(e.target.dataset.mode); });
  $('intervals').addEventListener('click', function (e) {
    if (!e.target.dataset.sec) return;
    state.interval = +e.target.dataset.sec;
    waitMs = Math.min(waitMs, state.interval * 1000);
    save();
    render();
  });
  $('mainBtn').addEventListener('click', primary);
  $('undoBtn').addEventListener('click', undo);
  $('checkBtn').addEventListener('click', function () { setChecking(true); });
  $('checkClose').addEventListener('click', function () { setChecking(false); });
  $('checkClear').addEventListener('click', function () {
    selected = [];
    $('checkCard').innerHTML = '';
    $('codeInput').value = '';
    showVerdict();
    render();
  });
  all('[data-win]').forEach(function (w) { w.addEventListener('click', function () { celebrate(w.dataset.win); }); });
  $('soundBtn').addEventListener('click', toggleSound);
  $('fullBtn').addEventListener('click', function () { fullscreen(!isFull()); });
  $('newBtn').addEventListener('click', newGame);
  $('cardBtn').addEventListener('click', function () { $('cardDlg').showModal(); });
  $('remoteBtn').addEventListener('click', openRemote);
  $('remoteDlg').addEventListener('close', function () { if ($('remoteDlg').returnValue === 'off') Remote.disable(); });
  $('settingsBtn').addEventListener('click', function () { $('settingsDlg').showModal(); });
  all('[data-set]').forEach(function (box) {
    box.checked = state[box.dataset.set];
    box.addEventListener('change', function () {
      state[box.dataset.set] = box.checked;
      save();
      if (box.dataset.set === 'light') applyEffects(); else render();
    });
  });

  $('startBtn').addEventListener('click', function () {
    Sound.unlock();
    $('start').hidden = true;
    if (!isFull()) fullscreen(true);
    keepAwake();
    Remote.changed();
  });

  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]')) return;
    if (e.target.id === 'codeInput') { if (e.key === 'Escape') setChecking(false); return; }
    var k = e.key.toLowerCase();
    if (!$('start').hidden) {
      if (k === ' ') { e.preventDefault(); if (!e.repeat) $('startBtn').click(); }
      return;
    }
    var act = {
      ' ': primary, p: function () { if (state.mode === 'auto') primary(); }, m: toggleSound, u: undo,
      f: function () { fullscreen(!isFull()); }, k: function () { setChecking(!checking); },
      escape: function () { setChecking(false); }
    }[k];
    if (!act) return;
    if (k !== 'escape') e.preventDefault();
    if (e.repeat) return;
    if (k === ' ' && checking) return;
    // Space her zaman çeker; odakta kalan düğmeye ayrıca basılmasın
    if (k === ' ' && document.activeElement) document.activeElement.blur();
    act();
  });

  document.addEventListener('visibilitychange', function () {
    keepAwake();
    Remote.wake();
    if (!$('start').hidden) return;
    Sound.unlock(); // uykudan dönüşte ses motoru askıda kalabiliyor
  });
  window.addEventListener('resize', fit);

  if (state.drawn.length) {
    $('startInfo').textContent = 'Yarım kalan oyun duruyor: ' + state.drawn.length + ' taş çıktı.';
    $('startBtn').textContent = 'Oyuna devam et';
  }
  Remote.init({
    getState: function () {
      var d = state.drawn;
      return {
        count: d.length, last: d[d.length - 1] || 0, prev: d.slice(-6, -1).reverse(), mode: state.mode,
        running: running, spin: !!spin, checking: checking, ready: $('start').hidden
      };
    },
    onCommand: function (t) {
      if ($('start').hidden && COMMANDS.hasOwnProperty(t)) COMMANDS[t]();
    },
    onStatus: remoteStatus
  });
  Sound.setMuted(!state.sound);
  fit();
  applyEffects();
  $('startBtn').focus();

  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    navigator.serviceWorker.register('sw.js').catch(function () { /* çevrimdışı destek isteğe bağlı */ });
  }
})();
