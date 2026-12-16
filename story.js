/* story.js — mesin balapan "ONTHEL SIM" (nama file dipertahankan agar game.js tetap kompatibel).
   Mode 'solo'  : balapan melawan bot di room pribadi.
   Mode 'online': dunia terbuka publik. Masuk lingkaran start -> hitung mundur bersama -> balapan antar pemain.
   Koin hadiah disimpan lewat Bike (localStorage). */
(function () {
  'use strict';
  var Sfx = window.Sfx, ttsOn = true, B = window.Bike;
  var WALK = 4.4, PICK = 2.6, CPR = 5, PAD = { x: 0, z: -112, r: 6 };
  var KOM = 'Komentator';
  function pts(l) { return l.map(function (p) { return { x: p[0], z: p[1] }; }); }
  var TRACKS = [
    { name: 'Desa Lurus', limit: 120, mult: 1, bots: [7.2, 8.2, 9.0], cps: pts([[4, -96], [-4, -68], [4, -40], [-4, -12], [4, 16], [-4, 44], [4, 72], [-4, 100], [0, 122]]), pads: [[0, -80], [0, -20], [0, 40]] },
    { name: 'Grand Prix Kampung', limit: 190, mult: 1.6, bots: [7.8, 8.8, 9.8], cps: pts([[-4, -88], [4, -56], [-4, -24], [4, 8], [-4, 40], [4, 72], [-4, 104], [4, 120], [-4, 90], [4, 56], [-4, 20], [4, -16], [-4, -52], [4, -90], [0, -112]]), pads: [[0, -70], [0, 0], [0, 80], [0, 110], [0, 30], [0, -60]] }
  ];
  var REWARD_SOLO = [300, 180, 100, 50], REWARD_ON = [500, 300, 200, 100];
  var COINS = [[-8, -100], [8, -85], [-8, -60], [8, -45], [-8, -25], [8, -5], [-8, 15], [8, 30], [-8, 50], [8, 65], [-8, 85], [8, 100], [-27, -50], [27, -20], [-27, 20], [27, 50], [-27, 80], [27, 100], [-20, 110], [20, -100]];
  var BOTCOL = ['#ef4444', '#3b82f6', '#f59e0b'], BOTNAME = ['Bot Budi', 'Bot Sari', 'Bot Jago'];

  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); };
    var now = function () { return performance.now() / 1000; };
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var st = fresh(), timers = [], subTimer = 0, stamina = 10, tired = false, bs = null, curSpeed = 0;
    var marker = null, padMark = null, pads = [], coinObjs = [], bikes = {}, bcode = {}, fpBike = null, bots = [], stepAcc = 0, ambT = 0, tickT = 0, breathT = 0, lastPos = null, bkT = 0;

    function fresh() { return { on: false, kind: '', track: 0, token: 0, race: null, boost: 0, padSet: {}, cd: null, padLeft: -1, padTr: 0, inPad: false, menu: false, results: false }; }
    function later(sec, fn) { timers.push({ t: sec, fn: fn, tok: st.token }); }
    function names() { var r = api.roster(); return { a: r[0] ? r[0].name : 'Kamu', b: r[1] ? r[1].name : 'Temanmu' }; }

    /* ---- subtitle singkat + TTS (hitung mundur, hasil) ---- */
    function speak(text) {
      if (!ttsOn || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try { var u = new SpeechSynthesisUtterance(String(text)); u.lang = 'id-ID'; u.pitch = 1.25; u.rate = 1.1; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    }
    function say(text, dur) { speak(text); var el = $('sub'); el.textContent = ''; var b = document.createElement('b'); b.textContent = KOM + ': '; b.style.color = '#86efac'; el.appendChild(b); el.appendChild(document.createTextNode(text)); el.style.opacity = 1; subTimer = dur || 2.5; }
    function hideSub() { $('sub').style.opacity = 0; subTimer = 0; }
    function ring() { Sfx.tone(2600, 2600, 0.25, 'sine', 0.12); Sfx.tone(3100, 3000, 0.3, 'sine', 0.08, 0.09); }
    function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }

    /* ---- model dunia ---- */
    function beamOf(color, h) { var m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, h, 12, 1, true), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.28, fog: false, depthWrite: false, side: T.DoubleSide })); m.position.y = h / 2; m.userData.noShadow = true; return m; }
    function ringMarker(color, r) {
      var g = new T.Group(), rg = new T.Mesh(new T.TorusGeometry(r - 0.4, 0.2, 8, 36), new T.MeshBasicMaterial({ color: color, fog: false })); rg.rotation.x = Math.PI / 2; rg.position.y = 0.3; rg.userData.noShadow = true; g.add(rg);
      var bm = beamOf(color, 14); g.add(bm); g.userData.ring = rg; g.userData.beam = bm; return g;
    }
    function coinModel() { var g = new T.Group(), c = new T.Mesh(new T.CylinderGeometry(0.4, 0.4, 0.08, 16), new T.MeshLambertMaterial({ color: 0xfacc15 })); c.rotation.x = Math.PI / 2; c.userData.noShadow = true; g.add(c); g.add(beamOf(0xfacc15, 5)); return g; }
    function ensureStatic() {
      if (marker) return;
      marker = ringMarker(0xfacc15, CPR); marker.visible = false; group.add(marker);
      padMark = ringMarker(0x22c55e, PAD.r); group.add(padMark);
      fpBike = B.fp(T); api.attachCam(fpBike);
    }
    function setMarker(x, z, color) { if (x === null) { marker.visible = false; return; } marker.position.set(x, api.height(x, z), z); marker.visible = true; marker.userData.ring.material.color.setHex(color); marker.userData.beam.material.color.setHex(color); }
    function bikeFor(id) {
      var code = bcode[id] || '';
      if (!bikes[id] || bikes[id].userData.code !== code) {
        if (bikes[id]) group.remove(bikes[id]);
        var b = B.build(T, code ? B.decode(code) : B.cur()); b.userData.code = code; group.add(b); bikes[id] = b;
      }
      return bikes[id];
    }
    function clearWorld() {
      pads.forEach(function (p) { group.remove(p.m); }); pads = [];
      coinObjs.forEach(function (c) { group.remove(c.m); }); coinObjs = [];
      bots.forEach(function (b) { group.remove(b.bike); api.drop(b.g); }); bots = [];
    }
    function buildPads(list) {
      list.forEach(function (p) {
        var pg = new T.Group(); for (var k = 0; k < 3; k++) { var ch = new T.Mesh(new T.PlaneGeometry(3.4, 1.0), new T.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.85, fog: false })); ch.rotation.x = -Math.PI / 2; ch.position.set(0, 0.12, k * 1.3 - 1.3); ch.userData.noShadow = true; pg.add(ch); }
        pg.position.set(p[0], api.height(p[0], p[1]), p[1]); group.add(pg); pads.push({ m: pg, x: p[0], z: p[1] });
      });
    }

    /* ---- alur ---- */
    function begin(opt) {
      opt = opt || { kind: 'solo', track: 0 };
      var keep = st.on; st = fresh(); st.on = true; st.kind = opt.kind; st.track = opt.track | 0; st.token = (begin.tok = (begin.tok || 0) + 1);
      timers = []; ensureStatic(); clearWorld(); group.visible = true; bkT = 0;
      bs = B.stats(); stamina = bs.stam; tired = false; lastPos = null; curSpeed = 0;
      fpBike.visible = true; api.hideMe(false); api.mood(false); api.flicker(false); Sfx.ambience(null); Sfx.gamelan('calm');
      $('endScreen').classList.add('hidden'); hideSub();
      if (st.kind === 'solo') startSolo(); else startOnline();
    }
    function gridPos(i) { return { x: (i % 5 - 2) * 2.2, z: -122 - Math.floor(i / 5) * 2.8 }; }
    function startSolo() {
      var tr = TRACKS[st.track]; buildPads(tr.pads); padMark.visible = false;
      var gp = gridPos(1); api.teleport(gp.x, gp.z); api.face(0);
      bots = [];
      for (var i = 0; i < 3; i++) {
        var col = BOTCOL[i], g = api.avatar(col, BOTNAME[i]), bk = B.build(T, B.decode(['r' + Math.min(3, st.track + i), 'w' + Math.min(3, i + st.track), 'h' + (i % 4), 's' + (i % 4), 'c' + Math.min(3, i + st.track)].join('.') + '|'));
        group.add(bk); var p0 = gridPos(i < 1 ? 0 : i + 1);
        bots.push({ g: g, bike: bk, x: p0.x, z: p0.z, base: tr.bots[i] * (0.97 + Math.random() * 0.06), d: 0, fin: 0, lane: p0.x, name: BOTNAME[i] });
      }
      var path = [{ x: 0, z: -122 }].concat(tr.cps), cum = [0];
      for (var k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z));
      st.path = path; st.cum = cum; st.total = cum[cum.length - 1];
      st.race = { ids: [api.id], track: st.track, count: 4.6, running: false, time: 0, cp: 0, done: false, order: [], fin: {} };
      setMarker(null); api.setInfo(tr.name + ' · bersiap...'); api.toast(tr.name + ' · lawan 3 bot');
    }
    function startOnline() {
      padMark.visible = true; padMark.position.set(PAD.x, api.height(PAD.x, PAD.z), PAD.z);
      var sx = (Math.random() - 0.5) * 8; api.teleport(sx, -100); api.face(0);
      COINS.forEach(function (c, i) { var m = coinModel(); m.position.set(c[0], api.height(c[0], c[1]) + 1.1, c[1]); group.add(m); coinObjs.push({ m: m, x: c[0], z: c[1], back: 0 }); });
      st.race = null; api.setInfo('Dunia terbuka · masuk lingkaran hijau untuk balapan');
      api.send({ t: 'bk', b: B.code() });
    }
    function racePath(tr) {
      var path = [{ x: 0, z: -122 }].concat(TRACKS[tr].cps), cum = [0];
      for (var k = 1; k < path.length; k++) cum.push(cum[k - 1] + Math.hypot(path[k].x - path[k - 1].x, path[k].z - path[k - 1].z));
      st.path = path; st.cum = cum; st.total = cum[cum.length - 1];
    }
    function startRace(tr, ids) {
      st.track = tr; racePath(tr);
      var lane = Math.max(0, ids.indexOf(api.id)), gp = gridPos(lane); api.teleport(gp.x, gp.z); api.face(0);
      st.race = { ids: ids.slice(), track: tr, count: 4.6, running: false, time: 0, cp: 0, done: false, order: [], fin: {}, dnf: {} };
      st.cd = null; st.padLeft = -1; setMarker(null); padMark.visible = false; stamina = bs.stam; tired = false;
      api.toast('Balapan ' + TRACKS[tr].name + ' · ' + ids.length + ' pemain');
    }

    /* ---- hasil ---- */
    function showResult(rank, total, ms, reward, dnf) {
      st.results = true;
      var el = $('endScreen'); el.classList.remove('hidden'); el.classList.toggle('win', !dnf && rank <= 3); el.classList.toggle('secret', false);
      $('endTitle').textContent = dnf ? 'WAKTU HABIS' : (rank === 1 ? 'JUARA 1!' : 'FINISH · PERINGKAT ' + rank);
      var s = B.state();
      $('endText').textContent = TRACKS[st.track].name + '\n\n' + (dnf ? 'Kamu tidak sempat finish.' : 'Peringkat ' + rank + ' dari ' + total + ' · waktu ' + ms.toFixed(1) + ' dtk') + '\nHadiah: +' + reward + ' 🪙  (total ' + s.coins + ')';
      $('voteInfo').textContent = '';
      var nb = $('btnNext'); nb.classList.remove('hidden'); nb.disabled = false; nb.textContent = st.kind === 'solo' ? 'Balap Lagi' : 'Lanjut Keliling';
      st.menu = true; if (dnf) Sfx.lose(); else Sfx.win();
    }
    $('btnNext').onclick = function () {
      if (!st.on || !st.results) return;
      st.results = false; $('endScreen').classList.add('hidden');
      if (st.kind === 'solo') begin({ kind: 'solo', track: st.track }); else { st.race = null; padMark.visible = true; api.setInfo(''); }
    };
    function finishRace(dnf) {
      var r = st.race; if (!r || r.done) return; r.done = true; setMarker(null);
      var tr = TRACKS[st.track], me = api.id, rank, total, reward = 0;
      if (st.kind === 'solo') {
        var ahead = bots.filter(function (b) { return b.fin > 0; }).length; rank = ahead + 1; total = 4;
        reward = dnf ? 10 : Math.round(REWARD_SOLO[rank - 1] * tr.mult);
      } else { rank = r.order.indexOf(me) + 1; total = r.ids.length; reward = dnf ? 10 : Math.round((REWARD_ON[Math.min(3, rank - 1)]) * tr.mult); }
      B.add(reward); var s = B.state(); s.races++; if (!dnf && rank === 1) s.wins++; B.save();
      if (!dnf) { ring(); Sfx.chime(); }
      showResult(rank, total, r.time, reward, dnf);
    }
    function raceEndCheck() { // online: selesai bila semua peserta finish/dnf/keluar
      var r = st.race; if (!r || st.kind !== 'online') return;
      var ids = api.roster().map(function (p) { return p.id; });
      var left = r.ids.filter(function (id) { return ids.indexOf(id) >= 0 && r.order.indexOf(id) < 0 && !r.dnf[id]; });
      if (!left.length && r.done && !st.results) { var rk = r.order.indexOf(api.id); showResult(rk + 1, r.ids.length, r.time, 0, false); }
    }

    /* ---- gerak ---- */
    function frozen() { return !st.on || (st.race && st.race.count > 0) || st.results; }
    function move(run, dt) {
      var sp;
      if (run && !tired && stamina > 0) { stamina = Math.max(0, stamina - dt * 0.9); if (stamina <= 0) { tired = true; Sfx.tired(); } sp = bs.pedal; }
      else { stamina = Math.min(bs.stam, stamina + dt * 1.5); if (tired && stamina > 3) tired = false; sp = tired ? 5.4 : bs.bike; }
      if (st.boost > 0) sp *= 1.5;
      curSpeed = sp; return sp;
    }
    function progress(p) {
      var r = st.race, cps = TRACKS[st.track].cps; if (!r) return 0;
      var i = Math.min(r.cp, cps.length - 1), a = st.path[i], b = st.path[i + 1], seg = Math.hypot(b.x - a.x, b.z - a.z), dn = Math.hypot(b.x - p.x, b.z - p.z);
      return st.cum[i] + Math.max(0, Math.min(seg, seg - dn));
    }
    function leaderTick() {
      // pemain terdekat di lingkaran start menentukan hitung mundur bersama
      var ids = Object.keys(st.padSet).filter(function (id) { return st.padSet[id]; }), roster = api.roster().map(function (p) { return p.id; });
      ids = ids.filter(function (id) { return roster.indexOf(id) >= 0; });
      if (st.race) return;
      if (!ids.length) { if (st.cd) { st.cd = null; api.send({ t: 'rgo', left: -1 }); } st.padLeft = -1; return; }
      ids.sort();
      if (ids[0] !== api.id) return;
      if (!st.cd) st.cd = { left: 15, tr: Math.floor(Math.random() * TRACKS.length) };
      st.cd.left -= 1; api.send({ t: 'rgo', left: st.cd.left, tr: st.cd.tr, n: ids.length }); st.padLeft = st.cd.left; st.padTr = st.cd.tr; st.padN = ids.length;
      if (st.cd.left <= 0) { var go = { t: 'rs', tr: st.cd.tr, ids: ids }; api.send(go); startRace(go.tr, go.ids); }
    }
    function update(p, dt, t) {
      if (!st.on) return;
      if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) hideSub(); }
      for (var i = timers.length - 1; i >= 0; i--) { var tm = timers[i]; tm.t -= dt; if (tm.t <= 0) { timers.splice(i, 1); if (tm.tok === st.token) tm.fn(); } }
      if (marker && marker.visible) marker.userData.ring.position.y = 0.3 + Math.abs(Math.sin(t * 3)) * 0.5;
      if (padMark && padMark.visible) padMark.userData.ring.position.y = 0.3 + Math.abs(Math.sin(t * 2)) * 0.3;
      coinObjs.forEach(function (c) { c.m.rotation.y = t * 2.2; if (!c.m.visible && c.back > 0) { c.back -= dt; if (c.back <= 0) c.m.visible = true; } });
      pads.forEach(function (pd) { pd.m.children.forEach(function (c, j) { c.material.opacity = 0.35 + 0.5 * Math.max(0, Math.sin(t * 6 - j * 1.2)); }); });
      // sepeda pemain lain
      api.others().forEach(function (o, id) {
        var b = bikeFor(id), vis = o.g.visible && o.seen; b.visible = vis; if (!vis) return;
        b.position.set(o.g.position.x, o.g.position.y, o.g.position.z); b.rotation.y = o.g.rotation.y;
        var sp = o.anim === 2 ? 14 : 6; b.userData.w1.rotation.x += sp * dt; b.userData.w2.rotation.x += sp * dt;
      });
      bkT -= dt; if (st.kind === 'online' && bkT <= 0) { bkT = 4; api.send({ t: 'bk', b: B.code() }); }
      // bot
      var r = st.race;
      bots.forEach(function (b, k) {
        if (!r || !r.running || b.fin) { if (r && !r.running) { b.g.position.set(b.x, api.height(b.x, b.z), b.z); b.g.rotation.y = 0; b.bike.position.copy(b.g.position); b.bike.rotation.y = 0; } if (b.fin) { b.g.position.y = api.height(b.g.position.x, b.g.position.z); } return; }
        b.d += b.base * (1 + 0.1 * Math.sin(t * 0.6 + k * 2)) * dt;
        if (b.d >= st.total) { b.fin = r.time; b.g.visible = false; b.bike.visible = false; api.toast(b.name + ' finish!'); return; }
        var i2 = 1; while (i2 < st.cum.length - 1 && st.cum[i2] < b.d) i2++;
        var a = st.path[i2 - 1], c = st.path[i2], f = (b.d - st.cum[i2 - 1]) / Math.max(0.01, st.cum[i2] - st.cum[i2 - 1]);
        var x = a.x + (c.x - a.x) * f + (k - 1) * 1.6, z = a.z + (c.z - a.z) * f;
        b.g.position.set(x, api.height(x, z), z); b.g.rotation.y = Math.atan2(c.x - a.x, c.z - a.z); api.animate(b.g, 2, dt, t);
        b.bike.position.copy(b.g.position); b.bike.rotation.y = b.g.rotation.y; b.bike.userData.w1.rotation.x += 12 * dt; b.bike.userData.w2.rotation.x += 12 * dt;
      });
      // hitung mundur
      if (r && r.count > 0) {
        var before = Math.ceil(r.count); r.count -= dt; var after = Math.ceil(Math.max(0, r.count));
        if (after !== before) {
          if (after > 0 && after <= 3) { say(String(after), 1); Sfx.tone(660, 660, 0.16, 'square', 0.1); }
          else if (after === 0) { say('GOWES!', 1.4); Sfx.tone(1100, 1100, 0.4, 'square', 0.12); r.running = true; var c0 = TRACKS[st.track].cps[0]; setMarker(c0.x, c0.z, 0xfacc15); }
        }
      }
      if (frozen()) { $('stam').style.opacity = 0; return; }
      var sb = $('stam'); sb.style.opacity = stamina < bs.stam - 0.05 ? 1 : 0; sb.firstChild.style.width = (stamina / bs.stam * 100) + '%'; sb.firstChild.style.background = tired ? '#ef4444' : '#22c55e';
      if (st.boost > 0) st.boost -= dt;
      wheelsFp(t);
      if (lastPos) {
        var moved = Math.hypot(p.x - lastPos.x, p.z - lastPos.z); stepAcc += moved;
        if (stepAcc > 3.2) { stepAcc = 0; Sfx.tone(180 + Math.random() * 40, 160, 0.05, 'square', 0.03); }
      }
      lastPos = { x: p.x, z: p.z };
      if (tired) { breathT -= dt; if (breathT <= 0) { Sfx.breath(1); breathT = 1.4; } }
      pads.forEach(function (pd) { if (Math.hypot(pd.x - p.x, pd.z - p.z) < 2.6 && st.boost < 1.2) { st.boost = 2.5; Sfx.tone(500, 1400, 0.4, 'sawtooth', 0.08); } });
      coinObjs.forEach(function (c) { if (c.m.visible && Math.hypot(c.x - p.x, c.z - p.z) < PICK) { c.m.visible = false; c.back = 40; B.add(10); Sfx.chime(); api.toast('+10 🪙'); } });
      // lingkaran start (online)
      if (st.kind === 'online' && !r) {
        var inside = Math.hypot(p.x - PAD.x, p.z - PAD.z) < PAD.r;
        if (inside !== st.inPad) { st.inPad = inside; st.padSet[api.id] = inside; api.send({ t: 'pad', i: inside ? 1 : 0 }); }
      }
      // balapan berjalan
      if (r && r.running && !r.done) {
        var tr = TRACKS[st.track]; r.time += dt;
        if (r.time >= tr.limit) { if (st.kind === 'online') { r.dnf[api.id] = 1; api.send({ t: 'dnf' }); } finishRace(true); return; }
        var c = tr.cps[r.cp];
        if (Math.hypot(p.x - c.x, p.z - c.z) < CPR) {
          r.cp++; ring();
          if (r.cp >= tr.cps.length) {
            if (st.kind === 'online') { r.order.push(api.id); r.fin[api.id] = r.time; api.send({ t: 'fin', ms: Math.round(r.time * 10) }); }
            finishRace(false); return;
          }
          var nx = tr.cps[r.cp]; setMarker(nx.x, nx.z, r.cp === tr.cps.length - 1 ? 0xef4444 : 0xfacc15);
        }
      }
      tickT += dt; if (tickT >= 1) { tickT = 0; if (st.kind === 'online') { leaderTick(); raceEndCheck(); } }
      ambT += dt; if (ambT > 0.3) { ambT = 0; info(p); }
    }
    function wheelsFp(t) { if (fpBike) fpBike.position.y += 0; }
    function info(p) {
      var r = st.race, s = B.state(), t = '';
      if (r && !r.done) {
        var tr = TRACKS[st.track];
        if (st.kind === 'solo') {
          var mine = progress(p), pos = 1 + bots.filter(function (b) { return (b.fin ? 1e9 : b.d) > mine; }).length;
          t = tr.name + ' · posisi ' + pos + '/4 · CP ' + r.cp + '/' + tr.cps.length + ' · ' + fmt(tr.limit - r.time);
        } else t = tr.name + ' · CP ' + r.cp + '/' + tr.cps.length + ' · ' + fmt(tr.limit - r.time) + ' · 🪙 ' + s.coins;
      } else if (st.kind === 'online') {
        if (st.padLeft >= 0) t = 'Balapan ' + TRACKS[st.padTr].name + ' dimulai ' + st.padLeft + ' dtk · ' + (st.padN || 1) + ' pemain · tetap di lingkaran · 🪙 ' + s.coins;
        else t = 'Dunia terbuka · lingkaran hijau (' + Math.round(Math.hypot(p.x - PAD.x, p.z - PAD.z)) + ' m) = balapan · koin kuning +10 · 🪙 ' + s.coins;
      }
      api.setInfo(t);
    }
    function camera() { return false; }

    /* ---- jaringan ---- */
    function receive(id, m) {
      if (!st.on) return;
      var who = (api.others().get(id) || {}).name || 'Teman';
      if (m.t === 'bk') { if (bcode[id] !== m.b) bcode[id] = String(m.b).slice(0, 40); }
      else if (m.t === 'pad') { st.padSet[id] = !!m.i; }
      else if (m.t === 'rgo') { if (m.left < 0) { st.padLeft = -1; st.cd = null; } else if (!st.race) { st.padLeft = m.left | 0; st.padTr = m.tr | 0; st.padN = m.n | 0; } }
      else if (m.t === 'rs') { var ids = Array.isArray(m.ids) ? m.ids : []; if (ids.indexOf(api.id) >= 0 && !st.race) startRace(m.tr | 0, ids); else st.padLeft = -1; }
      else if (m.t === 'fin') { var r = st.race; if (r && r.ids.indexOf(id) >= 0 && r.order.indexOf(id) < 0) { r.order.push(id); r.fin[id] = (m.ms | 0) / 10; api.toast(who + ' finish ke-' + r.order.length + '!'); } }
      else if (m.t === 'dnf') { if (st.race) { st.race.dnf[id] = 1; api.toast(who + ' kehabisan waktu.'); } }
    }
    function finish() {
      st.on = false; st.token = -1; timers = []; group.visible = false; clearWorld(); if (marker) marker.visible = false;
      if (fpBike) fpBike.visible = false; Object.keys(bikes).forEach(function (k) { bikes[k].visible = false; });
      Sfx.ambience(null); Sfx.gamelan(null); api.setInfo(''); $('stam').style.opacity = 0; hideSub(); $('endScreen').classList.add('hidden'); try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    return {
      begin: begin, finish: finish, update: update, camera: camera, receive: receive, frozen: frozen, move: move,
      isActive: function () { return st.on; }, shake: function () { return 0; }, isOut: function () { return false; },
      setSound: function (on) { Sfx.setOn(on); }, setTts: function (on) { ttsOn = !!on; if (!on) { try { window.speechSynthesis.cancel(); } catch (e) {} } },
      unlockAudio: function () { Sfx.unlock(); }
    };
  }
  window.Story = { create: create };
})();
