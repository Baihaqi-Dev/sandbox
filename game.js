/* game.js — dunia 3D, avatar, kontrol, dan UI. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  if (!window.THREE || !window.Net) { document.body.textContent = 'Gagal memuat game. Cek internet lalu muat ulang.'; return; }
  var T = THREE, Net = window.Net, LIMIT = 95;
  var COLORS = ['#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16','#06b6d4'];

  var renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  var scene = new T.Scene();
  scene.background = new T.Color(0x8fd0ff);
  scene.fog = new T.Fog(0x8fd0ff, 60, 170);
  var camera = new T.PerspectiveCamera(60, 1, 0.5, 400);
  scene.add(new T.HemisphereLight(0xffffff, 0x4d7c3a, 0.85));
  var sun = new T.DirectionalLight(0xffffff, 0.6); sun.position.set(30, 50, 20); scene.add(sun);
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  /* ---- Dunia (deterministik, jadi sama di semua perangkat) ---- */
  function height(x, z) {
    var h = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.6 + Math.sin((x + z) * 0.031) * 2;
    var d = Math.min(Math.max(Math.abs(x) - 36, Math.abs(z) - 62), Math.abs(x) - 10); // desa & jalan datar
    var f = Math.min(1, Math.max(0, d / 18));
    return h * f;
  }
  var ground = new T.PlaneGeometry(220, 220, 110, 110);
  ground.rotateX(-Math.PI / 2);
  var pos = ground.attributes.position, cols = [], c = new T.Color();
  for (var i = 0; i < pos.count; i++) {
    var gx = pos.getX(i), gz = pos.getZ(i), gh = height(gx, gz);
    pos.setY(i, gh);
    c.setHSL(0.27 + Math.sin(gx * 0.2 + gz * 0.13) * 0.015, 0.5, 0.38 + gh * 0.018);
    cols.push(c.r, c.g, c.b);
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  ground.computeVertexNormals();
  scene.add(new T.Mesh(ground, new T.MeshLambertMaterial({ vertexColors: true })));

  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var trees = [];
  while (trees.length < 260) {
    var x = rnd() * 200 - 100, z = rnd() * 200 - 100;
    if (Math.abs(x) > 9 && (Math.abs(x) > 36 || Math.abs(z) > 60)) trees.push({ x: x, z: z, s: 0.7 + rnd() * 0.9 });
  }
  var dummy = new T.Object3D();
  function instanced(geo, color, y) {
    var m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: color, flatShading: true }), trees.length);
    trees.forEach(function (t, n) {
      dummy.position.set(t.x, height(t.x, t.z) + y * t.s, t.z);
      dummy.scale.setScalar(t.s); dummy.rotation.y = n; dummy.updateMatrix();
      m.setMatrixAt(n, dummy.matrix);
    });
    m.frustumCulled = false; scene.add(m);
  }
  instanced(new T.CylinderGeometry(0.28, 0.4, 2.4, 6), 0x7c4a24, 1.1);
  instanced(new T.ConeGeometry(1.8, 2.8, 7), 0x2f7d32, 3.2);
  instanced(new T.ConeGeometry(1.3, 2.2, 7), 0x43a047, 4.4);

  /* ---- Desa: jalan, jalan setapak, rumah, toko ---- */
  var solids = []; // kotak tabrakan {x, z, hw, hd, h}
  var unit = new T.BoxGeometry(1, 1, 1), mats = {};
  var roofGeo = new T.ConeGeometry(Math.SQRT1_2, 1, 4); roofGeo.rotateY(Math.PI / 4);
  function mat(c) { return mats[c] || (mats[c] = new T.MeshLambertMaterial({ color: c, flatShading: true })); }
  function part(geo, c, x, y, z, w, h, d) {
    var m = new T.Mesh(geo, mat(c)); m.position.set(x, y, z); m.scale.set(w, h, d); scene.add(m); return m;
  }
  function block(c, x, y, z, w, h, d) { return part(unit, c, x, y, z, w, h, d); }
  function solid(x, z, w, d, h) { solids.push({ x: x, z: z, hw: w / 2, hd: d / 2, h: h }); }

  // Jalan 2 jalur + trotoar + marka
  block(0x3f434a, 0, -0.04, 0, 9, 0.18, 220);
  [-5.2, 5.2].forEach(function (x) { block(0xb8b2a7, x, -0.02, 0, 1.4, 0.18, 220); });
  [-4.1, 4.1].forEach(function (x) { block(0xf1f5f9, x, 0.06, 0, 0.15, 0.02, 220); });
  for (var rz = -96; rz <= 96; rz += 6) block(0xfacc15, 0, 0.06, rz, 0.22, 0.02, 3);
  for (var zc = -3.6; zc <= 3.6; zc += 1.2) block(0xf8fafc, zc, 0.07, 16, 0.6, 0.02, 3); // zebra cross

  function sign(text, bg, x, y, z, ry) {
    var cv = document.createElement('canvas'); cv.width = 512; cv.height = 128;
    var g = cv.getContext('2d');
    g.fillStyle = bg; g.fillRect(0, 0, 512, 128);
    g.fillStyle = '#fff'; g.font = 'bold 60px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.fillText(text, 256, 66, 480);
    var m = new T.Mesh(new T.PlaneGeometry(5, 1.25), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) }));
    m.position.set(x, y, z); m.rotation.y = ry; scene.add(m);
  }
  // side: -1 kiri jalan, 1 kanan jalan. Pintu selalu menghadap jalan.
  function building(side, z, wall, roof, shop, awning) {
    var x = side * 17, w = 8, d = shop ? 9 : 7.5, h = shop ? 4.2 : 3.6, fx = x - side * w / 2;
    block(wall, x, h / 2, z, w, h, d); solid(x, z, w, d, h + 2);
    block(0x6b4423, fx - side * 0.05, 1.15, z, 0.14, 2.3, 1.4); // pintu
    [-2.4, 2.4].forEach(function (o) {
      block(0xffffff, fx - side * 0.04, 1.9, z + o, 0.1, 1.5, 1.7);
      block(0x7dd3fc, fx - side * 0.08, 1.9, z + o, 0.1, 1.2, 1.4);
    });
    if (shop) {
      block(roof, x, h + 0.2, z, w + 0.5, 0.4, d + 0.5);
      block(awning, fx - side * 0.7, 2.85, z, 1.4, 0.16, d);
      sign(shop, '#1e293b', fx - side * 0.09, 3.65, z, -side * Math.PI / 2);
    } else {
      part(roofGeo, roof, x, h + 1.3, z, w + 1.2, 2.6, d + 1.2);
      block(0x7f1d1d, x + 2, h + 1.5, z + 1.5, 0.7, 1.8, 0.7); // cerobong
      // pagar depan, dengan celah di jalan setapak
      for (var fz = -4.5; fz <= 4.5; fz += 0.9) if (Math.abs(fz) > 1.2) block(0xf5f5f4, side * 9, 0.45, z + fz, 0.14, 0.9, 0.3);
      [-2.85, 2.85].forEach(function (o) { block(0xf5f5f4, side * 9, 0.6, z + o, 0.08, 0.12, 3.3); solid(side * 9, z + o, 0.2, 3.4, 0.9); });
    }
    var from = 5.9, to = Math.abs(fx); // jalan setapak dari trotoar ke pintu
    block(0xc2a878, side * (from + to) / 2, 0.01, z, to - from, 0.1, 1.5);
  }
  building(-1, -46, 0xfde68a, 0xb91c1c);
  building(-1, -30, 0xbae6fd, 0x1d4ed8);
  building(-1, -12, 0xfef3c7, 0x334155, 'WARUNG BU SARI', 0xdc2626);
  building(-1, 6, 0xfbcfe8, 0x9a3412);
  building(-1, 24, 0xbbf7d0, 0x854d0e);
  building(-1, 42, 0xfed7aa, 0x7c2d12);
  building(1, -42, 0xe9d5ff, 0x6b21a8);
  building(1, -24, 0xf1f5f9, 0x334155, 'TOKO MAJU JAYA', 0x2563eb);
  building(1, -4, 0xfecaca, 0x991b1b);
  building(1, 24, 0xfef9c3, 0x334155, 'KEDAI KOPI', 0x15803d);
  building(1, 44, 0xccfbf1, 0x0f766e);

  // Jalan setapak belakang rumah + penghubung ke sawah
  [-27, 27].forEach(function (x) { block(0xc2a878, x, -0.01, 0, 1.6, 0.1, 108); });
  block(0xc2a878, 16.4, 0.01, 12, 21, 0.1, 1.6);
  block(0xc2a878, -16.4, 0.01, -21, 21, 0.1, 1.6);

  // Sawah
  [-34, -18, -2, 14, 30, 46].forEach(function (z) {
    block(0x8b6b3d, 32.4, -0.02, z, 7, 0.14, 13);
    for (var r = -2.4; r <= 2.4; r += 1.2) block(0xa3d147, 32.4 + r, 0.2, z, 0.4, 0.35, 12);
  });
  // Sumur dan lampu jalan
  part(new T.CylinderGeometry(1, 1, 1, 10), 0x9ca3af, 12, 0.5, 12 - 4, 1.2, 1, 1.2);
  part(roofGeo, 0x92400e, 12, 2.7, 8, 3, 1, 3);
  [-1, 1].forEach(function (o) { block(0x6b4423, 12 + o, 1.5, 8, 0.18, 2.2, 0.18); });
  solid(12, 8, 2.4, 2.4, 1.2);
  for (var lz = -52; lz <= 52; lz += 17) [-6.3, 6.3].forEach(function (x) {
    block(0x374151, x, 1.9, lz, 0.18, 3.8, 0.18); block(0xfef08a, x, 3.9, lz, 0.5, 0.35, 0.5); solid(x, lz, 0.2, 0.2, 4);
  });

  // Apakah titik (x,z) berada di dalam benda padat
  function hit(x, y, z, pad) {
    for (var n = 0; n < solids.length; n++) {
      var o = solids[n];
      if (y < o.h && Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad) return true;
    }
    return false;
  }

  /* ---- Avatar low-poly ala blok ---- */
  function box(w, h, d, color) {
    return new T.Mesh(new T.BoxGeometry(w, h, d), new T.MeshLambertMaterial({ color: color }));
  }
  function limb(parent, x, y, w, h, color) {
    var pivot = new T.Group(), m = box(w, h, w, color);
    pivot.position.set(x, y, 0); m.position.y = -h / 2; pivot.add(m); parent.add(pivot);
    return pivot;
  }
  function label(text) {
    var cv = document.createElement('canvas'); cv.width = 256; cv.height = 64;
    var g = cv.getContext('2d');
    g.font = 'bold 32px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
    g.lineWidth = 6; g.strokeStyle = '#000'; g.strokeText(text, 128, 32);
    g.fillStyle = '#fff'; g.fillText(text, 128, 32);
    var s = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), transparent: true }));
    s.scale.set(2.4, 0.6, 1); s.position.y = 3.1;
    return s;
  }
  function avatar(color, name) {
    var g = new T.Group(), skin = 0xf5c99b;
    var torso = box(0.9, 0.95, 0.46, color); torso.position.y = 1.45; g.add(torso);
    var head = box(0.58, 0.58, 0.58, skin); head.position.y = 2.22; g.add(head);
    [-0.13, 0.13].forEach(function (ex) { var e = box(0.08, 0.1, 0.02, 0x111111); e.position.set(ex, 2.27, 0.3); g.add(e); });
    var u = { phase: 0,
      armL: limb(g, -0.64, 1.9, 0.32, 0.92, color), armR: limb(g, 0.64, 1.9, 0.32, 0.92, color),
      legL: limb(g, -0.23, 0.98, 0.42, 0.98, 0x1f2937), legR: limb(g, 0.23, 0.98, 0.42, 0.98, 0x1f2937) };
    if (name) g.add(label(name));
    g.userData = u; scene.add(g);
    g.traverse(function (o) { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
    return g;
  }
  function drop(g) {
    clearTimeout(g.userData.bubbleTimer);
    scene.remove(g);
    g.traverse(function (o) {
      if (o.material) { if (o.material.map) o.material.map.dispose(); o.material.dispose(); }
      if (o.geometry && o.isMesh) o.geometry.dispose();
    });
  }
  // anim: 0 idle, 1 jalan, 2 lari, 3 lompat
  function animate(g, anim, dt, t) {
    var u = g.userData, a = 0, b = 0, arm;
    if (anim === 1 || anim === 2) {
      u.phase += dt * (anim === 2 ? 13 : 8);
      b = Math.sin(u.phase) * (anim === 2 ? 1.1 : 0.65); a = -b;
      u.legL.rotation.x = b; u.legR.rotation.x = -b;
      u.armL.rotation.x = a; u.armR.rotation.x = -a;
    } else {
      arm = anim === 3 ? -2.7 : Math.sin(t * 2) * 0.06;
      u.armL.rotation.x = u.armR.rotation.x = arm;
      u.legL.rotation.x = anim === 3 ? 0.5 : 0; u.legR.rotation.x = anim === 3 ? -0.35 : 0;
    }
  }

  /* ---- Bubble chat di atas kepala ---- */
  function removeBubble(g) {
    var b = g.userData.bubble;
    if (!b) return;
    clearTimeout(g.userData.bubbleTimer);
    g.remove(b); b.material.map.dispose(); b.material.dispose(); g.userData.bubble = null;
  }
  function bubble(g, text) {
    removeBubble(g);
    var cv = document.createElement('canvas'), c2 = cv.getContext('2d'), font = '28px sans-serif';
    cv.width = 512; c2.font = font;
    var lines = [''];
    Array.from(text).forEach(function (ch) { // bungkus per huruf, pindah di spasi bila bisa
      var last = lines.length - 1, t = lines[last] + ch;
      if (c2.measureText(t).width <= 440) { lines[last] = t; return; }
      var cut = t.lastIndexOf(' ');
      if (cut > 0) { lines[last] = t.slice(0, cut); lines.push(t.slice(cut + 1)); } else lines.push(ch);
    });
    if (lines.length > 4) { lines.length = 4; lines[3] += '…'; }
    var w = Math.max.apply(null, lines.map(function (l) { return c2.measureText(l).width; })) + 44;
    var h = lines.length * 36 + 24, x = (512 - w) / 2;
    cv.height = h + 18; c2 = cv.getContext('2d'); // ubah tinggi mereset konteks
    c2.fillStyle = '#fff';
    c2.beginPath();
    c2.moveTo(x + 18, 0); c2.arcTo(x + w, 0, x + w, h, 18); c2.arcTo(x + w, h, x, h, 18);
    c2.arcTo(x, h, x, 0, 18); c2.arcTo(x, 0, x + w, 0, 18); c2.fill();
    c2.beginPath(); c2.moveTo(242, h - 1); c2.lineTo(256, h + 17); c2.lineTo(270, h - 1); c2.fill();
    c2.fillStyle = '#111827'; c2.font = font; c2.textAlign = 'center'; c2.textBaseline = 'middle';
    lines.forEach(function (l, n) { c2.fillText(l, 256, 30 + n * 36); });
    var tex = new T.CanvasTexture(cv); tex.minFilter = T.LinearFilter;
    var s = new T.Sprite(new T.SpriteMaterial({ map: tex, transparent: true, depthWrite: false }));
    var sh = 4.6 * cv.height / 512;
    s.scale.set(4.6, sh, 1); s.position.y = 3.4 + sh / 2;
    g.add(s); g.userData.bubble = s;
    g.userData.bubbleTimer = setTimeout(function () { removeBubble(g); }, 6000);
  }

  /* ---- State ---- */
  var playing = false, me = null, others = new Map(), roster = [];
  var vy = 0, grounded = true, anim = 0, camYaw = 0, camPitch = 0.38;
  var input = { x: 0, y: 0 }, keys = {}, lastSend = 0, lastSent = '', lastForce = 0;
  var myColor = COLORS[Math.floor(Math.random() * COLORS.length)];

  /* ---- Kontrol (multi-touch lewat pointerId) ---- */
  var joy = $('joy'), knob = $('knob'), joyId = null, lookId = null, lx = 0, ly = 0;
  function moveJoy(e) {
    var r = joy.getBoundingClientRect(), R = r.width / 2 - 12;
    var dx = e.clientX - r.left - r.width / 2, dy = e.clientY - r.top - r.height / 2;
    var d = Math.hypot(dx, dy), k = d > R ? R / d : 1;
    dx *= k; dy *= k; input.x = dx / R; input.y = dy / R;
    knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
  }
  function resetJoy() { joyId = null; input.x = input.y = 0; knob.style.transform = ''; }
  joy.addEventListener('pointerdown', function (e) { joyId = e.pointerId; joy.setPointerCapture(joyId); moveJoy(e); });
  joy.addEventListener('pointermove', function (e) { if (e.pointerId === joyId) moveJoy(e); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    joy.addEventListener(n, function (e) { if (e.pointerId === joyId) resetJoy(); });
  });
  var view = $('view');
  view.addEventListener('pointerdown', function (e) { if (lookId === null) { lookId = e.pointerId; lx = e.clientX; ly = e.clientY; view.setPointerCapture(lookId); } });
  view.addEventListener('pointermove', function (e) {
    if (e.pointerId !== lookId || !playing) return;
    camYaw -= (e.clientX - lx) * 0.006;
    camPitch = Math.min(1.1, Math.max(-0.2, camPitch + (e.clientY - ly) * 0.004));
    lx = e.clientX; ly = e.clientY;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    view.addEventListener(n, function (e) { if (e.pointerId === lookId) lookId = null; });
  });
  function jump() { if (playing && grounded) { vy = 9.5; grounded = false; } }
  $('jump').addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    keys[e.code] = true; if (e.code === 'Space') jump();
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  addEventListener('blur', function () { keys = {}; resetJoy(); });

  /* ---- UI ---- */
  function show(which) {
    ['menu', 'settings', 'rooms', 'hud'].forEach(function (n) { $(n).classList.toggle('hidden', n !== which); });
  }
  function line(parent, text, color) {
    var d = document.createElement('div'); d.textContent = text; if (color) d.style.color = color;
    parent.appendChild(d); return d;
  }
  var toastTimer;
  function toast(msg) { $('toast').textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(function () { $('toast').textContent = ''; }, 3500); }
  function busy(b) { $('btnCreate').disabled = $('btnJoin').disabled = $('btnBack').disabled = b; }
  function enter(code) {
    playing = true;
    me = avatar(myColor);
    var a = Math.random() * Math.PI * 2;
    me.position.set(Math.cos(a) * 3, 0, Math.sin(a) * 3);
    vy = 0; grounded = true; camYaw = 0; lastSent = '';
    $('roomCode').textContent = 'Room: ' + code;
    $('log').textContent = '';
    $('chat').classList.add('hidden'); $('players').classList.add('hidden');
    $('btnChat').textContent = 'Chat';
    show('hud'); syncPlayers(roster); toast('Bagikan kode ' + code + ' ke temanmu');
  }
  function go(creating) {
    var name = $('name').value.trim().slice(0, 14) || 'Pemain';
    var code = $('code').value.trim().toUpperCase();
    if (!creating && code.length !== 6) { $('status').textContent = 'Kode room harus 6 karakter.'; return; }
    try { localStorage.setItem('sandboxName', name); } catch (e) {}
    busy(true); $('status').textContent = 'Menghubungkan...';
    var p;
    try { p = creating ? Net.create(name, myColor) : Net.join(code, name, myColor); }
    catch (e) { p = Promise.reject(e); }
    p.then(function (c) { $('status').textContent = ''; enter(c); })
     .catch(function (e) { $('status').textContent = e.message; })
     .then(function () { busy(false); });
  }
  $('btnMulti').onclick = function () {
    show('rooms');
    try { Net.startLobby(); } catch (e) { $('status').textContent = e.message; }
  };
  $('btnBack').onclick = function () { show('menu'); };
  $('btnCreate').onclick = function () { go(true); };
  $('btnJoin').onclick = function () { go(false); };
  $('btnLeave').onclick = function () {
    Net.leave(); playing = false; roster = [];
    others.forEach(function (o) { drop(o.g); }); others.clear();
    if (me) drop(me); me = null; resetJoy(); keys = {};
    show('rooms'); Net.startLobby();
  };
  $('btnChat').onclick = function () { $('chat').classList.toggle('hidden'); $('btnChat').textContent = 'Chat'; };
  $('btnPlayers').onclick = function () { $('players').classList.toggle('hidden'); };
  function addChat(name, text, color) {
    var log = $('log'), d = line(log, '', null), b = document.createElement('b');
    b.textContent = name + ': '; b.style.color = color; d.appendChild(b); d.appendChild(document.createTextNode(text));
    while (log.childNodes.length > 60) log.removeChild(log.firstChild);
    log.scrollTop = log.scrollHeight;
  }
  $('chatForm').onsubmit = function (e) {
    e.preventDefault();
    var text = $('chatInput').value.trim().slice(0, 120);
    if (!text) return;
    if (Net.send('chat', { text: text })) { addChat($('name').value.trim() || 'Pemain', text, myColor); bubble(me, text); $('chatInput').value = ''; }
    else toast('Belum tersambung, pesan tidak terkirim.');
  };
  try { $('name').value = localStorage.getItem('sandboxName') || ''; } catch (e) {}

  /* ---- Event jaringan ---- */
  function safeColor(c) { return COLORS.indexOf(c) >= 0 ? c : COLORS[0]; }
  function syncPlayers(list) {
    roster = list;
    if (!playing) return;
    var el = $('players'); el.textContent = '';
    line(el, 'Pemain (' + list.length + '/16)');
    var seen = {};
    list.forEach(function (p, n) {
      seen[p.id] = true;
      line(el, p.name + (p.id === Net.id ? ' (kamu)' : '') + (n === 0 ? ' - host' : ''), safeColor(p.color));
      if (p.id !== Net.id && !others.has(p.id)) {
        var g = avatar(safeColor(p.color), p.name); g.visible = false;
        others.set(p.id, { g: g, target: new T.Vector3(), ry: 0, anim: 0, name: p.name, color: safeColor(p.color) });
        lastForce = 0; lastSent = ''; // kirim posisi kita ke pemain baru
      }
    });
    others.forEach(function (o, id) { if (!seen[id]) { drop(o.g); others.delete(id); toast(o.name + ' keluar'); } });
  }
  Net.on.players = syncPlayers;
  Net.on.status = toast;
  Net.on.state = function (s) {
    var o = others.get(s.id);
    if (!o || ![s.x, s.y, s.z, s.r].every(Number.isFinite)) return;
    o.target.set(s.x, s.y, s.z); o.ry = s.r; o.anim = s.a | 0;
    if (!o.g.visible) { o.g.position.copy(o.target); o.g.visible = true; }
  };
  Net.on.chat = function (m) {
    var o = others.get(m.id);
    if (!o) return;
    var text = String(m.text || '').slice(0, 120);
    addChat(o.name, text, o.color); bubble(o.g, text);
    if ($('chat').classList.contains('hidden')) $('btnChat').textContent = 'Chat •';
  };
  Net.on.rooms = function (list) {
    var el = $('roomList'); el.textContent = '';
    if (!list.length) line(el, 'Belum ada room.');
    list.forEach(function (r) {
      var b = document.createElement('button'); b.className = 'btn alt';
      b.textContent = r.code + ' · ' + String(r.name).slice(0, 14) + ' · ' + (r.count | 0) + '/16';
      b.onclick = function () { if (!$('btnJoin').disabled) { $('code').value = r.code; go(false); } };
      el.appendChild(b);
    });
  };

  /* ---- Grafik: Low / Medium / High ---- */
  var QUALITY = {
    low:    { ratio: 1,   shadow: 0,    sky: false, flare: false, plants: 0,    fog: 130, info: 'Paling ringan: tanpa bayangan dan efek.' },
    medium: { ratio: 1.5, shadow: 1024, sky: true,  flare: false, plants: 350,  fog: 170, info: 'Bayangan, langit gradasi, matahari, awan, rumput.' },
    high:   { ratio: 2,   shadow: 2048, sky: true,  flare: true,  plants: 1400, fog: 230, info: 'Bayangan halus, sunflare, rumput dan bunga lebat. Untuk HP kencang.' }
  };
  var quality = 'medium', gfx;
  var sunView = new T.Vector3(0.35, 0.25, 0.9).normalize(); // arah matahari di langit

  // Bayangan: semua mesh di dunia
  scene.traverse(function (o) { if (o.isMesh) o.castShadow = o.receiveShadow = true; });
  scene.add(sun.target);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  var sc = sun.shadow.camera;
  sc.left = sc.bottom = -32; sc.right = sc.top = 32; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;

  // Langit gradasi, matahari, awan (mengikuti kamera)
  var sky = new T.Group(); scene.add(sky);
  var dome = new T.SphereGeometry(330, 24, 16), dp = dome.attributes.position, dc = [];
  var top = new T.Color(0x3b82d6), low = new T.Color(0xcfeaff), mix = new T.Color();
  for (var v = 0; v < dp.count; v++) {
    mix.copy(low).lerp(top, Math.min(1, Math.max(0, dp.getY(v) / 190)));
    dc.push(mix.r, mix.g, mix.b);
  }
  dome.setAttribute('color', new T.Float32BufferAttribute(dc, 3));
  sky.add(new T.Mesh(dome, new T.MeshBasicMaterial({ vertexColors: true, side: T.BackSide, fog: false })));
  var disc = new T.Mesh(new T.SphereGeometry(11, 16, 12), new T.MeshBasicMaterial({ color: 0xfff3b0, fog: false }));
  disc.position.copy(sunView).multiplyScalar(300); sky.add(disc);
  var puff = new T.SphereGeometry(1, 7, 5), cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.9 });
  for (var k = 0; k < 12; k++) {
    var ang = k * 0.55 + 0.9, cy = 55 + (k % 4) * 18;
    for (var j = 0; j < 4; j++) {
      var cl = new T.Mesh(puff, cloudMat);
      cl.position.set(Math.sin(ang) * 240 + (j - 1.5) * 11, cy + (j % 2) * 4, Math.cos(ang) * 240);
      cl.scale.set(13, 6 + (j % 2) * 3, 9); sky.add(cl);
    }
  }

  // Rumput dan bunga (di luar jalan, rumah, dan sawah)
  function plants(geo, color, count, y) {
    var m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: color, flatShading: true }), count), n = 0;
    while (n < count) {
      var px = rnd() * 130 - 65, pz = rnd() * 160 - 80, ax = Math.abs(px);
      if (!((ax > 9.4 && ax < 12.4) || ax > 37 || Math.abs(pz) > 63)) continue;
      dummy.position.set(px, height(px, pz) + y, pz); dummy.scale.setScalar(0.7 + rnd() * 0.8);
      dummy.rotation.y = rnd() * 6; dummy.updateMatrix(); m.setMatrixAt(n++, dummy.matrix);
    }
    m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
    return m;
  }
  var grass = plants(new T.ConeGeometry(0.18, 0.5, 4), 0x4d9a32, 1400, 0.2);
  var flowers = [0xf472b6, 0xfacc15, 0xffffff].map(function (col) { return plants(new T.SphereGeometry(0.13, 5, 4), col, 120, 0.25); });

  function applyQuality(name) {
    quality = QUALITY[name] ? name : 'medium'; gfx = QUALITY[quality];
    renderer.setPixelRatio(Math.min(devicePixelRatio, gfx.ratio)); resize();
    renderer.shadowMap.enabled = sun.castShadow = gfx.shadow > 0;
    if (gfx.shadow) sun.shadow.mapSize.set(gfx.shadow, gfx.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; });
    sky.visible = gfx.sky;
    sun.color.set(gfx.sky ? 0xfff0d0 : 0xffffff); sun.intensity = gfx.sky ? 0.75 : 0.6;
    scene.fog.far = gfx.fog; scene.fog.color.set(gfx.sky ? 0xcfeaff : 0x8fd0ff);
    grass.count = gfx.plants; grass.visible = gfx.plants > 0;
    flowers.forEach(function (f) { f.visible = gfx.plants > 0; f.count = quality === 'high' ? 120 : 35; });
    if (!gfx.flare) $('flare').style.opacity = 0;
    Array.prototype.forEach.call($('quality').children, function (b) { b.classList.toggle('active', b.getAttribute('data-q') === quality); });
    $('qualityInfo').textContent = gfx.info;
    try { localStorage.setItem('sandboxQuality', quality); } catch (e) {}
  }
  var saved = null;
  try { saved = localStorage.getItem('sandboxQuality'); } catch (e) {}
  applyQuality(saved);
  Array.prototype.forEach.call($('quality').children, function (b) { b.onclick = function () { applyQuality(b.getAttribute('data-q')); }; });
  $('btnSettings').onclick = function () { show('settings'); };
  $('btnSettingsBack').onclick = function () { show('menu'); };

  var flarePos = new T.Vector3(), forward = new T.Vector3();
  function effects() {
    var focus = me ? me.position : sun.target.position;
    sun.target.position.copy(focus);
    sun.position.set(focus.x + 22, focus.y + 40, focus.z + 55);
    sky.position.copy(camera.position);
    if (!gfx.flare) return;
    camera.updateMatrixWorld();
    camera.getWorldDirection(forward);
    var el = $('flare'), seen = forward.dot(sunView) > 0.3;
    flarePos.copy(sunView).multiplyScalar(300).add(camera.position).project(camera);
    seen = seen && Math.abs(flarePos.x) < 1.1 && Math.abs(flarePos.y) < 1.1;
    for (var d = 2; seen && d < 80; d += 1.5) { // tertutup bangunan?
      if (hit(camera.position.x + sunView.x * d, camera.position.y + sunView.y * d, camera.position.z + sunView.z * d, 0)) seen = false;
    }
    el.style.opacity = seen ? 1 : 0;
    if (!seen) return;
    var sx = (flarePos.x + 1) / 2 * innerWidth, sy = (1 - flarePos.y) / 2 * innerHeight;
    [0, 0.6, 1.25, 1.7].forEach(function (f, n) { // pantulan lensa menuju tengah layar
      el.children[n].style.transform = 'translate(' + (sx + (innerWidth / 2 - sx) * f) + 'px,' + (sy + (innerHeight / 2 - sy) * f) + 'px)';
    });
  }

  /* ---- Loop ---- */
  var clock = new T.Clock(), want = new T.Vector3();
  function turn(from, to, k) { return from + Math.atan2(Math.sin(to - from), Math.cos(to - from)) * k; }
  function update(dt, t) {
    var ix = input.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    var iy = input.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
    var mag = Math.min(1, Math.hypot(ix, iy)), p = me.position;
    anim = 0;
    if (mag > 0.12) {
      var run = mag > 0.8, speed = run ? 9 : 4.5;
      var dir = camYaw + Math.atan2(-ix, -iy); // atas = menjauhi kamera
      var nx = p.x + Math.sin(dir) * speed * dt, nz = p.z + Math.cos(dir) * speed * dt;
      for (var n = 0; n < trees.length; n++) { // tabrakan batang pohon
        var tr = trees[n], dx = nx - tr.x, dz = nz - tr.z, min = 0.4 * tr.s + 0.4, d = Math.hypot(dx, dz);
        if (d < min && d > 0.001) { nx = tr.x + dx / d * min; nz = tr.z + dz / d * min; }
      }
      nx = Math.max(-LIMIT, Math.min(LIMIT, nx)); nz = Math.max(-LIMIT, Math.min(LIMIT, nz));
      var stuck = hit(p.x, p.y, p.z, 0.4); // mis. mendarat di atas pagar: biarkan keluar
      if (stuck || !hit(nx, p.y, p.z, 0.4)) p.x = nx;
      if (stuck || !hit(p.x, p.y, nz, 0.4)) p.z = nz;
      me.rotation.y = turn(me.rotation.y, dir, Math.min(1, dt * 14));
      anim = run ? 2 : 1;
    }
    var floor = height(p.x, p.z);
    vy -= 24 * dt; p.y += vy * dt;
    if (p.y <= floor || (grounded && vy <= 0 && p.y - floor < 0.4)) { p.y = floor; vy = 0; grounded = true; }
    else grounded = false;
    if (!grounded) anim = 3;
    animate(me, anim, dt, t);

    others.forEach(function (o) {
      var k = Math.min(1, dt * 12);
      o.g.position.lerp(o.target, k); o.g.rotation.y = turn(o.g.rotation.y, o.ry, k);
      animate(o.g, o.anim, dt, t);
    });

    // Kirim hanya saat berubah (maks 10x/detik) + keepalive tiap 2 detik, agar hemat kuota.
    var now = performance.now();
    if (now - lastSend >= 100) {
      var s = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), r: +me.rotation.y.toFixed(2), a: anim };
      var key = JSON.stringify(s);
      if ((key !== lastSent || now - lastForce > 2000) && Net.send('state', s)) { lastSent = key; lastForce = now; }
      lastSend = now;
    }

    var dist = 9;
    for (var q = 1; q <= 9; q += 0.5) {
      var qh = Math.cos(camPitch) * q;
      if (hit(p.x - Math.sin(camYaw) * qh, p.y + 2 + Math.sin(camPitch) * q, p.z - Math.cos(camYaw) * qh, 0.3)) { dist = Math.max(1.5, q - 0.5); break; }
    }
    var h = Math.cos(camPitch) * dist;
    want.set(p.x - Math.sin(camYaw) * h, p.y + 2 + Math.sin(camPitch) * dist, p.z - Math.cos(camYaw) * h);
    want.y = Math.max(want.y, height(want.x, want.z) + 1);
    camera.position.copy(want);
    camera.lookAt(p.x, p.y + 2, p.z);
  }
  renderer.setAnimationLoop(function () {
    var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (playing) update(dt, t);
    else { camera.position.set(Math.sin(t * 0.08) * 26, 12, Math.cos(t * 0.08) * 26); camera.lookAt(0, 2, 0); }
    effects();
    renderer.render(scene, camera);
  });
})();
