/*
 * models.js — semua model dan tekstur SANDBOX (dibuat lewat kode, tanpa file aset).
 * Dipakai game.js lewat window.Models.
 */
(function () {
  'use strict';
  const T = window.THREE;
  if (!T) return;

  /* ================= TEKSTUR ================= */
  let seed = 99;
  const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  function texture(draw, size = 256) {
    const canvas = document.createElement('canvas');
    canvas.width = canvas.height = size;
    draw(canvas.getContext('2d'), size);
    const tex = new T.CanvasTexture(canvas);
    tex.wrapS = tex.wrapT = T.RepeatWrapping;
    tex.anisotropy = 4;
    return tex;
  }
  function speckle(g, size, base, amount, count) {
    g.fillStyle = base;
    g.fillRect(0, 0, size, size);
    for (let i = 0; i < count; i++) {
      g.fillStyle = rand() > 0.5 ? `rgba(255,255,255,${rand() * amount})` : `rgba(0,0,0,${rand() * amount})`;
      g.fillRect(rand() * size, rand() * size, 1 + rand() * 3, 1 + rand() * 3);
    }
  }
  // Tekstur dibuat putih/abu bila warnanya diatur oleh material.
  const TEX = {
    plaster: () => texture((g, s) => speckle(g, s, '#eeeeee', 0.09, 2600)),
    brick: () =>
      texture((g, s) => {
        speckle(g, s, '#bdb6ae', 0.1, 800);
        for (let row = 0; row < 8; row++)
          for (let col = -1; col < 4; col++) {
            const light = 70 + rand() * 18;
            g.fillStyle = `hsl(14,10%,${light}%)`;
            g.fillRect(col * 64 + (row % 2) * 32 + 2, row * 32 + 2, 60, 28);
          }
      }),
    tile: () =>
      texture((g, s) => {
        speckle(g, s, '#d8d8d8', 0.08, 900);
        for (let row = 0; row < 8; row++) {
          g.fillStyle = 'rgba(0,0,0,.35)';
          g.fillRect(0, row * 32 + 28, s, 4);
          for (let col = 0; col < 9; col++) {
            g.fillStyle = 'rgba(0,0,0,.22)';
            g.fillRect(col * 32 + (row % 2) * 16, row * 32, 3, 28);
            g.fillStyle = 'rgba(255,255,255,.35)';
            g.fillRect(col * 32 + (row % 2) * 16 + 10, row * 32, 8, 28);
          }
        }
      }),
    wood: () =>
      texture((g, s) => {
        speckle(g, s, '#d9d4cf', 0.06, 700);
        for (let i = 0; i < 70; i++) {
          g.fillStyle = `rgba(60,30,10,${rand() * 0.18})`;
          g.fillRect(rand() * s, 0, 1 + rand() * 2, s);
        }
        for (let x = 0; x < s; x += 64) {
          g.fillStyle = 'rgba(0,0,0,.3)';
          g.fillRect(x, 0, 3, s);
        }
      }),
    asphalt: () => texture((g, s) => speckle(g, s, '#4a4d52', 0.22, 5000)),
    paving: () =>
      texture((g, s) => {
        speckle(g, s, '#bcb7ae', 0.14, 2200);
        g.fillStyle = 'rgba(0,0,0,.28)';
        for (let i = 0; i < s; i += 64) {
          g.fillRect(i, 0, 2, s);
          g.fillRect(0, i, s, 2);
        }
      }),
    dirt: () => texture((g, s) => speckle(g, s, '#b4976b', 0.25, 4200)),
    bark: () =>
      texture((g, s) => {
        speckle(g, s, '#8a6a4c', 0.15, 1500);
        for (let i = 0; i < 120; i++) {
          g.fillStyle = `rgba(30,15,5,${0.15 + rand() * 0.35})`;
          g.fillRect(rand() * s, rand() * s, 2 + rand() * 3, 20 + rand() * 50);
        }
      }),
    leaves: () =>
      texture((g, s) => {
        g.fillStyle = '#b9c9a8';
        g.fillRect(0, 0, s, s);
        for (let i = 0; i < 1400; i++) {
          g.fillStyle = `hsl(95,25%,${45 + rand() * 50}%)`;
          g.beginPath();
          g.ellipse(rand() * s, rand() * s, 7, 3, rand() * 3, 0, 7);
          g.fill();
        }
      }),
    grass: () =>
      texture((g, s) => {
        speckle(g, s, '#e4e8dc', 0.12, 2500);
        for (let i = 0; i < 1800; i++) {
          g.strokeStyle = `hsla(90,30%,${40 + rand() * 55}%,.7)`;
          const x = rand() * s;
          const y = rand() * s;
          g.beginPath();
          g.moveTo(x, y);
          g.lineTo(x + rand() * 4 - 2, y - 4 - rand() * 7);
          g.stroke();
        }
      }),
    // ---- tekstur tambahan v22 (bagian sepeda, garasi, kota) ----
    carbon: () =>
      texture((g, s) => {
        g.fillStyle = '#6b6b6b'; g.fillRect(0, 0, s, s);
        const c = 16;
        for (let y = 0; y < s / c; y++) for (let x = 0; x < s / c; x++) {
          const dir = (x + y) % 2, gr = dir ? g.createLinearGradient(x * c, y * c, x * c + c, y * c) : g.createLinearGradient(x * c, y * c, x * c, y * c + c);
          gr.addColorStop(0, '#2a2a2a'); gr.addColorStop(0.5, '#b4b4b4'); gr.addColorStop(1, '#3a3a3a');
          g.fillStyle = gr; g.fillRect(x * c + 1, y * c + 1, c - 2, c - 2);
        }
      }),
    brushed: () =>
      texture((g, s) => {
        g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 420; i++) { const v = 150 + rand() * 105; g.fillStyle = `rgba(${v},${v},${v},${0.35 + rand() * 0.4})`; g.fillRect(rand() * s, 0, 1 + rand() * 1.5, s); }
        for (let i = 0; i < 60; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.12})`; g.fillRect(rand() * s, rand() * s, 1, 10 + rand() * 40); }
      }),
    flake: () =>
      texture((g, s) => {
        g.fillStyle = '#e9e9e9'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 2600; i++) { const v = rand() > 0.45 ? 255 : 150; g.fillStyle = `rgba(${v},${v},${v},${0.1 + rand() * 0.3})`; const r = 0.6 + rand() * 1.4; g.fillRect(rand() * s, rand() * s, r, r); }
        for (let i = 0; i < 22; i++) { g.strokeStyle = `rgba(0,0,0,${0.05 + rand() * 0.07})`; g.beginPath(); g.moveTo(rand() * s, rand() * s); g.lineTo(rand() * s, rand() * s); g.stroke(); }
      }),
    rubber: () =>
      texture((g, s) => {
        g.fillStyle = '#6a6a6a'; g.fillRect(0, 0, s, s);
        const rows = 8, lug = s / rows;
        for (let r = 0; r < rows; r++) {
          const off = (r % 2) * (s / 8);
          for (let c = 0; c < 4; c++) {
            const x = c * (s / 4) + off + 6, w = s / 4 - 18;
            g.fillStyle = '#f2f2f2'; g.beginPath(); g.moveTo(x, r * lug + 3); g.lineTo(x + w, r * lug + 3 + (r % 2 ? 7 : 0)); g.lineTo(x + w, r * lug + lug - 3); g.lineTo(x, r * lug + lug - 3 - (r % 2 ? 0 : 7)); g.closePath(); g.fill();
          }
        }
        for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.25})`; g.fillRect(rand() * s, rand() * s, 1.5, 1.5); }
      }),
    leather: () =>
      texture((g, s) => {
        g.fillStyle = '#d9d2ca'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 3800; i++) { g.fillStyle = `rgba(0,0,0,${rand() * 0.22})`; g.beginPath(); g.arc(rand() * s, rand() * s, 0.8 + rand() * 1.6, 0, 7); g.fill(); }
        for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(0,0,0,${0.04 + rand() * 0.08})`; g.beginPath(); const x = rand() * s, y = rand() * s; g.moveTo(x, y); g.lineTo(x + rand() * 30 - 15, y + rand() * 30 - 15); g.stroke(); }
        g.strokeStyle = 'rgba(255,255,255,.55)'; g.setLineDash([6, 5]); g.lineWidth = 2; g.strokeRect(10, 10, s - 20, s - 20);
      }),
    knurl: () =>
      texture((g, s) => {
        g.fillStyle = '#9a9a9a'; g.fillRect(0, 0, s, s);
        g.strokeStyle = '#f0f0f0'; g.lineWidth = 2;
        for (let i = -s; i < s * 2; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + s, s); g.stroke(); g.beginPath(); g.moveTo(i, s); g.lineTo(i + s, 0); g.stroke(); }
        g.strokeStyle = '#3a3a3a'; g.lineWidth = 1;
        for (let i = -s; i < s * 2; i += 16) { g.beginPath(); g.moveTo(i + 8, 0); g.lineTo(i + 8 + s, s); g.stroke(); }
      }),
    plate: () =>
      texture((g, s) => {
        g.fillStyle = '#a8a8a8'; g.fillRect(0, 0, s, s);
        for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) {
          const cx = x * 32 + 16 + (y % 2 ? 16 : 0), cy = y * 32 + 16, a = (y % 2 ? 0.8 : -0.8);
          g.save(); g.translate(cx, cy); g.rotate(a); g.fillStyle = '#f4f4f4'; g.beginPath(); g.ellipse(0, 0, 11, 3.5, 0, 0, 7); g.fill(); g.fillStyle = 'rgba(0,0,0,.3)'; g.beginPath(); g.ellipse(2, 2, 11, 3, 0, 0, 7); g.fill(); g.restore();
        }
      }),
    chainlink: () =>
      texture((g, s) => {
        g.fillStyle = '#5a5a5a'; g.fillRect(0, 0, s, s);
        for (let i = 0; i < 16; i++) { g.strokeStyle = i % 2 ? '#d8d8d8' : '#9a9a9a'; g.lineWidth = 6; g.beginPath(); g.ellipse(s / 2, i * 16 + 8, 70, 11, 0, 0, 7); g.stroke(); }
      }),
    concrete: () =>
      texture((g, s) => {
        speckle(g, s, '#bdbdbd', 0.2, 6000);
        for (let i = 0; i < 26; i++) { g.fillStyle = `rgba(0,0,0,${0.04 + rand() * 0.06})`; g.beginPath(); g.ellipse(rand() * s, rand() * s, 6 + rand() * 30, 4 + rand() * 18, rand() * 3, 0, 7); g.fill(); }
        g.strokeStyle = 'rgba(0,0,0,.25)'; g.lineWidth = 2; g.strokeRect(0, 0, s, s);
      }),
    corrugated: () =>
      texture((g, s) => {
        for (let x = 0; x < s; x += 16) { const gr = g.createLinearGradient(x, 0, x + 16, 0); gr.addColorStop(0, '#6b6b6b'); gr.addColorStop(0.5, '#f4f4f4'); gr.addColorStop(1, '#6b6b6b'); g.fillStyle = gr; g.fillRect(x, 0, 16, s); }
        for (let i = 0; i < 500; i++) { g.fillStyle = `rgba(90,50,20,${rand() * 0.14})`; g.fillRect(rand() * s, rand() * s, 2, 6 + rand() * 14); }
      }),
    asphalt2: () =>
      texture((g, s) => {
        speckle(g, s, '#55585d', 0.3, 9000);
        for (let i = 0; i < 14; i++) { g.strokeStyle = 'rgba(0,0,0,.28)'; g.lineWidth = 1 + rand() * 1.5; g.beginPath(); let x = rand() * s, y = rand() * s; g.moveTo(x, y); for (let k = 0; k < 6; k++) { x += rand() * 30 - 15; y += rand() * 30 - 15; g.lineTo(x, y); } g.stroke(); }
      }),
    disc: () =>
      texture((g, s) => {
        g.fillStyle = '#d0d0d0'; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.fill();
        for (let i = 0; i < 12; i++) { g.save(); g.translate(s / 2, s / 2); g.rotate(i * Math.PI / 6); const gr = g.createLinearGradient(0, 0, s / 2, 0); gr.addColorStop(0, 'rgba(0,0,0,.25)'); gr.addColorStop(1, 'rgba(255,255,255,.35)'); g.fillStyle = gr; g.fillRect(20, -4, s / 2 - 40, 8); g.restore(); }
        g.fillStyle = '#888'; g.beginPath(); g.arc(s / 2, s / 2, 22, 0, 7); g.fill();
      }),
    spokes: () =>
      texture((g, s) => {
        g.clearRect(0, 0, s, s); g.strokeStyle = '#f0f0f0'; g.lineWidth = 3;
        for (let i = 0; i < 36; i++) { const a = i * Math.PI / 18; g.beginPath(); g.moveTo(s / 2 + Math.cos(a + 0.25) * 26, s / 2 + Math.sin(a + 0.25) * 26); g.lineTo(s / 2 + Math.cos(a) * (s / 2 - 2), s / 2 + Math.sin(a) * (s / 2 - 2)); g.stroke(); }
      }),
    mag5: () =>
      texture((g, s) => {
        g.clearRect(0, 0, s, s); g.fillStyle = '#f2f2f2';
        g.beginPath(); g.arc(s / 2, s / 2, 34, 0, 7); g.fill();
        for (let i = 0; i < 5; i++) { g.save(); g.translate(s / 2, s / 2); g.rotate(i * Math.PI * 2 / 5); g.beginPath(); g.moveTo(0, -20); g.lineTo(30, -s / 2 + 6); g.lineTo(-30, -s / 2 + 6); g.closePath(); g.fill(); g.restore(); }
        g.lineWidth = 12; g.strokeStyle = '#f2f2f2'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 8, 0, 7); g.stroke();
      }),
    rotor: () =>
      texture((g, s) => {
        g.clearRect(0, 0, s, s); g.fillStyle = '#e6e6e6'; g.beginPath(); g.arc(s / 2, s / 2, s / 2 - 2, 0, 7); g.arc(s / 2, s / 2, 40, 0, 7, true); g.fill('evenodd');
        g.globalCompositeOperation = 'destination-out';
        for (let i = 0; i < 18; i++) { g.save(); g.translate(s / 2, s / 2); g.rotate(i * Math.PI / 9); g.beginPath(); g.ellipse(s / 2 - 36, 0, 12, 5, 0, 0, 7); g.fill(); g.restore(); }
        for (let i = 0; i < 6; i++) { g.save(); g.translate(s / 2, s / 2); g.rotate(i * Math.PI / 3); g.beginPath(); g.arc(70, 0, 11, 0, 7); g.fill(); g.restore(); }
        g.globalCompositeOperation = 'source-over';
      })
  };

  // Gigi sprocket (alpha): jumlah gigi menentukan gambar. Dipanggil lewat nama 'gearNN'.
  function gearTexture(teeth) {
    return texture((g, s) => {
      g.clearRect(0, 0, s, s); const cx = s / 2, ro = s / 2 - 2, ri = ro - 14;
      g.fillStyle = '#f0f0f0'; g.beginPath();
      for (let i = 0; i < teeth * 2; i++) { const a = i * Math.PI / teeth, r = i % 2 ? ri : ro; const px = cx + Math.cos(a) * r, py = cx + Math.sin(a) * r; if (i) g.lineTo(px, py); else g.moveTo(px, py); }
      g.closePath(); g.fill();
      g.globalCompositeOperation = 'destination-out'; g.beginPath(); g.arc(cx, cx, 26, 0, 7); g.fill();
      for (let i = 0; i < 5; i++) { g.save(); g.translate(cx, cx); g.rotate(i * Math.PI * 2 / 5); g.beginPath(); g.ellipse(ri * 0.55, 0, ri * 0.22, ri * 0.14, 0, 0, 7); g.fill(); g.restore(); }
      g.globalCompositeOperation = 'source-over';
    });
  }

  const texCache = {};
  const matCache = {};
  function getTex(kind) {
    if (!texCache[kind]) {
      const gm = /^gear(\d+)$/.exec(kind);
      texCache[kind] = gm ? gearTexture(+gm[1]) : TEX[kind]();
    }
    return texCache[kind];
  }
  // geometri kotak dengan UV mengikuti ukuran dunia (satu ulangan tiap `tile` meter)
  function texBox(w, h, d, tile) {
    const g = new T.BoxGeometry(w, h, d), uv = g.attributes.uv, dims = [[d, h], [d, h], [w, d], [w, d], [w, h], [w, h]];
    for (let f = 0; f < 6; f++) for (let k = 0; k < 4; k++) { const i = f * 4 + k; uv.setXY(i, uv.getX(i) * dims[f][0] / tile, uv.getY(i) * dims[f][1] / tile); }
    return g;
  }
  function scaleUV(g, su, sv) { const uv = g.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setXY(i, uv.getX(i) * su, uv.getY(i) * sv); return g; }
  /** Material standar bersama. kind = nama tekstur (opsional). */
  function material(color, kind, options) {
    const key = `${color}|${kind}|${JSON.stringify(options || {})}`;
    if (!matCache[key]) {
      const settings = Object.assign({ color, roughness: 0.9, metalness: 0 }, options);
      if (kind) settings.map = getTex(kind);
      matCache[key] = new T.MeshStandardMaterial(settings);
    }
    return matCache[key];
  }

  /* ================= PENGGABUNG GEOMETRI ================= */
  // Semua benda diam yang bermaterial sama digabung menjadi satu mesh (jauh lebih ringan).
  function batcher(uvScale = 0.5) {
    const groups = new Map();
    const matrix = new T.Matrix4();
    const quat = new T.Quaternion();
    const euler = new T.Euler();

    function add(geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1, rx = 0, ry = 0, rz = 0) {
      const g = geometry.index ? geometry.toNonIndexed() : geometry.clone();
      quat.setFromEuler(euler.set(rx, ry, rz));
      matrix.compose(new T.Vector3(x, y, z), quat, new T.Vector3(sx, sy, sz));
      g.applyMatrix4(matrix);
      if (!groups.has(mat)) groups.set(mat, []);
      groups.get(mat).push(g);
    }

    /** Hasil: daftar [geometry, material]. UV diproyeksikan agar ukuran tekstur seragam. */
    function build() {
      const result = [];
      groups.forEach((list, mat) => {
        const position = [];
        const normal = [];
        const uv = [];
        list.forEach((g) => {
          const p = g.attributes.position.array;
          const n = g.attributes.normal.array;
          for (let i = 0; i < p.length; i += 3) {
            position.push(p[i], p[i + 1], p[i + 2]);
            normal.push(n[i], n[i + 1], n[i + 2]);
            const ax = Math.abs(n[i]);
            const ay = Math.abs(n[i + 1]);
            const az = Math.abs(n[i + 2]);
            if (ay >= ax && ay >= az) uv.push(p[i] * uvScale, p[i + 2] * uvScale);
            else if (ax >= az) uv.push(p[i + 2] * uvScale, p[i + 1] * uvScale);
            else uv.push(p[i] * uvScale, p[i + 1] * uvScale);
          }
          g.dispose();
        });
        const merged = new T.BufferGeometry();
        merged.setAttribute('position', new T.Float32BufferAttribute(position, 3));
        merged.setAttribute('normal', new T.Float32BufferAttribute(normal, 3));
        merged.setAttribute('uv', new T.Float32BufferAttribute(uv, 2));
        result.push([merged, mat]);
      });
      return result;
    }
    return { add, build };
  }

  /* ================= POHON ================= */
  // Bola dengan permukaan tidak rata untuk gumpalan daun.
  function clump() {
    const g = new T.IcosahedronGeometry(1, 1);
    const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      const y = p.getY(i);
      const z = p.getZ(i);
      const k = 1 + Math.sin(x * 7.1 + y * 3.7) * Math.cos(z * 5.3) * 0.28;
      p.setXYZ(i, x * k, y * k, z * k);
    }
    g.computeVertexNormals();
    return g;
  }

  function treeModels() {
    const bark = material(0xffffff, 'bark');
    const leaf = material(0x5a9a3c, 'leaves');
    const leafDark = material(0x35702f, 'leaves');
    const palmLeaf = material(0x4f9e35, 'leaves', { side: T.DoubleSide });
    const cyl = (top, bottom, h) => new T.CylinderGeometry(top, bottom, h, 8);

    // 1. Pohon rindang
    const broad = batcher(0.9);
    broad.add(cyl(0.22, 0.4, 3), bark, 0, 1.5, 0);
    broad.add(cyl(0.09, 0.16, 1.6), bark, 0.45, 2.9, 0, 1, 1, 1, 0, 0, -0.7);
    broad.add(cyl(0.08, 0.14, 1.5), bark, -0.4, 3, 0.15, 1, 1, 1, 0.2, 0, 0.7);
    const ball = clump();
    [
      [0, 4.4, 0, 1.4],
      [1.1, 3.8, 0.2, 1],
      [-1.1, 3.9, 0.3, 1.05],
      [0.2, 3.9, 1, 0.95],
      [-0.2, 3.8, -1.05, 1],
      [0.5, 4.9, -0.3, 0.85]
    ].forEach(([x, y, z, r], i) =>
      broad.add(ball, i % 2 ? leafDark : leaf, x, y, z, r, r * 0.85, r, 0, i, 0)
    );

    // 2. Pinus
    const pine = batcher(0.9);
    pine.add(cyl(0.12, 0.34, 3.4), bark, 0, 1.7, 0);
    for (let i = 0; i < 6; i++) {
      const cone = new T.ConeGeometry(1.7 - i * 0.23, 1.35, 11, 1, true);
      pine.add(
        cone,
        material(0x2f6b34, 'leaves', { side: T.DoubleSide }),
        0,
        2 + i * 0.62,
        0,
        1,
        1,
        1,
        0,
        i * 0.9,
        0
      );
    }

    // 3. Kelapa
    const palm = batcher(0.9);
    for (let i = 0; i < 8; i++) {
      palm.add(
        cyl(0.19 - i * 0.008, 0.23 - i * 0.008, 0.66),
        bark,
        i * i * 0.014,
        0.32 + i * 0.62,
        0,
        1,
        1,
        1,
        0,
        0,
        -i * 0.045
      );
    }
    const frond = new T.PlaneGeometry(0.75, 2.8, 2, 8);
    const p = frond.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const along = (p.getY(i) + 1.4) / 2.8;
      const x = p.getX(i) * (1 - along * 0.85);
      p.setXYZ(i, x, along * 2.8, along * along * 1.3 - Math.abs(x) * 0.35);
    }
    frond.computeVertexNormals();
    // pelepah: dimiringkan keluar lalu diputar mengelilingi batang
    for (let i = 0; i < 9; i++) {
      const bent = frond.clone();
      bent.rotateX(1.05 + (i % 3) * 0.2);
      palm.add(bent, palmLeaf, 0.72, 5, 0, 1, 1, 1, 0, (i / 9) * Math.PI * 2, 0);
    }
    for (let i = 0; i < 3; i++) {
      palm.add(
        new T.SphereGeometry(0.2, 8, 6),
        material(0x7a8f2a),
        0.7 + Math.cos(i * 2.1) * 0.24,
        4.85,
        Math.sin(i * 2.1) * 0.24
      );
    }
    return [broad.build(), pine.build(), palm.build()];
  }

  /**
   * trees: [{x, z, s}]. Pohon dikelompokkan per petak 110 m, agar petak yang jauh atau
   * di luar layar tidak digambar. Mengembalikan daftar petak { x, z, meshes }.
   */
  function plantTrees(scene, trees, height) {
    const SIZE = 110;
    const dummy = new T.Object3D();
    const chunks = new Map();
    trees.forEach((t, n) => {
      const cx = Math.floor(t.x / SIZE);
      const cz = Math.floor(t.z / SIZE);
      const key = `${cx},${cz}`;
      if (!chunks.has(key))
        chunks.set(key, { x: (cx + 0.5) * SIZE, z: (cz + 0.5) * SIZE, list: [], meshes: [] });
      chunks.get(key).list.push([t, n]);
    });
    const models = treeModels();
    chunks.forEach((chunk) => {
      models.forEach((parts, type) => {
        const mine = chunk.list.filter(([, n]) => [0, 1, 0, 1, 2][n % 5] === type);
        if (!mine.length) return;
        parts.forEach(([source, mat]) => {
          // data titik dipakai bersama; hanya batas bola yang berbeda per petak
          const geometry = new T.BufferGeometry();
          Object.keys(source.attributes).forEach((name) =>
            geometry.setAttribute(name, source.attributes[name])
          );
          geometry.boundingSphere = new T.Sphere(new T.Vector3(chunk.x, 5, chunk.z), SIZE * 0.8);
          const mesh = new T.InstancedMesh(geometry, mat, mine.length);
          mine.forEach(([t, n], i) => {
            dummy.position.set(t.x, height(t.x, t.z) - 0.1, t.z);
            dummy.scale.setScalar(t.s);
            dummy.rotation.y = n;
            dummy.updateMatrix();
            mesh.setMatrixAt(i, dummy.matrix);
          });
          scene.add(mesh);
          chunk.meshes.push(mesh);
        });
      });
    });
    return [...chunks.values()];
  }

  function grassTuft() {
    const position = [];
    for (let i = 0; i < 7; i++) {
      const angle = i * 2.4;
      const cx = Math.cos(angle) * 0.14;
      const cz = Math.sin(angle) * 0.14;
      const dx = Math.cos(angle + 1.57) * 0.035;
      const dz = Math.sin(angle + 1.57) * 0.035;
      position.push(cx - dx, -0.2, cz - dz, cx + dx, -0.2, cz + dz, cx * 2, 0.15 + (i % 3) * 0.1, cz * 2);
    }
    const g = new T.BufferGeometry();
    g.setAttribute('position', new T.Float32BufferAttribute(position, 3));
    // normal ke atas agar rumput tidak tampak gelap
    g.setAttribute(
      'normal',
      new T.Float32BufferAttribute(
        position.map((_, i) => (i % 3 === 1 ? 1 : 0)),
        3
      )
    );
    return g;
  }

  /* ================= DESA ================= */
  function sign(scene, text, x, y, z, ry) {
    const canvas = document.createElement('canvas');
    canvas.width = 512;
    canvas.height = 128;
    const g = canvas.getContext('2d');
    g.fillStyle = '#17324d';
    g.fillRect(0, 0, 512, 128);
    g.strokeStyle = '#f5d67b';
    g.lineWidth = 8;
    g.strokeRect(10, 10, 492, 108);
    g.fillStyle = '#fff';
    g.font = 'bold 52px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 256, 66, 460);
    const mesh = new T.Mesh(
      new T.PlaneGeometry(5, 1.15),
      new T.MeshBasicMaterial({ map: new T.CanvasTexture(canvas) })
    );
    mesh.position.set(x, y, z);
    mesh.rotation.y = ry;
    scene.add(mesh);
  }

  // [sisi jalan, posisi z, warna dinding, warna atap, nama toko, warna kanopi]
  const BUILDINGS = [
    [-1, -46, 0xf3dc94, 0xa63c2a],
    [-1, -30, 0xb9d6e3, 0x3d5d87],
    [-1, -12, 0xefe3c2, 0x4a5058, 'WARUNG BU SARI', 0xc0392b],
    [-1, 6, 0xeecbc9, 0x9a4a2c],
    [-1, 24, 0xc5e0c0, 0x7d5a2e],
    [-1, 42, 0xf2cba3, 0x7c3524],
    [1, -42, 0xd9cfe8, 0x5d4675],
    [1, -24, 0xe8e8e2, 0x4a5058, 'TOKO MAJU JAYA', 0x2563a8],
    [1, -4, 0xefc2b8, 0x8f2f24],
    [1, 24, 0xf1e6b5, 0x4a5058, 'KEDAI KOPI', 0x2f6b45],
    [1, 44, 0xc4e6dc, 0x2d6a62],
    // perluasan desa
    [-1, -112, 0xc4e6dc, 0x7c3524],
    [-1, -94, 0xf1e6b5, 0x3d5d87],
    [-1, -72, 0xe8e8e2, 0x4a5058, 'BENGKEL JAYA', 0xd9822b],
    [-1, 68, 0xd9cfe8, 0x9a4a2c],
    [-1, 90, 0xb9d6e3, 0xa63c2a],
    [-1, 112, 0xf3dc94, 0x2d6a62],
    [1, -104, 0xeecbc9, 0x5d4675],
    [1, -80, 0xc5e0c0, 0x8f2f24],
    [1, 70, 0xe8e8e2, 0x4a5058, 'APOTEK SEHAT', 0x2f9e6b],
    [1, 94, 0xf2cba3, 0x7d5a2e],
    [1, 114, 0xefe3c2, 0x3d5d87]
  ];
  const FIELDS = [-114, -98, -82, -66, -50, -34, -18, -2, 14, 30, 46, 62, 78, 94, 110];

  /** true bila titik ini jalan, trotoar, jalan setapak, bangunan, sawah, atau sumur. */
  function paved(x, z) {
    const ax = Math.abs(x);
    if (ax < 6.8) return true; // jalan + trotoar
    if (ax > 25.5 && ax < 28.5 && Math.abs(z) < 128) return true; // setapak belakang
    if (x > 28 && x < 37 && FIELDS.some((f) => Math.abs(z - f) < 7.4)) return true;
    if (Math.abs(x - 12) < 2 && Math.abs(z - 8) < 2) return true; // sumur
    if ((x > 0 && x < 28 && Math.abs(z - 12) < 1.5) || (x < 0 && x > -28 && Math.abs(z + 21) < 1.5))
      return true;
    return BUILDINGS.some(([side, bz]) => {
      if (Math.sign(x) !== side) return false;
      const dz = Math.abs(z - bz);
      return dz < 1.4 ? ax < 22 : ax > 11.5 && ax < 22 && dz < 5.5;
    });
  }

  /** Membangun desa. solid(x, z, lebar, panjang, tinggi) mendaftarkan tabrakan. */
  function village(scene, solid) {
    const world = batcher(0.5);
    const unit = new T.BoxGeometry(1, 1, 1);
    const box = (mat, x, y, z, w, h, d, rx, ry, rz) => world.add(unit, mat, x, y, z, w, h, d, rx, ry, rz);
    const cylinder = (mat, x, y, z, top, bottom, h) =>
      world.add(new T.CylinderGeometry(top, bottom, h, 10), mat, x, y, z);

    const white = material(0xf4f1ea);
    const wood = material(0x8a5a34, 'wood');
    const stone = material(0x9a958c, 'brick');
    const glass = material(0x7fb4cf, null, { roughness: 0.12, metalness: 0.55 });
    const dirt = material(0xffffff, 'dirt');
    const metal = material(0x2f353d, null, { roughness: 0.45, metalness: 0.7 });
    const paint = material(0xe9edf0);
    const yellow = material(0xf2c230);

    // Jalan 2 jalur, kerb, trotoar, marka
    box(material(0xffffff, 'asphalt'), 0, -0.04, 0, 9, 0.18, 262);
    [-1, 1].forEach((side) => {
      box(material(0xffffff, 'paving'), side * 5.3, -0.01, 0, 1.4, 0.18, 262);
      box(white, side * 4.55, 0.02, 0, 0.14, 0.18, 262);
      box(paint, side * 4.15, 0.06, 0, 0.12, 0.02, 262);
    });
    for (let z = -126; z <= 126; z += 6) box(yellow, 0, 0.06, z, 0.18, 0.02, 3);
    for (let x = -3.6; x <= 3.6; x += 1.2) box(paint, x, 0.065, 16, 0.6, 0.02, 3);

    // Jendela menghadap jalan: kusen, kaca, palang, ambang, daun jendela
    function windowAt(fx, side, y, z, w, h, shutter) {
      const out = fx - side * 0.05;
      box(white, out, y, z, 0.1, h + 0.18, w + 0.18);
      box(glass, out - side * 0.04, y, z, 0.06, h, w);
      box(white, out - side * 0.08, y, z, 0.05, h, 0.06);
      box(white, out - side * 0.08, y, z, 0.05, 0.06, w);
      box(stone, fx - side * 0.12, y - h / 2 - 0.13, z, 0.28, 0.09, w + 0.35);
      if (shutter)
        [-1, 1].forEach((o) =>
          box(shutter, out - side * 0.02, y, z + o * (w / 2 + 0.3), 0.09, h + 0.1, 0.36)
        );
    }

    function door(fx, side, z, mat) {
      box(white, fx - side * 0.04, 1.4, z, 0.1, 2.4, 1.44);
      box(mat, fx - side * 0.09, 1.34, z, 0.08, 2.24, 1.18);
      [0.7, 1.75].forEach((y) => box(mat, fx - side * 0.14, y, z, 0.05, 0.75, 0.82));
      world.add(new T.SphereGeometry(0.07, 8, 6), yellow, fx - side * 0.19, 1.25, z + 0.43);
      box(stone, fx - side * 0.45, 0.12, z, 0.9, 0.24, 1.8);
    }

    // Atap pelana: dua bidang genteng, segitiga dinding, dan bubungan
    function gableRoof(x, y, z, w, d, rise, roofMat, wallMat) {
      const half = w / 2 + 0.6;
      const slope = Math.atan2(rise, w / 2);
      const length = half / Math.cos(slope);
      [-1, 1].forEach((o) => {
        const cx = x + o * (half / 2);
        const cy = y + rise - (half / 2) * Math.tan(slope) + 0.1;
        box(roofMat, cx, cy, z, length, 0.16, d + 1, 0, 0, -o * slope);
      });
      const shape = new T.Shape();
      shape.moveTo(-w / 2, 0);
      shape.lineTo(w / 2, 0);
      shape.lineTo(0, rise);
      shape.lineTo(-w / 2, 0);
      const gable = new T.ExtrudeGeometry(shape, { depth: d, bevelEnabled: false });
      world.add(gable, wallMat, x, y, z - d / 2);
      box(metal, x, y + rise + 0.2, z, 0.28, 0.16, d + 1.1);
    }

    function building(side, z, wallColor, roofColor, shop, awningColor) {
      const x = side * 17;
      const w = 8;
      const d = shop ? 9 : 7.5;
      const h = shop ? 4.2 : 3.6;
      const fx = x - side * (w / 2);
      const wall = material(wallColor, 'plaster');
      const roof = material(roofColor, 'tile', { roughness: 0.7 });
      box(stone, x, 0.2, z, w + 0.24, 0.4, d + 0.24);
      box(wall, x, h / 2, z, w, h, d);
      [-1, 1].forEach((a) =>
        [-1, 1].forEach((b) => box(white, x + (a * w) / 2, h / 2, z + (b * d) / 2, 0.2, h, 0.2))
      );
      box(white, x, h, z, w + 0.2, 0.16, d + 0.2);
      solid(x, z, w, d, h + 2);
      door(fx, side, z, wood);

      if (shop) {
        box(roof, x, h + 0.25, z, w + 0.5, 0.34, d + 0.5);
        box(wall, fx + side * 0.1, h + 0.65, z, 0.3, 0.6, d);
        [-2.8, 2.8].forEach((o) => {
          windowAt(fx, side, 1.55, z + o, 2.3, 1.6);
          box(wood, fx - side * 0.6, 0.45, z + o, 0.75, 0.9, 2.1); // rak dagangan
          [0xd9482b, 0xf2a531, 0x69a83d, 0x8e5bb5].forEach((color, i) => {
            for (let k = 0; k < 3; k++)
              world.add(
                new T.SphereGeometry(0.13, 8, 6),
                material(color),
                fx - side * (0.38 + k * 0.22),
                1.02,
                z + o - 0.75 + i * 0.5
              );
          });
        });
        for (let i = 0; i < 12; i++) {
          const stripe = material(i % 2 ? 0xf4f1ea : awningColor);
          box(
            stripe,
            fx - side * 0.8,
            2.82,
            z - d / 2 + (i + 0.5) * (d / 12),
            1.7,
            0.09,
            d / 12,
            0,
            0,
            side * 0.2
          );
        }
        sign(scene, shop, fx - side * 0.12, 3.62, z, (-side * Math.PI) / 2);
      } else {
        gableRoof(x, h, z, w, d, 2.1, roof, wall);
        box(stone, x + 2, h + 1.7, z + 1.7, 0.65, 1.9, 0.65);
        box(metal, x + 2, h + 2.72, z + 1.7, 0.85, 0.14, 0.85);
        [-2.45, 2.45].forEach((o) => windowAt(fx, side, 1.9, z + o, 1.2, 1.25, wood));
        // teras beratap
        box(roof, fx - side * 0.85, 2.88, z, 1.9, 0.12, 3, 0, 0, side * 0.22);
        [-1.35, 1.35].forEach((o) => cylinder(white, fx - side * 1.55, 1.35, z + o, 0.07, 0.09, 2.7));
        // pot tanaman
        [-1.1, 1.1].forEach((o) => {
          cylinder(material(0xb5653a), fx - side * 0.55, 0.22, z + o, 0.24, 0.17, 0.44);
          world.add(clump(), material(0x4b8a34, 'leaves'), fx - side * 0.55, 0.62, z + o, 0.3, 0.3, 0.3);
        });
        // pagar depan dengan celah di jalan setapak
        for (let fz = -4.5; fz <= 4.5; fz += 0.45) {
          if (Math.abs(fz) <= 1.2) continue;
          box(white, side * 9, 0.43, z + fz, 0.06, 0.86, 0.13);
          world.add(new T.ConeGeometry(0.09, 0.15, 4), white, side * 9, 0.93, z + fz);
        }
        [-2.85, 2.85].forEach((o) => {
          [0.3, 0.68].forEach((y) => box(white, side * 9, y, z + o, 0.08, 0.08, 3.4));
          solid(side * 9, z + o, 0.2, 3.4, 0.9);
        });
      }
      const from = 6;
      const to = Math.abs(fx);
      box(dirt, side * ((from + to) / 2), 0.01, z, to - from, 0.1, 1.5);
    }

    // Daftar bangunan juga dipakai untuk mencegah rumput tumbuh di jalan setapaknya
    BUILDINGS.forEach((b) => building(...b));

    // Jalan setapak
    [-27, 27].forEach((x) => box(dirt, x, -0.01, 0, 1.6, 0.1, 252));
    box(dirt, 16.4, 0.01, 12, 21, 0.1, 1.6);
    box(dirt, -16.4, 0.01, -21, 21, 0.1, 1.6);

    // Sawah: pematang, air, rumpun padi
    const water = material(0x5f8f80, null, { roughness: 0.15, metalness: 0.5 });
    const rice = material(0x9cc83c, null, { side: T.DoubleSide });
    const tuft = grassTuft();
    FIELDS.forEach((z) => {
      box(dirt, 32.4, -0.03, z, 7.4, 0.14, 13.4);
      box(water, 32.4, 0, z, 6.8, 0.1, 12.8);
      [-1, 1].forEach((o) => box(dirt, 32.4 + o * 3.55, 0.1, z, 0.3, 0.2, 13.4));
      for (let x = -2.7; x <= 2.7; x += 0.9)
        for (let k = -5.8; k <= 5.8; k += 0.8)
          world.add(tuft, rice, 32.4 + x, 0.28, z + k, 1.1, 1.3, 1.1, 0, x + k, 0);
    });

    // Sumur
    cylinder(stone, 12, 0.5, 8, 1.2, 1.25, 1);
    world.add(new T.TorusGeometry(1.18, 0.13, 8, 20), stone, 12, 1, 8, 1, 1, 1, Math.PI / 2, 0, 0);
    cylinder(water, 12, 0.98, 8, 1.05, 1.05, 0.04);
    [-1, 1].forEach((o) => box(wood, 12 + o * 1.25, 1.6, 8, 0.18, 2.4, 0.18));
    world.add(
      new T.ConeGeometry(2, 0.9, 4),
      material(0x8a4a22, 'tile'),
      12,
      3.15,
      8,
      1,
      1,
      1,
      0,
      Math.PI / 4,
      0
    );
    solid(12, 8, 2.5, 2.5, 1.2);

    // Lampu jalan
    const lamp = material(0xfff2bf, null, { emissive: 0xffd978, emissiveIntensity: 0.5 });
    for (let z = -120; z <= 120; z += 17)
      [-1, 1].forEach((side) => {
        const x = side * 6.3;
        cylinder(metal, x, 2.1, z, 0.06, 0.11, 4.2);
        cylinder(metal, x, 0.15, z, 0.18, 0.24, 0.3);
        box(metal, x - side * 0.45, 4.18, z, 1, 0.08, 0.08);
        box(metal, x - side * 0.9, 4.12, z, 0.5, 0.13, 0.3);
        box(lamp, x - side * 0.9, 4.03, z, 0.4, 0.07, 0.22);
        solid(x, z, 0.25, 0.25, 4);
      });

    world.build().forEach(([geometry, mat]) => scene.add(new T.Mesh(geometry, mat)));

    // Dataran luas di bawah tepi dunia agar tidak ada celah sebelum gunung
    const plain = new T.Mesh(new T.CircleGeometry(900, 48), new T.MeshLambertMaterial({ color: 0x5f8f45 }));
    plain.rotation.x = -Math.PI / 2;
    plain.position.y = -6;
    plain.userData.noShadow = true;
    scene.add(plain);

    // Pegunungan jauh (tanpa kabut, warna kebiruan)
    const peak = new T.MeshLambertMaterial({ color: 0x6f93ad, flatShading: true, fog: false });
    for (let i = 0; i < 22; i++) {
      const angle = (i / 22) * Math.PI * 2;
      const tall = 22 + ((i * 37) % 23);
      const cone = new T.Mesh(new T.ConeGeometry(110, tall * 3, 9), peak);
      cone.position.set(Math.sin(angle) * 600, tall * 1.5 - 6, Math.cos(angle) * 600);
      cone.userData.noShadow = true;
      scene.add(cone);
    }
  }

  /* ================= KARAKTER ================= */
  const SKIN = [0xf1c7a3, 0xdca57c, 0xc68b63, 0xa56f4b];
  const HAIR = [0x1b1412, 0x3a2417, 0x6b4526, 0x111111];

  function part(parent, geometry, mat, x, y, z, sx = 1, sy = 1, sz = 1) {
    const mesh = new T.Mesh(geometry, mat);
    mesh.position.set(x, y, z);
    mesh.scale.set(sx, sy, sz);
    parent.add(mesh);
    return mesh;
  }
  function joint(parent, x, y, z) {
    const group = new T.Group();
    group.position.set(x, y, z);
    parent.add(group);
    return group;
  }

  /** Mengembalikan Group; userData berisi sendi untuk animasi. look = angka variasi. */
  function human(color, look) {
    // material milik sendiri agar aman dibuang saat pemain keluar
    const std = (c, roughness = 0.8) => new T.MeshStandardMaterial({ color: c, roughness, metalness: 0 });
    const shirt = std(color);
    const skin = std(SKIN[look % SKIN.length], 0.65);
    const hair = std(HAIR[(look >> 1) % HAIR.length], 0.6);
    const pants = std([0x25344d, 0x3b3b40, 0x5b4a38][look % 3]);
    const shoe = std(0x1d1d1f, 0.45);
    const eye = std(0x20140e, 0.25);
    const lips = std(0x9d5a50);

    const ball = (r) => new T.SphereGeometry(r, 16, 12);
    const tube = (top, bottom, h) => new T.CylinderGeometry(top, bottom, h, 12);
    const body = new T.Group();

    // badan: profil putar (pinggang ramping, bahu lebar)
    const profile = [
      [0.001, 0],
      [0.27, 0.02],
      [0.25, 0.2],
      [0.31, 0.5],
      [0.34, 0.68],
      [0.24, 0.8],
      [0.09, 0.86],
      [0.001, 0.87]
    ].map(([x, y]) => new T.Vector2(x, y));
    part(body, new T.LatheGeometry(profile, 18), shirt, 0, 1.12, 0, 1, 1, 0.66);
    part(body, ball(0.27), pants, 0, 1.12, 0, 1, 0.65, 0.68);
    part(body, tube(0.27, 0.27, 0.07), shoe, 0, 1.17, 0, 1.01, 1, 0.68); // sabuk

    // leher dan kepala
    part(body, tube(0.095, 0.11, 0.18), skin, 0, 2.01, 0);
    part(body, ball(0.25), skin, 0, 2.28, 0, 0.94, 1.08, 0.96);
    [-1, 1].forEach((s) => {
      part(body, ball(0.055), skin, s * 0.235, 2.27, 0, 0.6, 1, 0.8); // telinga
      part(body, ball(0.045), std(0xffffff, 0.3), s * 0.085, 2.31, 0.21, 1.1, 0.75, 0.5);
      part(body, ball(0.023), eye, s * 0.085, 2.31, 0.232);
      part(body, new T.BoxGeometry(0.1, 0.022, 0.03), hair, s * 0.088, 2.375, 0.222); // alis
    });
    part(body, ball(0.037), skin, 0, 2.24, 0.24, 0.8, 1.2, 1);
    part(body, new T.BoxGeometry(0.1, 0.022, 0.02), lips, 0, 2.155, 0.222);

    // rambut: tudung bola, dimiringkan ke belakang agar dahi terbuka
    const cap = new T.SphereGeometry(0.27, 18, 12, 0, Math.PI * 2, 0, Math.PI * 0.55);
    part(body, cap, hair, 0, 2.31, -0.015, 0.98, 1.08, 1.02).rotation.x = -0.38;
    if (look % 3 === 1) part(body, ball(0.2), hair, 0, 2.15, -0.12, 1.25, 1.25, 0.7); // rambut panjang
    if (look % 3 === 2) part(body, ball(0.12), hair, 0, 2.55, 0.1, 1.5, 0.7, 1.1); // jambul

    function arm(s) {
      const shoulder = joint(body, s * 0.39, 1.82, 0);
      part(shoulder, ball(0.12), shirt, -s * 0.02, 0, 0);
      part(shoulder, tube(0.095, 0.075, 0.42), shirt, s * 0.015, -0.2, 0);
      const elbow = joint(shoulder, s * 0.025, -0.42, 0);
      part(elbow, ball(0.073), skin, 0, 0, 0);
      part(elbow, tube(0.072, 0.048, 0.4), skin, 0, -0.2, 0);
      part(elbow, ball(0.075), skin, 0, -0.45, 0, 0.7, 1.15, 0.95);
      return [shoulder, elbow];
    }
    function leg(s) {
      const hip = joint(body, s * 0.15, 1.1, 0);
      part(hip, tube(0.14, 0.1, 0.54), pants, 0, -0.26, 0);
      const knee = joint(hip, 0, -0.53, 0);
      part(knee, ball(0.1), pants, 0, 0, 0);
      part(knee, tube(0.1, 0.072, 0.48), pants, 0, -0.24, 0);
      part(knee, ball(0.12), shoe, 0, -0.51, 0.07, 0.85, 0.62, 1.55);
      return [hip, knee];
    }
    const [armL, elbowL] = arm(-1);
    const [armR, elbowR] = arm(1);
    const [legL, kneeL] = leg(-1);
    const [legR, kneeR] = leg(1);
    body.userData = { phase: 0, armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR };
    return body;
  }

  /** anim: 0 diam, 1 jalan, 2 lari, 3 lompat. Rotasi X negatif = ke depan. */
  function animate(group, anim, dt, t) {
    const u = group.userData;
    let legs = [0, 0];
    let knees = [0.03, 0.03];
    let arms = [Math.sin(t * 2) * 0.05, -Math.sin(t * 2) * 0.05];
    let elbows = [-0.12, -0.12];
    if (anim === 1 || anim === 2) {
      const run = anim === 2;
      u.phase += dt * (run ? 12 : 7.5);
      const swing = Math.sin(u.phase) * (run ? 0.95 : 0.55);
      const lift = Math.cos(u.phase);
      const bend = run ? 1.5 : 0.85;
      legs = [swing, -swing];
      knees = [Math.max(0, -lift) * bend + 0.05, Math.max(0, lift) * bend + 0.05];
      arms = [-swing * 0.85, swing * 0.85];
      elbows = run ? [-1.3, -1.3] : [-0.35, -0.35];
    } else if (anim === 3) {
      legs = [-0.65, 0.15];
      knees = [1.1, 0.6];
      arms = [-2.3, -2.3];
      elbows = [-0.4, -0.4];
    }
    u.legL.rotation.x = legs[0];
    u.legR.rotation.x = legs[1];
    u.kneeL.rotation.x = knees[0];
    u.kneeR.rotation.x = knees[1];
    u.armL.rotation.x = arms[0];
    u.armR.rotation.x = arms[1];
    u.elbowL.rotation.x = elbows[0];
    u.elbowR.rotation.x = elbows[1];
  }

  /** Sosok Hitam: siluet tinggi hitam, lengan panjang, mata putih menyala (terlihat menembus kabut). */
  function shadowFigure() {
    const g = new T.Group();
    const black = new T.MeshLambertMaterial({ color: 0x030303 });
    const part = (geo, x, y, z, parent) => {
      const m = new T.Mesh(geo, black);
      m.position.set(x, y, z);
      m.userData.noShadow = true;
      (parent || g).add(m);
      return m;
    };
    part(new T.CylinderGeometry(0.42, 0.62, 2.5, 8), 0, 2.1, 0); // badan
    part(new T.SphereGeometry(0.44, 12, 10), 0, 3.6, 0).scale.set(0.9, 1.25, 0.95); // kepala lonjong
    [0.11, 0.11].forEach((r, n) => {
      const eye = new T.Mesh(new T.SphereGeometry(0.075, 8, 6), new T.MeshBasicMaterial({ color: 0xffffff, fog: false }));
      eye.position.set(n ? 0.17 : -0.17, 3.68, 0.38);
      eye.scale.set(1, 1.5, 0.5);
      g.add(eye);
    });
    const arms = [-1, 1].map((side) => {
      const a = new T.Group();
      a.position.set(side * 0.55, 3.0, 0);
      part(new T.CylinderGeometry(0.07, 0.11, 2.6, 6), 0, -1.3, 0, a);
      part(new T.ConeGeometry(0.13, 0.55, 5), 0, -2.85, 0, a).rotation.x = Math.PI;
      g.add(a);
      return a;
    });
    const legs = [-1, 1].map((side) => {
      const l = new T.Group();
      l.position.set(side * 0.22, 1.0, 0);
      part(new T.CylinderGeometry(0.1, 0.15, 1.9, 6), 0, -0.45, 0, l);
      g.add(l);
      return l;
    });
    g.userData.tick = (t, moving) => { // goyangan tubuh, lengan menjuntai
      const w = moving ? 1 : 0.2;
      arms[0].rotation.z = 0.12 + Math.sin(t * 2.1) * 0.08 * w;
      arms[1].rotation.z = -0.12 - Math.sin(t * 2.1 + 1) * 0.08 * w;
      arms[0].rotation.x = Math.sin(t * 5) * 0.3 * w;
      arms[1].rotation.x = -Math.sin(t * 5) * 0.3 * w;
      legs[0].rotation.x = Math.sin(t * 5) * 0.5 * w;
      legs[1].rotation.x = -Math.sin(t * 5) * 0.5 * w;
      g.children[1].rotation.z = Math.sin(t * 1.3) * 0.08;
    };
    return g;
  }

  window.Models = { material, tex: getTex, texBox, scaleUV, plantTrees, grassTuft, village, paved, human, animate, shadowFigure, BUILDINGS };
})();
