/* story.js — cerita "KABUR DARI SOSOK HITAM": cutscene, subtitle, jumpscare, monster, kunci, gerbang.
   Jalannya: intro -> cari 3 kunci tua (monster aktif sejak kunci pertama) -> lari ke gerbang -> ending.
   Host room (pemain pertama) menggerakkan monster dan menyiarkan posisinya; tiap pemain mengurus dirinya sendiri
   (ambil kunci, tertangkap, lolos) lalu memberi tahu yang lain. */
(function () {
  'use strict';
  var KEYS = [{ x: 2, z: -78 }, { x: -27, z: 20 }, { x: 27, z: 75 }];
  var GATE = { x: 0, z: 132 }, SPAWN = { x: 0, z: -118 };
  var MON_SPEED = [0, 4.4, 5.4, 6.2], CATCH = 1.7, PICK = 2.4;
  var RUN = 8.6, WALK = 4.6, TIRED = 3.4, STAM = 5;
  var NARATOR = 'Narator', NC = '#94a3b8';

  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); };
    var now = function () { return performance.now() / 1000; };
    var st = { on: false, keys: [false, false, false], out: {}, esc: {}, caught: false, escaped: false, done: false };
    var cut = null, subTimer = 0, stamina = STAM, tired = false, soundOn = true;
    var mon = { on: false, x: 0, z: 0, r: 0, tx: 0, tz: 0, lunge: 0, nextLunge: 0, sent: 0, seen: false };
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var figure = null, keyMeshes = [], gate = null, beat = 0, tAcc = 0;

    /* ================= SUARA (WebAudio) ================= */
    var AC = null, master = null, drone = [];
    function audio() {
      if (!soundOn) return null;
      try {
        if (!AC) { AC = new (window.AudioContext || window.webkitAudioContext)(); master = AC.createGain(); master.gain.value = 0.9; master.connect(AC.destination); }
        if (AC.state === 'suspended') AC.resume();
      } catch (e) { AC = null; }
      return AC;
    }
    function tone(f0, f1, dur, type, vol) {
      var a = audio(); if (!a) return;
      var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
      o.type = type || 'sine'; o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(1, f1), t + dur);
      g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
      o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.05);
    }
    function noise(dur, vol, freq) {
      var a = audio(); if (!a) return;
      var n = Math.floor(a.sampleRate * dur), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0);
      for (var i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
      var s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
      s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq || 1200; g.gain.value = vol;
      s.connect(f); f.connect(g); g.connect(master); s.start();
    }
    function startDrone() {
      var a = audio(); if (!a || drone.length) return;
      [49, 51.2, 98.4].forEach(function (f, n) {
        var o = a.createOscillator(), g = a.createGain();
        o.type = n === 2 ? 'triangle' : 'sine'; o.frequency.value = f; g.gain.value = n === 2 ? 0.012 : 0.05;
        o.connect(g); g.connect(master); o.start(); drone.push(o);
      });
    }
    function stopDrone() { drone.forEach(function (o) { try { o.stop(); } catch (e) {} }); drone = []; }
    function heartbeat(v) { tone(62, 38, 0.14, 'sine', 0.55 * v); setTimeout(function () { tone(58, 36, 0.14, 'sine', 0.4 * v); }, 170); }
    function siren() { [0, 0.5, 1, 1.5].forEach(function (d, n) { setTimeout(function () { tone(n % 2 ? 520 : 760, n % 2 ? 760 : 520, 0.5, 'sawtooth', 0.09); }, d * 1000); }); }
    function chime() { tone(880, 880, 0.5, 'sine', 0.12); setTimeout(function () { tone(1320, 1320, 0.7, 'sine', 0.1); }, 140); }

    /* ================= TAMPILAN: subtitle, blackout, jumpscare ================= */
    function say(who, text, color, dur) {
      var el = $('sub'); el.textContent = '';
      if (who) { var b = document.createElement('b'); b.textContent = who + ': '; b.style.color = color || '#fde68a'; el.appendChild(b); }
      el.appendChild(document.createTextNode(text));
      el.style.opacity = 1; subTimer = dur || 4;
    }
    function hideSub() { $('sub').style.opacity = 0; subTimer = 0; }
    function blackout(pattern) { // pola [gelap, terang, gelap, ...] dalam ms
      var t = 0; pattern.forEach(function (ms, n) { var dark = n % 2 === 0; setTimeout(function () { $('fade').style.opacity = dark ? 1 : 0; }, t); t += ms; });
      setTimeout(function () { $('fade').style.opacity = 0; }, t);
    }
    var scareBusy = false;
    function scare(level, after) { // level 1 = sekilas, 2 = penuh
      if (scareBusy) { if (after) after(); return; }
      scareBusy = true;
      var cv = $('scare'), g = cv.getContext('2d'), dur = level > 1 ? 1.25 : 0.7, t0 = performance.now();
      cv.width = Math.min(innerWidth, 900); cv.height = Math.round(cv.width * innerHeight / innerWidth);
      cv.style.display = 'block'; cv.style.opacity = 1;
      if (level > 1) { noise(0.9, 0.55, 700); tone(900, 50, 0.9, 'sawtooth', 0.35); tone(140, 40, 1.1, 'square', 0.25); }
      else { noise(0.45, 0.35, 1500); tone(700, 120, 0.5, 'sawtooth', 0.22); }
      (function frame() {
        var k = (performance.now() - t0) / 1000 / dur;
        if (k >= 1) { cv.style.display = 'none'; scareBusy = false; if (after) after(); return; }
        face(g, cv.width, cv.height, k, 10 + k * 26 * level, level);
        requestAnimationFrame(frame);
      })();
    }
    function face(g, w, h, k, shake, level) {
      var cx = w / 2 + (Math.random() - 0.5) * shake, cy = h * 0.5 + (Math.random() - 0.5) * shake, s = h * (0.6 + 0.55 * k * (level > 1 ? 1.2 : 0.6));
      if (k < 0.12 && Math.random() < 0.5) { g.fillStyle = '#fff'; g.fillRect(0, 0, w, h); return; }
      g.fillStyle = '#000'; g.fillRect(0, 0, w, h);
      var gr = g.createRadialGradient(cx, cy, s * 0.1, cx, cy, s * 1.1);
      gr.addColorStop(0, '#3a0606'); gr.addColorStop(1, '#000'); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = '#030303'; g.strokeStyle = '#3b3b3b'; g.lineWidth = 3;
      g.beginPath(); g.ellipse(cx, cy, s * 0.5, s * 0.72, 0, 0, 6.3); g.fill(); g.stroke();
      g.shadowColor = '#fff'; g.shadowBlur = 24; g.fillStyle = '#fff';
      [-1, 1].forEach(function (d) { g.beginPath(); g.ellipse(cx + d * s * 0.19, cy - s * 0.2, s * 0.075, s * 0.17, d * 0.12, 0, 6.3); g.fill(); });
      g.shadowBlur = 0;
      var mw = s * 0.42, mh = s * (0.12 + 0.2 * k), my = cy + s * 0.28;
      g.fillStyle = '#000'; g.beginPath(); g.ellipse(cx, my, mw, mh, 0, 0, 6.3); g.fill();
      g.fillStyle = '#e5e5e5';
      for (var i = -5; i <= 5; i++) {
        var tx = cx + i * mw / 5.4;
        g.beginPath(); g.moveTo(tx - mw / 11, my - mh * 0.9); g.lineTo(tx, my - mh * 0.9 + mh * 0.55); g.lineTo(tx + mw / 11, my - mh * 0.9); g.fill();
        g.beginPath(); g.moveTo(tx - mw / 11, my + mh * 0.9); g.lineTo(tx, my + mh * 0.9 - mh * 0.55); g.lineTo(tx + mw / 11, my + mh * 0.9); g.fill();
      }
    }

    /* ================= CUTSCENE ================= */
    function play(script, camFn, done) {
      cut = { t: 0, i: 0, script: script, cam: camFn, done: done, len: script[script.length - 1].at + script[script.length - 1].dur + 0.8 };
      $('bars').classList.add('on'); $('btnSkip').classList.remove('hidden'); api.hudHide(true);
    }
    function endCut() {
      if (!cut) return;
      var d = cut.done; cut = null;
      $('bars').classList.remove('on'); $('btnSkip').classList.add('hidden'); hideSub(); api.hudHide(false);
      if (d) d();
    }
    $('btnSkip').onclick = endCut;
    function names() {
      var r = api.roster(), a = r[0] ? r[0].name : 'Kamu', b = r[1] ? r[1].name : 'Suara Radio';
      return { a: a, b: b, ac: '#fbbf24', bc: '#7dd3fc' };
    }
    function introScript() {
      var n = names();
      return [
        { at: 0.5, dur: 4.5, who: NARATOR, c: NC, text: 'Desa Kelam. Dulu ramai. Lalu pada suatu malam, semua warganya menghilang.' },
        { at: 5.5, dur: 4.5, who: NARATOR, c: NC, text: 'Kalian menerima surat tanpa nama: "Tiga kunci tua membuka gerbang. Pergilah sebelum fajar."' },
        { at: 10.5, dur: 3.5, who: n.a, c: n.ac, text: 'Sepi banget... semua lampunya mati.' },
        { at: 14.5, dur: 3.8, who: n.b, c: n.bc, text: 'Ayo cari tiga kunci itu, lalu pergi secepatnya.' },
        { at: 18.8, dur: 3.8, who: n.a, c: n.ac, text: 'Kamu dengar itu? Seperti ada yang menyeret kaki...' },
        { at: 23, dur: 4.2, who: NARATOR, c: NC, text: 'Jangan berlari tanpa arah. Sosok Hitam mengikuti suara napasmu.' }
      ];
    }
    function endingScript(n) {
      return [
        { at: 0.5, dur: 4, who: NARATOR, c: NC, text: 'Gerbang terbuka. Fajar menyingsing di balik bukit.' },
        { at: 5, dur: 3.6, who: n.a, c: n.ac, text: 'Kita... berhasil keluar.' },
        { at: 9, dur: 4.4, who: NARATOR, c: NC, text: 'Di belakang kalian, desa kembali sunyi. Seolah tak pernah ada apa-apa.' },
        { at: 14, dur: 3.6, who: NARATOR, c: NC, text: 'Sebelum pergi, kalian menoleh sekali lagi...' },
        { at: 18, dur: 5, who: NARATOR, c: '#f87171', text: '...di tengah gerbang berdiri Sosok Hitam. Ia tidak mengejar. Ia hanya tersenyum.' }
      ];
    }
    function updateCut(dt) {
      cut.t += dt;
      var s = cut.script;
      while (cut.i < s.length && cut.t >= s[cut.i].at) { var l = s[cut.i++]; say(l.who, l.text, l.c, l.dur); if (l.fx) l.fx(); }
      if (cut.t >= cut.len) endCut();
    }

    /* ================= DUNIA: kunci, gerbang, monster ================= */
    function build() {
      var gold = new T.MeshBasicMaterial({ color: 0xffd35a, fog: false });
      KEYS.forEach(function (k, n) {
        var g = new T.Group();
        var ring = new T.Mesh(new T.TorusGeometry(0.28, 0.07, 8, 14), gold); ring.position.y = 0.55; g.add(ring);
        var shaft = new T.Mesh(new T.BoxGeometry(0.1, 0.8, 0.1), gold); shaft.position.y = 0; g.add(shaft);
        [-0.22, -0.34].forEach(function (y) { var tooth = new T.Mesh(new T.BoxGeometry(0.26, 0.09, 0.09), gold); tooth.position.set(0.14, y, 0); g.add(tooth); });
        var beam = new T.Mesh(new T.CylinderGeometry(0.35, 0.35, 16, 10, 1, true), new T.MeshBasicMaterial({ color: 0xffd35a, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, fog: false }));
        beam.position.y = 7; g.add(beam);
        g.userData.base = api.height(k.x, k.z) + 1.3;
        g.position.set(k.x, g.userData.base, k.z); g.traverse(function (o) { if (o.isMesh) o.userData.noShadow = true; });
        group.add(g); keyMeshes.push(g);
      });
      // gerbang: dua tiang, lengkung, dan dua daun pagar
      var iron = new T.MeshLambertMaterial({ color: 0x1f2937 }), lampMat = new T.MeshBasicMaterial({ color: 0xdc2626, fog: false });
      gate = new T.Group(); gate.position.set(GATE.x, api.height(GATE.x, GATE.z), GATE.z);
      [-7, 7].forEach(function (x) { var p = new T.Mesh(new T.BoxGeometry(1.4, 8, 1.4), iron); p.position.set(x, 4, 0); gate.add(p); });
      var top = new T.Mesh(new T.BoxGeometry(16, 1, 1.2), iron); top.position.y = 8.2; gate.add(top);
      var lamp = new T.Mesh(new T.SphereGeometry(0.7, 10, 8), lampMat); lamp.position.y = 9.4; gate.add(lamp);
      gate.userData.lamp = lamp; gate.userData.doors = [-1, 1].map(function (side) {
        var d = new T.Group(); d.position.set(side * 6.2, 0, 0);
        for (var i = 0; i < 6; i++) { var bar = new T.Mesh(new T.BoxGeometry(0.18, 7, 0.18), iron); bar.position.set(-side * (0.3 + i * 1.0), 3.8, 0); d.add(bar); }
        var rail = new T.Mesh(new T.BoxGeometry(6.2, 0.2, 0.2), iron); rail.position.set(-side * 3.1, 6, 0); d.add(rail);
        gate.add(d); return d;
      });
      gate.userData.open = 0; group.add(gate);
      figure = window.Models.shadowFigure(); figure.visible = false; group.add(figure);
    }
    build();
    function setGateOpen(on) { st.gateOpen = on; if (gate) gate.userData.lamp.material.color.setHex(on ? 0x22c55e : 0xdc2626); }
    function gateReady() { return st.keys.every(Boolean); }

    /* ================= ALUR ================= */
    function alive(id) { return !st.out[id] && !st.esc[id]; }
    function livePlayers() { return api.roster().filter(function (p) { return alive(p.id); }); }
    function isHost() { var r = api.roster(); return r.length > 0 && r[0].id === api.id; }

    function begin() {
      st = { on: true, keys: [false, false, false], out: {}, esc: {}, caught: false, escaped: false, done: false, gateOpen: false };
      setGateOpen(false);
      mon.on = false; mon.lunge = 0; mon.nextLunge = 0; figure.visible = false;
      stamina = STAM; tired = false; tAcc = 0;
      group.visible = true; keyMeshes.forEach(function (k) { k.visible = true; });
      api.mood(true); startDrone();
      var lane = Math.max(0, api.roster().findIndex(function (p) { return p.id === api.id; }));
      api.teleport(SPAWN.x + (lane % 5 - 2) * 2.2, SPAWN.z + Math.floor(lane / 5) * 2.5);
      $('endScreen').classList.add('hidden');
      $('fade').style.opacity = 1; setTimeout(function () { $('fade').style.opacity = 0; }, 1400);
      setTimeout(function () { if (st.on && !cut) startIntro(); }, 1500); // tunggu daftar pemain tersinkron
    }
    function startIntro() {
      play(introScript(), function (c, t) {
        var a = 0.35 + t * 0.07, k = Math.min(1, t / 24);
        c.position.set(SPAWN.x + Math.sin(a) * 17, 9 - 5 * k, SPAWN.z + Math.cos(a) * 17 - 4);
        c.lookAt(SPAWN.x, 2.2, SPAWN.z + 6);
      }, function () { api.setInfo(objective()); say(NARATOR, 'Cari 3 kunci tua. Cahaya emas di kejauhan menunjukkan letaknya.', NC, 5); });
    }
    function finish() { st.on = false; group.visible = false; figure.visible = false; stopDrone(); api.danger(0); api.setInfo(''); $('stam').style.opacity = 0; hideSub(); api.hudHide(false); $('bars').classList.remove('on'); $('btnSkip').classList.add('hidden'); cut = null; $('scare').style.display = 'none'; scareBusy = false; $('fade').style.opacity = 0; }

    function objective() {
      var me = api.me(), n = st.keys.filter(Boolean).length;
      if (!me) return '';
      if (n < 3) {
        var best = 1e9, bk = -1;
        KEYS.forEach(function (k, i) { if (!st.keys[i]) { var d = Math.hypot(k.x - me.position.x, k.z - me.position.z); if (d < best) { best = d; bk = i; } } });
        return 'Kunci tua ' + n + '/3 · kunci terdekat ' + Math.round(best) + ' m (cahaya emas)';
      }
      return 'Semua kunci terkumpul! LARI ke gerbang di ujung jalan · ' + Math.max(0, Math.round(Math.hypot(GATE.x - me.position.x, GATE.z - me.position.z))) + ' m';
    }

    function onKey(i, by, mine) {
      if (st.keys[i]) return;
      st.keys[i] = true; keyMeshes[i].visible = false; chime();
      var n = st.keys.filter(Boolean).length, who = by || 'Seseorang', nm = names();
      if (n === 1) {
        say(who, 'Satu kunci! Ada ukiran: "JANGAN BERLARI". ...kenapa terasa dingin?', '#fbbf24', 5);
        setTimeout(function () { if (st.on && !st.caught) scare(1); }, 2800);
        activateMonster(i);
      } else if (n === 2) {
        say(nm.b, 'Dia mengikuti kita! Cepat ambil satu lagi!', nm.bc, 4.5);
        blackout([140, 90, 120, 70, 220]); mon.nextLunge = now() + 6;
      } else {
        say(NARATOR, 'Gerbang terbuka! Lari ke ujung jalan sebelum Sosok Hitam menangkapmu!', NC, 5);
        setGateOpen(true); siren(); blackout([200, 100, 200]);
      }
      api.setInfo(objective());
    }
    function activateMonster(i) {
      if (mon.on) return;
      mon.on = true; mon.x = Math.max(-120, KEYS[i].x * 0.4); mon.z = Math.max(-124, KEYS[i].z - 42); mon.tx = mon.x; mon.tz = mon.z;
      mon.nextLunge = now() + 14; figure.visible = true;
    }

    function caught() {
      if (st.caught || st.escaped || cut) return;
      st.caught = true; st.out[api.id] = true;
      api.send({ t: 'out' });
      scare(2, function () {
        hideSub(); api.danger(0);
        showEnd('TERTANGKAP', 'Sosok Hitam menangkapmu. Gelap menelan semuanya...\n\nKunci terkumpul: ' + st.keys.filter(Boolean).length + '/3', false);
      });
      api.report(false);
    }
    function escapeNow() {
      if (st.escaped || st.caught) return;
      st.escaped = true; st.esc[api.id] = true; api.send({ t: 'esc' });
      mon.on = false; figure.visible = false; api.danger(0); api.setInfo('');
      var nm = names();
      api.mood(false); stopDrone();
      var sc = endingScript(nm);
      sc[sc.length - 1].fx = function () { // kemunculan terakhir
        figure.visible = true; figure.position.set(GATE.x, gate.position.y, GATE.z - 1); figure.rotation.y = Math.PI; scare(1);
      };
      play(sc, function (c, t) {
        c.position.set(GATE.x + 5 - t * 0.12, gate.position.y + 3.2, GATE.z + 16 + t * 0.1);
        c.lookAt(GATE.x, gate.position.y + 3.5, GATE.z - 2);
      }, function () {
        showEnd('KAMU SELAMAT', 'Bab 1 selesai. Tapi Sosok Hitam masih menunggu...\n\nKunci terkumpul: 3/3', true);
      });
      api.report(true);
    }
    function showEnd(title, text, win) {
      var el = $('endScreen'); el.classList.remove('hidden'); el.classList.toggle('win', !!win);
      $('endTitle').textContent = title; $('endText').textContent = text; st.done = true;
    }

    /* ================= PER FRAME ================= */
    function frozen() { return !st.on || !!cut || st.caught || st.escaped; }
    function move(run, dt) {
      if (run && !tired && stamina > 0) { stamina = Math.max(0, stamina - dt); if (stamina <= 0) tired = true; return RUN; }
      stamina = Math.min(STAM, stamina + dt * 0.55);
      if (tired && stamina > 1.4) tired = false;
      return tired ? TIRED : WALK;
    }
    function targets() {
      var list = [], me = api.me();
      if (me && alive(api.id)) list.push({ x: me.position.x, z: me.position.z });
      api.others().forEach(function (o, id) { if (o.seen && alive(id)) list.push({ x: o.target.x, z: o.target.z }); });
      return list;
    }
    function hostMonster(dt) {
      var tg = targets(), best = null, bd = 1e9;
      tg.forEach(function (t) { var d = Math.hypot(t.x - mon.x, t.z - mon.z); if (d < bd) { bd = d; best = t; } });
      var n = st.keys.filter(Boolean).length, tNow = now(), sp = MON_SPEED[n] || 4.4;
      if (best) {
        if (bd > 85) { var a = Math.random() * 6.28; mon.x = best.x + Math.sin(a) * 48; mon.z = best.z + Math.cos(a) * 48; bd = 48; }
        if (tNow > mon.nextLunge && mon.lunge <= 0) { mon.lunge = 2.2; mon.nextLunge = tNow + 16 + Math.random() * 10; }
        if (mon.lunge > 0) { mon.lunge -= dt; sp *= 1.5; }
        if (bd > 0.1) { var dx = best.x - mon.x, dz = best.z - mon.z; mon.x += dx / bd * sp * dt; mon.z += dz / bd * sp * dt; mon.r = Math.atan2(dx, dz); }
      }
      mon.tx = mon.x; mon.tz = mon.z;
      if (tNow - mon.sent > 0.15) { mon.sent = tNow; api.send({ t: 'mon', x: +mon.x.toFixed(1), z: +mon.z.toFixed(1), r: +mon.r.toFixed(2), l: mon.lunge > 0 ? 1 : 0 }); }
    }
    function update(p, dt, t) {
      if (!st.on) return;
      tAcc += dt;
      if (cut) updateCut(dt);
      if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) hideSub(); }
      // kunci & gerbang
      keyMeshes.forEach(function (k, i) { if (k.visible) { k.rotation.y = t * 1.6; k.position.y = k.userData.base + Math.sin(t * 2 + i) * 0.18; } });
      var g = gate.userData, to = st.gateOpen ? 1 : 0;
      g.open += (to - g.open) * Math.min(1, dt * 1.2);
      g.doors[0].position.x = -6.2 - g.open * 5.4; g.doors[1].position.x = 6.2 + g.open * 5.4;
      g.lamp.scale.setScalar(1 + (st.gateOpen ? 0 : Math.max(0, Math.sin(t * 4)) * 0.3));
      // monster
      if (mon.on) {
        if (isHost()) hostMonster(dt);
        else { mon.x += (mon.tx - mon.x) * Math.min(1, dt * 8); mon.z += (mon.tz - mon.z) * Math.min(1, dt * 8); }
        if (!st.escaped) {
          figure.position.set(mon.x, api.height(mon.x, mon.z), mon.z); figure.rotation.y = mon.r;
          figure.userData.tick(t, true);
        }
      }
      if (frozen()) { api.danger(0); $('stam').style.opacity = 0; return; }
      // stamina
      var sb = $('stam'); sb.style.opacity = stamina < STAM - 0.05 ? 1 : 0; sb.firstChild.style.width = (stamina / STAM * 100) + '%'; sb.firstChild.style.background = tired ? '#ef4444' : '#22c55e';
      // ambil kunci / gerbang
      KEYS.forEach(function (k, i) {
        if (!st.keys[i] && Math.hypot(k.x - p.x, k.z - p.z) < PICK) { api.send({ t: 'key', i: i }); onKey(i, api.myName(), true); }
      });
      if (gateReady() && p.z > GATE.z - 5 && Math.abs(p.x - GATE.x) < 7) { escapeNow(); return; }
      var info = objective(); if (info !== st.info) { st.info = info; api.setInfo(info); }
      // bahaya
      if (mon.on) {
        var d = Math.hypot(mon.x - p.x, mon.z - p.z), near = Math.max(0, 1 - d / 30);
        api.danger(near);
        beat -= dt;
        if (near > 0 && beat <= 0) { heartbeat(0.4 + near); beat = 1.2 - near * 0.8; }
        if (d < CATCH) caught();
      } else api.danger(0);
    }
    function camera(c) {
      if (!cut || !cut.cam) return false;
      cut.cam(c, cut.t); return true;
    }

    /* ================= JARINGAN ================= */
    function receive(id, m) {
      if (!st.on) return;
      var who = (api.others().get(id) || {}).name || 'Teman';
      if (m.t === 'mon') {
        if (!mon.on) { activateMonster(2); mon.x = m.x; mon.z = m.z; }
        mon.tx = +m.x || 0; mon.tz = +m.z || 0; mon.r = +m.r || 0;
        if (m.l && mon.lunge <= 0) { mon.lunge = 0.5; tone(240, 90, 0.6, 'sawtooth', 0.14); }
      } else if (m.t === 'key') {
        var i = m.i | 0; if (i >= 0 && i < 3) onKey(i, who, false);
      } else if (m.t === 'out') {
        st.out[id] = true; api.setVisible(id, false); api.toast(who + ' tertangkap Sosok Hitam!');
      } else if (m.t === 'esc') {
        st.esc[id] = true; api.setVisible(id, false); api.toast(who + ' berhasil lolos!');
      }
    }
    return {
      begin: begin, finish: finish, update: update, camera: camera, receive: receive, frozen: frozen, move: move,
      isActive: function () { return st.on; },
      isOut: function (id) { return !!(st.on && (st.out[id] || st.esc[id])); },
      setSound: function (on) { soundOn = !!on; if (!on) stopDrone(); },
      sound: function () { return soundOn; },
      unlockAudio: audio
    };
  }
  window.Story = { create: create };
})();
