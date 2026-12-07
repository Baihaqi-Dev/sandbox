/* lobby.js — lobi dengan 3 area (Bab 1, 2, 3); tiap area punya 4 zona: Solo, Duo, Trio, Squad.
   Masuk lingkaran zona lalu tunggu pemain lain. Zona penuh -> mulai 3 detik lagi (Solo: 10 detik).
   Bila waktu tunggu habis, pemain yang ada di zona langsung masuk permainan di bab area itu.
   Pemain dengan id terkecil di zona = pemimpin zona; dia yang menghitung mundur dan menyiarkannya. */
(function () {
  'use strict';
  var R = 2.0, X0 = -7.5, DX = 5;
  var TYPES = [
    { name: 'SOLO', max: 1, wait: 10, fast: 10 },
    { name: 'DUO', max: 2, wait: 20, fast: 3 },
    { name: 'TRIO', max: 3, wait: 20, fast: 3 },
    { name: 'SQUAD', max: 4, wait: 20, fast: 3 }
  ];
  var AREAS = [
    { name: 'AREA BAB 1', sub: 'Panggilan dari Desa Kelam', z: 152, color: 0x4ade80, css: '#4ade80' },
    { name: 'AREA BAB 2', sub: 'Pos Ronda Berdarah', z: 176, color: 0x60a5fa, css: '#60a5fa' },
    { name: 'AREA BAB 3', sub: 'Siklus ke-37', z: 200, color: 0xf87171, css: '#f87171' }
  ];
  var ZONES = [];
  AREAS.forEach(function (a, ai) { TYPES.forEach(function (t, ti) { ZONES.push({ area: ai, name: t.name, max: t.max, wait: t.wait, fast: t.fast, x: X0 + ti * DX, z: a.z, color: a.color, css: a.css }); }); });
  var clock = function () { return performance.now() / 1000; };

  function create(api) {
    var T = api.T;
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var zs = ZONES.map(function () { return { end: null, lock: 0, ids: [], allowed: false, sent: 0, text: '' }; });
    var labels = [], beams = [], lastGo = '';

    /* ---- model ---- */
    var floor = new T.Mesh(new T.PlaneGeometry(20, 84), new T.MeshLambertMaterial({ color: 0x4b5563 }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(0, 0.05, 174); floor.userData.noShadow = true; group.add(floor);
    function sprite(w, h, cw, ch) {
      var cv = document.createElement('canvas'); cv.width = cw; cv.height = ch;
      var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false }));
      s.scale.set(w, h, 1); s.userData.cv = cv; return s;
    }
    AREAS.forEach(function (a, ai) {
      var strip = new T.Mesh(new T.PlaneGeometry(20, 0.5), new T.MeshBasicMaterial({ color: a.color })); strip.rotation.x = -Math.PI / 2; strip.position.set(0, 0.07, a.z - 4.2); strip.userData.noShadow = true; group.add(strip);
      var sign = sprite(11, 3, 512, 140), g = sign.userData.cv.getContext('2d');
      g.fillStyle = '#000b'; g.fillRect(8, 8, 496, 124); g.textAlign = 'center'; g.fillStyle = a.css; g.font = 'bold 58px sans-serif'; g.fillText(a.name, 256, 66); g.fillStyle = '#e5e7eb'; g.font = '34px sans-serif'; g.fillText(a.sub, 256, 112);
      sign.material.map.needsUpdate = true; sign.position.set(0, 9.5, a.z - 6); group.add(sign);
    });
    ZONES.forEach(function (z, n) {
      var ring = new T.Mesh(new T.RingGeometry(R - 0.2, R, 36), new T.MeshBasicMaterial({ color: z.color, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(z.x, 0.09, z.z); ring.userData.noShadow = true; group.add(ring);
      var fill = new T.Mesh(new T.CircleGeometry(R - 0.2, 28), new T.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.18, side: T.DoubleSide }));
      fill.rotation.x = -Math.PI / 2; fill.position.set(z.x, 0.08, z.z); fill.userData.noShadow = true; group.add(fill);
      var beam = new T.Mesh(new T.CylinderGeometry(R - 0.25, R - 0.25, 5, 18, 1, true), new T.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false }));
      beam.position.set(z.x, 2.5, z.z); beam.userData.noShadow = true; group.add(beam); beams.push(beam);
      var lab = sprite(4.2, 1.6, 400, 150); lab.position.set(z.x, 5.4, z.z); group.add(lab); labels.push(lab);
    });
    function draw(n, big, small) {
      var z = ZONES[n], cv = labels[n].userData.cv, g = cv.getContext('2d');
      g.clearRect(0, 0, 400, 150); g.fillStyle = '#000a'; g.fillRect(8, 8, 384, 134);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 36px sans-serif'; g.fillStyle = z.css; g.fillText(z.name, 200, 38);
      g.font = 'bold 50px sans-serif'; g.fillStyle = '#fff'; g.fillText(big, 200, 82);
      g.font = '24px sans-serif'; g.fillStyle = '#e5e7eb'; g.fillText(small, 200, 120);
      labels[n].material.map.needsUpdate = true;
    }
    ZONES.forEach(function (z, n) { draw(n, '0/' + z.max, 'maks ' + z.max + ' pemain'); });

    /* ---- logika ---- */
    function inside(p, z) { return Math.hypot(p.x - z.x, p.z - z.z) < R; }
    function occupants(n) {
      var z = ZONES[n], list = [], me = api.me();
      if (me && inside(me.position, z)) list.push(api.id);
      api.others().forEach(function (o, id) { if (o.seen && inside(o.target, z)) list.push(id); });
      return list.sort();
    }
    function status(n, occ) {
      var s = zs[n], z = ZONES[n], t = clock();
      if (t < s.lock) return 'sedang berangkat...';
      if (s.end !== null && occ.length) return 'mulai ' + Math.max(0, Math.ceil(s.end - t)) + ' dtk';
      return occ.length ? 'menunggu pemain lain' : 'maks ' + z.max + ' pemain';
    }
    function go(n, ids, code) {
      var s = zs[n]; s.end = null; s.lock = clock() + 10;
      if (code === lastGo) return;
      lastGo = code;
      if (ids.indexOf(api.id) >= 0) api.start(code, ZONES[n].area, ids);
      else if (s.allowed) api.toast('Zona penuh, kamu belum ikut. Coba lagi.');
    }
    var info = '';
    function update() {
      if (!group.visible) return;
      var t = clock(), me = api.me(), here = -1;
      beams.forEach(function (b, n) { b.material.opacity = 0.1 + Math.sin(t * 2 + n) * 0.04; });
      ZONES.forEach(function (z, n) {
        var s = zs[n], occ = occupants(n), mine = occ.indexOf(api.id) >= 0;
        s.ids = occ;
        if (mine) {
          if (!s.allowed) {
            if (occ.length - 1 >= z.max || t < s.lock) {
              api.teleport(z.x, z.z - R - 1.6);
              api.toast(t < s.lock ? 'Zona sedang berangkat.' : 'Zona ' + z.name + ' penuh (maks ' + z.max + ').');
              mine = false; occ = occ.filter(function (i) { return i !== api.id; }); s.ids = occ;
            } else s.allowed = true;
          }
          if (mine) here = n;
        } else s.allowed = false;
        if (!occ.length) s.end = null;
        if (occ.length && occ[0] === api.id && t >= s.lock) {
          if (s.end === null) s.end = t + z.wait;
          if (occ.length >= z.max) s.end = Math.min(s.end, t + z.fast);
          if (t - s.sent >= 1) { s.sent = t; api.send({ t: 'z', z: n, left: Math.max(0, s.end - t) }); }
          if (t >= s.end) {
            var ids = occ.slice(0, z.max), code = 'M' + n.toString(36) + (z.max === 1 ? api.id.slice(0, 5) : Math.floor(Date.now() / 30000).toString(36)).toUpperCase().slice(-6); // kode deterministik: pemain satu zona tetap sekamar walau saling tak terlihat
            [0, 400, 900].forEach(function (d) { setTimeout(function () { api.send({ t: 'go', z: n, ids: ids, code: code }); }, d); });
            go(n, ids, code);
          }
        }
        var txt = occ.length + '/' + z.max + '|' + status(n, occ);
        if (txt !== s.text) { s.text = txt; draw(n, occ.length + '/' + z.max, status(n, occ)); }
      });
      if (here >= 0) {
        var z2 = ZONES[here], s2 = zs[here];
        info = AREAS[z2.area].name + ' · ZONA ' + z2.name + ' · ' + s2.ids.length + '/' + z2.max + ' pemain · ' +
          (s2.end !== null ? 'berangkat dalam ' + Math.max(0, Math.ceil(s2.end - t)) + ' dtk' : 'menunggu...') + '\nKeluar dari lingkaran untuk batal.';
      } else if (me) {
        info = me.position.z < 146 ? 'Lobi · jalan ke area di ujung jalan (' + Math.round(146 - me.position.z) + ' m). Pilih Area Bab lalu zona Solo/Duo/Trio/Squad.'
          : 'Masuki lingkaran zona. Area Bab 1 paling dekat, Bab 3 paling jauh.';
      }
    }
    function receive(id, m) {
      var s = zs[m.z | 0]; if (!s) return;
      if (m.t === 'z') { if (s.ids.length && s.ids[0] !== api.id) s.end = clock() + Math.max(0, +m.left || 0); }
      else if (m.t === 'go' && Array.isArray(m.ids) && typeof m.code === 'string') go(m.z | 0, m.ids.slice(0, 4), m.code.slice(0, 10));
    }
    return {
      update: update, receive: receive, info: function () { return info; },
      setActive: function (on) { group.visible = !!on; lastGo = ''; zs.forEach(function (s) { s.end = null; s.allowed = false; s.lock = 0; s.ids = []; }); },
      spawn: function () { return { x: (Math.random() - 0.5) * 6, z: 134 + Math.random() * 3 }; }
    };
  }
  window.Lobby = { create: create, ZONES: ZONES };
})();
