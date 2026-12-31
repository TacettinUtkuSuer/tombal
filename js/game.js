/* Oyun mantığı: DOM'a dokunmaz, Node testlerinde de çalışır. */
(function (root) {
  'use strict';

  var TOTAL = 90;
  var MODES = ['manual', 'auto', 'bag'];
  var INTERVALS = [3, 5, 8, 10];
  var ONES = ['', 'bir', 'iki', 'üç', 'dört', 'beş', 'altı', 'yedi', 'sekiz', 'dokuz'];
  var TENS = ['', 'on', 'yirmi', 'otuz', 'kırk', 'elli', 'altmış', 'yetmiş', 'seksen', 'doksan'];

  // Sapmasız rastgele tam sayı: 0 <= x < max
  function randomInt(max) {
    var c = root.crypto;
    if (!c || !c.getRandomValues) return Math.floor(Math.random() * max);
    var limit = Math.floor(4294967296 / max) * max;
    var buf = new Uint32Array(1);
    do { c.getRandomValues(buf); } while (buf[0] >= limit);
    return buf[0] % max;
  }

  function isStone(n) {
    return typeof n === 'number' && n % 1 === 0 && n >= 1 && n <= TOTAL;
  }

  function remaining(drawn) {
    var out = [];
    for (var n = 1; n <= TOTAL; n++) if (drawn.indexOf(n) < 0) out.push(n);
    return out;
  }

  // Torbada kalanlardan birini seçer; torba boşsa null
  function pick(drawn, rnd) {
    var left = remaining(drawn);
    return left.length ? left[(rnd || randomInt)(left.length)] : null;
  }

  function toWords(n) {
    var t = TENS[Math.floor(n / 10)], o = ONES[n % 10];
    var s = t && o ? t + ' ' + o : t || o;
    return s.charAt(0).toLocaleUpperCase('tr') + s.slice(1);
  }

  function defaults() {
    return { drawn: [], mode: 'manual', interval: 5, sound: true, voice: true, quips: true, light: false };
  }

  // localStorage'dan gelen veriye güvenmez: bozuk alanları varsayılana çevirir
  function restore(json) {
    var s = defaults(), d;
    try { d = JSON.parse(json); } catch (e) { return s; }
    if (!d || typeof d !== 'object') return s;
    if (Array.isArray(d.drawn)) {
      s.drawn = d.drawn.filter(function (n, i, a) { return isStone(n) && a.indexOf(n) === i; });
    }
    if (MODES.indexOf(d.mode) >= 0) s.mode = d.mode;
    if (INTERVALS.indexOf(d.interval) >= 0) s.interval = d.interval;
    ['sound', 'voice', 'quips', 'light'].forEach(function (k) {
      if (typeof d[k] === 'boolean') s[k] = d[k];
    });
    return s;
  }

  // Oyuncunun okuduğu sayıları çıkanlarla karşılaştırır
  function check(numbers, drawn) {
    var hit = [], miss = [];
    numbers.forEach(function (n) { (drawn.indexOf(n) >= 0 ? hit : miss).push(n); });
    miss.sort(function (a, b) { return a - b; });
    return { hit: hit, miss: miss };
  }

  var api = {
    TOTAL: TOTAL, MODES: MODES, INTERVALS: INTERVALS, randomInt: randomInt, remaining: remaining,
    pick: pick, toWords: toWords, defaults: defaults, restore: restore, check: check
  };
  root.Game = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
