/* Kart kodu -> kart. Aynı kod her cihazda aynı kartı üretir; bu yüzden sunucu gerekmez.
   DİKKAT: Üretim algoritması değişirse telefonlardaki eski kartlar TV'de farklı çıkar. */
(function (root) {
  'use strict';

  var ABC = '23456789ABCDEFGHJKMNPQRSTUVWXYZ'; // karışan 0/O, 1/I/L yok; uzunluk 31 (asal)
  var LEN = 5; // 4 karakter tohum + 1 kontrol karakteri

  function checkChar(seed) {
    var sum = 0;
    for (var i = 0; i < seed.length; i++) sum += (i + 1) * (ABC.indexOf(seed[i]) + 1);
    return ABC[sum % ABC.length];
  }

  function newCode(randomInt) {
    var s = '';
    for (var i = 0; i < LEN - 1; i++) s += ABC[randomInt(ABC.length)];
    return s + checkChar(s);
  }

  // Geçerliyse düzeltilmiş kodu, değilse null döndürür
  function normalize(code) {
    var c = String(code || '').replace(/[\s#-]/g, '').replace(/[ıi]/g, 'I').toUpperCase();
    if (c.length !== LEN) return null;
    for (var i = 0; i < LEN; i++) if (ABC.indexOf(c[i]) < 0) return null;
    return checkChar(c.slice(0, -1)) === c[LEN - 1] ? c : null;
  }

  function generator(code) { // FNV-1a tohum + mulberry32
    var h = 2166136261;
    for (var i = 0; i < code.length; i++) h = Math.imul(h ^ code.charCodeAt(i), 16777619);
    return function (max) {
      h = (h + 0x6D2B79F5) | 0;
      var t = Math.imul(h ^ (h >>> 15), 1 | h);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return Math.floor(((t ^ (t >>> 14)) >>> 0) / 4294967296 * max);
    };
  }

  function shuffle(a, rnd) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = rnd(i + 1), t = a[i];
      a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  // 3 satır x 9 sütun; satır başına 5 sayı, her sütunda en az 1. Boş kutu = 0
  function fromCode(code) {
    var rnd = generator(code), cols = [0, 1, 2, 3, 4, 5, 6, 7, 8], rows, c, r;
    do {
      rows = [0, 1, 2].map(function () { return shuffle(cols.slice(), rnd).slice(0, 5); });
    } while (!cols.every(function (x) {
      return rows.some(function (row) { return row.indexOf(x) >= 0; });
    }));

    var grid = [0, 1, 2].map(function () { return [0, 0, 0, 0, 0, 0, 0, 0, 0]; });
    for (c = 0; c < 9; c++) {
      var pool = [], lo = c === 0 ? 1 : c * 10, hi = c === 8 ? 90 : c * 10 + 9;
      for (var n = lo; n <= hi; n++) pool.push(n);
      var used = [0, 1, 2].filter(function (i) { return rows[i].indexOf(c) >= 0; });
      var nums = shuffle(pool, rnd).slice(0, used.length).sort(function (a, b) { return a - b; });
      for (r = 0; r < used.length; r++) grid[used[r]][c] = nums[r];
    }
    return grid;
  }

  // Tamamı `drawn` içinde olan satır sayısı (0-3)
  function fullRows(grid, drawn) {
    return grid.filter(function (row) {
      return row.every(function (n) { return !n || drawn.indexOf(n) >= 0; });
    }).length;
  }

  var api = { ABC: ABC, LEN: LEN, newCode: newCode, normalize: normalize, fromCode: fromCode, fullRows: fullRows };
  root.Card = api;
  if (typeof module !== 'undefined') module.exports = api;
})(typeof globalThis !== 'undefined' ? globalThis : window);
