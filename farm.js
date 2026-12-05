/*
 * farm.js — sistem tani: lahan, bibit, tanam, pupuk, panen, jual.
 * Semua uang dan kepemilikan dihitung di database (lihat setup.sql); file ini hanya menampilkan.
 * Dipakai game.js lewat window.Farm.create().
 */
(function () {
  'use strict';

  const SEEDS = {
    ciherang: { name: 'Ciherang', price: 2000, grow: 60 },
    pandan: { name: 'Pandan Wangi', price: 5000, grow: 180 },
    hitam: { name: 'Beras Hitam', price: 12000, grow: 420 }
  };
  const FERTILIZER = 1500;
  const SHOP = { x: 11.2, z: -24 };
  const WARUNG = { x: -11.2, z: -12 };

  // 96 petak: 48 di barat dan 48 di timur desa. Rumus id harus sama dengan setup.sql.
  const PLOTS = Array.from({ length: 96 }, (_, id) => {
    const side = id < 48 ? -1 : 1;
    const column = (id % 48) % 6;
    const row = Math.floor((id % 48) / 6);
    return { id, x: side * (52 + column * 14), z: -52.5 + row * 15, price: 25000 - column * 2000 };
  });

  const rupiah = (n) => 'Rp ' + Number(n).toLocaleString('id-ID');

  function create({ scene, toast }) {
    const T = window.THREE;
    const $ = (id) => document.getElementById(id);
    const M = window.Models;
    let client = null;
    let account = null; // { name, pass }
    let state = null; // jawaban terakhir dari database
    let fetchedAt = 0;
    let busy = false;
    let pollTimer = 0;
    let panelKey = '';

    /* ---------- dunia ---------- */
    const unit = new T.BoxGeometry(1, 1, 1);
    function box(parent, material, x, y, z, w, h, d) {
      const mesh = new T.Mesh(unit, material);
      mesh.position.set(x, y, z);
      mesh.scale.set(w, h, d);
      mesh.receiveShadow = true;
      parent.add(mesh);
      return mesh;
    }
    const soil = M.material(0x7a5635, 'dirt');
    const path = M.material(0xffffff, 'dirt');
    const wood = M.material(0x8a5a34, 'wood');
    const young = M.material(0x5fb33c, null, { side: T.DoubleSide });
    const ripe = M.material(0xe0b62f, null, { side: T.DoubleSide });
    const tuft = M.grassTuft();
    const dummy = new T.Object3D();

    [-1, 1].forEach((side) => {
      box(scene, path, side * 77, -0.02, 0, 100, 0.1, 2.4); // jalan utama ke sawah
      for (let c = 0; c < 6; c++) box(scene, path, side * (45 + c * 14), -0.03, 0, 1.6, 0.1, 122);
    });

    const views = PLOTS.map((plot) => {
      const group = new T.Group();
      group.position.set(plot.x, 0, plot.z);
      box(group, soil, 0, -0.01, 0, 11, 0.12, 12);
      [-1, 1].forEach((a) => [-1, 1].forEach((b) => box(group, wood, a * 5.5, 0.4, b * 6, 0.18, 0.8, 0.18)));
      const crop = new T.InstancedMesh(tuft, young, 80);
      for (let i = 0; i < 80; i++) {
        dummy.position.set(-4.5 + (i % 8) * 1.28, 0.2, -5 + Math.floor(i / 8) * 1.1);
        dummy.rotation.y = i;
        dummy.updateMatrix();
        crop.setMatrixAt(i, dummy.matrix);
      }
      crop.visible = false;
      group.add(crop);
      scene.add(group);
      return { group, crop, sign: null, label: '' };
    });

    // Papan nama di tepi petak
    function setSign(view, text, color) {
      if (view.label === text + color) return;
      view.label = text + color;
      if (view.sign) {
        view.group.remove(view.sign);
        view.sign.material.map.dispose();
        view.sign.material.dispose();
      }
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 64;
      const g = canvas.getContext('2d');
      g.fillStyle = color;
      g.fillRect(0, 0, 256, 64);
      g.fillStyle = '#fff';
      g.font = 'bold 28px sans-serif';
      g.textAlign = 'center';
      g.textBaseline = 'middle';
      g.fillText(text, 128, 33, 244);
      view.sign = new T.Sprite(new T.SpriteMaterial({ map: new T.CanvasTexture(canvas) }));
      view.sign.scale.set(3.2, 0.8, 1);
      view.sign.position.set(0, 1.9, 6.2);
      view.group.add(view.sign);
    }

    [SHOP, WARUNG].forEach((point) => {
      const ring = new T.Mesh(
        new T.CylinderGeometry(1, 1, 5, 20, 1, true),
        new T.MeshBasicMaterial({ color: 0xffd43b, transparent: true, opacity: 0.25, side: T.DoubleSide, depthWrite: false })
      );
      ring.position.set(point.x, 2.5, point.z);
      scene.add(ring);
    });

    /* ---------- data ---------- */
    const plotData = (id) => state && state.plots.find((p) => p.id === id);
    const age = (data) => data.age + (performance.now() - fetchedAt) / 1000;
    const own = (inventory) => Number((state.inv || {})[inventory]) || 0;

    function drawPlots() {
      const byId = new Map(state.plots.map((p) => [p.id, p]));
      PLOTS.forEach((plot) => {
        const view = views[plot.id];
        const data = byId.get(plot.id);
        view.crop.visible = !!(data && SEEDS[data.seed]);
        if (view.crop.visible) {
          const growth = Math.min(1, age(data) / SEEDS[data.seed].grow);
          view.crop.scale.set(1, 0.4 + growth * 1.8, 1);
          view.crop.material = growth >= 1 ? ripe : young;
        }
        if (!data) setSign(view, `DIJUAL ${rupiah(plot.price)}`, '#475569');
        else setSign(view, data.owner, data.owner === state.name ? '#15803d' : '#1d4ed8');
      });
    }

    async function call(action, item = null, plot = null) {
      if (!client) client = window.supabase.createClient(window.SUPABASE_URL, window.SUPABASE_KEY);
      const { data, error } = await client.rpc('farm', {
        p_name: account.name,
        p_pass: account.pass,
        p_action: action,
        p_item: item,
        p_plot: plot
      });
      if (error) {
        const missing = error.code === 'PGRST202';
        throw new Error(missing ? 'Database belum disiapkan: jalankan setup.sql di Supabase.' : error.message);
      }
      state = data;
      fetchedAt = performance.now();
      drawPlots();
    }

    async function act(action, item, plot, message) {
      if (busy || !account) return;
      busy = true;
      try {
        await call(action, item, plot);
        if (message) toast(message);
      } catch (e) {
        toast(e.message);
      }
      busy = false;
      panelKey = '';
    }

    /* ---------- panel aksi ---------- */
    function actionsAt(position) {
      const near = (p, rx, rz) => Math.abs(position.x - p.x) < rx && Math.abs(position.z - p.z) < rz;
      if (near(SHOP, 2.2, 2.2)) {
        const list = Object.entries(SEEDS).map(([key, seed]) => [
          `Bibit ${seed.name} · ${rupiah(seed.price)} (punya ${own(key)})`,
          () => act('buy_item', key, null, `Beli bibit ${seed.name}`)
        ]);
        list.push([`Pupuk · ${rupiah(FERTILIZER)} (punya ${own('pupuk')})`, () => act('buy_item', 'pupuk', null, 'Beli pupuk')]);
        return { title: 'Toko Maju Jaya', list };
      }
      if (near(WARUNG, 2.2, 2.2)) {
        const kg = Object.keys(SEEDS).reduce((sum, key) => sum + own('gabah_' + key), 0);
        return { title: `Warung Bu Sari · gabahmu ${kg} kg`, list: [['Jual semua gabah', () => act('sell', null, null, 'Gabah terjual!')]] };
      }
      const plot = PLOTS.find((p) => near(p, 5.5, 6));
      if (!plot) return null;
      const data = plotData(plot.id);
      if (!data) {
        return {
          title: `Lahan #${plot.id + 1} dijual`,
          list: [[`Beli lahan · ${rupiah(plot.price)}`, () => act('buy_plot', null, plot.id, 'Lahan jadi milikmu!')]]
        };
      }
      if (data.owner !== state.name) return { title: `Sawah milik ${data.owner}`, list: [] };
      if (!SEEDS[data.seed]) {
        const list = Object.entries(SEEDS)
          .filter(([key]) => own(key) > 0)
          .map(([key, seed]) => [`Tanam ${seed.name} (${own(key)})`, () => act('plant', key, plot.id, 'Bibit ditanam')]);
        return { title: list.length ? 'Sawahmu kosong' : 'Beli bibit dulu di Toko Maju Jaya', list };
      }
      const left = Math.ceil(SEEDS[data.seed].grow - age(data));
      const list = [];
      if (left <= 0) list.push(['🌾 Panen', () => act('harvest', null, plot.id, 'Panen berhasil! Jual di Warung Bu Sari')]);
      if (!data.fert && own('pupuk') > 0) list.push(['Beri pupuk (+50% hasil)', () => act('fertilize', null, plot.id, 'Dipupuk')]);
      const status = left <= 0 ? 'siap panen' : `matang ${left} dtk lagi`;
      return { title: `${SEEDS[data.seed].name}: ${status}${data.fert ? ' · dipupuk' : ''}`, list };
    }

    function drawPanel(position) {
      const panel = $('farmPanel');
      const info = state && actionsAt(position);
      panel.classList.toggle('hidden', !info);
      if (!info) return (panelKey = '');
      // tombol hanya dibuat ulang bila susunannya berubah, supaya sentuhan tidak hilang
      const key = info.list.map(([label]) => label).join('|');
      if (key !== panelKey || !panel.firstChild) {
        panelKey = key;
        panel.textContent = '';
        panel.appendChild(document.createElement('b'));
        info.list.forEach(([label, run]) => {
          const button = document.createElement('button');
          button.className = 'btn small';
          button.textContent = label;
          button.onclick = run;
          panel.appendChild(button);
        });
      }
      panel.firstChild.textContent = info.title;
    }

    let slow = 0;
    function update(position, dt) {
      if (!state) return;
      pollTimer += dt;
      if (pollTimer > 6 && !busy) {
        pollTimer = 0;
        call('view').catch((e) => toast(e.message));
      }
      slow += dt;
      if (slow < 0.25) return;
      slow = 0;
      // petak yang jauh tidak digambar supaya HP tetap ringan
      views.forEach((view, id) => {
        view.group.visible = Math.hypot(PLOTS[id].x - position.x, PLOTS[id].z - position.z) < 75;
      });
      drawPlots();
      drawPanel(position);
      $('jobInfo').textContent = `💰 ${rupiah(state.money)}`;
    }

    return {
      update,
      money: () => (state ? state.money : 0),
      async login(name, pass) {
        account = { name, pass };
        await call('login');
      },
      reset() {
        $('farmPanel').classList.add('hidden');
        panelKey = '';
      }
    };
  }

  window.Farm = { create };
})();
