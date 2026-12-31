const test = require('node:test');
const assert = require('node:assert');
const Game = require('../js/game.js');
const Card = require('../js/card.js');

test('90 çekilişte her taş tam bir kez çıkar, sonra torba boşalır', () => {
  const drawn = [];
  for (let i = 0; i < 90; i++) drawn.push(Game.pick(drawn));
  assert.deepStrictEqual([...drawn].sort((a, b) => a - b), Array.from({ length: 90 }, (_, i) => i + 1));
  assert.strictEqual(Game.pick(drawn), null);
});

test('randomInt sınırlar içinde ve dengeli', () => {
  const c = Array(90).fill(0);
  for (let i = 0; i < 90000; i++) c[Game.randomInt(90)]++;
  assert.ok(Math.min(...c) > 800 && Math.max(...c) < 1200);
});

test('Türkçe okunuş', () => {
  assert.strictEqual(Game.toWords(78), 'Yetmiş sekiz');
  assert.strictEqual(Game.toWords(2), 'İki');
  assert.strictEqual(Game.toWords(3), 'Üç');
  assert.strictEqual(Game.toWords(90), 'Doksan');
});

test('kayıt geri yüklenir, bozuk veri temizlenir', () => {
  const s = Object.assign(Game.defaults(), { drawn: [5, 90], mode: 'auto', interval: 8, sound: false });
  assert.deepStrictEqual(Game.restore(JSON.stringify(s)), s);
  assert.deepStrictEqual(Game.restore('{bozuk'), Game.defaults());
  assert.deepStrictEqual(Game.restore(null), Game.defaults());
  assert.deepStrictEqual(Game.restore('{"drawn":[1,1,0,91,"4",7.5,8],"mode":"x","interval":1}').drawn, [1, 8]);
});

test('kontrol çıkan ve çıkmayanı ayırır', () => {
  assert.deepStrictEqual(Game.check([9, 1, 4], [1, 2]), { hit: [1], miss: [4, 9] });
});

test('kartlar tombala kurallarına uyar ve koddan aynen üretilir', () => {
  for (let i = 0; i < 3000; i++) {
    const code = Card.newCode(Game.randomInt);
    const g = Card.fromCode(code);
    assert.deepStrictEqual(g, Card.fromCode(Card.normalize(code.toLowerCase())));
    g.forEach((row) => assert.strictEqual(row.filter(Boolean).length, 5));
    assert.strictEqual(new Set(g.flat().filter(Boolean)).size, 15);
    for (let c = 0; c < 9; c++) {
      const col = g.map((r) => r[c]).filter(Boolean);
      assert.ok(col.length >= 1);
      col.forEach((n, k) => {
        assert.ok(n >= (c ? c * 10 : 1) && n <= (c === 8 ? 90 : c * 10 + 9));
        if (k) assert.ok(n > col[k - 1]);
      });
    }
  }
});

test('üretim algoritması sabit kalır (eski kartlar bozulmasın)', () => {
  assert.strictEqual(Card.normalize('AAAA' + 'zzz'), null);
  assert.strictEqual(JSON.stringify(Card.fromCode('K7F2X')), SNAPSHOT);
});
const SNAPSHOT = '[[0,13,21,0,0,56,66,0,89],[0,18,22,0,40,57,0,74,0],[2,0,23,39,0,59,0,78,0]]';

test('tek harf hatası ve yer değişimi yakalanır', () => {
  for (let i = 0; i < 300; i++) {
    const code = Card.newCode(Game.randomInt);
    for (let p = 0; p < 5; p++) {
      for (const ch of Card.ABC) {
        if (ch !== code[p]) assert.strictEqual(Card.normalize(code.slice(0, p) + ch + code.slice(p + 1)), null);
      }
    }
    if (code[0] !== code[1]) assert.strictEqual(Card.normalize(code[1] + code[0] + code.slice(2)), null);
  }
});

test('dolu satır sayısı', () => {
  const g = Card.fromCode('K7F2X');
  const row = (i) => g[i].filter(Boolean);
  assert.strictEqual(Card.fullRows(g, []), 0);
  assert.strictEqual(Card.fullRows(g, row(1)), 1);
  assert.strictEqual(Card.fullRows(g, [...row(0), ...row(1), ...row(2)]), 3);
});

test('her sayının ve esprinin ses dosyası var', () => {
  require('../js/quips.js');
  const names = Array.from({ length: 90 }, (_, i) => String(i + 1)).concat(Object.keys(QUIPS).map((n) => 'espri-' + n));
  names.forEach((n) => assert.ok(require('node:fs').statSync(`${__dirname}/../audio/${n}.mp3`).size > 1000, n));
});
