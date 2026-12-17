/* garage.js — garasi 3D (latar menu) + layar Garasi: rakit sepeda, beli komponen, slot sepeda, cat. */
(function () {
  'use strict';
  var OX = 3000;
  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); }, B = window.Bike;
    var g = new T.Group(); g.position.set(OX, 0, 0); g.visible = false; api.scene.add(g);
    function box(w, h, d, c, x, y, z, ry) { var m = new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.userData.noShadow = true; g.add(m); return m; }
    function cyl(r, h, c, x, y, z, seg) { var m = new T.Mesh(new T.CylinderGeometry(r, r, h, seg || 12), new T.MeshLambertMaterial({ color: c })); m.position.set(x, y, z); m.userData.noShadow = true; g.add(m); return m; }
    function tex(w, h, draw) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); return new T.CanvasTexture(cv); }
    // ruangan
    box(16, 0.2, 14, 0x6b7280, 0, -0.1, 0);                 // lantai beton
    box(16, 5, 0.3, 0x9a5b3c, 0, 2.5, -6);                  // dinding bata belakang
    box(0.3, 5, 14, 0x8b5a3c, -8, 2.5, 0); box(0.3, 5, 14, 0x8b5a3c, 8, 2.5, 0);
    box(16, 0.3, 14, 0x3f3f46, 0, 5.1, 0);                  // atap
    for (var i = 0; i < 6; i++) box(15.6, 0.04, 0.05, 0x7c4a30, 0, 0.6 + i * 0.8, -5.84); // garis bata
    var sign = new T.Mesh(new T.PlaneGeometry(5, 1.2), new T.MeshBasicMaterial({ map: tex(512, 120, function (c, w, h) { c.fillStyle = '#111827'; c.fillRect(0, 0, w, h); c.fillStyle = '#facc15'; c.font = 'bold 70px sans-serif'; c.textAlign = 'center'; c.fillText('GARASI BMX', w / 2, 82); }), fog: false }));
    sign.position.set(0, 3.9, -5.8); g.add(sign);
    // rak, meja kerja, ban, kotak perkakas
    box(4, 0.1, 0.9, 0x78350f, -4.5, 1.2, -5.4); box(4, 0.1, 0.9, 0x78350f, -4.5, 2.2, -5.4); box(0.1, 2.4, 0.9, 0x78350f, -6.45, 1.2, -5.4); box(0.1, 2.4, 0.9, 0x78350f, -2.55, 1.2, -5.4);
    [[-5.5, 1.35, 0xef4444], [-4.4, 1.35, 0x3b82f6], [-3.4, 1.35, 0xfacc15], [-5.2, 2.35, 0x22c55e], [-3.8, 2.35, 0xf97316]].forEach(function (b) { box(0.6, 0.35, 0.5, b[2], b[0], b[1], -5.4); });
    box(3.4, 0.12, 1.1, 0x92400e, 5, 1.0, -5.2); [[3.5, -4.8], [6.5, -4.8], [3.5, -5.6], [6.5, -5.6]].forEach(function (p) { box(0.1, 1.0, 0.1, 0x451a03, p[0], 0.5, p[1]); });
    box(0.5, 0.25, 0.3, 0xdc2626, 4.3, 1.2, -5.2); box(0.1, 0.35, 0.1, 0x9ca3af, 5.4, 1.25, -5.2); box(0.5, 0.06, 0.2, 0x9ca3af, 5.9, 1.1, -5.2);
    [0, 0.28, 0.56].forEach(function (y) { var t = new T.Mesh(new T.TorusGeometry(0.4, 0.14, 8, 16), new T.MeshLambertMaterial({ color: 0x111111 })); t.rotation.x = Math.PI / 2; t.position.set(6.8, 0.16 + y, 3); t.userData.noShadow = true; g.add(t); });
    cyl(0.4, 1.0, 0x1d4ed8, -6.8, 0.5, 3.5); cyl(0.4, 1.0, 0xb91c1c, -6.8, 0.5, 4.5);   // drum oli
    // sepeda gantung di dinding
    var wallBike = B.build(T, B.decode('23221202021212|1')); wallBike.position.set(5.2, 1.6, -5.5); wallBike.rotation.y = Math.PI / 2; wallBike.scale.setScalar(0.8); g.add(wallBike);
    // lampu gantung
    box(0.05, 1.2, 0.05, 0x111111, 0, 4.4, 0); var shade = new T.Mesh(new T.ConeGeometry(0.6, 0.4, 14, 1, true), new T.MeshBasicMaterial({ color: 0xfbbf24, side: T.DoubleSide, fog: false })); shade.position.set(0, 3.7, 0); g.add(shade);
    var lamp = new T.PointLight(0xffd9a0, 1.5, 22); lamp.position.set(0, 3.5, 1); g.add(lamp);
    var fill = new T.PointLight(0x88aaff, 0.5, 20); fill.position.set(-4, 2.5, 4); g.add(fill);
    // panggung putar
    cyl(1.6, 0.12, 0x374151, 0, 0.06, 0, 28); cyl(1.45, 0.04, 0x9ca3af, 0, 0.14, 0, 28);
    var stand = new T.Group(); g.add(stand); var bikeG = null, tabId = 'fr', msgT = 0;

    function rebuild() {
      if (bikeG) stand.remove(bikeG);
      bikeG = B.build(T, B.cur()); bikeG.position.y = 0.16; bikeG.scale.setScalar(1.25); stand.add(bikeG);
    }
    /* ---- UI ---- */
    function msg(t, ok) { var m = $('gMsg'); m.textContent = t; m.style.color = ok === false ? '#fca5a5' : '#86efac'; msgT = 3; }
    function bar(label, val, max, cls) { return '<div class="gs"><span>' + label + '</span><i><b style="width:' + Math.min(100, val / max * 100) + '%"></b></i><em>' + val.toFixed(1) + '</em></div>'; }
    function ui() {
      var st = B.state(); if (!st) return;
      $('gCoins').textContent = '🪙 ' + st.coins;
      var s = B.stats();
      $('gStats').innerHTML = bar('Kecepatan', s.cruise, 11, '') + bar('Sprint', s.sprint, 15.5, '') + bar('Akselerasi', s.accel, 8, '') + bar('Tenaga', s.stam, 18, '') + bar('Pengereman', s.brake, 17, '');
      $('gSlots').innerHTML = '';
      for (var i = 0; i < 3; i++) (function (i) {
        var b = document.createElement('button'), open = !!st.slots[i];
        b.className = 'btn small ' + (st.active === i ? '' : 'alt'); b.textContent = open ? 'Sepeda ' + (i + 1) : '🔒 ' + B.SLOT_PRICE[i] + ' 🪙';
        b.onclick = function () { if (open) { B.setActive(i); rebuild(); ui(); } else { var r = B.buySlot(i); msg(r.msg, r.ok); if (r.ok) rebuild(); ui(); } };
        $('gSlots').appendChild(b);
      })(i);
      var tabs = $('gTabs'); tabs.innerHTML = '';
      B.CATS.concat([{ id: 'cat', name: 'Cat' }]).forEach(function (c) {
        var b = document.createElement('button'); b.className = 'tab' + (tabId === c.id ? ' on' : ''); b.textContent = c.name; b.onclick = function () { tabId = c.id; ui(); }; tabs.appendChild(b);
      });
      var list = $('gList'); list.innerHTML = '';
      if (tabId === 'cat') {
        var row = document.createElement('div'); row.className = 'paint';
        [null].concat(B.PAINT).forEach(function (c) {
          var b = document.createElement('button'); b.className = 'sw' + ((B.cur().paint === c) ? ' on' : ''); b.style.background = c === null ? 'linear-gradient(135deg,#555,#bbb)' : '#' + ('000000' + c.toString(16)).slice(-6); b.title = c === null ? 'Warna asli rangka' : '';
          b.onclick = function () { B.paint(c); rebuild(); ui(); }; row.appendChild(b);
        }); list.appendChild(row); var p = document.createElement('p'); p.textContent = 'Cat gratis. Pilih warna rangka sepedamu.'; list.appendChild(p); return;
      }
      B.PARTS[tabId].forEach(function (p) {
        var own = !!st.owned[p.id], on = B.cur().eq[tabId] === p.id, d = document.createElement('div'); d.className = 'item' + (on ? ' on' : '');
        d.innerHTML = '<div><b>' + p.name + '</b><small>' + [['spd','Kec'],['acc','Akel'],['sta','Tenaga'],['ctl','Kendali']].filter(function (k) { return p[k[0]] > 0; }).map(function (k) { return k[1] + ' +' + p[k[0]].toFixed(1); }).join(' · ') + '</small></div>';
        var b = document.createElement('button'); b.className = 'btn small' + (own ? ' alt' : '');
        b.textContent = on ? 'Terpasang' : own ? 'Pasang' : '🪙 ' + p.price; b.disabled = on;
        b.onclick = function () {
          if (own) { B.equip(tabId, p.id); rebuild(); ui(); msg(p.name + ' dipasang.'); }
          else { var r = B.buy(p.id); msg(r.msg, r.ok); if (r.ok) { B.equip(tabId, p.id); rebuild(); } ui(); }
        };
        d.appendChild(b); list.appendChild(d);
      });
    }
    $('gBack').onclick = function () { api.toMenu(); };
    return {
      show: function (on) { g.visible = !!on; if (on) { rebuild(); } },
      refresh: function () { rebuild(); ui(); },
      update: function (dt, t, cam, inGarage) {
        stand.rotation.y += dt * (inGarage ? 0.35 : 0.5);
        var a = t * 0.12, r = inGarage ? 4.2 : 5.2, off = inGarage ? -1.0 : -1.3;
        cam.position.set(OX + Math.sin(0.6 + Math.sin(a) * 0.5) * r + 0, 1.7, Math.cos(0.6 + Math.sin(a) * 0.5) * r);
        cam.lookAt(OX + off * Math.cos(0.6 + Math.sin(a) * 0.5), 0.9, -off * Math.sin(0.6 + Math.sin(a) * 0.5));
        if (msgT > 0) { msgT -= dt; if (msgT <= 0) $('gMsg').textContent = ''; }
      }
    };
  }
  window.Garage = { create: create };
})();
