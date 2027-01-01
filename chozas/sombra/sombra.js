'use strict';
// MODO SOMBRA: el mismo pueblo de noche, con niebla, farolas que se funden y un encapuchado que trepa.
// Se carga después de juego.js y no cambia el juego de las uvas.
(() => {
  ponerNoche(true);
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
  const heroe = new THREE.Group(); jugador.add(heroe);
  const tela = color => new THREE.MeshLambertMaterial({ color, emissive: color, emissiveIntensity: 0.16, side: THREE.DoubleSide });
  const ROPA_ = tela(0xcfc6b4), FAJIN = tela(0x8a1c22), CUERO = tela(0x5a3a22), OSCURO = tela(0x26262e), PIEL = tela(0xc4906c), PELO = tela(0x33241a), METAL = tela(0xaeb4bd);
  const pon = (geo, mat, x, y, z, padre = heroe) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; padre.add(m); return m; };
  const caja = (w, h, d, mat, x, y, z, padre) => pon(new THREE.BoxGeometry(w, h, d), mat, x, y, z, padre);
  const miembro = (x, y) => { const g = new THREE.Group(); g.position.set(x, y, 0); heroe.add(g); return g; };
  const piernas = [-0.15, 0.15].map(x => {
    const p = miembro(x, 0.86);
    caja(0.23, 0.48, 0.25, OSCURO, 0, -0.24, 0, p);
    caja(0.24, 0.38, 0.27, CUERO, 0, -0.65, 0, p);            // bota alta
    caja(0.25, 0.1, 0.42, CUERO, 0, -0.81, 0.08, p);
    caja(0.27, 0.06, 0.29, OSCURO, 0, -0.47, 0, p);
    return p;
  });
  const brazos = [-0.4, 0.4].map(x => {
    const p = miembro(x, 1.47);
    caja(0.17, 0.36, 0.21, ROPA_, 0, -0.14, 0, p);
    caja(0.19, 0.3, 0.23, CUERO, 0, -0.44, 0, p);             // brazalete
    caja(0.14, 0.14, 0.15, PIEL, 0, -0.66, 0, p);
    caja(0.2, 0.03, 0.24, METAL, 0, -0.35, 0, p);
    return p;
  });
  pon(new THREE.CylinderGeometry(0.28, 0.33, 0.66, 10), ROPA_, 0, 1.2, 0).scale.z = 0.68;
  pon(new THREE.CylinderGeometry(0.34, 0.45, 0.42, 10, 1, true), ROPA_, 0, 0.74, 0).scale.z = 0.68;   // faldón
  caja(0.16, 0.5, 0.03, FAJIN, 0, 0.66, 0.27);                                                          // pico del fajín
  pon(new THREE.CylinderGeometry(0.345, 0.345, 0.14, 10), FAJIN, 0, 0.93, 0).scale.z = 0.7;
  pon(new THREE.CylinderGeometry(0.35, 0.35, 0.06, 10), CUERO, 0, 0.93, 0).scale.z = 0.71;
  caja(0.09, 0.07, 0.03, METAL, 0, 0.93, 0.25);
  const banda = caja(0.07, 0.86, 0.46, CUERO, 0, 1.22, 0); banda.rotation.z = 0.68;
  caja(0.74, 0.09, 0.4, CUERO, 0, 1.52, 0);                                                              // hombreras
  pon(new THREE.SphereGeometry(0.22, 16, 12), PIEL, 0, 1.76, 0.02);
  for (const x of [-0.075, 0.075]) pon(new THREE.SphereGeometry(0.026, 6, 6), OSCURO, x, 1.78, 0.225);
  pon(new THREE.SphereGeometry(0.16, 12, 8, 0, Math.PI * 2, Math.PI * 0.55, Math.PI * 0.45), PELO, 0, 1.75, 0.08);   // perilla
  caja(0.13, 0.025, 0.03, PELO, 0, 1.685, 0.228);
  // capucha puntiaguda, del color de la capa y con ribete dorado
  const CAPUCHA = tela(0x7c1820), ORO = tela(0xd9b565);
  const capucha = pon(new THREE.SphereGeometry(0.3, 20, 14, Math.PI * 0.8, Math.PI * 1.4, 0, Math.PI * 0.74), CAPUCHA, 0, 1.79, -0.01);
  capucha.scale.set(1.02, 1.05, 1.14);
  const cima_ = pon(new THREE.ConeGeometry(0.25, 0.4, 14, 1, true), CAPUCHA, 0, 2.08, -0.09); cima_.rotation.x = -0.75;
  const ribete = pon(new THREE.TorusGeometry(0.25, 0.022, 6, 24, Math.PI * 1.3), ORO, 0, 1.79, 0.22); ribete.rotation.z = -Math.PI * 0.15; ribete.scale.y = 1.1;
  pon(new THREE.ConeGeometry(0.07, 0.17, 4), CAPUCHA, 0, 2.04, 0.27).rotation.x = Math.PI / 2 + 0.5;
  pon(new THREE.CylinderGeometry(0.25, 0.4, 0.22, 14, 1, true), CAPUCHA, 0, 1.52, -0.02).scale.z = 0.75;   // esclavina
  // capa con EBM a la espalda
  const texCapa = lienzoT(512, 768, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#8e1d25'); d.addColorStop(1, '#4c0d14');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 4000; i++) { g.fillStyle = `rgba(0,0,0,${Math.random() * 0.18})`; g.fillRect(Math.random() * w, Math.random() * h, 3, 3); }
    g.strokeStyle = '#d9b565'; g.lineWidth = 14; g.strokeRect(18, 18, w - 36, h - 36);
    g.fillStyle = '#f6ead0'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '900 190px Georgia,serif';
    g.fillText('EBM', w / 2, h * 0.38);
    g.fillStyle = '#d9b565'; g.fillRect(w * 0.2, h * 0.53, w * 0.6, 10);
  });
  const geoCapa = new THREE.PlaneGeometry(0.58, 0.98, 8, 12); geoCapa.translate(0, -0.49, 0);
  const capa = new THREE.Mesh(geoCapa, new THREE.MeshLambertMaterial({ map: texCapa, emissive: 0xffffff, emissiveMap: texCapa, emissiveIntensity: 0.3, side: THREE.DoubleSide }));
  capa.position.set(0, 1.5, -0.29); capa.rotation.y = Math.PI; heroe.add(capa);
  {   // por fuera se lee del derecho: la cara de atrás del plano girado
    const uv = geoCapa.attributes.uv; for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i)); capa.rotation.y = 0;
  }
  const baseCapa = Float32Array.from(geoCapa.attributes.position.array);
  let vuelo = 0.16;
  function ondear(t, quiere, dt) {
    vuelo = al(vuelo, quiere, dt * 4);
    const p = geoCapa.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = baseCapa[i * 3], y = baseCapa[i * 3 + 1], k = -y / 0.98;
      p.setXYZ(i, x * (1 + k * 0.45), y * (1 - vuelo * vuelo * 0.35 * k), -k * vuelo * 1.05 - Math.sin(t * 7 - k * 5 + x * 5) * 0.06 * k * (0.4 + vuelo) - x * x * 0.4);
    }
    p.needsUpdate = true; geoCapa.computeVertexNormals();
  }

  // ---------- nada de gente ni carteles: el pueblo está vacío ----------
  for (const v of vecinos) v.g.visible = false;
  moverVecinos = () => {};
  for (const g of gentePuesta) g.visible = false;
  for (const c of carteles) c.visible = false;

  // ---------- trepar ----------
  const cima = (e, x, z) => {           // altura del tejado (o de la tapia) en un punto, sobre el terreno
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
  let alt = 0, vy = 0, pared = null, sinPared = 9, maxCaida = 0, quiereSaltar = false, trepando = false, agarrado = false, tope = 0;
  const pos = jugador.position;
  // la iglesia y el ayuntamiento van dibujados aparte: de momento no se trepan (se atravesarían)
  const fijo = e => e.tipo === 1 || e.tipo === 2 || (e.tipo === 5 && e.h === 6.3);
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
      if (alero < 99) { pared = [mx, mz]; tope = alero; sinPared = 0; }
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

  // ---------- sonido: viento y campana ----------
  let son = null, campana = 25;
  function sonido() {
    if (son) return;
    try {
      son = new (window.AudioContext || window.webkitAudioContext)();
      const n = son.sampleRate * 4, b = son.createBuffer(1, n, son.sampleRate), d = b.getChannelData(0);
      let v = 0; for (let i = 0; i < n; i++) { v = v * 0.985 + (Math.random() * 2 - 1) * 0.015; d[i] = v * 5; }
      const f = son.createBufferSource(); f.buffer = b; f.loop = true;
      const filtro = son.createBiquadFilter(); filtro.type = 'lowpass'; filtro.frequency.value = 420;
      const g = son.createGain(); g.gain.value = 0.13;
      const o = son.createOscillator(), go = son.createGain(); o.frequency.value = 0.09; go.gain.value = 190; o.connect(go).connect(filtro.frequency); o.start();
      f.connect(filtro).connect(g).connect(son.destination); f.start();
    } catch (e) {}
  }
  function tono(f, dur, vol, cuando = 0, tipo = 'sine') {
    if (!son) return;
    const o = son.createOscillator(), g = son.createGain(), t = son.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(f, t); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    o.connect(g).connect(son.destination); o.start(t); o.stop(t + dur);
  }

  // ---------- lo que pasa en cada fotograma (justo antes de dibujar) ----------
  const pinta = renderer.render.bind(renderer);
  let antes_ = performance.now(), t = 0, paso = 0, ux = pos.x, uz = pos.z;
  const cam = new THREE.Vector3();
  let camLista = false;
  renderer.render = (esc, c) => {
    const ahora = performance.now(), dt = Math.min(0.05, (ahora - antes_) / 1000); antes_ = ahora; t += dt; sinPared += dt;
    const suelo_ = RELIEVE(pos.x, pos.z), calle_ = PISO(pos.x, pos.z) - suelo_;
    if (Math.hypot(pos.x - ux, pos.z - uz) > 12) { alt = vy = 0; camLista = false; }    // si se ha saltado de sitio, al suelo
    const vel = Math.hypot(pos.x - ux, pos.z - uz) / (dt || 1); ux = pos.x; uz = pos.z;
    const empuja = Math.hypot(joy.x, joy.y) > 0.25 || ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'].some(k => teclas[k]);
    const debajo = Math.max(calle_, apoyo(pos.x, pos.z, alt + 0.2));
    trepando = false;
    if (sinPared < 0.12 && empuja && modo !== 'menu') {           // empujando contra una pared: arriba
      trepando = agarrado = true; vy = 0; alt += 4.2 * dt; maxCaida = alt;
    } else if (agarrado && !empuja && alt > debajo + 0.1) {       // quieto, colgado
      vy = 0;
    } else {
      agarrado = false;
      if (quiereSaltar && alt <= debajo + 0.05) { vy = 7.6; alt = debajo + 0.02; tono(220, 0.18, 0.08, 0, 'triangle'); }
      vy -= 19 * dt; alt += vy * dt; maxCaida = Math.max(maxCaida, alt);
      if (alt <= debajo) {
        const caida = maxCaida - debajo;
        if (caida > 5) {
          const enPaja = carros.some(([x, z]) => Math.hypot(x - pos.x, z - pos.z) < 2.2);
          avisar(enPaja ? '🌾 ¡Salto de fe!' : '💥 ¡Menudo golpe!', 2.5); tono(enPaja ? 180 : 70, 0.35, 0.2, 0, 'triangle');
        }
        alt = debajo; vy = 0; maxCaida = alt;
      }
    }
    if (quiereSaltar && agarrado) { agarrado = false; sinPared = 9; vy = 2; }     // soltarse
    quiereSaltar = false;
    const enSuelo = !agarrado && alt <= debajo + 0.05;
    pos.y = suelo_ + alt;

    // postura y capa
    const a = enSuelo && vel > 0.5 ? Math.sin(paso += dt * 10.5) * 0.8 : 0;
    if (trepando || agarrado) {
      const b = trepando ? Math.sin(t * 11) * 0.35 : 0;
      brazos[0].rotation.x = -2.7 + b; brazos[1].rotation.x = -2.7 - b; piernas[0].rotation.x = -0.35 - b; piernas[1].rotation.x = -0.35 + b;
      heroe.rotation.x = 0.06;
    } else if (!enSuelo) {
      brazos[0].rotation.x = brazos[1].rotation.x = -1.1; piernas[0].rotation.x = -0.7; piernas[1].rotation.x = 0.4; heroe.rotation.x = 0.18;
    } else {
      piernas[0].rotation.x = a; piernas[1].rotation.x = -a; brazos[0].rotation.x = -a * 0.8; brazos[1].rotation.x = a * 0.8;
      heroe.rotation.x = vel > 3 ? 0.14 : 0;
    }
    ondear(t, agarrado ? 0.08 : !enSuelo ? 0.95 : vel > 3 ? 0.62 : 0.14, dt);

    // cámara propia: sube con él y no se mete en las casas
    if (modo !== 'menu') {
      const ry = suelo_ + alt, sx = Math.sin(camAng), sz = Math.cos(camAng), dist = 6.4;
      let y = ry + 2.9 + camAlto * 0.8, d = dist;
      for (let k = 0.8; k <= dist; k += 0.4) {
        const x = pos.x - sx * k, z = pos.z - sz * k, muro = RELIEVE(x, z) + apoyo(x, z, 99);
        if (muro > RELIEVE(x, z) + 0.5 && muro + 0.5 > ry + 1.8 + (y - ry - 1.8) * k / dist) {
          if (k < 2.6) y = Math.max(y, muro + 2.2); else { d = Math.max(2.4, k - 0.5); break; }
        }
      }
      cam.set(pos.x - sx * d, Math.max(y, suelo_ + 1.6), pos.z - sz * d);
      if (!camLista) { c.position.copy(cam); camLista = true; } else c.position.lerp(cam, Math.min(1, dt * 8));
      c.lookAt(pos.x, ry + 1.6, pos.z);
    } else camLista = false;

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
    if (modo !== 'menu' && (campana -= dt) <= 0) { campana = 45 + Math.random() * 30; for (let i = 0; i < 3; i++) { tono(196, 3, 0.16, i * 1.9, 'triangle'); tono(466, 1.8, 0.05, i * 1.9); } }
    pinta(esc, c);
  };

  // ---------- inicio ----------
  document.getElementById('jugar').onclick = () => {
    sonido(); empezar('paseo'); alt = vy = 0;
    document.getElementById('top').textContent = '🗡️ Modo sombra';
    avisar('Camina contra una pared para trepar. ⤴️ para saltar o soltarte.', 6);
  };
  marcador = () => { document.getElementById('top').textContent = '🗡️ Modo sombra'; };
  window.__sombra = { get estado() { return { alt, agarrado, trepando, tope }; }, farolas, focos: estado, heroe };
})();
