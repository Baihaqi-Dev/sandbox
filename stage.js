/* stage.js — panggung sinematik first person untuk cutscene: kantor PLN, mobil di jalan hutan, warkop, pos ronda,
   serta model mobil. Semua dibuat dari bentuk dasar, diletakkan jauh di luar desa (x = 3000).
   Tiap pemain melihat adegan lewat kamera dirinya sendiri. */
(function () {
  'use strict';
  var OX = 3000;

  function create(api) {
    var T = api.T, root = new T.Group(), scenes = {}, cur = null, cfg = { warkop: true, speed: 14, uturnAt: 0, fog: 0 };
    root.position.set(OX, 0, 0); root.visible = false; api.scene.add(root);

    /* ---------- bantu ---------- */
    function mat(c, e) { return e ? new T.MeshBasicMaterial({ color: c, fog: false }) : new T.MeshLambertMaterial({ color: c }); }
    function box(g, w, h, d, c, x, y, z, emissive) {
      var m = new T.Mesh(new T.BoxGeometry(w, h, d), mat(c, emissive)); m.position.set(x, y, z); m.userData.noShadow = true; g.add(m); return m;
    }
    function cyl(g, rt, rb, h, c, x, y, z, seg) {
      var m = new T.Mesh(new T.CylinderGeometry(rt, rb, h, seg || 10), mat(c)); m.position.set(x, y, z); m.userData.noShadow = true; g.add(m); return m;
    }
    function textTex(w, h, draw) {
      var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h);
      return new T.CanvasTexture(cv);
    }
    function plane(g, w, h, tex, x, y, z, ry) {
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: tex, fog: false })); m.position.set(x, y, z); m.rotation.y = ry || 0; m.userData.noShadow = true; g.add(m); return m;
    }
    function lerp(a, b, k) { return a + (b - a) * k; }
    // kamera lewat keyframe: [[t, px,py,pz, lx,ly,lz], ...] (koordinat lokal panggung)
    function path(c, t, F) {
      var a = F[0], b = F[F.length - 1], i;
      if (t >= b[0]) a = b;
      else if (t > a[0]) for (i = 0; i < F.length - 1; i++) if (t >= F[i][0] && t < F[i + 1][0]) { var k = (t - F[i][0]) / (F[i + 1][0] - F[i][0]); k = k * k * (3 - 2 * k); a = F[i].map(function (v, n) { return n ? lerp(v, F[i + 1][n], k) : t; }); break; }
      c.position.set(OX + a[1], a[2], a[3]); c.lookAt(OX + a[4], a[5], a[6]);
    }

    /* ---------- model mobil (dipakai juga di desa) ---------- */
    function makeCar(opt) {
      opt = opt || {};
      var g = new T.Group(), body = opt.burnt ? 0x1a1512 : 0xd9dde3, trim = opt.burnt ? 0x0d0b0a : 0x20242b;
      box(g, 2.0, 0.7, 4.4, body, 0, 0.75, 0); box(g, 1.8, 0.65, 2.2, body, 0, 1.38, -0.2);
      box(g, 1.7, 0.5, 2.0, opt.burnt ? 0x0a0a0a : 0x7fb4cf, 0, 1.4, -0.2);
      [[-0.95, 1.5], [0.95, 1.5], [-0.95, -1.5], [0.95, -1.5]].forEach(function (p) { var w = cyl(g, 0.38, 0.38, 0.3, 0x111111, p[0], 0.38, p[1], 12); w.rotation.z = Math.PI / 2; });
      box(g, 2.02, 0.12, 4.42, trim, 0, 0.45, 0);
      if (!opt.burnt) { [-0.7, 0.7].forEach(function (x) { box(g, 0.4, 0.2, 0.08, 0xfff3b0, x, 0.85, 2.22, true); box(g, 0.4, 0.15, 0.08, 0xdc2626, x, 0.85, -2.22, true); }); }
      else { g.rotation.z = 0.35; g.rotation.x = -0.15; }
      g.traverse(function (o) { if (o.isMesh) o.userData.noShadow = true; });
      return g;
    }

    /* ---------- adegan: KANTOR PLN ---------- */
    function buildKantor() {
      var g = new T.Group();
      box(g, 12, 0.1, 8, 0x8b8f96, 0, 0, 0); box(g, 12, 0.1, 8, 0xe5e7eb, 0, 3.05, 0);
      box(g, 12, 3, 0.15, 0xd6cfc2, 0, 1.5, -4); box(g, 12, 3, 0.15, 0xd6cfc2, 0, 1.5, 4);
      box(g, 0.15, 3, 8, 0xd6cfc2, 6, 1.5, 0); box(g, 0.15, 3, 8, 0xd6cfc2, -6, 1.5, 0);
      // meja kerja, kursi, monitor, telepon
      box(g, 2.4, 0.08, 1.1, 0x6b4f3a, 0, 0.75, -1.4); [[-1.1, -1.8], [1.1, -1.8], [-1.1, -1.0], [1.1, -1.0]].forEach(function (p) { box(g, 0.08, 0.75, 0.08, 0x3b2a1e, p[0], 0.37, p[1]); });
      var mon = box(g, 0.9, 0.55, 0.05, 0x1d4ed8, 0, 1.15, -1.7, true); box(g, 0.1, 0.25, 0.1, 0x222222, 0, 0.9, -1.7); box(g, 0.5, 0.03, 0.25, 0x222222, 0, 0.8, -1.5);
      var phone = box(g, 0.28, 0.1, 0.2, 0x111111, 0.8, 0.84, -1.2), phoneLed = box(g, 0.05, 0.03, 0.05, 0xef4444, 0.8, 0.9, -1.3, true);
      box(g, 0.22, 0.08, 0.06, 0x222222, 0.8, 0.9, -1.1);
      // jendela malam, poster PLN, jam dinding
      var night = textTex(256, 128, function (c, w, h) { c.fillStyle = '#05070d'; c.fillRect(0, 0, w, h); c.fillStyle = '#ffeaa0'; for (var i = 0; i < 40; i++) c.fillRect(Math.random() * w, 60 + Math.random() * 60, 3, 3); c.fillStyle = '#dfe8ff'; c.beginPath(); c.arc(200, 24, 12, 0, 6.3); c.fill(); });
      plane(g, 3.2, 1.6, night, -5.9, 1.7, 0, Math.PI / 2);
      var poster = textTex(256, 256, function (c, w, h) { c.fillStyle = '#0ea5e9'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.font = 'bold 110px sans-serif'; c.textAlign = 'center'; c.fillText('PLN', 128, 130); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.fillText('LISTRIK UNTUK KEHIDUPAN', 128, 180); c.font = '20px sans-serif'; c.fillText('Utamakan K3!', 128, 220); });
      plane(g, 1.6, 1.6, poster, -2.5, 1.7, -3.9, 0);
      var clock = textTex(128, 128, function (c, w, h) { c.fillStyle = '#fff'; c.beginPath(); c.arc(64, 64, 60, 0, 6.3); c.fill(); c.strokeStyle = '#000'; c.lineWidth = 5; c.beginPath(); c.moveTo(64, 64); c.lineTo(64, 24); c.moveTo(64, 64); c.lineTo(94, 72); c.stroke(); });
      plane(g, 0.6, 0.6, clock, 2.5, 2.4, -3.9, 0);
      box(g, 3, 0.1, 1.5, 0xfff7d6, 0, 3.0, -1, true); // lampu neon
      // meja rekan kerja & pintu
      box(g, 2, 0.08, 0.9, 0x7b6048, 3.6, 0.75, 1.5); box(g, 0.9, 2.1, 0.1, 0x4b3621, 5.9, 1.05, -2.2);
      return { g: g, look: { bg: 0x14161c, hemi: 1.0, near: 20, far: 60, sun: 0.1 },
        tick: function (dt, t) { phoneLed.visible = Math.floor(t * 3) % 2 === 0; mon.material.color.setHex(0x1d4ed8 + (Math.floor(t * 2) % 2) * 0x000a00); },
        cam: function (c, t) { path(c, t, [[0, 0, 1.25, 0.6, 0, 1.1, -1.7], [4, 0, 1.28, 0.6, 0, 1.12, -1.7], [6, 0.1, 1.25, 0.5, 0.8, 0.9, -1.2], [14, 0.2, 1.22, 0.3, 0.8, 0.88, -1.2], [20, 0.2, 1.3, 0.3, 3.6, 1.1, 1.5], [26, 0.2, 1.3, 0.3, 5.9, 1.3, -2.2], [34, 0.2, 1.3, 0.3, 0, 1.2, -1.7], [40, 0.2, 1.3, 0.3, 0, 1.2, -1.7]]); } };
    }

    /* ---------- adegan: MOBIL di jalan hutan ---------- */
    function buildMobil() {
      var g = new T.Group(), s = { z: 0, h: 0 };
      var roadM = mat(0x2a2c30); var road = new T.Mesh(new T.PlaneGeometry(7, 1600), roadM); road.rotation.x = -Math.PI / 2; road.position.set(0, 0.01, 600); g.add(road);
      var grass = new T.Mesh(new T.PlaneGeometry(400, 1600), mat(0x10170f)); grass.rotation.x = -Math.PI / 2; grass.position.set(0, -0.02, 600); g.add(grass);
      var dashes = new T.Group(); for (var z = -60; z < 100; z += 8) box(dashes, 0.18, 0.02, 3, 0xe5e5c0, 0, 0.03, z); g.add(dashes);
      // pohon pinus berulang tiap 40 m
      var P = 40, per = 7, tiles = 9, N = per * tiles * 2, trunks = new T.InstancedMesh(new T.CylinderGeometry(0.25, 0.4, 3, 6), mat(0x2b1d12), N), crowns = new T.InstancedMesh(new T.ConeGeometry(2.0, 7, 7), mat(0x0d2616), N), d = new T.Object3D(), n = 0, pat = [];
      for (var i = 0; i < per; i++) pat.push([5 + Math.random() * 12, (i / per) * P + Math.random() * 3, 0.8 + Math.random() * 0.7]);
      for (var k = -3; k < tiles - 3; k++) [-1, 1].forEach(function (sd) { pat.forEach(function (p) {
        d.position.set(sd * p[0], 1.5, k * P + p[1]); d.scale.set(p[2], p[2], p[2]); d.updateMatrix(); trunks.setMatrixAt(n, d.matrix);
        d.position.y = 5.2 * p[2]; d.updateMatrix(); crowns.setMatrixAt(n, d.matrix); n++;
      }); });
      var forest = new T.Group(); forest.add(trunks); forest.add(crowns); g.add(forest);
      // warkop di tepi jalan (hanya perjalanan pergi)
      var wk = new T.Group(); wk.position.set(8, 0, 170);
      box(wk, 5, 2.6, 4, 0x6b4a2f, 0, 1.3, 0); box(wk, 5.6, 0.25, 4.6, 0x3b2a1e, 0, 2.7, 0); box(wk, 3, 0.9, 0.1, 0xfff1b0, -1.5, 1.3, -2.1, true);
      var sign = textTex(256, 64, function (c, w, h) { c.fillStyle = '#7f1d1d'; c.fillRect(0, 0, w, h); c.fillStyle = '#fde68a'; c.font = 'bold 40px sans-serif'; c.textAlign = 'center'; c.fillText('WARKOP', 128, 46); });
      plane(wk, 3, 0.75, sign, 0, 3.4, -2.35, Math.PI); g.add(wk);
      // dasbor mobil (mengikuti arah mobil, bukan arah pandang)
      var dash = new T.Group();
      box(dash, 1.9, 0.28, 0.55, 0x15181c, 0, -0.42, 0.75); box(dash, 1.9, 0.08, 0.2, 0x0b0d10, 0, -0.26, 0.98);
      var wheel = new T.Mesh(new T.TorusGeometry(0.19, 0.03, 8, 20), mat(0x0b0b0b)); wheel.position.set(-0.35, -0.16, 0.5); wheel.rotation.x = -0.9; wheel.userData.noShadow = true; dash.add(wheel);
      box(dash, 0.1, 1.2, 0.1, 0x0d0f12, -0.98, 0.1, 0.6); box(dash, 0.1, 1.2, 0.1, 0x0d0f12, 0.98, 0.1, 0.6); box(dash, 2.1, 0.08, 0.8, 0x0d0f12, 0, 0.62, 0.45);
      box(dash, 0.3, 0.1, 0.05, 0x050505, 0, 0.5, 0.8); box(dash, 0.5, 0.12, 0.02, 0x22d3ee, 0.5, -0.27, 0.78, true);
      g.add(dash);
      return { g: g, look: { bg: 0x05070b, hemi: 0.35, near: 3, far: 55, sun: 0.1 }, state: s,
        reset: function () { s.z = 0; s.h = 0; wk.visible = cfg.warkop; },
        tick: function (dt, t) {
          if (cfg.uturnAt && t > cfg.uturnAt) s.h = Math.min(Math.PI, s.h + dt * 1.1);
          var sp = cfg.speed * (cfg.slow && t > cfg.slow ? 0.55 : 1);
          s.z += Math.cos(s.h) * sp * dt;
          forest.position.z = Math.floor(s.z / P) * P; dashes.position.z = Math.floor(s.z / 8) * 8;
          dash.position.set(-0.35, 1.2, s.z); dash.rotation.y = s.h;
        },
        cam: function (c, t) {
          var look = Math.sin(t * 0.35) * 0.4 * (t > 3 ? 1 : 0.2), y = s.h + look, bob = Math.sin(t * 7) * 0.012;
          c.position.set(OX - 0.35, 1.2 + bob, s.z);
          c.lookAt(OX - 0.35 + Math.sin(y) * 10, 1.1 + Math.sin(t * 0.5) * 0.08, s.z + Math.cos(y) * 10);
        } };
    }

    /* ---------- adegan: WARKOP (makan) ---------- */
    function buildWarkop() {
      var g = new T.Group(), figure = null;
      box(g, 7, 0.1, 5, 0x6b5a46, 0, 0, 0); box(g, 7, 0.1, 5, 0x3b2a1e, 0, 3, 0);
      box(g, 7, 3, 0.15, 0x7a5a3a, 0, 1.5, -2.5); box(g, 0.15, 3, 5, 0x7a5a3a, 3.5, 1.5, 0); box(g, 0.15, 3, 5, 0x7a5a3a, -3.5, 1.5, 0); box(g, 7, 3, 0.15, 0x7a5a3a, 0, 1.5, 2.5);
      box(g, 4.2, 1.0, 0.8, 0x5a3b22, 0, 0.5, -1.4); box(g, 4.4, 0.08, 1.0, 0x8b5e34, 0, 1.02, -1.4); // etalase
      box(g, 2.2, 0.08, 0.9, 0x8b6b45, 0, 0.78, 0.3); [[-1, 0], [1, 0], [-1, 0.6], [1, 0.6]].forEach(function (p) { box(g, 0.08, 0.78, 0.08, 0x4a3320, p[0], 0.39, 0.3 + (p[1] ? 0.3 : -0.3)); });
      // makanan di meja
      cyl(g, 0.22, 0.2, 0.05, 0xf3f4f6, -0.3, 0.84, 0.3, 14); cyl(g, 0.17, 0.17, 0.06, 0xf8f1d4, -0.3, 0.88, 0.3, 14); box(g, 0.14, 0.05, 0.1, 0x9a3412, -0.2, 0.9, 0.28);
      cyl(g, 0.12, 0.1, 0.18, 0x7c2d12, 0.4, 0.9, 0.2, 10);
      // bohlam berkedip, TV statis, jam macet 21:12
      var bulb = box(g, 0.2, 0.2, 0.2, 0xffe08a, 0, 2.7, 0, true);
      var tvTex = textTex(64, 48, function (c, w, h) { c.fillStyle = '#888'; c.fillRect(0, 0, w, h); });
      var tvM = new T.Mesh(new T.PlaneGeometry(0.9, 0.65), new T.MeshBasicMaterial({ map: tvTex, fog: false })); tvM.position.set(2.8, 2.0, -2.4); tvM.userData.noShadow = true; g.add(tvM); box(g, 1.0, 0.75, 0.1, 0x111111, 2.8, 2.0, -2.46);
      var cvTv = tvTex.image;
      var clock = textTex(128, 64, function (c, w, h) { c.fillStyle = '#111'; c.fillRect(0, 0, w, h); c.fillStyle = '#ef4444'; c.font = 'bold 44px monospace'; c.textAlign = 'center'; c.fillText('21:12', 64, 46); });
      plane(g, 0.8, 0.4, clock, -2, 2.3, -2.4, 0);
      // pemilik warkop (pucat) dan jendela
      var owner = window.Models.human(0xe7e1d6, 3); owner.position.set(-0.3, 0, -1.95); owner.scale.setScalar(1.05); g.add(owner);
      var win = textTex(128, 128, function (c, w, h) { c.fillStyle = '#02030a'; c.fillRect(0, 0, w, h); });
      plane(g, 1.4, 1.0, win, -3.4, 1.8, 0.8, Math.PI / 2);
      figure = window.Models.shadowFigure(); figure.scale.setScalar(0.9); figure.position.set(-4.4, 0, 0.8); figure.rotation.y = Math.PI / 2; figure.visible = false; g.add(figure);
      return { g: g, look: { bg: 0x120d08, hemi: 0.9, near: 15, far: 45, sun: 0.1 }, owner: owner, figure: figure,
        tick: function (dt, t) {
          bulb.material.color.setHex(Math.random() < 0.04 ? 0x332200 : 0xffe08a);
          var c = cvTv.getContext('2d'), img = c.getImageData(0, 0, 64, 48);
          for (var i = 0; i < img.data.length; i += 4) { var v = 60 + Math.random() * 160; img.data[i] = img.data[i + 1] = img.data[i + 2] = v; img.data[i + 3] = 255; }
          c.putImageData(img, 0, 0); tvTex.needsUpdate = true;
          owner.lookAt(OX + 0, 1.5, 0.3);
          if (window.Models.animate) window.Models.animate(owner, 0, dt, t);
        },
        cam: function (c, t) { path(c, t, [[0, 0, 1.15, 1.5, 0, 1.0, -1.9], [5, 0.1, 1.2, 1.2, -0.3, 0.9, 0.3], [11, 0.1, 1.15, 1.0, -0.3, 0.84, 0.3], [16, 0.1, 1.2, 1.2, -0.3, 1.45, -1.95], [22, 0.1, 1.2, 1.2, -2.0, 2.3, -2.4], [28, 0.1, 1.2, 1.2, 2.8, 2.0, -2.4], [32, 0.1, 1.2, 1.2, -0.3, 0.88, 0.3], [38, 0, 1.2, 1.0, -3.4, 1.7, 0.8], [44, 0, 1.2, 1.0, -3.4, 1.7, 0.8]]); } };
    }

    /* ---------- adegan: POS RONDA ---------- */
    function buildPos() {
      var g = new T.Group();
      box(g, 6, 0.2, 5, 0x6b4f3a, 0, 0.1, 0); [[-2.8, -2.3], [2.8, -2.3], [-2.8, 2.3], [2.8, 2.3]].forEach(function (p) { box(g, 0.2, 2.6, 0.2, 0x4a3320, p[0], 1.4, p[1]); });
      box(g, 6.8, 0.15, 5.8, 0x7c3a2a, 0, 2.8, 0); box(g, 3, 0.1, 5.6, 0x8a4332, -1.7, 3.1, 0).rotation.z = 0.35; box(g, 3, 0.1, 5.6, 0x8a4332, 1.7, 3.1, 0).rotation.z = -0.35;
      box(g, 5, 0.1, 0.7, 0x8b6b45, 0, 0.7, -2.2); box(g, 5, 0.4, 0.1, 0x6b4f3a, 0, 1.0, -2.55);
      var drum = cyl(g, 0.3, 0.3, 0.9, 0x5a3b22, 2.3, 0.65, 1.6, 12); drum.rotation.z = 1.2;
      box(g, 1.2, 0.06, 1.2, 0x2f4f2f, 0, 0.95, 0.3); [[-0.1, 0.2], [0.2, 0.4], [0.05, 0.05]].forEach(function (p) { box(g, 0.1, 0.01, 0.14, 0xf8fafc, p[0], 0.99, 0.3 + p[1] * 0.5); });
      cyl(g, 0.1, 0.1, 0.3, 0x9ca3af, -1.0, 1.1, 0.5, 10);
      var lantern = box(g, 0.2, 0.3, 0.2, 0xffc266, 0, 2.4, 0, true);
      var dark = textTex(64, 64, function (c, w, h) { c.fillStyle = '#000'; c.fillRect(0, 0, w, h); });
      [-1, 1].forEach(function (sd) { plane(g, 12, 6, dark, sd * 6, 2, 0, sd * Math.PI / 2); }); plane(g, 12, 6, dark, 0, 2, -6, 0); plane(g, 12, 6, dark, 0, 2, 6, Math.PI);
      return { g: g, look: { bg: 0x03040a, hemi: 0.55, near: 4, far: 30, sun: 0.1 }, lantern: lantern,
        tick: function (dt, t) { lantern.material.color.setHex(Math.random() < 0.05 ? 0x663311 : 0xffc266); if (cfg.lanternOff) lantern.visible = false; else lantern.visible = true; },
        cam: function (c, t) { path(c, t, [[0, 0, 1.1, 1.3, 0, 0.95, 0.3], [6, 0, 1.15, 1.3, -1.5, 1.2, 0.2], [12, 0, 1.15, 1.3, 1.5, 1.2, 0.2], [20, 0, 1.15, 1.3, 0, 2.3, 0], [30, 0, 1.15, 1.3, 0, 1.2, 4], [40, 0, 1.15, 1.3, 0, 1.2, 4]]); } };
    }

    var BUILD = { kantor: buildKantor, mobil: buildMobil, warkop: buildWarkop, pos: buildPos };
    return {
      makeCar: makeCar,
      config: function (o) { for (var k in o) cfg[k] = o[k]; },
      show: function (name) {
        if (!scenes[name]) { scenes[name] = BUILD[name](); root.add(scenes[name].g); }
        Object.keys(scenes).forEach(function (k) { scenes[k].g.visible = k === name; });
        cur = name; root.visible = true; if (scenes[name].reset) scenes[name].reset();
        return scenes[name].look;
      },
      hide: function () { root.visible = false; cur = null; },
      current: function () { return cur; },
      scene: function (n) { return scenes[n]; },
      tick: function (dt, t) { if (cur && scenes[cur].tick) scenes[cur].tick(dt, t); },
      cam: function (c, t) { if (cur && scenes[cur].cam) scenes[cur].cam(c, t); },
      forward: function () { return cur === 'mobil' ? scenes.mobil.state : null; }
    };
  }
  window.Stage = { create: create };
})();
