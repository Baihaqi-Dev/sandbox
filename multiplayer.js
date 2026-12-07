/* multiplayer.js — jaringan Supabase Realtime (Presence + Broadcast).
   Dipakai game.js lewat window.Net. Tidak butuh tabel database. */
(function () {
  'use strict';
  var MAX = 16, ABC = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var id = Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
  var client = null, room = null, lobby = null, lobbyReady = false, me = null, rooms = [];
  var Net = window.Net = { id: id, code: null, on: {}, joined: 0 };

  function emit(name, a) { if (Net.on[name]) Net.on[name](a); }
  function sb() {
    if (!client) {
      if (!window.supabase) throw new Error('Supabase SDK gagal dimuat. Cek internet lalu muat ulang.');
      client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY,
        { realtime: { params: { eventsPerSecond: 20 } } });
    }
    return client;
  }
  function members(ch) {
    var s = ch.presenceState();
    return Object.keys(s).map(function (k) {
      var m = s[k][s[k].length - 1];
      return { id: k, name: String(m.name || 'Pemain').slice(0, 14), color: m.color, joined: +m.joined || 0, code: m.code };
    }).sort(function (a, b) { return a.joined - b.joined || (a.id < b.id ? -1 : 1); });
  }

  // Lobby: host tiap room mengumumkan room-nya lewat presence.
  function announce() {
    if (!lobby || !lobbyReady) return;
    var list = room && Net.code ? members(room) : [];
    if (list.length && list[0].id === id) lobby.track({ code: Net.code, name: list[0].name, count: list.length, joined: Date.now() });
    else lobby.untrack();
  }
  Net.startLobby = function () {
    if (lobby) return emit('rooms', rooms);
    lobby = sb().channel('sandbox:lobby', { config: { presence: { key: id } } });
    lobby.on('presence', { event: 'sync' }, function () {
      var s = lobby.presenceState();
      rooms = Object.keys(s).map(function (k) { return s[k][s[k].length - 1]; });
      emit('rooms', rooms);
    }).subscribe(function (st) { lobbyReady = st === 'SUBSCRIBED'; if (lobbyReady) announce(); });
  };

  Net.leave = function () {
    var ch = room;
    room = null; Net.code = null;
    announce();
    if (ch) { ch.untrack(); sb().removeChannel(ch); }
  };

  function connect(code, name, color, creating) {
    Net.leave();
    return new Promise(function (resolve, reject) {
      var ch = sb().channel('sandbox:room:' + code,
        { config: { presence: { key: id }, broadcast: { self: false } } });
      var done = false, tracked = false;
      room = ch;
      me = { name: name, color: color, joined: Date.now() }; Net.joined = me.joined;
      function fail(msg) {
        if (done) return;
        done = true; clearTimeout(timer);
        if (room === ch) Net.leave();
        reject(new Error(msg));
      }
      var timer = setTimeout(function () { fail('Gagal terhubung (timeout).'); }, 12000);
      var sig = '', poll = setInterval(function () { // cek ulang daftar pemain berkala, jaga-jaga event presence terlewat
        if (room !== ch) return clearInterval(poll);
        if (!done) return;
        var l = members(ch), s2 = l.map(function (p) { return p.id; }).join();
        if (s2 !== sig) { sig = s2; emit('players', l); }
      }, 1500);
      function ok() {
        if (done) return;
        done = true; clearTimeout(timer);
        Net.code = code; announce();
        emit('players', members(ch));
        resolve(code);
      }
      ch.on('presence', { event: 'sync' }, function () {
        if (room !== ch) return;
        var list = members(ch);
        if (done) { emit('players', list); announce(); return; }
        if (tracked && list.some(function (p) { return p.id === id; })) {
          var others = list.filter(function (p) { return p.id !== id; });
          // Presence bisa tiba bertahap; tunggu sebentar sebelum menyimpulkan room kosong.
          if (others.length >= MAX) return fail('Room penuh (max ' + MAX + ').');
          if (creating || others.length) return ok();
          setTimeout(function () {
            if (done || room !== ch) return;
            var n = members(ch).length;
            if (n < 2) fail('Room tidak ditemukan.');
            else if (n > MAX) fail('Room penuh (max ' + MAX + ').');
            else ok();
          }, 2500);
        }
      });
      ['state', 'chat', 'game', 'voice'].forEach(function (ev) {
        ch.on('broadcast', { event: ev }, function (m) { if (room === ch && done) emit(ev, m.payload); });
      });
      ch.subscribe(function (st, err) {
        if (room !== ch) return;
        if (st === 'SUBSCRIBED') {
          tracked = true;
          ch.track(me).then(function (r) { if (r !== 'ok') fail('Gagal bergabung: ' + r); });
          if (done) emit('status', 'Tersambung kembali.');
        } else if (st === 'CHANNEL_ERROR' || st === 'TIMED_OUT' || st === 'CLOSED') {
          if (!done) fail('Koneksi Supabase gagal (' + st + ')' + (err && err.message ? ': ' + err.message : '.'));
          else emit('status', 'Koneksi terputus, mencoba menyambung...');
        }
      });
    });
  }

  Net.create = function (name, color) {
    var code = '';
    for (var i = 0; i < 6; i++) code += ABC[Math.floor(Math.random() * ABC.length)];
    return connect(code, name, color, true);
  };
  Net.join = function (code, name, color) { return connect(code, name, color, false); };
  // Buka room dengan kode tertentu tanpa memeriksa "room tidak ditemukan" (lobi dan room permainan).
  Net.open = function (code, name, color) { return connect(code, name, color, true); };
  // Panggil fungsi database (RPC) Supabase; hasilnya JSON.
  Net.rpc = function (fn, args) {
    return sb().rpc(fn, args).then(function (r) {
      if (r.error) {
        var m = String(r.error.message || r.error);
        if (/could not find|schema cache|does not exist/i.test(m)) throw new Error('Database akun belum disiapkan (jalankan setup.sql di Supabase).');
        throw new Error(m);
      }
      return r.data;
    });
  };
  Net.send = function (event, data) {
    if (!room || !Net.code || room.state !== 'joined') return false;
    data.id = id;
    room.send({ type: 'broadcast', event: event, payload: data });
    return true;
  };
  window.addEventListener('pagehide', function () { Net.leave(); });
})();
