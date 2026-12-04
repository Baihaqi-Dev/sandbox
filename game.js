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
  var camera = new T.PerspectiveCamera(60, 1, 0.1, 400);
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
    var f = Math.min(1, Math.max(0, (Math.hypot(x, z) - 8) / 18)); // area spawn datar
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
    if (Math.hypot(x, z) > 9) trees.push({ x: x, z: z, s: 0.7 + rnd() * 0.9 });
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
    return g;
  }
  function drop(g) {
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
    camPitch = Math.min(1.1, Math.max(0.08, camPitch + (e.clientY - ly) * 0.004));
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
    ['menu', 'rooms', 'hud'].forEach(function (n) { $(n).classList.toggle('hidden', n !== which); });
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
    me.position.set(Math.cos(a) * 4, 0, Math.sin(a) * 4);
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
    if (Net.send('chat', { text: text })) { addChat($('name').value.trim() || 'Pemain', text, myColor); $('chatInput').value = ''; }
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
    addChat(o.name, String(m.text || '').slice(0, 120), o.color);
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
      p.x = Math.max(-LIMIT, Math.min(LIMIT, nx)); p.z = Math.max(-LIMIT, Math.min(LIMIT, nz));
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

    var h = Math.cos(camPitch) * 9;
    want.set(p.x - Math.sin(camYaw) * h, p.y + 2 + Math.sin(camPitch) * 9, p.z - Math.cos(camYaw) * h);
    want.y = Math.max(want.y, height(want.x, want.z) + 1);
    camera.position.copy(want);
    camera.lookAt(p.x, p.y + 2, p.z);
  }
  renderer.setAnimationLoop(function () {
    var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (playing) update(dt, t);
    else { camera.position.set(Math.sin(t * 0.08) * 26, 12, Math.cos(t * 0.08) * 26); camera.lookAt(0, 2, 0); }
    renderer.render(scene, camera);
  });
})();
