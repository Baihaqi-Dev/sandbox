/* story.js — mesin dunia terbuka BMX (nama file dipertahankan agar game.js tetap kompatibel).
   Solo: dunia terbuka pribadi, balap drag melawan 3 bot. Online: dunia terbuka publik, balap drag antar pemain.
   Titik balap = lingkaran hijau di garis start (lintasan lurus). Pemain bisa naik/turun sepeda. */
(function () {
  'use strict';
  var Sfx = window.Sfx, ttsOn = true, B = window.Bike, C = window.City;
  var PADR = 7, ARR = ['⬆', '↗', '➡', '↘', '⬇', '↙', '⬅', '↖'];
  var REWARD_SOLO = [300, 180, 100, 50], REWARD_ON = [500, 300, 200, 100];
  var BOTCOL = ['#ef4444', '#3b82f6', '#f59e0b'], BOTNAME = ['Bot Budi', 'Bot Sari', 'Bot Jago'], NPCCOL = ['#a78bfa', '#34d399', '#fbbf24', '#f87171', '#60a5fa', '#f472b6'];

  function create(api) {
    var T = api.T, $ = function (i) { return document.getElementById(i); };
    var group = new T.Group(); group.visible = false; api.scene.add(group);
    var st = fresh(), timers = [], subTimer = 0, bs = null, fpBike = null, tok = 0;
    // keadaan sepeda
    var wheelie = false, gasPose = false, riding = true, v = 0, stamina = 10, standing = false, standK = 0, steerSm = 0, pitchK = 0, kickT = 0, grounded = true, parked = { x: 0, z: 0, yaw: 0 };
    var shakeK = 0, bumpT = 0, bkT = 0, tickT = 0, infoT = 0, windT = 0, lastPos = null, tiredT = 0;
    var pads = [], bikes = {}, bcode = {}, bots = [], npcs = [], finMark = null, built = false, myBike = null, myRider = null;

    function fresh() { return { on: false, kind: '', race: null, padSet: [{}, {}, {}, {}, {}, {}], inPad: -1, hold: 0, cd: null, padInfo: null, results: false }; }
    function fmt(sec) { sec = Math.max(0, Math.ceil(sec)); return Math.floor(sec / 60) + ':' + ('0' + (sec % 60)).slice(-2); }
    function clamp(x, a, b) { return Math.max(a, Math.min(b, x)); }

    /* ---- komentator ---- */
    function speak(text) {
      if (!ttsOn || !window.speechSynthesis || !window.SpeechSynthesisUtterance) return;
      try { var u = new SpeechSynthesisUtterance(String(text)); u.lang = 'id-ID'; u.pitch = 1.2; u.rate = 1.1; window.speechSynthesis.cancel(); window.speechSynthesis.speak(u); } catch (e) {}
    }
    function say(text, dur) { speak(text); var el = $('sub'); el.textContent = ''; var b = document.createElement('b'); b.textContent = 'Komentator: '; b.style.color = '#86efac'; el.appendChild(b); el.appendChild(document.createTextNode(text)); el.style.opacity = 1; subTimer = dur || 2; }
    function hideSub() { $('sub').style.opacity = 0; subTimer = 0; }
    function ring() { Sfx.tone(2600, 2600, 0.25, 'sine', 0.12); Sfx.tone(3100, 3000, 0.3, 'sine', 0.08, 0.09); }

    /* ---- model dunia ---- */
    function beamOf(color, h) { var m = new T.Mesh(new T.CylinderGeometry(0.5, 0.5, h, 12, 1, true), new T.MeshBasicMaterial({ color: color, transparent: true, opacity: 0.28, fog: false, depthWrite: false, side: T.DoubleSide })); m.position.y = h / 2; m.userData.noShadow = true; return m; }
    function ringMarker(color, r) {
      var g = new T.Group(), rg = new T.Mesh(new T.TorusGeometry(r - 0.4, 0.2, 8, 36), new T.MeshBasicMaterial({ color: color, fog: false })); rg.rotation.x = Math.PI / 2; rg.position.y = 0.3; rg.userData.noShadow = true; g.add(rg);
      var bm = beamOf(color, 16); g.add(bm); g.userData.ring = rg; g.userData.beam = bm; return g;
    }
    function buildStatic() {
      if (built) return; built = true;
      fpBike = B.fp(T); api.attachCam(fpBike);
      C.SPOTS.forEach(function (s) { var m = ringMarker(0x22c55e, PADR); m.position.set(s.sx, api.height(s.sx, s.sz), s.sz); group.add(m); pads.push(m); });
      finMark = ringMarker(0xef4444, 5); finMark.visible = false; group.add(finMark);
    }
    function bikeFor(id) {
      var code = bcode[id] || '';
      if (!bikes[id] || bikes[id].userData.code !== code) {
        if (bikes[id]) group.remove(bikes[id]);
        var b = B.build(T, B.decode(code || '00000000000000|')); b.userData.code = code; group.add(b); bikes[id] = b;
      }
      return bikes[id];
    }
    function clearWorld() {
      bots.forEach(function (b) { group.remove(b.bike); api.drop(b.g); }); bots = [];
      npcs.forEach(function (n) { api.drop(n.g); }); npcs = [];
      if (myBike) { group.remove(myBike); myBike = null; }
      if (myRider) { api.drop(myRider); myRider = null; }
    }

    /* ---- masuk dunia ---- */
    function setRiding(on) { riding = on; document.body.classList.toggle('riding', on); }
    function begin(opt) {
      opt = opt || { kind: 'solo' };
      st = fresh(); st.on = true; st.kind = opt.kind; tok++;
      timers = []; buildStatic(); clearWorld(); group.visible = true; bkT = 0;
      bs = B.stats(); stamina = bs.stam; v = 0; standing = false; standK = 0; steerSm = 0; pitchK = 0; kickT = 0; lastPos = null; tiredT = 0;
      myBike = B.build(T, B.cur()); group.add(myBike); myRider = api.avatar(api.color(), null); myRider.visible = false;
      setRiding(true); fpBike.visible = true; api.hideMe(false); api.mood(false); api.flicker(false); Sfx.ambience(null); Sfx.gamelan('calm');
      pads.forEach(function (m) { m.visible = true; });
      $('endScreen').classList.add('hidden'); hideSub(); $('rStand').classList.remove('on');
      var sp = C.spawn || { x: 3, z: -104 }; api.teleport(sp.x, sp.z); api.face(0);
      C.walks.forEach(function (w, i) { for (var k = 0; k < 2; k++) { var g = api.avatar(NPCCOL[(i + k) % NPCCOL.length], null); npcs.push({ g: g, w: w, len: Math.hypot(w[2] - w[0], w[3] - w[1]), sp: 1.2 + ((i * 7 + k * 3) % 5) * 0.15, off: (i * 37 + k * 91) % 100 }); } });
      if (st.kind === 'online') api.send({ t: 'bk', b: B.code() });
      api.setInfo(''); api.toast(st.kind === 'solo' ? 'Dunia terbuka · masuk lingkaran hijau untuk balap drag' : 'Server publik · masuk lingkaran hijau untuk balap drag');
    }

    /* ---- naik / turun ---- */
    function toggleRide(p, yaw) { // mengembalikan true bila sekarang naik
      if (!st.on || st.race || st.results) return riding;
      if (riding) {
        parked = { x: p.x, z: p.z, yaw: yaw }; v = 0; standing = false; wheelie = false; gasPose = false; $('rStand').classList.remove('on'); setRiding(false); fpBike.visible = false;
        Sfx.tone(300, 160, 0.12, 'square', 0.06); api.toast('Turun dari sepeda. Dekati sepeda dan tekan NAIK.');
      } else {
        if (Math.hypot(p.x - parked.x, p.z - parked.z) > 6) { api.toast('Sepeda terlalu jauh (' + Math.round(Math.hypot(p.x - parked.x, p.z - parked.z)) + ' m).'); return false; }
        api.teleport(parked.x, parked.z); api.face(parked.yaw); v = 0; setRiding(true); fpBike.visible = true; Sfx.tone(160, 320, 0.12, 'square', 0.06);
      }
      return riding;
    }
    function nearBike(p) { return !riding && st.on && Math.hypot(p.x - parked.x, p.z - parked.z) <= 6; }

    /* ---- balap drag ---- */
    function lanePos(s, lane) { var rx = Math.cos(s.yaw), rz = -Math.sin(s.yaw), o = (lane - 1.5) * 2.4; return { x: s.sx + rx * o - s.dx * 1.5, z: s.sz + rz * o - s.dz * 1.5 }; }
    function prog(s, x, z) { return (x - s.sx) * s.dx + (z - s.sz) * s.dz; }
    function limitOf(s) { return s.L / 6 + 15; }
    function startRace(spot, ids, solo) {
      var s = C.SPOTS[spot]; ids = ids.slice().sort();
      var lane = solo ? 1 : Math.max(0, ids.indexOf(api.id));
      var lp = lanePos(s, lane); api.teleport(lp.x, lp.z); api.face(s.yaw);
      if (!riding) { setRiding(true); fpBike.visible = true; }
      v = 0; stamina = bs.stam; standing = false; $('rStand').classList.remove('on');
      st.race = { spot: spot, ids: ids, count: 4.6, running: false, time: 0, done: false, order: [], fin: {}, dnf: {} };
      st.cd = null; st.padInfo = null; st.hold = 0;
      bots.forEach(function (b) { group.remove(b.bike); api.drop(b.g); }); bots = [];
      if (solo) {
        for (var i = 0; i < 3; i++) {
          var ln = [0, 2, 3][i], g = api.avatar(BOTCOL[i], BOTNAME[i]), bk = B.build(T, B.decode(String(i % 3).repeat(4) + '0000000000|'));
          group.add(bk); bots.push({ g: g, bike: bk, d: 0, v: 0, top: [10.5, 12, 13.5][i] * (0.97 + Math.random() * 0.06), fin: 0, name: BOTNAME[i], lane: ln, noise: Math.random() * 6 });
        }
      }
      finMark.position.set(s.ex, api.height(s.ex, s.ez), s.ez); finMark.visible = false;
      pads.forEach(function (m) { m.visible = false; });
      api.toast('Balap drag ' + s.name + ' · ' + Math.round(s.L) + ' m');
    }
    function rewardFor(rank, s) {
      var tbl = st.kind === 'solo' ? REWARD_SOLO : REWARD_ON, mult = s.L / 250;
      return Math.round(tbl[Math.min(3, rank - 1)] * mult);
    }
    function showResult(rank, total, ms, reward, dnf, s) {
      st.results = true;
      var el = $('endScreen'); el.classList.remove('hidden'); el.classList.toggle('win', !dnf && rank <= 3); el.classList.remove('secret');
      $('endTitle').textContent = dnf ? 'WAKTU HABIS' : (rank === 1 ? 'JUARA 1!' : 'FINISH · PERINGKAT ' + rank);
      $('endText').textContent = s.name + ' · ' + Math.round(s.L) + ' m\n\n' + (dnf ? 'Kamu tidak sempat finish.' : 'Peringkat ' + rank + ' dari ' + total + ' · waktu ' + ms.toFixed(1) + ' dtk') + '\nHadiah: +' + reward + ' 🪙  (total ' + B.state().coins + ')';
      $('voteInfo').textContent = '';
      var nb = $('btnNext'); nb.classList.remove('hidden'); nb.disabled = false; nb.textContent = 'Lanjut Keliling';
      if (dnf) Sfx.lose(); else Sfx.win();
    }
    $('btnNext').onclick = function () { if (!st.on) return; st.results = false; $('endScreen').classList.add('hidden'); endRace(); };
    function finishRace(dnf) {
      var r = st.race; if (!r || r.done) return; r.done = true; finMark.visible = false;
      var s = C.SPOTS[r.spot], rank, total, reward;
      if (st.kind === 'solo') { rank = bots.filter(function (b) { return b.fin > 0; }).length + 1; total = 4; }
      else { if (!dnf && r.order.indexOf(api.id) < 0) r.order.push(api.id); rank = Math.max(1, r.order.indexOf(api.id) + 1); total = r.ids.length; }
      reward = dnf ? 10 : (st.kind === 'online' && total < 2 ? Math.round(100 * s.L / 250) : rewardFor(rank, s));
      B.add(reward); var sv = B.state(); sv.races = (sv.races | 0) + 1; if (!dnf && rank === 1 && total > 1) sv.wins = (sv.wins | 0) + 1; B.save();
      if (!dnf) { ring(); Sfx.chime(); }
      showResult(rank, total, r.time, reward, dnf, s);
    }
    function endRace() {
      if (!st.race) return;
      bots.forEach(function (b) { group.remove(b.bike); api.drop(b.g); }); bots = [];
      st.race = null; pads.forEach(function (m) { m.visible = true; }); finMark.visible = false; st.inPad = -1; st.hold = 0;
    }

    /* ---- fisika sepeda (cepat) ---- */
    function frozen() { return !st.on || !!(st.race && st.race.count > 0) || st.results; }
    // c: {steer: -1..1 (kanan positif), gas, rev, brake}. Mengembalikan {speed, dyaw}.
    function rideStep(dt, c) {
      var gasOn = !!c.gas || wheelie; gasPose = gasOn && v > -0.5;
      var top = bs.top * (standing && stamina > 0 ? 1 : 0.86) * (wheelie ? 0.92 : 1), acc = bs.accel * (standing && stamina > 0 ? 1.45 : 1);
      if (gasOn) { if (v < top) v = Math.min(top, v + acc * dt * (v < 0 ? 2 : 1)); else v = Math.max(top, v - 4 * dt); }
      else if (c.rev && !c.brake) { if (v > 0.5) v = Math.max(0, v - bs.brake * dt); else v = Math.max(-4.5, v - 5 * dt); }
      else v -= Math.sign(v) * Math.min(Math.abs(v), 1.3 * dt);
      if (c.brake) { var bv = Math.min(Math.abs(v), bs.brake * 1.5 * dt); if (Math.abs(v) > 7 && bv > 0) { windT = windT; if (Math.random() < dt * 6) Sfx.noise(0.25, 0.09, 2400, 2, 'bandpass'); } v -= Math.sign(v) * bv; }
      if (wheelie) { stamina = Math.max(0, stamina - dt * 1.1); if (stamina <= 0) { wheelie = false; tiredT = 2; $('rStand').classList.remove('on'); Sfx.tired(); api.toast('Tenaga habis.'); } }
      if (standing) { stamina = Math.max(0, stamina - dt * 0.8); if (stamina <= 0) { standing = false; tiredT = 2; $('rStand').classList.remove('on'); Sfx.tired(); api.toast('Tenaga habis, duduk dulu.'); } }
      else if (!wheelie) stamina = Math.min(bs.stam, stamina + dt * 1.6);
      var sv = Math.abs(v), rate = (2.7 - Math.min(1.6, sv * 0.075)) * (0.35 + 0.65 * Math.min(1, sv / 3)) * (1 + (bs.brake - 11) * 0.01);
      var dyaw = -c.steer * rate * dt * (v < -0.1 ? -1 : 1);
      steerSm += (c.steer - steerSm) * Math.min(1, dt * 7);
      return { speed: v, dyaw: dyaw };
    }
    function bump() { if (bumpT <= 0 && Math.abs(v) > 4) { Sfx.thud(0.5); shakeK = Math.min(0.5, Math.abs(v) * 0.03); bumpT = 0.4; } v *= 0.3; }
    function toggleStand() {
      if (!riding) return false;
      if (!standing && tiredT > 0) { api.toast('Istirahat sebentar...'); return false; }
      standing = !standing; if (standing && Math.abs(v) > 4) kickT = 0.5; return standing;
    }
    function setWheelie(on) {
      if (!riding) { wheelie = false; return false; }
      if (on && (tiredT > 0 || stamina <= 0.5)) { api.toast('Istirahat sebentar...'); return false; }
      if (on && !wheelie) Sfx.tone(260, 420, 0.1, 'triangle', 0.07);
      wheelie = !!on; return wheelie;
    }
    function land(vy) { if (vy < -4) { Sfx.thud(0.4); shakeK = Math.min(0.5, -vy * 0.03); } }

    /* ---- pembaruan per frame ---- */
    function ang(a) { while (a > Math.PI) a -= 6.2832; while (a < -Math.PI) a += 6.2832; return a; }
    function fxLevel() { return riding ? clamp((Math.abs(v) - 6) / 11, 0, 1) : 0; }
    // menaruh model pemain sendiri (pengendara + sepeda) untuk kamera orang ketiga
    function poseMe(p, yaw, dt, t, tpv, isGrounded) {
      if (!st.on || !myBike) return;
      grounded = isGrounded; if (tiredT > 0) tiredT -= dt;
      standK += (((standing || gasPose || wheelie) ? 1 : 0) - standK) * Math.min(1, dt * 8);
      kickT = Math.max(0, kickT - dt);
      var tgt = (!grounded ? 0.3 : 0) + (wheelie ? 0.5 : 0) + (kickT > 0 ? 0.5 * Math.sin(Math.min(1, kickT / 0.5) * Math.PI) : 0);
      pitchK += (tgt - pitchK) * Math.min(1, dt * 9);
      if (fpBike) { fpBike.userData.inner.position.y = -0.4 * standK; fpBike.visible = !!(riding && !tpv); }
      if (riding) {
        myRider.visible = myBike.visible = !!tpv;
        if (tpv) B.ride(myRider, myBike, { x: p.x, y: p.y, z: p.z, yaw: yaw, v: v, stand: standing || gasPose || wheelie, pitch: pitchK, lean: steerSm * clamp(Math.abs(v) * 0.03, 0, 0.32) }, dt);
      } else {
        myRider.visible = false; myBike.visible = true;
        myBike.rotation.order = 'YXZ'; myBike.rotation.set(0, parked.yaw, 0); myBike.position.set(parked.x, api.height(parked.x, parked.z), parked.z);
      }
    }
    function update(p, dt, t) {
      if (!st.on) return;
      bumpT -= dt; shakeK = Math.max(0, shakeK - dt * 1.5);
      if (subTimer > 0) { subTimer -= dt; if (subTimer <= 0) hideSub(); }
      for (var i = timers.length - 1; i >= 0; i--) { var tm = timers[i]; tm.t -= dt; if (tm.t <= 0) { timers.splice(i, 1); if (tm.tok === tok) tm.fn(); } }
      pads.forEach(function (m, k) { m.userData.ring.position.y = 0.3 + Math.abs(Math.sin(t * 2 + k)) * 0.3; });
      if (finMark.visible) finMark.userData.ring.position.y = 0.3 + Math.abs(Math.sin(t * 3)) * 0.5;
      // pejalan kaki (deterministik menurut waktu, sama di semua perangkat)
      var now = Date.now() / 1000;
      npcs.forEach(function (n) {
        var cyc = (now * n.sp + n.off) % (2 * n.len), s = cyc < n.len ? cyc : 2 * n.len - cyc, f = s / n.len, fw = cyc < n.len ? 1 : -1;
        var x = n.w[0] + (n.w[2] - n.w[0]) * f, z = n.w[1] + (n.w[3] - n.w[1]) * f;
        if (Math.abs(x - p.x) > 120 || Math.abs(z - p.z) > 120) { n.g.visible = false; return; }
        n.g.visible = true; n.g.position.set(x, api.height(x, z), z); n.g.rotation.y = Math.atan2((n.w[2] - n.w[0]) * fw, (n.w[3] - n.w[1]) * fw); api.animate(n.g, 1, dt, t);
      });
      // pemain lain: naik sepeda (anim >= 10) atau berjalan kaki
      api.others().forEach(function (o, id) {
        var b = bikeFor(id), vis = o.g.visible && o.seen, rd = o.anim >= 10; b.visible = vis && rd;
        if (!o.rp) o.rp = { x: o.target.x, y: o.target.y, z: o.target.z, yaw: o.ry, v: 0, lean: 0 };
        var q = o.rp, k = Math.min(1, dt * 12), ox = q.x, oz = q.z, oy = q.yaw;
        q.x += (o.target.x - q.x) * k; q.y += (o.target.y - q.y) * k; q.z += (o.target.z - q.z) * k; q.yaw += ang(o.ry - q.yaw) * k;
        q.v += (Math.hypot(q.x - ox, q.z - oz) / Math.max(dt, 0.001) - q.v) * 0.2;
        q.lean += (clamp(-ang(q.yaw - oy) / Math.max(dt, 0.001) * 0.12, -0.32, 0.32) - q.lean) * 0.15;
        if (!vis) return;
        if (rd) B.ride(o.g, b, { x: q.x, y: q.y, z: q.z, yaw: q.yaw, v: q.v, stand: o.anim >= 11, pitch: o.anim === 12 ? 0.4 : 0, lean: q.lean }, dt);
        else { o.g.rotation.order = 'YXZ'; o.g.rotation.x = 0; o.g.rotation.z = 0; o.g.position.set(q.x, q.y, q.z); o.g.rotation.y = q.yaw; api.animate(o.g, o.anim, dt, t); }
      });
      var r = st.race;
      // bot
      bots.forEach(function (b) {
        var s = r ? C.SPOTS[r.spot] : null; if (!s) return;
        var lp = lanePos(s, b.lane);
        if (!r.running) { B.ride(b.g, b.bike, { x: lp.x, y: api.height(lp.x, lp.z), z: lp.z, yaw: s.yaw, v: 0 }, dt); return; }
        if (b.fin) { b.v = Math.max(0, b.v - 6 * dt); b.d += b.v * dt; }
        else { var tgt = b.top * (1 + 0.05 * Math.sin(t * 0.7 + b.noise)); b.v += Math.max(-6 * dt, Math.min(6 * dt, tgt - b.v)); b.d += b.v * dt; }
        var x = lp.x + s.dx * b.d, z = lp.z + s.dz * b.d;
        B.ride(b.g, b.bike, { x: x, y: api.height(x, z), z: z, yaw: s.yaw, v: b.v, stand: b.d < 15 }, dt);
        if (b.d >= s.L && !b.fin) { b.fin = r.time; api.toast(b.name + ' finish!'); }
      });
      // hitung mundur
      if (r && r.count > 0) {
        var before = Math.ceil(r.count); r.count -= dt; var after = Math.ceil(Math.max(0, r.count));
        if (after !== before) {
          if (after > 0 && after <= 3) { say(String(after), 1); Sfx.tone(660, 660, 0.16, 'square', 0.1); }
          else if (after === 0) { say('GOWES!', 1.4); Sfx.tone(1100, 1100, 0.4, 'square', 0.12); r.running = true; finMark.visible = true; }
        }
      }
      // efek kecepatan
      var fx = fxLevel(), sf = $('speedfx');
      sf.style.opacity = frozen() ? 0 : (fx * 0.85).toFixed(2);
      if (fx > 0.02) sf.style.transform = 'rotate(' + ((t * 25) % 360).toFixed(1) + 'deg) scale(' + (1.35 + 0.1 * Math.sin(t * 9)).toFixed(3) + ')';
      if (riding && !frozen()) {
        windT -= dt;
        if (windT <= 0 && Math.abs(v) > 2) { windT = 0.22; Sfx.noise(0.32, 0.015 + 0.1 * fx, 450 + fx * 1100, 0.7, 'bandpass', 0, 'in'); if (Math.abs(v) > 5) Sfx.tone(70 + Math.abs(v) * 4, 60 + Math.abs(v) * 4, 0.2, 'sine', 0.02 + 0.03 * fx); }
      }
      if (frozen()) { $('stam').style.opacity = 0; return; }
      var sb = $('stam'); sb.style.opacity = riding ? 1 : 0; sb.firstChild.style.width = (stamina / bs.stam * 100) + '%'; sb.firstChild.style.background = stamina < 2.5 ? '#ef4444' : '#22c55e';
      bkT -= dt; if (st.kind === 'online' && bkT <= 0) { bkT = 4; api.send({ t: 'bk', b: B.code() }); }
      // lingkaran start (harus naik sepeda)
      if (!r) {
        var inside = -1;
        if (riding) C.SPOTS.forEach(function (s) { if (Math.hypot(p.x - s.sx, p.z - s.sz) < PADR) inside = s.id; });
        if (inside !== st.inPad) {
          if (st.inPad >= 0) delete st.padSet[st.inPad][api.id];
          st.inPad = inside; st.hold = 0; st.padInfo = null; st.cd = null;
          if (inside >= 0) st.padSet[inside][api.id] = true;
          if (st.kind === 'online') api.send({ t: 'pad', s: inside });
        }
        if (st.kind === 'solo' && inside >= 0) {
          st.hold += dt; st.padInfo = { spot: inside, left: Math.max(1, Math.ceil(3 - st.hold)) };
          if (st.hold >= 3) startRace(inside, [api.id], true);
        }
      }
      // balapan berjalan
      if (r && r.running && !r.done) {
        var sp = C.SPOTS[r.spot]; r.time += dt;
        if (r.time >= limitOf(sp)) { if (st.kind === 'online') { r.dnf[api.id] = 1; api.send({ t: 'dnf' }); } finishRace(true); return; }
        if (prog(sp, p.x, p.z) >= sp.L) {
          r.fin[api.id] = r.time;
          if (st.kind === 'online') { r.order.push(api.id); api.send({ t: 'fin', ms: Math.round(r.time * 10) }); }
          finishRace(false); return;
        }
      }
      tickT += dt; if (tickT >= 1) { tickT = 0; if (st.kind === 'online') leaderTick(); }
      infoT += dt; if (infoT > 0.25) { infoT = 0; info(p); }
    }
    function leaderTick() { // pemain dengan id terkecil di lingkaran memimpin hitung mundur
      if (st.race || st.inPad < 0) return;
      var roster = api.roster().map(function (q) { return q.id; }), pd = st.padSet[st.inPad];
      var ids = Object.keys(pd).filter(function (id) { return pd[id] && (id === api.id || roster.indexOf(id) >= 0); }).sort();
      if (!ids.length || ids[0] !== api.id) return;
      if (!st.cd || st.cd.spot !== st.inPad) st.cd = { spot: st.inPad, left: ids.length >= 2 ? 15 : 5 };
      st.cd.left -= 1; st.padInfo = { spot: st.inPad, left: Math.max(0, st.cd.left), n: ids.length };
      api.send({ t: 'rgo', s: st.inPad, left: st.cd.left, n: ids.length });
      if (st.cd.left <= 0) { var spot = st.inPad; api.send({ t: 'rs', s: spot, ids: ids }); startRace(spot, ids, false); }
    }
    function nearest(p) {
      var bd = 1e9, bs2 = null;
      C.SPOTS.forEach(function (s) { var d = Math.hypot(s.sx - p.x, s.sz - p.z); if (d < bd) { bd = d; bs2 = s; } });
      var rel = ang(Math.atan2(bs2.sx - p.x, bs2.sz - p.z) - api.yaw()), idx = Math.round(rel / (Math.PI / 4));
      return { s: bs2, d: bd, arrow: ARR[((idx % 8) + 8) % 8] };
    }
    function info(p) {
      var r = st.race, kmh = Math.round(Math.abs(v) * 3.6) + ' km/j', t = '';
      if (r && !r.done) {
        var s = C.SPOTS[r.spot], mine = prog(s, p.x, p.z), pos = 1;
        if (st.kind === 'solo') pos += bots.filter(function (b) { return (b.fin ? 1e9 : b.d) > mine; }).length;
        else { api.others().forEach(function (o, id) { if (r.ids.indexOf(id) >= 0 && o.seen && (r.order.indexOf(id) >= 0 || prog(s, o.target.x, o.target.z) > mine)) pos++; }); }
        t = s.name + ' · posisi ' + pos + '/' + (st.kind === 'solo' ? 4 : r.ids.length) + ' · ' + Math.max(0, Math.round(s.L - mine)) + ' m lagi · ' + fmt(limitOf(s) - r.time) + ' · ' + kmh;
      } else if (st.padInfo && st.inPad >= 0) {
        var sp = C.SPOTS[st.padInfo.spot];
        t = st.kind === 'solo' ? 'Drag ' + sp.name + ' (' + Math.round(sp.L) + ' m) mulai ' + st.padInfo.left + '... tetap di lingkaran' : 'Drag ' + sp.name + ' mulai ' + st.padInfo.left + ' dtk · ' + (st.padInfo.n || 1) + ' pemain · tetap di lingkaran';
      } else if (!riding) {
        t = '';
      } else {
        t = '';
      }
      api.setInfo(t);
    }
    function camera() { return false; }

    /* ---- jaringan ---- */
    function receive(id, m) {
      if (!st.on) return;
      var who = (api.others().get(id) || {}).name || 'Teman';
      if (m.t === 'bk') { if (bcode[id] !== m.b) bcode[id] = String(m.b).slice(0, 40); }
      else if (m.t === 'pad') {
        for (var s = 0; s < 6; s++) delete st.padSet[s][id];
        var sp = m.s | 0; if (sp >= 0 && sp < 6) st.padSet[sp][id] = true;
      }
      else if (m.t === 'rgo') { if (!st.race && st.inPad === (m.s | 0)) st.padInfo = { spot: m.s | 0, left: m.left | 0, n: m.n | 0 }; }
      else if (m.t === 'rs') { var ids = Array.isArray(m.ids) ? m.ids : []; if (ids.indexOf(api.id) >= 0 && !st.race && (m.s | 0) >= 0 && (m.s | 0) < 6) startRace(m.s | 0, ids, false); }
      else if (m.t === 'fin') { var r = st.race; if (r && r.ids.indexOf(id) >= 0 && r.order.indexOf(id) < 0) { r.order.push(id); r.fin[id] = (m.ms | 0) / 10; api.toast(who + ' finish ke-' + r.order.length + '!'); } }
      else if (m.t === 'dnf') { if (st.race) { st.race.dnf[id] = 1; api.toast(who + ' kehabisan waktu.'); } }
    }
    function finish() {
      st.on = false; tok = -1; timers = []; group.visible = false; clearWorld(); if (finMark) finMark.visible = false;
      setRiding(true); if (fpBike) fpBike.visible = false; Object.keys(bikes).forEach(function (k) { bikes[k].visible = false; });
      var sf = $('speedfx'); if (sf) sf.style.opacity = 0;
      Sfx.ambience(null); Sfx.gamelan(null); api.setInfo(''); $('stam').style.opacity = 0; hideSub(); $('endScreen').classList.add('hidden'); try { window.speechSynthesis.cancel(); } catch (e) {}
    }
    return {
      begin: begin, finish: finish, update: update, camera: camera, receive: receive, frozen: frozen,
      rideStep: rideStep, bump: bump, toggleStand: toggleStand, setWheelie: setWheelie, posing: function () { return standing || gasPose || wheelie; }, wheelie: function () { return wheelie; }, land: land, toggleRide: toggleRide, nearBike: nearBike, poseMe: poseMe,
      riding: function () { return st.on && riding; }, standing: function () { return st.on && riding && standing; }, speed: function () { return v; },
      fx: fxLevel, eye: function () { return 0.4 * standK; }, shake: function () { return riding ? 0.012 * fxLevel() * fxLevel() + shakeK * 0.2 : shakeK * 0.2; },
      steer: function () { return steerSm; },
      isActive: function () { return st.on; }, isOut: function () { return false; },
      setSound: function (on) { Sfx.setOn(on); }, setTts: function (on) { ttsOn = !!on; if (!on) { try { window.speechSynthesis.cancel(); } catch (e) {} } },
      unlockAudio: function () { Sfx.unlock(); }
    };
  }
  window.Story = { create: create };
})();
