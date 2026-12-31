/* Konfeti + havai fişek (canvas, yalnızca kutlamada çalışır) ve kar (CSS transform) */
(function () {
  'use strict';

  var canvas = document.getElementById('fx'), g = canvas.getContext('2d');
  var COLORS = ['#f4b942', '#d7263d', '#fbf6e9', '#3fae7a', '#ffd97a'];
  var parts = [], raf = 0, last = 0, timers = [];

  function rand(a, b) { return a + Math.random() * (b - a); }

  function confetti(x, y, count, spread) {
    var u = canvas.height / 100;
    for (var i = 0; i < count; i++) {
      var a = -Math.PI / 2 + rand(-spread, spread), v = rand(60, 130) * u;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(2.2, 3.6), age: 0, drag: 1.6,
        gravity: 75 * u, w: rand(1, 2) * u, h: rand(0.6, 1.2) * u, rot: rand(0, 6), spin: rand(-9, 9),
        color: COLORS[i % COLORS.length]
      });
    }
  }

  function firework(x, y, count) {
    var u = canvas.height / 100, color = COLORS[Math.floor(Math.random() * COLORS.length)];
    for (var i = 0; i < count; i++) {
      var a = i / count * Math.PI * 2, v = rand(28, 42) * u, s = rand(0.45, 0.7) * u;
      parts.push({
        x: x, y: y, vx: Math.cos(a) * v, vy: Math.sin(a) * v, life: rand(0.9, 1.5), age: 0, drag: 1.8,
        gravity: 16 * u, w: s, h: s, rot: 0, spin: 0, color: color
      });
    }
  }

  function frame(now) {
    var dt = Math.min((now - last) / 1000, 0.05);
    last = now;
    g.setTransform(1, 0, 0, 1, 0, 0);
    g.clearRect(0, 0, canvas.width, canvas.height);
    parts = parts.filter(function (p) { return p.age < p.life && p.y < canvas.height + 40; });
    parts.forEach(function (p) {
      p.age += dt;
      p.vx -= p.vx * p.drag * dt;
      p.vy += (p.gravity - p.vy * p.drag) * dt;
      p.x += p.vx * dt;
      p.y += p.vy * dt;
      p.rot += p.spin * dt;
      g.globalAlpha = Math.max(0, Math.min(1, (p.life - p.age) * 2));
      g.fillStyle = p.color;
      g.setTransform(Math.cos(p.rot), Math.sin(p.rot), -Math.sin(p.rot), Math.cos(p.rot), p.x, p.y);
      g.fillRect(-p.w / 2, -p.h / 2, p.w, p.h);
    });
    g.globalAlpha = 1;
    raf = parts.length ? requestAnimationFrame(frame) : 0;
  }

  function run() {
    if (raf) return;
    last = performance.now();
    raf = requestAnimationFrame(frame);
  }

  function stop() {
    timers.forEach(clearTimeout);
    timers = [];
    parts = [];
  }

  function celebrate(big, light) {
    stop();
    // 4K ekranda bile en fazla 1280 piksel genişlikte çiz: zayıf TV'ler için
    var k = Math.min(1, 1280 / window.innerWidth);
    canvas.width = window.innerWidth * k;
    canvas.height = window.innerHeight * k;
    var W = canvas.width, H = canvas.height, n = light ? 25 : big ? 90 : 60;
    confetti(W * 0.1, H, n, 0.5);
    confetti(W * 0.9, H, n, 0.5);
    run();
    if (light) return;
    for (var i = 0; i < (big ? 9 : 3); i++) {
      timers.push(setTimeout(function () {
        firework(rand(W * 0.12, W * 0.88), rand(H * 0.12, H * 0.5), 36);
        run();
      }, 250 + i * 380));
    }
    if (big) timers.push(setTimeout(function () { confetti(W / 2, H, 90, 0.8); run(); }, 1400));
  }

  function snow(on) {
    var box = document.getElementById('snow');
    box.textContent = '';
    if (!on) return;
    for (var i = 0; i < 26; i++) {
      var f = document.createElement('i'), size = rand(0.4, 1.1), dur = rand(14, 30);
      f.style.cssText = 'left:' + rand(0, 100) + '%;width:' + size + 'rem;height:' + size + 'rem;opacity:' +
        rand(0.15, 0.5) + ';animation-duration:' + dur + 's;animation-delay:-' + rand(0, dur) + 's';
      box.appendChild(f);
    }
  }

  window.Fx = { celebrate: celebrate, stop: stop, snow: snow };
})();
