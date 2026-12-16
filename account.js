/* account.js — daftar / masuk / tamu. Akun disimpan di Supabase lewat fungsi database (lihat setup.sql).
   Sandi tidak pernah disimpan di HP; yang disimpan hanya token sesi. */
(function () {
  'use strict';
  var $ = function (i) { return document.getElementById(i); };
  var KEY = 'kdSession';
  var Account = window.Account = { user: null };

  function busy(b) { ['btnLogin', 'btnRegister', 'btnGuest'].forEach(function (i) { $(i).disabled = b; }); }
  function say(t) { $('authStatus').textContent = t || ''; }
  function save(u) { try { localStorage.setItem(KEY, JSON.stringify({ nama: u.name, token: u.token })); } catch (e) {} }
  function clean(r) {
    return { name: String(r.nama).slice(0, 14), token: r.token, main: r.main | 0, lolos: r.lolos | 0, guest: false };
  }

  // Panggil done(user) setelah berhasil masuk.
  Account.start = function (done) {
    var finished = false;
    function ok(u) { if (finished) return; finished = true; Account.user = u; busy(false); say(''); done(u); }
    function run(fn, args) {
      say('Menghubungkan...'); busy(true);
      var p; try { p = window.Net.rpc(fn, args); } catch (e) { p = Promise.reject(e); }
      return p.then(function (r) {
        if (!r || !r.ok) throw new Error((r && r.err) || 'Gagal.');
        var u = clean(r); save(u); ok(u);
      }).catch(function (e) { say(e.message); busy(false); });
    }
    function creds() { return { n: $('authName').value.trim(), p: $('authPass').value }; }
    $('btnLogin').onclick = function () { var c = creds(); if (!c.n || !c.p) return say('Isi nama dan sandi.'); run('kd_masuk', { p_nama: c.n, p_sandi: c.p }); };
    $('btnRegister').onclick = function () { var c = creds(); if (!c.n || !c.p) return say('Isi nama dan sandi.'); run('kd_daftar', { p_nama: c.n, p_sandi: c.p }); };
    $('btnGuest').onclick = function () {
      var n = $('authName').value.trim().replace(/[^A-Za-z0-9_ ]/g, '').slice(0, 10) || 'Tamu';
      ok({ name: n + Math.floor(Math.random() * 90 + 10), token: null, main: 0, lolos: 0, guest: true });
    };
    // Lanjutkan sesi tersimpan
    var s = null; try { s = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) {}
    if (s && s.nama && s.token) {
      say('Masuk otomatis sebagai ' + s.nama + '...'); busy(true);
      var p; try { p = window.Net.rpc('kd_lanjut', { p_nama: s.nama, p_token: s.token }); } catch (e) { p = Promise.reject(e); }
      p.then(function (r) {
        if (!r || !r.ok) throw new Error('Sesi habis, masuk lagi.');
        ok(clean(r));
      }).catch(function (e) { say(e.message); busy(false); $('authName').value = s.nama; });
    }
  };
  Account.logout = function () { try { localStorage.removeItem(KEY); } catch (e) {} Account.user = null; };
  Account.report = function (escaped) {
    var u = Account.user;
    if (!u || u.guest || !u.token) return;
    window.Net.rpc('kd_lapor', { p_nama: u.name, p_token: u.token, p_lolos: !!escaped })
      .then(function (r) { if (r && r.ok) { u.main = r.main; u.lolos = r.lolos; } }).catch(function () {});
  };
})();
