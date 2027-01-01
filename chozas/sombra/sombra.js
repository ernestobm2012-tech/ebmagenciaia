'use strict';
// MODO SOMBRA: el mismo pueblo de noche, con niebla, farolas que se funden y un encapuchado que trepa.
// Se carga después de juego.js y no cambia el juego de las uvas.
(() => {
  ponerNoche(true);
  camera.near = 0.3; camera.updateProjectionMatrix();
  const al = (a, b, k) => a + (b - a) * Math.min(1, k);
  const lienzoT = (w, h, f, repetir) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = renderer.capabilities.getMaxAnisotropy();
    if (repetir) t.wrapS = t.wrapT = THREE.RepeatWrapping;
    return t;
  };
  const az = (() => { let s = 91; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();

  // ---------- ambiente ----------
  scene.background.set(0x111a2a);
  scene.fog = new THREE.Fog(0x26324a, 4, 78);
  cielo.color.set(0x8a9cc4); cielo.groundColor.set(0x3a2f28); cielo.intensity = 0.72;
  sol.color.set(0xaec2ee); sol.intensity = 0.38;

  // ---------- texturas viejas ----------
  const empedrado = base => lienzoT(256, 256, g => {
    g.fillStyle = '#4a453f'; g.fillRect(0, 0, 256, 256);
    for (let f = 0; f < 8; f++) for (let k = -1; k < 7; k++) {
      const x = k * 40 + (f % 2) * 20 + az() * 5, y = f * 32 + az() * 4, v = base + az() * 40 | 0;
      const d = g.createRadialGradient(x + 14, y + 10, 2, x + 19, y + 15, 24);
      d.addColorStop(0, `rgb(${v + 24},${v + 24},${v + 28})`); d.addColorStop(1, `rgb(${v - 30},${v - 31},${v - 28})`);
      g.fillStyle = d; g.beginPath(); g.ellipse(x + 19, y + 15, 17 + az() * 3, 13 + az() * 2, az() * 0.3 - 0.15, 0, 7); g.fill();
    }
  }, true);
  const manchado = lienzoT(256, 256, g => {
    g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, 256, 256);
    for (let i = 0; i < 90; i++) {
      const x = az() * 256, y = az() * 256, r = 10 + az() * 42, d = g.createRadialGradient(x, y, 1, x, y, r);
      d.addColorStop(0, `rgba(${70 + az() * 40},${60 + az() * 30},45,${0.12 + az() * 0.22})`); d.addColorStop(1, 'rgba(80,65,45,0)');
      g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
    for (let i = 0; i < 2600; i++) { g.fillStyle = `rgba(60,48,35,${az() * 0.22})`; g.fillRect(az() * 256, az() * 256, 1 + az() * 3, 1 + az() * 3); }
    g.strokeStyle = 'rgba(40,30,20,.45)'; g.lineWidth = 1.4;
    for (let i = 0; i < 9; i++) { let x = az() * 256, y = az() * 256; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 6; k++) g.lineTo(x += az() * 22 - 11, y += az() * 18); g.stroke(); }
  }, true);
  const fino = base => { const m = empedrado(base); m.repeat.set(2, 2); return m; };
  const mojado = new THREE.MeshPhongMaterial({ map: fino(100), vertexColors: true, side: THREE.DoubleSide, shininess: 42, specular: 0x39415a, color: new THREE.Color(1.45, 1.45, 1.55) });
  const losas = new THREE.MeshPhongMaterial({ map: fino(132), vertexColors: true, side: THREE.DoubleSide, shininess: 26, specular: 0x2a3042 });
  scene.traverse(o => {
    if (o.material === materiales.asfalto) o.material = mojado;
    else if (o.material === materiales.acera) o.material = losas;
  });
  materiales.revoco.map = manchado; materiales.revoco.color.set(0xcfc6b8); materiales.revoco.needsUpdate = true;
  materiales.ladrillo.color.set(0xb9aca0); materiales.piedra.color.set(0xc4bcae); materiales.teja.color.set(0xb4a39a);
  materiales.cristalLuz.emissive.set(0xc0822f);

  // ---------- el encapuchado (personaje propio) ----------
  yo.visible = false;
  let heroe = null, anim = null;
  const jugarBtn = document.getElementById('jugar');
  jugarBtn.disabled = true; jugarBtn.textContent = 'Cargando personaje…';
  cargarHeroe('sombra/heroe/', renderer, { juego: true }).then(h => {
    heroe = h; anim = crearAnimador(h); jugador.add(anim.raiz);
    jugarBtn.disabled = false; jugarBtn.textContent = 'Entrar 🗡️';
  }).catch(e => { console.error(e); jugarBtn.textContent = 'No se ha podido cargar. Recarga la página.'; });
  // piezas sueltas para los carros
  const tela = color => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.16, side: THREE.DoubleSide });
  const CUERO = tela(0x5a3a22), OSCURO = tela(0x26262e);
  const pon = (geo, mat, x, y, z, padre) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; padre.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre);

  // ---------- fuera la gente y los carteles del juego de las uvas (aquí hay otra gente) ----------
  for (const v of vecinos) v.g.visible = false;
  moverVecinos = () => {};
  for (const g of gentePuesta) g.visible = false;
  for (const c of carteles) c.visible = false;

  // ---------- trepar ----------
  const cima = (e, x, z) => {           // altura del tejado (o de la tapia) en un punto, sobre el terreno
    if (e.tipo === 7) return e.h + Math.max(0, Math.min(1.8, (3.32 - Math.max(Math.abs(x - TORRE[0]), Math.abs(z - TORRE[1]))) * 0.88));   // chapitel de la torre
    if (e.r.length === 2) return 2.15;
    if (!e.h) return 99;                 // lo que no se sabe cuánto mide, no se trepa
    if (e.tipo === 1 || e.tipo === 2 || e.tipo === 3 || e.tipo === 5 || !e.area || e.area <= 18 || e.area >= 420 || e.r.length > 10) return e.h;
    const dx = x - e.cx, dz = z - e.cz; let borde = 0;
    for (let i = 0; i < e.r.length; i++) {  // cuánto hay del centro al alero en esa dirección
      const [ax, az_] = e.r[i], [bx, bz] = e.r[(i + 1) % e.r.length], ex = bx - ax, ez = bz - az_, den = dx * ez - dz * ex;
      if (!den) continue;
      const t = ((ax - e.cx) * ez - (az_ - e.cz) * ex) / den, u = ((ax - e.cx) * dz - (az_ - e.cz) * dx) / den;
      if (t > 0 && u >= 0 && u <= 1) borde = borde ? Math.min(borde, t) : t;
    }
    const s = borde ? Math.min(1, 1 / borde) : 0;
    return e.h + Math.min(1.9, Math.sqrt(e.area) * 0.16) * Math.min(1, (1 - s) / 0.62);
  };
  // ¿hay una tapia o una valla entre dos puntos? (para que la cámara no se quede detrás)
  const cruzaTapia = (ax, az_, bx, bz) => cerca(bx, bz).some(e => {
    if (e.r.length !== 2) return false;
    const [[cx, cz], [dx, dz]] = e.r, lado = (px, pz, qx, qz, rx, rz) => (qx - px) * (rz - pz) - (qz - pz) * (rx - px);
    return lado(ax, az_, bx, bz, cx, cz) * lado(ax, az_, bx, bz, dx, dz) < 0 && lado(cx, cz, dx, dz, ax, az_) * lado(cx, cz, dx, dz, bx, bz) < 0;
  });
  // ¿este punto está dentro de una pared, una casa o bajo el suelo? (para la cámara)
  const AIRE = 0.32;
  const aTramo = (x, z, ax, az_, bx, bz) => {
    const dx = bx - ax, dz = bz - az_, s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az_) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * s, z - az_ - dz * s);
  };
  const tapado = (x, y, z) => {
    const g = RELIEVE(x, z);
    if (y < g + 0.9 && y < PISO(x, z) + AIRE) return true;
    return cerca(x, z).some(e => {
      if (x < e.x0 - AIRE || x > e.x1 + AIRE || z < e.z0 - AIRE || z > e.z1 + AIRE) return false;
      if (e.r.length === 2) return y < g + 2.15 + AIRE && aTramo(x, z, ...e.r[0], ...e.r[1]) < AIRE;
      if (!e.h) return false;
      // la iglesia y el ayuntamiento llevan encima su tejado
      const techo = g + cima(e, x, z) + (e.tipo === 1 ? (e.h > 20 ? 0.5 : 3.6) : e.tipo === 2 ? 2.8 : AIRE);
      return y < techo && (dentroDe(e.r, x, z) || e.r.some(([ax, az_], i) => aTramo(x, z, ax, az_, ...e.r[(i + 1) % e.r.length]) < AIRE));
    });
  };
  // cuánto se puede ir de «a» hacia «b» sin tocar nada (0 a 1)
  const hueco_ = (a, b) => {
    const n = Math.max(1, Math.ceil(a.distanceTo(b) / 0.25));
    for (let i = 1; i <= n; i++) { const k = i / n; if (tapado(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k, a.z + (b.z - a.z) * k)) return (i - 1) / n; }
    return 1;
  };
  let alt = 0, vy = 0, pared = null, sinPared = 9, maxCaida = 0, quiereSaltar = false, trepando = false, agarrado = false, tope = 0;
  const pos = jugador.position;
  // la iglesia y el ayuntamiento van dibujados aparte: de momento no se trepan (se atravesarían)
  const fijo = e => e.macizo || e.tipo === 1 || e.tipo === 2 || (e.tipo === 5 && e.h === 6.3);   // macizo = centro comercial: ni se trepa ni se pisa su tejado
  const macizo = (x, z) => cerca(x, z).find(e => e.macizo && x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1 && dentroDe(e.r, x, z));
  chocar = (p, radio) => {
    if (p !== pos) return;
    for (let vuelta = 0; vuelta < 2; vuelta++) for (const e of cerca(p.x, p.z)) {
      if (p.x < e.x0 - radio || p.x > e.x1 + radio || p.z < e.z0 - radio || p.z > e.z1 + radio) continue;
      const alero = fijo(e) ? 99 : e.r.length === 2 ? 2.15 : e.h || 99;
      if (alt >= alero - 0.35) continue;     // ya está por encima: se pasa
      let mejor = 1e9, mx = 0, mz = 0;
      for (let i = 0; i < e.r.length; i++) {
        const [ax, az_] = e.r[i], [bx, bz] = e.r[(i + 1) % e.r.length], dx = bx - ax, dz = bz - az_;
        const s = Math.max(0, Math.min(1, ((p.x - ax) * dx + (p.z - az_) * dz) / (dx * dx + dz * dz || 1)));
        const px = ax + dx * s, pz = az_ + dz * s, d = Math.hypot(p.x - px, p.z - pz);
        if (d < mejor) { mejor = d; mx = px; mz = pz; }
      }
      const dentro = e.r.length > 2 && dentroDe(e.r, p.x, p.z);
      if (!dentro && mejor >= radio) continue;
      const s = dentro ? -1 : 1, d = mejor || 0.001;
      p.x = mx + (p.x - mx) / d * s * radio; p.z = mz + (p.z - mz) / d * s * radio;
      if (alero < 99) {
        let i_ = 0, m_ = 1e9;
        for (let i = 0; i < e.r.length; i++) {
          const [ax, az_] = e.r[i], [bx, bz] = e.r[(i + 1) % e.r.length], dx = bx - ax, dz = bz - az_;
          const s_ = Math.max(0, Math.min(1, ((mx - ax) * dx + (mz - az_) * dz) / (dx * dx + dz * dz || 1))), d_ = Math.hypot(mx - ax - dx * s_, mz - az_ - dz * s_);
          if (d_ < m_) { m_ = d_; i_ = i; }
        }
        const nl = Math.hypot(p.x - mx, p.z - mz) || 1;
        pared = { mx, mz, ox: (p.x - mx) / nl, oz: (p.z - mz) / nl, e, cara: e.caras && e.caras[i_] };
        tope = alero; sinPared = 0;
      }
    }
  };
  // el suelo bajo los pies: la calle o el tejado que haya debajo
  function apoyo(x, z, desde) {
    let h = 0;
    for (const e of cerca(x, z)) {
      if (e.r.length < 3 || !e.h || fijo(e) || x < e.x0 || x > e.x1 || z < e.z0 || z > e.z1 || !dentroDe(e.r, x, z)) continue;
      if (desde >= e.h - 0.5) h = Math.max(h, cima(e, x, z));
    }
    return h;
  }

  // ---------- la torre de la iglesia, que sí se trepa ----------
  const TORRE = [36, 100], cuadro_t = m => [[TORRE[0] - m, TORRE[1] - m], [TORRE[0] + m, TORRE[1] - m], [TORRE[0] + m, TORRE[1] + m], [TORRE[0] - m, TORRE[1] + m]];
  const bloque = (m, h, tipo) => ({ r: cuadro_t(m), x0: TORRE[0] - m, x1: TORRE[0] + m, z0: TORRE[1] - m, z1: TORRE[1] + m, h, tipo, plantas: 0, cx: TORRE[0], cz: TORRE[1] });
  const torre = bloque(3.6, 24.6, 7);
  {
    const iglesia = cerca(54, 106).find(e => e.tipo === 1 && e.r.length > 2 && dentroDe(e.r, 54, 106));
    if (iglesia) {        // la planta de la iglesia sin la torre, que va aparte
      iglesia.r = [[74.1, 114], [74, 105.1], [72.9, 105.1], [72.5, 101.2], [68.9, 99.2], [68.9, 96.1], [39.7, 96.8], [39.7, 103.6], [41, 114.9], [48.1, 114.4], [48.2, 119.9], [74.3, 117.1]];
      iglesia.caras = null; iglesia.x0 = 39.7;
    }
    meter(torre); meter(bloque(1.2, 29, 1));     // el segundo es el cuerpecillo de arriba: ahí ya no se pasa
  }
  // la torre se estrecha según se sube
  const ajustaTorre = () => { torre.r = cuadro_t(alt < 13 ? 3.6 : alt < 18.15 ? 3.3 : 3.1); };

  // ---------- botón de salto ----------
  const boton = document.createElement('button');
  boton.className = 'btn'; boton.id = 'bsalto'; boton.textContent = '⤴️'; boton.setAttribute('aria-label', 'Saltar');
  document.body.appendChild(boton);
  boton.addEventListener('pointerdown', e => { e.preventDefault(); quiereSaltar = true; });
  addEventListener('keydown', e => { if (e.code === 'Space') { e.preventDefault(); quiereSaltar = true; } });

  // ---------- carros de paja ----------
  const carros = [];
  for (const [x0, z0] of [[12, -94], [55, 106], [20, -40], [-226, 220], [253, 87]]) {
    let [x, z] = enCalle(x0 + 5, z0 + 5);
    const g = new THREE.Group(); g.position.set(x, RELIEVE(x, z), z); scene.add(g);
    caja(2.4, 0.35, 1.6, CUERO, 0, 0.65, 0, g);
    const paja = pon(new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), tela(0xc9a54a), 0, 0.8, 0, g); paja.scale.set(1, 0.8, 0.68);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.86, 0.86]) pon(new THREE.TorusGeometry(0.42, 0.07, 6, 14), OSCURO, dx, 0.45, dz, g);
    carros.push([x, z]);
  }
  {   // y uno al pie de la torre, para tirarse desde arriba
    const x = 35, z = 92.5, g = new THREE.Group(); g.position.set(x, RELIEVE(x, z), z); scene.add(g);
    caja(2.4, 0.35, 1.6, CUERO, 0, 0.65, 0, g);
    const paja = pon(new THREE.SphereGeometry(1.2, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), tela(0xc9a54a), 0, 0.8, 0, g); paja.scale.set(1, 0.8, 0.68);
    for (const dx of [-0.75, 0.75]) for (const dz of [-0.86, 0.86]) pon(new THREE.TorusGeometry(0.42, 0.07, 6, 14), OSCURO, dx, 0.45, dz, g);
    carros.push([x, z]);
  }

  // ---------- farolas que se funden ----------
  const halo = halos.geometry.attributes.position, altoHalo = farolas.map((_, i) => halo.getY(i));
  halos.material.size = 4.6; charcos.material.opacity = 0.17;
  const M9 = new THREE.Matrix4(), vacia = new THREE.Matrix4().makeScale(0, 0, 0), charco = farolas.map((_, i) => { const m = new THREE.Matrix4(); charcos.getMatrixAt(i, m); return m; });
  const estado = farolas.map(() => ({ t: -1, luz: true }));
  const ENC = new THREE.Color(0xffd48a), APAG = new THREE.Color(0x1a1712);
  farolas.forEach((_, i) => bombillas.setColorAt(i, ENC));
  bombillas.material.color.set(0xffffff); bombillas.instanceColor.needsUpdate = true;
  function luz(i, si) {
    if (estado[i].luz === si) return;
    estado[i].luz = si;
    halo.setY(i, si ? altoHalo[i] : -500); bombillas.setColorAt(i, si ? ENC : APAG); charcos.setMatrixAt(i, si ? charco[i] : vacia);
    halo.needsUpdate = bombillas.instanceColor.needsUpdate = charcos.instanceMatrix.needsUpdate = true;
  }

  // ---------- niebla que se arrastra ----------
  const texNiebla = lienzoT(128, 128, g => {
    for (let i = 0; i < 22; i++) {
      const x = 34 + az() * 60, y = 44 + az() * 40, r = 14 + az() * 26, d = g.createRadialGradient(x, y, 1, x, y, r);
      d.addColorStop(0, 'rgba(195,210,235,.3)'); d.addColorStop(1, 'rgba(190,205,230,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  });
  const jirones = [];
  for (let i = 0; i < 70; i++) {
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: texNiebla, transparent: true, opacity: 0.7, depthWrite: false, fog: false }));
    const t = 6 + az() * 9; s.scale.set(t, t * 0.42, 1); scene.add(s);
    jirones.push({ s, x: (az() - 0.5) * 70, z: (az() - 0.5) * 70, y: 0.5 + az() * 1.4, v: 0.3 + az() * 0.7 });
  }
  const velo = document.createElement('div'); velo.id = 'sombraVelo'; document.body.appendChild(velo);

  // ---------- sonido ----------
  const son = crearSonidos(), tono = son.tono;

  // ---------- agarres: las repisas, dinteles, balcones y cornisas que dibuja el pueblo ----------
  function repisas(w) {
    const { e, cara: c } = w, alto = e.r.length === 2 ? 2.15 : e.h, l = [0.06, alto], col = [];
    if (c && e.plantas) {
      const n = Math.floor(c.L / (c.calle ? 3.2 : 4.6));
      for (let k = 0; k < n; k++) col.push((k + 0.5) * c.L / n);
      if (n) for (let f = 0; f < e.plantas; f++) {
        const y = 0.35 + f * 2.85;
        if (y + 2.5 > alto) continue;
        l.push(y + 0.71, y + 2.15);                              // repisa y dintel
        if (c.calle && f === 1) l.push(y + 0.62, y + 1.47);     // balcón y barandilla
      }
      l.push(alto - 0.2);                                        // cornisa
    }
    l.sort((a_, b_) => a_ - b_);
    const r = [l[0]];
    for (let i = 1; i < l.length; i++) {                          // juntas de la pared donde no hay nada
      const d = l[i] - r[r.length - 1];
      if (d < 0.09) continue;
      const n = Math.ceil(d / 0.5); for (let k = 1; k <= n; k++) r.push(l[i] - d + d * k / n);
    }
    return { y: r, col };
  }
  let trepa = null;
  const DUR = 0.75;   // lo que se tarda en subir el alero
  const MIEMBROS = [['mano', 'l', 1], ['pie', 'r', -1], ['mano', 'r', -1], ['pie', 'l', 1]];
  const bajoDe = (l, v) => { let r = l[0]; for (const y of l) if (y <= v) r = y; return r; };
  function agarrar(dt) {
    const w = pared, c = w.cara;                // a lo largo de la pared: (-oz, ox), que es la x del cuerpo
    let du = 0;
    if (!trepa || trepa.e !== w.e || trepa.c !== c) trepa = { e: w.e, c, r: repisas(w), m: {} };
    if (c && trepa.r.col.length) {                                // se centra en la columna de ventanas más cercana
      const u = (pos.x - c.p[0]) * c.ux + (pos.z - c.p[1]) * c.uz;
      const uk = trepa.r.col.reduce((a_, b_) => Math.abs(b_ - u) < Math.abs(a_ - u) ? b_ : a_);
      if (Math.abs(uk - u) < 0.9) du = uk - u;
    }
    trepa.du = al(trepa.du || 0, du, dt * 6);
    const suelo_ = RELIEVE(w.mx, w.mz), h = pos.y - suelo_, R = trepa.r.y;
    const libre = tipo => !MIEMBROS.some(([t_, l]) => t_ === tipo && trepa.m[t_ + l] && trepa.m[t_ + l].k < 1);
    for (const [tipo, l, s] of MIEMBROS) {
      const id = tipo + l, mano = tipo === 'mano', x = s * (mano ? 0.25 : 0.21);
      let m = trepa.m[id];
      if (!m) m = trepa.m[id] = { y: bajoDe(R, h + (mano ? (s > 0 ? 2.25 : 1.85) : (s > 0 ? 0.55 : 0.2))), de: 0, k: 1 }, m.de = m.y;
      const rel = m.y - h;
      if (m.k >= 1 && (mano ? rel < 1.45 || rel > 2.45 : rel < -0.08 || rel > 0.85) && libre(tipo)) {
        const y = bajoDe(R, h + (mano ? 2.28 : 0.68));
        if (Math.abs(y - m.y) > 0.05) { m.de = m.y; m.y = y; m.k = 0; son.agarre(); }
      }
      m.k = Math.min(1, m.k + dt / 0.17);
      const y = m.de + (m.y - m.de) * m.k, fuera = (mano ? 0.07 : 0.12) + 0.13 * Math.sin(m.k * Math.PI);
      // punto en el mundo: sobre la pared, un poco por fuera
      const ax = pos.x - w.ox * 0.55, az_ = pos.z - w.oz * 0.55, d = trepa.du + x;
      const px = ax + (-w.oz) * d + w.ox * fuera, pz = az_ + w.ox * d + w.oz * fuera;
      m.mundo = new THREE.Vector3(px, suelo_ + y + (mano ? -0.03 : 0.1), pz);
    }
  }

  // ---------- sigilo ----------
  let sigilo = false, autos = 0;
  const bs = document.createElement('button');
  bs.className = 'btn'; bs.id = 'bsigilo'; bs.textContent = '🥷'; bs.setAttribute('aria-label', 'Agacharse');
  document.body.appendChild(bs);
  const agacha = v => { sigilo = v; bs.classList.toggle('on', v); };
  bs.addEventListener('pointerdown', e => { e.preventDefault(); agacha(!sigilo); });
  addEventListener('keydown', e => { if (e.code === 'KeyC') agacha(!sigilo); });

  // ---------- dónde están las 12 uvas: en la calle, en tejados y en la torre ----------
  const calleDe = (x, z) => {
    let m = 1e9, n = '';
    for (const c of calles) for (const [px, pz] of c.p) { const d = (px - x) ** 2 + (pz - z) ** 2; if (d < m && c.nombre) { m = d; n = c.nombre; } }
    return n;
  };
  {
    const de_ = nombre => sitios.find(s => s.nombre === nombre);
    const lista = ['Ayuntamiento', 'La iglesia', 'La fuente de la entrada', 'Casa de la Cultura', 'Mi Pequeño Rincón', 'Centro de salud', 'Plaza Rocanales'].map(n => ({ nombre: n, x: de_(n).x, z: de_(n).z, alto: 0 }));
    const usados = new Set();
    const sirve = e => e.tipo === 0 && e.r.length > 2 && e.h >= 3 && e.h <= 8.5 && e.area > 60 && e.area < 400 && !usados.has(e) && dentroDe(e.r, e.cx, e.cz) &&
      e.r.some(([ax, az_], i) => {                       // que tenga al menos una fachada libre por donde subir
        const [bx, bz] = e.r[(i + 1) % e.r.length], mx = (ax + bx) / 2, mz = (az_ + bz) / 2, L = Math.hypot(bx - ax, bz - az_);
        let nx = -(bz - az_) / L, nz = (bx - ax) / L;
        if (dentroDe(e.r, mx + nx * 0.3, mz + nz * 0.3)) { nx = -nx; nz = -nz; }
        return L > 4 && !ocupado(mx + nx * 2, mz + nz * 2);
      });
    for (const [x, z] of [[50, -60], [40, 35], [-55, 60], [100, -25]]) {
      let mejor = null, m = 1e9;
      for (const e of edificios) { const d = (e.cx - x) ** 2 + (e.cz - z) ** 2; if (d < m && sirve(e)) { m = d; mejor = e; } }
      if (!mejor) continue;
      usados.add(mejor);
      lista.push({ nombre: `Tejado de ${calleDe(mejor.cx, mejor.cz)}`, x: mejor.cx, z: mejor.cz, alto: apoyo(mejor.cx, mejor.cz, 99) });
    }
    lista.push({ nombre: 'Lo alto de la torre', x: TORRE[0] + 2.35, z: TORRE[1], alto: cima(torre, TORRE[0] + 2.35, TORRE[1]) });
    uvas.forEach((u, i) => { u.s = lista[i] || u.s; u.m.position.set(u.s.x, RELIEVE(u.s.x, u.s.z) + (u.s.alto || 0) + 1.35, u.s.z); });
  }
  // el mapa pequeño y el grande enseñan las uvas que faltan
  const comoJugando = f => () => { const m = modo; if (m !== 'menu') modo = 'juego'; f(); modo = m; };

  // ---------- uvas: cogerlas con la mano, con brillo dorado ----------
  let cogidas_ = 0, coger = null;
  const destellos = [];
  const texBrillo = lienzoT(64, 64, g => {
    const d = g.createRadialGradient(32, 32, 1, 32, 32, 31);
    d.addColorStop(0, 'rgba(255,248,210,1)'); d.addColorStop(0.3, 'rgba(255,200,70,.75)'); d.addColorStop(1, 'rgba(255,170,30,0)');
    g.fillStyle = d; g.fillRect(0, 0, 64, 64);
  });
  const oro = extra => Object.assign({ map: texBrillo, color: 0xffd060, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false }, extra);
  function estallido(x, y, z) {
    const n = 110, p = new Float32Array(n * 3), v = [];
    for (let i = 0; i < n; i++) {
      p.set([x, y, z], i * 3);
      const a = Math.random() * 6.283, b = Math.acos(2 * Math.random() - 1), s = 0.8 + Math.random() * 2.6;
      v.push([Math.sin(b) * Math.cos(a) * s, Math.abs(Math.cos(b)) * s + 0.8, Math.sin(b) * Math.sin(a) * s]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial(oro({ size: 0.24 }))); m.frustumCulled = false; scene.add(m);
    const luzon = new THREE.Sprite(new THREE.SpriteMaterial(oro({}))); luzon.position.set(x, y, z); scene.add(luzon);
    const aro = new THREE.Mesh(new THREE.RingGeometry(0.85, 1, 40), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    aro.rotation.x = -Math.PI / 2; aro.position.set(x, y - 0.6, z); scene.add(aro);
    destellos.push({ m, v, luzon, aro, t: 0 });
  }
  function moverDestellos(dt) {
    for (let i = destellos.length - 1; i >= 0; i--) {
      const d = destellos[i], p = d.m.geometry.attributes.position; d.t += dt;
      d.v.forEach((v, j) => { v[1] -= 3.4 * dt; p.setXYZ(j, p.getX(j) + v[0] * dt, p.getY(j) + v[1] * dt, p.getZ(j) + v[2] * dt); });
      p.needsUpdate = true;
      d.m.material.opacity = Math.max(0, 1 - d.t / 1.4);
      d.luzon.scale.setScalar(1.2 + d.t * 5); d.luzon.material.opacity = Math.max(0, 1 - d.t * 2.4);
      d.aro.scale.setScalar(0.4 + d.t * 3.2); d.aro.material.opacity = Math.max(0, 0.9 - d.t * 1.5);
      if (d.t > 1.4) { for (const o of [d.m, d.luzon, d.aro]) { scene.remove(o); o.material.dispose(); } d.m.geometry.dispose(); d.aro.geometry.dispose(); destellos.splice(i, 1); }
    }
  }
  let crono = 0, segundo = -1, pillajes = 0;
  let puntos_ = 0, limpias = 0, manchado_ = false, ganado = false;
  const rotulo_ = () => { document.getElementById('top').textContent = `⏱ ${reloj(crono)} · 🍇 ${cogidas_}/12 · ⭐ ${puntos_}`; };
  const final_ = crearFinal();

  // ---------- vecinos, palomas y guardias ----------
  const negro = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'pillado' }));
  let preso = -1;                                   // segundos desde que te han pillado
  const vida = crearVida({ son, alPillar: () => {
    if (preso >= 0) return;
    preso = 0; pillajes++; manchado_ = true; if (!ganado) crono += 30; rotulo_(); son.pillado();
    negro.innerHTML = '<div><b>⛓️ ¡Te han pillado!</b><span>Vuelves a la plaza · +30 s</span></div>'; negro.classList.add('on');
    try { navigator.vibrate && navigator.vibrate([60, 60, 120]); } catch (e) {}
  } });
  function prisionero(dt) {
    if (preso < 0) return;
    const antes = preso; preso += dt;
    if (antes < 1.1 && preso >= 1.1) {              // a oscuras, de vuelta a la plaza
      window.__sombra.poner(inicio[0], inicio[1], 0); camAng = jugador.rotation.y = rumboIni; camAlto = 0; mirar.id = null; camLista = false; dCam = 5.4; hCam = 2.9; mCam = 1.45; agacha(false); vida.reinicia(6);
    }
    if (preso >= 1.9) { preso = -1; negro.classList.remove('on'); }
  }
  function uvasSombra(dt, ahora) {
    for (const u of uvas) {
      if (u.cogida) continue;
      const base = RELIEVE(u.s.x, u.s.z) + (u.s.alto || 0);
      u.m.rotation.y += dt * 1.6; u.m.position.y = base + 1.35 + Math.sin(ahora / 350) * 0.08;
      if (!coger && modo === 'paseo' && preso < 0 && Math.hypot(u.s.x - pos.x, u.s.z - pos.z) < 1.7 && Math.abs(pos.y - base) < 2) {
        u.cogida = true; u.m.children[u.m.children.length - 1].visible = false;
        coger = { u, t: 0, x: pos.x, z: pos.z, hecho: false }; agacha(false);
      }
    }
    if (!coger) return;
    const c = coger; c.t += dt;
    if (c.t < 0.5) { pos.x = c.x; pos.z = c.z; jugador.rotation.y = Math.atan2(c.u.s.x - c.x, c.u.s.z - c.z) + 0.25; }
    if (!c.hecho && c.t > 0.3) {
      c.hecho = true; cogidas_++;
      const limpia = !manchado_ && !vida.estado.cazando;        // sin que te hayan pillado desde la anterior ni te persigan
      manchado_ = false; puntos_ += limpia ? 150 : 100; if (limpia) limpias++;
      rotulo_();
      const p = c.u.m.position; estallido(p.x, p.y + 0.4, p.z); c.u.m.visible = false;
      son.uva();
      avisar(`🍇 ${c.u.s.nombre} · ${limpia ? '+150 ¡limpia!' : '+100'}`);
      if (cogidas_ === 12 && !ganado) {
        ganado = true; const datos = { segundos: Math.round(crono), puntos: puntos_, pillajes, limpias };
        modo = 'fin'; son.campana(); cohetes(); final_.ganar(datos);
        FIESTA.escena(() => { if (modo === 'fin') document.getElementById('fin').hidden = false; }, 2800);
      }
    }
    if (c.t > 0.65) coger = null;
  }

  // ---------- lo que pasa en cada fotograma (justo antes de dibujar) ----------
  const pinta = renderer.render.bind(renderer);
  let antes_ = performance.now(), t = 0, fase_ = 0, ux = pos.x, uz = pos.z, vel = 0, aire = 0, rueda = -1, corona = null, pisaba = true;
  const cam = new THREE.Vector3(), prueba = new THREE.Vector3(), ojo = new THREE.Vector3(), mira = new THREE.Vector3(), foco = new THREE.Vector3();
  let camLista = false, dCam = 5.4, hCam = 2.9, mCam = 1.45, dLibre = 5.4, yLibre = 0, temblor = 0, zancada = 0, ultimaCampana = -99;
  // líneas de velocidad en los bordes al correr a tope
  const veloc = document.body.appendChild(Object.assign(document.createElement('div'), { id: 'veloc' }));
  {
    const cv = document.createElement('canvas'); cv.width = 360; cv.height = 720;
    const g = cv.getContext('2d'); g.lineCap = 'round';
    for (let i = 0; i < 120; i++) {
      const a = az() * 6.283, r = 0.66 + az() * 0.3, l = 0.08 + az() * 0.16, x = Math.cos(a), y = Math.sin(a);
      const x0 = 180 + x * 250 * r, y0 = 360 + y * 500 * r, x1 = 180 + x * 250 * (r + l), y1 = 360 + y * 500 * (r + l);
      const d = g.createLinearGradient(x0, y0, x1, y1); d.addColorStop(0, 'rgba(215,230,255,0)'); d.addColorStop(1, 'rgba(215,230,255,.85)');
      g.strokeStyle = d; g.lineWidth = 1 + az() * 2.2; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x1, y1); g.stroke();
    }
    veloc.style.backgroundImage = `url(${cv.toDataURL()})`;
  }
  const fps = /[?&]fps/.test(location.search) ? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'pill' })) : null;
  if (fps) fps.style.cssText = 'left:50%;transform:translateX(-50%);bottom:8px;font-size:12px';
  let cuadros = 0, desde_ = performance.now();
  renderer.render = (esc, c) => {
    const ahora = performance.now(), dt = Math.min(0.05, (ahora - antes_) / 1000); antes_ = ahora; t += dt; sinPared += dt;
    if (preso >= 0) { joy.x = joy.y = 0; for (const k in teclas) teclas[k] = 0; pos.x = ux; pos.z = uz; quiereSaltar = false; }
    prisionero(dt); ajustaTorre();
    const mapa = document.getElementById('grande').style.display === 'flex';   // con el mapa abierto no corre el tiempo ni vigilan
    if (modo === 'paseo' && preso < 0 && !ganado && !mapa) { crono += dt; if ((crono | 0) !== segundo) { segundo = crono | 0; rotulo_(); } }
    if (Math.hypot(pos.x - ux, pos.z - uz) > 12) { alt = vy = maxCaida = 0; camLista = false; ux = pos.x; uz = pos.z; corona = null; rueda = -1; }   // si se ha saltado de sitio, al suelo
    const empuja = Math.hypot(joy.x, joy.y) > 0.25 || ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => teclas[k]);
    // agachado se anda despacio (se recorta el paso que acaba de dar)
    if (sigilo && alt >= 0) { pos.x = ux + (pos.x - ux) * 0.42; pos.z = uz + (pos.z - uz) * 0.42; }
    const suelo_ = RELIEVE(pos.x, pos.z), calle_ = PISO(pos.x, pos.z) - suelo_;
    const debajo = Math.max(calle_, apoyo(pos.x, pos.z, alt + 0.2));
    trepando = false;
    if (corona) {                                                  // subiendo el alero
      corona.t += dt; const k = Math.min(1, corona.t / DUR);
      const sube = Math.min(1, k / 0.6), av = Math.max(0, k - 0.6) / 0.4, arriba = corona.fin + 0.12;
      alt = corona.alt + (arriba - corona.alt) * sube * sube * (3 - 2 * sube) - 0.12 * av;
      pos.x = corona.x - corona.ox * 1.05 * av; pos.z = corona.z - corona.oz * 1.05 * av;
      jugador.rotation.y = Math.atan2(-corona.ox, -corona.oz);
      vy = 0; maxCaida = alt; agarrado = false;
      if (k >= 1) {
        if (corona.fin > 2.6 && t - ultimaCampana > 20) { ultimaCampana = t; son.campana(); avisar('🔔 ¡Arriba!', 2); }
        corona = null;
      }
    } else if (sinPared < 0.12 && empuja && modo !== 'menu' && !coger) {   // empujando contra una pared: arriba
      trepando = agarrado = true; vy = 0; alt += 2.7 * dt; maxCaida = alt; agacha(false);
      if (pared && alt >= tope - 1.75) {                            // las manos llegan al borde
        const x = pos.x - pared.ox * 1.05, z = pos.z - pared.oz * 1.05;
        corona = { t: 0, x: pos.x, z: pos.z, ox: pared.ox, oz: pared.oz, alt, borde: RELIEVE(pared.mx, pared.mz) + tope, fin: Math.max(tope, apoyo(x, z, tope + 0.5)) };
        agarrado = false; sinPared = 9;
      }
    } else if (agarrado && !empuja && alt > debajo + 0.1) {       // quieto, colgado
      vy = 0;
    } else {
      agarrado = false;
      if (pisaba && vy <= 0 && alt > debajo && alt - debajo < 0.5) { alt = maxCaida = debajo; vy = 0; }   // bajando una cuesta o un tejado, los pies no se despegan
      if (quiereSaltar && alt <= debajo + 0.05) { vy = 7.6; alt = debajo + 0.02; agacha(false); tono(220, 0.18, 0.08, 0, 'triangle'); }
      // corriendo por un tejado, salta solo al de enfrente
      else if (alt > 2 && alt <= debajo + 0.05 && vel > 4 && !sigilo) {
        const dx = Math.sin(jugador.rotation.y), dz = Math.cos(jugador.rotation.y);
        if (apoyo(pos.x + dx * 0.8, pos.z + dz * 0.8, alt + 0.2) < alt - 1.4)
          for (let d = 2; d <= 5.5; d += 0.5) if (apoyo(pos.x + dx * d, pos.z + dz * d, alt + 1.6) > alt - 2.6) { vy = 7.4; alt += 0.02; autos++; tono(240, 0.16, 0.08, 0, 'triangle'); break; }
      }
      vy -= 19 * dt; alt += vy * dt; maxCaida = Math.max(maxCaida, alt);
      if (alt <= debajo) {
        const caida = maxCaida - debajo, enPaja = carros.some(([x, z]) => Math.hypot(x - pos.x, z - pos.z) < 2.2);
        if (caida > 5) { avisar(enPaja ? '🌾 ¡Salto de fe!' : '💥 ¡Menudo golpe!', 2.5); tono(enPaja ? 180 : 70, 0.35, 0.2, 0, 'triangle'); }
        if (aire > 0.35 && (caida > 2.2 || vel > 3.5) && !(enPaja && caida > 5)) rueda = 0;
        if (aire > 0.2) son.golpe(debajo > 2, Math.max(0.25, Math.min(1, caida / 4)));
        if (aire > 0.35 && caida > 2.2) {                           // salto alto: tiembla la cámara y vibra el móvil
          temblor = Math.min(0.3, 0.07 + caida * 0.035);
          try { navigator.vibrate && navigator.vibrate(enPaja ? 20 : Math.min(70, 20 + caida * 8 | 0)); } catch (e) {}
        }
        alt = debajo; vy = 0; maxCaida = alt;
      }
    }
    if (quiereSaltar && agarrado) { agarrado = false; sinPared = 9; vy = 2; }     // soltarse
    quiereSaltar = false;
    const enSuelo = !agarrado && !corona && alt <= debajo + 0.05;
    aire = enSuelo ? 0 : aire + dt; pisaba = enSuelo;
    if (rueda >= 0) {                                              // voltereta: sigue avanzando
      rueda += dt / 0.6;
      if (!empuja && enSuelo) { pos.x += Math.sin(jugador.rotation.y) * 3 * dt; pos.z += Math.cos(jugador.rotation.y) * 3 * dt; chocar(pos, 0.55); }
      if (rueda >= 1 || agarrado) rueda = -1;
    }
    pos.y = RELIEVE(pos.x, pos.z) + alt;
    uvasSombra(dt, ahora); moverDestellos(dt);
    vel = al(vel, Math.min(12, Math.hypot(pos.x - ux, pos.z - uz) / (dt || 1)), dt * 12); ux = pos.x; uz = pos.z;

    // postura
    if (anim) {
      const estado_ = corona ? 'coronar' : agarrado && pared ? 'trepar' : rueda >= 0 ? 'voltereta' : !enSuelo && aire > 0.08 ? 'salto'
        : sigilo ? (vel > 0.35 ? 'sigilo' : 'agachado') : vel > 3.2 ? 'correr' : vel > 0.35 ? 'andar' : 'quieto';
      fase_ += dt * (estado_ === 'correr' ? 5.6 + vel * 0.9 : estado_ === 'sigilo' ? 3.6 + vel * 1.2 : 3.4 + vel * 1.6);
      const p = { estado: estado_, t, fase: fase_, vy, suelo: enSuelo && rueda < 0, k: corona ? Math.min(1, corona.t / DUR) : Math.max(0, rueda) };
      // pegado a la pared al trepar
      anim.raiz.position.z = al(anim.raiz.position.z, estado_ === 'trepar' ? 0.2 : 0, dt * 10);
      if (estado_ === 'trepar') {
        jugador.rotation.y = Math.atan2(-pared.ox, -pared.oz);
        agarrar(dt);
        jugador.updateMatrixWorld(true);
        p.manos = {}; p.pies = {};
        for (const [tipo, l] of MIEMBROS) (tipo === 'mano' ? p.manos : p.pies)[l] = anim.cuerpo.worldToLocal(trepa.m[tipo + l].mundo.clone());
        p.balanceo = (trepa.m.manol.y - trepa.m.manor.y) * 0.18;
      } else if (corona && p.k < 0.75) {                          // las dos manos agarradas al borde
        trepa = null; jugador.rotation.y = Math.atan2(-corona.ox, -corona.oz);
        jugador.updateMatrixWorld(true);
        p.manos = {};
        for (const [l, s_] of [['l', 1], ['r', -1]]) {
          const bx = corona.x - corona.ox * 0.52 - corona.oz * 0.24 * s_, bz = corona.z - corona.oz * 0.52 + corona.ox * 0.24 * s_;
          p.manos[l] = anim.cuerpo.worldToLocal(new THREE.Vector3(bx, corona.borde + 0.04, bz));
        }
      } else { trepa = null; if (coger) { jugador.updateMatrixWorld(true); const u = coger.u.m.position; p.coger = { k: coger.t / 0.65, punto: anim.cuerpo.worldToLocal(new THREE.Vector3(u.x, u.y + 0.35, u.z)) }; } }
      anim.actualiza(dt, p);
      // pisadas: una por cada zancada de la animación
      const z = Math.floor((fase_ - Math.PI / 2) / Math.PI);
      if (z !== zancada) {
        zancada = z;
        if (modo !== 'menu' && enSuelo && (estado_ === 'andar' || estado_ === 'correr' || estado_ === 'sigilo'))
          son.paso(alt > 2, estado_ === 'correr' ? 1 : estado_ === 'andar' ? 0.65 : 0.22);
      }
      heroe.viento(t, agarrado ? 0.12 : !enSuelo ? 0.9 : vel > 3.2 ? 0.75 : vel > 0.35 ? 0.25 : 0.06);
    }

    if (!mapa) vida.actualiza(dt, { x: pos.x, y: pos.y, z: pos.z, alt, vel, sigilo, colgado: agarrado || !!corona, activo: modo === 'paseo' && preso < 0 });

    // cámara propia: suave, cerca al trepar, lejos por los tejados y sin meterse en las casas
    son.ambiente(alt, vel);
    temblor *= Math.exp(-dt * 7);
    const deprisa = modo !== 'menu' && !sigilo && !agarrado && vel > 5.2;
    if (modo !== 'menu') {
      const colgado = agarrado || !!corona, tejado = !colgado && alt > 2.2;
      // trepando y empujando recto, la cámara se coloca a la espalda
      const recto = (joy.y < -0.3 && Math.abs(joy.x) < 0.45) || teclas.w || teclas.arrowup;
      if (colgado && pared && mirar.id === null && recto) {
        const obj = Math.atan2(-pared.ox, -pared.oz);
        camAng += Math.atan2(Math.sin(obj - camAng), Math.cos(obj - camAng)) * Math.min(1, dt * 2.2);
      }
      dCam = al(dCam, (colgado ? 4 : tejado ? 7.4 : sigilo ? 4.5 : 5.4) + (deprisa ? 0.5 : 0), dt * 2.4);
      hCam = al(hCam, colgado ? 2.2 : tejado ? 3.9 : sigilo ? 2.4 : 2.9, dt * 2.6);
      mCam = al(mCam, colgado ? 1.3 : tejado ? 1.05 : sigilo ? 1.1 : 1.45, dt * 3);
      const ry = pos.y, sx = Math.sin(camAng), sz = Math.cos(camAng);
      foco.set(pos.x, ry + mCam, pos.z);
      if (centro.dentro(pos.x, pos.z)) {                              // en el pasaje del centro comercial manda su cámara, bajo el techo
        if (!camLista || ojo.distanceTo(c.position) > 5) ojo.copy(c.position); else ojo.lerp(c.position, 1 - Math.exp(-dt * 10));
        mira.copy(foco); dLibre = 4; yLibre = 0;
      } else {
        // si detrás no hay sitio, se sube hasta que lo haya
        const alto_ = hCam + camAlto * 0.8, destino = extra => prueba.set(pos.x - sx * dCam, ry + alto_ + extra, pos.z - sz * dCam);
        let extra = 0, mejor = -1;
        for (const e of [0, 1.3, 2.8, 5, 8]) {
          const f = hueco_(foco, destino(e));
          if (f > mejor + 0.02) { mejor = f; extra = e; }
          if (f * dCam >= 3.4) { extra = e; break; }
        }
        yLibre = camLista ? al(yLibre, extra, dt * 3.5) : extra;
        const d = hueco_(foco, destino(yLibre)) * dCam;
        if (!camLista) dLibre = d;
        dLibre = Math.min(d, al(dLibre, d, dt * 2.2));                // se acerca al momento y se aleja despacio
        cam.copy(foco).lerp(destino(yLibre), dLibre / dCam);
        if (!camLista) { ojo.copy(cam); mira.copy(foco); }
        else { ojo.lerp(cam, 1 - Math.exp(-dt * 9)); mira.lerp(foco, 1 - Math.exp(-dt * 14)); }
        const libre_ = hueco_(foco, ojo);                             // y el suavizado tampoco puede cortar una esquina
        if (libre_ < 1) ojo.copy(foco).lerp(prueba.copy(ojo), libre_);
      }
      camLista = true;
      c.position.copy(ojo);
      c.position.x += Math.cos(camAng) * temblor * 0.5 * Math.sin(t * 41);
      c.position.z -= Math.sin(camAng) * temblor * 0.5 * Math.sin(t * 41);
      c.position.y += temblor * Math.sin(t * 57);
      c.lookAt(mira);
    } else camLista = false;
    // sensación de velocidad: se abre el objetivo y aparecen líneas
    const fov = al(c.fov, deprisa ? 70 : 62, dt * 4);
    if (Math.abs(fov - c.fov) > 0.02) { c.fov = fov; c.updateProjectionMatrix(); }
    const ve = deprisa ? Math.min(0.55, (vel - 5.2) * 0.5) : 0;
    veloc.style.opacity = ve.toFixed(2);
    if (ve) veloc.style.transform = `scale(${(1 + (t * 3.2 % 1) * 0.09).toFixed(3)})`;

    // farolas: parpadean al acercarse y se funden
    farolas.forEach(([x, z], i) => {
      const f = estado[i], dd = (x - pos.x) ** 2 + (z - pos.z) ** 2;
      if (f.t < 0) { if (modo !== 'menu' && dd < 100 && Math.random() < dt * 2.5) f.t = 0; return; }
      if (f.t < 1.3) {
        f.t += dt; luz(i, f.t < 1.3 && Math.random() > f.t * 0.55);
        if (f.t >= 1.3) { tono(1500, 0.06, 0.05, 0, 'square'); tono(90, 0.3, 0.12, 0.02, 'sawtooth'); }
      } else if (dd > 4900) { f.t = -1; luz(i, true); }
    });
    // niebla
    for (const j of jirones) {
      j.x += j.v * dt; if (j.x > 35) j.x -= 70;
      let x = pos.x + j.x, z = pos.z + j.z; if (pos.z + j.z - c.position.z > 45) j.z -= 70; if (pos.z + j.z - c.position.z < -45) j.z += 70;
      j.s.position.set(x, RELIEVE(x, z) + j.y, z);
      j.s.material.opacity = Math.min(0.75, Math.max(0, (Math.hypot(x - c.position.x, z - c.position.z) - 5) / 12));
    }
    if (window.__cam) { const [a, d, h, m] = window.__cam, g = jugador.rotation.y + a; c.position.set(pos.x + Math.sin(g) * d, pos.y + h, pos.z + Math.cos(g) * d); c.lookAt(pos.x, pos.y + m, pos.z); }
    pinta(esc, c);
    if (fps && (cuadros++, ahora - desde_ > 1000)) { fps.textContent = `${Math.round(cuadros * 1000 / (ahora - desde_))} fps · ${renderer.info.render.calls} llamadas · ${Math.round(renderer.info.render.triangles / 1000)}k triángulos`; cuadros = 0; desde_ = ahora; }
  };

  // ---------- inicio ----------
  mini = comoJugando(mini); document.getElementById('bmapa').onclick = comoJugando(mapaGrande);
  const comenzar = () => {
    if (!anim) return;
    document.getElementById('fin').hidden = true; puntos_ = limpias = 0; manchado_ = ganado = false;
    son.arrancar(); empezar('paseo'); alt = vy = maxCaida = 0; cogidas_ = 0; crono = 0; pillajes = 0; preso = -1; vida.reinicia(6); coger = null; agacha(false);
    for (const u of uvas) { u.cogida = false; u.m.visible = true; u.m.children[u.m.children.length - 1].visible = true; }
    rotulo_();
    avisar('Que no te vea la guardia en los tejados ni en las zonas rojas. 🥷 te escondes mejor.', 6);
  };
  document.getElementById('jugar').onclick = document.getElementById('otra').onclick = comenzar;
  marcador = () => rotulo_();
  window.__sombra = { vida, final_, tapado, get estado() { return { crono, puntos: puntos_, ganado, pillajes, preso, alt, agarrado, trepando, tope, vel, sigilo, rueda, corona: !!corona, cogidas: cogidas_, autos, temblor }; }, son, farolas, focos: estado, get anim() { return anim; }, poner: (x, z, a) => { pos.x = ux = x; pos.z = uz = z; alt = maxCaida = a; vy = 0; agarrado = false; corona = null; sinPared = 9; }, agacha, saltar: () => { quiereSaltar = true; } };
})();
