/* game.js — dunia 3D, avatar, kontrol, dan alur permainan (splash > akun > menu > lobi > misi). */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  if (!window.THREE || !window.Net || !window.Models || !window.Voice || !window.Bike || !window.Garage || !window.City || !window.Story || !window.Account) { document.body.textContent = 'Gagal memuat game. Cek internet lalu muat ulang.'; return; }
  var T = THREE, Net = window.Net, Models = window.Models, LIMIT = 295;
  var COLORS = ['#ef4444','#f59e0b','#10b981','#3b82f6','#8b5cf6','#ec4899','#14b8a6','#f97316','#84cc16','#06b6d4'];

  var renderer = new T.WebGLRenderer({ canvas: $('view'), antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  var scene = new T.Scene();
  scene.background = new T.Color(0x8fd0ff);
  scene.fog = new T.Fog(0x8fd0ff, 60, 170);
  var camera = new T.PerspectiveCamera(60, 1, 0.5, 1000);
  var hemi = new T.HemisphereLight(0xe3f2ff, 0x5a7d3c, 0.85); scene.add(hemi);
  var torch = new T.PointLight(0xffd9a0, 0, 9, 2); scene.add(torch); // cahaya pantul kecil di sekitar pemain
  var fwdV = new T.Vector3();
  var beamLight = new T.SpotLight(0xfff1cf, 0, 55, 0.42, 0.55, 1.2); scene.add(beamLight); scene.add(beamLight.target); // senter first person
  var sun = new T.DirectionalLight(0xffffff, 0.6); sun.position.set(30, 50, 20); scene.add(sun);
  function resize() {
    renderer.setSize(innerWidth, innerHeight, false);
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
  }
  addEventListener('resize', resize); resize();

  /* ---- Dunia (deterministik, jadi sama di semua perangkat) ---- */
  function height(x, z) {
    var h = Math.sin(x * 0.07) * Math.cos(z * 0.06) * 2.6 + Math.sin((x + z) * 0.031) * 2;
    var d = Math.max(Math.abs(x), Math.abs(z)) - City.RECT; // kota & desa datar
    var f = Math.min(1, Math.max(0, d / 18));
    return h * f;
  }
  var ground = new T.PlaneGeometry(720, 720, 220, 220);
  ground.rotateX(-Math.PI / 2);
  var pos = ground.attributes.position, cols = [], c = new T.Color();
  for (var i = 0; i < pos.count; i++) {
    var gx = pos.getX(i), gz = pos.getZ(i), gh = height(gx, gz);
    pos.setY(i, gh);
    c.setHSL(0.26 + Math.sin(gx * 0.2 + gz * 0.13) * 0.018, 0.5, 0.42 + gh * 0.016 + Math.sin(gx * 0.55) * Math.cos(gz * 0.47) * 0.025);
    cols.push(c.r, c.g, c.b);
  }
  ground.setAttribute('color', new T.Float32BufferAttribute(cols, 3));
  ground.computeVertexNormals();
  var groundMat = Models.material(0xffffff, 'grass', { vertexColors: true });
  groundMat.map.repeat.set(230, 230);
  scene.add(new T.Mesh(ground, groundMat));

  var seed = 7;
  function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
  var trees = [];
  while (trees.length < 1100) {
    var x = rnd() * 700 - 350, z = rnd() * 700 - 350;
    if (Math.max(Math.abs(x), Math.abs(z)) > 214) trees.push({ x: x, z: z, s: 0.7 + rnd() * 0.9 });
  }
  var dummy = new T.Object3D();
  var treeChunks = Models.plantTrees(scene, trees, height);

  /* ---- Desa (model ada di models.js) ---- */
  var solids = []; // kotak tabrakan {x, z, hw, hd, h}
  var addSolid = function (x, z, w, d, h) { solids.push({ x: x, z: z, hw: w / 2, hd: d / 2, h: h }); };
  Models.village(scene, addSolid);
  var city = City.build(T, scene, addSolid);

  // Apakah titik (x,z) berada di dalam benda padat
  function hit(x, y, z, pad) {
    for (var n = 0; n < solids.length; n++) {
      var o = solids[n];
      if (y < o.h && Math.abs(x - o.x) < o.hw + pad && Math.abs(z - o.z) < o.hd + pad) return true;
    }
    return false;
  }

  /* ---- Karakter ---- */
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
    var g = Models.human(color, Math.max(0, COLORS.indexOf(color))); // tampilan sama di semua HP
    if (name) g.add(label(name));
    scene.add(g);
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
  var animate = Models.animate;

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
    if (rdNow) yawOff = Math.max(-2.6, Math.min(2.6, yawOff - (e.clientX - lx) * 0.006)); else camYaw -= (e.clientX - lx) * 0.006;
    camPitch = Math.min(1.2, Math.max(-1.2, camPitch + (e.clientY - ly) * 0.004));
    lx = e.clientX; ly = e.clientY;
  });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) {
    view.addEventListener(n, function (e) { if (e.pointerId === lookId) lookId = null; });
  });
  var camAtt = [], liftY = null, dangerV = 0, EYE = 2.2;
  var tpv = false, heading = 0, yawOff = 0, rdNow = false, ctl = { l: 0, r: 0, gas: 0, rev: 0, brake: 0 };
  var runHeld = false;
  function setRun(v) { runHeld = v; $('btnRun').classList.toggle('on', v); }
  $('btnRun').addEventListener('pointerdown', function (e) { e.preventDefault(); $('btnRun').setPointerCapture(e.pointerId); setRun(true); });
  ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { $('btnRun').addEventListener(n, function () { setRun(false); }); });
  function fullscreen() {
    var d = document, el = d.documentElement;
    try {
      if (d.fullscreenElement || d.webkitFullscreenElement) { (d.exitFullscreen || d.webkitExitFullscreen).call(d); return; }
      var p = (el.requestFullscreen || el.webkitRequestFullscreen).call(el);
      var lock = function () { try { screen.orientation.lock('landscape').catch(function () {}); } catch (e) {} };
      if (p && p.then) p.then(lock).catch(function () {}); else lock();
    } catch (e) {}
  }
  function autoFs() { var d = document; if (!d.fullscreenElement && !d.webkitFullscreenElement) fullscreen(); }
  $('btnFs').onclick = fullscreen;
  var fsTry = 0;
  function firstFs() { // layar penuh otomatis pada sentuhan/klik pertama (browser mewajibkan gestur pengguna)
    var d = document;
    if (d.fullscreenElement || d.webkitFullscreenElement || ++fsTry > 8) { ['click', 'touchend', 'keydown'].forEach(function (n) { d.removeEventListener(n, firstFs, true); }); return; }
    autoFs();
  }
  ['click', 'touchend', 'keydown'].forEach(function (n) { document.addEventListener(n, firstFs, true); });
  function holdBtn(id, key) {
    var b = $(id);
    b.addEventListener('pointerdown', function (e) { e.preventDefault(); b.setPointerCapture(e.pointerId); ctl[key] = 1; b.classList.add('on'); });
    ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(function (n) { b.addEventListener(n, function () { ctl[key] = 0; b.classList.remove('on'); }); });
  }
  holdBtn('rLeft', 'l'); holdBtn('rRight', 'r'); holdBtn('rGas', 'gas'); holdBtn('rRev', 'rev'); holdBtn('rBrake', 'brake');
  var standTimer = 0, wheelOn = false, standBtn = $('rStand');
  function wheelStart() { if (playing && mode === 'match' && story.setWheelie(true)) { wheelOn = true; standBtn.classList.add('on'); } }
  function wheelEnd() { if (wheelOn) { story.setWheelie(false); wheelOn = false; standBtn.classList.remove('on'); } }
  standBtn.addEventListener('pointerdown', function (e) { e.preventDefault(); try { standBtn.setPointerCapture(e.pointerId); } catch (x) {} clearTimeout(standTimer); standTimer = setTimeout(wheelStart, 280); });
  standBtn.addEventListener('pointerup', function () { clearTimeout(standTimer); wheelEnd(); });
  ['pointercancel', 'lostpointercapture'].forEach(function (n) { standBtn.addEventListener(n, function () { clearTimeout(standTimer); wheelEnd(); }); });
  function toggleRide() { if (playing && mode === 'match' && me) { var was = story.riding(); story.toggleRide(me.position, me.rotation.y); if (was) yawOff = 0; } }
  $('rExit').addEventListener('pointerdown', function (e) { e.preventDefault(); toggleRide(); });
  $('btnMount').addEventListener('pointerdown', function (e) { e.preventDefault(); toggleRide(); });
  function camToggle() { tpv = !tpv; camPitch = tpv ? 0.3 : 0.05; $('btnCam').textContent = tpv ? 'Kamera: TP' : 'Kamera: FP'; }
  $('btnCam').addEventListener('click', camToggle);
  addEventListener('keyup', function (e) { if (e.code === 'KeyX') wheelEnd(); });
  addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    if (e.code === 'KeyV') camToggle();
    else if (playing && mode === 'match') {
      if (e.code === 'KeyF') toggleRide(); else if (e.code === 'KeyX' && !e.repeat) wheelStart();
    }
  });
  function jump() { if (playing && grounded && !frozen() && !(mode === 'match' && story.riding())) { vy = 9.5; grounded = false; } }
  $('jump').addEventListener('pointerdown', function (e) { e.preventDefault(); jump(); });
  addEventListener('keydown', function (e) {
    if (e.target.tagName === 'INPUT') return;
    keys[e.code] = true; if (e.code === 'Space') jump();
  });
  addEventListener('keyup', function (e) { keys[e.code] = false; });
  addEventListener('blur', function () { keys = {}; resetJoy(); });

  /* ---- UI ---- */
  var SCREENS = ['splash', 'auth', 'menu', 'garage', 'settings', 'credit', 'hud'];
  function show(which) {
    SCREENS.forEach(function (n) { $(n).classList.toggle('hidden', n !== which); });
    $('endScreen').classList.add('hidden');
  }
  function line(parent, text, color) {
    var d = document.createElement('div'); d.textContent = text; if (color) d.style.color = color;
    parent.appendChild(d); return d;
  }
  var toastTimer;
  function toast(msg) { $('toast').textContent = msg; clearTimeout(toastTimer); toastTimer = setTimeout(function () { $('toast').textContent = ''; }, 3500); }
  var night = false;
  function mood(on) { // suasana malam untuk menu dan misi
    night = on; applyQuality(quality);
    if (!on) { scene.background.set(0x8fd0ff); hemi.intensity = 0.85; hemiBase = 0.85; scene.fog.near = 60; torch.intensity = 0; beamLight.intensity = 0; moon.visible = stars.visible = dust.visible = false; $('vig').classList.remove('on'); $('grain').classList.remove('on'); }
    else $('grain').classList.toggle('on', mode === 'match');
  }
  var LOOK = { bg: 0x0a0f1c, near: 8, far: 70, hemi: 0.28, sun: 0.2 }, flickerOn = false, hemiBase = 0.28;
  function nightLook() {
    scene.background.set(LOOK.bg); scene.fog.color.set(LOOK.bg); scene.fog.near = LOOK.near; scene.fog.far = Math.min(gfx.fog, LOOK.far);
    sky.visible = false; sun.intensity = LOOK.sun; hemiBase = LOOK.hemi; hemi.intensity = LOOK.hemi; $('flare').style.opacity = 0;
    torch.intensity = 0.35; beamLight.intensity = 2.6; moon.visible = true; stars.visible = true; dust.visible = true; $('vig').classList.add('on');
    moonMat.color.setHex(LOOK.moon || 0xdfe8ff);
  }
  var CREDITS = [
    ['Game', 'BMX SIM'],
    ['Ide & Arahan', 'Pemilik proyek (edit nama di CREDITS pada game.js)'],
    ['Konsep, Kode, Model 3D, Suara', 'Dibuat bersama Claude (Anthropic)'],
    ['Teknologi', 'Three.js · Supabase Realtime · GitHub Pages'],
    ['Terima kasih', 'Sudah berani masuk ke Desa Kelam.']
  ];
  CREDITS.forEach(function (c) {
    var b = document.createElement('b'); b.textContent = c[0]; $('creditList').appendChild(b);
    $('creditList').appendChild(document.createTextNode(c[1]));
  });

  /* ---- Alur: splash > akun > menu > lobi > misi ---- */
  var hiddenMe = false, mode = 'none', myName = 'Pemain', story, hudInfo = '';
  function setInfo(t) { if (t !== hudInfo) { hudInfo = t; $('jobInfo').textContent = t; $('jobInfo').style.display = t ? '' : 'none'; } }
  var frozen = function () { return mode === 'match' && story.frozen(); };
  function clearWorld() {
    ghosts = {};
    Voice.reset();
    playing = false; roster = [];
    others.forEach(function (o) { drop(o.g); }); others.clear();
    if (me) drop(me); me = null; resetJoy(); keys = {}; setInfo('');
    ctl.l = ctl.r = ctl.gas = ctl.rev = ctl.brake = 0; rdNow = false; document.body.classList.remove('riding'); camera.up.set(0, 1, 0); $('btnMount').style.display = 'none'; mountShown = false;
  }
  var garage, menuBg = true;
  function bgGarage(on) { menuBg = on; garage.show(on); if (on) { scene.background.set(0x2a2622); scene.fog.near = 30; scene.fog.far = 80; } }
  function enterWorld(kind) {
    var keepRoster = roster;
    clearWorld(); roster = keepRoster;
    mode = 'match'; playing = true; bgGarage(false); mood(false);
    me = avatar(myColor);
    vy = 0; grounded = true; camYaw = 0; lastSent = ''; lastForce = 0; anim = 0; ghosts = {};
    $('log').textContent = '';
    $('chat').classList.add('hidden'); $('players').classList.add('hidden'); $('btnChat').textContent = 'Chat';
    show('hud'); $('grain').classList.remove('on');
    $('roomCode').textContent = kind === 'solo' ? 'Main sendiri' : 'Server publik ' + pubN;
    story.begin({ kind: kind });
    syncPlayers(roster);
  }
  var pubN = 1;
  function openSolo() {
    autoFs(); story.unlockAudio(); toast('Menyiapkan balapan...');
    Net.open('SOLO' + Math.random().toString(36).slice(2, 8), myName, myColor)
      .catch(function () { roster = [{ id: Net.id, name: myName, color: myColor, joined: 0 }]; })
      .then(function () { enterWorld('solo'); });
  }
  function openOnline() {
    autoFs(); story.unlockAudio(); $('welcome').textContent = 'Menghubungkan ke server publik...'; $('btnMulti').disabled = true;
    function attempt() {
      return Net.open('PUBLIK' + pubN, myName, myColor).catch(function (e) {
        if (/penuh/i.test(e.message) && pubN < 8) { pubN++; return attempt(); }
        throw e;
      });
    }
    attempt().then(function () { Voice.reset(); enterWorld('online'); })
      .catch(function (e) { $('welcome').textContent = 'Gagal masuk server: ' + e.message; })
      .then(function () { $('btnMulti').disabled = false; });
  }
  function toMenu() {
    story.finish(); Net.leave(); clearWorld(); mode = 'none'; pubN = 1;
    mood(false); bgGarage(true); show('menu'); welcomeText();
  }
  function welcomeText() {
    var u = Account.user, c = window.Bike ? Bike.state().coins : 0;
    $('welcome').textContent = !u ? '' : 'Halo, ' + u.name + ' · 🪙 ' + c + (u.guest ? ' · mode tamu' : '');
  }
  $('btnStartGame').onclick = function () { openSolo(); };
  $('btnMulti').onclick = openOnline;
  $('btnGarage').onclick = function () { garage.refresh(); show('garage'); };
  $('btnLeave').onclick = toMenu;
  $('btnEndLobby').onclick = toMenu;
  $('btnCredit').onclick = function () { show('credit'); };
  $('btnCreditBack').onclick = function () { show('menu'); };
  $('btnLogout').onclick = function () { Account.logout(); show('auth'); Account.start(onLogin); };
  function onLogin(u) { myName = u.name; Bike.load(u.name); garage.refresh(); bgGarage(true); welcomeText(); show('menu'); }

  $('btnChat').onclick = function () { $('chat').classList.toggle('hidden'); $('btnChat').textContent = 'Chat'; };
  $('btnPlayers').onclick = function () { syncPlayers(roster); $('players').classList.toggle('hidden'); };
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
    if (Net.send('chat', { text: text })) { addChat(myName, text, myColor); bubble(me, text); $('chatInput').value = ''; }
    else toast('Belum tersambung, pesan tidak terkirim.');
  };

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
      line(el, p.name + (p.id === Net.id ? ' (kamu)' : '') + (mode === 'match' && story.isOut(p.id) ? ' ✖' : ''), safeColor(p.color));
      if (p.id !== Net.id && !others.has(p.id)) {
        var g = avatar(safeColor(p.color), p.name); g.visible = false;
        others.set(p.id, { g: g, target: new T.Vector3(), ry: 0, anim: 0, name: p.name, color: safeColor(p.color) });
        lastForce = 0; lastSent = ''; // kirim posisi kita ke pemain baru
      }
    });
    others.forEach(function (o, id) { if (!seen[id]) { drop(o.g); others.delete(id); toast(o.name + ' keluar'); } });
    Voice.sync(list);
  }
  // Daftar pemain = presence Supabase + pemain yang terdeteksi lewat pesan "state" (cadangan bila presence terlambat)
  var presence = [], ghosts = {};
  function merged() {
    var ids = {}, out = presence.slice(), t = performance.now();
    presence.forEach(function (p) { ids[p.id] = 1; });
    Object.keys(ghosts).forEach(function (id) {
      var gh = ghosts[id];
      if (ids[id] || t - gh.seen > 9000) { delete ghosts[id]; return; }
      out.push(gh.p);
    });
    return out.sort(function (a, b) { return a.joined - b.joined || (a.id < b.id ? -1 : 1); });
  }
  Net.on.players = function (list) { presence = list; syncPlayers(merged()); };
  Net.on.status = toast;
  Net.on.state = function (s) {
    if (s.n && s.id !== Net.id && playing) {
      var known = !!ghosts[s.id];
      ghosts[s.id] = { seen: performance.now(), p: { id: s.id, name: String(s.n).slice(0, 14), color: safeColor(s.c), joined: +s.j || 0 } };
      if (!known && !others.has(s.id)) syncPlayers(merged());
    }
    var o = others.get(s.id);
    if (!o || ![s.x, s.y, s.z, s.r].every(Number.isFinite)) return;
    o.target.set(s.x, s.y, s.z); o.ry = s.r; o.anim = s.a | 0;
    if (!o.seen) { o.seen = true; o.g.position.copy(o.target); }
    o.g.visible = !(mode === 'match' && story.isOut(s.id));
  };
  Net.on.chat = function (m) {
    var o = others.get(m.id);
    if (!o) return;
    var text = String(m.text || '').slice(0, 120);
    addChat(o.name, text, o.color); bubble(o.g, text);
    if ($('chat').classList.contains('hidden')) $('btnChat').textContent = 'Chat •';
  };
  Net.on.game = function (m) {
    if (!m || typeof m.t !== 'string') return;
    if (mode === 'match') story.receive(m.id, m);
  };
  var api = {
    T: T, scene: scene, id: Net.id,
    roster: function () { return roster; }, me: function () { return me; }, others: function () { return others; },
    send: function (data) { Net.send('game', data); },
    toast: toast, mood: mood, height: height, running: function () { return anim === 2; },
    look: function (c) { LOOK = c; if (night) nightLook(); },
    flicker: function (b) { flickerOn = !!b; },
    hideMe: function (b) { hiddenMe = !!b; },
    yaw: function () { return camYaw; }, toMenu: toMenu, avatar: avatar, drop: drop, animate: animate, myName: function () { return myName; },
    setVisible: function (id, v) { var o = others.get(id); if (o) o.g.visible = v && !!o.seen; },
    teleport: function (x, z) { if (me) { me.position.set(x, height(x, z), z); vy = 0; } },
    hudHide: function (b) { $('hud').style.visibility = b ? 'hidden' : ''; },
    setInfo: setInfo, setLift: function (y) { liftY = y; }, face: function (y) { camYaw = y; heading = y; yawOff = 0; camPitch = tpv ? 0.3 : 0.05; }, color: function () { return myColor; }, attachCam: function (o) { scene.add(o); camAtt.push(o); }, danger: function (v) { dangerV = v; if (!v) { $('danger').style.opacity = 0; $('view').style.transform = ''; } },
    report: function (win) { Account.report(win); },
    _: 0
  };
  Voice.init({
    id: Net.id,
    send: function (to, k, d) { Net.send('voice', { to: to, k: k, d: d }); },
    roster: function () { return roster; },
    pos: function (id) { var o = others.get(id); return o && o.seen ? { x: o.g.position.x, z: o.g.position.z } : null; },
    me: function () { return me ? { x: me.position.x, z: me.position.z } : null; },
    yaw: function () { return camYaw; }
  });
  Net.on.voice = function (m) { Voice.receive(m.id, m); };
  $('btnMic').onclick = function () {
    Voice.toggle().then(function (on) { $('btnMic').classList.toggle('live', on); $('btnMic').textContent = on ? 'Mic ON' : 'Mic'; toast(on ? 'Mikrofon menyala. Makin jauh, makin pelan suaramu.' : 'Mikrofon mati.'); })
      .catch(function (e) { toast(e.message); });
  };
  garage = window.Garage.create(api);
  story = window.Story.create(api);

  /* ---- Grafik: Low / Medium / High ---- */
  var QUALITY = {
    low:    { ratio: 1,   shadow: 0,    sky: false, flare: false, plants: 0,    fog: 140, info: 'Paling ringan: tanpa bayangan dan efek.' },
    medium: { ratio: 1.5, shadow: 1024, sky: true,  flare: false, plants: 800,  fog: 220, info: 'Bayangan, langit gradasi, matahari, awan.' },
    high:   { ratio: 2,   shadow: 2048, sky: true,  flare: true,  plants: 3000, fog: 300, info: 'Bayangan halus, sunflare, tekstur penuh. Untuk HP kencang.' }
  };
  var quality = 'medium', gfx;
  var sunView = new T.Vector3(0.35, 0.25, 0.9).normalize(); // arah matahari di langit

  // Bayangan: semua mesh di dunia
  scene.traverse(function (o) { if (o.isMesh && !o.userData.noShadow) o.castShadow = o.receiveShadow = true; });
  scene.add(sun.target);
  renderer.shadowMap.type = T.PCFSoftShadowMap;
  var sc = sun.shadow.camera;
  sc.left = sc.bottom = -32; sc.right = sc.top = 32; sc.near = 1; sc.far = 140;
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.04;

  // Langit gradasi, matahari, awan (mengikuti kamera)
  var sky = new T.Group(); sky.scale.setScalar(2.2); scene.add(sky); // di luar gunung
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
  (function () { // cahaya silau di sekitar matahari
    var cv = document.createElement('canvas'); cv.width = cv.height = 128; var cx = cv.getContext('2d'), gr = cx.createRadialGradient(64, 64, 2, 64, 64, 64);
    gr.addColorStop(0, 'rgba(255,244,200,.9)'); gr.addColorStop(0.25, 'rgba(255,220,150,.35)'); gr.addColorStop(1, 'rgba(255,200,120,0)'); cx.fillStyle = gr; cx.fillRect(0, 0, 128, 128);
    var gl = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(cv), fog: false, transparent: true, depthWrite: false, blending: T.AdditiveBlending }));
    gl.position.copy(sunView).multiplyScalar(298); gl.scale.set(150, 150, 1); sky.add(gl);
  })();
  var puff = new T.SphereGeometry(1, 7, 5), cloudMat = new T.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.9 });
  for (var k = 0; k < 12; k++) {
    var ang = k * 0.55 + 0.9, cy = 55 + (k % 4) * 18;
    for (var j = 0; j < 4; j++) {
      var cl = new T.Mesh(puff, cloudMat);
      cl.position.set(Math.sin(ang) * 240 + (j - 1.5) * 11, cy + (j % 2) * 4, Math.cos(ang) * 240);
      cl.scale.set(13, 6 + (j % 2) * 3, 9); sky.add(cl);
    }
  }

  // Malam: bintang, bulan, debu melayang (khusus suasana horor)
  var stars, moon, moonMat, dust, dustPos;
  (function () {
    var sp = [], i;
    for (i = 0; i < 700; i++) { var a = rnd() * 6.283, e = Math.acos(rnd() * 0.95), r = 320; sp.push(Math.sin(e) * Math.cos(a) * r, Math.cos(e) * r, Math.sin(e) * Math.sin(a) * r); }
    var sg = new T.BufferGeometry(); sg.setAttribute('position', new T.Float32BufferAttribute(sp, 3));
    stars = new T.Points(sg, new T.PointsMaterial({ color: 0xdde6ff, size: 2.2, sizeAttenuation: false, fog: false }));
    moonMat = new T.MeshBasicMaterial({ color: 0xdfe8ff, fog: false });
    moon = new T.Mesh(new T.SphereGeometry(14, 20, 14), moonMat); moon.position.set(120, 190, 220);
    var halo = new T.Mesh(new T.SphereGeometry(24, 16, 12), new T.MeshBasicMaterial({ color: 0xaab8ff, transparent: true, opacity: 0.12, fog: false, depthWrite: false })); moon.add(halo);
    var np = [];
    for (i = 0; i < 260; i++) np.push((rnd() - 0.5) * 36, rnd() * 9, (rnd() - 0.5) * 36);
    var dg = new T.BufferGeometry(); dustPos = new T.Float32BufferAttribute(np, 3); dg.setAttribute('position', dustPos);
    dust = new T.Points(dg, new T.PointsMaterial({ color: 0xcfd6e6, size: 2, sizeAttenuation: false, transparent: true, opacity: 0.55 }));
    dust.frustumCulled = false; stars.visible = moon.visible = dust.visible = false;
    scene.add(stars); scene.add(moon); scene.add(dust);
  })();

  // Rumput dan bunga (di luar jalan, rumah, dan sawah)
  function plants(geo, color, count, y) {
    var m = new T.InstancedMesh(geo, new T.MeshLambertMaterial({ color: color, side: T.DoubleSide }), count), n = 0;
    while (n < count) {
      var px = rnd() * 130 - 65, pz = rnd() * 320 - 160;
      if (Models.paved(px, pz) || City.inCity(px, pz) || (pz > 128 && Math.abs(px) < 16)) continue;
      dummy.position.set(px, height(px, pz) + y, pz); dummy.scale.setScalar(0.7 + rnd() * 0.8);
      dummy.rotation.y = rnd() * 6; dummy.updateMatrix(); m.setMatrixAt(n++, dummy.matrix);
    }
    m.frustumCulled = false; m.receiveShadow = true; scene.add(m);
    return m;
  }
  var grass = { count: 0, visible: false }, flowers = []; // rumput & bunga dihapus (permintaan v22)

  function applyQuality(name) {
    quality = QUALITY[name] ? name : 'medium'; gfx = QUALITY[quality];
    renderer.setPixelRatio(Math.min(devicePixelRatio, gfx.ratio)); resize();
    renderer.shadowMap.enabled = sun.castShadow = gfx.shadow > 0;
    if (gfx.shadow) sun.shadow.mapSize.set(gfx.shadow, gfx.shadow);
    if (sun.shadow.map) { sun.shadow.map.dispose(); sun.shadow.map = null; }
    scene.traverse(function (o) { if (o.material) o.material.needsUpdate = true; });
    sky.visible = gfx.sky;
    sun.color.set(gfx.sky ? 0xfff0d0 : 0xffffff); sun.intensity = gfx.sky ? 0.95 : 0.6;
    $('view').classList.toggle('fx', quality !== 'low'); $('vig2').classList.toggle('on', quality !== 'low');
    scene.fog.far = gfx.fog; scene.fog.color.set(gfx.sky ? 0xcfeaff : 0x8fd0ff);
    grass.count = gfx.plants; grass.visible = gfx.plants > 0;
    flowers.forEach(function (f) { f.visible = gfx.plants > 0; f.count = quality === 'high' ? 260 : 80; });
    if (!gfx.flare) $('flare').style.opacity = 0;
    Array.prototype.forEach.call($('quality').children, function (b) { b.classList.toggle('active', b.getAttribute('data-q') === quality); });
    $('qualityInfo').textContent = gfx.info;
    if (night) nightLook();
    try { localStorage.setItem('sandboxQuality', quality); } catch (e) {}
  }
  var saved = null;
  try { saved = localStorage.getItem('sandboxQuality'); } catch (e) {}
  applyQuality(saved);
  Array.prototype.forEach.call($('quality').children, function (b) { b.onclick = function () { applyQuality(b.getAttribute('data-q')); }; });
  $('btnSettings').onclick = function () { show('settings'); };
  $('btnSettingsBack').onclick = function () { show('menu'); };
  function applySound(on) {
    story.setSound(on);
    Array.prototype.forEach.call($('sound').children, function (b) { b.classList.toggle('active', (b.getAttribute('data-s') === '1') === on); });
    try { localStorage.setItem('kdSound', on ? '1' : '0'); } catch (e) {}
  }
  function applyTts(on) {
    story.setTts(on);
    Array.prototype.forEach.call($('tts').children, function (b) { b.classList.toggle('active', (b.getAttribute('data-s') === '1') === on); });
    try { localStorage.setItem('kdTts', on ? '1' : '0'); } catch (e) {}
  }
  var tts = true; try { tts = localStorage.getItem('kdTts') !== '0'; } catch (e) {}
  applyTts(tts);
  Array.prototype.forEach.call($('tts').children, function (b) { b.onclick = function () { applyTts(b.getAttribute('data-s') === '1'); }; });
  var snd = true; try { snd = localStorage.getItem('kdSound') !== '0'; } catch (e) {}
  applySound(snd);
  Array.prototype.forEach.call($('sound').children, function (b) { b.onclick = function () { applySound(b.getAttribute('data-s') === '1'); }; });

  var flarePos = new T.Vector3(), forward = new T.Vector3();
  function effects() {
    var focus = me ? me.position : sun.target.position;
    sun.target.position.copy(focus);
    sun.position.set(focus.x + 22, focus.y + 40, focus.z + 55);
    sky.position.copy(camera.position);
    stars.position.copy(camera.position); moon.position.set(camera.position.x + 120, camera.position.y + 190, camera.position.z + 220);
    dust.position.copy(camera.position); dust.rotation.y += 0.0006;
    treeChunks.forEach(function (c) { // sembunyikan petak pohon yang sudah tertutup kabut
      var near = Math.hypot(c.x - camera.position.x, c.z - camera.position.z) < gfx.fog + 78;
      c.meshes.forEach(function (m) { m.visible = near; });
    });
    if (!gfx.flare || night) return;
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
  var lastKmh = -1, lastCoins = -1, lastMerge = 0, lastDir = 0, eyeAdd = 0, fovCur = 60, rollCur = 0, mountShown = false;
  function update(dt, t) {
    var now0 = performance.now();
    var ix = input.x + (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0);
    var iy = input.y + (keys.KeyS ? 1 : 0) - (keys.KeyW ? 1 : 0);
    var mag = Math.min(1, Math.hypot(ix, iy)), p = me.position;
    anim = 0;
    function stepMove(dir, speed, noTurn) {
      var nx = p.x + Math.sin(dir) * speed * dt, nz = p.z + Math.cos(dir) * speed * dt;
      for (var n = 0; n < trees.length; n++) { // tabrakan batang pohon
        var tr = trees[n], dx = nx - tr.x, dz = nz - tr.z, min = 0.4 * tr.s + 0.4, d = Math.hypot(dx, dz);
        if (d < min && d > 0.001) { nx = tr.x + dx / d * min; nz = tr.z + dz / d * min; }
      }
      nx = Math.max(-LIMIT, Math.min(LIMIT, nx)); nz = Math.max(-LIMIT, Math.min(LIMIT, nz));
      var stuck = hit(p.x, p.y, p.z, 0.4); // mis. mendarat di atas pagar: biarkan keluar
      var bx = p.x, bz = p.z;
      if (stuck || !hit(nx, p.y, p.z, 0.4)) p.x = nx;
      if (stuck || !hit(p.x, p.y, nz, 0.4)) p.z = nz;
      if (mode === 'match' && Math.hypot(p.x - bx, p.z - bz) < speed * dt * 0.35) story.bump(); // menabrak benda
      if (!noTurn) me.rotation.y = turn(me.rotation.y, dir, Math.min(1, dt * 14));
    }
    var rd = mode === 'match' && story.riding();
    if (rd !== rdNow) { rdNow = rd; yawOff = 0; document.body.classList.toggle('riding', rd); if (rd) heading = me.rotation.y; }
    if (rd) {
      if (!frozen()) {
        var steerIn = (ctl.r || keys.KeyD || keys.ArrowRight ? 1 : 0) - (ctl.l || keys.KeyA || keys.ArrowLeft ? 1 : 0);
        var rs = story.rideStep(dt, { steer: steerIn, gas: !!(ctl.gas || keys.KeyW || keys.ArrowUp), rev: !!(ctl.rev || keys.KeyS || keys.ArrowDown), brake: !!(ctl.brake || keys.Space) });
        heading += rs.dyaw;
        if (Math.abs(rs.speed) > 0.05) stepMove(heading + (rs.speed < 0 ? Math.PI : 0), Math.abs(rs.speed), true);
      }
      me.rotation.y = heading;
    } else if (mag > 0.12 && !frozen()) {
      var wantRun = runHeld || !!keys.ShiftLeft, speed = wantRun ? 8 : 4.6;
      var dir = camYaw + Math.atan2(-ix, -iy); // atas = menjauhi kamera
      lastDir = dir; stepMove(dir, speed);
      anim = wantRun ? 2 : 1;
    }
    if (dangerV > 0) { // kedut-kedut: layar berdenyut mengikuti detak jantung
      var pu = Math.abs(Math.sin(t * (4 + dangerV * 6))); $('danger').style.opacity = Math.min(1, dangerV * (0.4 + 0.8 * pu));
      $('view').style.transform = 'scale(' + (1 + 0.025 * dangerV * pu).toFixed(4) + ')';
    }
    var floor = liftY !== null ? liftY : height(p.x, p.z);
    var wasG = grounded, imp = vy; vy -= 24 * dt; p.y += vy * dt;
    if (p.y <= floor || (grounded && vy <= 0 && p.y - floor < 0.4)) { p.y = floor; if (!wasG && mode === 'match') story.land(imp - 24 * dt); vy = 0; grounded = true; }
    else grounded = false;
    if (!grounded) anim = 3;
    if (mode === 'match') { var kmh = Math.round(Math.abs(story.speed()) * 3.6); if (kmh !== lastKmh) { lastKmh = kmh; $('speedo').firstChild.textContent = kmh; $('speedo').classList.toggle('fast', kmh > 45); } var cn = window.Bike.state(); if (cn && cn.coins !== lastCoins) { lastCoins = cn.coins; $('coinTag').textContent = '🪙 ' + cn.coins; } }
    if (rd) anim = (!grounded || story.wheelie()) ? 12 : story.posing() ? 11 : 10;
    if (!rd) animate(me, anim, dt, t);
    if (mode === 'match') { story.update(p, dt, t); story.poseMe(p, me.rotation.y, dt, t, tpv, grounded); var near = story.nearBike(p); if (near !== mountShown) { mountShown = near; $('btnMount').style.display = near ? 'block' : 'none'; } }

    if (now0 - lastMerge > 3000) { lastMerge = now0; if (Object.keys(ghosts).length || others.size) syncPlayers(merged()); }
    if (mode !== 'match') others.forEach(function (o) {
      var k = Math.min(1, dt * 12);
      o.g.position.lerp(o.target, k); o.g.rotation.y = turn(o.g.rotation.y, o.ry, k);
      animate(o.g, o.anim, dt, t);
    });

    // Kirim hanya saat berubah (maks 10x/detik) + keepalive tiap 2 detik, agar hemat kuota.
    var now = performance.now();
    if (now - lastSend >= 100) {
      var s = { x: +p.x.toFixed(2), y: +p.y.toFixed(2), z: +p.z.toFixed(2), r: +me.rotation.y.toFixed(2), a: anim };
      var key = JSON.stringify(s), hello = now - lastForce > 1500;
      if (hello) { s.n = myName; s.c = myColor; s.j = Net.joined || 0; } // salam berkala: nama, warna, waktu masuk
      if ((key !== lastSent || hello) && Net.send('state', s)) { lastSent = key; lastForce = now; }
      lastSend = now;
    }

    torch.position.set(p.x, p.y + 3.2, p.z);
    if (night && flickerOn && Math.random() < 0.04) { hemi.intensity = hemiBase * (0.15 + Math.random() * 0.5); beamLight.intensity = 0.5 + Math.random() * 1.2; }
    else if (night) { hemi.intensity += (hemiBase - hemi.intensity) * 0.2; torch.intensity += (0.35 - torch.intensity) * 0.2; beamLight.intensity += (2.6 - beamLight.intensity) * 0.2; }
    if (mode === 'match') Voice.update();
    var cin = mode === 'match' && story.camera(camera);
    me.visible = !!((cin || (tpv && !rd)) && !hiddenMe);
    if (cin) { beamLight.position.copy(camera.position); var fw = camera.getWorldDirection(fwdV); beamLight.target.position.set(camera.position.x + fw.x * 20, camera.position.y + fw.y * 20, camera.position.z + fw.z * 20); return; }
    // kamera: orang pertama (kepala) atau orang ketiga (di belakang pengendara)
    if (rd) { if (lookId === null) yawOff *= Math.max(0, 1 - dt * 3); camYaw = heading + yawOff; }
    var fxl = mode === 'match' ? story.fx() : 0, cp = Math.cos(camPitch);
    var bob = rd ? Math.sin(t * (14 + 16 * fxl)) * (0.008 + 0.025 * fxl) : (anim && anim !== 3 ? Math.sin(t * (anim === 2 ? 14 : 7)) * (anim === 2 ? 0.05 : 0.03) : 0);
    eyeAdd += ((mode === 'match' ? story.eye() : 0) - eyeAdd) * Math.min(1, dt * 9);
    var tf = 62 + 22 * fxl; fovCur += (tf - fovCur) * Math.min(1, dt * 4);
    if (Math.abs(camera.fov - fovCur) > 0.05) { camera.fov = fovCur; camera.updateProjectionMatrix(); }
    var rt = rd ? -story.steer() * 0.07 * Math.min(1, Math.abs(story.speed()) / 8) : 0; rollCur += (rt - rollCur) * Math.min(1, dt * 6);
    camera.up.set(Math.sin(rollCur) * Math.cos(camYaw), Math.cos(rollCur), -Math.sin(rollCur) * Math.sin(camYaw));
    var fx = Math.sin(camYaw) * cp, fz = Math.cos(camYaw) * cp, fy = -Math.sin(camPitch);
    if (!tpv) {
      camera.position.set(p.x, p.y + EYE + eyeAdd + bob, p.z);
      camera.lookAt(p.x + fx * 10, p.y + EYE + eyeAdd + bob + fy * 10, p.z + fz * 10);
    } else {
      var dist = rd ? 5.6 : 4.4, hx = p.x, hy = p.y + 2.1 + eyeAdd * 0.5, hz = p.z;
      var cx2 = hx - fx * dist, cy2 = hy - fy * dist, cz2 = hz - fz * dist, gy = height(cx2, cz2) + 0.7;
      if (cy2 < gy) cy2 = gy;
      camera.position.set(cx2, cy2 + bob, cz2); camera.lookAt(hx, hy, hz);
    }
    camAtt.forEach(function (o) { o.position.copy(camera.position); o.quaternion.copy(camera.quaternion); });
    beamLight.position.set(p.x + Math.cos(camYaw) * -0.25, p.y + EYE + eyeAdd - 0.25, p.z - Math.sin(camYaw) * -0.25);
    beamLight.target.position.set(p.x + fx * 20, p.y + EYE + fy * 20, p.z + fz * 20);
    var sh = mode === 'match' ? story.shake() : 0;
    if (sh) { camera.position.x += (Math.random() - 0.5) * sh; camera.position.y += (Math.random() - 0.5) * sh; }
  }
  /* ---- Mulai: splash lalu akun ---- */
  mood(true);
  $('loadBar').firstChild.style.width = '35%';
  setTimeout(function () { $('loadBar').firstChild.style.width = '100%'; $('splashText').textContent = 'Siap...'; }, 700);
  setTimeout(function () { show('auth'); Account.start(onLogin); }, 2600);

  renderer.setAnimationLoop(function () {
    var dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime;
    if (playing) update(dt, t);
    else { var inG = !$('garage').classList.contains('hidden'); garage.update(dt, t, camera, inG); }
    effects();
    renderer.render(scene, camera);
  });
})();
