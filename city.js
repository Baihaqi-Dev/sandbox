/* city.js — kota di sekeliling desa: jalan lingkar, jalan blok, ruko, gang, rumah petak, pasar, parkir, masjid, SPBU,
   lapangan, dan 6 titik balap drag (lintasan lurus). Semua deterministik, jadi sama di semua perangkat. */
(function () {
  'use strict';
  var RECT = 205; // dunia datar sampai sini

  var SPOT_DEF = [
    { name: 'Jl. Utama', sx: 0, sz: -115, ex: 0, ez: 115 },
    { name: 'Lingkar Utara', sx: -112, sz: -150, ex: 112, ez: -150 },
    { name: 'Lingkar Selatan', sx: 112, sz: 150, ex: -112, ez: 150 },
    { name: 'Lingkar Timur', sx: 125, sz: -136, ex: 125, ez: 136 },
    { name: 'Lingkar Barat', sx: -125, sz: 136, ex: -125, ez: -136 },
    { name: 'Marathon Utama', sx: 0, sz: 192, ex: 0, ez: -192 }
  ];
  var SPOTS = SPOT_DEF.map(function (s, i) {
    var dx = s.ex - s.sx, dz = s.ez - s.sz, L = Math.sqrt(dx * dx + dz * dz);
    return { id: i, name: s.name, sx: s.sx, sz: s.sz, ex: s.ex, ez: s.ez, L: L, dx: dx / L, dz: dz / L, yaw: Math.atan2(dx, dz) };
  });

  function inCity(x, z) { // area beton/aspal kota (tanpa rumput)
    var ax = Math.abs(x), az = Math.abs(z);
    return (ax > 41 && ax < 131 && az < 156) || (az > 145 && az < 156 && ax < 131);
  }

  function build(T, scene, solid) {
    var seed = 20261217;
    function rnd() { seed = (seed * 16807) % 2147483647; return seed / 2147483647; }
    function pick(a) { return a[Math.floor(rnd() * a.length)]; }
    var group = new T.Group(); scene.add(group);

    /* ---- penggabung kotak berwarna ---- */
    var FACES = [
      [[1, 0, 0], [[.5, -.5, -.5], [.5, .5, -.5], [.5, .5, .5], [.5, -.5, .5]]],
      [[-1, 0, 0], [[-.5, -.5, .5], [-.5, .5, .5], [-.5, .5, -.5], [-.5, -.5, -.5]]],
      [[0, 1, 0], [[-.5, .5, -.5], [-.5, .5, .5], [.5, .5, .5], [.5, .5, -.5]]],
      [[0, -1, 0], [[-.5, -.5, .5], [-.5, -.5, -.5], [.5, -.5, -.5], [.5, -.5, .5]]],
      [[0, 0, 1], [[-.5, -.5, .5], [.5, -.5, .5], [.5, .5, .5], [-.5, .5, .5]]],
      [[0, 0, -1], [[.5, -.5, -.5], [-.5, -.5, -.5], [-.5, .5, -.5], [.5, .5, -.5]]]
    ];
    FACES.forEach(function (f) { // pastikan urutan titik berlawanan arah jarum jam dari luar
      var a = f[1][0], b = f[1][1], c = f[1][2], u = [b[0] - a[0], b[1] - a[1], b[2] - a[2]], v = [c[0] - a[0], c[1] - a[1], c[2] - a[2]];
      var cr = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]];
      if (cr[0] * f[0][0] + cr[1] * f[0][1] + cr[2] * f[0][2] < 0) f[1].reverse();
    });
    function Batch() { this.P = []; this.N = []; this.C = []; this.I = []; this.n = 0; }
    Batch.prototype.box = function (cx, cy, cz, w, h, d, col, ry, rx, rz) {
      var r = ((col >> 16) & 255) / 255, g = ((col >> 8) & 255) / 255, b = (col & 255) / 255;
      ry = ry || 0; rx = rx || 0; rz = rz || 0;
      var cY = Math.cos(ry), sY = Math.sin(ry), cX = Math.cos(rx), sX = Math.sin(rx), cZ = Math.cos(rz), sZ = Math.sin(rz);
      function rot(p) {
        var x = p[0], y = p[1], z = p[2], t;
        t = x * cZ - y * sZ; y = x * sZ + y * cZ; x = t;
        t = y * cX - z * sX; z = y * sX + z * cX; y = t;
        t = x * cY + z * sY; z = -x * sY + z * cY; x = t;
        return [x, y, z];
      }
      for (var i = 0; i < 6; i++) {
        var nn = rot(FACES[i][0]), q = FACES[i][1];
        for (var k = 0; k < 4; k++) {
          var p = rot([q[k][0] * w, q[k][1] * h, q[k][2] * d]);
          this.P.push(cx + p[0], cy + p[1], cz + p[2]); this.N.push(nn[0], nn[1], nn[2]); this.C.push(r, g, b);
        }
        var o = this.n; this.I.push(o, o + 1, o + 2, o, o + 2, o + 3); this.n += 4;
      }
    };
    function rgb(col) { return [((col >> 16) & 255) / 255, ((col >> 8) & 255) / 255, (col & 255) / 255]; }
    Batch.prototype._v = function (x, y, z, nx, ny, nz, c) { this.P.push(x, y, z); this.N.push(nx, ny, nz); this.C.push(c[0], c[1], c[2]); return this.n++; };
    Batch.prototype._tri = function (i, j, k) { // urutan titik disesuaikan agar menghadap keluar
      var P = this.P, N = this.N, ax = P[3 * i], ay = P[3 * i + 1], az = P[3 * i + 2];
      var bx = P[3 * j] - ax, by = P[3 * j + 1] - ay, bz = P[3 * j + 2] - az, cx = P[3 * k] - ax, cy = P[3 * k + 1] - ay, cz = P[3 * k + 2] - az;
      var d = (by * cz - bz * cy) * N[3 * i] + (bz * cx - bx * cz) * N[3 * i + 1] + (bx * cy - by * cx) * N[3 * i + 2];
      if (d >= 0) this.I.push(i, j, k); else this.I.push(i, k, j);
    };
    function axisMap(axis) { return axis === 'x' ? function (x, y, z) { return [y, -x, z]; } : axis === 'z' ? function (x, y, z) { return [x, -z, y]; } : function (x, y, z) { return [x, y, z]; }; }
    // silinder / kerucut (rt = jari-jari atas, rb = bawah)
    Batch.prototype.cyl = function (cx, cy, cz, rt, rb, h, col, seg, axis) {
      seg = seg || 8; var m = axisMap(axis), c = rgb(col), sl = (rb - rt) / h, nl = Math.sqrt(1 + sl * sl), self = this, ring = [];
      for (var i = 0; i <= seg; i++) {
        var a = i / seg * 6.2832, cs = Math.cos(a), sn = Math.sin(a), nn = m(cs / nl, sl / nl, sn / nl), pb = m(rb * cs, -h / 2, rb * sn), pt = m(rt * cs, h / 2, rt * sn);
        ring.push([self._v(cx + pb[0], cy + pb[1], cz + pb[2], nn[0], nn[1], nn[2], c), self._v(cx + pt[0], cy + pt[1], cz + pt[2], nn[0], nn[1], nn[2], c)]);
      }
      for (var j = 0; j < seg; j++) { this._tri(ring[j][0], ring[j + 1][0], ring[j][1]); this._tri(ring[j + 1][0], ring[j + 1][1], ring[j][1]); }
      [[-1, rb], [1, rt]].forEach(function (e) {
        if (e[1] <= 0.001) return;
        var nn = m(0, e[0], 0), cp = m(0, e[0] * h / 2, 0), ctr = self._v(cx + cp[0], cy + cp[1], cz + cp[2], nn[0], nn[1], nn[2], c), pr = [];
        for (var q = 0; q <= seg; q++) { var a2 = q / seg * 6.2832, p = m(e[1] * Math.cos(a2), e[0] * h / 2, e[1] * Math.sin(a2)); pr.push(self._v(cx + p[0], cy + p[1], cz + p[2], nn[0], nn[1], nn[2], c)); }
        for (var r = 0; r < seg; r++) self._tri(ctr, pr[r], pr[r + 1]);
      });
    };
    // elipsoid (bola)
    Batch.prototype.sph = function (cx, cy, cz, rx, ry, rz, col, sw, sh) {
      sw = sw || 8; sh = sh || 5; var c = rgb(col), rows = [];
      for (var i = 0; i <= sh; i++) {
        var v = i / sh * Math.PI, row = [];
        for (var j = 0; j <= sw; j++) { var u = j / sw * 6.2832, nx = Math.sin(v) * Math.cos(u), ny = Math.cos(v), nz = Math.sin(v) * Math.sin(u); row.push(this._v(cx + nx * rx, cy + ny * ry, cz + nz * rz, nx, ny, nz, c)); }
        rows.push(row);
      }
      for (var a = 0; a < sh; a++) for (var b = 0; b < sw; b++) { this._tri(rows[a][b], rows[a + 1][b], rows[a][b + 1]); this._tri(rows[a][b + 1], rows[a + 1][b], rows[a + 1][b + 1]); }
    };
    // UV miring (planar) dari posisi dunia agar tekstur tampak merata di semua sisi tanpa sambungan
    function uvOf(P, sc, top) {
      var uv = new Array(P.length / 3 * 2);
      for (var i = 0, j = 0; i < P.length; i += 3, j += 2) { var x = P[i], y = P[i + 1], z = P[i + 2]; if (top) { uv[j] = x / sc; uv[j + 1] = z / sc; continue; } uv[j] = (x * 0.8 + z * 0.6) / sc; uv[j + 1] = (y * 0.9 + (x * 0.6 - z * 0.8) * 0.5) / sc; }
      return uv;
    }
    Batch.prototype.flush = function (kind, scale, top) {
      if (!this.n) return;
      var geom = new T.BufferGeometry(), M = window.Models, tx = M && kind ? M.tex(kind) : null;
      if (tx) geom.setAttribute('uv', new T.Float32BufferAttribute(uvOf(this.P, scale || 4, top), 2));
      geom.setAttribute('position', new T.Float32BufferAttribute(this.P, 3));
      geom.setAttribute('normal', new T.Float32BufferAttribute(this.N, 3));
      geom.setAttribute('color', new T.Float32BufferAttribute(this.C, 3));
      geom.setIndex(this.I);
      var mt = new T.MeshLambertMaterial({ vertexColors: true }); if (tx) mt.map = tx;
      group.add(new T.Mesh(geom, mt));
      this.P = []; this.N = []; this.C = []; this.I = []; this.n = 0;
    };
    var roads = new Batch(), WALL = [0xf1e4c8, 0xe7d5b3, 0xd9e4ef, 0xf4d6d0, 0xdcefd8, 0xf3ecc4, 0xe9c9a8, 0xcfd8dc, 0xfde68a, 0xbfdbfe];
    var ROOF = [0xb5523b, 0x7c8087, 0x8d6e63, 0x9a3412], SIGN = [0xdc2626, 0x2563eb, 0x16a34a, 0xf59e0b, 0x7c3aed, 0x0891b2, 0xdb2777, 0x111827];
    var NAMES = ['TOKO MAJU JAYA', 'WARUNG BU SRI', 'BENGKEL BMX', 'APOTEK SEHAT', 'FOTOCOPY 24 JAM', 'BARBER KING', 'LAUNDRY KILAT', 'KONVEKSI RAHAYU', 'SERVIS HP', 'SPAREPART SEPEDA', 'ES TEH MANTAP', 'BAKSO PAK JOKO', 'TOKO EMAS MURNI', 'MINIMARKET 24', 'WARKOP SENJA', 'AYAM GEPREK', 'TOKO BUKU', 'SALON CANTIK'];
    var nameIdx = 0, signs = [];

    function label(text, w, h, bg, fg, x, y, z, ry) {
      var cv = document.createElement('canvas'); cv.width = 512; cv.height = Math.round(512 * h / w);
      var c = cv.getContext('2d'); c.fillStyle = bg; c.fillRect(0, 0, cv.width, cv.height);
      c.fillStyle = fg; c.font = 'bold ' + Math.round(cv.height * 0.56) + 'px sans-serif'; c.textAlign = 'center'; c.textBaseline = 'middle';
      var fs = Math.round(cv.height * 0.56); while (c.measureText(text).width > cv.width * 0.92 && fs > 14) { fs -= 3; c.font = 'bold ' + fs + 'px sans-serif'; }
      c.fillText(text, cv.width / 2, cv.height / 2 + 2);
      var m = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ map: new T.CanvasTexture(cv) }));
      m.position.set(x, y, z); m.rotation.y = ry || 0; m.userData.noShadow = true; group.add(m); return m;
    }

    /* ---- jalan, trotoar, marka ---- */
    var ASPH = 0xffffff, CONC = 0x9ca0a6, WALKC = 0xffffff, LINE = 0xe5e7eb, YEL = 0xf2c230;
    var marks = new Batch(), wk = new Batch(); // marka jalan (tanpa tekstur) dan trotoar (tekstur paving, sama dengan desa)
    function road(x1, z1, x2, z2, wd) { // sumbu x atau z
      var cx = (x1 + x2) / 2, cz = (z1 + z2) / 2, lx = Math.abs(x2 - x1), lz = Math.abs(z2 - z1);
      roads.box(cx, -0.04, cz, lz === 0 ? lx : wd, 0.18, lx === 0 ? lz : wd, ASPH);
      var ew = lz === 0, len = ew ? lx : lz;
      for (var s = -len / 2 + 3; s < len / 2 - 2; s += 8) {
        var px = ew ? cx + s : cx, pz = ew ? cz : cz + s;
        if (Math.abs(px) < 6 && ew) continue;
        marks.box(px, 0.06, pz, ew ? 3 : 0.18, 0.02, ew ? 0.18 : 3, YEL);
      }
    }
    function walk(x, z, w, d) { wk.box(x, 0.0, z, w, 0.2, d, WALKC); }
    // jalan utama (sambungan dari desa) dan jalan lingkar
    road(0, -205, 0, -131, 9); road(0, 131, 0, 205, 9);
    [-131, 131].forEach(function (z0) { var s = z0 < 0 ? -1 : 1; for (var k = -1; k <= 1; k += 2) walk(k * 5.3, s * (z0 === -131 ? 168 : 168), 1.4, 74); });
    road(-205, -150, 205, -150, 9); road(-205, 150, 205, 150, 9);
    road(-125, -205, -125, 205, 9); road(125, -205, 125, 205, 9);
    [-1, 1].forEach(function (s) { // trotoar jalan lingkar
      [-1, 1].forEach(function (o) { walk(0, s * 150 + o * 5.3, 410, 1.4); walk(s * 125 + o * 5.3, 0, 1.4, 410); });
    });
    // jalan blok (lebar 7) timur dan barat
    var STREETS = [-120, -72, -24, 24, 72, 120];
    [-1, 1].forEach(function (sd) { STREETS.forEach(function (z) { road(sd * 45, z, sd * 121, z, 7); }); });
    // zebra cross (bar memanjang searah lalu lintas)
    function zebra(cx, cz, alongX) { for (var zi = -3; zi <= 3; zi++) { if (alongX) marks.box(cx, 0.07, cz + zi * 1.15, 3, 0.02, 0.6, 0xf5f5f5); else marks.box(cx + zi * 1.15, 0.07, cz, 0.6, 0.02, 3, 0xf5f5f5); } }
    [-1, 1].forEach(function (s1) { [-1, 1].forEach(function (s2) { zebra(s1 * 100, s2 * 150, true); zebra(s1 * 125, s2 * 96, false); }); zebra(0, s1 * 165, false); });
    // garis tepi putih ganda seperti jalan desa (putus di persimpangan)
    function edges(horiz, c, a0, a1, gaps) {
      var segs = [[a0, a1]];
      gaps.forEach(function (gp) { var n = []; segs.forEach(function (sg) { if (gp[1] <= sg[0] || gp[0] >= sg[1]) { n.push(sg); return; } if (gp[0] > sg[0]) n.push([sg[0], gp[0]]); if (gp[1] < sg[1]) n.push([gp[1], sg[1]]); }); segs = n; });
      [-1, 1].forEach(function (sd) { segs.forEach(function (sg) { var L = sg[1] - sg[0], m = (sg[0] + sg[1]) / 2, o = c + sd * 4.15; if (horiz) marks.box(m, 0.06, o, L, 0.02, 0.14, 0xe9edf0); else marks.box(o, 0.06, m, 0.14, 0.02, L, 0xe9edf0); }); });
    }
    var sg1 = [];
    STREETS.forEach(function (z) { sg1.push([z - 3.7, z + 3.7]); });
    [-1, 1].forEach(function (sg) {
      edges(true, sg * 150, -205, 205, [[-6.9, 6.9], [120.4, 129.6], [-129.6, -120.4]]);
      edges(false, sg * 125, -205, 205, [[-154.6, -145.4], [145.4, 154.6]].concat(sg1));
    });
    [[131, 205], [-205, -131]].forEach(function (r) { edges(false, 0, r[0], r[1], [[-154.6, -145.4], [145.4, 154.6]]); });
    roads.flush('asphalt', 6); wk.flush('paving', 3, true); marks.flush();

    /* ---- bangunan ---- */
    var B = [new Batch(), new Batch()]; // satu per sisi (timur/barat) agar bisa dipotong kamera
    function ruko(bt, x, z, w, d, f) {
      var n = rnd() < 0.55 ? 2 : 3, H = n * 3.2, wall = pick(WALL), zf = z + f * d / 2;
      bt.box(x, H / 2, z, w, H, d, wall);
      var open = rnd() < 0.45;
      if (open) { bt.box(x, 1.3, zf + f * 0.04, w * 0.8, 2.5, 0.1, 0x31566e); bt.box(x, 1.3, zf + f * 0.1, w * 0.84, 0.1, 0.14, 0xe5e7eb); bt.box(x, 2.55, zf + f * 0.5, w * 0.9, 0.14, 1.0, pick(SIGN), 0, f * 0.25); }
      else { bt.box(x, 1.3, zf + f * 0.06, w * 0.8, 2.5, 0.12, 0xaeb3ba); bt.box(x, 1.3, zf + f * 0.13, w * 0.8, 0.07, 0.06, 0x6b7280); bt.box(x, 1.9, zf + f * 0.13, w * 0.8, 0.07, 0.06, 0x6b7280); }
      var sc = pick(SIGN); bt.box(x, 3.0, zf + f * 0.1, w * 0.92, 0.8, 0.18, sc);
      if (nameIdx < NAMES.length && rnd() < 0.22) signs.push({ t: NAMES[nameIdx++], x: x, y: 3.0, z: zf + f * 0.21, ry: f > 0 ? 0 : Math.PI, w: w * 0.88, c: sc });
      for (var i = 1; i < n; i++) {
        var y0 = i * 3.2;
        [-1, 1].forEach(function (s) { bt.box(x + s * w * 0.24, y0 + 1.7, zf + f * 0.03, 1.5, 1.3, 0.08, 0x5b8aa8); });
        if (i === 1 && rnd() < 0.6) { bt.box(x, y0, zf + f * 0.5, w * 0.92, 0.15, 1.0, 0xd1d5db); bt.box(x, y0 + 0.5, zf + f * 0.98, w * 0.92, 0.8, 0.06, 0x374151); }
      }
      bt.box(x, H + 0.15, z, w + 0.2, 0.3, d + 0.2, pick(ROOF));
      if (rnd() < 0.5) { bt.cyl(x + w * 0.2, H + 0.95, z - f * d * 0.2, 0.55, 0.55, 1.3, 0x3b82f6, 10); bt.cyl(x + w * 0.2, H + 1.8, z - f * d * 0.2, 0.0, 0.58, 0.4, 0x1d4ed8, 10); }
      if (rnd() < 0.35) bt.sph(x - w * 0.25, H + 0.9, z + f * d * 0.15, 0.4, 0.14, 0.4, 0xe5e7eb, 8, 4);
      [-1, 1].forEach(function (sx) { bt.cyl(x + sx * (w / 2 - 0.2), 1.4, zf + f * 0.3, 0.14, 0.16, 2.8, 0xf3f4f6, 8); });
      solid(x, z, w, d, H + 1);
    }
    function rumah(bt, x, z, w, d, f) {
      var H = 3, wall = pick(WALL), hd = d / 2, a = 0.45, ta = Math.tan(a), roof = pick(ROOF), zf = z + f * hd;
      bt.box(x, H / 2, z, w, H, d, wall);
      bt.box(x - w * 0.22, 1.05, zf + f * 0.04, 1.0, 2.1, 0.1, 0x7c4a22);
      bt.box(x + w * 0.2, 1.7, zf + f * 0.03, 1.4, 1.1, 0.08, 0x5b8aa8);
      var L = (hd + 0.4) / Math.cos(a), cy = H + (hd - 0.4) * ta / 2 + 0.07;
      bt.box(x, cy, z + (hd + 0.4) / 2, w + 0.8, 0.14, L, roof, 0, a);
      bt.box(x, cy, z - (hd + 0.4) / 2, w + 0.8, 0.14, L, roof, 0, -a);
      bt.box(x, H + hd * ta + 0.1, z, w + 0.8, 0.12, 0.3, 0x6b7280);
      [0.85, 0.5, 0.2].forEach(function (k, i) { bt.box(x + (w / 2 - 0.02), H + 0.25 + i * 0.4, z, 0.1, 0.5, d * k, wall); bt.box(x - (w / 2 - 0.02), H + 0.25 + i * 0.4, z, 0.1, 0.5, d * k, wall); });
      solid(x, z, w, d, H + 1.5);
    }
    function cars(bt, list) {
      list.forEach(function (c) {
        var x = c[0], z = c[1], ry = c[2] || 0, col = pick([0xdc2626, 0x2563eb, 0xf3f4f6, 0x111827, 0x6b7280, 0xf59e0b, 0x15803d]);
        var cs = Math.cos(ry), sn = Math.sin(ry);
        function at(lx, lz) { return [x + lx * cs + lz * sn, z - lx * sn + lz * cs]; }
        bt.box(x, 0.7, z, 1.9, 0.55, 4.2, col, ry);
        var q = at(0, 1.5); bt.box(q[0], 0.95, q[1], 1.84, 0.12, 1.1, col, ry, 0.12);
        q = at(0, -0.2); bt.sph(q[0], 1.22, q[1], 0.88, 0.5, 1.35, 0x9fc3d6, 9, 5);
        [[-0.95, 1.4], [0.95, 1.4], [-0.95, -1.4], [0.95, -1.4]].forEach(function (p) { var w = at(p[0], p[1]); bt.cyl(w[0], 0.38, w[1], 0.38, 0.38, 0.28, 0x111111, 10, 'x'); bt.cyl(w[0], 0.38, w[1], 0.2, 0.2, 0.3, 0xcbd5e1, 8, 'x'); });
        [-0.65, 0.65].forEach(function (lx) { var h = at(lx, 2.1); bt.sph(h[0], 0.8, h[1], 0.18, 0.12, 0.1, 0xfff7c2, 6, 4); var t = at(lx, -2.1); bt.sph(t[0], 0.8, t[1], 0.16, 0.1, 0.08, 0xdc2626, 6, 4); });
        solid(x, z, Math.abs(cs) * 1.9 + Math.abs(sn) * 4.2, Math.abs(cs) * 4.2 + Math.abs(sn) * 1.9, 1.7);
      });
    }
    [1, -1].forEach(function (sd, bi) {
      var bt = B[bi];
      STREETS.slice(0, 5).forEach(function (z0) {
        var bt = new Batch(), z1 = z0 + 48; // satu mesh per blok agar bisa dipotong kamera
        bt.box(sd * 82.75, 0.04, (z0 + z1) / 2, 76, 0.2, 41, CONC); // alas beton blok
        var x = 46, col = 0;
        while (x + 6.5 <= 120.6) {
          if (col % 6 === 5) { x += 3; col++; continue; }
          var cx = sd * (x + 3.25);
          ruko(bt, cx, z0 + 9.5, 6.4, 10, -1);
          ruko(bt, cx, z1 - 9.5, 6.4, 10, 1);
          rumah(bt, cx, z0 + 18.65, 6.4, 7.3, 1);
          rumah(bt, cx, z0 + 29.35, 6.4, 7.3, -1);
          x += 6.5; col++;
        }
        bt.flush('plaster', 3.5);
      });
      // jalur tepi dekat jalan lingkar: ruko menghadap avenue
      [-1, 1].forEach(function (zs) {
        bt.box(sd * 82.75, 0.04, zs * 134.5, 76, 0.2, 22, CONC);
        var x2 = 46, c2 = 0;
        while (x2 + 6.5 <= 120.6) { if (c2 % 6 === 5) { x2 += 3; c2++; continue; } ruko(bt, sd * (x2 + 3.25), zs * 139.8, 6.4, 10, zs); x2 += 6.5; c2++; }
        cars(bt, [[sd * 60, zs * 126, 0], [sd * 66, zs * 126, 0], [sd * 100, zs * 126, 0]]);
      });
    });

    /* ---- area luar: pasar & parkir (timur), lapangan, masjid & SPBU (barat) ---- */
    var O = [new Batch(), new Batch()];
    (function pasar() { // x 140..195, z -95..-25
      var bt = O[0]; bt.box(168, 0.04, -60, 58, 0.2, 76, 0xa8a29e);
      for (var r = 0; r < 5; r++) for (var c = 0; c < 6; c++) {
        var x = 143 + c * 9, z = -90 + r * 14, col = pick([0xdc2626, 0xf59e0b, 0x2563eb, 0x16a34a, 0xf3f4f6, 0x7c3aed]);
        bt.box(x, 0.5, z, 3.4, 1.0, 1.4, 0x92400e); solid(x, z, 3.4, 1.4, 1.0);
        [[-1.6, -0.9], [1.6, -0.9], [-1.6, 0.9], [1.6, 0.9]].forEach(function (p) { bt.cyl(x + p[0], 1.3, z + p[1], 0.05, 0.06, 2.6, 0x57534e, 6); });
        bt.box(x, 2.7, z, 4, 0.12, 2.6, col, 0, 0.12);
        for (var k = 0; k < 4; k++) bt.sph(x - 1.2 + k * 0.8, 1.2, z, 0.3, 0.2, 0.35, pick([0xef4444, 0xfacc15, 0x65a30d, 0xf97316]), 7, 4);
      }
    })();
    (function parkir() {
      var bt = O[0]; bt.box(168, 0.04, 60, 58, 0.2, 80, 0x4b5563); var list = [];
      for (var r = 0; r < 4; r++) for (var c = 0; c < 7; c++) { bt.box(143 + c * 8, 0.1, 30 + r * 18, 0.15, 0.02, 14, 0xe5e7eb); if (rnd() < 0.62) list.push([147 + c * 8, 32 + r * 18 + (r % 2 ? 6 : 0), 0]); }
      cars(bt, list);
    })();
    (function lapangan() {
      var bt = O[1]; bt.box(-168, 0.04, -65, 58, 0.2, 76, 0x3f8f3a);
      bt.box(-168, 0.16, -65, 52, 0.02, 0.3, 0xf3f4f6); bt.box(-168, 0.16, -27.5, 52, 0.02, 0.3, 0xf3f4f6); bt.box(-168, 0.16, -102.5, 52, 0.02, 0.3, 0xf3f4f6);
      bt.box(-142, 0.16, -65, 0.3, 0.02, 75, 0xf3f4f6); bt.box(-194, 0.16, -65, 0.3, 0.02, 75, 0xf3f4f6);
      [-1, 1].forEach(function (s) { var gz = -65 + s * 37.5; bt.box(-168 - 3.6, 1.2, gz, 0.2, 2.4, 0.2, 0xf3f4f6); bt.box(-168 + 3.6, 1.2, gz, 0.2, 2.4, 0.2, 0xf3f4f6); bt.box(-168, 2.4, gz, 7.4, 0.2, 0.2, 0xf3f4f6); });
    })();
    (function masjid() {
      var bt = O[1], x = -168, z = 40;
      bt.box(x, 0.04, z, 40, 0.2, 40, 0xcbd5e1);
      bt.box(x, 2.5, z, 18, 5, 18, 0xf3f4f6); solid(x, z, 18, 18, 8);
      bt.cyl(x, 5.4, z, 6.2, 6.4, 0.8, 0xe5e7eb, 16); bt.sph(x, 5.8, z, 6, 5, 6, 0x15803d, 16, 8); bt.cyl(x, 11.8, z, 0, 0.35, 1.8, 0xfacc15, 8);
      [[-1, -1], [1, -1], [-1, 1], [1, 1]].forEach(function (c) { bt.sph(x + c[0] * 7.6, 5.2, z + c[1] * 7.6, 1.6, 1.4, 1.6, 0x15803d, 10, 6); });
      bt.cyl(x + 13, 11, z - 13, 1.1, 1.3, 22, 0xf3f4f6, 12); bt.cyl(x + 13, 22.4, z - 13, 1.7, 1.4, 0.7, 0x15803d, 12); bt.cyl(x + 13, 24.2, z - 13, 0, 1.4, 2.8, 0x15803d, 12); bt.sph(x + 13, 26, z - 13, 0.35, 0.35, 0.35, 0xfacc15, 6, 4); solid(x + 13, z - 13, 2.6, 2.6, 25);
      for (var i = -3; i <= 3; i++) { bt.box(x + i * 2.3, 1.6, z + 9.05, 1.2, 2.4, 0.1, 0x1d4ed8); bt.sph(x + i * 2.3, 2.8, z + 9.05, 0.6, 0.5, 0.1, 0x1d4ed8, 8, 4); }
    })();
    (function spbu() {
      var bt = O[1], x = -165, z = 105;
      bt.box(x, 0.04, z, 44, 0.2, 40, 0x4b5563);
      [[-6, -4], [6, -4], [-6, 4], [6, 4]].forEach(function (p) { bt.cyl(x + p[0], 2.6, z + p[1], 0.26, 0.3, 5.2, 0xf3f4f6, 10); solid(x + p[0], z + p[1], 0.6, 0.6, 5); });
      bt.box(x, 5.4, z, 16, 0.5, 11, 0xdc2626); bt.box(x, 5.0, z, 16.2, 0.2, 11.2, 0xf3f4f6);
      [-4, 4].forEach(function (p) { bt.box(x + p, 0.9, z, 1.2, 1.8, 0.8, 0xf59e0b); solid(x + p, z, 1.2, 0.8, 1.8); });
      bt.box(x - 12, 2, z - 15, 14, 4, 6, 0xe5e7eb); solid(x - 12, z - 15, 14, 6, 4); bt.box(x - 12, 4.2, z - 15, 14.4, 0.4, 6.4, 0x1d4ed8);
    })();

    /* ---- lampu jalan & pohon pinggir jalan ---- */
    var L = new Batch();
    // jangan menaruh lampu/pohon di atas jalan, persimpangan, atau di dekat tiang gerbang balap
    function onRoad(x, z) {
      var ax = Math.abs(x), az = Math.abs(z);
      if (Math.abs(az - 150) < 4.6 && ax < 207) return true;          // jalan lingkar melintang
      if (Math.abs(ax - 125) < 4.6 && az < 207) return true;          // jalan lingkar membujur
      if (ax < 6.9 && az < 207) return true;                          // jalan utama + desa
      if (ax > 44 && ax < 122 && STREETS.some(function (s) { return Math.abs(z - s) < 3.7; })) return true; // jalan blok
      return SPOTS.some(function (sp) { return [[sp.sx, sp.sz], [sp.ex, sp.ez]].some(function (e) { return Math.hypot(x - e[0], z - e[1]) < 8; }); });
    }
    function lamp0(x, z) { L.cyl(x, 2.2, z, 0.07, 0.12, 4.4, 0x2f353d, 8); L.cyl(x, 0.12, z, 0.22, 0.26, 0.24, 0x2f353d, 8); var dir = x > 0 ? -1 : 1; L.cyl(x + dir * 0.45, 4.35, z, 0.05, 0.05, 0.9, 0x2f353d, 6, 'x'); L.sph(x + dir * 0.95, 4.28, z, 0.38, 0.14, 0.2, 0xfff2bf, 8, 4); solid(x, z, 0.3, 0.3, 4.4); }
    function lamp(x, z) { if (!onRoad(x, z)) lamp0(x, z); }
    function tree0(x, z) { L.cyl(x, 1.0, z, 0.12, 0.2, 2, 0x6b4423, 7); L.sph(x, 3.2, z, 1.35, 1.1, 1.35, 0x2f7d32, 9, 6); L.sph(x + 0.55, 3.9, z - 0.3, 0.95, 0.8, 0.95, 0x3f9a3d, 8, 5); L.sph(x - 0.5, 3.6, z + 0.45, 0.9, 0.75, 0.9, 0x38893a, 8, 5); solid(x, z, 0.4, 0.4, 2); }
    function tree(x, z) { if (!onRoad(x, z)) tree0(x, z); }
    for (var q = -190; q <= 190; q += 24) {
      if (q > 126 || q < -126) { lamp(-5.7, q); lamp(5.7, q); }
      [-1, 1].forEach(function (s) { lamp(q, s * 145); lamp(s * 120, q); });
    }
    for (var t = -195; t <= 195; t += 18) [-1, 1].forEach(function (s) { if (Math.abs(t) > 8) { tree(t, s * 155.5); tree(s * 130.5, t); } });
    [-1, 1].forEach(function (s) { for (var u = 140; u <= 200; u += 20) { tree(-s * 5.8, s * u); } });
    L.flush('leaves', 2.5);

    B.forEach(function (b) { b.flush('plaster', 3.5); }); O.forEach(function (b) { b.flush('concrete', 4); });
    signs.forEach(function (s) { label(s.t, s.w, 0.7, '#' + ('000000' + s.c.toString(16)).slice(-6), '#fff', s.x, s.y, s.z, s.ry); });

    /* ---- titik balap drag: gerbang start & finish ---- */
    function gate(x, z, yaw, text, bg) {
      var bt = new Batch(), cs = Math.cos(yaw), sn = Math.sin(yaw);
      [-1, 1].forEach(function (s) { bt.cyl(x + cs * s * 5.5, 3, z - sn * s * 5.5, 0.22, 0.28, 6, 0x2f353d, 10); });
      bt.box(x, 6.2, z, 11.6, 1.2, 0.4, 0x111827, yaw);
      for (var i = 0; i < 12; i++) for (var j = 0; j < 2; j++) bt.box(x + cs * (i - 5.5) * 0.9, 0.09, z - sn * (i - 5.5) * 0.9 + 0, 0.9, 0.02, 0.9, (i + j) % 2 ? 0x111111 : 0xffffff, yaw);
      bt.flush('brushed', 2);
      label(text, 10.8, 1.0, bg, '#fff', x - sn * 0.22, 6.2, z - cs * 0.22, yaw + Math.PI);
      label(text, 10.8, 1.0, bg, '#fff', x + sn * 0.22, 6.2, z + cs * 0.22, yaw);
    }
    SPOTS.forEach(function (s) {
      gate(s.sx, s.sz, s.yaw, 'START · ' + s.name + ' · ' + Math.round(s.L) + ' m', '#15803d');
      gate(s.ex, s.ez, s.yaw, 'FINISH · ' + s.name, '#b91c1c');
    });

    /* ---- koin, jalur pejalan, titik muncul ---- */
    var coins = []; // koin di jalan dihapus
    var walks = [];
    [-1, 1].forEach(function (s) { walks.push([s * 5.6, -120, s * 5.6, 120]); });
    walks.push([46, -149, 120, -149]); walks.push([-46, 149, -120, 149]); walks.push([45, 23, 120, 23]); walks.push([-45, -23, -120, -23]);
    walks.push([80, -120, 80, 120]); walks.push([-80, -120, -80, 120]);

    window.City.coins = coins; window.City.walks = walks; window.City.spawn = { x: 3, z: -104, yaw: 0 };
    return window.City;
  }
  window.City = { RECT: RECT, SPOTS: SPOTS, inCity: inCity, build: build };
})();
