/* story.js — cerita "KABUR DARI SOSOK HITAM" (3 bab): cutscene, dialog, jumpscare, monster, item, altar, gerbang.
   Tiap bab = daftar langkah (cari item / tahan di altar / capai tujuan). Host room (pemain pertama) menggerakkan monster,
   menilai kapan bab selesai, dan memerintahkan bab berikutnya. Tiap pemain mengurus dirinya (ambil item, tertangkap, lolos)
   lalu memberi tahu yang lain. Pemain yang tertangkap menonton teman, lalu hidup lagi di bab berikutnya. */
(function () {
  'use strict';
  var Sfx = window.Sfx, ttsOn = true;
  var RUN = 8.2, WALK = 4.4, TIRED = 3.8, STAM = 14, CATCH = 1.7, PICK = 2.4;
  var KADES = 'Kepala Desa', WARKOP = 'Bu Warkop', LOG = 'Buku Log', SOSOK = 'Sosok Hitam', NARATOR = 'Narator', RADIO = 'Radio · Laras', DIARY = 'Buku Harian', SURAT = 'Surat', WIRYA = 'Pak Wirya', MEMORI = 'Ingatan';
  var FIXED = { 'Narator': '#94a3b8', 'Radio · Laras': '#fda4af', 'Buku Harian': '#fcd34d', 'Surat': '#fcd34d', 'Sosok Hitam': '#ef4444', 'Pak Wirya': '#fca5a5', 'Ingatan': '#c4b5fd', '???': '#9ca3af', 'Laras': '#fda4af', 'Kepala Desa': '#fca5a5', 'Bu Warkop': '#fdba74', 'Buku Log': '#fcd34d' };
  var VOICE = { 'Narator': [0.75, 0.9], 'Radio · Laras': [1.35, 1], 'Laras': [1.35, 1], 'Sosok Hitam': [0.05, 0.6], 'Pak Wirya': [0.4, 0.8], 'Buku Harian': [0.9, 0.85], 'Surat': [0.9, 0.85], 'Ingatan': [0.8, 0.8], '???': [0.2, 0.6], 'Kepala Desa': [0.35, 0.8], 'Bu Warkop': [1.1, 0.85], 'Buku Log': [0.9, 0.85] };
  var GATE = { x: 0, z: 132 };
  var WHISPERS = ['…jangan menoleh…', '…dia di belakangmu…', '…kami masih di sini…', '…napasmu terdengar…', '…lari…', '…Laras tidak sendirian…'];

  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); };
    var now = function () { return performance.now() / 1000; };
    var stage = window.Stage.create(api);
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var st = fresh(), cut = null, subTimer = 0, stamina = STAM, tired = false, timers = [], pendingChap = -1;
    var npcs = [], decoCars = [], ladders = [], cars = {}, mons = [], figs = [], wargaPool = [], objs = [], gate = null, altar = null, pendingKeyStep = null;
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
    var VKEY = { 'Narator': 'narator', 'Radio · Laras': 'radio', 'Laras': 'radio', 'Sosok Hitam': 'sosok', 'Pak Wirya': 'wirya', 'Buku Harian': 'buku', 'Surat': 'buku', 'Ingatan': 'ingatan', '???': 'bisik', 'Kepala Desa': 'wirya', 'Bu Warkop': 'ingatan', 'Buku Log': 'buku' };
    function vkey(who) { return VKEY[who] || (who === names().b ? 'b' : 'a'); }
    function speak(who, text) { // suara bawaan browser
      if (!ttsOn) return;
      browserSpeak(who, text);
    }
    function browserSpeak(who, text) { // TTS bawaan browser, bahasa Indonesia
      if (!window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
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
      var d = cut.done; cut = null;
      if (stageUsed) { stage.hide(); stageUsed = false; if (!st.caught) api.hideMe(false); api.look(st.lk || (CH && CH[st.ch].look)); }
      try { window.speechSynthesis.cancel(); } catch (e) {}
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
      } else if (kind === 'trafo' || kind === 'panel' || kind === 'kabel' || kind === 'seal' || kind === 'page') {
        var fm = new T.MeshLambertMaterial({ color: 0x6b7280 }), red = new T.MeshBasicMaterial({ color: kind === 'seal' ? 0xa855f7 : 0xdc2626, fog: false });
        if (kind === 'trafo') { var tb = new T.Mesh(new T.BoxGeometry(1.4, 1.8, 1.2), fm); tb.position.y = 0.9; g.add(tb); [-0.4, 0, 0.4].forEach(function (x) { var ins = new T.Mesh(new T.CylinderGeometry(0.07, 0.1, 0.5, 6), new T.MeshLambertMaterial({ color: 0xd6cfc2 })); ins.position.set(x, 2.05, 0); g.add(ins); }); }
        else if (kind === 'panel') { var pb = new T.Mesh(new T.BoxGeometry(1.2, 1.8, 0.5), new T.MeshLambertMaterial({ color: 0x9ca3af })); pb.position.y = 0.9; g.add(pb); }
        else if (kind === 'kabel') { var po = new T.Mesh(new T.CylinderGeometry(0.12, 0.16, 4, 6), new T.MeshLambertMaterial({ color: 0x5b4636 })); po.position.y = 2; g.add(po); var cb = new T.Mesh(new T.BoxGeometry(2.4, 0.1, 0.1), new T.MeshLambertMaterial({ color: 0x111111 })); cb.position.set(1.2, 0.3, 0); cb.rotation.z = -0.4; g.add(cb); }
        else if (kind === 'seal') { var rg = new T.Mesh(new T.TorusGeometry(0.9, 0.08, 6, 20), red); rg.position.y = 1.2; g.add(rg); var rg2 = new T.Mesh(new T.TorusGeometry(0.5, 0.06, 6, 16), red); rg2.position.y = 1.2; g.add(rg2); }
        else { var pg = new T.Mesh(new T.BoxGeometry(0.7, 0.04, 0.9), new T.MeshBasicMaterial({ color: 0xf5f0dc, fog: false })); g.add(pg); color = 0xf5f0dc; }
        if (kind !== 'page' && kind !== 'seal') { var lt = new T.Mesh(new T.SphereGeometry(0.12, 6, 6), red); lt.position.set(0, 1.9, 0.5); g.add(lt); }
        if (kind !== 'page') color = kind === 'seal' ? 0xa855f7 : 0xdc2626;
        g.add(beamOf(color, 10)); g.traverse(function (o) { if (o.isMesh) o.userData.noShadow = true; }); return g;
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
      [false, true].forEach(function (b) { var cr = stage.makeCar({ burnt: b }); cr.visible = false; group.add(cr); cars[b ? 'burnt' : 'ok'] = cr; });
      // altar: lingkaran batu + empat tiang + inti bercahaya
      altar = new T.Group();
      var stone = new T.MeshLambertMaterial({ color: 0x4b5563 });
      altar.add(new T.Mesh(new T.CylinderGeometry(3.4, 3.6, 0.3, 20), stone));
      for (var i = 0; i < 4; i++) { var a = i * Math.PI / 2 + 0.78, p = new T.Mesh(new T.BoxGeometry(0.6, 3, 0.6), stone); p.position.set(Math.sin(a) * 3, 1.5, Math.cos(a) * 3); altar.add(p); }
      altar.userData.core = new T.Mesh(new T.OctahedronGeometry(0.7, 0), new T.MeshBasicMaterial({ color: 0x9be7ff, fog: false })); altar.userData.core.position.y = 1.8; altar.add(altar.userData.core);
      altar.add(beamOf(0x9be7ff, 22)); altar.visible = false; group.add(altar);
      var NC = [0x2563eb, 0x16a34a, 0xdb2777, 0xf59e0b, 0x7c3aed, 0x0d9488, 0xdc2626, 0x64748b];
      for (var nI = 0; nI < 12; nI++) { var nh = window.Models.human(NC[nI % NC.length], nI * 3 + 1); nh.visible = false; nh.userData.nx = (nI % 2 ? 1 : -1) * (4 + (nI % 4) * 1.3); nh.userData.nz = -110 + nI * 18; nh.userData.dir = nI % 3 === 0 ? -1 : 1; nh.userData.sp = 1.1 + (nI % 4) * 0.25; group.add(nh); npcs.push(nh); }
      [[-6.5, -88, 0.1], [6.8, -52, 3.0], [-6.8, 12, 0.0], [6.6, 58, 3.2], [-6.5, 96, 0.2]].forEach(function (d) { var dc = stage.makeCar({}); dc.position.set(d[0], api.height(d[0], d[1]), d[1]); dc.rotation.y = d[2]; dc.visible = false; group.add(dc); decoCars.push(dc); });
      // monster & warga
      for (var k = 0; k < 2; k++) { var f = window.Models.shadowFigure(); f.visible = false; group.add(f); figs.push(f); mons.push({ on: false, x: 0, z: 0, r: 0, tx: 0, tz: 0, lunge: 0, next: 0, sent: 0, hunt: false, huntT: 0, wx: 0, wz: 0, wt: 0, ax: 0, az: 0, at: 0 }); }
      for (var w = 0; w < 6; w++) { var wf = window.Models.shadowFigure(); wf.scale.setScalar(0.92); wf.visible = false; group.add(wf); wargaPool.push({ f: wf, on: false, done: false, jump: false, x: 0, z: 0, whispered: false }); }
    }
    function setGateOpen(on) { st.gateOpen = on; gate.userData.lamp.material.color.setHex(on ? 0x22c55e : 0xdc2626); }

    /* ================= DATA BAB ================= */
    var sceneT0 = 0, stageUsed = false;
    function go(name) { var lk = stage.show(name); stageUsed = true; sceneT0 = cut ? cut.t : 0; api.hideMe(true); api.look(lk); }
    function stageCam(c, t) { stage.cam(c, t - sceneT0); }
    function ring() { for (var i = 0; i < 5; i++) (function (k) { setTimeout(function () { Sfx.tone(1500, 1500, 0.1, 'square', 0.13); Sfx.tone(1200, 1200, 0.1, 'square', 0.1, 0.14); }, k * 700); })(i); }
    var FIX0 = [{ x: -8, z: -98, kind: 'trafo' }, { x: 8, z: -72, kind: 'panel' }, { x: -9, z: -46, kind: 'kabel' }, { x: 9, z: -20, kind: 'trafo' }, { x: -8, z: 6, kind: 'panel' }, { x: 8, z: 36, kind: 'kabel' }, { x: -9, z: 68, kind: 'trafo' }, { x: 8, z: 102, kind: 'panel' }];
    var FIX = FIX0.map(function (p) { return { x: p.x, z: p.z, kind: p.kind, high: p.kind !== 'panel' }; });
    function seals() { return FIX.map(function (p) { return { x: p.x, z: p.z, kind: 'seal' }; }); }
    function prog(cfg, k) { if (!st.dark) return; st.lk = Object.assign({}, cfg.look, { hemi: Math.max(0.12, cfg.look.hemi + k) }); api.look(st.lk); }
    function chapters() {
      var C = [];
      // ---------------- BAB 1 ----------------
      C.push({
        title: 'BAB 1', name: 'Panggilan dari Desa Kelam', amb: 'ch1', spawn: { x: 0, z: -122 }, ai: 'chase', monsters: 1,
        look: { bg: 0x0a0f1c, near: 8, far: 70, hemi: 0.2, sun: 0.2 }, calm: true, crowd: true, calmLook: { bg: 0x33406a, near: 30, far: 120, hemi: 0.8, sun: 0.45 },
        car: { x: 6, z: -128, burnt: false },
        warga: [],
        speed: function () { return 3.8 + 0.5 * got(); },
        intro: function (n) {
          var L = [
            [NARATOR, 'Kantor PLN Unit Layanan, pukul 20.40. Hujan baru reda, dan kopi di mejamu sudah dingin.', function () { }],
            [NARATOR, 'Telepon di mejamu berdering. Nomor tidak dikenal.', ring],
            [n.a, 'Halo, PLN Unit Layanan, selamat malam.'],
            [KADES, 'Pak... saya Kepala Desa Kelam. Listrik kami mati total sejak sore. Ada delapan titik rusak: trafo, panel, dan kabel putus.', Sfx.radioStatic],
            [n.b, 'Delapan titik? Itu satu desa penuh, Pak. Besok pagi kami —'],
            [KADES, 'Jangan besok. Harus malam ini. Sebelum lewat tengah malam. Saya mohon.'],
            [n.a, 'Desa Kelam... bukannya desa yang dihindari orang?'],
            [NARATOR, 'Sambungan terputus sendiri. Di layar, durasi panggilan tertulis: 00:00.', Sfx.radioStatic],
            [NARATOR, 'Kalian mengemasi trafo cadangan, tang, kabel, dan senter. Lalu berangkat.', function () { stage.config({ warkop: true, uturnAt: 0, slow: 9, speed: 14 }); go('mobil'); Sfx.hum(0.08); setTimeout(Sfx.humStop, 400); }],
            [NARATOR, 'Jalan menuju Desa Kelam menembus hutan pinus. Tak ada lampu jalan. Tak ada kendaraan lain.'],
            [n.b, 'Sinyal hilang. Peta juga macet di satu titik.'],
            [n.a, 'Aku lapar sekali... dari siang belum makan.'],
            [n.b, 'Lihat! Ada lampu di depan. Warkop!', function () { Sfx.chime(); }],
            [NARATOR, 'Mobil berhenti. Aroma rawon dan kopi menyambut kalian.', function () { go('warkop'); Sfx.creak(); }],
            [WARKOP, 'Silakan duduk, Nak. Tinggal rawon dan teh hangat. Mau ke mana malam-malam begini?'],
            [n.a, 'Ke Desa Kelam, Bu. Ada kerusakan listrik.'],
            [WARKOP, 'Desa Kelam... Sudah dua puluh delapan tahun tak ada yang ke sana. Kalian bukan yang pertama. Dan bukan yang terakhir.', function () { Sfx.whisper(0.8); }],
            [n.b, 'Jam dindingnya mati, ya, Bu? Sudah pukul 21:12 dari tadi.'],
            [WARKOP, 'Makan saja dulu. Makanlah. Biar kalian ingat rasanya.', function () { var s = stage.scene('warkop'); if (s) s.figure.visible = true; Sfx.thud(0.6); scare(1); }],
            [NARATOR, 'Di jendela, sesuatu yang hitam berdiri menatap ke dalam tanpa berkedip. Ketika kalian menoleh lagi, ia menghilang.'],
            [n.a, 'Ayo pergi. Cepat habiskan, lalu kita jalan.'],
            [NARATOR, 'Mobil kembali menembus hutan. Lampu warkop mengecil di kaca spion... lalu padam.', function () { stage.config({ warkop: false, uturnAt: 0, slow: 0, speed: 14 }); go('mobil'); }],
            [NARATOR, 'Dan tiba-tiba, di antara pepohonan, desa itu muncul. Tak satu pun jendelanya menyala. Hanya bulan.', function () { Sfx.growl(0.5); }]
          ];
          return mk(L);
        },
        introCam: function () { stage.config({ warkop: true, uturnAt: 0, slow: 0, speed: 14 }); go('kantor'); return stageCam; },
        steps: [
          { type: 'fix', kind: 'trafo', text: 'titik kerusakan listrik', secs: 3.5, tools: true, pts: FIX, doneColor: 0x22c55e,
            onItem: function (i, by, n) {
              var c = CH[0], k = got(); Sfx.clank();
              if (st.dark) prog(c, 0.035 * k);
              if (k === 1) talk([[n.a, 'Satu beres. Gampang ternyata. Warga desa ramah juga, ya.']]);
              if (k === 2) talk([[n.b, 'Trafo ini hangus dari dalam, seperti dibakar sesuatu. Lanjut.']]);
              if (k === 3) talk([[n.a, 'Sepi juga ya, orang-orangnya masuk rumah semua.']]);
              if (k === 4) talk([[n.b, 'Kabelnya putus seperti digigit. Aneh.']]);
              if (k === 5) talk([[n.a, 'Tinggal tiga lagi. Semoga tidak ada masalah.']]);
              if (k === 6) talk([[n.b, 'Dua lagi. Entah kenapa tengkukku merinding.']]);
              if (k === 7) talk([[KADES, 'Bagus... tinggal satu. Terus, jangan berhenti.', Sfx.radioStatic], [n.a, 'Dari mana dia bicara? Kita tak bawa radio.']]);
              if (k === 8) {
                startDark(c); Sfx.chime();
                talk([[NARATOR, 'Delapan titik tersambung. Lampu-lampu desa menyala satu per satu.', Sfx.hum.bind(null, 0.3)], [KADES, 'Terima kasih... sekarang pulanglah. Jangan menoleh.', Sfx.radioStatic], [NARATOR, 'Di setiap jendela yang menyala, siluet hitam berdiri menghadap kalian. LARI KE MOBIL!', Sfx.siren]]);
                blackout([120, 60, 120]); later(1, Sfx.humStop);
              }
            } },
          { type: 'goal', kind: 'car', x: 6, z: -125, r: 7, text: 'mobil di gerbang desa' }
        ],
        relic: { x: -33, z: -5, name: 'Foto Regu 1998', hint: 'Sebuah foto tua tertinggal di sisi barat desa, di luar jalan. Kalau ketemu, bawa sampai mobil.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Sosok Hitam menarik kalian ke dalam gelap. Lampu desa padam, satu per satu.'],
            [NARATOR, 'Di mobil, radio menyala sendiri.', Sfx.radioStatic],
            [KADES, 'Terima kasih sudah memperbaikinya. Sekarang aku bebas.', function () { scare(1); }],
            [NARATOR, 'Kalian terbangun di kursi mobil. Kunci tak ada. Jam di dasbor: 21:12.', Sfx.clank]
          ]);
        },
        endSecret: function (n) { return drive(n, [[NARATOR, 'Dalam saku jaket, ada foto tua. Foto regu PLN, tahun 1998, di depan desa ini.', Sfx.paper], [n.a, 'Itu... wajah kita. Dua puluh delapan tahun lalu?'], [n.b, 'Tapi kita belum sebesar itu. Kita baru lahir...'], [NARATOR, 'Di balik foto tertulis tangan: "Regu yang tidak pernah pulang."', Sfx.whisper]]); },
        endGood: function (n) { return drive(n, []); },
        endCam: function (kind) { if (kind === 'bad') return stare(6, -112, 6, -128, 0, 3, 0.05); stage.config({ warkop: false, uturnAt: 34, slow: 0, speed: 14 }); go('mobil'); return stageCam; }
      });
      // ---------------- BAB 2 ----------------
      C.push({
        title: 'BAB 2', name: 'Pos Ronda Berdarah', amb: 'ch2', spawn: { x: -12, z: -112 }, ai: 'hear', monsters: 1,
        look: { bg: 0x1b2230, near: 1.5, far: 30, hemi: 0.3, sun: 0.1 },
        warga: [],
        speed: function () { return 6.3; },
        intro: function (n) {
          return mk([
            [NARATOR, 'Pos ronda. Gelap total. Hanya napas kalian yang terdengar.'],
            [n.a, 'Listrik padam lagi. Padahal baru kita nyalakan.'],
            [n.b, 'Dengar... di luar ada yang berjalan. Pelan sekali.'],
            [NARATOR, 'Sosok Hitam kini tak lagi mengejar sembarangan. Ia mendengar. Jangan berlari.', Sfx.growl.bind(null, 0.5)],
            [NARATOR, 'Di kolong bangku, ada sampul buku log PLN yang lapuk. Halamannya tersebar di empat sudut desa.', Sfx.paper],
            [n.b, 'Kumpulkan halamannya. Kita harus tahu apa yang sebenarnya terjadi.']
          ]);
        },
        introCam: function () { stage.config({ lanternOff: true }); go('pos'); return stageCam; },
        steps: [
          { type: 'item', kind: 'page', text: 'halaman buku log', pts: [{ x: 27, z: -60 }, { x: -27, z: -10 }, { x: 27, z: 45 }, { x: -27, z: 95 }],
            onItem: function (i, by, n, p) {
              Sfx.paper(); alertAt(p.x, p.z);
              var pg = [
                [LOG, 'Log PLN, 14 Agustus 1998. Regu: ' + n.a + ' dan ' + n.b + '. Dipanggil Kepala Desa Wirya untuk memperbaiki delapan titik padam.'],
                [LOG, 'Setelah titik kedelapan menyala, tanah bergetar. Sesuatu bangun. Pak Wirya berteriak: itu bukan kerusakan, itu segel!'],
                [LOG, 'Wirya sendiri yang memutus delapan titik itu, sebulan lalu, supaya Yang Hitam kelaparan. Listrik adalah makanannya.'],
                [LOG, 'Pak Wirya sudah meninggal sebelum kami tiba. Suara di telepon tadi... bukan dia.']
              ];
              talk([pg[i]].concat(i === 0 ? [[n.a, 'Itu nama kita.', Sfx.whisper]] : i === 3 ? [[n.b, 'Jadi yang menelepon... Yang Hitam sendiri?', function () { scare(1); }]] : []));
              if (i === 1) blackout([150, 80, 170]);
            } },
          { type: 'fix', kind: 'panel', text: 'Gardu Induk (tahan untuk memutus aliran)', secs: 8, pts: [{ x: -14, z: 60, kind: 'trafo' }], doneColor: 0x6b7280,
            onStart: function () { talk([[NARATOR, 'Gardu Induk. Sumber makanan Yang Hitam. Tahan di sana untuk memutus aliran, tapi ia pasti mendengarnya.', Sfx.hum.bind(null, 0.2)]]); },
            onItem: function (i, by, n) { Sfx.humStop(); Sfx.bell(1); alertAt(-14, 60); mons[0].hunt = true; blackout([200, 100, 200]); talk([[SOSOK, 'KALIAN... KEMBALI...', Sfx.growl], [NARATOR, 'Desa bergetar. Lari ke balai desa!', Sfx.siren]]); } },
          { type: 'goal', kind: 'balai', x: 0, z: 118, r: 6, text: 'balai desa' }
        ],
        relic: { x: -33, z: 100, name: 'Arloji Mandor', hint: 'Sebuah arloji tua tertinggal di sisi barat desa. Jarumnya berhenti di 21:12.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Balai desa gelap. Di meja, sebuah perekam kaset berputar sendiri.'],
            [KADES, 'Perbaiki lagi. Kalian pandai. Perbaiki semuanya.', Sfx.radioStatic],
            [NARATOR, 'Pintu menutup. Dua mata putih muncul dari dalam kegelapan.', function () { scare(1); }]
          ]);
        },
        endSecret: function (n) {
          return mk([
            [NARATOR, 'Arloji tua itu berdenting di tangan ' + n.a + '. Di baliknya terukir namamu dan tanggal 14 Agustus 1998.', Sfx.chime],
            [n.a, 'Aku... tidak ingat pernah memakai ini. Tapi ini milikku.'],
            [NARATOR, 'Jarum arloji bergerak mundur. Dan kalian melihat diri sendiri: dua puluh tujuh kali, dua puluh tujuh kali kalian datang ke desa ini.', function () { Sfx.whisper(1); }],
            [n.b, 'Kita... sudah mati?'],
            [NARATOR, 'Dari perekam kaset, suara Pak Wirya yang asli terdengar lemah: "...jangan perbaiki... putuskan semuanya..."', Sfx.radioStatic]
          ]);
        },
        endGood: function (n) {
          return mk([
            [NARATOR, 'Balai desa. Di atas meja, perekam kaset berputar. Suara serak seorang lelaki tua.', Sfx.radioStatic],
            [WIRYA, 'Siapa pun yang mendengar ini... delapan titik itu bukan rusak. Aku sendiri yang memutusnya.'],
            [WIRYA, 'Jangan perbaiki. Jangan percaya telepon. Putuskan semuanya, sebelum pukul dua belas...', Sfx.radioStatic],
            [NARATOR, 'Pita kaset kusut dan putus. Listrik di balai desa tiba-tiba menyala sendiri.'],
            [n.b, 'Dia melihat kita. Dia tahu kita sudah tahu.', function () { Sfx.growl(1); scare(1); }],
            [NARATOR, 'Dari semua rumah, delapan kabel menyala merah seperti urat. Yang Hitam berdiri di tengah desa dan menatap ke arah kalian.']
          ]);
        },
        endCam: function () { return stare(0, 100, 0, 118, 0, 4, 0.05); }
      });
      // ---------------- BAB 3 ----------------
      C.push({
        title: 'BAB 3', name: 'Siklus ke-37', amb: 'ch3', spawn: { x: 0, z: 0 }, ai: 'chase', monsters: 1,
        look: { bg: 0x2b0d12, near: 6, far: 60, hemi: 0.4, sun: 0.25, moon: 0xff7a66 },
        car: { x: 6, z: -128, burnt: true },
        warga: [],
        speed: function () { return Math.max(3.4, 6.4 - 0.35 * got()); },
        intro: function (n) {
          return mk([
            [NARATOR, 'Warkop itu muncul lagi, di tengah desa yang seharusnya tak punya warkop.', function () { }],
            [WARKOP, 'Ini kali ketiga puluh tujuh kalian duduk di sini. Makanlah. Kali ini ingatlah.'],
            [n.b, 'Tiga puluh tujuh kali?'],
            [WARKOP, 'Setiap kali Yang Hitam menelepon, kalian berangkat. Memperbaiki. Lalu mati. Lalu mengulang.'],
            [WARKOP, 'Kalian bukan karyawan PLN malam ini. Kalian regu yang tidak pernah pulang.', function () { Sfx.whisper(1); }],
            [n.a, 'Jadi ini rumah kita? Mobil yang hangus di gerbang itu...'],
            [WARKOP, 'Mobil kalian. Putuskan delapan segel itu. Lalu tarik tuas utama gardu. Ia akan melemah setiap kali satu putus.'],
            [NARATOR, 'Putuskan delapan segel. Tarik tuas utama. Lari ke gerbang.', function () { Sfx.bell(0.6); }]
          ]);
        },
        introCam: function () { go('warkop'); return stageCam; },
        steps: [
          { type: 'fix', kind: 'seal', text: 'segel yang harus diputus', secs: 3.5, pts: seals(), doneColor: 0x6b7280,
            onItem: function (i, by, n) {
              var c = CH[2]; prog(c, -0.025 * got()); Sfx.glass();
              if (i === 0) { activate(0); talk([[SOSOK, 'JANGAN...', Sfx.growl]]); }
              if (i === 1) { blackout([140, 80, 150]); talk([[n.a, 'Kabel ini langsung dingin. Dia melemah.']]); }
              if (i === 2) talk([[WIRYA, '(rekaman) Putuskan satu per satu. Jangan berhenti.', Sfx.radioStatic]]);
              if (i === 3) { talk([[NARATOR, 'Yang Hitam terus memburu, tapi langkahnya mulai goyah.', Sfx.stinger]]); }
              if (i === 4) { scare(1); talk([[SOSOK, 'KALIAN MILIKKU...', Sfx.growl]]); }
              if (i === 5) talk([[n.b, 'Aku ingat sekarang. Mobil itu, hutan itu, telepon itu.']]);
              if (i === 6) { blackout([100, 60, 100, 60, 300]); talk([[WIRYA, '(rekaman) Tinggal satu... Tinggal satu...']]); }
              if (i === 7) { talk([[NARATOR, 'Segel terakhir putus. Seluruh desa gelap total. Hanya tuas utama gardu yang masih berpendar.', Sfx.glass]]); }
            } },
          { type: 'hold', x: 0, z: 78, secs: 10, text: 'tuas utama gardu',
            onStart: function () { altar.visible = true; Sfx.hum(0.2); talk([[NARATOR, 'Tuas utama gardu. Tahan di sana. Mereka akan datang, tapi mereka sudah lemah.', Sfx.thud.bind(null, 0.8)]]); },
            onDone: function () {
              Sfx.humStop(); Sfx.glass(); Sfx.bell(1.2); stamina = STAM; tired = false;
              api.look({ bg: 0x7a3b3b, near: 10, far: 120, hemi: 0.65, sun: 0.55 }); setGateOpen(true); Sfx.gateOpen();
              talk([[WIRYA, '(rekaman) Selesai. Pulanglah, Nak. Lari ke gerbang!', Sfx.radioStatic]]);
            } },
          { type: 'goal', kind: 'gate', x: GATE.x, z: GATE.z, r: 7, text: 'gerbang desa' }
        ],
        relic: { x: -33, z: 40, name: 'Kartu Pegawai', hint: 'Dua kartu pegawai tertinggal di sisi barat desa. Kalau ketemu, bawa ke gerbang.' },
        endBad: function (n) {
          return mk([
            [NARATOR, 'Satu segel gagal diputus. Cahaya merah mengalir kembali ke desa.'],
            [NARATOR, 'Gelap. Lalu terang. Kalian duduk di kantor PLN. Pukul 20:40.', function () { Sfx.clank(); }],
            [NARATOR, 'Telepon berdering. Kalian mengangkatnya.', ring],
            [KADES, 'Halo, Pak... saya Kepala Desa Kelam. Listrik kami mati...', Sfx.radioStatic],
            [n.a, 'Suara ini... itu suaraku!', function () { scare(2); }],
            [NARATOR, 'Siklus ke-38 dimulai.']
          ]);
        },
        endSecret: function (n) {
          return mk([
            [NARATOR, 'Di gerbang, dua kartu pegawai berpendar di tangan kalian. Tanda tangan di baliknya sama: tanda tangan kalian.', Sfx.chime],
            [n.b, 'Tiga puluh tujuh tanda tangan. Setiap siklus kita menandatangani sendiri.'],
            [WIRYA, 'Cukup, Nak. Kalian sudah membayar semuanya.', Sfx.radioBlip],
            [NARATOR, 'Yang Hitam meluruh seperti abu. Fajar menyentuh mobil hangus itu, dan ia berubah menjadi mobil putih yang utuh.', Sfx.win],
            [NARATOR, 'Pukul 06:00. Telepon di kantor PLN tidak berdering lagi. Siklus berhenti. Kalian bisa pulang.', function () { Sfx.title(); }]
          ]);
        },
        endGood: function (n) {
          return mk([
            [NARATOR, 'Gerbang terbuka. Fajar pertama menyentuh jalan desa.'],
            [NARATOR, 'Yang Hitam berdiri di tengah gerbang, tapi tubuhnya retak seperti arang.', function () { figs[0].visible = true; figs[0].position.set(GATE.x, gate.position.y, GATE.z - 1); figs[0].rotation.y = Math.PI; Sfx.growl(1); }],
            [SOSOK, 'Aku... hanya ingin... listrik...'],
            [n.a, 'Kamu sudah memakan satu desa. Cukup.'],
            [NARATOR, 'Matahari memecahkan bayangannya. Ia lenyap bersama kabut terakhir.', function () { figs[0].visible = false; Sfx.chime(); }],
            [NARATOR, 'Bangkai mobil di gerbang berderit pelan. Di dalamnya, dua kerangka berpegangan tangan. Akhirnya mereka boleh beristirahat.', Sfx.win],
            [NARATOR, 'Siklus berhenti. Tapi satu pertanyaan masih menggantung: siapa yang menekan nomor kantor PLN itu pertama kali?', function () { Sfx.stinger(); scare(1); }]
          ]);
        },
        endCam: function (kind) { if (kind === 'bad') { go('kantor'); return stageCam; } if (kind === 'secret') { go('kantor'); return stageCam; } return stare(GATE.x + 4, GATE.z + 20, GATE.x, GATE.z - 2, 0, 3.5, 0.08); }
      });
      return C;
    }
    function drive(n, extra) {
      var L = [
        [NARATOR, 'Lampu desa menyala. Kalian pulang. Tak seorang pun menoleh ke belakang.'],
        [n.a, 'Selesai juga. Aku mau tidur seharian.']
      ].concat(extra).concat([
        [n.b, 'Tunggu. Jam di dasbor masih 21:12.', function () { Sfx.thud(0.5); }],
        [NARATOR, 'Pohon pinus lewat. Lewat lagi. Pohon yang sama. Jalan yang sama.'],
        [n.b, 'Warkop tadi mana? Harusnya kita lewati di sini.'],
        [n.a, 'Sudah satu jam menyetir. Bensin masih penuh... Ini tidak masuk akal.'],
        [NARATOR, 'Dua jam. Tiga jam. Jalan hutan tak ada ujungnya.', function () { Sfx.heartbeat(1); }],
        [n.b, 'Putar balik! Sekarang!'],
        [NARATOR, 'Mereka berputar. Dan di ujung jalan, lampu-lampu desa yang sama kembali muncul.', function () { Sfx.growl(0.4); }],
        [n.a, 'Kita tidak bisa pulang. Mengungsi dulu di pos ronda, tunggu pagi.'],
        [NARATOR, 'Pos ronda itu kosong. Satu lentera tua tergantung di tiang.', function () { stage.config({ lanternOff: false }); go('pos'); }],
        [n.b, 'Gantian jaga, ya. Aku tidur duluan.'],
        [NARATOR, 'Menjelang tengah malam, lentera berkedip. Lalu seluruh desa mati listrik.', function () { stage.config({ lanternOff: true }); blackout([300, 100, 400]); Sfx.knock(); }],
        [SOSOK, '...kalian... belum... selesai...', function () { scare(1); }]
      ]);
      return mk(L);
    }
    var CH = null;
    function got() { var c = 0; for (var k in st.got) if (st.got[k]) c++; return c; }

    /* ================= ALUR BAB ================= */
    function clearObjs() { objs.forEach(function (o) { group.remove(o.m); }); objs = []; }
    function startChapter(n) {
      if (!CH) CH = chapters();
      var cfg = CH[n];
      var keepOn = st.on;
      st = fresh(); st.on = keepOn; st.ch = n; st.dark = !CH[n].calm; st.tool = null; api.setLift(null); st.token = (startChapter.tok = (startChapter.tok || 0) + 1);
      timers = []; pendingChap = -1; clearObjs(); ensureStatic();
      group.visible = true; gate.visible = cfg.steps.some(function (s) { return s.kind === 'gate'; }); altar.visible = false;
      altar.position.set(0, api.height(0, 78), 78); setGateOpen(false); gate.userData.open = 0;
      mons.forEach(function (m, k) { m.on = false; m.lunge = 0; m.hunt = false; figs[k].visible = false; });
      wargaPool.forEach(function (w, i) { var d = cfg.warga[i]; w.on = !!d; w.done = false; w.whispered = false; if (d) { w.x = d.x; w.z = d.z; w.jump = !!d.jump; w.f.position.set(d.x, api.height(d.x, d.z), d.z); w.f.rotation.y = Math.PI; } w.f.visible = !!d && st.dark; });
      cfg.steps.forEach(function (s, si) {
        if (s.type !== 'item' && s.type !== 'fix') return;
        s.pts.forEach(function (p, i) {
          var fx = s.type === 'fix', m = itemModel(p.kind || s.kind), top = m;
          if (fx && p.high) { top = new T.Group(); var pole = new T.Mesh(new T.CylinderGeometry(0.14, 0.2, 4.2, 6), new T.MeshLambertMaterial({ color: 0x5b4636 })); pole.position.y = 2.1; pole.userData.pole = 1; top.add(pole); m.position.y = 3.6; top.add(m); }
          top.position.set(p.x, api.height(p.x, p.z) + (fx ? 0 : 1.3), p.z); top.userData.base = top.position.y; group.add(top); objs.push({ m: top, step: si, i: i, fix: fx, done: false, high: !!p.high, ladder: false });
        });
      });
      if (cfg.relic) { var rm = itemModel('relic'); rm.position.set(cfg.relic.x, api.height(cfg.relic.x, cfg.relic.z) + 1.0, cfg.relic.z); rm.userData.base = rm.position.y; group.add(rm); objs.push({ m: rm, step: -1, i: 0, done: false }); }
      ladders.forEach(function (l) { group.remove(l); }); ladders = []; closeMini(); $('inv').style.display = 'none'; hideAct();
      npcs.forEach(function (nh, k) { nh.visible = !!cfg.crowd; nh.position.set(nh.userData.nx, api.height(nh.userData.nx, nh.userData.nz), nh.userData.nz); });
      decoCars.forEach(function (dc) { dc.visible = cfg.crowd !== false; });
      cars.ok.visible = cars.burnt.visible = false;
      if (cfg.car) { var cr = cars[cfg.car.burnt ? 'burnt' : 'ok']; cr.visible = true; cr.position.set(cfg.car.x, api.height(cfg.car.x, cfg.car.z), cfg.car.z); cr.rotation.y = Math.PI / 2; }
      stamina = STAM; tired = false; shakeV = 0; lastPos = null;
      stage.hide(); stageUsed = false; st.lk = cfg.calm ? cfg.calmLook : null; st.fixT = 0; api.hideMe(false); api.look(st.lk || cfg.look); api.mood(true); api.flicker(n !== 1 && st.dark);
      Sfx.ambience(st.dark ? cfg.amb : null); Sfx.gamelan(st.dark ? 'dark' : 'calm');
      var lane = Math.max(0, api.roster().findIndex(function (p) { return p.id === api.id; }));
      api.teleport(cfg.spawn.x + (lane % 5 - 2) * 2.2, cfg.spawn.z + Math.floor(lane / 5) * 2.5);
      $('endScreen').classList.add('hidden'); api.setInfo('');
      st.carding = true;
      $('fade').style.opacity = 1; setTimeout(function () { $('fade').style.opacity = 0; }, 600);
      var tok = st.token;
      var introScr = cfg.intro(names()); // dibuat dulu agar suara sempat disiapkan
      card(cfg.title, cfg.name, 4200, function () {
        if (st.token !== tok || !st.on) return;
        st.carding = false;
        play(introScr, cfg.introCam(), function () {
          beginStep(0);
          if (n === 1) { activate(0); }
          if (cfg.relic) later(55, function () { talk([[MEMORI, cfg.relic.hint]]); });
        });
      });
    }
    function beginStep(i) {
      var cfg = CH[st.ch], s = cfg.steps[i];
      if (!s) return;
      st.step = i; st.hold = 0; $('inv').style.display = s.tools ? 'flex' : 'none'; if (!s.tools) hideAct(); if (s.tools) { talk([[NARATOR, 'Tas: Tang dan Tangga sudah ada. Titik di atas tiang butuh Tangga dulu, lalu perbaiki dengan Tang.']]); }
      if (s.onStart) s.onStart(names());
      st.info = ''; refreshInfo();
    }
    function stepDone() {
      var cfg = CH[st.ch], s = cfg.steps[st.step];
      if (s.onDone) s.onDone(names());
      beginStep(st.step + 1);
    }
    function itemsLeft(si) { return objs.filter(function (o) { return o.step === si && !o.done; }).length; }
    function refreshInfo() {
      if (!st.on || st.carding || cut || st.caught || st.escaped) return;
      var cfg = CH[st.ch], s = cfg.steps[st.step], me = api.me(), t = '';
      if (!s || !me) return;
      var px = me.position.x, pz = me.position.z;
      if (s.type === 'item' || s.type === 'fix') {
        var best = 1e9, total = s.pts.length;
        objs.forEach(function (o) { if (o.step === st.step && !o.done) { var d = Math.hypot(o.m.position.x - px, o.m.position.z - pz); if (d < best) best = d; } });
        t = cfg.title + ' · ' + s.text + ' ' + (total - itemsLeft(st.step)) + '/' + total + ' · terdekat ' + Math.round(best) + ' m';
      } else if (s.type === 'hold') {
        t = 'Menuju ' + s.text + ' · ' + Math.round(Math.hypot(s.x - px, s.z - pz)) + ' m' + (st.hold > 0 ? ' · ' + Math.round(st.hold / s.secs * 100) + '%' : '');
      } else {
        t = 'LARI ke ' + s.text + ' · ' + Math.round(Math.hypot(s.x - px, s.z - pz)) + ' m';
      }
      if (t !== st.info) { st.info = t; api.setInfo(t); }
    }

    /* ---- tas, tangga, tang, minigame kabel ---- */
    var actKey = '';
    function showAct(label, ok, hint) { var el = $('btnAct'), k = label + ok; if (k !== actKey) { actKey = k; el.textContent = ok ? label : hint; el.classList.toggle('dis', !ok); el.classList.remove('hidden'); el._ok = ok; } }
    function hideAct() { if (actKey !== '') { actKey = ''; $('btnAct').classList.add('hidden'); } }
    function selTool(t) { st.tool = st.tool === t ? null : t; $('invTang').classList.toggle('sel', st.tool === 'tang'); $('invLadder').classList.toggle('sel', st.tool === 'ladder'); actKey = ''; }
    $('invTang').onclick = function () { selTool('tang'); }; $('invLadder').onclick = function () { selTool('ladder'); };
    function toolStep(p) {
      var fo = st.up || null, bd = 3.4;
      if (!fo) objs.forEach(function (o) { if (o.step === st.step && !o.done) { var d = Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z); if (d < bd) { bd = d; fo = o; } } });
      st.near = fo; $('btnDown').classList.toggle('hidden', !st.up);
      if (!fo) { hideAct(); return; }
      if (st.up) showAct('Perbaiki dengan Tang', st.tool === 'tang', 'Pilih Tang di tas');
      else if (fo.high && !fo.ladder) showAct('Pasang Tangga', st.tool === 'ladder', 'Titik tinggi: pilih Tangga di tas');
      else if (fo.high) showAct('Naik Tangga', true, '');
      else showAct('Perbaiki dengan Tang', st.tool === 'tang', 'Pilih Tang di tas');
    }
    function descend() { st.up = null; st.climb = null; api.setLift(null); $('btnDown').classList.add('hidden'); actKey = ''; }
    function climb(o) { st.climb = { o: o, t: 0 }; api.teleport(o.m.position.x + 0.45, o.m.position.z + 0.0); hideAct(); }
    $('btnDown').onclick = descend;
    function placeLadder(o) {
      if (o.ladder) return; o.ladder = true;
      var l = new T.Group(), wood = new T.MeshLambertMaterial({ color: 0xb08040 });
      [-0.32, 0.32].forEach(function (x) { var r = new T.Mesh(new T.BoxGeometry(0.08, 4.6, 0.08), wood); r.position.set(x, 2.3, 0); l.add(r); });
      for (var k = 0; k < 9; k++) { var rg = new T.Mesh(new T.BoxGeometry(0.64, 0.06, 0.06), wood); rg.position.set(0, 0.4 + k * 0.5, 0); l.add(rg); }
      l.position.set(o.m.position.x + 0.45, o.m.position.y, o.m.position.z); l.rotation.z = 0; group.add(l); ladders.push(l); Sfx.clank();
    }
    var mini = null;
    var WCOL = ['#ef4444', '#3b82f6', '#eab308', '#22c55e'];
    function openMini(o) {
      var order = [0, 1, 2, 3].sort(function () { return Math.random() - 0.5; });
      mini = { o: o, right: order, link: [-1, -1, -1, -1], drag: -1, px: 0, py: 0 };
      st.mini = true; $('mini').classList.remove('hidden'); hideAct(); drawMini(); Sfx.hum(0.1);
    }
    function closeMini() { if (!mini) return; mini = null; st.mini = false; $('mini').classList.add('hidden'); Sfx.humStop(); }
    function drawMini() {
      if (!mini) return;
      var cv = $('miniC'), g = cv.getContext('2d'), W = cv.width, H = cv.height, i;
      g.clearRect(0, 0, W, H); g.lineCap = 'round';
      for (i = 0; i < 4; i++) { // kabel putus: kiri tetap, kanan diacak
        var y = 50 + i * 66, ry = 50 + mini.right.indexOf(i) * 66;
        g.fillStyle = WCOL[i]; g.fillRect(14, y - 14, 38, 28); g.fillRect(W - 52, ry - 14, 38, 28);
        if (mini.link[i] === 1) { g.strokeStyle = WCOL[i]; g.lineWidth = 10; g.beginPath(); g.moveTo(52, y); g.lineTo(W - 52, ry); g.stroke(); }
      }
      if (mini.drag >= 0) { g.strokeStyle = WCOL[mini.drag]; g.lineWidth = 10; g.beginPath(); g.moveTo(52, 50 + mini.drag * 66); g.lineTo(mini.px, mini.py); g.stroke(); }
    }
    (function () {
      var cv = $('miniC');
      function pt(e) { var r = cv.getBoundingClientRect(); return { x: (e.clientX - r.left) * cv.width / r.width, y: (e.clientY - r.top) * cv.height / r.height }; }
      cv.addEventListener('pointerdown', function (e) {
        if (!mini) return; var p = pt(e); cv.setPointerCapture(e.pointerId);
        for (var i = 0; i < 4; i++) if (mini.link[i] !== 1 && p.x < 90 && Math.abs(p.y - (50 + i * 66)) < 30) { mini.drag = i; mini.px = p.x; mini.py = p.y; }
        drawMini();
      });
      cv.addEventListener('pointermove', function (e) { if (!mini || mini.drag < 0) return; var p = pt(e); mini.px = p.x; mini.py = p.y; drawMini(); });
      function up(e) {
        if (!mini || mini.drag < 0) return; var p = pt(e), d = mini.drag; mini.drag = -1;
        if (p.x > cv.width - 100 && Math.abs(p.y - (50 + mini.right.indexOf(d) * 66)) < 30) { mini.link[d] = 1; Sfx.tone(900 + d * 150, 900 + d * 150, 0.12, 'square', 0.12); }
        else Sfx.tone(160, 120, 0.15, 'sawtooth', 0.1);
        drawMini();
        if (mini.link.every(function (v) { return v === 1; })) {
          var o = mini.o; setTimeout(function () { if (!mini) return; closeMini(); if (o.done) return; Sfx.chime(); api.send({ t: 'it', c: st.ch, s: o.step, i: o.i }); onItem(o.step, o.i, api.myName(), true); }, 350);
        }
      }
      cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
      $('miniX').onclick = closeMini;
      $('btnAct').onclick = function () {
        var o = st.near; if (!o || !st.on || frozen()) return;
        if (!this._ok) { api.toast(o.high && !o.ladder ? 'Buka tas, pilih Tangga.' : 'Buka tas, pilih Tang.'); return; }
        if (o.high && !o.ladder) { placeLadder(o); api.send({ t: 'ld', c: st.ch, s: o.step, i: o.i }); } else if (o.high && !st.up) climb(o); else openMini(o);
      };
    })();
    function startDark(cfg) {
      if (st.dark) return; st.dark = true; st.lk = cfg.look; api.look(cfg.look); api.flicker(true); Sfx.ambience(cfg.amb); Sfx.gamelan('dark');
      npcs.forEach(function (nh) { nh.visible = false; }); decoCars.forEach(function (dc) { dc.visible = false; });
      wargaPool.forEach(function (w) { if (w.on && !w.done) w.f.visible = true; });
      blackout([300, 120, 200, 90, 500]); Sfx.stinger();
    }

    /* ---- item diambil ---- */
    function onItem(si, i, by, mine) {
      var key = si + ':' + i;
      if (st.got[key]) return;
      st.got[key] = true;
      var o = objs.filter(function (x) { return x.step === si && x.i === i; })[0];
      var cfg = CH[st.ch], s = cfg.steps[si];
      if (o) { if (st.up === o) descend(); o.done = true; if (o.fix) o.m.traverse(function (q) { if (q.isMesh && q.material && q.material.color && !q.userData.pole) { q.material = q.material.clone(); q.material.color.setHex(s.doneColor || 0x22c55e); if (q.material.opacity < 0.5) q.material.opacity = 0.05; } }); else o.m.visible = false; }
      if (s.type === 'item' && s.kind !== 'bell' && s.kind !== 'page') Sfx.pickup();
      if (s.onItem) s.onItem(i, by || 'Seseorang', names(), s.pts[i]);
      if (si === st.step && itemsLeft(si) === 0) later(0.2, function () { if (st.step === si) stepDone(); });
      refreshInfo();
    }

    function onRelic(by) {
      if (st.relic) return;
      st.relic = true; var cfg = CH[st.ch];
      objs.forEach(function (o) { if (o.step === -1) { o.m.visible = false; o.done = true; } });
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
      play(sc, cfg.endCam(kind), function () { showEndMenu(kind); });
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
      st.caught = true; st.out[api.id] = true; closeMini(); descend();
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
    function frozen() { return !st.on || !!cut || st.caught || st.carding || !!st.mini || !!st.climb; }
    function move(run, dt) {
      if (run && !tired && stamina > 0) { stamina = Math.max(0, stamina - dt); if (stamina <= 0) { tired = true; Sfx.tired(); } return RUN; }
      stamina = Math.min(STAM, stamina + dt * 1.6);
      if (tired && stamina > 2.5) tired = false;
      return tired ? TIRED : WALK;
    }
    function nearestMon(p) {
      var bd = 1e9, bm = null;
      mons.forEach(function (m, k) { if (m.on && figs[k].visible) { var d = Math.hypot(m.x - p.x, m.z - p.z); if (d < bd) { bd = d; bm = m; } } });
      return { m: bm, d: bd };
    }
    function update(p, dt, t) {
      if (st.climb) { st.climb.t += dt; var ly = Math.min(3.6, st.climb.t * 2.6); api.setLift(ly); if (ly >= 3.6) { st.up = st.climb.o; st.climb = null; actKey = ''; } }
      if (!st.on || !CH) return;
      if (cut) updateCut(dt);
      if (stageUsed) stage.tick(dt, cut ? cut.t - sceneT0 : 0);
      if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) hideSub(); }
      for (var i = timers.length - 1; i >= 0; i--) { var tm = timers[i]; tm.t -= dt; if (tm.t <= 0) { timers.splice(i, 1); if (tm.tok === st.token) tm.fn(); } }
      var cfg = CH[st.ch];
      // item berputar
      objs.forEach(function (o) { if (o.m.visible && !o.fix) { o.m.rotation.y = t * 1.6; o.m.position.y = o.m.userData.base + Math.sin(t * 2 + o.i) * 0.18; } });
      var gd = gate.userData; gd.open += ((st.gateOpen ? 1 : 0) - gd.open) * Math.min(1, dt * 1.2);
      gd.doors[0].position.x = -6.2 - gd.open * 5.4; gd.doors[1].position.x = 6.2 + gd.open * 5.4;
      gd.lamp.scale.setScalar(1 + (st.gateOpen ? 0 : Math.max(0, Math.sin(t * 4)) * 0.3));
      if (altar.visible) { altar.userData.core.rotation.y = t * 2; altar.userData.core.position.y = 1.8 + Math.sin(t * 2) * 0.2; }
      if (cfg.crowd && !st.dark) npcs.forEach(function (nh) {
        var u = nh.userData; u.nz += u.dir * u.sp * dt; if (u.nz > 112) u.dir = -1; if (u.nz < -112) u.dir = 1;
        nh.position.set(u.nx, api.height(u.nx, u.nz), u.nz); nh.rotation.y = u.dir > 0 ? 0 : Math.PI; window.Models.animate(nh, 1, dt, t);
      });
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
        if (!w.on || w.done || !st.dark) return;
        var dx = p.x - w.x, dz = p.z - w.z, d = Math.hypot(dx, dz);
        if (d < 22) { var ry = Math.atan2(dx, dz), cur = w.f.rotation.y; w.f.rotation.y = cur + Math.atan2(Math.sin(ry - cur), Math.cos(ry - cur)) * Math.min(1, dt * 1.6); w.f.userData.tick(t, false); }
        if (d < 15 && !w.whispered) { w.whispered = true; Sfx.warga(); }
        if (d < 7.5) { w.done = true; w.f.visible = false; Sfx.stinger(); if (w.jump && !frozen()) { Sfx.whisper(1.3); setTimeout(function () { scare(1); }, 450); } }
      });
      if (frozen() && !(st.caught && !cut)) { hideAct(); api.danger(0); $('stam').style.opacity = 0; if (st.caught) spectateTick(); return; }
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
      objs.forEach(function (o) { if (o.step === -1 && !o.done && o.m.visible && !st.caught && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < PICK) { api.send({ t: 'rel', c: st.ch }); onRelic(api.myName()); } });
      var step = cfg.steps[st.step];
      if (step && !st.escaped) {
        if (step.type === 'item') {
          objs.forEach(function (o) {
            if (o.step === st.step && !o.done && o.m.visible && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < PICK) { api.send({ t: 'it', c: st.ch, s: o.step, i: o.i }); onItem(o.step, o.i, api.myName(), true); }
          });
        } else if (step.type === 'fix' && step.tools) { toolStep(p);
        } else if (step.type === 'fix') {
          var fo = null; objs.forEach(function (o) { if (o.step === st.step && !o.done && Math.hypot(o.m.position.x - p.x, o.m.position.z - p.z) < 3.2) fo = o; });
          var hb2 = $('holdBar');
          if (fo) {
            if (st.fixO !== fo) { st.fixO = fo; st.fixT = 0; }
            if (st.fixT === 0) Sfx.hum(0.15);
            st.fixT += dt; hb2.style.opacity = 1; hb2.firstChild.style.width = Math.min(100, st.fixT / step.secs * 100) + '%'; Sfx.humLevel(Math.min(1, st.fixT / step.secs));
            if (st.fixT >= step.secs) { st.fixT = 0; st.fixO = null; hb2.style.opacity = 0; Sfx.humStop(); api.send({ t: 'it', c: st.ch, s: o2s(fo), i: fo.i }); onItem(fo.step, fo.i, api.myName(), true); }
          } else if (st.fixT > 0) { st.fixT = 0; st.fixO = null; hb2.style.opacity = 0; Sfx.humStop(); }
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
      if (whisperT <= 0) { whisperT = 35 + Math.random() * 30; if (!subTimer && st.dark) { say('???', WHISPERS[Math.floor(Math.random() * WHISPERS.length)], '#9ca3af', 2.4); Sfx.whisper(1); } }
      // bahaya
      var nm = nearestMon(p), d = nm.d, near2 = Math.max(0, 1 - d / 24);
      api.danger(near2); shakeV = near2 > 0.55 ? (near2 - 0.55) * 0.5 : 0;
      beat -= dt;
      if (near2 > 0 && beat <= 0) { Sfx.heartbeat(0.4 + near2); beat = 1.2 - near2 * 0.8; }
      thudT -= dt;
      if (nm.m && d < 46 && thudT <= 0) { Sfx.thud(Math.max(0.1, 1 - d / 46)); thudT = (nm.m.hunt || cfg.ai === 'chase' ? 0.5 : 0.9); }
      if (d < CATCH && !st.escaped) caught();
    }
    function o2s(o) { return o.step; }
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
      if (m.t === 'ld') { var lo = objs.filter(function (x) { return x.step === (m.s | 0) && x.i === (m.i | 0); })[0]; if (lo && !lo.ladder) placeLadder(lo); return; }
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
      stage.hide(); stageUsed = false; closeMini(); $('inv').style.display = 'none'; hideAct(); npcs.forEach(function (nh) { nh.visible = false; }); decoCars.forEach(function (dc) { dc.visible = false; }); Sfx.ambience(null); Sfx.gamelan(null); descend(); Sfx.humStop(); api.danger(0); api.setInfo(''); api.flicker(false); api.hideMe(false);
      $('stam').style.opacity = 0; $('holdBar').style.opacity = 0; hideSub(); api.hudHide(false); $('card').classList.remove('on'); try { window.speechSynthesis.cancel(); } catch (e) {}
      $('bars').classList.remove('on'); $('btnSkip').classList.add('hidden'); cut = null; $('scare').style.display = 'none'; scareBusy = false; $('fade').style.opacity = 0;
    }
    return {
      begin: begin, finish: finish, update: update, camera: camera, receive: receive, frozen: function () { return frozen() || !!st.up; }, move: move,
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
