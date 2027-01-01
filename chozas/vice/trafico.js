'use strict';
// Chozas Vice: tráfico, coches aparcados, conducción del descapotable (acelerar, frenar, derrape, golpes) y sonidos.
function crearTrafico({ descapotable }) {
  const V = THREE.Vector3;
  let s = 29; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const color = h => new THREE.Color(h).convertSRGBToLinear();
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));

  // ---------- coches del pueblo ----------
  const cristal = new THREE.MeshStandardMaterial({ color: color(0x223040), roughness: 0.06, metalness: 0.85, envMapIntensity: 1.6 }),
    goma = new THREE.MeshStandardMaterial({ color: color(0x17171a), roughness: 0.85 }), llanta = new THREE.MeshStandardMaterial({ color: color(0xc6ccd4), roughness: 0.25, metalness: 0.9 }),
    faro = new THREE.MeshStandardMaterial({ color: color(0xfff2cc), emissive: color(0xffe7a8), emissiveIntensity: 0.8 }), piloto = new THREE.MeshStandardMaterial({ color: color(0x700008), emissive: color(0xd0021c), emissiveIntensity: 0.8 });
  // carrocería: secciones redondeadas a lo largo del coche
  function casco(perfil) { // perfil: [z, medioAncho, abajo, arriba]
    const n = 22, P = [], I = [], f = [];
    // secciones intermedias suaves entre las dadas
    for (let i = 0; i + 1 < perfil.length; i++) for (let j = 0; j < 3; j++) {
      const t = j / 3, a = perfil[Math.max(0, i - 1)], b = perfil[i], c = perfil[i + 1], d = perfil[Math.min(perfil.length - 1, i + 2)];
      f.push(b.map((_, k) => 0.5 * (2 * b[k] + (c[k] - a[k]) * t + (2 * a[k] - 5 * b[k] + 4 * c[k] - d[k]) * t * t + (3 * b[k] - a[k] - 3 * c[k] + d[k]) * t * t * t)));
    }
    f.push(perfil[perfil.length - 1]);
    for (const [z, w, y0, y1] of f) for (let k = 0; k < n; k++) {
      const a = k / n * 6.283, c = Math.cos(a), s_ = Math.sin(a);
      P.push(Math.sign(c) * Math.abs(c) ** 0.45 * w, (y0 + y1) / 2 + Math.sign(s_) * Math.abs(s_) ** 0.55 * (y1 - y0) / 2, z);
    }
    for (let i = 0; i + 1 < f.length; i++) for (let k = 0; k < n; k++) { const a = i * n + k, b = i * n + (k + 1) % n; I.push(a, b, a + n, b, b + n, a + n); }
    for (const [i, al] of [[0, true], [f.length - 1, false]]) {
      const base = P.length / 3; for (let k = 0; k < n; k++) P.push(P[(i * n + k) * 3], P[(i * n + k) * 3 + 1], P[(i * n + k) * 3 + 2]);
      for (let k = 1; k + 1 < n; k++) al ? I.push(base, base + k + 1, base + k) : I.push(base, base + k, base + k + 1);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g.toNonIndexed();
  }
  const junta = lista => {
    const P = [], N = [];
    for (const g of lista) { const h = g.index ? g.toNonIndexed() : g; P.push(...h.attributes.position.array); N.push(...h.attributes.normal.array); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3)); return g;
  };
  const en = (g, x, y, z) => { g.translate(x, y, z); return g; };
  const turismo = casco([[-2.1, 0.68, 0.42, 0.86], [-1.9, 0.84, 0.3, 0.98], [-1.1, 0.87, 0.26, 1.0], [0.6, 0.87, 0.26, 0.96], [1.5, 0.84, 0.28, 0.86], [2.0, 0.76, 0.34, 0.74], [2.1, 0.6, 0.42, 0.64]]);
  const furgo = casco([[-2.15, 0.82, 0.35, 1.9], [-1.9, 0.88, 0.28, 2.0], [0.7, 0.88, 0.28, 2.0], [1.2, 0.86, 0.28, 1.55], [1.9, 0.82, 0.3, 1.05], [2.15, 0.7, 0.4, 0.8]]);
  const techoT = casco([[-1.4, 0.72, 0.93, 1.05], [-0.95, 0.74, 0.93, 1.48], [0.15, 0.74, 0.93, 1.5], [0.95, 0.72, 0.9, 1.0]]);
  const tapaT = casco([[-0.98, 0.66, 1.43, 1.52], [0.12, 0.66, 1.44, 1.55]]);
  const lunaF = casco([[0.72, 0.8, 1.15, 1.75], [1.22, 0.79, 1.15, 1.5]]);
  const ruedas_ = junta([-1, 1].flatMap(x => [-1.35, 1.35].map(z => en(new THREE.CylinderGeometry(0.35, 0.35, 0.26, 16).rotateZ(Math.PI / 2), x * 0.8, 0.35, z))));
  const llantas_ = junta([-1, 1].flatMap(x => [-1.35, 1.35].map(z => en(new THREE.CylinderGeometry(0.2, 0.2, 0.29, 10).rotateZ(Math.PI / 2), x * 0.81, 0.35, z))));
  const faros_ = junta([-0.5, 0.5].map(x => en(new THREE.BoxGeometry(0.34, 0.12, 0.06), x, 0.66, 2.08)));
  const pilotos_ = junta([-0.6, 0.6].map(x => en(new THREE.BoxGeometry(0.22, 0.16, 0.06), x, 0.8, -2.11)));
  // pasos de rueda, paragolpes y retrovisores
  const pasos_ = junta([...[-1, 1].flatMap(x => [-1.35, 1.35].map(z => en(new THREE.CylinderGeometry(0.43, 0.43, 0.06, 18, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), x * 0.86, 0.35, z))),
    en(new THREE.BoxGeometry(1.5, 0.16, 0.1), 0, 0.42, 2.1), en(new THREE.BoxGeometry(1.5, 0.16, 0.1), 0, 0.46, -2.13), en(new THREE.BoxGeometry(0.62, 0.14, 0.04), 0, 0.5, 2.15)]);
  const espejos_ = junta([-1, 1].map(x => en(new THREE.BoxGeometry(0.2, 0.13, 0.11), x * 0.97, 1.04, 0.74)));
  const pinturas = [0xc9ccd1, 0xf2f2f0, 0x8d1520, 0x1d4f8f, 0x2c2f36, 0x55625a, 0xd98c1f, 0x6b1f3a].map(c => new THREE.MeshStandardMaterial({ color: color(c), roughness: 0.28, metalness: 0.55, envMapIntensity: 1.1, side: THREE.DoubleSide }));
  function cocheVecino(i) {
    const g = new THREE.Group(), esFurgo = i % 7 === 3, pintura = pinturas[i % pinturas.length];
    const pon = (geo, m) => { const o = new THREE.Mesh(geo, m); o.castShadow = m === pintura; o.receiveShadow = true; g.add(o); };
    if (esFurgo) { pon(furgo, pintura); pon(lunaF, cristal); } else { pon(turismo, pintura); pon(techoT, cristal); pon(tapaT, pintura); }
    pon(ruedas_, goma); pon(llantas_, llanta); pon(faros_, faro); pon(pilotos_, piloto); pon(pasos_, goma); pon(espejos_, pintura);
    g.rotation.order = 'YXZ'; scene.add(g); return g;
  }

  // ---------- callejero para circular ----------
  const nodos = new Map(), tramos_ = [];
  const nodo = p => { const k = Math.round(p[0] / 2) + ',' + Math.round(p[1] / 2); if (!nodos.has(k)) nodos.set(k, { x: p[0], z: p[1], sal: [] }); return nodos.get(k); };
  for (const c of calles) if (c.ancho >= 5) for (let i = 0; i + 1 < c.p.length; i++) {
    const a = nodo(c.p[i]), b = nodo(c.p[i + 1]), mx = (a.x + b.x) / 2, mz = (a.z + b.z) / 2;
    if (a === b || PLAZA.sinCalzada(mx, mz) || PLAZA.sinCalzada(a.x, a.z) || PLAZA.sinCalzada(b.x, b.z)) continue;
    a.sal.push({ b, ancho: c.ancho }); b.sal.push({ b: a, ancho: c.ancho });
    tramos_.push({ a, b, ancho: c.ancho, mx, mz, L: Math.hypot(b.x - a.x, b.z - a.z) });
  }
  const moviles = Array.from({ length: 7 }, (_, i) => ({ g: cocheVecino(i), a: null, b: null, ancho: 6, d: 0, v: 0, crucero: 5.5 + az() * 2.5, x: 0, z: 0, h: 0, pita: 0 }));
  function lanzar(c, px, pz, min) {
    const l = tramos_.filter(t => { const d = Math.hypot(t.mx - px, t.mz - pz); return d > min && d < min + 90 && t.L > 4; });
    if (!l.length) { c.a = null; c.g.visible = false; return; }
    for (let i = 0; i < 8; i++) {
      const t = l[az() * l.length | 0], [a, b] = az() < 0.5 ? [t.a, t.b] : [t.b, t.a];
      c.a = a; c.b = b; c.ancho = t.ancho; c.d = az() * t.L; c.h = Math.atan2(b.x - a.x, b.z - a.z); carril(c); c.v = c.crucero;
      if (!moviles.some(o => o !== c && o.a && Math.hypot(o.x - c.x, o.z - c.z) < 12)) return;
    }
  }
  function carril(c) {
    const dx = c.b.x - c.a.x, dz = c.b.z - c.a.z, L = Math.hypot(dx, dz) || 1, f = Math.min(1.5, c.ancho / 4);
    c.x = c.a.x + dx / L * c.d - dz / L * f; c.z = c.a.z + dz / L * c.d + dx / L * f;
  }
  // aparcados, pegados al bordillo
  const aparcados = [], extra = [];
  {
    const l = tramos_.filter(t => t.L > 14 && Math.hypot(t.mx, t.mz) < 600);
    l.sort((p, q) => Math.hypot(p.mx, p.mz) - Math.hypot(q.mx, q.mz));
    for (let i = 0; i < l.length && aparcados.length < 22; i += 3) {
      const t = l[i], ux = (t.b.x - t.a.x) / t.L, uz = (t.b.z - t.a.z) / t.L, lado = i % 2 ? 1 : -1, f = (t.ancho / 2 + 0.15) * lado;
      const x = t.mx - uz * f, z = t.mz + ux * f;
      if ([-2, 0, 2].some(d => ocupado(x + ux * d, z + uz * d)) || Math.hypot(x - 7, z + 75) < 14 || aparcados.some(o => Math.hypot(o.x - x, o.z - z) < 12)) continue;
      const g = cocheVecino(aparcados.length + 2), h = Math.atan2(ux * lado, uz * lado);
      colocarCoche(g, x, z, h); aparcados.push({ g, x, z, h });
    }
  }
  function colocarCoche(g, x, z, h) {
    const dx = Math.sin(h) * 1.35, dz = Math.cos(h) * 1.35, d = PISO(x + dx, z + dz), t = PISO(x - dx, z - dz);
    g.position.set(x, (d + t) / 2, z); g.rotation.set(-Math.atan2(d - t, 2.7), h, 0);
  }

  // ---------- sonido ----------
  let motor = null, roce = null, ruido_ = null;
  function sonar() {
    if (!audio || motor) return;
    ruido_ = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = ruido_.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    const o = audio.createOscillator(), o2 = audio.createOscillator(), f = audio.createBiquadFilter(), g = audio.createGain();
    o.type = 'sawtooth'; o2.type = 'square'; f.type = 'lowpass'; f.frequency.value = 500; g.gain.value = 0;
    o.connect(f); o2.connect(f); f.connect(g); g.connect(audio.destination); o.start(); o2.start(); motor = { o, o2, f, g };
    const r = audio.createBufferSource(), f2 = audio.createBiquadFilter(), g2 = audio.createGain();
    r.buffer = ruido_; r.loop = true; f2.type = 'bandpass'; f2.frequency.value = 1900; f2.Q.value = 5; g2.gain.value = 0;
    r.connect(f2); f2.connect(g2); g2.connect(audio.destination); r.start(); roce = g2;
  }
  function golpeSonido(fuerza, grave = 380) {
    if (!audio || !ruido_) return;
    const t = audio.currentTime, r = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain();
    r.buffer = ruido_; f.type = 'lowpass'; f.frequency.value = grave + fuerza * 500; g.gain.setValueAtTime(Math.min(0.7, 0.18 + fuerza * 0.5), t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.28);
    r.connect(f); f.connect(g); g.connect(audio.destination); r.start(t); r.stop(t + 0.3);
  }
  const paso = () => golpeSonido(-0.3, 900);
  const pitar = () => { nota(415, 0.35, 0, 'square', 0.07); nota(520, 0.35, 0, 'square', 0.07); };

  // ---------- abolladuras ----------
  const chapa = [];
  descapotable.coche.traverse(o => { if (o.isMesh && o.material.isMeshPhysicalMaterial && o.material.clearcoat) chapa.push({ o, base: Float32Array.from(o.geometry.attributes.position.array) }); });
  function abollar(px, pz, fuerza) {
    for (const { o, base } of chapa) {
      const a = o.geometry.attributes.position; let toca = false;
      for (let i = 0; i < a.count; i++) {
        const x = a.getX(i) + o.position.x, y = a.getY(i) + o.position.y, z = a.getZ(i) + o.position.z, d = Math.hypot(x - px, y - 0.6, z - pz);
        if (d > 0.8) continue;
        const k = fuerza * (1 - d / 0.8) * (0.7 + 0.6 * Math.abs(Math.sin(i * 12.9)));
        let nx = a.getX(i) - Math.sign(px) * k * Math.abs(px) * 0.9, nz = a.getZ(i) - Math.sign(pz) * k * Math.min(1, Math.abs(pz) / 2);
        nx = Math.max(base[i * 3] - 0.17, Math.min(base[i * 3] + 0.17, nx)); nz = Math.max(base[i * 3 + 2] - 0.2, Math.min(base[i * 3 + 2] + 0.2, nz));
        a.setXYZ(i, nx, a.getY(i) - k * 0.15, nz); toca = true;
      }
      if (toca) { a.needsUpdate = true; o.geometry.computeVertexNormals(); }
    }
  }

  // ---------- al volante ----------
  const yo_ = { x: 0, z: 0, h: 0, vx: 0, vz: 0, v: 0, derrape: 0, giro: 0, gas: 0, temblor: 0, golpes: 0, ultimo: -9 };
  const q = { x: 0, z: 0 };
  function choque(fuerza, lx, lz, ahora) {
    if (ahora - yo_.ultimo < 0.4) return;
    yo_.ultimo = ahora; yo_.golpes++; yo_.temblor = Math.min(0.5, fuerza * 0.03);
    golpeSonido(Math.min(1, fuerza / 14));
    if (navigator.vibrate) try { navigator.vibrate(Math.min(180, 30 + fuerza * 10)); } catch (e) {}
    abollar(lx, lz, Math.min(0.16, fuerza * 0.012));
  }
  function conducir(dt, ahora, giro, gas) {
    const m = yo_;
    m.giro += (giro - m.giro) * Math.min(1, dt * 9); m.gas = gas;
    let fx = Math.sin(m.h), fz = Math.cos(m.h);
    let f = m.vx * fx + m.vz * fz, lat = m.vx * -fz + m.vz * fx;
    if (gas > 0.15) f += (f < -0.3 ? 24 : 13 * (1 - Math.max(0, f) / 27)) * gas * dt;
    else if (gas < -0.15) f += (f > 0.3 ? 26 : 7 * (1 - Math.min(1, -f / 7))) * gas * dt;
    f -= f * (gas ? 0.12 : 0.9) * dt; if (!gas && Math.abs(f) < 0.25) f = 0;
    m.h -= m.giro * 2.1 * dt * Math.max(-1, Math.min(1, f / 7)) * (1 - Math.min(0.35, Math.abs(f) / 70));
    const derrapa = Math.abs(m.giro) > 0.75 && f > 11;
    fx = Math.sin(m.h); fz = Math.cos(m.h);
    let vx = Math.sin(m.h) * f - Math.cos(m.h) * lat, vz = Math.cos(m.h) * f + Math.sin(m.h) * lat;
    // el agarre va llevando la velocidad hacia donde apunta el morro: derrapando tarda más
    const agarre = 1 - Math.exp(-(derrapa ? 2.4 : 9) * dt);
    vx += (fx * f - vx) * agarre; vz += (fz * f - vz) * agarre;
    // lo que gira el morro sin que siga la velocidad es el derrape
    m.vx = vx; m.vz = vz;
    const pasos = Math.max(1, Math.ceil(Math.hypot(m.vx, m.vz) * dt / 0.35));
    for (let i = 0; i < pasos; i++) {
      m.x += m.vx * dt / pasos; m.z += m.vz * dt / pasos;
      for (const lz of [1.6, 0, -1.6]) { // tres puntos: morro, centro y cola
        const px = m.x + fx * lz, pz = m.z + fz * lz; q.x = px; q.z = pz; chocar(q, 0.95);
        const ex = q.x - px, ez = q.z - pz, e = Math.hypot(ex, ez); if (e < 0.005) continue;
        const nx = ex / e, nz = ez / e, contra = -(m.vx * nx + m.vz * nz);
        m.x += ex; m.z += ez;
        if (contra > 0) { m.vx += nx * contra * 1.2; m.vz += nz * contra * 1.2; if (contra > 3.5) choque(contra, -(-nx * -fz + -nz * fx) * 0.9, lz * 1.25, ahora); }
      }
      for (const o of [...aparcados, ...moviles, ...extra]) {
        if (!o.g.visible) continue;
        const dx = m.x - o.x, dz = m.z - o.z; if (dx * dx + dz * dz > 30) continue;
        for (const a of [1.4, -1.4]) for (const b of [1.4, -1.4]) {
          const ex = m.x + fx * a - (o.x + Math.sin(o.h) * b), ez = m.z + fz * a - (o.z + Math.cos(o.h) * b), d = Math.hypot(ex, ez);
          if (d > 1.9 || d < 0.01) continue;
          const nx = ex / d, nz = ez / d, contra = -(m.vx * nx + m.vz * nz);
          m.x += nx * (1.9 - d); m.z += nz * (1.9 - d);
          if (contra > 0) { m.vx += nx * contra * 1.35; m.vz += nz * contra * 1.35; if (contra > 2.5) { m.golpesCoche = (m.golpesCoche || 0) + 1; choque(contra, -(-nx * -fz + -nz * fx) * 0.9, a * 1.4, ahora); } if (o.v !== undefined) o.v = 0; }
        }
      }
    }
    m.v = m.vx * fx + m.vz * fz;
    m.derrape = Math.abs(m.vx * -fz + m.vz * fx);
  }

  return {
    yo: yo_, conducir, colocarCoche, aparcados, moviles, paso, extra, kit: { casco, junta }, nodos: [...nodos.values()].filter(n => n.sal.length),
    parar() { yo_.vx = yo_.vz = yo_.v = yo_.derrape = yo_.giro = yo_.gas = 0; },
    actualizar(dt, jx, jz, enCoche_, personas) {
      sonar();
      if (motor) {
        const v = Math.abs(yo_.v), marcha = enCoche_ ? (v % 7.5) / 7.5 : 0, f = 46 + marcha * 55 + Math.min(3, v / 7.5 | 0) * 9;
        motor.o.frequency.value = f; motor.o2.frequency.value = f * 0.503; motor.f.frequency.value = 300 + v * 30 + Math.abs(yo_.gas) * 250;
        motor.g.gain.value = enCoche_ ? 0.035 + Math.min(0.05, v * 0.003) : 0;
        roce.gain.value = enCoche_ && yo_.derrape > 2.2 ? Math.min(0.12, (yo_.derrape - 2.2) * 0.03) : 0;
      }
      yo_.temblor *= Math.exp(-dt * 7);
      for (const o of aparcados) o.g.visible = Math.hypot(o.x - jx, o.z - jz) < 140;
      for (const c of moviles) {
        if (!c.a || Math.hypot(c.x - jx, c.z - jz) > 160) { lanzar(c, jx, jz, c.a ? 60 : 22); if (!c.a) continue; }
        // ¿hay algo delante?
        const fx = Math.sin(c.h), fz = Math.cos(c.h);
        const delante = (x, z, ancho, lejos) => { const dx = x - c.x, dz = z - c.z, a = dx * fx + dz * fz; return a > 0.5 && a < lejos && Math.abs(dx * -fz + dz * fx) < ancho; };
        const lejos = 5 + c.v;
        const amigo = delante(jx, jz, enCoche_ ? 2.4 : 1.8, lejos);
        const para = amigo || moviles.some(o => o !== c && o.a && delante(o.x, o.z, 1.6, lejos)) || personas.some(p => p.raiz.visible && delante(p.x, p.z, 1.4, lejos - 2));
        c.v += ((para ? 0 : c.crucero) - c.v) * Math.min(1, dt * (para ? 7 : 1.2));
        if (amigo && c.v < 1) { c.pita += dt; if (c.pita > 1.2) { c.pita = -4; if (Math.hypot(c.x - jx, c.z - jz) < 14) pitar(); } } else if (c.pita > 0) c.pita = 0;
        c.atasco = c.v < 0.3 && !amigo ? (c.atasco || 0) + dt : 0;
        if (c.atasco > 8) { lanzar(c, jx, jz, 50); c.atasco = 0; continue; }
        c.d += c.v * dt;
        const L = Math.hypot(c.b.x - c.a.x, c.b.z - c.a.z);
        if (c.d > L) {
          let op = c.b.sal.filter(o => o.b !== c.a); if (!op.length) op = c.b.sal;
          const o = op[az() * op.length | 0]; c.d -= L; c.a = c.b; c.b = o.b; c.ancho = o.ancho;
        }
        const ax = c.x, az_ = c.z; carril(c);
        const rumbo = Math.atan2(c.b.x - c.a.x, c.b.z - c.a.z);
        c.h += ang(rumbo - c.h) * Math.min(1, dt * 5);
        // en los cruces se redondea el cambio de carril
        const mx = c.x - ax, mz = c.z - az_, m = Math.hypot(mx, mz), tope = (c.v + 2.5) * dt;
        if (m > tope && m < 6) { c.x = ax + mx / m * tope; c.z = az_ + mz / m * tope; }
        c.g.visible = Math.hypot(c.x - jx, c.z - jz) < 140;
        colocarCoche(c.g, c.x, c.z, c.h);
      }
    }
  };
}
