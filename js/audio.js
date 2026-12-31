/* Efektler Web Audio ile üretilir. Anons: audio/N.mp3; dosya çalınamazsa tarayıcının Türkçe sesi */
(function () {
  'use strict';

  var LOUDNESS = 2.6; // efekt kazancı; tepeleri aşağıdaki sınırlayıcı tutar
  var ctx = null, master = null, noiseBuf = null, muted = false;
  var player = null, finish = null;
  var synth = window.speechSynthesis || null;

  // İlk kullanıcı dokunuşunda çağrılmalı (otomatik oynatma kısıtı)
  function unlock() {
    if (!ctx) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (AC) {
        ctx = new AC();
        master = ctx.createGain();
        master.gain.value = muted ? 0 : LOUDNESS;
        var limiter = ctx.createDynamicsCompressor();
        limiter.threshold.value = -10;
        limiter.knee.value = 6;
        limiter.ratio.value = 20;
        limiter.attack.value = 0.002;
        limiter.release.value = 0.15;
        master.connect(limiter);
        limiter.connect(ctx.destination);
        noiseBuf = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
        var d = noiseBuf.getChannelData(0);
        for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
      }
    }
    if (ctx && ctx.state !== 'running') ctx.resume();
  }

  function envelope(t, peak, attack, dur) {
    var g = ctx.createGain();
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(peak, t + attack);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    g.connect(master);
    return g;
  }

  function tone(freq, at, dur, peak, type) {
    var t = ctx.currentTime + at, o = ctx.createOscillator();
    o.type = type || 'sine';
    o.frequency.value = freq;
    o.connect(envelope(t, peak, 0.008, dur));
    o.start(t);
    o.stop(t + dur + 0.05);
  }

  function noise(at, dur, peak, freq, q) {
    var t = ctx.currentTime + at, s = ctx.createBufferSource(), f = ctx.createBiquadFilter();
    s.buffer = noiseBuf;
    f.type = 'bandpass';
    f.frequency.value = freq;
    f.Q.value = q;
    s.connect(f);
    f.connect(envelope(t, peak, 0.002, dur));
    s.start(t, Math.random() * 0.5, dur + 0.05);
  }

  function ready() { return ctx && !muted; }

  function rattle(sec) { // ahşap taş tıkırtısı
    if (!ready()) return;
    for (var at = 0; at < sec; at += 0.03 + Math.random() * 0.05) {
      noise(at, 0.05, 0.5 + Math.random() * 0.5, 900 + Math.random() * 1500, 7);
    }
  }

  function ding() {
    if (!ready()) return;
    tone(1046.5, 0, 1.3, 0.32);
    tone(2093, 0, 0.8, 0.12);
    tone(3140, 0, 0.4, 0.06);
    tone(1568, 0.09, 1.2, 0.2);
  }

  function fanfare(big) {
    if (!ready()) return;
    var notes = big
      ? [[523, 0], [523, 0.15], [523, 0.3], [698, 0.45], [880, 0.75], [784, 1.05], [880, 1.2], [1046, 1.35]]
      : [[523, 0], [659, 0.13], [784, 0.26], [1046, 0.39]];
    notes.forEach(function (n, i) {
      var dur = i === notes.length - 1 ? 1.2 : 0.3;
      tone(n[0], n[1], dur, 0.13, 'sawtooth');
      tone(n[0] / 2, n[1], dur, 0.12, 'triangle');
    });
    var claps = big ? 4 : 1.8; // alkış
    for (var at = 0.3; at < claps; at += big ? 0.02 : 0.035) {
      noise(at + Math.random() * 0.02, 0.06, 0.3 * (1 - at / claps * 0.7), 1000 + Math.random() * 1400, 1.2);
    }
  }

  function turkishVoice() {
    if (!synth || !window.SpeechSynthesisUtterance) return null;
    return synth.getVoices().filter(function (v) { return /^tr/i.test(v.lang); })[0] || null;
  }
  if (synth) synth.getVoices(); // sesler geç yüklenir, listeyi şimdiden iste

  function stopSpeech() {
    var f = finish;
    if (synth) synth.cancel();
    if (player) player.pause();
    if (f) f();
  }

  // Sırayla okur: items = [{ file: 'audio/7.mp3', text: 'Yedi!' }, ...]
  // Anons bitince, kesilince ya da başarısız olunca çözülür
  function say(items) {
    stopSpeech();
    if (muted) return Promise.resolve();
    return new Promise(function (resolve) {
      var guard, i = -1;
      function done() {
        if (finish !== done) return;
        finish = null;
        clearTimeout(guard);
        resolve();
      }
      function next() {
        if (finish !== done) return;
        clearTimeout(guard);
        var item = items[++i], step = i, failed = false;
        if (!item) return done();
        function ended() { if (step === i) next(); }
        function browserVoice() {
          if (failed || step !== i || finish !== done) return;
          failed = true;
          var voice = turkishVoice();
          if (!voice) return next();
          var u = new SpeechSynthesisUtterance(item.text);
          u.voice = voice;
          u.lang = voice.lang;
          u.rate = 0.9;
          u.onend = u.onerror = ended;
          say.current = u; // Chrome, referansı tutulmayan konuşmayı yarıda bırakabiliyor
          synth.speak(u);
        }
        guard = setTimeout(ended, 7000); // bazı TV'lerde bitiş olayı hiç gelmiyor
        if (!player) player = new Audio();
        player.onended = ended;
        player.onerror = browserVoice;
        player.src = item.file;
        var p = player.play();
        if (p && p.catch) p.catch(browserVoice);
      }
      finish = done;
      next();
    });
  }

  window.Sound = {
    unlock: unlock, rattle: rattle, ding: ding, fanfare: fanfare, say: say, stopSpeech: stopSpeech,
    setMuted: function (m) {
      muted = m;
      if (master) master.gain.value = m ? 0 : LOUDNESS;
      if (m) stopSpeech();
    }
  };
})();
