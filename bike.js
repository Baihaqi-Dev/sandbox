/* bike.js — BMX: katalog 14 komponen, tabungan koin, slot sepeda, simpanan lokal, model 3D, dan pose pengendara. */
(function () {
  'use strict';
  var TIER = [0, 0.5, 1, 1.6];
  // w = bobot [kecepatan, akselerasi, tenaga, kendali]; f = pengali harga; n = nama 4 tingkat
  var CATS = [
    { id: 'fr', name: 'Rangka', w: [1, 0.5, 0.6, 0.2], f: 1.3, n: ['Rangka Besi', 'Rangka Chromoly', 'Rangka Aluminium', 'Rangka Karbon Pro'] },
    { id: 'tr', name: 'Ban', w: [0.9, 0.5, 0.3, 0.9], f: 1, n: ['Ban Standar', 'Ban Semi-Slick', 'Ban Gumwall', 'Ban Race Slick'] },
    { id: 'rm', name: 'Velg', w: [1, 0.5, 0.2, 0.1], f: 1.1, n: ['Velg Besi', 'Velg Alloy Kuning', 'Velg Disc Biru', 'Velg Mag Merah'] },
    { id: 'st', name: 'Stang', w: [0.2, 0, 0.6, 1], f: 0.8, n: ['Stang Standar', 'Stang Riser', 'Stang Lebar Alloy', 'Stang Pro 4-Piece'] },
    { id: 'sd', name: 'Sadel', w: [0, 0, 1.2, 0], f: 0.6, n: ['Sadel Karet', 'Sadel Kulit', 'Sadel Gel', 'Sadel Ringan Pro'] },
    { id: 'ch', name: 'Rantai', w: [0.9, 0.8, 0, 0], f: 0.8, n: ['Rantai Standar', 'Rantai Zinc', 'Rantai Emas', 'Rantai Titanium'] },
    { id: 'br', name: 'Rem', w: [0, 0, 0, 1.6], f: 0.8, n: ['Rem Karet', 'Rem U-Brake', 'Rem Cakram', 'Rem Cakram Hidrolik'] },
    { id: 'fk', name: 'Garpu', w: [0.4, 0, 0.3, 1], f: 1, n: ['Garpu Besi', 'Garpu Chromoly', 'Garpu Emas', 'Garpu Karbon'] },
    { id: 'sm', name: 'Stem', w: [0.2, 0.4, 0, 0.8], f: 0.6, n: ['Stem Standar', 'Stem Alloy', 'Stem Emas', 'Stem Titanium'] },
    { id: 'bt', name: 'Baut', w: [0.3, 0.2, 0, 0], f: 0.5, n: ['Baut Biasa', 'Baut Emas', 'Baut Biru Anodized', 'Baut Titanium'] },
    { id: 'sp', name: 'Seatpost', w: [0, 0.3, 0.8, 0], f: 0.6, n: ['Seatpost Besi', 'Seatpost Alloy', 'Seatpost Karbon', 'Seatpost Emas'] },
    { id: 'pd', name: 'Pedal', w: [0.2, 1, 0.3, 0], f: 0.8, n: ['Pedal Plastik', 'Pedal Alloy', 'Pedal Pin Merah', 'Pedal Pro Cyan'] },
    { id: 'gf', name: 'Gir Depan', w: [1.2, 0, 0, 0], f: 1, n: ['Gir Depan 25T', 'Gir Depan 28T', 'Gir Depan 32T', 'Gir Depan 36T'] },
    { id: 'gb', name: 'Gir Belakang', w: [0.4, 1.1, 0, 0], f: 1, n: ['Gir Belakang Standar', 'Cog 14T', 'Cog 12T Racing', 'Cog 11T Pro'] }
  ];
  var PRICE = [0, 200, 550, 1400];
  // tampilan tiap tingkat
  var VIS = {
    fr: { c: [0x6b7280, 0x15803d, 0xb91c1c, 0x111827], th: [0.075, 0.066, 0.058, 0.052] },
    tr: { t: [0.085, 0.075, 0.066, 0.056], c: [0x3a3a3a, 0x475569, 0xa4865f, 0xa93232] },
    rm: { c: [0xd1d5db, 0xfacc15, 0x38bdf8, 0xef4444], s: [0, 0, 1, 2] },
    st: { w: [0.78, 0.82, 0.92, 1.0], r: [0.22, 0.3, 0.27, 0.34], c: [0x111111, 0x374151, 0x9ca3af, 0x1d1d1d] },
    sd: { c: [0x1f2937, 0x7c2d12, 0x0ea5e9, 0x111111], w: [0.3, 0.3, 0.34, 0.22] },
    ch: { c: [0x6b7280, 0x9ca3af, 0xfacc15, 0xe5e7eb] },
    fk: { c: [0x6b7280, 0x374151, 0xfacc15, 0x111111] },
    sm: { c: [0x6b7280, 0x9ca3af, 0xfacc15, 0xcbd5e1] },
    bt: { c: [0x6b7280, 0xfacc15, 0x38bdf8, 0xe5e7eb] },
    sp: { c: [0x6b7280, 0x9ca3af, 0x111111, 0xfacc15] },
    pd: { c: [0x111111, 0x6b7280, 0xef4444, 0x22d3ee] },
    gf: { r: [0.14, 0.16, 0.18, 0.2], c: [0x9ca3af, 0xfacc15, 0xf97316, 0xef4444] },
    gb: { r: [0.1, 0.085, 0.07, 0.06], c: [0x9ca3af, 0xfacc15, 0xf97316, 0xef4444] }
  };
  var PARTS = {}, IDS = CATS.map(function (c) { return c.id; });
  CATS.forEach(function (c) {
    PARTS[c.id] = [0, 1, 2, 3].map(function (i) {
      var m = TIER[i];
      return { id: c.id + i, cat: c.id, tier: i, name: c.n[i], price: Math.round(PRICE[i] * c.f / 10) * 10, spd: c.w[0] * m, acc: c.w[1] * m, sta: c.w[2] * m, ctl: c.w[3] * m };
    });
  });
  var PAINT = [0x15803d, 0xb91c1c, 0x1d4ed8, 0xf59e0b, 0x7c3aed, 0xdb2777, 0x0d9488, 0x111827, 0xf3f4f6];
  var SLOT_PRICE = [0, 1000, 2500];
  var KEY = 'bmxSave_', st = null, user = '';
  // bentuk sepeda (satuan dunia; pengendara setinggi ~2,5)
  var GEO = { R: 0.5, wb: 0.72, bbY: 0.42, bbZ: -0.12, crank: 0.24, seatY: 1.2, seatZ: -0.46, gripZ: 0.44, gripX: 0.4 };

  function freshSave() {
    var eq = {}; IDS.forEach(function (c) { eq[c] = c + '0'; });
    var owned = {}; IDS.forEach(function (c) { owned[c + '0'] = 1; });
    return { coins: 500, owned: owned, slots: [{ eq: eq, paint: null }, null, null], active: 0, races: 0, wins: 0 };
  }
  function load(name) {
    user = name || 'tamu'; st = null;
    try { var raw = localStorage.getItem(KEY + user); if (raw) st = JSON.parse(raw); } catch (e) {}
    if (!st || !st.slots) st = freshSave();
    save(); return st;
  }
  function save() { try { localStorage.setItem(KEY + user, JSON.stringify(st)); } catch (e) {} }
  function find(cat, id) { return (PARTS[cat] || []).filter(function (p) { return p.id === id; })[0]; }
  function cur() { return st.slots[st.active]; }
  function stats(b) {
    b = b || cur(); var s = { spd: 0, acc: 0, sta: 0, ctl: 0 };
    IDS.forEach(function (c) { var p = find(c, b.eq[c]); if (p) { s.spd += p.spd; s.acc += p.acc; s.sta += p.sta; s.ctl += p.ctl; } });
    s.top = 15 + s.spd * 0.6; s.accel = 6 + s.acc * 1.0; s.stam = 10 + s.sta * 0.9; s.brake = 11 + s.ctl * 1.6;
    return s;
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
  // kode sepeda: 14 digit tingkat + '|' + cat (dikirim ke pemain lain)
  function code(b) { b = b || cur(); return IDS.map(function (c) { return String(b.eq[c]).slice(2); }).join('') + '|' + (b.paint === null || b.paint === undefined ? '' : b.paint); }
  function decode(s) {
    var eq = {}, a = String(s || '').split('|'), d = a[0] || '';
    IDS.forEach(function (c, i) { var t = +d.charAt(i); eq[c] = c + ((t >= 0 && t <= 3) ? t : 0); });
    var pn = a[1] === '' || a[1] === undefined ? null : (+a[1] | 0);
    return { eq: eq, paint: pn };
  }

  /* ---------- model 3D ---------- */
  var gcache = {}, mcache = {};
  function geo(key, fn) { return gcache[key] || (gcache[key] = fn()); }
  var KIND = { // sifat material tiap jenis tekstur
    brushed: { roughness: 0.42, metalness: 0.3 }, flake: { roughness: 0.3, metalness: 0.25 }, carbon: { roughness: 0.28, metalness: 0.2 },
    rubber: { roughness: 0.95, metalness: 0 }, leather: { roughness: 0.75, metalness: 0 }, knurl: { roughness: 0.6, metalness: 0.2 },
    plate: { roughness: 0.5, metalness: 0.25 }, chainlink: { roughness: 0.4, metalness: 0.3 }
  };
  function mat(T, c, k) {
    var M = window.Models, key = c + '|' + (k || '');
    if (mcache[key]) return mcache[key];
    var o;
    if (M && k) {
      o = Object.assign({}, KIND[k] || { roughness: 0.5, metalness: 0.2 });
      if (/^gear/.test(k) || k === 'rotor' || k === 'spokes' || k === 'mag5') { o = { roughness: 0.4, metalness: 0.3, side: T.DoubleSide, alphaTest: 0.5 }; }
      if (k === 'disc') o = { roughness: 0.4, metalness: 0.3, side: T.DoubleSide };
      return (mcache[key] = M.material(c, k, o));
    }
    return (mcache[key] = new T.MeshStandardMaterial({ color: c, roughness: 0.55, metalness: 0.2 }));
  }
  function flatGeo(T) { return geo('disc', function () { var g = new T.CircleGeometry(1, 40); g.rotateY(Math.PI / 2); return g; }); }
  function build(T, b) {
    b = b || cur();
    var P = {}; IDS.forEach(function (c) { P[c] = (find(c, b.eq[c]) || PARTS[c][0]).tier; });
    var G = GEO, g = new T.Group(), R = G.R;
    var fcol = (b.paint !== null && b.paint !== undefined) ? b.paint : VIS.fr.c[P.fr];
    var th = VIS.fr.th[P.fr];
    function box(p, w, h, d, c, x, y, z, k) { var m = new T.Mesh(geo('b' + w + '_' + h + '_' + d, function () { return new T.BoxGeometry(w, h, d); }), mat(T, c, k === undefined ? 'brushed' : k)); m.position.set(x, y, z); m.userData.noShadow = true; p.add(m); return m; }
    function ball(p, r, c, x, y, z) { var m = new T.Mesh(geo('s' + r, function () { return new T.SphereGeometry(r, 12, 8); }), mat(T, c, 'brushed')); m.position.set(x, y, z); m.userData.noShadow = true; p.add(m); return m; }
    function cyl(p, r, h, c, x, y, z, axis, k) { var m = new T.Mesh(geo('c' + r + '_' + h + (k || ''), function () { var g = new T.CylinderGeometry(r, r, h, 16); if (window.Models) window.Models.scaleUV(g, 2, Math.max(1, h / (r * 3))); return g; }), mat(T, c, k === undefined ? 'brushed' : k)); m.position.set(x, y, z); if (axis === 'x') m.rotation.z = Math.PI / 2; m.userData.noShadow = true; p.add(m); return m; }
    function bar(p, a, e, t, c, k) { // batang dari titik a ke e
      var dx = e[0] - a[0], dy = e[1] - a[1], dz = e[2] - a[2], len = Math.sqrt(dx * dx + dy * dy + dz * dz);
      var m = new T.Mesh(geo('r' + t + '_' + len.toFixed(2) + (k || ''), function () { var g = new T.CylinderGeometry(t / 2, t / 2, len, 10); if (window.Models) window.Models.scaleUV(g, 1, Math.max(1, len / (Math.PI * t))); return g; }), mat(T, c, k === undefined ? 'brushed' : k));
      m.position.set((a[0] + e[0]) / 2, (a[1] + e[1]) / 2, (a[2] + e[2]) / 2);
      m.quaternion.setFromUnitVectors(new T.Vector3(0, 1, 0), new T.Vector3(dx / len, dy / len, dz / len));
      m.userData.noShadow = true; p.add(m); return m;
    }
    function disc(p, r, c, k, x, y, z) { var m = new T.Mesh(flatGeo(T), mat(T, c, k)); m.scale.set(1, r, r); m.position.set(x, y, z); m.userData.noShadow = true; p.add(m); return m; }
    var FK = P.fr === 3 ? 'carbon' : P.fr === 1 ? 'brushed' : 'flake';
    var tubeR = VIS.tr.t[P.tr], rimC = VIS.rm.c[P.rm], rimS = VIS.rm.s[P.rm], boltC = VIS.bt.c[P.bt];
    function wheel(z) {
      var w = new T.Group(); w.position.set(0, R, z);
      var tyre = new T.Mesh(geo('tyre' + tubeR, function () { var tg = new T.TorusGeometry(R - tubeR, tubeR, 10, 40); if (window.Models) window.Models.scaleUV(tg, 36, 1); return tg; }), mat(T, VIS.tr.c[P.tr], 'rubber')); tyre.rotation.y = Math.PI / 2; tyre.userData.noShadow = true; w.add(tyre);
      var rim = new T.Mesh(geo('rim' + tubeR, function () { var rg = new T.TorusGeometry(R - tubeR * 2 + 0.01, 0.024, 8, 40); if (window.Models) window.Models.scaleUV(rg, 30, 1); return rg; }), mat(T, rimC, 'brushed')); rim.rotation.y = Math.PI / 2; rim.userData.noShadow = true; w.add(rim);
      var rr = R - tubeR * 2;
      if (rimS === 1) { disc(w, rr, rimC, 'disc', 0, 0, 0); }
      else if (rimS === 2) { disc(w, rr, rimC, 'mag5', 0, 0, 0); }
      else { disc(w, rr, 0xe5e7eb, 'spokes', 0, 0, 0); }
      cyl(w, 0.05, 0.2, 0x9ca3af, 0, 0, 0, 'x');
      [-0.1, 0.1].forEach(function (x) { ball(w, 0.034, boltC, x, 0, 0); });
      g.add(w); return w;
    }
    g.userData.w1 = wheel(G.wb); g.userData.w2 = wheel(-G.wb);
    var fz = G.wb, rz = -G.wb;
    // rangka
    var HT0 = [0, 0.8, 0.5], HT1 = [0, 1.0, 0.46], BB = [0, G.bbY, G.bbZ], SEAT = [0, 0.98, -0.4];
    bar(g, HT0, HT1, th * 1.4, fcol, FK);
    bar(g, [0, 0.97, 0.47], [0, 0.99, -0.38], th, fcol, FK);
    bar(g, [0, 0.86, 0.49], BB, th * 1.2, fcol, FK);
    bar(g, BB, SEAT, th, fcol, FK);
    [-1, 1].forEach(function (s) { bar(g, BB, [s * 0.07, R, rz], th * 0.7, fcol, FK); bar(g, SEAT, [s * 0.07, R, rz], th * 0.6, fcol, FK); });
    [[0, 1.0, 0.46], [0, 0.97, -0.38], BB, [0, 0.8, 0.5]].forEach(function (j) { var jb = ball(g, th * 0.95, fcol, j[0], j[1], j[2]); jb.material = mat(T, fcol, FK); });
    // garpu
    var fkc = VIS.fk.c[P.fk];
    [-1, 1].forEach(function (s) { bar(g, [s * 0.05, 0.84, 0.5], [s * 0.07, R, fz], 0.05, fkc); });
    box(g, 0.14, 0.04, 0.06, fkc, 0, 0.84, 0.5);
    // stem + stang
    var smc = VIS.sm.c[P.sm], stc = VIS.st.c[P.st], sw = VIS.st.w[P.st], sr = VIS.st.r[P.st], gy = 1.14 + sr;
    bar(g, [0, 1.0, 0.46], [0, 1.14, 0.47], 0.05, smc);
    box(g, 0.1, 0.07, 0.12, smc, 0, 1.14, 0.5);
    ball(g, 0.035, boltC, 0, 1.18, 0.5);
    [-1, 1].forEach(function (s) {
      bar(g, [s * 0.06, 1.14, 0.5], [s * sw / 2, gy, G.gripZ], 0.04, stc);
      cyl(g, 0.04, 0.2, 0x555555, s * (sw / 2 + 0.03), gy, G.gripZ, 'x', 'knurl');
    });
    bar(g, [-sw / 2 + 0.02, gy - 0.12, G.gripZ + 0.01], [sw / 2 - 0.02, gy - 0.12, G.gripZ + 0.01], 0.03, stc); // palang BMX
    // rem: tuas + cakram/kaliper
    var brk = P.br;
    box(g, 0.02, 0.02, 0.12, 0x111111, sw / 2 - 0.12, gy + 0.03, G.gripZ + 0.05);
    bar(g, [sw / 2 - 0.12, gy, G.gripZ], [0.05, 1.0, -0.4], 0.01, 0x111111);
    if (brk === 0) { [-1, 1].forEach(function (s) { box(g, 0.03, 0.04, 0.06, 0x111111, s * 0.06, R * 2 - 0.06, rz); }); }
    else if (brk === 1) { [-1, 1].forEach(function (s) { box(g, 0.025, 0.14, 0.04, 0x9ca3af, s * 0.065, R * 2 - 0.1, rz + 0.04); }); box(g, 0.14, 0.03, 0.04, 0x9ca3af, 0, R * 2 - 0.02, rz + 0.04); }
    else { var dr = brk === 3 ? 0.17 : 0.13; disc(g.userData.w2, dr, 0xcbd5e1, 'rotor', -0.1, 0, 0); box(g, 0.04, 0.08, 0.06, brk === 3 ? 0xef4444 : 0x374151, -0.1, R + dr - 0.02, rz - 0.03); }
    // seatpost + sadel
    var spc = VIS.sp.c[P.sp], sdc = VIS.sd.c[P.sd], sdw = VIS.sd.w[P.sd];
    bar(g, SEAT, [0, 1.04, -0.43], 0.05, spc);
    var sad = new T.Mesh(geo('sad', function () { return new T.SphereGeometry(1, 16, 10); }), mat(T, sdc, 'leather')); sad.scale.set(sdw / 2, 0.055, 0.2); sad.position.set(0, 1.07, -0.5); sad.userData.noShadow = true; g.add(sad);
    var nose = new T.Mesh(geo('sad', function () { return new T.SphereGeometry(1, 16, 10); }), mat(T, sdc, 'leather')); nose.scale.set(sdw * 0.3, 0.045, 0.16); nose.position.set(0, 1.065, -0.3); nose.userData.noShadow = true; g.add(nose);
    ball(g, 0.03, boltC, 0, 1.0, -0.41);
    // gir, rantai, pedal
    var crank = new T.Group(); crank.position.set(0, G.bbY, G.bbZ); g.add(crank);
    var gfR = VIS.gf.r[P.gf], gbR = VIS.gb.r[P.gb], chc = VIS.ch.c[P.ch];
    disc(crank, gfR, VIS.gf.c[P.gf], 'gear' + [25, 28, 32, 36][P.gf], 0.09, 0, 0);
    disc(g.userData.w2, gbR, VIS.gb.c[P.gb], 'gear' + [16, 14, 12, 11][P.gb], 0.09, 0, 0);
    var C = G.crank, pc = VIS.pd.c[P.pd];
    bar(crank, [-0.1, 0, 0], [-0.1, -C, 0], 0.045, 0x6b7280); bar(crank, [0.1, 0, 0], [0.1, C, 0], 0.045, 0x6b7280);
    ball(crank, 0.04, boltC, 0.13, 0, 0);
    g.userData.pedL = box(crank, 0.14, 0.03, 0.12, pc, -0.18, -C, 0, 'plate');
    g.userData.pedR = box(crank, 0.14, 0.03, 0.12, pc, 0.18, C, 0, 'plate');
    bar(g, [0.09, G.bbY + gfR, G.bbZ], [0.09, R + gbR, rz], 0.02, chc, 'chainlink');
    bar(g, [0.09, G.bbY - gfR, G.bbZ], [0.09, R - gbR, rz], 0.02, chc, 'chainlink');
    g.userData.crank = crank; g.userData.grip = { x: sw / 2, y: gy, z: G.gripZ }; g.userData.R = R;
    return g;
  }
  // setang yang tampak dari kamera orang pertama
  function fp(T) {
    var g = new T.Group(), inner = new T.Group(); g.add(inner);
    function m(geo, c, x, y, z, rx, rz) { var o = new T.Mesh(geo, new T.MeshStandardMaterial({ color: c, roughness: 0.6, metalness: 0.15 })); o.position.set(x, y, z); if (rx) o.rotation.x = rx; if (rz) o.rotation.z = rz; o.frustumCulled = false; o.renderOrder = 5; inner.add(o); return o; }
    m(new T.CylinderGeometry(0.022, 0.022, 0.9, 8), 0x111111, 0, -0.55, -0.9, 0, Math.PI / 2);
    m(new T.CylinderGeometry(0.018, 0.018, 0.8, 8), 0x111111, 0, -0.68, -0.9, 0, Math.PI / 2);
    [-0.45, 0.45].forEach(function (x) {
      m(new T.CylinderGeometry(0.036, 0.036, 0.17, 8), 0x151515, x, -0.55, -0.9, 0, Math.PI / 2);
      m(new T.CylinderGeometry(0.016, 0.016, 0.3, 6), 0x111111, x * 0.92, -0.62, -0.9, 0, 0);
      m(new T.SphereGeometry(0.07, 8, 6), 0xdca57c, x * 0.88, -0.55, -0.82);
    });
    m(new T.BoxGeometry(0.13, 0.08, 0.14), 0x9ca3af, 0, -0.74, -0.9);
    m(new T.CylinderGeometry(0.03, 0.03, 0.5, 8), 0x111111, 0, -1.0, -0.85, 0.15);
    g.userData.inner = inner; g.visible = false; return g;
  }

  /* ---------- pose pengendara ---------- */
  var L1 = 0.53, L2 = 0.55, A1 = 0.42, A2 = 0.5;
  function ik(dy, dz, l1, l2) {
    var d = Math.sqrt(dy * dy + dz * dz), dd = Math.min(l1 + l2 - 0.001, Math.max(Math.abs(l1 - l2) + 0.001, d));
    var beta = Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + dd * dd - l2 * l2) / (2 * l1 * dd))));
    var phi = Math.PI - Math.acos(Math.max(-1, Math.min(1, (l1 * l1 + l2 * l2 - dd * dd) / (2 * l1 * l2))));
    return [Math.atan2(dz, dy), beta, phi];
  }
  /* Menaruh pengendara di sepeda. s: {x,y,z,yaw,v,stand (bool)}. av.userData.stand = nilai halus 0..1, bk.userData.th = sudut engkol. */
  function ride(av, bk, s, dt) {
    var u = av.userData, bu = bk.userData, G = GEO;
    var pit = s.pitch || 0, lean = s.lean || 0;
    bk.rotation.order = 'YXZ'; bk.rotation.y = s.yaw; bk.rotation.x = -pit; bk.rotation.z = lean;
    bk.position.set(s.x, s.y + G.wb * Math.sin(pit), s.z);
    var v = s.v || 0, R = bu.R || G.R;
    if (bu.w1) { bu.w1.rotation.x += v / R * dt; bu.w2.rotation.x += v / R * dt; }
    var th = bu.th || 0;
    if (v > 0.3) th += (2.2 + v * 0.55) * dt;
    bu.th = th;
    if (bu.crank) { bu.crank.rotation.x = th; bu.pedL.rotation.x = -th; bu.pedR.rotation.x = -th; }
    var k = u.stand === undefined ? 0 : u.stand; k += ((s.stand ? 1 : 0) - k) * Math.min(1, dt * 7); u.stand = k;
    var hy = G.seatY + (1.4 - G.seatY) * k, hz = G.seatZ + (-0.16 - G.seatZ) * k, psi = 0.28 + 0.3 * k;
    av.rotation.order = 'YXZ'; av.rotation.y = s.yaw; av.rotation.x = psi - pit * 0.85; av.rotation.z = lean;
    var yl = hy - 1.1 * Math.cos(psi), zl = hz - 1.1 * Math.sin(psi), sy = Math.sin(s.yaw), cy = Math.cos(s.yaw);
    av.position.set(s.x + sy * zl, s.y + yl + G.wb * Math.sin(pit) * 0.95, s.z + cy * zl);
    // kaki: IK ke pedal
    var BY = G.bbY, BZ = G.bbZ, C = G.crank;
    var pL = [BY - C * Math.cos(th), BZ - C * Math.sin(th)], pR = [BY + C * Math.cos(th), BZ + C * Math.sin(th)];
    [[u.legL, u.kneeL, pL], [u.legR, u.kneeR, pR]].forEach(function (l) {
      var r = ik(hy - (l[2][0] + 0.06), (l[2][1] - 0.03) - hz, L1, L2);
      l[0].rotation.x = -(r[0] + r[1]) - psi; l[1].rotation.x = r[2];
    });
    // tangan: IK ke grip
    var gp = bu.grip || { y: 1.42, z: G.gripZ }, shy = hy + 0.72 * Math.cos(psi), shz = hz + 0.72 * Math.sin(psi);
    var ra = ik(shy - gp.y, gp.z - shz, A1, A2);
    [[u.armL, u.elbowL], [u.armR, u.elbowR]].forEach(function (a) { a[0].rotation.x = -(ra[0] - ra[1]) - psi; a[1].rotation.x = -ra[2]; });
  }

  window.Bike = { CATS: CATS, PARTS: PARTS, IDS: IDS, PAINT: PAINT, SLOT_PRICE: SLOT_PRICE, GEO: GEO, load: load, save: save, state: function () { return st; }, cur: cur, stats: stats, buy: buy, equip: equip, paint: paint, buySlot: buySlot, setActive: setActive, add: add, code: code, decode: decode, find: find, build: build, fp: fp, ride: ride };
})();
