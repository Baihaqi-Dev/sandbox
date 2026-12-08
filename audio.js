/* audio.js — semua efek suara dan musik latar, dibuat langsung lewat WebAudio (tanpa file suara).
   Dipakai story.js lewat window.Sfx. Semua fungsi aman dipanggil walau suara dimatikan. */
(function () {
  'use strict';
  var AC = null, master = null, on = true, loops = {}, amb = { name: null, timer: 0 }, noiseBuf = null;

  function ctx() {
    if (!on) return null;
    try {
      if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination); }
      if (AC.state === 'suspended') AC.resume();
    } catch (e) { AC = null; }
    return AC;
  }
  function buf() {
    var a = AC;
    if (!noiseBuf) { noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate); var d = noiseBuf.getChannelData(0); for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    return noiseBuf;
  }
  // nada tunggal: f0 -> f1 selama dur
  function tone(f0, f1, dur, type, vol, delay) {
    var a = ctx(); if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime + (delay || 0);
    o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + Math.min(0.02, dur / 3)); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  // derau berfilter; fade: true = mengecil, 'in' = membesar
  function noise(dur, vol, freq, q, type, delay, fade) {
    var a = ctx(); if (!a) return;
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), t = a.currentTime + (delay || 0);
    s.buffer = buf(); s.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq || 1000; f.Q.value = q || 1;
    if (fade === 'in') { g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(Math.max(0.0002, vol), t + dur * 0.8); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    else { g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); }
    s.connect(f); f.connect(g); g.connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
  }
  function loopNoise(name, freq, q, vol, type, lfoHz, lfoDepth) {
    var a = ctx(); if (!a || loops[name]) return;
    var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), nodes = [s];
    s.buffer = buf(); s.loop = true; f.type = type || 'bandpass'; f.frequency.value = freq; f.Q.value = q || 1; g.gain.value = vol;
    if (lfoHz) { var l = a.createOscillator(), lg = a.createGain(); l.frequency.value = lfoHz; lg.gain.value = lfoDepth || vol * 0.6; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l); }
    s.connect(f); f.connect(g); g.connect(master); s.start();
    loops[name] = { nodes: nodes, gain: g };
  }
  function loopOsc(name, freqs, type, vol, lfoHz) {
    var a = ctx(); if (!a || loops[name]) return;
    var g = a.createGain(), nodes = []; g.gain.value = vol; g.connect(master);
    freqs.forEach(function (f) { var o = a.createOscillator(); o.type = type; o.frequency.value = f; o.detune.value = (Math.random() - 0.5) * 12; o.connect(g); o.start(); nodes.push(o); });
    if (lfoHz) { var l = a.createOscillator(), lg = a.createGain(); l.frequency.value = lfoHz; lg.gain.value = vol * 0.5; l.connect(lg); lg.connect(g.gain); l.start(); nodes.push(l); }
    loops[name] = { nodes: nodes, gain: g };
  }
  function stopLoop(name) {
    var l = loops[name]; if (!l) return;
    var a = AC; try { l.gain.gain.setTargetAtTime(0.0001, a.currentTime, 0.4); } catch (e) {}
    setTimeout(function () { l.nodes.forEach(function (n) { try { n.stop(); } catch (e) {} }); }, 1800);
    delete loops[name];
  }
  function setLoopVol(name, v) { var l = loops[name]; if (l && AC) l.gain.gain.setTargetAtTime(v, AC.currentTime, 0.3); }

  var Sfx = {
    unlock: ctx,
    setOn: function (v) { on = !!v; if (!on) { Sfx.ambience(null); Sfx.gamelan(null); } },
    isOn: function () { return on; },
    tone: tone, noise: noise,

    /* ---- langkah & tubuh ---- */
    step: function (run, vol) { noise(0.09, (run ? 0.22 : 0.12) * (vol || 1), run ? 420 : 300, 0.8, 'lowpass'); tone(run ? 95 : 80, 45, 0.08, 'sine', 0.1 * (vol || 1)); },
    thud: function (vol) { tone(70, 28, 0.28, 'sine', 0.7 * vol); noise(0.2, 0.3 * vol, 160, 0.7, 'lowpass'); },
    heartbeat: function (v) { tone(62, 38, 0.14, 'sine', 0.55 * v); tone(58, 36, 0.14, 'sine', 0.4 * v, 0.17); },
    breath: function (v) { noise(1.1, 0.12 * v, 900, 0.6, 'bandpass', 0, 'in'); },
    gasp: function () { noise(0.35, 0.28, 1800, 0.7, 'bandpass', 0, 'in'); },
    tired: function () { noise(0.7, 0.16, 700, 0.5, 'bandpass', 0, 'in'); },

    /* ---- hantu & monster ---- */
    whisper: function (v) { // bisikan: derau bandpass bergeser seperti vokal
      v = v || 1;
      [0, 0.28, 0.6, 0.95].forEach(function (d, n) { noise(0.32, 0.2 * v, [1700, 2400, 1300, 2000][n], 4, 'bandpass', d, 'in'); });
    },
    growl: function (v) { v = v || 1; tone(70, 38, 1.1, 'sawtooth', 0.28 * v); tone(76, 34, 1.1, 'square', 0.14 * v); noise(1.0, 0.22 * v, 220, 1.2, 'lowpass', 0, 'in'); },
    scream: function (v) { v = v || 1; tone(1300, 500, 0.9, 'sawtooth', 0.2 * v); tone(1900, 700, 0.9, 'square', 0.1 * v); noise(0.9, 0.3 * v, 2600, 1.5, 'bandpass'); },
    lunge: function () { tone(260, 80, 0.6, 'sawtooth', 0.2); noise(0.5, 0.3, 500, 1, 'bandpass', 0, 'in'); },
    jump1: function () { noise(0.5, 0.45, 1800, 1, 'bandpass'); tone(700, 110, 0.5, 'sawtooth', 0.25); tone(80, 40, 0.5, 'square', 0.3); },
    jump2: function () { noise(1.0, 0.6, 700, 0.8, 'bandpass'); tone(950, 45, 1.0, 'sawtooth', 0.38); tone(150, 38, 1.2, 'square', 0.3); tone(1250, 600, 0.8, 'sawtooth', 0.15, 0.1); },
    stinger: function () { tone(110, 100, 1.6, 'sawtooth', 0.12); tone(116, 104, 1.6, 'sawtooth', 0.1); tone(164, 150, 1.4, 'sine', 0.1); noise(1.4, 0.12, 3000, 2, 'bandpass', 0, 'in'); },
    warga: function () { tone(520, 500, 1.2, 'sine', 0.05); tone(780, 760, 1.2, 'sine', 0.035); Sfx.whisper(0.7); },

    /* ---- lingkungan & benda ---- */
    creak: function () { tone(200, 90, 0.9, 'sawtooth', 0.07); tone(210, 100, 0.8, 'square', 0.04, 0.05); },
    knock: function () { [0, 0.25, 0.55].forEach(function (d) { tone(160, 70, 0.08, 'square', 0.3, d); noise(0.06, 0.25, 600, 1, 'lowpass', d); }); },
    drip: function () { tone(1800, 900, 0.12, 'sine', 0.1); tone(900, 450, 0.2, 'sine', 0.05, 0.1); },
    crow: function () { tone(520, 320, 0.25, 'sawtooth', 0.08); tone(500, 290, 0.3, 'sawtooth', 0.08, 0.3); },
    bell: function (v) { v = v || 1; [220, 331, 552, 777, 1190].forEach(function (f, n) { tone(f, f * 0.99, 3.2 - n * 0.4, 'sine', (0.2 - n * 0.03) * v); }); },
    chime: function () { tone(880, 880, 0.5, 'sine', 0.12); tone(1320, 1320, 0.7, 'sine', 0.1, 0.14); tone(1760, 1760, 0.9, 'sine', 0.06, 0.3); },
    pickup: function () { tone(660, 990, 0.18, 'triangle', 0.14); tone(990, 1320, 0.3, 'triangle', 0.12, 0.12); },
    paper: function () { noise(0.3, 0.18, 4200, 0.8, 'highpass'); },
    radioOn: function () { noise(0.5, 0.2, 2000, 3, 'bandpass'); tone(1000, 1000, 0.08, 'square', 0.06); },
    radioStatic: function (d) { noise(d || 0.6, 0.14, 2600, 2, 'bandpass', 0, 'in'); },
    radioBlip: function () { tone(1400, 1400, 0.07, 'square', 0.05); },
    siren: function () { [0, 0.5, 1, 1.5, 2, 2.5].forEach(function (d, n) { tone(n % 2 ? 520 : 760, n % 2 ? 760 : 520, 0.5, 'sawtooth', 0.09, d); }); },
    clank: function () { tone(180, 60, 0.5, 'square', 0.25); noise(0.5, 0.35, 900, 3, 'bandpass'); [0, 0.2].forEach(function (d) { tone(2400, 1800, 0.25, 'sine', 0.06, d); }); },
    gateOpen: function () { Sfx.clank(); tone(70, 55, 3, 'sawtooth', 0.12); noise(3, 0.14, 300, 1, 'lowpass', 0.1); },
    glass: function () { for (var i = 0; i < 9; i++) tone(2400 + Math.random() * 3000, 1500, 0.25, 'sine', 0.07, i * 0.02); noise(0.4, 0.3, 5000, 1, 'highpass'); },
    hum: function (level) { loopOsc('hum', [55, 82.5, 110], 'sawtooth', 0.02 + level * 0.05, 3 + level * 4); },
    humStop: function () { stopLoop('hum'); },
    humLevel: function (v) { setLoopVol('hum', 0.02 + v * 0.06); },
    win: function () { [523, 659, 784, 1047].forEach(function (f, n) { tone(f, f, 1.2, 'triangle', 0.12, n * 0.22); }); },
    lose: function () { [330, 262, 196, 131].forEach(function (f, n) { tone(f, f * 0.97, 1.2, 'sawtooth', 0.09, n * 0.3); }); },
    title: function () { tone(55, 50, 3, 'sine', 0.5); tone(110, 100, 3, 'sawtooth', 0.08); noise(2.5, 0.2, 400, 1, 'lowpass', 0, 'in'); },

    /* ---- backsound gamelan (slendro sintetis) ---- */
    gamelan: function (mode) {
      clearTimeout(Sfx._gm); Sfx._gmMode = mode;
      if (!mode || !ctx()) return;
      var S = [196, 220, 261.6, 293.7, 349.2, 392, 440, 523.2], beat = 0, step = mode === 'dark' ? 1.35 : 0.8, vol = mode === 'dark' ? 0.05 : 0.07, last = 3;
      (function next() {
        Sfx._gm = setTimeout(function () {
          if (Sfx._gmMode !== mode) return;
          if (beat % 8 === 0) { tone(73.4, 70, 3.5, 'sine', vol * 1.8); tone(147, 140, 2.5, 'triangle', vol * 0.5); } // gong
          if (beat % 4 === 2) tone(98, 95, 1.2, 'sine', vol * 1.1); // kempul
          last = Math.max(0, Math.min(S.length - 1, last + [-2, -1, -1, 0, 1, 1, 2][Math.floor(Math.random() * 7)]));
          if (mode === 'calm' || Math.random() < 0.7) { var f = S[last]; tone(f, f, 1.4, 'triangle', vol); tone(f * 2.01, f * 2, 0.8, 'sine', vol * 0.35); } // saron
          if (beat % 2 === 0 && mode === 'calm') { var f2 = S[(last + 3) % S.length] * 2; tone(f2, f2, 0.5, 'sine', vol * 0.4, 0.25); } // peking
          beat++; next();
        }, step * 1000);
      })();
    },
    /* ---- suasana per bab: angin, jangkrik, musik latar, kejadian acak ---- */
    ambience: function (name) {
      clearTimeout(amb.timer); amb.name = name;
      ['wind', 'bed', 'bed2', 'cricket', 'choir', 'hum'].forEach(stopLoop);
      if (!name || !ctx()) return;
      loopNoise('wind', 380, 0.6, 0.05, 'lowpass', 0.11, 0.03);
      if (name === 'ch1') { loopOsc('bed', [49, 51.2], 'sine', 0.05, 0); loopOsc('bed2', [98.4], 'triangle', 0.012, 0.07); }
      if (name === 'ch2') { loopOsc('bed', [41.2, 43], 'sine', 0.06, 0); loopNoise('cricket', 120, 0.4, 0.04, 'lowpass', 0.2, 0.02); }
      if (name === 'ch3') { loopOsc('bed', [55, 58], 'sine', 0.06, 0); loopOsc('choir', [220, 277, 330, 415], 'sine', 0.012, 0.18); }
      var events = { ch1: ['creak', 'crow', 'drip', 'knock', 'whisper'], ch2: ['whisper', 'drip', 'knock', 'creak', 'bell'], ch3: ['whisper', 'creak', 'knock', 'crow', 'drip'] }[name];
      (function next() {
        amb.timer = setTimeout(function () {
          if (amb.name !== name) return;
          var e = events[Math.floor(Math.random() * events.length)];
          if (e === 'bell') Sfx.bell(0.25); else Sfx[e](e === 'whisper' ? 0.6 : 1);
          if (name === 'ch1' && Math.random() < 0.5) { tone(3600 + Math.random() * 800, 3600, 0.06, 'sine', 0.025); tone(3700, 3700, 0.06, 'sine', 0.025, 0.1); } // jangkrik
          next();
        }, 5000 + Math.random() * 9000);
      })();
    }
  };
  window.Sfx = Sfx;
})();
