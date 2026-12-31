/* TV <-> telefon bağlantısı: herkese açık MQTT aktarıcıları üzerinden, uçtan uca şifreli.
   İki aktarıcıya birden bağlanır; biri çökse diğeri yeter. Hiçbiri çalışmasa da oyun etkilenmez. */
(function () {
  'use strict';

  var BROKERS = window.TOMBALA_BROKERS || ['wss://broker.emqx.io:8084/mqtt', 'wss://broker.hivemq.com:8884/mqtt'];
  var MAX = 65536;

  function bytes(s) { return new TextEncoder().encode(s); }
  function text(b) { return new TextDecoder().decode(b); }
  function hex(b) { return Array.prototype.map.call(b, function (x) { return ('0' + x.toString(16)).slice(-2); }).join(''); }
  function join() {
    var parts = Array.prototype.slice.call(arguments), n = 0, at = 0;
    parts.forEach(function (p) { n += p.length; });
    var out = new Uint8Array(n);
    parts.forEach(function (p) { out.set(p, at); at += p.length; });
    return out;
  }
  function random(n) { return crypto.getRandomValues(new Uint8Array(n)); }

  /* ---------- En küçük MQTT 3.1.1 istemcisi (yalnızca QoS 0) ---------- */
  function str(s) { var b = bytes(s); return join([b.length >> 8, b.length & 255], b); }
  function packet(head, body) {
    var len = [], n = body.length;
    do { var d = n % 128; n = Math.floor(n / 128); len.push(n ? d | 128 : d); } while (n);
    return join([head], len, body);
  }

  function client(url, topic, onUp, onMessage) {
    var ws = null, up = false, tries = 0, closed = false, retry = 0, heard = 0, buf = new Uint8Array(0);

    function send(p) { if (ws && ws.readyState === 1) ws.send(p); }

    function setUp(v) { if (up !== v) { up = v; onUp(); } }

    function handle(type, body) {
      if (type === 2) { // CONNACK
        if (body[1] !== 0) return ws.close();
        send(packet(0x82, join([0, 1], str(topic), [0])));
      } else if (type === 9) { // SUBACK
        if (body[2] === 128) return ws.close();
        tries = 0;
        setUp(true);
      } else if (type === 3) { // PUBLISH
        onMessage(body.slice(2 + (body[0] << 8 | body[1])));
      }
    }

    function feed(data) {
      heard = Date.now();
      buf = join(buf, new Uint8Array(data));
      for (;;) {
        var len = 0, mul = 1, i = 1;
        for (;; i++) {
          if (i >= buf.length) return;
          len += (buf[i] & 127) * mul;
          mul *= 128;
          if (!(buf[i] & 128)) break;
          if (i > 4) return ws.close();
        }
        if (len > MAX) return ws.close();
        if (buf.length < i + 1 + len) return;
        var type = buf[0] >> 4, body = buf.slice(i + 1, i + 1 + len);
        buf = buf.slice(i + 1 + len);
        handle(type, body);
      }
    }

    function open() {
      clearTimeout(retry);
      if (closed) return;
      var me;
      try { me = ws = new WebSocket(url, 'mqtt'); } catch (e) { return; }
      buf = new Uint8Array(0);
      heard = Date.now();
      me.binaryType = 'arraybuffer';
      me.onopen = function () {
        send(packet(0x10, join(str('MQTT'), [4, 2, 0, 40], str('tmb' + hex(random(8))))));
      };
      me.onmessage = function (e) { if (me === ws) feed(e.data); };
      me.onclose = function () {
        if (me !== ws) return;
        ws = null;
        setUp(false);
        if (!closed) retry = setTimeout(open, Math.min(15000, 1000 * Math.pow(2, tries++)));
      };
    }

    function drop() { // yanıt vermeyen bağlantıyı bırak, kapanış olayını bekleme
      var w = ws;
      if (!w) return;
      w.onclose();
      w.close();
    }

    var beat = setInterval(function () {
      if (!ws) return;
      if (Date.now() - heard > (up ? 45000 : 12000)) return drop();
      if (up) send(new Uint8Array([0xC0, 0]));
    }, 6000);

    open();
    return {
      isUp: function () { return up; },
      publish: function (to, data) { if (up) send(packet(0x30, join(str(to), data))); },
      wake: function () { if (!ws) { tries = 0; open(); } },
      close: function () { closed = true; clearInterval(beat); clearTimeout(retry); if (ws) ws.close(); }
    };
  }

  /* ---------- Şifreli kanal ---------- */
  function newKey() {
    return btoa(String.fromCharCode.apply(null, random(16))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=/g, '');
  }
  function parseKey(s) {
    if (!/^[\w-]{22}$/.test(s || '')) return null;
    var raw = atob(s.replace(/-/g, '+').replace(/_/g, '/') + '==');
    return Uint8Array.from(raw, function (c) { return c.charCodeAt(0); });
  }

  // role: 'tv' ya da 'tel'. Mesajlar { id, ... } nesneleridir; iki aktarıcıdan gelen kopya bir kez iletilir.
  function connect(key, role, onUp, onMessage) {
    var raw = parseKey(key), peer = role === 'tv' ? 'tel' : 'tv', seen = [], links = [], closed = false, aes, base;
    if (!raw || !window.WebSocket || !window.crypto || !crypto.subtle) return null;

    function isUp() { return links.some(function (l) { return l.isUp(); }); }

    function receive(data) {
      if (data.length < 29) return;
      crypto.subtle.decrypt({ name: 'AES-GCM', iv: data.slice(0, 12), additionalData: bytes(role) }, aes, data.slice(12))
        .then(function (plain) {
          var m = JSON.parse(text(plain));
          if (closed || seen.indexOf(m.id) >= 0) return;
          seen.push(m.id);
          if (seen.length > 300) seen.shift();
          onMessage(m);
        }).catch(function () { /* başkasının mesajı ya da bozuk veri */ });
    }

    // Kanal adı anahtarın özetidir: aktarıcıyı izleyen biri adı görse de anahtarı bulamaz
    Promise.all([
      crypto.subtle.digest('SHA-256', join(bytes('tombala-kanal'), raw)),
      crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['encrypt', 'decrypt'])
    ]).then(function (r) {
      if (closed) return;
      base = 'tombala/' + hex(new Uint8Array(r[0]).slice(0, 16)) + '/';
      aes = r[1];
      links = BROKERS.map(function (url) {
        return client(url, base + role, function () { if (!closed) onUp(isUp()); }, receive);
      });
    });

    return {
      send: function (msg) {
        if (!isUp()) return;
        msg.id = hex(random(8));
        var iv = random(12);
        crypto.subtle.encrypt({ name: 'AES-GCM', iv: iv, additionalData: bytes(peer) }, aes, bytes(JSON.stringify(msg)))
          .then(function (c) {
            var data = join(iv, new Uint8Array(c));
            links.forEach(function (l) { l.publish(base + peer, data); });
          });
      },
      wake: function () { links.forEach(function (l) { l.wake(); }); },
      close: function () { closed = true; links.forEach(function (l) { l.close(); }); }
    };
  }

  window.Link = { newKey: newKey, parseKey: parseKey, connect: connect };
})();
