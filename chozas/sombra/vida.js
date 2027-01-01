'use strict';
// El pueblo con vida (modo sombra): vecinos de época, palomas, guardias que vigilan y el ojo de sigilo.
// Todas las personas se dibujan con unas pocas mallas repetidas (InstancedMesh) para no cargar el móvil.
function crearVida({ son, alPillar }) {
  const az = (() => { let s = 4177; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const V = THREE.Vector3, col = new THREE.Color();

  // ---------- por dónde se puede andar ----------
  const muro = (x, z, m) => cerca(x, z).some(e => {
    if (e.r.length !== 2) return false;
    const [[ax, az_], [bx, bz]] = e.r, dx = bx - ax, dz = bz - az_;
    const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az_) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * s, z - az_ - dz * s) < m;
  });
  const libre = (x, z) => !ocupado(x, z) && !muro(x, z, 0.35);
  function recta(ax, az_, bx, bz) {
    const d = Math.hypot(bx - ax, bz - az_), n = Math.ceil(d / 0.6);
    for (let i = 1; i < n; i++) if (!libre(ax + (bx - ax) * i / n, az_ + (bz - az_) * i / n)) return false;
    return true;
  }

  // ---------- red de calles, para que cada uno tenga su recorrido ----------
  const nodos = [];
  const nodo = (x, z) => {
    let n = nodos.find(q => Math.abs(q.x - x) < 1.5 && Math.abs(q.z - z) < 1.5);
    if (!n) nodos.push(n = { x, z, u: new Set() });
    return n;
  };
  for (const c of calles) for (let i = 0, ant = null; i < c.p.length; i++) {
    const [x, z] = c.p[i];
    const n = nodo(x, z);
    if (ant && ant !== n) { n.u.add(ant); ant.u.add(n); }
    ant = n;
  }
  const cercano = (x, z) => nodos.reduce((m, n) => (n.x - x) ** 2 + (n.z - z) ** 2 < (m.x - x) ** 2 + (m.z - z) ** 2 ? n : m);
  function camino(x0, z0, x1, z1) {   // el más corto por las calles
    const a = cercano(x0, z0), b = cercano(x1, z1), d = new Map([[a, 0]]), de = new Map(), pend = new Set([a]);
    while (pend.size) {
      let n = null; for (const q of pend) if (!n || d.get(q) < d.get(n)) n = q;
      if (n === b) break;
      pend.delete(n);
      for (const v of n.u) {
        const l = d.get(n) + Math.hypot(v.x - n.x, v.z - n.z);
        if (!d.has(v) || l < d.get(v)) { d.set(v, l); de.set(v, n); pend.add(v); }
      }
    }
    const r = [];
    for (let n = b; n; n = de.get(n)) r.unshift([n.x, n.z]);
    return r.filter(([x, z]) => !ocupado(x, z));
  }
  function ronda(puntos) {            // recorrido de ida y vuelta pasando por varios sitios
    const r = [];
    for (let i = 0; i + 1 < puntos.length; i++) for (const p of camino(...puntos[i], ...puntos[i + 1])) {
      const u = r[r.length - 1];
      if (!u || Math.hypot(u[0] - p[0], u[1] - p[1]) > 0.5) r.push(p);
    }
    return r.length > 1 ? r : puntos;
  }

  // ---------- zonas prohibidas ----------
  const ZONAS = [{ x: 6, z: -87, r: 9, nombre: 'el Ayuntamiento' }, { x: 55, z: 123, r: 12, nombre: 'la iglesia' },
    { x: -384, z: 494, r: 13, nombre: 'el Centro de salud' }, { x: 576, z: -180, r: 14, nombre: 'la fuente de la entrada' }, { x: 250, z: 89, r: 11, nombre: 'la Casa de la Cultura' }];
  {
    const p = [], postes = [];
    for (const q of ZONAS) {
      const n = 60;
      for (let i = 0; i < n; i++) {
        const a = i / n * 6.283, b = (i + 0.65) / n * 6.283;
        const en = (ang, r) => { const x = q.x + Math.cos(ang) * r, z = q.z + Math.sin(ang) * r; return [x, PISO(x, z) + 0.07, z, x, z]; };
        const v = [en(a, q.r - 0.22), en(a, q.r + 0.22), en(b, q.r + 0.22), en(b, q.r - 0.22)];
        if (ocupado(v[0][3], v[0][4])) continue;
        for (const k of [0, 2, 1, 0, 3, 2]) p.push(v[k][0], v[k][1], v[k][2]);
        if (i % 10 === 0) postes.push([v[0][0], v[0][1], v[0][2]]);
      }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    scene.add(new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xd8342c, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide })));
    const banderin = unir([
      [new THREE.CylinderGeometry(0.05, 0.06, 1.5, 5), 0x3a2c1c, 0, 0.75, 0],
      [new THREE.BoxGeometry(0.5, 0.34, 0.03), 0xb3231c, 0.26, 1.3, 0]
    ]);
    const m = new THREE.InstancedMesh(banderin, new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x2a0806 }), postes.length);
    const o = new THREE.Object3D();
    postes.forEach(([x, y, z], i) => { o.position.set(x, y, z); o.rotation.y = i; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
    m.frustumCulled = false; scene.add(m);
  }
  const enZona = (x, z) => ZONAS.find(q => Math.hypot(x - q.x, z - q.z) < q.r);

  // ---------- piezas de las personas ----------
  function unir(trozos) {             // varias formas con su color en una sola malla
    const p = [], n = [], c = [];
    for (const [geo, color, x = 0, y = 0, z = 0, rx = 0, rz = 0] of trozos) {
      const g = geo.index ? geo.toNonIndexed() : geo;
      if (rx) g.rotateX(rx);
      if (rz) g.rotateZ(rz);
      g.translate(x, y, z);
      p.push(...g.attributes.position.array); n.push(...g.attributes.normal.array);
      col.set(color);
      for (let i = 0; i < g.attributes.position.count; i++) c.push(col.r, col.g, col.b);
    }
    const r = new THREE.BufferGeometry();
    r.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    r.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3));
    r.setAttribute('color', new THREE.Float32BufferAttribute(c, 3));
    return r;
  }
  const caja = (w, h, d) => new THREE.BoxGeometry(w, h, d), tubo = (a, b, h, n = 7) => new THREE.CylinderGeometry(a, b, h, n);
  const PIEL = 0xd8a47e;
  const FORMAS = {
    pierna: unir([[tubo(0.1, 0.075, 0.74, 6), 0xffffff, 0, -0.37, 0], [caja(0.17, 0.16, 0.3), 0x3a3030, 0, -0.78, 0.05]]),
    torso: unir([[tubo(0.23, 0.29, 0.72), 0xffffff, 0, 1.14, 0], [tubo(0.285, 0.29, 0.08), 0x4a3a2a, 0, 0.9, 0], [tubo(0.1, 0.22, 0.09), 0xeeeeee, 0, 1.52, 0]]),
    brazo: unir([[tubo(0.08, 0.065, 0.56, 6), 0xffffff, 0, -0.26, 0]]),
    mano: unir([[caja(0.09, 0.13, 0.1), PIEL, 0, -0.6, 0]]),
    cabeza: unir([[new THREE.SphereGeometry(0.17, 10, 8), PIEL, 0, 1.72, 0], [caja(0.035, 0.03, 0.02), 0x241a14, -0.065, 1.75, 0.16], [caja(0.035, 0.03, 0.02), 0x241a14, 0.065, 1.75, 0.16],
      [caja(0.04, 0.07, 0.04), 0xc99070, 0, 1.7, 0.17], [new THREE.SphereGeometry(0.178, 8, 6, 0, 6.283, 0, 1.25), 0x2e2118, 0, 1.735, -0.015, -0.35]]),
    falda: unir([[tubo(0.25, 0.44, 0.86, 9), 0xffffff, 0, 0.53, 0]]),
    delantal: unir([[caja(0.3, 0.6, 0.02), 0xd9d0bd, 0, 0.62, 0.355, -0.22]]),
    sombrero: unir([[tubo(0.34, 0.34, 0.03, 12), 0xffffff, 0, 1.84, 0], [tubo(0.13, 0.18, 0.17, 10), 0xffffff, 0, 1.93, 0], [tubo(0.182, 0.184, 0.035, 10), 0x2a1c12, 0, 1.87, 0]]),
    panuelo: unir([[new THREE.SphereGeometry(0.19, 10, 7, 0, 6.283, 0, 1.7), 0xffffff, 0, 1.735, -0.02, -0.45], [caja(0.2, 0.26, 0.06), 0xffffff, 0, 1.6, -0.17, 0.25]]),
    casco: unir([[new THREE.SphereGeometry(0.2, 10, 6, 0, 6.283, 0, 1.55), 0x9aa2ac, 0, 1.78, 0], [tubo(0.31, 0.31, 0.035, 12), 0x7d858f, 0, 1.79, 0], [caja(0.03, 0.14, 0.34), 0x9aa2ac, 0, 1.98, 0]]),
    alabarda: unir([[tubo(0.025, 0.025, 2.3, 5), 0x5a4026, 0, 1.15, 0], [tubo(0.001, 0.075, 0.36, 4), 0xc8d0da, 0, 2.46, 0], [caja(0.24, 0.2, 0.025), 0xaab2bc, 0.12, 2.15, 0]])
  };

  // ---------- quién es quién ----------
  const gente = [];
  const TELA = [0x8a5a3a, 0x6b6f52, 0x7a4a4a, 0x4d5a75, 0x9c8458, 0x5f4a6b, 0x7d7468, 0xa0644a];
  const PANT = [0x4a4038, 0x35363f, 0x56463a, 0x3e4436];
  const de = l => l[az() * l.length | 0];
  const alguien = o => Object.assign({ x: 0, z: 0, a: az() * 6.28, fase: az() * 6, anda: 0, para: 0, vel: 0.9 + az() * 0.45, i: 0, dir: 1, ruta: null, casa: null, alto: 0.94 + az() * 0.12 }, o);
  // paseantes de la plaza: van de un punto libre a otro
  function sitio(casa) {
    for (let i = 0; i < 40; i++) {
      const a = az() * 6.283, r = Math.sqrt(az()) * casa.r, x = casa.x + Math.cos(a) * r, z = casa.z + Math.sin(a) * r;
      if (libre(x, z) && !muro(x, z, 0.8)) return [x, z];
    }
    return null;
  }
  for (const casa of [{ x: 6, z: -68, r: 15, n: 9 }, { x: 22, z: -44, r: 11, n: 3 }, { x: 14, z: 5, r: 14, n: 3 }, { x: 55, z: 128, r: 16, n: 2 }])
    for (let k = 0; k < casa.n; k++) {
      const p = sitio(casa); if (!p) continue;
      gente.push(alguien({ x: p[0], z: p[1], casa, mujer: az() < 0.45 }));
    }
  // los que van por las calles, cada uno con su recorrido
  for (const pts_ of [[[-60, -140], [30, -98], [110, -75]], [[23, -40], [80, 2], [130, 40]], [[-4, -90], [-60, -150]], [[32, 125], [-30, 80], [-70, 60]],
    [[24, -40], [23, 10], [35, 80], [32, 123]], [[100, -70], [80, 2], [70, 60]], [[-5, -75], [23, -40]]]) {
    const ruta = ronda(pts_), i = az() * (ruta.length - 1) | 0;
    gente.push(alguien({ x: ruta[i][0], z: ruta[i][1], ruta, i, mujer: az() < 0.45 }));
  }
  // guardias: dos por zona prohibida y tres de ronda
  for (const pts_ of [[[-3, -90], [23, -77]], [[10, -95], [-40, -130]], [[34, 124], [80, 123]], [[80, 123], [70, 60]],
    [[24, -41], [80, 2]], [[30, -98], [110, -75]], [[23, 10], [35, 80]]]) {
    const ruta = ronda(pts_), i = az() * (ruta.length - 1) | 0;
    gente.push(alguien({ x: ruta[i][0], z: ruta[i][1], ruta, i, guardia: true, vel: 1.25, alto: 1.06, ojo: 0, estado: 'ronda', sinVer: 0, vuelta: null }));
  }
  // y por el resto del pueblo: dos guardias en las zonas rojas de fuera de la plaza y uno en cada sitio con uvas
  const lejos = [...ZONAS.slice(2).map(q => ({ x: q.x, z: q.z, n: 2 })),
    ...sitios.filter(s => Math.hypot(s.x - 30, s.z) > 150 && !ZONAS.some(q => Math.hypot(s.x - q.x, s.z - q.z) < 60)).map(s => ({ x: s.x, z: s.z, n: 1 }))];
  for (const q of lejos) {
    const junto = nodos.filter(p => Math.hypot(p.x - q.x, p.z - q.z) < 45 && !ocupado(p.x, p.z)).sort((a, b) => Math.atan2(a.z - q.z, a.x - q.x) - Math.atan2(b.z - q.z, b.x - q.x));
    if (junto.length < 2) continue;
    for (let k = 0; k < q.n; k++) {
      const a = junto[k % junto.length], b = junto[(k + (junto.length >> 1)) % junto.length];
      const ruta = ronda([[a.x, a.z], [q.x, q.z], [b.x, b.z]]), i = k * (ruta.length - 1) / q.n | 0;
      gente.push(alguien({ x: ruta[i][0], z: ruta[i][1], ruta, i, guardia: true, vel: 1.25, alto: 1.06, ojo: 0, estado: 'ronda', sinVer: 0, vuelta: null }));
    }
    const a = junto[0];
    gente.push(alguien({ x: a.x, z: a.z, ruta: ronda([[a.x, a.z], [q.x, q.z]]), i: 0, mujer: az() < 0.5 }));
  }
  const guardias = gente.filter(g => g.guardia);
  for (const g of gente) { g.y = PISO(g.x, g.z); g.inicio = { x: g.x, z: g.z, i: g.i, dir: g.dir }; }

  const mat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x111111 });
  const NADA = new THREE.Matrix4().makeScale(0, 0, 0), M = {};
  const DOBLE = ['pierna', 'brazo', 'mano'];
  for (const k in FORMAS) {
    const n = gente.length * (DOBLE.includes(k) ? 2 : 1), m = M[k] = new THREE.InstancedMesh(FORMAS[k], mat, n);
    m.frustumCulled = false; m.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(m);
    for (let i = 0; i < n; i++) m.setMatrixAt(i, NADA);
  }
  gente.forEach((g, i) => {
    const ropa = g.guardia ? 0x8e1f22 : de(TELA), abajo = g.guardia ? 0x2c2a33 : de(PANT);
    const pinta = (k, j, c) => M[k].setColorAt(j, col.set(c));
    for (let l = 0; l < 2; l++) { pinta('pierna', i * 2 + l, abajo); pinta('brazo', i * 2 + l, ropa); pinta('mano', i * 2 + l, 0xffffff); }
    pinta('torso', i, ropa); pinta('cabeza', i, 0xffffff); pinta('falda', i, g.mujer ? de(TELA) : 0xffffff); pinta('delantal', i, 0xffffff);
    pinta('sombrero', i, de([0x6a5330, 0x3a2c22, 0xb39a5c])); pinta('panuelo', i, de([0xd7ccb4, 0x8a3a34, 0x4a5a6a])); pinta('casco', i, 0xffffff); pinta('alabarda', i, 0xffffff);
    g.sombrero = !g.guardia && !g.mujer && az() < 0.8;
  });
  // faroles de los guardias
  const pf = new Float32Array(guardias.length * 3);
  const farolG = new THREE.BufferGeometry(); farolG.setAttribute('position', new THREE.BufferAttribute(pf, 3));
  const faroles = new THREE.Points(farolG, new THREE.PointsMaterial({ map: brillo, color: 0xffb860, size: 1.5, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
  faroles.frustumCulled = false; scene.add(faroles);

  // ---------- dibujar a una persona en su sitio ----------
  const base = new THREE.Matrix4(), local = new THREE.Matrix4(), fin = new THREE.Matrix4();
  const q = new THREE.Quaternion(), e = new THREE.Euler(), uno = new V(1, 1, 1), pos_ = new V(), esc = new V();
  const pieza_ = (k, i, x, y, z, rx, rz = 0) => { local.compose(pos_.set(x, y, z), q.setFromEuler(e.set(rx, 0, rz)), uno); fin.multiplyMatrices(base, local); M[k].setMatrixAt(i, fin); };
  const quieta_ = (k, i, si) => M[k].setMatrixAt(i, si ? base : NADA);
  function dibuja(g, i, ver) {
    if (!ver) {
      for (const k in M) if (DOBLE.includes(k)) { M[k].setMatrixAt(i * 2, NADA); M[k].setMatrixAt(i * 2 + 1, NADA); } else M[k].setMatrixAt(i, NADA);
      return;
    }
    const paso = Math.sin(g.fase) * 0.62 * g.anda;
    base.compose(pos_.set(g.x, g.y + Math.abs(Math.cos(g.fase)) * 0.035 * g.anda, g.z), q.setFromEuler(e.set(0, g.a, 0)), esc.set(g.alto, g.alto, g.alto));
    for (const [l, s] of [[0, 1], [1, -1]]) {
      pieza_('pierna', i * 2 + l, s * 0.12, 0.85, 0, paso * s);
      const lleva = g.guardia && s < 0;
      const ang = lleva ? -0.25 : -paso * s * 0.8;
      pieza_('brazo', i * 2 + l, s * 0.31, 1.43, 0, ang, s * 0.09);
      pieza_('mano', i * 2 + l, s * 0.31, 1.43, 0, ang, s * 0.09);
    }
    quieta_('torso', i, true); quieta_('cabeza', i, true);
    quieta_('falda', i, g.mujer); quieta_('delantal', i, g.mujer); quieta_('panuelo', i, g.mujer); quieta_('sombrero', i, g.sombrero); quieta_('casco', i, g.guardia);
    if (g.guardia) pieza_('alabarda', i, -0.47, 0, 0.18, g.estado === 'caza' ? 0.6 : 0, 0.03); else M.alabarda.setMatrixAt(i, NADA);
  }

  // ---------- movimiento ----------
  const gira = (g, a, k) => { g.a += Math.atan2(Math.sin(a - g.a), Math.cos(a - g.a)) * Math.min(1, k); };
  function hacia(g, x, z, vel, dt) {
    const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz);
    if (d < 0.25) return true;
    gira(g, Math.atan2(dx, dz), dt * 8);
    const p = Math.min(d, vel * dt), nx = g.x + dx / d * p, nz = g.z + dz / d * p;
    if (libre(nx, nz)) { g.x = nx; g.z = nz; } else if (libre(nx, g.z)) g.x = nx; else if (libre(g.x, nz)) g.z = nz;
    return false;
  }
  function sigueRuta(g, dt, vel) {
    const [x, z] = g.ruta[g.i];
    const dx = x - g.x, dz = z - g.z, d = Math.hypot(dx, dz);
    if (d < 0.3) {
      if (g.i + g.dir < 0 || g.i + g.dir >= g.ruta.length) { g.dir = -g.dir; g.para = 1 + az() * 3; }
      g.i += g.dir; return;
    }
    gira(g, Math.atan2(dx, dz), dt * 7);
    const p = Math.min(d, vel * dt); g.x += dx / d * p; g.z += dz / d * p;   // por la calle, sin comprobar paredes
  }
  function pasea(g, dt) {
    if (g.para > 0) { g.para -= dt; return; }
    if (g.ruta) return sigueRuta(g, dt, g.vel);
    if (!g.meta) {
      const p = sitio(g.casa);
      if (p && recta(g.x, g.z, p[0], p[1])) g.meta = p; else { g.para = 0.5; return; }
    }
    if (hacia(g, g.meta[0], g.meta[1], g.vel, dt)) { g.meta = null; g.para = 1 + az() * 5; }
  }

  // ---------- vista de los guardias ----------
  function seVe(g, j, alcance) {
    const dx = j.x - g.x, dz = j.z - g.z, d = Math.hypot(dx, dz);
    if (d > alcance) return false;
    if (g.estado !== 'caza' && d > 2.5 && (dx * Math.sin(g.a) + dz * Math.cos(g.a)) / d < 0.42) return false;   // mira hacia delante
    const n = Math.ceil(d / 0.8), y0 = g.y + 1.7, y1 = j.y + 1.2;
    for (let i = 1; i < n; i++) {
      const x = g.x + dx * i / n, z = g.z + dz * i / n, y = y0 + (y1 - y0) * i / n - RELIEVE(x, z);
      for (const ed of cerca(x, z)) {
        if (ed.r.length < 3 || !ed.h || y > ed.h + 0.3 || x < ed.x0 || x > ed.x1 || z < ed.z0 || z > ed.z1 || !dentroDe(ed.r, x, z)) continue;
        if (j.alt > 2 && j.x > ed.x0 && j.x < ed.x1 && j.z > ed.z0 && j.z < ed.z1 && dentroDe(ed.r, j.x, j.z)) continue;   // su propio tejado no le tapa
        return false;
      }
    }
    return true;
  }
  const rastro = [];                   // por dónde ha pasado, para que puedan seguirle por las esquinas
  let calma = 0, mirada = 0, cazando = false, visto = null, aviso2 = 0;
  const alcanceDe = (g, j) => g.estado === 'caza' ? 26 : j.sigilo ? (j.alt > 2 ? 10 : 8) : (j.alt > 2 ? 21 : 17);
  function vigila(g, dt, j) {
    const ilegal = j.alt > 2.2 || j.colgado || !!enZona(j.x, j.z);
    const alcance = alcanceDe(g, j);
    g.t -= dt;
    if (!(g.t > 0)) { g.t = 0.15; g.ve = calma <= 0 && seVe(g, j, alcance); }
    const d = Math.hypot(j.x - g.x, j.z - g.z);
    if (g.estado === 'caza') {
      g.ojo = 1;
      if (g.ve) { g.sinVer = 0; g.ult = [j.x, j.z]; } else g.sinVer += dt;
      let meta = g.ult;
      if (recta(g.x, g.z, j.x, j.z)) meta = [j.x, j.z];
      else for (let i = rastro.length - 1; i >= 0; i--) if (recta(g.x, g.z, rastro[i][0], rastro[i][1])) { meta = rastro[i]; break; }
      const antes = g.x + g.z;
      hacia(g, meta[0], meta[1], d < 1 ? 0 : 5.3, dt);
      g.anda = Math.abs(g.x + g.z - antes) > 0.001 ? 1.25 : 0;
      if (d < 1.35 && Math.abs(j.y - g.y) < 1.5 && !j.colgado) { alPillar(); return; }
      if (g.sinVer > 6) { g.estado = 'vuelve'; g.vuelta = camino(g.x, g.z, ...g.ruta[g.i]); g.ojo = 0; avisarG('😮‍💨 Te han perdido la pista', 2); }
      return;
    }
    g.mira = g.ve && ilegal;
    if (g.mira) g.ojo = Math.min(1, g.ojo + dt * (j.sigilo ? 0.23 : 0.4) * Math.max(0.85, Math.min(1.2, 1.5 - d / alcance)));
    else g.ojo = Math.max(0, g.ojo - dt * 0.2);
    if (g.ojo >= 1) {
      g.estado = 'caza'; g.sinVer = 0; g.ult = [j.x, j.z]; g.para = 0;
      son.alto(); avisarG('🛡️ «¡Alto a la guardia!»', 2.2); return;
    }
    const antes = g.x + g.z;
    if (g.ve && ilegal && g.ojo > 0.2) gira(g, Math.atan2(j.x - g.x, j.z - g.z), dt * 4);   // se para a mirar
    else if (g.estado === 'vuelve') {
      const p = g.vuelta && g.vuelta[0];
      if (!p) g.estado = 'ronda'; else if (hacia(g, p[0], p[1], 2, dt)) g.vuelta.shift();
      else if ((g.atasco = (g.atasco || 0) + dt) > 12) { g.x = g.ruta[g.i][0]; g.z = g.ruta[g.i][1]; g.estado = 'ronda'; g.atasco = 0; }
    } else pasea(g, dt);
    g.anda = Math.abs(g.x + g.z - antes) > 0.001 ? 0.85 : 0;
  }
  const avisarG = (t, s) => { if (aviso2 <= 0) { avisar(t, s); aviso2 = 1; } };

  // ---------- el cono de visión de cada guardia, dibujado en el suelo ----------
  const RAYOS = 16, ANILLOS = 5, PUNTOS = (RAYOS + 1) * (ANILLOS + 1), APERTURA = Math.acos(0.42);
  const pc = new Float32Array(guardias.length * PUNTOS * 3), cc = new Float32Array(guardias.length * PUNTOS * 3), ic = [];
  guardias.forEach((_, k) => {
    for (let r = 0; r < RAYOS; r++) for (let a = 0; a < ANILLOS; a++) {
      const v = k * PUNTOS + r * (ANILLOS + 1) + a, w = v + ANILLOS + 1;
      ic.push(v, v + 1, w + 1, v, w + 1, w);
    }
  });
  const conoG = new THREE.BufferGeometry();
  conoG.setAttribute('position', new THREE.BufferAttribute(pc, 3).setUsage(THREE.DynamicDrawUsage));
  conoG.setAttribute('color', new THREE.BufferAttribute(cc, 3).setUsage(THREE.DynamicDrawUsage));
  conoG.setIndex(ic);
  const conos = new THREE.Mesh(conoG, new THREE.MeshBasicMaterial({ vertexColors: true, transparent: true, depthWrite: false, fog: false,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4 }));
  conos.frustumCulled = false; conos.renderOrder = 2; scene.add(conos);
  // hasta dónde llega cada rayo: se corta en las casas, igual que la vista del guardia
  function tope_(g, a, alcance) {
    const dx = Math.sin(a), dz = Math.cos(a);
    for (let d = 0.8; d < alcance; d += 0.8) {
      const x = g.x + dx * d, z = g.z + dz * d;
      if (cerca(x, z).some(ed => ed.r.length > 2 && ed.h > 1.7 && x > ed.x0 && x < ed.x1 && z > ed.z0 && z < ed.z1 && dentroDe(ed.r, x, z))) return d - 0.5;
    }
    return alcance;
  }
  function pintaConos(j) {
    guardias.forEach((g, k) => {
      const base_ = k * PUNTOS * 3;
      if (Math.hypot(g.x - j.x, g.z - j.z) > 45) { pc.fill(0, base_, base_ + PUNTOS * 3); g.rayos = null; return; }
      const alcance = alcanceDe(g, j);
      if (!g.rayos || t - g.tRayos > 0.15) {
        g.tRayos = t; g.rayos = [];
        for (let r = 0; r <= RAYOS; r++) g.rayos.push(tope_(g, g.a - APERTURA + 2 * APERTURA * r / RAYOS, alcance));
      }
      const c = g.estado === 'caza' ? [0.62, 0.05, 0.03] : g.ojo > 0.02 ? [0.6, 0.32 - 0.22 * g.ojo, 0.02] : [0.32, 0.26, 0.1];
      let i = base_;
      for (let r = 0; r <= RAYOS; r++) {
        const a = g.a - APERTURA + 2 * APERTURA * r / RAYOS, dx = Math.sin(a), dz = Math.cos(a), borde = r === 0 || r === RAYOS;
        for (let n = 0; n <= ANILLOS; n++) {
          const d = 0.4 + (g.rayos[r] - 0.4) * n / ANILLOS, x = g.x + dx * d, z = g.z + dz * d;
          const f = n === ANILLOS || borde ? 1.15 : 0.75 - 0.35 * d / alcance;   // con el contorno marcado
          pc[i] = x; pc[i + 1] = PISO(x, z) + 0.09; pc[i + 2] = z;
          cc[i] = c[0] * f; cc[i + 1] = c[1] * f; cc[i + 2] = c[2] * f; i += 3;
        }
      }
    });
    conoG.attributes.position.needsUpdate = conoG.attributes.color.needsUpdate = true;
  }

  // ---------- palomas ----------
  const bandos = [[2, -63], [16, -74], [24, -42], [12, 10], [45, 126], [62, 127]].map(([x, z]) => {
    const aves = [];
    for (let i = 0, k = 0; i < 60 && k < 6; i++) {
      const px = x + (az() - 0.5) * 4, pz = z + (az() - 0.5) * 4;
      if (libre(px, pz)) { aves.push({ x0: px, z0: pz, y0: PISO(px, pz), a: az() * 6.28, f: az() * 6 }); k++; }
    }
    return { x, z, aves, vuela: -1 };
  });
  const nAves = bandos.reduce((s, b) => s + b.aves.length, 0);
  const pMat = new THREE.MeshLambertMaterial({ vertexColors: true, emissive: 0x222228, side: THREE.DoubleSide });
  const cuerpoP = unir([[new THREE.SphereGeometry(0.13, 7, 5).scale(0.8, 0.85, 1.35), 0x9aa0ad, 0, 0.16, 0], [new THREE.SphereGeometry(0.065, 6, 5), 0x6d7890, 0, 0.29, 0.14],
    [caja(0.025, 0.025, 0.07), 0xe0a050, 0, 0.28, 0.22], [caja(0.1, 0.02, 0.16), 0x5c6272, 0, 0.17, -0.22]]);
  const alaP = unir([[caja(0.3, 0.012, 0.15), 0xb9bfca, 0.15, 0, 0], [caja(0.1, 0.014, 0.12), 0x454a58, 0.34, 0, -0.01]]);
  const cuerpos = new THREE.InstancedMesh(cuerpoP, pMat, nAves), alas = new THREE.InstancedMesh(alaP, pMat, nAves * 2);
  for (const m of [cuerpos, alas]) { m.frustumCulled = false; scene.add(m); }
  function palomas(dt, j, t) {
    let i = 0;
    for (const b of bandos) {
      const d = Math.hypot(j.x - b.x, j.z - b.z);
      if (b.vuela < 0 && j.activo && j.alt < 2 && (d < 7 && j.vel > 3.6 || d < 2 && j.vel > 0.6 && !j.sigilo)) {
        b.vuela = 0; son.aleteo();
        for (const p of b.aves) {
          const a = Math.atan2(p.x0 - j.x, p.z0 - j.z) + (az() - 0.5) * 1.6, s = 2.5 + az() * 2.5;
          p.vx = Math.sin(a) * s; p.vz = Math.cos(a) * s; p.vy = 2.6 + az() * 2.4; p.sale = az() * 0.35;
        }
      }
      if (b.vuela >= 0) { b.vuela += dt; if (b.vuela > 25 && d > 25) b.vuela = -1; }
      for (const p of b.aves) {
        const k = i++;
        const u = b.vuela < 0 ? 0 : Math.max(0, b.vuela - p.sale);
        if (d > 75 || u > 5) { cuerpos.setMatrixAt(k, NADA); alas.setMatrixAt(k * 2, NADA); alas.setMatrixAt(k * 2 + 1, NADA); continue; }
        const picotea = u ? 0 : Math.max(0, Math.sin(t * 2.3 + p.f * 3)) * 0.5;
        const a = u ? Math.atan2(p.vx, p.vz) : p.a + Math.sin(t * 0.5 + p.f) * 0.7;
        base.compose(pos_.set(p.x0 + (u ? p.vx * u : 0), p.y0 + (u ? p.vy * u - 0.12 * u * u : 0), p.z0 + (u ? p.vz * u : 0)),
          q.setFromEuler(e.set(picotea, a, 0, 'YXZ')), uno);
        e.order = 'XYZ';
        cuerpos.setMatrixAt(k, base);
        const bate = u ? Math.sin(t * 24 + p.f) * 0.95 : -1.25;
        for (const [l, s] of [[0, 1], [1, -1]]) {
          local.compose(pos_.set(s * 0.08, 0.2, 0), q.setFromEuler(e.set(0, s > 0 ? (u ? 0 : 1.3) : Math.PI - (u ? 0 : 1.3), u ? bate : -0.25)), uno);
          fin.multiplyMatrices(base, local); alas.setMatrixAt(k * 2 + l, fin);
        }
      }
    }
    cuerpos.instanceMatrix.needsUpdate = alas.instanceMatrix.needsUpdate = true;
  }

  // ---------- el ojo ----------
  const ojoDiv = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'ojo' }));
  ojoDiv.innerHTML = '<svg viewBox="-60 -44 120 88" width="84" height="62"><path id="ojoFlecha" d="M0-42 L7-31 L-7-31Z"/><g><path id="ojoForma"/><circle id="ojoIris" r="9"/><circle id="ojoNina" r="3.6"/></g></svg>';
  const forma = ojoDiv.querySelector('#ojoForma'), iris = ojoDiv.querySelector('#ojoIris'), nina = ojoDiv.querySelector('#ojoNina'), flecha_ = ojoDiv.querySelector('#ojoFlecha');
  const zonaDiv = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'zona', className: 'pill', hidden: true }));
  let abre = 0, colorOjo = '';
  const barra = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'sospecha' }));
  barra.innerHTML = '<b></b><div><i></i></div>';
  const letrero = barra.querySelector('b'), relleno = barra.querySelector('i');
  function pintaBarra(j) {
    let v = 0, mira = false, caza = null;
    for (const g of guardias) {
      if (g.estado === 'caza') { if (!caza || g.sinVer < caza.sinVer) caza = g; }
      else if (g.ojo > v) v = g.ojo;
      if (g.mira && g.estado !== 'caza') mira = true;
    }
    const hay = j.activo && (!!caza || v >= 0.02);
    document.body.classList.toggle('alerta', hay);          // los avisos bajan para no tapar la barra
    if (!hay) { barra.style.opacity = 0; return; }
    barra.style.opacity = 1;
    const texto = caza ? (caza.sinVer > 0.3 ? '💨 ¡Sigue así, te pierden!' : '🚨 ¡Te persiguen! Rompe su vista') : mira ? '👀 Te están viendo: huye o agáchate' : '🫣 Se les está pasando';
    if (letrero.textContent !== texto) letrero.textContent = texto;
    const lleno = caza ? Math.max(0, 1 - caza.sinVer / 6) : v;
    relleno.style.width = (lleno * 100).toFixed(0) + '%';
    relleno.style.background = caza ? '#ff3b30' : lleno > 0.65 ? '#ff7a2f' : '#ffc23e';
    barra.classList.toggle('caza', !!caza || (mira && v > 0.65));
  }
  function pintaOjo(dt, j) {
    let quiere = 0, quien = null, peor = 0;
    cazando = false;
    for (const g of guardias) {
      if (g.estado === 'caza') cazando = true;
      const v = g.estado === 'caza' ? 2 : g.ojo > 0.02 ? 0.35 + g.ojo * 0.65 : g.ve ? 0.35 : 0;
      if (v > peor) { peor = v; quien = g; }
      quiere = Math.max(quiere, Math.min(1, v));
    }
    visto = quien; mirada = quiere;
    abre += (quiere - abre) * Math.min(1, dt * 9);
    const h = 1.5 + abre * 23;
    forma.setAttribute('d', `M-34 0 Q0 ${-h} 34 0 Q0 ${h} -34 0Z`);
    iris.setAttribute('r', Math.min(10, h * 0.45)); nina.setAttribute('r', Math.min(4, h * 0.17));
    const c = cazando ? '#ff3b30' : quiere > 0.4 ? '#ffb02e' : quiere > 0.05 ? '#e9e2d0' : '#8b8f9c';
    if (c !== colorOjo) { colorOjo = c; forma.style.stroke = c; iris.style.fill = c; flecha_.style.fill = c; }
    ojoDiv.style.opacity = quiere > 0.05 || abre > 0.05 ? 1 : 0;   // cerrado no se ve: parecía una raya suelta
    ojoDiv.classList.toggle('caza', cazando);
    flecha_.style.display = quien && quiere > 0.05 ? '' : 'none';
    if (quien) flecha_.setAttribute('transform', `rotate(${((camAng - Math.atan2(quien.x - j.x, quien.z - j.z)) * 180 / Math.PI).toFixed(0)})`);
    const z = j.activo && enZona(j.x, j.z);
    zonaDiv.hidden = !z;
    if (z) zonaDiv.textContent = `⛔ Zona prohibida: ${z.nombre}`;
  }

  // los guardias salen como puntos rojos en el mapa pequeño
  const mapa0 = mini;
  mini = () => {
    mapa0();
    const g2 = document.getElementById('mini').getContext('2d'), p = jugador.position;
    for (const g of guardias) {
      const x = (g.x - p.x) * 1.25, y = (g.z - p.z) * 1.25;
      if (Math.hypot(x, y) < 105) punto(g2, 118 + x, 118 + y, g.estado === 'caza' ? 11 : 8, '#d8342c');
    }
  };

  function reinicia(gracia = 5) {
    calma = gracia; rastro.length = 0;
    for (const g of guardias) { Object.assign(g, g.inicio, { estado: 'ronda', ojo: 0, sinVer: 0, ve: false, mira: false, rayos: null, para: 0, atasco: 0 }); g.y = PISO(g.x, g.z); }
  }

  let t = 0, cuadro_ = 0;
  function actualiza(dt, j) {
    t += dt; calma -= dt; aviso2 -= dt; cuadro_++;
    if (j.activo && !ocupado(j.x, j.z)) {
      const u = rastro[rastro.length - 1];
      if (!u || Math.hypot(u[0] - j.x, u[1] - j.z) > 1.2) { rastro.push([j.x, j.z]); if (rastro.length > 60) rastro.shift(); }
    }
    let f = 0;
    gente.forEach((g, i) => {
      const d = Math.hypot(g.x - j.x, g.z - j.z), ver = d < 80;
      if (g.guardia && j.activo && (d < 40 || g.estado !== 'ronda')) vigila(g, dt, j);
      else if (ver || (cuadro_ + i) % 12 === 0) {
        const x = g.x, z = g.z;
        if (!g.guardia && d < 1.1 && j.alt < 1) { g.anda = 0; if (d > 0.05) gira(g, Math.atan2(j.x - g.x, j.z - g.z), dt * 5); }   // se para a mirarte
        else { pasea(g, ver ? dt : dt * 12); g.anda = Math.abs(g.x - x) + Math.abs(g.z - z) > 0.001 ? 0.85 : 0; }
        if (g.guardia) { g.ojo = 0; g.ve = g.mira = false; }
      }
      if (ver) { g.y = PISO(g.x, g.z); g.fase += dt * (g.estado === 'caza' ? 11 : 5.4) * (g.anda ? 1 : 0); }
      dibuja(g, i, ver);
      if (g.guardia) {   // el farol, en la mano izquierda
        pf[f * 3] = g.x + Math.cos(g.a) * 0.42 + Math.sin(g.a) * 0.12; pf[f * 3 + 1] = ver ? g.y + 0.92 : -500; pf[f * 3 + 2] = g.z - Math.sin(g.a) * 0.42 + Math.cos(g.a) * 0.12; f++;
      }
    });
    for (const k in M) M[k].instanceMatrix.needsUpdate = true;
    farolG.attributes.position.needsUpdate = true;
    palomas(dt, j, t);
    pintaConos(j);
    pintaOjo(dt, j);
    pintaBarra(j);
  }
  return { actualiza, reinicia, enZona, ZONAS, gente, guardias, bandos, get estado() { return { mirada, cazando, calma, visto: visto ? [visto.x, visto.z] : null }; } };
}
