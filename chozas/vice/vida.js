'use strict';
// Chozas Vice: vecinos de proporciones reales. Pasean por las aceras, se sientan en terrazas y bancos y se apartan.
async function crearVida(animador) {
  const V = THREE.Vector3;
  let s = 61; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const color = h => new THREE.Color(h).convertSRGBToLinear();
  const TIPOS = {};
  for (const tipo of ['hombre', 'mujer', 'mayor']) {
    const [info, bin] = await Promise.all([fetch(`vice/gente/${tipo}.json`).then(r => r.json()), fetch(`vice/gente/${tipo}.bin`).then(r => r.arrayBuffer())]);
    let o = 0;
    const lee = (T, n) => { const a = new T(bin, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
    const t = { info, P: lee(Float32Array, info.n * 3), N: lee(Float32Array, info.n * 3), Wt: lee(Float32Array, info.n * 4), J: lee(Uint16Array, info.n * 4), R: lee(Uint16Array, info.n), I: lee(Uint16Array, info.t * 3) };
    t.attr = { position: new THREE.BufferAttribute(t.P, 3), normal: new THREE.BufferAttribute(t.N, 3), skinIndex: new THREE.BufferAttribute(t.J, 4), skinWeight: new THREE.BufferAttribute(t.Wt, 4) };
    TIPOS[tipo] = t;
  }
  function esqueleto(info) {
    const grupo = new THREE.Group();
    const huesos = info.huesos.map(h => { const b = new THREE.Bone(); b.name = h.n; return b; });
    info.huesos.forEach((h, i) => { const p = h.p < 0 ? [0, 0, 0] : info.huesos[h.p].c; huesos[i].position.set(h.c[0] - p[0], h.c[1] - p[1], h.c[2] - p[2]); (h.p < 0 ? grupo : huesos[h.p]).add(huesos[i]); });
    const H = {}; info.huesos.forEach((h, i) => H[h.n] = { b: huesos[i], dir: new V(h.f[0] - h.c[0], h.f[1] - h.c[1], h.f[2] - h.c[2]).normalize() });
    return { grupo, huesos, H };
  }
  // las posturas se calculan una sola vez con el mismo animador del protagonista y luego solo se copian: casi no gasta
  for (const t of Object.values(TIPOS)) {
    const e = esqueleto(t.info), Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion();
    const pon = (n, d) => { const h = e.H[n]; e.grupo.updateMatrixWorld(true); h.b.parent.getWorldQuaternion(Q); e.grupo.getWorldQuaternion(Q2); Q.premultiply(Q2.invert()); h.b.quaternion.setFromUnitVectors(h.dir, new V(...d).normalize().applyQuaternion(Q.clone().invert())); };
    const gira = (n, x, y = 0, z = 0) => e.H[n].b.rotation.set(x, y, z);
    const quieto = () => {
      e.huesos.forEach(b => b.quaternion.identity());
      for (const [l, sg] of [['l', 1], ['r', -1]]) {
        pon('upperarm_' + l, [sg * 0.2, -1, -0.02]); pon('lowerarm_' + l, [sg * 0.11, -1, 0.14]); pon('hand_' + l, [sg * 0.06, -1, 0.14]);
        pon('thigh_' + l, [sg * 0.075, -1, 0.012]); pon('calf_' + l, [sg * 0.04, -1, -0.03]); pon('foot_' + l, [sg * 0.16, -0.55, 0.83]);
      }
      gira('head', 0.09);
    };
    const a = animador({ grupo: e.grupo, huesos: e.H, pon, gira, quieto });
    const foto = (estado, fase, suelo) => { a.actualiza(1, { estado, t: 0, fase, vy: 0, suelo, k: 0 }); a.raiz.updateMatrixWorld(true);
      return { q: e.huesos.map(b => b.quaternion.clone()), y: a.cuerpo.position.y + 0.9 }; };
    t.poses = {
      quieto: [foto('quieto', 0, true)],
      andar: Array.from({ length: 20 }, (_, i) => foto('andar', i / 20 * 6.283, true)),
      correr: Array.from({ length: 14 }, (_, i) => foto('correr', i / 14 * 6.283, true)),
      sentado: [foto('sentado', 0, false)]
    };
    a.actualiza(1, { estado: 'quieto', t: 0, suelo: false });
    t.cadera = e.H.pelvis.b.getWorldPosition(new V()).y - a.cuerpo.position.y - 0.9;
  }
  const PIEL = [0xd9a07a, 0xc98d66, 0xe6b48f, 0x9c6a48], PELO = [0x2a1d14, 0x14100c, 0x6b4526, 0x8a6a3a], CAMISA = [0xb5342f, 0x1f5fa8, 0x2f8f5b, 0xe0a100, 0x7a4fa3, 0xf0ece2, 0xd96c9a, 0x2b3440, 0xe2733a, 0x3aa6a0],
    PANTALON = [0x2b3b55, 0x39424e, 0x6b5a48, 0x1d1d22, 0x8a8577, 0x5a2f3a], ZAPATO = [0x1c1a18, 0x4a3222, 0xd8d4cc];
  const material = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.82, metalness: 0, skinning: true, envMapIntensity: 0.3 });
  const uno = lista => lista[az() * lista.length | 0];
  function persona(tipo) {
    const t = TIPOS[tipo || uno(['hombre', 'mujer', 'hombre', 'mujer', 'mayor'])], e = esqueleto(t.info);
    const g = new THREE.BufferGeometry();
    for (const k in t.attr) g.setAttribute(k, t.attr[k]);
    const piel = uno(PIEL), cols = [color(piel), color(uno(CAMISA)), color(uno(PANTALON)), color(uno(ZAPATO)), color(t === TIPOS.mayor ? 0xb9b4ac : uno(PELO)), color(0x1a1210), color(0x8a4038)];
    const C = new Float32Array(t.info.n * 3);
    for (let i = 0; i < t.info.n; i++) { const c = cols[t.R[i]], k = t.R[i] > 4 ? 1 : 0.94 + az() * 0.12; C[i * 3] = c.r * k; C[i * 3 + 1] = c.g * k; C[i * 3 + 2] = c.b * k; }
    g.setAttribute('color', new THREE.BufferAttribute(C, 3)); g.setIndex(new THREE.BufferAttribute(t.I, 1));
    const m = new THREE.SkinnedMesh(g, material); m.frustumCulled = false;
    e.grupo.add(m); e.grupo.updateMatrixWorld(true); m.bind(new THREE.Skeleton(e.huesos), new THREE.Matrix4());
    const raiz = new THREE.Group(); raiz.add(e.grupo); scene.add(raiz);
    const p = { raiz, grupo: e.grupo, huesos: e.huesos, malla: m, t, clave: '' };
    p.pose = (nombre, fase = 0) => {
      const l = t.poses[nombre], i = Math.floor(((fase / 6.283) % 1 + 1) % 1 * l.length), clave = nombre + i;
      if (clave === p.clave) return; p.clave = clave;
      const q = l[i]; for (let k = 0; k < e.huesos.length; k++) e.huesos[k].quaternion.copy(q.q[k]); e.grupo.position.y = q.y;
    };
    p.pose('quieto');
    return p;
  }

  // ---------- muebles: terrazas de bar y bancos ----------
  const madera = new THREE.MeshStandardMaterial({ color: color(0x8a5a32), roughness: 0.6 }), hierro = new THREE.MeshStandardMaterial({ color: color(0x2a2d33), roughness: 0.45, metalness: 0.7 }), mesa_ = new THREE.MeshStandardMaterial({ color: color(0xd9d4cc), roughness: 0.3, metalness: 0.5 });
  const pieza_ = (geo, m, x, y, z, padre) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = true; padre.add(o); return o; };
  const cajaG = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const muebles = [], sentados = [];
  const tapon = (x, z, r) => meter({ r: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], x0: x - r, x1: x + r, z0: z - r, z1: z + r, h: 0 });
  const sentar = (x, z, giro, alto) => {
    const p = persona(); p.raiz.position.set(x, PISO(x, z) + alto + 0.09 - p.t.cadera, z); p.raiz.rotation.y = giro; p.pose('sentado'); sentados.push(p); return p;
  };
  function silla(g, x, z, giro) {
    const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = giro; g.add(c);
    pieza_(cajaG(0.46, 0.05, 0.44), madera, 0, 0.46, 0, c); pieza_(cajaG(0.46, 0.46, 0.05), madera, 0, 0.74, -0.22, c);
    for (const dx of [-0.2, 0.2]) for (const dz of [-0.19, 0.19]) pieza_(cajaG(0.04, 0.46, 0.04), hierro, dx, 0.23, dz, c);
  }
  function terraza(x, z, giro) {
    if (ocupado(x, z) || muebles.some(m => Math.hypot(m.x - x, m.z - z) < 2.6)) return;
    const g = new THREE.Group(); g.position.set(x, PISO(x, z), z); g.rotation.y = giro; scene.add(g);
    pieza_(new THREE.CylinderGeometry(0.42, 0.42, 0.04, 20), mesa_, 0, 0.74, 0, g); pieza_(new THREE.CylinderGeometry(0.04, 0.05, 0.72, 8), hierro, 0, 0.37, 0, g);
    pieza_(new THREE.CylinderGeometry(0.035, 0.03, 0.13, 8), new THREE.MeshStandardMaterial({ color: color(0xe6a12a), roughness: 0.1, metalness: 0.3 }), 0.15, 0.83, 0.05, g);
    const gente = 1 + (az() < 0.6);
    for (const [i, lado] of [[0, -1], [1, 1]]) {
      silla(g, lado * 0.72, 0, -lado * Math.PI / 2);
      if (i < gente) sentar(x + Math.cos(giro) * lado * 0.7, z - Math.sin(giro) * lado * 0.7, giro - lado * Math.PI / 2, 0.47);
    }
    muebles.push({ x, z, g }); tapon(x, z, 0.5);
  }
  function banco(x, z, giro) {
    if (ocupado(x, z) || muebles.some(m => Math.hypot(m.x - x, m.z - z) < 2.4)) return;
    const g = new THREE.Group(); g.position.set(x, PISO(x, z), z); g.rotation.y = giro; scene.add(g);
    for (const dz of [-0.13, 0.06, 0.24]) pieza_(cajaG(1.7, 0.05, 0.15), madera, 0, 0.46, dz - 0.04, g);
    for (const y of [0.68, 0.86]) pieza_(cajaG(1.7, 0.13, 0.04), madera, 0, y, -0.26, g);
    for (const dx of [-0.72, 0.72]) { pieza_(cajaG(0.07, 0.46, 0.44), hierro, dx, 0.23, 0.02, g); pieza_(cajaG(0.05, 0.5, 0.05), hierro, dx, 0.7, -0.27, g); }
    const n = az() < 0.35 ? 2 : 1;
    for (let i = 0; i < n; i++) { const d = n === 2 ? i * 0.9 - 0.45 : az() * 0.8 - 0.4; sentar(x + Math.cos(giro) * d, z - Math.sin(giro) * d, giro, 0.48); }
    muebles.push({ x, z, g }); tapon(x, z, 0.55);
  }
  // terrazas delante de los bares
  for (const t of tiendas) {
    if (!/^Bar |Patio|Cofet|Gafrer|Porrilla/.test(t.nombre)) continue;
    const ox = t.ox, oz = t.oz, frente = t.nombre === 'Bar Pilata' ? -3.2 : 1.5;
    if (!ox && !oz) continue;
    for (const lado of [-1.5, 1.6]) {
      const x = t.x + ox * frente + oz * lado, z = t.z + oz * frente - ox * lado;
      if (!calzada(x, z)) terraza(x, z, Math.atan2(ox, oz));
    }
  }
  // bancos en la plaza y en los parques, mirando al centro
  for (const [x, z, mx, mz] of [[1, -84, 10, -70], [17, -84, 8, -70], [-9, -74, 8, -68], [20, -58, 8, -64], [0, -58, 10, -70], [8, 8, 13, 13], [20, 16, 13, 12], [-232, -540, -232, -533], [-226, -527, -232, -533], [-566, 70, -571, 74], [-250, 284, -254, 279]])
    banco(x, z, Math.atan2(mx - x, mz - z));

  // ---------- los que pasean ----------
  const aceras = [];
  for (const c of calles) if (c.ancho >= 4) for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az_] = c.p[i], [bx, bz] = c.p[i + 1], L = Math.hypot(bx - ax, bz - az_);
    if (L > 6) aceras.push({ ax, az: az_, ux: (bx - ax) / L, uz: (bz - az_) / L, L, ancho: c.ancho, mx: (ax + bx) / 2, mz: (az_ + bz) / 2 });
  }
  const paseantes = Array.from({ length: 16 }, () => Object.assign(persona(), { tramo: null, d: 0, lado: 1, dir: 1, fase: az() * 6, huye: 0, vx: 0, vz: 0, vel: 0.9 + az() * 0.6, x: 0, z: 0 }));
  function colocar(v, px, pz, lejos) {
    const cerca_ = aceras.filter(a => { const d = Math.hypot(a.mx - px, a.mz - pz); return d < 55 && d > lejos; });
    if (!cerca_.length) { v.tramo = null; v.raiz.visible = false; return; }
    for (let i = 0; i < 12; i++) {
      v.tramo = uno(cerca_); v.d = az() * v.tramo.L; v.lado = az() < 0.5 ? 1 : -1; v.dir = az() < 0.5 ? 1 : -1;
      sitio(v); if (!ocupado(v.x, v.z)) break;
    }
  }
  function sitio(v) {
    const a = v.tramo, f = (a.ancho / 2 + 0.55) * v.lado;
    v.x = a.ax + a.ux * v.d - a.uz * f; v.z = a.az + a.uz * v.d + a.ux * f;
  }
  const pos = { x: 0, z: 0 };
  return {
    actualizar(dt, jx, jz, vel, enCoche_) {
      for (const m of [...sentados.map(p => p.raiz)]) m.visible = Math.hypot(m.position.x - jx, m.position.z - jz) < 75;
      for (const m of muebles) m.g.visible = Math.hypot(m.x - jx, m.z - jz) < 110;
      for (const v of paseantes) {
        if (!v.tramo || Math.hypot(v.x - jx, v.z - jz) > 75) { colocar(v, jx, jz, v.tramo ? 30 : 7); if (!v.tramo) continue; }
        const d = Math.hypot(v.x - jx, v.z - jz), susto = enCoche_ ? vel > 4 && d < 6.5 : vel > 3.6 && d < 3;
        if (susto) { v.huye = 0.9; v.vx = (v.x - jx) / (d || 1); v.vz = (v.z - jz) / (d || 1); }
        let dx, dz, paso;
        if (v.huye > 0) {
          v.huye -= dt; paso = 4.4; dx = v.vx; dz = v.vz; pos.x = v.x + dx * paso * dt; pos.z = v.z + dz * paso * dt; chocar(pos, 0.35); v.x = pos.x; v.z = pos.z;
        } else if (d < 1.1 && !enCoche_) { // te tiene delante: se para y te mira
          paso = 0; dx = (jx - v.x) / (d || 1); dz = (jz - v.z) / (d || 1);
        } else {
          v.d += v.dir * v.vel * dt; paso = v.vel;
          if (v.d < 0 || v.d > v.tramo.L) { v.dir *= -1; v.d = Math.max(0, Math.min(v.tramo.L, v.d)); }
          const ax = v.x, az_ = v.z; sitio(v); const meta = { x: v.x, z: v.z };
          // vuelve a su acera andando, sin dar saltos
          const vx = meta.x - ax, vz = meta.z - az_, m = Math.hypot(vx, vz), tope = (v.vel + 0.8) * dt;
          if (m > tope) { v.x = ax + vx / m * tope; v.z = az_ + vz / m * tope; v.d -= v.dir * v.vel * dt * 0.8; }
          dx = v.tramo.ux * v.dir; dz = v.tramo.uz * v.dir;
          if (m > tope * 3) { dx = vx / m; dz = vz / m; }
          pos.x = v.x; pos.z = v.z; chocar(pos, 0.3); v.x = pos.x; v.z = pos.z;
        }
        v.fase += dt * (paso > 2 ? 9 : paso * 4.6);
        v.raiz.visible = Math.hypot(v.x - jx, v.z - jz) < 70;
        v.raiz.position.set(v.x, PISO(v.x, v.z), v.z);
        const q = Math.atan2(dx, dz); v.raiz.rotation.y += Math.atan2(Math.sin(q - v.raiz.rotation.y), Math.cos(q - v.raiz.rotation.y)) * Math.min(1, dt * 8);
        v.malla.castShadow = d < 28;
        v.pose(paso > 2 ? 'correr' : paso ? 'andar' : 'quieto', v.fase);
      }
    },
    get gente() { return paseantes; }, sentados
  };
}
