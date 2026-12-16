/* voice.js — voice chat proximity (WebRTC peer-to-peer). Makin jauh dari pembicara, makin pelan suaranya.
   Sinyal (offer/answer/ICE) lewat Supabase broadcast event 'voice'. Pemilik mikrofon mengirim audio satu arah
   ke setiap pemain lain di room. Tanpa server TURN, sebagian jaringan seluler ketat bisa gagal tersambung. */
(function () {
  'use strict';
  var ICE = [{ urls: 'stun:stun.l.google.com:19302' }, { urls: 'stun:stun1.l.google.com:19302' }];
  var MAXD = 45;
  var cfg = null, ac = null, stream = null, on = false, out = {}, inn = {};

  function ctx() {
    try { if (!ac) ac = new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { ac = null; }
    return ac;
  }
  function closeOut(id) { var o = out[id]; if (o) { try { o.pc.close(); } catch (e) {} clearTimeout(o.timer); delete out[id]; } }
  function closeIn(id) {
    var i = inn[id]; if (!i) return;
    try { i.pc.close(); } catch (e) {}
    try { i.src && i.src.disconnect(); i.gain && i.gain.disconnect(); } catch (e) {}
    if (i.el) { i.el.srcObject = null; }
    delete inn[id];
  }
  function flush(o) { while (o.queue.length) { try { o.pc.addIceCandidate(o.queue.shift()); } catch (e) {} } }

  function offer(id) {
    if (!on || !stream || out[id]) return;
    var pc = new RTCPeerConnection({ iceServers: ICE }), o = out[id] = { pc: pc, queue: [], ready: false, timer: 0 };
    stream.getTracks().forEach(function (t) { pc.addTrack(t, stream); });
    pc.onicecandidate = function (e) { if (e.candidate) cfg.send(id, 'oc', e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); };
    pc.onconnectionstatechange = function () { if (pc.connectionState === 'failed') { closeOut(id); } };
    pc.createOffer().then(function (d) { return pc.setLocalDescription(d); })
      .then(function () { cfg.send(id, 'o', { type: pc.localDescription.type, sdp: pc.localDescription.sdp }); })
      .catch(function () { closeOut(id); });
    o.timer = setTimeout(function () { if (out[id] && !out[id].ready) { closeOut(id); offer(id); } }, 8000); // coba ulang sekali
  }
  function answer(id, d) {
    closeIn(id);
    var pc = new RTCPeerConnection({ iceServers: ICE }), i = inn[id] = { pc: pc, queue: [], remote: false };
    pc.onicecandidate = function (e) { if (e.candidate) cfg.send(id, 'ac', e.candidate.toJSON ? e.candidate.toJSON() : e.candidate); };
    pc.ontrack = function (e) {
      var a = ctx(); if (!a || !e.streams[0]) return;
      i.el = new Audio(); i.el.srcObject = e.streams[0]; i.el.muted = true; i.el.play().catch(function () {}); // agar stream mengalir di Chrome
      i.src = a.createMediaStreamSource(e.streams[0]); i.gain = a.createGain(); i.gain.gain.value = 0;
      i.pan = a.createStereoPanner ? a.createStereoPanner() : null;
      if (i.pan) { i.src.connect(i.gain); i.gain.connect(i.pan); i.pan.connect(a.destination); } else { i.src.connect(i.gain); i.gain.connect(a.destination); }
    };
    pc.setRemoteDescription(d).then(function () { i.remote = true; while (i.queue.length) pc.addIceCandidate(i.queue.shift()).catch(function () {}); return pc.createAnswer(); })
      .then(function (a) { return pc.setLocalDescription(a); })
      .then(function () { cfg.send(id, 'a', { type: pc.localDescription.type, sdp: pc.localDescription.sdp }); })
      .catch(function () { closeIn(id); });
  }

  var Voice = window.Voice = {
    // cfg: { id, send(to,kind,data), roster(), pos(id)->{x,z}|null, me()->{x,z}, yaw() }
    init: function (c) { cfg = c; },
    isOn: function () { return on; },
    toggle: function () {
      if (on) { Voice.off(); return Promise.resolve(false); }
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.RTCPeerConnection) return Promise.reject(new Error('Browser tidak mendukung voice chat.'));
      ctx();
      return navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true }, video: false }).then(function (s) {
        stream = s; on = true; Voice.sync(cfg.roster()); return true;
      }).catch(function () { throw new Error('Izin mikrofon ditolak atau mikrofon tidak ada.'); });
    },
    off: function () {
      on = false; Object.keys(out).forEach(closeOut);
      if (stream) { stream.getTracks().forEach(function (t) { t.stop(); }); stream = null; }
      if (cfg) cfg.roster().forEach(function (p) { if (p.id !== cfg.id) cfg.send(p.id, 'x', 0); });
    },
    // dipanggil saat daftar pemain berubah
    sync: function (list) {
      if (!cfg) return;
      var ids = {}; list.forEach(function (p) { ids[p.id] = 1; });
      Object.keys(out).forEach(function (id) { if (!ids[id]) closeOut(id); });
      Object.keys(inn).forEach(function (id) { if (!ids[id]) closeIn(id); });
      if (on) list.forEach(function (p) { if (p.id !== cfg.id) offer(p.id); });
    },
    // ganti room: tutup semua sambungan, mikrofon tetap menyala
    reset: function () { Object.keys(out).forEach(closeOut); Object.keys(inn).forEach(closeIn); },
    receive: function (from, m) {
      if (!cfg || m.to !== cfg.id || typeof m.k !== 'string') return;
      var d = m.d;
      if (m.k === 'o' && d && d.sdp) answer(from, d);
      else if (m.k === 'a' && out[from] && d && d.sdp) { var o = out[from]; o.pc.setRemoteDescription(d).then(function () { o.ready = true; flush(o); }).catch(function () {}); }
      else if (m.k === 'oc' && inn[from] && d) { var i = inn[from]; if (i.remote) i.pc.addIceCandidate(d).catch(function () {}); else i.queue.push(d); }
      else if (m.k === 'ac' && out[from] && d) { var q = out[from]; if (q.ready) q.pc.addIceCandidate(d).catch(function () {}); else q.queue.push(d); }
      else if (m.k === 'x') closeIn(from);
    },
    // tiap frame: atur volume & arah suara menurut jarak
    update: function () {
      if (!cfg || !ac) return;
      var me = cfg.me(), yaw = cfg.yaw();
      Object.keys(inn).forEach(function (id) {
        var i = inn[id]; if (!i.gain) return;
        var p = cfg.pos(id), v = 0, pan = 0;
        if (p && me) {
          var dx = p.x - me.x, dz = p.z - me.z, d = Math.hypot(dx, dz);
          v = d >= MAXD ? 0 : Math.pow(1 - d / MAXD, 2) * 1.6;
          if (d > 0.5) pan = (-Math.cos(yaw) * dx + Math.sin(yaw) * dz) / d;
        }
        i.gain.gain.setTargetAtTime(Math.min(1.6, v), ac.currentTime, 0.08);
        if (i.pan) i.pan.pan.setTargetAtTime(Math.max(-1, Math.min(1, pan)) * 0.8, ac.currentTime, 0.08);
      });
    }
  };
})();
