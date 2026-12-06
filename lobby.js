/* lobby.js — plaza lobi dengan zona room.
   Pemain masuk ke lingkaran zona. Tiap zona punya batas pemain berbeda. Zona menunggu pemain lain;
   bila terlalu lama, hitung mundur habis dan pemain yang ada di zona langsung masuk permainan.
   Pemain dengan id terkecil di zona jadi "pemimpin zona": dia yang menghitung mundur dan menyiarkannya. */
(function () {
  'use strict';
  var R = 2.7, PLAZA_Z = 160;
  var ZONES = [
    { name: 'ZONA DUO', max: 2, wait: 20, x: -6.4, color: 0x38bdf8, css: '#38bdf8' },
    { name: 'ZONA REGU', max: 4, wait: 30, x: 0, color: 0xfacc15, css: '#facc15' },
    { name: 'ZONA PASUKAN', max: 8, wait: 40, x: 6.4, color: 0xf87171, css: '#f87171' }
  ];
  ZONES.forEach(function (z) { z.z = PLAZA_Z; });
  var clock = function () { return performance.now() / 1000; };

  function create(api) {
    var T = api.T;
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var zs = ZONES.map(function () { return { end: null, lock: 0, ids: [], allowed: false, sent: 0, text: '' }; });
    var labels = [], beams = [], lastGo = '';

    /* ---- model ---- */
    var stone = new T.Mesh(new T.CircleGeometry(10.6, 40), new T.MeshLambertMaterial({ color: 0x6b7280 }));
    stone.rotation.x = -Math.PI / 2; stone.position.set(0, 0.05, PLAZA_Z); stone.userData.noShadow = true; group.add(stone);
    var rim = new T.Mesh(new T.RingGeometry(10.6, 11.3, 40), new T.MeshLambertMaterial({ color: 0x374151 }));
    rim.rotation.x = -Math.PI / 2; rim.position.set(0, 0.06, PLAZA_Z); rim.userData.noShadow = true; group.add(rim);
    function makeLabel() {
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = 192;
      var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true, depthWrite: false, fog: false }));
      s.scale.set(5.6, 2.1, 1); s.userData.cv = cv; return s;
    }
    ZONES.forEach(function (z, n) {
      var ring = new T.Mesh(new T.RingGeometry(R - 0.25, R, 40), new T.MeshBasicMaterial({ color: z.color, side: T.DoubleSide }));
      ring.rotation.x = -Math.PI / 2; ring.position.set(z.x, 0.09, z.z); ring.userData.noShadow = true; group.add(ring);
      var fill = new T.Mesh(new T.CircleGeometry(R - 0.25, 32), new T.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.18, side: T.DoubleSide }));
      fill.rotation.x = -Math.PI / 2; fill.position.set(z.x, 0.08, z.z); fill.userData.noShadow = true; group.add(fill);
      var beam = new T.Mesh(new T.CylinderGeometry(R - 0.3, R - 0.3, 7, 24, 1, true), new T.MeshBasicMaterial({ color: z.color, transparent: true, opacity: 0.12, side: T.DoubleSide, depthWrite: false }));
      beam.position.set(z.x, 3.5, z.z); beam.userData.noShadow = true; group.add(beam); beams.push(beam);
      var lab = makeLabel(); lab.position.set(z.x, 6.2, z.z); group.add(lab); labels.push(lab);
    });
    function draw(n, title, big, small) {
      var cv = labels[n].userData.cv, g = cv.getContext('2d');
      g.clearRect(0, 0, 512, 192);
      g.fillStyle = '#000a'; g.fillRect(16, 16, 480, 160);
      g.textAlign = 'center'; g.textBaseline = 'middle';
      g.font = 'bold 40px sans-serif'; g.fillStyle = ZONES[n].css; g.fillText(title, 256, 52);
      g.font = 'bold 58px sans-serif'; g.fillStyle = '#fff'; g.fillText(big, 256, 108);
      g.font = '28px sans-serif'; g.fillStyle = '#e5e7eb'; g.fillText(small, 256, 152);
      labels[n].material.map.needsUpdate = true;
    }
    ZONES.forEach(function (z, n) { draw(n, z.name, '0/' + z.max, 'maks ' + z.max + ' pemain'); });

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
      if (occ.length >= z.max) return 'PENUH';
      if (s.end !== null && occ.length) return 'mulai ' + Math.max(0, Math.ceil(s.end - t)) + ' dtk';
      return occ.length ? 'menunggu pemain lain' : 'maks ' + z.max + ' pemain';
    }
    function go(n, ids, code) {
      var s = zs[n];
      s.end = null; s.lock = clock() + 10;
      if (code === lastGo) return;
      lastGo = code;
      if (ids.indexOf(api.id) >= 0) api.start(code, n, ids);
      else if (zs[n].allowed) api.toast('Zona penuh, kamu belum ikut. Coba lagi.');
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
          if (!s.allowed) { // baru masuk: boleh kalau belum penuh / tidak sedang berangkat
            var other = occ.length - 1;
            if (other >= z.max || t < s.lock) {
              api.teleport(z.x, z.z - R - 1.8);
              api.toast(t < s.lock ? 'Zona sedang berangkat.' : z.name + ' penuh (maks ' + z.max + ').');
              mine = false; occ = occ.filter(function (i) { return i !== api.id; }); s.ids = occ;
            } else s.allowed = true;
          }
          if (mine) here = n;
        } else s.allowed = false;
        if (!occ.length) s.end = null;
        // pemimpin zona = id terkecil
        if (occ.length && occ[0] === api.id && t >= s.lock) {
          if (s.end === null) s.end = t + z.wait;
          if (occ.length >= z.max) s.end = Math.min(s.end, t + 3);
          if (t - s.sent >= 1) { s.sent = t; api.send({ t: 'z', z: n, left: Math.max(0, s.end - t) }); }
          if (t >= s.end) {
            var ids = occ.slice(0, z.max), code = 'M' + Math.random().toString(36).slice(2, 7).toUpperCase();
            [0, 400, 900].forEach(function (d) { setTimeout(function () { api.send({ t: 'go', z: n, ids: ids, code: code }); }, d); });
            go(n, ids, code);
          }
        }
        var txt = occ.length + '/' + z.max + '|' + status(n, occ);
        if (txt !== s.text) { s.text = txt; draw(n, z.name, occ.length + '/' + z.max, status(n, occ)); }
      });
      if (here >= 0) {
        var s2 = zs[here];
        info = ZONES[here].name + ' · ' + s2.ids.length + '/' + ZONES[here].max + ' pemain · ' +
          (s2.end !== null ? 'berangkat dalam ' + Math.max(0, Math.ceil(s2.end - t)) + ' dtk' : 'menunggu...') + '\nTunggu pemain lain, atau keluar dari lingkaran untuk batal.';
      } else if (me) {
        var d = Math.hypot(me.position.x, me.position.z - PLAZA_Z);
        info = d > 14 ? 'Lobi · jalan ke plaza zona (' + Math.round(me.position.z < PLAZA_Z ? PLAZA_Z - me.position.z : d) + ' m di depan, ujung jalan)'
          : 'Masuki lingkaran zona untuk main. Makin kecil zona, makin cepat mulai.';
      }
    }
    function receive(id, m) {
      var s = zs[m.z | 0];
      if (!s) return;
      if (m.t === 'z') {
        var occ = s.ids;
        if (occ.length && occ[0] !== api.id) s.end = clock() + Math.max(0, +m.left || 0); // ikuti pemimpin zona
      } else if (m.t === 'go' && Array.isArray(m.ids) && typeof m.code === 'string') {
        go(m.z | 0, m.ids.slice(0, 16), m.code.slice(0, 8));
      }
    }
    return {
      update: update, receive: receive,
      info: function () { return info; },
      setActive: function (on) {
        group.visible = !!on; lastGo = '';
        zs.forEach(function (s) { s.end = null; s.allowed = false; s.lock = 0; s.ids = []; });
      },
      spawn: function () { return { x: (Math.random() - 0.5) * 8, z: PLAZA_Z - 24 + Math.random() * 6 }; }
    };
  }
  window.Lobby = { create: create, ZONES: ZONES };
})();
