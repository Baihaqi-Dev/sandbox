/* bike.js — katalog komponen, tabungan koin, slot sepeda, penyimpanan lokal, dan model 3D sepeda onthel. */
(function () {
  'use strict';
  var CATS = [{ id: 'rangka', name: 'Rangka' }, { id: 'roda', name: 'Roda' }, { id: 'setang', name: 'Setang' }, { id: 'sadel', name: 'Sadel' }, { id: 'rantai', name: 'Rantai & Gir' }];
  // spd: tambahan kecepatan, sta: tambahan tenaga kaki (detik gowes)
  var PARTS = {
    rangka: [
      { id: 'r0', name: 'Rangka Besi Tua', price: 0, spd: 0, sta: 0, color: 0x6b7280, th: 0.05 },
      { id: 'r1', name: 'Rangka Baja Ringan', price: 250, spd: 0.6, sta: 0.5, color: 0x15803d, th: 0.045 },
      { id: 'r2', name: 'Rangka Balap Merah', price: 700, spd: 1.2, sta: 1, color: 0xb91c1c, th: 0.04 },
      { id: 'r3', name: 'Rangka Karbon', price: 1800, spd: 2.0, sta: 1.5, color: 0x111827, th: 0.035 }],
    roda: [
      { id: 'w0', name: 'Roda Standar', price: 0, spd: 0, sta: 0, rad: 0.44, rim: 0xd1d5db },
      { id: 'w1', name: 'Ban Tipis', price: 200, spd: 0.5, sta: 0, rad: 0.45, rim: 0xe5e7eb },
      { id: 'w2', name: 'Velg Alloy', price: 600, spd: 1.0, sta: 0.5, rad: 0.46, rim: 0xfacc15 },
      { id: 'w3', name: 'Velg Racing', price: 1500, spd: 1.6, sta: 1, rad: 0.48, rim: 0xef4444 }],
    setang: [
      { id: 'h0', name: 'Setang Jengki', price: 0, spd: 0, sta: 0, type: 0 },
      { id: 'h1', name: 'Setang Klasik', price: 150, spd: 0, sta: 1, type: 1 },
      { id: 'h2', name: 'Setang Drop', price: 500, spd: 0.6, sta: 0.5, type: 2 },
      { id: 'h3', name: 'Setang Aero', price: 1200, spd: 1.0, sta: 1, type: 3 }],
    sadel: [
      { id: 's0', name: 'Sadel Karet', price: 0, spd: 0, sta: 0, color: 0x1f2937, w: 0.3 },
      { id: 's1', name: 'Sadel Kulit', price: 150, spd: 0, sta: 1, color: 0x7c2d12, w: 0.3 },
      { id: 's2', name: 'Sadel Gel', price: 450, spd: 0, sta: 2, color: 0x0ea5e9, w: 0.34 },
      { id: 's3', name: 'Sadel Racing', price: 1000, spd: 0.4, sta: 2.5, color: 0x111111, w: 0.22 }],
    rantai: [
      { id: 'c0', name: 'Rantai Standar', price: 0, spd: 0, sta: 0, ring: 0x9ca3af, rr: 0.16 },
      { id: 'c1', name: 'Gir 3 Speed', price: 350, spd: 0.7, sta: 0, ring: 0xfacc15, rr: 0.18 },
      { id: 'c2', name: 'Gir 7 Speed', price: 900, spd: 1.3, sta: 0.5, ring: 0xf97316, rr: 0.2 },
      { id: 'c3', name: 'Gir Pro', price: 2200, spd: 2.0, sta: 1, ring: 0xef4444, rr: 0.23 }]
  };
  var PAINT = [0x15803d, 0xb91c1c, 0x1d4ed8, 0xf59e0b, 0x7c3aed, 0xdb2777, 0x0d9488, 0x111827, 0xf3f4f6];
  var SLOT_PRICE = [0, 1000, 2500];
  var KEY = 'onthelSave_', st = null, user = '';

  function freshSave() {
    var eq = { rangka: 'r0', roda: 'w0', setang: 'h0', sadel: 's0', rantai: 'c0' };
    return { coins: 500, owned: { r0: 1, w0: 1, h0: 1, s0: 1, c0: 1 }, slots: [{ eq: eq, paint: null }, null, null], active: 0, races: 0, wins: 0 };
  }
  function load(name) {
    user = name || 'tamu'; st = null;
    try { var raw = localStorage.getItem(KEY + user); if (raw) st = JSON.parse(raw); } catch (e) {}
    if (!st || !st.slots) st = freshSave();
    save(); return st;
  }
  function save() { try { localStorage.setItem(KEY + user, JSON.stringify(st)); } catch (e) {} }
  function find(cat, id) { return PARTS[cat].filter(function (p) { return p.id === id; })[0]; }
  function cur() { return st.slots[st.active]; }
  function stats(b) {
    b = b || cur(); var spd = 0, sta = 0;
    CATS.forEach(function (c) { var p = find(c.id, b.eq[c.id]); if (p) { spd += p.spd; sta += p.sta; } });
    return { spd: spd, sta: sta, bike: 7.4 + spd * 0.5, pedal: 11.2 + spd * 0.6, stam: 10 + sta };
  }
  function buy(id) {
    for (var c in PARTS) { var p = find(c, id); if (p) {
      if (st.owned[id]) return { ok: false, msg: 'Sudah dimiliki.' };
      if (st.coins < p.price) return { ok: false, msg: 'Koin kurang ' + (p.price - st.coins) + '.' };
      st.coins -= p.price; st.owned[id] = 1; save(); return { ok: true, msg: p.name + ' dibeli!' };
    } }
    return { ok: false, msg: 'Tidak ada.' };
  }
  function equip(cat, id) { if (!st.owned[id]) return false; cur().eq[cat] = id; save(); return true; }
  function paint(hex) { cur().paint = hex; save(); }
  function buySlot(i) {
    if (st.slots[i]) return { ok: false, msg: 'Sudah dibuka.' };
    if (st.coins < SLOT_PRICE[i]) return { ok: false, msg: 'Koin kurang ' + (SLOT_PRICE[i] - st.coins) + '.' };
    st.coins -= SLOT_PRICE[i]; st.slots[i] = { eq: JSON.parse(JSON.stringify(st.slots[0].eq)), paint: null }; st.active = i; save(); return { ok: true, msg: 'Slot sepeda ' + (i + 1) + ' dibuka!' };
  }
  function setActive(i) { if (st.slots[i]) { st.active = i; save(); } }
  function add(n) { st.coins += n; save(); }
  function code(b) { b = b || cur(); return CATS.map(function (c) { return b.eq[c.id]; }).join('.') + '|' + (b.paint === null || b.paint === undefined ? '' : b.paint); }
  function decode(s) {
    try { var a = String(s).split('|'), ids = a[0].split('.'), eq = {}; CATS.forEach(function (c, i) { eq[c.id] = find(c.id, ids[i]) ? ids[i] : PARTS[c.id][0].id; }); return { eq: eq, paint: a[1] === '' || a[1] === undefined ? null : (+a[1] | 0) }; }
    catch (e) { return freshSave().slots[0]; }
  }

  /* ---------- model 3D ---------- */
  function build(T, b) {
    b = b || cur();
    var rang = find('rangka', b.eq.rangka), roda = find('roda', b.eq.roda), seta = find('setang', b.eq.setang), sad = find('sadel', b.eq.sadel), ran = find('rantai', b.eq.rantai);
    var fc = b.paint !== null && b.paint !== undefined ? b.paint : rang.color, g = new T.Group();
    function mesh(p, geo, color, x, y, z) { var m = new T.Mesh(geo, new T.MeshLambertMaterial({ color: color })); m.position.set(x, y, z); m.userData.noShadow = true; p.add(m); return m; }
    function wheel(z) {
      var w = new T.Group(), r = roda.rad; w.position.set(0, r + 0.01, z);
      var rim = mesh(w, new T.TorusGeometry(r - 0.03, 0.028, 6, 24), roda.rim, 0, 0, 0); rim.rotation.y = Math.PI / 2;
      var tyre = mesh(w, new T.TorusGeometry(r, 0.036, 6, 24), 0x111111, 0, 0, 0); tyre.rotation.y = Math.PI / 2;
      for (var i = 0; i < 4; i++) { var sp = mesh(w, new T.BoxGeometry(0.02, (r - 0.03) * 2, 0.02), 0x9ca3af, 0, 0, 0); sp.rotation.x = i * Math.PI / 4; }
      var hub = mesh(w, new T.CylinderGeometry(0.05, 0.05, 0.12, 8), 0x6b7280, 0, 0, 0); hub.rotation.z = Math.PI / 2; g.add(w); return w;
    }
    g.userData.w1 = wheel(0.66); g.userData.w2 = wheel(-0.66);
    var th = rang.th, topY = 0.96;
    mesh(g, new T.BoxGeometry(th, th, 1.0), fc, 0, topY, 0.1);
    var fork = mesh(g, new T.BoxGeometry(th, 0.6, th), fc, 0, 0.68, 0.62); fork.rotation.x = 0.22;
    var seat = mesh(g, new T.BoxGeometry(th, 0.6, th), fc, 0, 0.7, -0.35); seat.rotation.x = -0.45;
    mesh(g, new T.BoxGeometry(th, th, 0.75), fc, 0, 0.46, -0.3);
    var down = mesh(g, new T.BoxGeometry(th, 0.75, th), fc, 0, 0.7, 0.1); down.rotation.x = 0.9;
    // setang
    var hy = 1.18;
    if (seta.type === 0) { mesh(g, new T.BoxGeometry(0.66, 0.04, 0.04), 0x111111, 0, hy, 0.58); mesh(g, new T.BoxGeometry(0.04, 0.22, 0.04), 0x111111, -0.33, hy + 0.1, 0.58); mesh(g, new T.BoxGeometry(0.04, 0.22, 0.04), 0x111111, 0.33, hy + 0.1, 0.58); }
    else if (seta.type === 1) { mesh(g, new T.BoxGeometry(0.5, 0.04, 0.04), 0x111111, 0, hy, 0.6); [-0.25, 0.25].forEach(function (x) { var a = mesh(g, new T.BoxGeometry(0.04, 0.04, 0.3), 0x111111, x, hy, 0.46); }); }
    else if (seta.type === 2) { mesh(g, new T.BoxGeometry(0.42, 0.04, 0.04), 0x111111, 0, hy - 0.05, 0.6); [-0.21, 0.21].forEach(function (x) { var a = mesh(g, new T.BoxGeometry(0.04, 0.3, 0.04), 0x111111, x, hy - 0.2, 0.7); a.rotation.x = -0.5; }); }
    else { mesh(g, new T.BoxGeometry(0.36, 0.05, 0.1), 0x111111, 0, hy - 0.08, 0.66); [-0.12, 0.12].forEach(function (x) { mesh(g, new T.BoxGeometry(0.04, 0.04, 0.5), 0x111111, x, hy - 0.08, 0.9); }); }
    mesh(g, new T.BoxGeometry(0.05, 0.3, 0.05), 0x111111, 0, 1.04, 0.6);
    mesh(g, new T.SphereGeometry(0.05, 8, 6), 0xd4a72c, 0.22, hy + 0.05, 0.6); // lonceng
    mesh(g, new T.BoxGeometry(0.1, 0.1, 0.08), 0xfff3b0, 0, 1.02, 0.84);          // lampu
    // sadel
    mesh(g, new T.BoxGeometry(sad.w, 0.06, 0.5), sad.color, 0, 1.12, -0.46);
    // gir & pedal
    var ring = mesh(g, new T.CylinderGeometry(ran.rr, ran.rr, 0.03, 14), ran.ring, 0.08, 0.38, -0.05); ring.rotation.z = Math.PI / 2;
    mesh(g, new T.BoxGeometry(0.03, 0.03, 0.62), ran.ring, 0.11, 0.42, -0.35);
    mesh(g, new T.BoxGeometry(0.12, 0.03, 0.08), 0x111111, 0.18, 0.2, -0.05);
    return g;
  }
  function fp(T) { // setang yang tampak dari kamera orang pertama
    var g = new T.Group();
    function m(geo, c, x, y, z, rx, rz) { var o = new T.Mesh(geo, new T.MeshLambertMaterial({ color: c })); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; o.frustumCulled = false; o.renderOrder = 5; g.add(o); return o; }
    m(new T.CylinderGeometry(0.022, 0.022, 0.85, 8), 0x111111, 0, -0.55, -0.9, 0, Math.PI / 2);
    [-0.42, 0.42].forEach(function (x) { m(new T.CylinderGeometry(0.035, 0.035, 0.16, 8), 0x3b2a1e, x, -0.55, -0.9, 0, Math.PI / 2); m(new T.CylinderGeometry(0.014, 0.014, 0.3, 6), 0x111111, x * 0.9, -0.43, -0.98, 0.9); });
    m(new T.CylinderGeometry(0.03, 0.03, 0.55, 8), 0x111111, 0, -0.82, -0.88, 0.2);
    m(new T.SphereGeometry(0.06, 8, 6), 0xd4a72c, 0.2, -0.5, -0.9);
    g.visible = false; return g;
  }
  window.Bike = { CATS: CATS, PARTS: PARTS, PAINT: PAINT, SLOT_PRICE: SLOT_PRICE, load: load, save: save, state: function () { return st; }, cur: cur, stats: stats, buy: buy, equip: equip, paint: paint, buySlot: buySlot, setActive: setActive, add: add, code: code, decode: decode, find: find, build: build, fp: fp };
})();
