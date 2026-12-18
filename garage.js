/* garage.js — garasi 3D (latar menu) + layar Garasi: rakit sepeda, beli komponen, slot sepeda, cat. */
(function () {
  'use strict';
  var OX = 3000;
  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); }, B = window.Bike;
    var g = new T.Group(); g.position.set(OX, 0, 0); g.visible = false; api.scene.add(g);
    var M = window.Models;
    function std(c, kind, o) { return M ? M.material(c, kind || null, Object.assign({ roughness: 0.7, metalness: 0.05 }, o || {})) : new T.MeshStandardMaterial({ color: c }); }
    function put(m, x, y, z, ry) { m.position.set(x, y, z); if (ry) m.rotation.y = ry; m.userData.noShadow = true; g.add(m); return m; }
    function box(w, h, d, c, x, y, z, ry) { return put(new T.Mesh(new T.BoxGeometry(w, h, d), std(c)), x, y, z, ry); }
    function tbox(w, h, d, c, kind, tile, x, y, z, ry, o) { return put(new T.Mesh(M ? M.texBox(w, h, d, tile) : new T.BoxGeometry(w, h, d), std(c, kind, o)), x, y, z, ry); }
    function cyl(r, h, c, x, y, z, seg, kind, o) { var cg = new T.CylinderGeometry(r, r, h, seg || 20); if (M && kind) M.scaleUV(cg, 3, Math.max(1, h / (r * 2))); return put(new T.Mesh(cg, std(c, kind, o)), x, y, z); }
    function tex(w, h, draw) { var cv = document.createElement('canvas'); cv.width = w; cv.height = h; draw(cv.getContext('2d'), w, h); var t = new T.CanvasTexture(cv); t.anisotropy = 4; return t; }
    function plane(w, h, map, x, y, z, rx, ry, o) { var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial(Object.assign({ map: map, fog: false }, o || {}))); m.position.set(x, y, z); if (rx) m.rotation.x = rx; if (ry) m.rotation.y = ry; m.userData.noShadow = true; g.add(m); return m; }

    /* ruangan: lantai beton, dinding bata, dinding seng, atap rangka baja */
    tbox(16, 0.2, 14, 0xd0d3d8, 'concrete', 2.5, 0, -0.1, 0);
    tbox(16, 5, 0.3, 0xd9a07f, 'brick', 1.6, 0, 2.5, -6);
    tbox(0.3, 5, 14, 0xc9ced4, 'corrugated', 2.2, -8, 2.5, 0); tbox(0.3, 5, 14, 0xc9ced4, 'corrugated', 2.2, 8, 2.5, 0);
    tbox(16, 0.3, 14, 0x575a63, 'corrugated', 2.2, 0, 5.1, 0);
    tbox(16, 1.1, 0.14, 0x9ca3af, 'concrete', 2, 0, 0.55, -5.78);                    // list dinding beton
    [-4.5, 0, 4.5].forEach(function (z) { box(16, 0.22, 0.2, 0x2b2f36, 0, 4.82, z); });
    [-6, -3, 0, 3, 6].forEach(function (x) { box(0.2, 0.22, 14, 0x2b2f36, x, 4.82, 0); });
    // marka lantai: area kerja dan noda oli
    plane(7, 7, tex(256, 256, function (c, w, h) {
      c.clearRect(0, 0, w, h); c.lineWidth = 14; for (var i = 0; i < 16; i++) { c.strokeStyle = i % 2 ? '#111' : '#facc15'; c.beginPath(); c.moveTo(0, i * 16); c.lineTo(w, i * 16); c.stroke(); }
      c.globalCompositeOperation = 'destination-out'; c.fillRect(18, 18, w - 36, h - 36); c.globalCompositeOperation = 'source-over';
    }), 0, 0.012, 0, -Math.PI / 2, 0, { transparent: true, opacity: 0.85 });
    plane(2.6, 1.7, tex(128, 128, function (c, w, h) { c.clearRect(0, 0, w, h); var gr = c.createRadialGradient(64, 64, 4, 64, 64, 60); gr.addColorStop(0, 'rgba(10,10,10,.8)'); gr.addColorStop(1, 'rgba(10,10,10,0)'); c.fillStyle = gr; c.fillRect(0, 0, w, h); }), 3.8, 0.014, 2.6, -Math.PI / 2, 0.4, { transparent: true });
    // jendela
    [[7.35, 3.9], [-7.35, 3.9]].forEach(function (p) {
      box(1.0, 1.5, 0.12, 0x1f2937, p[0], p[1], -5.78);
      plane(0.84, 1.34, tex(64, 128, function (c, w, h) { var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#9fd2ff'); gr.addColorStop(1, '#e6f4ff'); c.fillStyle = gr; c.fillRect(0, 0, w, h); c.fillStyle = '#1f2937'; c.fillRect(w / 2 - 1, 0, 2, h); c.fillRect(0, h / 2 - 1, w, 2); }), p[0], p[1], -5.7);
    });
    // papan nama neon
    var sign = plane(5.4, 1.3, tex(640, 160, function (c, w, h) {
      c.fillStyle = '#0b1020'; c.fillRect(0, 0, w, h); c.strokeStyle = '#38bdf8'; c.lineWidth = 6; c.strokeRect(10, 10, w - 20, h - 20);
      c.shadowColor = '#facc15'; c.shadowBlur = 18; c.fillStyle = '#fde047'; c.font = 'bold 92px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('GARASI BMX', w / 2, h / 2 + 4);
    }), 0, 3.9, -5.8);
    var neon = new T.PointLight(0xffd54a, 0.7, 9); neon.position.set(0, 3.9, -4.6); g.add(neon);
    // papan perkakas (pegboard)
    plane(3.8, 1.9, tex(512, 256, function (c, w, h) {
      c.fillStyle = '#d6c7a1'; c.fillRect(0, 0, w, h); c.fillStyle = 'rgba(70,55,30,.55)';
      for (var y = 10; y < h; y += 16) for (var x = 10; x < w; x += 16) { c.beginPath(); c.arc(x, y, 2, 0, 7); c.fill(); }
      c.lineWidth = 8; c.lineCap = 'round';
      c.strokeStyle = '#ef4444'; c.beginPath(); c.moveTo(60, 50); c.lineTo(60, 190); c.stroke(); c.strokeStyle = '#6b7280'; c.beginPath(); c.moveTo(60, 50); c.lineTo(80, 38); c.stroke();
      c.strokeStyle = '#2563eb'; c.beginPath(); c.moveTo(140, 40); c.lineTo(140, 200); c.stroke(); c.fillStyle = '#9ca3af'; c.fillRect(124, 30, 32, 16);
      c.strokeStyle = '#facc15'; c.beginPath(); c.moveTo(220, 40); c.lineTo(300, 40); c.lineTo(300, 120); c.stroke();
      c.strokeStyle = '#9ca3af'; c.lineWidth = 12; c.beginPath(); c.arc(390, 90, 40, 0.5, 5.9); c.stroke(); c.lineWidth = 8; c.beginPath(); c.moveTo(430, 110); c.lineTo(470, 190); c.stroke();
      c.strokeStyle = '#16a34a'; c.beginPath(); c.moveTo(220, 170); c.lineTo(330, 170); c.stroke();
    }), 0, 1.95, -5.82);
    box(3.9, 0.08, 0.1, 0x57534e, 0, 0.98, -5.78); box(3.9, 0.08, 0.1, 0x57534e, 0, 2.92, -5.78);
    // rak kayu + kotak komponen
    tbox(4, 0.1, 0.9, 0xb4783c, 'wood', 1, -4.5, 1.2, -5.4); tbox(4, 0.1, 0.9, 0xb4783c, 'wood', 1, -4.5, 2.2, -5.4); tbox(0.1, 2.4, 0.9, 0x8a5a2b, 'wood', 1, -6.45, 1.2, -5.4); tbox(0.1, 2.4, 0.9, 0x8a5a2b, 'wood', 1, -2.55, 1.2, -5.4);
    [[-5.5, 1.35, 0xef4444], [-4.4, 1.35, 0x3b82f6], [-3.4, 1.35, 0xfacc15], [-5.2, 2.35, 0x22c55e], [-3.8, 2.35, 0xf97316]].forEach(function (b) { tbox(0.6, 0.35, 0.5, b[2], 'plaster', 0.5, b[0], b[1], -5.4); box(0.4, 0.04, 0.02, 0xf8fafc, b[0], b[1], -5.14); });
    // meja kerja
    tbox(3.4, 0.12, 1.1, 0xb4783c, 'wood', 1, 5, 1.0, -5.2); [[3.5, -4.8], [6.5, -4.8], [3.5, -5.6], [6.5, -5.6]].forEach(function (p) { tbox(0.1, 1.0, 0.1, 0x6b7280, 'brushed', 0.3, p[0], 0.5, p[1]); });
    tbox(0.5, 0.25, 0.3, 0xdc2626, 'brushed', 0.4, 4.3, 1.2, -5.2); box(0.1, 0.35, 0.1, 0x9ca3af, 5.4, 1.25, -5.2); box(0.5, 0.06, 0.2, 0x9ca3af, 5.9, 1.1, -5.2);
    cyl(0.12, 0.3, 0x374151, 6.2, 1.22, -5.3, 14, 'brushed');
    // kotak perkakas beroda
    tbox(1.1, 1.0, 0.6, 0xdc2626, 'brushed', 0.6, 2.2, 0.55, -5.3); [0.3, 0.55, 0.8].forEach(function (y) { box(1.0, 0.04, 0.02, 0x111111, 2.2, y, -4.99); box(0.3, 0.05, 0.03, 0xd1d5db, 2.2, y + 0.12, -4.97); });
    // ban bertumpuk (bertapak) dan drum oli
    [0, 0.28, 0.56].forEach(function (y) { var tg = new T.TorusGeometry(0.4, 0.14, 10, 28); if (M) M.scaleUV(tg, 22, 1); var t = new T.Mesh(tg, std(0x3a3a3a, 'rubber', { roughness: 0.95 })); t.rotation.x = Math.PI / 2; t.position.set(6.8, 0.16 + y, 3); t.userData.noShadow = true; g.add(t); });
    cyl(0.4, 1.0, 0x1d4ed8, -6.8, 0.5, 3.5, 24, 'corrugated', { metalness: 0.3, roughness: 0.5 }); cyl(0.4, 1.0, 0xb91c1c, -6.8, 0.5, 4.5, 24, 'corrugated', { metalness: 0.3, roughness: 0.5 });
    cyl(0.42, 0.06, 0x111827, -6.8, 1.02, 3.5, 24); cyl(0.42, 0.06, 0x111827, -6.8, 1.02, 4.5, 24);
    // kardus
    [[-6.7, 0.3, -3.2, 0.6], [-6.7, 0.9, -3.2, 0.5], [-5.9, 0.25, -3.5, 0.5]].forEach(function (b) { tbox(b[3] * 1.2, b[3], b[3], 0xc9a27a, 'plaster', 0.5, b[0], b[1], b[2], 0.2); });
    // pintu rolling di dinding kanan
    tbox(0.12, 3.6, 4.6, 0xe5e7eb, 'corrugated', 1.2, 7.82, 1.8, 0.8); box(0.14, 0.2, 4.8, 0x374151, 7.8, 3.7, 0.8); box(0.14, 3.7, 0.2, 0x374151, 7.8, 1.85, -1.6); box(0.14, 3.7, 0.2, 0x374151, 7.8, 1.85, 3.2);
    // poster
    var poster = plane(1.1, 1.5, tex(220, 300, function (c, w, h) {
      var gr = c.createLinearGradient(0, 0, 0, h); gr.addColorStop(0, '#f97316'); gr.addColorStop(1, '#7c2d12'); c.fillStyle = gr; c.fillRect(0, 0, w, h);
      c.fillStyle = '#fff'; c.font = 'bold 34px sans-serif'; c.textAlign = 'center'; c.fillText('BMX', w / 2, 60); c.font = 'bold 20px sans-serif'; c.fillText('RACE DAY', w / 2, 86);
      c.strokeStyle = '#111'; c.lineWidth = 6; c.beginPath(); c.arc(70, 220, 32, 0, 7); c.arc(150, 220, 32, 0, 7); c.moveTo(70, 220); c.lineTo(105, 170); c.lineTo(150, 220); c.moveTo(105, 170); c.lineTo(85, 160); c.stroke();
    }), 7.1, 2.4, -5.8);
    // jam dinding
    cyl(0.32, 0.06, 0xf8fafc, 2.8, 3.4, -5.78, 28).rotation.x = Math.PI / 2;
    // sepeda gantung di dinding
    var wallBike = B.build(T, B.decode('23221202021212|1')); wallBike.position.set(5.2, 1.6, -5.5); wallBike.rotation.y = Math.PI / 2; wallBike.scale.setScalar(0.8); g.add(wallBike);
    // lampu gantung
    [-3.2, 3.2].forEach(function (lx) {
      box(0.05, 1.2, 0.05, 0x111111, lx, 4.4, 0.5);
      var shade = new T.Mesh(new T.ConeGeometry(0.6, 0.4, 18, 1, true), new T.MeshBasicMaterial({ color: 0xfbbf24, side: T.DoubleSide, fog: false })); shade.position.set(lx, 3.75, 0.5); g.add(shade);
      var bulb = new T.Mesh(new T.SphereGeometry(0.12, 10, 8), new T.MeshBasicMaterial({ color: 0xfff7d6, fog: false })); bulb.position.set(lx, 3.7, 0.5); g.add(bulb);
      var pl = new T.PointLight(0xffd9a0, 0.9, 16); pl.position.set(lx, 3.5, 1); g.add(pl);
    });
    var lamp = new T.PointLight(0xffd9a0, 1.1, 22); lamp.position.set(0, 3.5, 2); g.add(lamp);
    var fill = new T.PointLight(0x88aaff, 0.5, 20); fill.position.set(-4, 2.5, 4); g.add(fill);
    var spot = new T.SpotLight(0xfff0d0, 1.4, 14, 0.55, 0.6, 1.2); spot.position.set(0.5, 4.5, 2.6); spot.target.position.set(0, 0.8, 0); g.add(spot); g.add(spot.target);
    // panggung putar
    cyl(1.7, 0.14, 0x374151, 0, 0.07, 0, 36, 'plate', { metalness: 0.2, roughness: 0.5 });
    cyl(1.5, 0.05, 0xe5e7eb, 0, 0.16, 0, 36, 'brushed', { metalness: 0.3 });
    var ring = new T.Mesh(new T.TorusGeometry(1.68, 0.035, 8, 56), new T.MeshBasicMaterial({ color: 0x38bdf8, fog: false })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; ring.userData.noShadow = true; g.add(ring);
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
      $('gStats').innerHTML = bar('Kec. maks', s.top, 22, '') + bar('Akselerasi', s.accel, 17, '') + bar('Tenaga standing', s.stam, 18, '') + bar('Pengereman', s.brake, 30, '');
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
