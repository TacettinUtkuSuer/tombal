(function () {
  'use strict';
  var KEY = 'tombala-kart-v1';
  var $ = function (id) { return document.getElementById(id); };
  var code = null, marks = [], grid;

  try {
    var d = JSON.parse(localStorage.getItem(KEY));
    code = Card.normalize(d.code);
    if (Array.isArray(d.marks)) marks = d.marks;
  } catch (e) { /* ilk açılış */ }

  function save() {
    try { localStorage.setItem(KEY, JSON.stringify({ code: code, marks: marks })); } catch (e) { /* kayıt kapalı */ }
  }

  function status() {
    $('status').textContent = ['', '1. Çinko!', '2. Çinko!', 'Tombala!'][Card.fullRows(grid, marks)];
  }

  function build() {
    grid = Card.fromCode(code);
    var nums = [].concat.apply([], grid);
    marks = marks.filter(function (n) { return n && nums.indexOf(n) >= 0; });
    $('code').textContent = code;
    $('card').textContent = '';
    nums.forEach(function (n) {
      var el = document.createElement(n ? 'button' : 'span');
      if (n) {
        el.textContent = n;
        el.setAttribute('aria-pressed', marks.indexOf(n) >= 0);
        el.addEventListener('click', function () {
          var i = marks.indexOf(n);
          if (i < 0) marks.push(n); else marks.splice(i, 1);
          el.setAttribute('aria-pressed', i < 0);
          save();
          status();
        });
      }
      $('card').appendChild(el);
    });
    save();
    status();
  }

  $('newCard').addEventListener('click', function () { $('dlg').returnValue = ''; $('dlg').showModal(); });
  $('dlg').addEventListener('close', function () {
    if ($('dlg').returnValue !== 'yes') return;
    code = Card.newCode(Game.randomInt);
    marks = [];
    build();
  });

  if (!code) { code = Card.newCode(Game.randomInt); marks = []; }
  build();
})();
