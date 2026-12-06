/* story.js — cerita "KABUR DARI SOSOK HITAM" (3 bab): cutscene, dialog, jumpscare, monster, item, altar, gerbang.
   Tiap bab = daftar langkah (cari item / tahan di altar / capai tujuan). Host room (pemain pertama) menggerakkan monster,
   menilai kapan bab selesai, dan memerintahkan bab berikutnya. Tiap pemain mengurus dirinya (ambil item, tertangkap, lolos)
   lalu memberi tahu yang lain. Pemain yang tertangkap menonton teman, lalu hidup lagi di bab berikutnya. */
(function () {
  'use strict';
  var Sfx = window.Sfx, ttsOn = true;
  var RUN = 8.6, WALK = 4.6, TIRED = 3.4, STAM = 5, CATCH = 1.7, PICK = 2.4;
  var SOSOK = 'Sosok Hitam', NARATOR = 'Narator', RADIO = 'Radio · Laras', DIARY = 'Buku Harian', SURAT = 'Surat', WIRYA = 'Pak Wirya', MEMORI = 'Ingatan';
  var FIXED = { 'Narator': '#94a3b8', 'Radio · Laras': '#fda4af', 'Buku Harian': '#fcd34d', 'Surat': '#fcd34d', 'Sosok Hitam': '#ef4444', 'Pak Wirya': '#fca5a5', 'Ingatan': '#c4b5fd', '???': '#9ca3af', 'Laras': '#fda4af' };
  var VOICE = { 'Narator': [0.75, 0.9], 'Radio · Laras': [1.35, 1], 'Laras': [1.35, 1], 'Sosok Hitam': [0.05, 0.6], 'Pak Wirya': [0.4, 0.8], 'Buku Harian': [0.9, 0.85], 'Surat': [0.9, 0.85], 'Ingatan': [0.8, 0.8], '???': [0.2, 0.6] };
  var GATE = { x: 0, z: 132 };
  var WHISPERS = ['…jangan menoleh…', '…dia di belakangmu…', '…kami masih di sini…', '…napasmu terdengar…', '…lari…', '…Laras tidak sendirian…'];

  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); };
    var now = function () { return performance.now() / 1000; };
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var st = fresh(), cut = null, subTimer = 0, stamina = STAM, tired = false, timers = [], pendingChap = -1;
    var mons = [], figs = [], wargaPool = [], objs = [], gate = null, altar = null, pendingKeyStep = null;
    var beat = 0, stepAcc = 0, thudT = 0, whisperT = 0, ambT = 0, flowT = 0, shakeV = 0, lastPos = null, breathT = 0;

    function fresh() { return { on: false, ch: 0, step: 0, got: {}, out: {}, esc: {}, caught: false, escaped: false, done: false, gateOpen: false, hold: 0, carding: false, info: '', flowSent: false, allOutT: 0, relic: false, ended: false, endAll: false, menu: false, voted: false, votes: {}, vcOn: false, vcEnd: 0, vcSent: 0, kind: '' }; }
    function later(sec, fn) { timers.push({ t: sec, fn: fn, tok: st.token }); }

    /* ================= PENGGANTI NAMA PEMAIN ================= */
    function names() {
      var r = api.roster(), a = r[0] ? r[0].name : 'Kamu', b = r[1] ? r[1].name : 'Batin';
      return { a: a, b: b };
    }
    function col(who) {
      var n = names();
      if (FIXED[who]) return FIXED[who];
      return who === n.a ? '#fbbf24' : '#7dd3fc';
    }
    // lines: [[siapa, teks, fx?], ...] -> skrip dengan waktu otomatis
    function mk(lines, start, gap) {
      var t = start == null ? 0.6 : start, out = [];
      lines.forEach(function (l) {
        var dur = Math.max(2.6, l[1].length * 0.075 + 1.1);
        out.push({ at: t, dur: dur, who: l[0], c: col(l[0]), text: l[1], fx: l[2] });
        t += dur + (gap == null ? 0.35 : gap);
      });
      return out;
    }
    function talk(lines) { // dialog langsung saat bermain (pemain tetap bisa bergerak)
      var tok = st.token;
      mk(lines, 0, 0.2).forEach(function (l) { later(l.at, function () { if (st.token === tok) { say(l.who, l.text, l.c, l.dur); if (l.fx) l.fx(); } }); });
    }
    function radioTalk(lines) { Sfx.radioOn(); talk(lines.map(function (l) { return [RADIO, l, Sfx.radioBlip]; })); }

    /* ================= TAMPILAN ================= */
    function speak(who, text) { // teks ke suara (TTS bawaan browser, bahasa Indonesia)
      if (!ttsOn || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try {
        var u = new SpeechSynthesisUtterance(String(text).replace(/[…"]/g, ' ')), v = VOICE[who] || (who === names().b ? [1.2, 1] : [1, 1]);
        u.lang = 'id-ID'; u.pitch = v[0]; u.rate = v[1] * 0.95; u.volume = 1;
        window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
      } catch (e) {}
    }
    function say(who, text, color, dur) {
      speak(who, text);
      var el = $('sub'); el.textContent = '';
      if (who) { var b = document.createElement('b'); b.textContent = who + ': '; b.style.color = color || '#fde68a'; el.appendChild(b); }
      el.appendChild(document.createTextNode(text));
      el.style.opacity = 1; subTimer = dur || 4;
    }
    function hideSub() { $('sub').style.opacity = 0; subTimer = 0; }
    function blackout(pattern) {
      var t = 0; pattern.forEach(function (ms, n) { var dark = n % 2 === 0; setTimeout(function () { $('fade').style.opacity = dark ? 1 : 0; }, t); t += ms; });
      setTimeout(function () { $('fade').style.opacity = 0; }, t);
    }
    var scareBusy = false;
    function scare(level, after) {
      if (scareBusy) { if (after) after(); return; }
      scareBusy = true;
      var cv = $('scare'), g = cv.getContext('2d'), dur = level > 1 ? 1.35 : 0.75, t0 = performance.now();
      cv.width = Math.min(innerWidth, 900); cv.height = Math.round(cv.width * innerHeight / innerWidth);
      cv.style.display = 'block'; cv.style.opacity = 1;
      if (level > 1) { Sfx.jump2(); Sfx.scream(1); } else { Sfx.jump1(); }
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
    function card(title, name, ms, cb) {
      var el = $('card'); el.firstChild.textContent = title; el.lastChild.textContent = name;
      el.classList.add('on'); Sfx.title();
      setTimeout(function () { el.classList.remove('on'); if (cb) cb(); }, ms);
    }

    /* ================= CUTSCENE ================= */
    function play(script, camFn, done) {
      var last = script[script.length - 1];
      cut = { t: 0, i: 0, script: script, cam: camFn, done: done, len: last.at + last.dur + 1 };
      $('bars').classList.add('on'); $('btnSkip').classList.remove('hidden'); api.hudHide(true);
    }
    function endCut() {
      if (!cut) return;
      var d = cut.done; cut = null; try { window.speechSynthesis.cancel(); } catch (e) {}
      $('bars').classList.remove('on'); $('btnSkip').classList.add('hidden'); hideSub(); api.hudHide(false);
      if (d) d();
      if (pendingChap >= 0 && !cut) { var n = pendingChap; pendingChap = -1; startChapter(n); }
    }
    $('btnSkip').onclick = endCut;
    function updateCut(dt) {
      cut.t += dt;
      var s = cut.script;
      while (cut.i < s.length && cut.t >= s[cut.i].at) { var l = s[cut.i++]; say(l.who, l.text, l.c, l.dur); if (l.fx) l.fx(); }
      if (cut.t >= cut.len) endCut();
    }
    function orbit(cx, cz, h0, h1, r, len) {
      return function (c, t) {
        var a = 0.35 + t * 0.07, k = Math.min(1, t / len), gy = api.height(cx, cz);
        c.position.set(cx + Math.sin(a) * r, gy + h0 + (h1 - h0) * k, cz + Math.cos(a) * r - 4);
        c.lookAt(cx, gy + 2.2, cz + 4);
      };
    }
    function stare(cx, cz, tx, tz, back, h, drift) { // kamera mengamati titik (tx,tz) dari belakang (cx,cz)
      return function (c, t) {
        var gy = api.height(cx, cz);
        c.position.set(cx + t * (drift || 0.1), gy + h, cz - back);
        c.lookAt(tx, api.height(tx, tz) + 3, tz);
      };
    }

    /* ================= DUNIA: model item, altar, gerbang, monster ================= */
    var gold = new T.MeshBasicMaterial({ color: 0xffd35a, fog: false });
    function beamOf(color, h) {
      var m = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, h || 18, 10, 1, true), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.16, side: T.DoubleSide, depthWrite: false, fog: false }));
      m.position.y = (h || 18) / 2 - 1; return m;
    }
    function itemModel(kind) {
      var g = new T.Group(), color = 0xffd35a;
      if (kind === 'key') {
        var ring = new T.Mesh(new T.TorusGeometry(0.28, 0.07, 8, 14), gold); ring.position.y = 0.55; g.add(ring);
        var shaft = new T.Mesh(new T.BoxGeometry(0.1, 0.8, 0.1), gold); g.add(shaft);
        [-0.22, -0.34].forEach(function (y) { var tooth = new T.Mesh(new T.BoxGeometry(0.26, 0.09, 0.09), gold); tooth.position.set(0.14, y, 0); g.add(tooth); });
      } else if (kind === 'radio') {
        var bm = new T.MeshLambertMaterial({ color: 0x3f4a3a });
        g.add(new T.Mesh(new T.BoxGeometry(0.9, 0.55, 0.4), bm));
        var an = new T.Mesh(new T.CylinderGeometry(0.02, 0.02, 0.9, 5), bm); an.position.set(0.3, 0.7, 0); an.rotation.z = -0.3; g.add(an);
        var dial = new T.Mesh(new T.CircleGeometry(0.14, 12), new T.MeshBasicMaterial({ color: 0xfda4af, fog: false })); dial.position.set(-0.2, 0, 0.21); g.add(dial);
        color = 0xfda4af;
      } else if (kind === 'bell') {
        var bz = new T.MeshBasicMaterial({ color: 0xe5b94a, fog: false });
        var body = new T.Mesh(new T.CylinderGeometry(0.2, 0.55, 0.8, 12), bz); g.add(body);
        var cl = new T.Mesh(new T.SphereGeometry(0.12, 8, 6), bz); cl.position.y = -0.5; g.add(cl);
        color = 0xe5b94a;
      } else if (kind === 'relic') {
        var orb = new T.Mesh(new T.SphereGeometry(0.3, 10, 8), new T.MeshBasicMaterial({ color: 0xc084fc, fog: false })); g.add(orb);
        var halo = new T.Mesh(new T.TorusGeometry(0.5, 0.03, 6, 16), new T.MeshBasicMaterial({ color: 0xe9d5ff, fog: false })); g.add(halo); color = 0xc084fc;
        g.traverse(function (o) { if (o.isMesh) o.userData.noShadow = true; }); return g;
      } else { // shard: pecahan cermin
        g.add(new T.Mesh(new T.OctahedronGeometry(0.5, 0), new T.MeshBasicMaterial({ color: 0x9be7ff, fog: false })));
        g.children[0].scale.set(0.6, 1.2, 0.3); color = 0x9be7ff;
      }
      g.add(beamOf(color)); g.traverse(function (o) { if (o.isMesh) o.userData.noShadow = true; });
      return g;
    }
    function ensureStatic() {
      if (gate) return;
      var iron = new T.MeshLambertMaterial({ color: 0x1f2937 }), lampMat = new T.MeshBasicMaterial({ color: 0xdc2626, fog: false });
      gate = new T.Group(); gate.position.set(GATE.x, api.height(GATE.x, GATE.z), GATE.z);
      [-7, 7].forEach(function (x) { var p = new T.Mesh(new T.BoxGeometry(1.4, 8, 1.4), iron); p.position.set(x, 4, 0); gate.add(p); });
      var top = new T.Mesh(new T.BoxGeometry(16, 1, 1.2), iron); top.position.y = 8.2; gate.add(top);
      var lamp = new T.Mesh(new T.SphereGeometry(0.7, 10, 8), lampMat); lamp.position.y = 9.4; gate.add(lamp);
      gate.userData.lamp = lamp; gate.userData.open = 0; gate.userData.doors = [-1, 1].map(function (side) {
        var d = new T.Group(); d.position.set(side * 6.2, 0, 0);
        for (var i = 0; i < 6; i++) { var bar = new T.Mesh(new T.BoxGeometry(0.18, 7, 0.18), iron); bar.position.set(-side * (0.3 + i * 1.0), 3.8, 0); d.add(bar); }
        var rail = new T.Mesh(new T.BoxGeometry(6.2, 0.2, 0.2), iron); rail.position.set(-side * 3.1, 6, 0); d.add(rail);
        gate.add(d); return d;
      });
      group.add(gate);
      // altar: lingkaran batu + empat tiang + inti bercahaya
      altar = new T.Group();
      var stone = new T.MeshLambertMaterial({ color: 0x4b5563 });
      altar.add(new T.Mesh(new T.CylinderGeometry(3.4, 3.6, 0.3, 20), stone));
      for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.78, p = new T.Mesh(new T.BoxGeometry(0.6, 3, 0.6), stone); p.position.set(Math.sin(a) * 3, 1.5, Math.cos(a) * 3); altar.add(p); }
      altar.userData.core = new T.Mesh(new T.OctahedronGeometry(0.7, 0), new T.MeshBasicMaterial({ color: 0x9be7ff, fog: false })); altar.userData.core.position.y = 1.8; altar.add(altar.userData.core);
      altar.add(beamOf(0x9be7ff, 22)); altar.visible = false; group.add(altar);
      // monster & warga
      for (var k = 0; k < 2; k++) { var f = window.Models.shadowFigure(); f.visible = false; group.add(f); figs.push(f); mons.push({ on: false, x: 0, z: 0, r: 0, tx: 0, tz: 0, lunge: 0, next: 0, sent: 0, hunt: false, huntT: 0, wx: 0, wz: 0, wt: 0, ax: 0, az: 0, at: 0 }); }
      for (var w = 0; w < 6; w++) { var wf = window.Models.shadowFigure(); wf.scale.setScalar(0.92); wf.visible = false; group.add(wf); wargaPool.push({ f: wf, on: false, done: false, jump: false, x: 0, z: 0, whispered: false }); }
    }
    function setGateOpen(on) { st.gateOpen = on; gate.userData.lamp.material.color.setHex(on ? 0x22c55e : 0xdc2626); }

    /* ================= DATA BAB ================= */
    function chapters() {
      var C = [];
      // ---------------- BAB 1 ----------------
      C.push({
        title: 'BAB 1', name: 'Desa yang Lupa Fajar', amb: 'ch1', spawn: { x: 0, z: -118 }, ai: 'chase', monsters: 1,
        look: { bg: 0x0a0f1c, near: 8, far: 70, hemi: 0.28, sun: 0.2 },
        warga: [{ x: 4, z: -100 }, { x: -4, z: -84, jump: 1 }, { x: 5, z: -48 }, { x: -4.5, z: -22 }, { x: 4, z: 30, jump: 1 }, { x: -4, z: 95 }],
        speed: function () { return 4.2 + 0.6 * got(); },
        intro: function (n) {
          return mk([
            [NARATOR, 'Desa Kelam. Dua puluh delapan tahun lalu, seluruh warganya lenyap dalam satu malam.'],
            [NARATOR, 'Tak ada mayat. Tak ada saksi. Hanya lonceng kecil di ujung desa yang terus berbunyi sampai pagi.'],
            [NARATOR, 'Malam ini, selembar surat tanpa pengirim sampai ke tangan kalian.'],
            [SURAT, '"Namaku Laras. Aku masih di desa. Tolong datanglah sebelum fajar. Dan jangan percaya pada apa pun yang berdiri diam di pinggir jalan."', Sfx.paper],
            [n.a, 'Dua puluh delapan tahun... dan masih ada orang yang hidup di sana?'],
            [n.b, 'Entah ini jebakan atau permintaan tolong. Tapi kita sudah sampai di sini.'],
            [n.a, 'Semua lampu mati. Bahkan anjing pun tidak menggonggong.', Sfx.creak],
            [NARATOR, 'Di kejauhan, sesuatu menyeret kakinya di atas aspal.', Sfx.thud.bind(null, 0.5)],
            [n.b, '...Kamu dengar itu?'],
            [NARATOR, 'Cari radio tua di sekitar Bengkel Jaya. Dari sanalah Laras memanggil.']
          ]);
        },
        introCam: function () { return orbit(0, -118, 9, 4, 17, 28); },
        steps: [
          { type: 'item', kind: 'radio', text: 'radio tua', pts: [{ x: -6, z: -70 }],
            onItem: function () {
              Sfx.radioStatic(1.2);
              later(1.2, function () { radioTalk([
                '...halo? ...kalian datang. Syukurlah. Aku Laras.',
                'Dengar baik-baik, waktuku sedikit. Gerbang desa terkunci. Ada tiga kunci di jalan setapak kiri dan kanan desa.',
                'Penjaga desa ini kami sebut Sosok Hitam. Ia buta. Ia mencarimu lewat suara napas dan langkah kaki.',
                'Kalau ia dekat, berjalanlah pelan. Tapi jangan terlalu lama diam, ia tidak sabaran.',
                'Dan kalau kalian melihat warga berdiri diam di pinggir jalan... jangan didekati. Mereka bukan lagi warga.'
              ]); });
            } },
          { type: 'item', kind: 'key', text: 'kunci tua', pts: [{ x: -27, z: -40 }, { x: 27, z: 20 }, { x: -27, z: 80 }],
            onItem: function (i, by, n) {
              if (i === 0) {
                talk([[DIARY, '12 Agustus 1998. Gagal panen tiga tahun berturut-turut. Pak Wirya, kepala desa, berkata ada "yang bisa menolong" di dalam hutan.', Sfx.paper], [n.a, 'Pak Wirya... kepala desa waktu itu. Kenapa nama itu terasa dingin?']]);
                activate(0); later(4.5, function () { scare(1); Sfx.growl(0.8); });
              } else if (i === 1) {
                talk([[DIARY, 'Dia menjanjikan padi yang lebat, asal setiap purnama kami serahkan satu orang. Wirya yang memilih siapa.', Sfx.paper], [n.b, 'Mereka mengorbankan warganya sendiri?!']]);
                blackout([160, 90, 130, 70, 260]); Sfx.whisper(); mons[0].next = now() + 5;
                later(5, function () { radioTalk(['Dia sudah dekat! Terus bergerak, jangan berhenti di satu tempat!']); });
              } else {
                talk([[DIARY, 'Malam ini kami melawan. Sosok itu tidak pergi. Ia mengambil semuanya. Termasuk aku.', Sfx.paper], [NARATOR, 'Dari ujung desa terdengar suara gembok jatuh. Gerbang terbuka. LARI!']]);
                setGateOpen(true); Sfx.siren(); Sfx.gateOpen(); blackout([200, 100, 220]);
              }
            } },
          { type: 'goal', kind: 'gate', x: GATE.x, z: GATE.z, r: 7, text: 'gerbang di ujung jalan' }
        ],
        relic: { x: -33, z: -5, name: 'Boneka Laras', hint: 'Satu hal lagi... bonekaku terjatuh di sisi barat desa, di luar jalan setapak. Kalau kalian menemukannya, tolong jangan ditinggal.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Napas dan langkah kalian terlalu keras. Sosok Hitam sudah menunggu di sana sejak tadi.'],
            [RADIO, 'Aku sudah bilang... jangan sampai ia mendengar...', Sfx.radioStatic],
            [NARATOR, 'Gerbang menutup kembali dengan dentang besi yang panjang. Kabut menelan jalan di belakang kalian.', Sfx.clank],
            [n.a, 'Tidak... jalannya hilang!'],
            [NARATOR, 'Desa Kelam tidak pernah melepaskan siapa pun dengan mudah. Dan malam ini, ia baru saja mulai.', function () { scare(1); }]
          ]);
        },
        endSecret: function (n) {
          return mk([
            [NARATOR, 'Di saku salah satu dari kalian, sebuah boneka kain tua tiba-tiba terasa hangat.'],
            [RADIO, 'Itu bonekaku... kalian menemukannya! Ayah memberikannya di ulang tahunku yang ketujuh.', Sfx.radioOn],
            [RADIO, 'Selama boneka itu bersama kalian, ia tak akan bisa sepenuhnya menyakitiku. Terima kasih.'],
            [NARATOR, 'Gerbang terbuka. Kabut menyingkir sedikit, membukakan jalan. Di kejauhan, Sosok Hitam menunduk seolah mengenali boneka itu.', Sfx.chime],
            [n.a, 'Dia... tidak mengejar kita?'],
            [RADIO, 'Ia ingat. Sedikit saja. Itu cukup untuk malam ini.'],
            [NARATOR, 'Namun saat mereka berbalik, boneka itu menoleh sendiri ke arah desa bagian dalam, dan tersenyum.', function () { Sfx.whisper(1); }]
          ]);
        },
        endGood: function (n) {
          return mk([
            [NARATOR, 'Gerbang terbuka. Udara dingin berhembus keluar dari baliknya.'],
            [n.a, 'Kita berhasil keluar... kan?'],
            [RADIO, 'Tunggu. Jangan lega dulu.', Sfx.radioOn],
            [RADIO, 'Gerbang itu bukan jalan keluar. Itu pintu ke desa bagian dalam. Ia menyesatkan siapa pun yang mencoba kabur.'],
            [NARATOR, 'Kabut turun dari bukit. Dalam sekejap, jalan di belakang mereka lenyap.'],
            [NARATOR, 'Jauh di dalam kabut, dua titik putih menatap tanpa berkedip.', function () { scare(1); }],
            [RADIO, 'Ayahku tidak pernah berhenti mencari. Ia... Pak Wirya. Dialah yang kalian sebut Sosok Hitam.', Sfx.radioBlip]
          ]);
        },
        endCam: function () { return stare(GATE.x + 6, GATE.z + 18, GATE.x, GATE.z - 8, 0, 4, 0.1); }
      });
      // ---------------- BAB 2 ----------------
      C.push({
        title: 'BAB 2', name: 'Kabut Lonceng', amb: 'ch2', spawn: { x: 0, z: 118 }, ai: 'hear', monsters: 1,
        look: { bg: 0x1b2230, near: 1.5, far: 30, hemi: 0.4, sun: 0.15 },
        warga: [{ x: 3, z: 90, jump: 1 }, { x: -3, z: 20 }, { x: 4, z: -45, jump: 1 }, { x: -3.5, z: -90 }],
        speed: function () { return 6.3; },
        intro: function (n) {
          return mk([
            [NARATOR, 'Kabut menelan seluruh desa. Jarak pandang tak sampai tiga puluh langkah.'],
            [RADIO, 'Aku Laras, putri Pak Wirya. Malam itu aku bersembunyi di sumur tua dekat persimpangan.', Sfx.radioOn],
            [RADIO, 'Aku selamat... tapi sumur itu tak pernah mengembalikanku ke atas.'],
            [n.a, 'Dua puluh delapan tahun terjebak di bawah sana?'],
            [RADIO, 'Waktu berjalan berbeda di sini. Dengarkan: ada empat lonceng yang dulu dipakai ibuku untuk menyegel ayah.'],
            [RADIO, 'Bunyikan semuanya, dan pintu sumur terbuka dari dalam. Tapi suara lonceng memanggilnya.'],
            [RADIO, 'Kali ini ia mengejar suara. Lari akan membuatnya langsung menemukanmu. Berjalanlah pelan.'],
            [n.b, 'Jadi kita harus berjalan di kegelapan, di tengah kabut, sambil membunyikan lonceng?'],
            [NARATOR, 'Bunyikan empat lonceng. Berjalan pelan. Kabut adalah temanmu... sekaligus musuhmu.']
          ]);
        },
        introCam: function () { return orbit(0, 118, 8, 3.5, 15, 26); },
        steps: [
          { type: 'item', kind: 'bell', text: 'lonceng', pts: [{ x: 27, z: 95 }, { x: -27, z: 50 }, { x: 27, z: -5 }, { x: -27, z: -62 }],
            onItem: function (i, by, n, p) {
              Sfx.bell(1); alertAt(p.x, p.z);
              if (i === 0) talk([[RADIO, 'Satu! Ia mendengarnya! Menjauh dari sana, jalan pelan!', Sfx.radioBlip]]);
              if (i === 1) { talk([[n.a, 'Dingin sekali... tadi ada yang membisikkan namaku.', Sfx.whisper], [n.b, 'Kabut ini bergerak. Seperti bernapas.']]); }
              if (i === 2) { blackout([200, 120, 160]); talk([[RADIO, 'Tiga! Sedikit lagi! Aku bisa merasakan pintunya bergetar!', Sfx.radioBlip], [NARATOR, 'Di balik kabut, terdengar ratusan langkah kaki yang menyeret serentak.', Sfx.thud.bind(null, 0.7)]]); }
              if (i === 3) { Sfx.bell(1.4); talk([[RADIO, 'Empat! Cepat ke sumur di dekat persimpangan, sebelah timur jalan!', Sfx.radioBlip]]); }
            } },
          { type: 'goal', kind: 'well', x: 12, z: 8, r: 5, text: 'sumur tua di persimpangan' }
        ],
        relic: { x: -33, z: 100, name: 'Surat Ibu', hint: 'Kalau kalian melihat selembar surat berpendar ungu di sisi barat desa, bawalah. Itu tulisan ibuku.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Lonceng terakhir terlalu nyaring. Kabut berputar menuju mulut sumur seperti pusaran.'],
            [n.b, 'Dia... dia ada tepat di atas kita!', function () { Sfx.growl(1); }],
            [NARATOR, 'Sebuah tangan hitam panjang menjulur ke dalam sumur, menyapu ke segala arah.', function () { scare(1); }],
            [RADIO, 'Jangan bersuara! Jangan bernapas!', Sfx.radioBlip],
            [NARATOR, 'Tangan itu menarik tangga ke atas. Kalian terjebak di dasar sumur, bersama Laras, dalam gelap yang abadi.']
          ]);
        },
        endSecret: function (n) {
          return mk([
            [NARATOR, 'Selembar surat lapuk terselip di antara anak tangga sumur. Tulisan tangan seorang ibu.', Sfx.paper],
            [SURAT, '"Wirya, jika kau membaca ini, ingatlah siapa dirimu sebelum perjanjian itu. Laras menunggumu di rumah."'],
            [RADIO, 'Ibu... ternyata Ibu sudah tahu ayah akan kembali ke sumur ini.', Sfx.radioOn],
            [NARATOR, 'Surat itu berpendar. Jauh di atas, di dalam kabut, terdengar seorang lelaki tua terisak.', function () { Sfx.whisper(1); }],
            [RADIO, 'Ayah masih ada di sana. Kita bisa menyelamatkannya. Kita harus.'],
            [NARATOR, 'Saat membuka mata, kalian berdiri di tengah desa. Langit memerah, dan kabut mulai menjauh dari kalian.']
          ]);
        },
        endGood: function (n) {
          return mk([
            [NARATOR, 'Mereka turun ke dalam sumur. Gelap. Sempit. Dan jauh lebih dalam dari yang seharusnya.', Sfx.drip],
            [n.b, 'Tangga ini tidak ada ujungnya...'],
            [RADIO, 'Hampir sampai. Di bawah ada cermin ritual. Ayahku memecahnya sendiri supaya tak seorang pun bisa menyegelnya.'],
            [RADIO, 'Lima pecahan tersebar di desa. Kalau cermin itu utuh kembali, ayah bisa dibebaskan. Atau dihancurkan.'],
            [NARATOR, 'Cahaya dari atas menghilang. Dari kegelapan di bawah, terdengar suara seseorang menangis.', Sfx.whisper],
            [n.a, 'Laras? Itu kamu?'],
            [NARATOR, 'Sesuatu menyentuh bahu mereka dari belakang.', function () { scare(1); }],
            [NARATOR, 'Saat membuka mata, mereka berdiri di tengah desa. Langit memerah. Fajar sudah dekat, tapi bukan fajar yang mereka kenal.']
          ]);
        },
        endCam: function () { return stare(12, 22, 12, 8, 0, 5, 0.05); }
      });
      // ---------------- BAB 3 ----------------
      C.push({
        title: 'BAB 3', name: 'Fajar Terakhir', amb: 'ch3', spawn: { x: 0, z: 0 }, ai: 'chase', monsters: 2,
        look: { bg: 0x2b0d12, near: 6, far: 60, hemi: 0.36, sun: 0.25, moon: 0xff7a66 },
        warga: [],
        speed: function () { return st.step >= 2 ? 6.6 : 5.0 + 0.4 * got(); },
        intro: function (n) {
          return mk([
            [NARATOR, 'Langit berwarna darah. Di seluruh desa, lonceng-lonceng berdentang sendiri.'],
            [RADIO, 'Aku di sini. Aku bisa melihat desa lewat mata kalian.', Sfx.radioOn],
            [RADIO, 'Pecahan cermin menyimpan ingatan. Setiap kali kalian menyentuhnya, kalian akan melihat apa yang terjadi malam itu.'],
            [RADIO, 'Kumpulkan lima pecahan, bawa ke altar di tengah desa, lalu tahan di sana sampai cermin menyatu.'],
            [RADIO, 'Mereka akan datang. Bukan satu... tapi dua.'],
            [n.a, 'Dua? Satu saja hampir membunuh kita.'],
            [n.b, 'Kita sudah sejauh ini. Kita selesaikan.'],
            [NARATOR, 'Kumpulkan lima pecahan cermin. Jangan biarkan fajar menunggu.']
          ]);
        },
        introCam: function () { return orbit(0, 0, 10, 4, 18, 26); },
        steps: [
          { type: 'item', kind: 'shard', text: 'pecahan cermin', pts: [{ x: -27, z: -100 }, { x: 27, z: -45 }, { x: -27, z: 10 }, { x: 27, z: 60 }, { x: -27, z: 105 }],
            onItem: function (i, by, n) {
              if (i === 0) activate(0);
              var memories = [
                'Laras kecil menggenggam tangan ayahnya di ladang. "Yah, padinya tinggi sekali!" Ayahnya tersenyum. Senyum terakhir yang ia ingat.',
                'Wirya berdiri di hutan, di hadapan sesuatu tanpa wajah. "Berapa yang kau mau?" tanyanya dengan suara bergetar.',
                'Purnama pertama. Wirya menunjuk seorang pemuda. "Dia." Tangannya gemetar. Tak seorang pun berani menatapnya.',
                'Dari balik pintu, Laras melihat ayahnya menangis di depan altar. "Maafkan aku... maafkan aku..." bisiknya berulang-ulang.',
                'Malam perlawanan. Sosok itu memeluk Wirya. "Kau milikku sekarang." Wirya menoleh pada putrinya: "Lari, Nak. LARI!"'
              ];
              Sfx.glass(); blackout([120, 60, 90]); talk([[MEMORI, memories[i], Sfx.whisper]]);
              if (i === 2) later(7, function () { talk([[RADIO, 'Aku ingat itu... Jangan berhenti. Terus.', Sfx.radioBlip]]); });
              if (i === 4) later(8, function () { radioTalk(['Semua ingatan terkumpul. Ke altar di tengah desa! Tahan di sana sampai cermin menyatu!']); });
            } },
          { type: 'hold', x: 0, z: 78, secs: 10, text: 'altar di tengah desa',
            onStart: function () { altar.visible = true; activate(1); Sfx.hum(0.2); talk([[NARATOR, 'Altar menyala. Dari dua arah, langkah-langkah berat mendekat.', Sfx.thud.bind(null, 0.8)]]); },
            onDone: function () {
              Sfx.humStop(); Sfx.glass(); Sfx.bell(1.2); stamina = STAM; tired = false;
              api.look({ bg: 0x7a3b3b, near: 10, far: 120, hemi: 0.65, sun: 0.55 }); setGateOpen(true); Sfx.gateOpen();
              talk([[RADIO, 'Cermin menyatu! Gerbangnya terbuka. LARI KE GERBANG, SEKARANG!', Sfx.radioBlip]]);
            } },
          { type: 'goal', kind: 'gate', x: GATE.x, z: GATE.z, r: 7, text: 'gerbang desa' }
        ],
        relic: { x: -33, z: 40, name: 'Cincin Ibu', hint: 'Ada cincin ibuku yang berpendar ungu di sisi barat desa. Kalau kalian menemukannya, bawa ke gerbang. Ayah akan mengenalinya.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Cermin itu retak lagi, tepat sebelum fajar menyentuhnya.', Sfx.glass],
            [SOSOK, '...ke...mba...li...', Sfx.growl],
            [NARATOR, 'Dua bayangan hitam menutup gerbang dari kedua sisi. Matahari terbit, tapi tak ada yang melihatnya.'],
            [RADIO, 'Maafkan aku... maafkan aku, Ayah...', Sfx.radioStatic],
            [NARATOR, 'Desa Kelam kini bertambah penghuni. Dan di tengah gerbang, sepasang mata putih yang baru terbuka.', function () { scare(1); }]
          ]);
        },
        endSecret: function (n) {
          return mk([
            [NARATOR, 'Gerbang terbuka. Sosok Hitam menghalangi jalan, tetapi cincin di saku kalian bersinar hangat.', function () { figs[0].visible = true; figs[0].position.set(GATE.x, gate.position.y, GATE.z - 1); figs[0].rotation.y = Math.PI; }],
            [SOSOK, '...cincin... itu...', function () { Sfx.growl(0.6); }],
            ['Laras', 'Ayah, itu cincin Ibu. Ayah menyimpannya sampai malam terakhir.', Sfx.radioBlip],
            [SOSOK, 'Laras... anakku...'],
            [NARATOR, 'Fajar menyentuh cermin yang utuh. Hitamnya luruh seperti abu, dan Pak Wirya berdiri sebagai lelaki tua yang utuh.', function () { figs[0].visible = false; Sfx.chime(); }],
            [WIRYA, 'Aku salah. Kutukar semua yang berharga dengan sesuatu yang tak pernah kenyang.'],
            [NARATOR, 'Radio itu meleleh menjadi kabut emas. Dari dalamnya, seorang perempuan muda melangkah keluar. Laras, kini nyata.'],
            ['Laras', 'Ayah... aku pulang. Kita pulang.'],
            [NARATOR, 'Mereka berjalan keluar gerbang bersama fajar pertama setelah dua puluh delapan tahun.', Sfx.win],
            [NARATOR, 'Dan kali ini, tidak ada yang membuka mata di dalam hutan.']
          ]);
        },
        endGood: function (n) {
          return mk([
            [NARATOR, 'Gerbang terbuka lebar. Cahaya fajar pertama menyentuh jalan desa.'],
            [NARATOR, 'Namun di tengah gerbang, berdiri Sosok Hitam. Ia tak bergerak.', function () { figs[0].visible = true; figs[0].position.set(GATE.x, gate.position.y, GATE.z - 1); figs[0].rotation.y = Math.PI; Sfx.growl(1); }],
            [n.a, 'Dia... menghalangi jalan keluar.'],
            [RADIO, 'Ayah... ini aku. Laras.', Sfx.radioBlip],
            [SOSOK, '...Laras...?', Sfx.growl.bind(null, 0.6)],
            [RADIO, 'Aku tidak marah lagi, Yah. Sudah dua puluh delapan tahun. Cukup.'],
            [SOSOK, 'Aku hanya... ingin padi itu... tumbuh...'],
            [NARATOR, 'Cermin yang utuh memantulkan fajar tepat ke wajah sosok itu. Hitamnya mengelupas seperti abu, memperlihatkan seorang lelaki tua yang menangis.', Sfx.chime],
            [WIRYA, 'Maafkan Ayah, Nak... Maafkan Ayah...'],
            [NARATOR, 'Ia lenyap bersama kabut terakhir. Desa Kelam bernapas untuk pertama kalinya setelah dua puluh delapan tahun.', function () { figs[0].visible = false; Sfx.win(); }],
            [RADIO, 'Terima kasih. Sekarang... aku bisa pulang.', Sfx.radioBlip],
            [n.b, 'Laras? Laras!', Sfx.radioStatic],
            [NARATOR, 'Radio itu mati selamanya. Tapi di tanah di sampingnya, ada jejak kaki kecil... yang menuju ke dalam hutan.'],
            [NARATOR, 'Dan jauh di dalam hutan, sesuatu yang lain membuka matanya.', function () { Sfx.stinger(); scare(1); }]
          ]);
        },
        endCam: function () { return stare(GATE.x + 4, GATE.z + 20, GATE.x, GATE.z - 2, 0, 3.5, 0.08); }
      });
      return C;
    }
    var CH = null;
    function got() { var c = 0; for (var k in st.got) if (st.got[k]) c++; return c; }

    /* ================= ALUR BAB ================= */
    function clearObjs() { objs.forEach(function (o) { group.remove(o.m); }); objs = []; }
    function startChapter(n) {
      if (!CH) CH = chapters();
      var cfg = CH[n];
      var keepOn = st.on;
      st = fresh(); st.on = keepOn; st.ch = n; st.token = (startChapter.tok = (startChapter.tok || 0) + 1);
      timers = []; pendingChap = -1; clearObjs(); ensureStatic();
      group.visible = true; gate.visible = cfg.steps.some(function (s) { return s.kind === 'gate'; }); altar.visible = false;
      altar.position.set(0, api.height(0, 78), 78); setGateOpen(false); gate.userData.open = 0;
      mons.forEach(function (m, k) { m.on = false; m.lunge = 0; m.hunt = false; figs[k].visible = false; });
      wargaPool.forEach(function (w, i) { var d = cfg.warga[i]; w.on = !!d; w.done = false; w.whispered = false; if (d) { w.x = d.x; w.z = d.z; w.jump = !!d.jump; w.f.position.set(d.x, api.height(d.x, d.z), d.z); w.f.rotation.y = Math.PI; } w.f.visible = !!d; });
      cfg.steps.forEach(function (s, si) {
        if (s.type !== 'item') return;
        s.pts.forEach(function (p, i) { var m = itemModel(s.kind); m.position.set(p.x, api.height(p.x, p.z) + 1.3, p.z); m.userData.base = m.position.y; group.add(m); objs.push({ m: m, step: si, i: i }); });
      });
      if (cfg.relic) { var rm = itemModel('relic'); rm.position.set(cfg.relic.x, api.height(cfg.relic.x, cfg.relic.z) + 1.0, cfg.relic.z); rm.userData.base = rm.position.y; group.add(rm); objs.push({ m: rm, step: -1, i: 0 }); }
      stamina = STAM; tired = false; shakeV = 0; lastPos = null;
      api.hideMe(false); api.look(cfg.look); api.mood(true); api.flicker(n !== 1);
      Sfx.ambience(cfg.amb);
      var lane = Math.max(0, api.roster().findIndex(function (p) { return p.id === api.id; }));
      api.teleport(cfg.spawn.x + (lane % 5 - 2) * 2.2, cfg.spawn.z + Math.floor(lane / 5) * 2.5);
      $('endScreen').classList.add('hidden'); api.setInfo('');
      st.carding = true;
      $('fade').style.opacity = 1; setTimeout(function () { $('fade').style.opacity = 0; }, 600);
      var tok = st.token;
      card(cfg.title, cfg.name, 4200, function () {
        if (st.token !== tok || !st.on) return;
        st.carding = false;
        play(cfg.intro(names()), cfg.introCam(), function () {
          beginStep(0);
          if (n === 1) { activate(0); }
          if (cfg.relic) later(55, function () { radioTalk([cfg.relic.hint]); });
        });
      });
    }
    function beginStep(i) {
      var cfg = CH[st.ch], s = cfg.steps[i];
      if (!s) return;
      st.step = i; st.hold = 0;
      if (s.onStart) s.onStart(names());
      st.info = ''; refreshInfo();
    }
    function stepDone() {
      var cfg = CH[st.ch], s = cfg.steps[st.step];
      if (s.onDone) s.onDone(names());
      beginStep(st.step + 1);
    }
    function itemsLeft(si) { return objs.filter(function (o) { return o.step === si && o.m.visible; }).length; }
    function refreshInfo() {
      if (!st.on || st.carding || cut || st.caught || st.escaped) return;
      var cfg = CH[st.ch], s = cfg.steps[st.step], me = api.me(), t = '';
      if (!s || !me) return;
      var px = me.position.x, pz = me.position.z;
      if (s.type === 'item') {
        var best = 1e9, total = s.pts.length;
        objs.forEach(function (o) { if (o.step === st.step && o.m.visible) { var d = Math.hypot(o.m.position.x - px, o.m.position.z - pz); if (d < best) best = d; } });
        t = cfg.title + ' · ' + s.text + ' ' + (total - itemsLeft(st.step)) + '/' + total + ' · terdekat ' + Math.round(best) + ' m';
      } else if (s.type === 'hold') {
        t = 'Menuju ' + s.text + ' · ' + Math.round(Math.hypot(s.x - px, s.z - pz)) + ' m' + (st.hold > 0 ? ' · ' + Math.round(st.hold / s.secs * 100) + '%' : '');
      } else {
        t = 'LARI ke ' + s.text + ' · ' + Math.round(Math.hypot(s.x - px, s.z - pz)) + ' m';
      }
      if (t !== st.info) { st.info = t; api.setInfo(t); }
    }

    /* ---- item diambil ---- */
    function onItem(si, i, by, mine) {
      var key = si + ':' + i;
      if (st.got[key]) return;
      st.got[key] = true;
      var o = objs.filter(function (x) { return x.step === si && x.i === i; })[0];
      if (o) o.m.visible = false;
      var cfg = CH[st.ch], s = cfg.steps[si];
      if (s.kind !== 'bell') Sfx.pickup();
      if (s.onItem) s.onItem(i, by || 'Seseorang', names(), s.pts[i]);
      if (si === st.step && itemsLeft(si) === 0) later(0.2, function () { if (st.step === si) stepDone(); });
      refreshInfo();
    }

    function onRelic(by) {
      if (st.relic) return;
      st.relic = true; var cfg = CH[st.ch];
      objs.forEach(function (o) { if (o.step === -1) o.m.visible = false; });
      Sfx.chime(); Sfx.whisper(0.8);
      talk([[MEMORI, by + ' menemukan ' + cfg.relic.name + '. Benda itu terasa hangat... seperti masih bernapas.']]);
    }

    /* ---- monster ---- */
    function activate(k) {
      var m = mons[k], me = api.me(); if (!m || m.on) return;
      var cfg = CH[st.ch], px = me ? me.position.x : 0, pz = me ? me.position.z : 0;
      m.on = true; m.hunt = false;
      var a = Math.random() * 6.28, d = cfg.ai === 'hear' ? 45 : 48;
      m.x = Math.max(-190, Math.min(190, px + Math.sin(a) * d)); m.z = Math.max(-190, Math.min(190, pz + Math.cos(a) * d)); m.tx = m.x; m.tz = m.z;
      m.next = now() + 14; figs[k].visible = true; Sfx.stinger();
    }
    function alertAt(x, z) { mons.forEach(function (m) { if (m.on) { m.ax = x; m.az = z; m.at = now() + 22; } }); }
    function alive(id) { return !st.out[id] && !st.esc[id]; }
    function isHost() { var r = api.roster(); return r.length > 0 && r[0].id === api.id; }
    function targets() {
      var list = [], me = api.me();
      if (me && alive(api.id)) list.push({ x: me.position.x, z: me.position.z, run: api.running() });
      api.others().forEach(function (o, id) { if (o.seen && alive(id)) list.push({ x: o.target.x, z: o.target.z, run: o.anim === 2 }); });
      return list;
    }
    function hostMon(dt) {
      var cfg = CH[st.ch], tg = targets(), tNow = now();
      mons.forEach(function (m, k) {
        if (!m.on) return;
        var best = null, bd = 1e9;
        tg.forEach(function (t) { var d = Math.hypot(t.x - m.x, t.z - m.z); if (d < bd) { bd = d; best = t; } });
        var sp = cfg.speed();
        if (best && bd > 90) { var a = Math.random() * 6.28; m.x = best.x + Math.sin(a) * 52; m.z = best.z + Math.cos(a) * 52; bd = 52; }
        var gx = null, gz = null;
        if (cfg.ai === 'hear') {
          var loud = null, ld = 1e9;
          tg.forEach(function (t) { var d = Math.hypot(t.x - m.x, t.z - m.z); if (t.run && d < 55 && d < ld) { ld = d; loud = t; } });
          if (best && (bd < 13 || loud)) { m.hunt = true; m.huntT = 4; }
          else if (m.hunt) { m.huntT -= dt; if (m.huntT <= 0) m.hunt = false; }
          if (m.hunt && (loud || best)) { var tt = loud || best; gx = tt.x; gz = tt.z; }
          else if (m.hunt) m.hunt = false;
          else if (tNow < m.at) { gx = m.ax; gz = m.az; sp = 5.0; if (Math.hypot(m.ax - m.x, m.az - m.z) < 3) m.at = 0; }
          else { // patroli
            sp = 2.6;
            if (tNow > m.wt || Math.hypot(m.wx - m.x, m.wz - m.z) < 3) { var pt = tg.length ? tg[Math.floor(Math.random() * tg.length)] : { x: m.x, z: m.z }; m.wx = pt.x + (Math.random() - 0.5) * 70; m.wz = pt.z + (Math.random() - 0.5) * 70; m.wt = tNow + 12; }
            gx = m.wx; gz = m.wz;
          }
        } else if (best) {
          if (tNow > m.next && m.lunge <= 0) { m.lunge = 2.2; m.next = tNow + 16 + Math.random() * 10; }
          if (m.lunge > 0) { m.lunge -= dt; sp *= 1.45; }
          gx = best.x; gz = best.z;
        }
        if (gx !== null) {
          var dx = gx - m.x, dz = gz - m.z, d2 = Math.hypot(dx, dz);
          if (d2 > 0.2) { m.x += dx / d2 * sp * dt; m.z += dz / d2 * sp * dt; m.r = Math.atan2(dx, dz); }
        }
        m.tx = m.x; m.tz = m.z;
        if (tNow - m.sent > 0.16) { m.sent = tNow; api.send({ t: 'mon', k: k, x: +m.x.toFixed(1), z: +m.z.toFixed(1), r: +m.r.toFixed(2), l: m.lunge > 0 ? 1 : 0, h: m.hunt ? 1 : 0 }); }
      });
    }
    /* ---- alur bab oleh host: akhir bab, voting lanjut ---- */
    function hostFlow(dt) {
      if (st.carding || st.flowSent || st.ended) return;
      var r = api.roster(), live = r.filter(function (p) { return alive(p.id); }), esc = r.filter(function (p) { return st.esc[p.id]; });
      if (live.length) { st.allOutT = 0; return; }
      st.allOutT += dt;
      if (st.allOutT > (esc.length ? 2.5 : 6)) { st.flowSent = true; api.send({ t: 'cend', c: st.ch, all: esc.length ? 0 : 1 }); chapterEnd(!esc.length); }
    }
    function nextChapter() { return st.endAll ? st.ch : st.ch + 1; }
    function hostVote(dt) {
      if (!st.menu) return;
      var r = api.roster(), yes = r.filter(function (p) { return st.votes[p.id]; }), tNow = now();
      if (!yes.length) return;
      if (yes.length === r.length) { st.menu = false; api.send({ t: 'chap', n: nextChapter() }); applyChap(nextChapter()); return; }
      if (!st.vcOn) { st.vcOn = true; st.vcEnd = tNow + 10; }
      var left = Math.max(0, Math.ceil(st.vcEnd - tNow));
      if (tNow - st.vcSent > 0.9) { st.vcSent = tNow; api.send({ t: 'vc', left: left }); }
      voteText(left);
      if (tNow >= st.vcEnd) {
        var ids = yes.map(function (p) { return p.id; }); st.menu = false;
        api.send({ t: 'chap', n: nextChapter(), only: ids }); applyChap(nextChapter(), ids);
      }
    }
    function voteText(left) {
      var r = api.roster(), yes = r.filter(function (p) { return st.votes[p.id]; }).length;
      $('voteInfo').textContent = 'Setuju lanjut: ' + yes + '/' + r.length + (left > 0 ? ' · mulai dalam ' + left + ' dtk' : (st.voted ? ' · menunggu pemain lain...' : ''));
    }
    function applyChap(n, only) {
      if (only && only.indexOf(api.id) < 0) { api.toast('Kamu tidak memilih lanjut, kembali ke lobi.'); api.lobby(); return; }
      startChapter(n);
    }
    function chapterEnd(all) {
      if (st.ended || st.carding) return;
      st.ended = true; st.endAll = !!all;
      var cfg = CH[st.ch], n = names(), kind = (all || st.out[api.id]) ? 'bad' : (st.relic ? 'secret' : 'good');
      st.kind = kind; api.setInfo(''); api.danger(0); $('holdBar').style.opacity = 0; Sfx.humStop();
      if (kind !== 'bad') setGateOpen(true);
      if (st.ch === 2 && kind !== 'bad') { api.mood(false); api.flicker(false); Sfx.ambience(null); mons.forEach(function (m) { m.on = false; }); figs.forEach(function (f) { f.visible = false; }); }
      var sc = (kind === 'good' ? cfg.endGood : kind === 'bad' ? cfg.endBad : cfg.endSecret)(n);
      play(sc, cfg.endCam(), function () { showEndMenu(kind); });
    }
    function showEndMenu(kind) {
      var titles = { good: 'GOOD ENDING', bad: 'BAD ENDING', secret: 'SECRET ENDING' }, cfg = CH[st.ch], final = st.ch === 2;
      var texts = { good: 'Kamu selamat dari ' + cfg.title + '.', bad: st.endAll ? 'Semua tertangkap. ' + cfg.title + ' berakhir tragis.' : 'Kamu tertangkap sebelum bab ini usai.', secret: 'Kamu menemukan ' + (cfg.relic ? cfg.relic.name : 'rahasia') + ' dan membuka akhir tersembunyi!' };
      var el = $('endScreen'); el.classList.remove('hidden'); el.classList.toggle('win', kind !== 'bad'); el.classList.toggle('secret', kind === 'secret');
      $('endTitle').textContent = titles[kind]; $('endText').textContent = cfg.title + ' · ' + cfg.name + '\n\n' + texts[kind];
      var nb = $('btnNext'); nb.disabled = false; st.menu = true; st.voted = false; st.votes = {};
      if (final && !st.endAll) { nb.classList.add('hidden'); $('voteInfo').textContent = kind === 'bad' ? 'Cerita berakhir... untuk saat ini.' : 'TAMAT. Terima kasih sudah bermain!'; st.menu = false; }
      else { nb.classList.remove('hidden'); nb.textContent = st.endAll ? 'Ulangi ' + cfg.title : 'Lanjut: ' + CH[st.ch + 1].title; voteText(0); }
      if (final) api.report(kind !== 'bad');
      st.done = true; if (kind !== 'bad') Sfx.win(); else Sfx.lose();
    }
    $('btnNext').onclick = function () {
      if (!st.menu || st.voted) return;
      st.voted = true; st.votes[api.id] = 1; $('btnNext').disabled = true; api.send({ t: 'vote' }); voteText(0);
    };

    /* ---- tertangkap / lolos ---- */
    function caught() {
      if (st.caught || st.escaped || cut || st.carding) return;
      st.caught = true; st.out[api.id] = true;
      api.send({ t: 'out' });
      api.hideMe(true);
      scare(2, function () {
        hideSub(); api.danger(0);
        var others = api.roster().filter(function (p) { return alive(p.id); }).length;
        api.setInfo(others ? 'Tertangkap! Menonton temanmu... (' + others + ' masih hidup)' : 'Semua tertangkap... bab akan diulang.');
        Sfx.lose();
      });
    }
    function escapeNow() {
      if (st.escaped || st.caught) return;
      st.escaped = true; st.esc[api.id] = true; api.send({ t: 'esc', c: st.ch });
      api.danger(0); Sfx.chime(); Sfx.humStop(); st.info = '';
      api.setInfo('Kamu lolos! Menunggu teman lain... (boleh jalan-jalan)');
      say(NARATOR, 'Kamu lolos dari ' + CH[st.ch].title + '. Tunggu teman-temanmu.', '#94a3b8', 4);
    }

    /* ================= PER FRAME ================= */
    function frozen() { return !st.on || !!cut || st.caught || st.carding; }
    function move(run, dt) {
      if (run && !tired && stamina > 0) { stamina = Math.max(0, stamina - dt); if (stamina <= 0) { tired = true; Sfx.tired(); } return RUN; }
      stamina = Math.min(STAM, stamina + dt * 0.55);
      if (tired && stamina > 1.4) tired = false;
      return tired ? TIRED : WALK;
    }
    function nearestMon(p) {
      var bd = 1e9, bm = null;
      mons.forEach(function (m, k) { if (m.on && figs[k].visible) { var d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; bm = m; } } });
      return { m: bm, d: bd };
    }
    function update(p, dt, t) {
      if (!st.on || !CH) return;
      if (cut) updateCut(dt);
      if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) hideSub(); }
      for (var i = timers.length - 1; i >= 0; i--) { var tm = timers[i]; tm.t -= dt; if (tm.t <= 0) { timers.splice(i, 1); if (tm.tok === st.token) tm.fn(); } }
      var cfg = CH[st.ch];
      // item berputar
      objs.forEach(function (o) { if (o.m.visible) { o.m.rotation.y = t * 1.6; o.m.position.y = o.m.userData.base + Math.sin(t * 2 + o.i) * 0.18; } });
      var gd = gate.userData; gd.open += ((st.gateOpen ? 1 : 0) - gd.open) * Math.min(1, dt * 1.2);
      gd.doors[0].position.x = -6.2 - gd.open * 5.4; gd.doors[1].position.x = 6.2 + gd.open * 5.4;
      gd.lamp.scale.setScalar(1 + (st.gateOpen ? 0 : Math.max(0, Math.sin(t * 4)) * 0.3));
      if (altar.visible) { altar.userData.core.rotation.y = t * 2; altar.userData.core.position.y = 1.8 + Math.sin(t * 2) * 0.2; }
      // monster
      mons.forEach(function (m, k) {
        if (!m.on) return;
        if (!isHost()) { m.x += (m.tx - m.x) * Math.min(1, dt * 8); m.z += (m.tz - m.z) * Math.min(1, dt * 8); }
        if (figs[k].visible) { figs[k].position.set(m.x, api.height(m.x, m.z), m.z); figs[k].rotation.y = m.r; figs[k].userData.tick(t, true); }
      });
      if (st.on && !st.carding && isHost() && !cut) { mons.some(function (m) { return m.on; }) && hostMon(dt); flowT += dt; if (flowT > 0.5) { hostFlow(flowT); flowT = 0; } }
      if (st.menu && isHost()) hostVote(dt);
      // warga bayangan
      wargaPool.forEach(function (w) {
        if (!w.on || w.done) return;
        var dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz);
        if (d < 22) { var ry = Math.atan2(dx, dz), cur = w.f.rotation.y; w.f.rotation.y = cur + Math.atan2(Math.sin(ry - cur), Math.cos(ry - cur)) * Math.min(1, dt * 1.6); w.f.userData.tick(t, false); }
        if (d < 15 && !w.whispered) { w.whispered = true; Sfx.warga(); }
        if (d < 7.5) { w.done = true; w.f.visible = false; Sfx.stinger(); if (w.jump && !frozen()) { Sfx.whisper(1.3); setTimeout(function () { scare(1); }, 450); } }
      });
      if (frozen() && !(st.caught && !cut)) { api.danger(0); $('stam').style.opacity = 0; if (st.caught) spectateTick(); return; }
      if (st.caught) { spectateTick(); return; }
      // stamina
      var sb = $('stam'); sb.style.opacity = stamina < STAM - 0.05 ? 1 : 0; sb.firstChild.style.width = (stamina / STAM * 100) + '%'; sb.firstChild.style.background = tired ? '#ef4444' : '#22c55e';
      // langkah kaki
      if (lastPos) {
        var moved = Math.hypot(p.x - lastPos.x, p.z - lastPos.z); stepAcc += moved;
        var run = moved / Math.max(dt, 0.001) > 6.5, every = run ? 2.3 : 1.5;
        if (stepAcc > every) { stepAcc = 0; Sfx.step(run, 1); }
      }
      lastPos = { x: p.x, z: p.z };
      if (tired) { breathT -= dt; if (breathT <= 0) { Sfx.breath(1); breathT = 1.4; } }
      // langkah
      objs.forEach(function (o) { if (o.step === -1 && o.m.visible && !st.caught && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < PICK) { api.send({ t: 'rel', c: st.ch }); onRelic(api.myName()); } });
      var step = cfg.steps[st.step];
      if (step && !st.escaped) {
        if (step.type === 'item') {
          objs.forEach(function (o) {
            if (o.step === st.step && o.m.visible && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < PICK) { api.send({ t: 'it', c: st.ch, s: o.step, i: o.i }); onItem(o.step, o.i, api.myName(), true); }
          });
        } else if (step.type === 'hold') {
          var near = targets().some(function (q) { return Math.hypot(q.x - step.x, q.z - step.z) < 3.6; });
          st.hold = near ? st.hold + dt : Math.max(0, st.hold - dt * 0.5);
          var hb = $('holdBar'); hb.style.opacity = st.hold > 0 ? 1 : 0; hb.firstChild.style.width = Math.min(100, st.hold / step.secs * 100) + '%';
          Sfx.humLevel(Math.min(1, st.hold / step.secs));
          if (st.hold >= step.secs) { st.hold = 0; hb.style.opacity = 0; api.send({ t: 'sd', c: st.ch, s: st.step }); stepDone(); }
        } else if (step.type === 'goal') {
          var open = step.kind !== 'gate' || st.gateOpen;
          if (open && Math.hypot(p.x - step.x, p.z - step.z) < step.r && (step.kind !== 'gate' || p.z > GATE.z - 5)) { escapeNow(); return; }
        }
      }
      ambT += dt; if (ambT > 0.4) { ambT = 0; refreshInfo(); }
      // bisikan acak
      whisperT -= dt;
      if (whisperT <= 0) { whisperT = 35 + Math.random() * 30; if (!subTimer) { say('???', WHISPERS[Math.floor(Math.random() * WHISPERS.length)], '#9ca3af', 2.4); Sfx.whisper(1); } }
      // bahaya
      var nm = nearestMon(p), d = nm.d, near2 = Math.max(0, 1 - d / 30);
      api.danger(near2); shakeV = near2 > 0.55 ? (near2 - 0.55) * 0.5 : 0;
      beat -= dt;
      if (near2 > 0 && beat <= 0) { Sfx.heartbeat(0.4 + near2); beat = 1.2 - near2 * 0.8; }
      thudT -= dt;
      if (nm.m && d < 46 && thudT <= 0) { Sfx.thud(Math.max(0.1, 1 - d / 46)); thudT = (nm.m.hunt || cfg.ai === 'chase' ? 0.5 : 0.9); }
      if (d < CATCH && !st.escaped) caught();
    }
    var specI = 0;
    function spectateTick() { /* kamera ditangani camera() */ }
    function camera(c) {
      if (cut && cut.cam) { cut.cam(c, cut.t); return true; }
      if (st.on && st.caught) { // menonton teman yang masih hidup
        var list = []; api.others().forEach(function (o, id) { if (o.seen && alive(id)) list.push(o); });
        var tg = list[0];
        if (tg) { c.position.set(tg.g.position.x, tg.g.position.y + 7, tg.g.position.z - 9); c.lookAt(tg.g.position.x, tg.g.position.y + 2, tg.g.position.z); return true; }
      }
      return false;
    }

    /* ================= JARINGAN ================= */
    function receive(id, m) {
      if (!st.on) return;
      var who = (api.others().get(id) || {}).name || 'Teman';
      if (m.t === 'chap') { var n = m.n | 0; if (n >= 0 && n < 3) { st.menu = false; applyChap(n, Array.isArray(m.only) ? m.only : null); } return; }
      if (m.t === 'vote') { st.votes[id] = 1; if (st.menu) voteText(0); return; }
      if (m.t === 'vc') { if (st.menu) voteText(m.left | 0); return; }
      if (m.t === 'cend') { if ((m.c | 0) === st.ch) chapterEnd(!!m.all); return; }
      if (m.t === 'rel') { if ((m.c | 0) === st.ch) onRelic(who); return; }
      if ((m.c | 0) !== st.ch && m.c !== undefined) return;
      if (m.t === 'mon') {
        var k = m.k | 0, mo = mons[k]; if (!mo) return;
        if (!mo.on) { activate(k); mo.x = +m.x || 0; mo.z = +m.z || 0; }
        mo.tx = +m.x || 0; mo.tz = +m.z || 0; mo.r = +m.r || 0;
        if (m.l && mo.lunge <= 0) { mo.lunge = 0.5; Sfx.lunge(); }
        var h = !!m.h; if (h && !mo.hunt) { var me = api.me(); if (me && Math.hypot(mo.x - me.position.x, mo.z - me.position.z) < 60) Sfx.growl(0.9); } mo.hunt = h;
      } else if (m.t === 'it') {
        var si = m.s | 0, ii = m.i | 0; onItem(si, ii, who, false);
      } else if (m.t === 'sd') {
        if ((m.s | 0) === st.step) stepDone();
      } else if (m.t === 'out') {
        st.out[id] = true; api.setVisible(id, false); api.toast(who + ' tertangkap Sosok Hitam!'); Sfx.scream(0.35);
      } else if (m.t === 'esc') {
        st.esc[id] = true; api.setVisible(id, false); api.toast(who + ' berhasil lolos!');
      }
    }
    function begin(ch) {
      if (!CH) CH = chapters();
      st = fresh(); st.on = true; startChapter(Math.max(0, Math.min(2, ch | 0)));
    }
    function finish() {
      st.on = false; st.token = -1; timers = []; group.visible = false; clearObjs();
      mons.forEach(function (m, k) { m.on = false; if (figs[k]) figs[k].visible = false; });
      Sfx.ambience(null); Sfx.humStop(); api.danger(0); api.setInfo(''); api.flicker(false); api.hideMe(false);
      $('stam').style.opacity = 0; $('holdBar').style.opacity = 0; hideSub(); api.hudHide(false); $('card').classList.remove('on'); try { window.speechSynthesis.cancel(); } catch (e) {}
      $('bars').classList.remove('on'); $('btnSkip').classList.add('hidden'); cut = null; $('scare').style.display = 'none'; scareBusy = false; $('fade').style.opacity = 0;
    }
    return {
      begin: begin, finish: finish, update: update, camera: camera, receive: receive, frozen: frozen, move: move,
      isActive: function () { return st.on; },
      shake: function () { return shakeV; },
      isOut: function (id) { return !!(st.on && (st.out[id] || st.esc[id])); },
      setSound: function (on) { Sfx.setOn(on); },
      setTts: function (on) { ttsOn = !!on; if (!on) { try { window.speechSynthesis.cancel(); } catch (e) {} } },
      unlockAudio: function () { Sfx.unlock(); }
    };
  }
  window.Story = { create: create };
})();
