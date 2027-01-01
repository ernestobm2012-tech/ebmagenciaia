'use strict';
// Chozas Vice: la Guardia de Chozas (cuerpo inventado). Estrellas de búsqueda, patrullas, sirena, conos y persecución.
function crearPolicia({ trafico, aPlaza, penaliza, pon }) {
  const V = THREE.Vector3, mando = trafico.yo, { casco, junta } = trafico.kit;
  let s = 83; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const color = h => new THREE.Color(h).convertSRGBToLinear();
  const ang = a => Math.atan2(Math.sin(a), Math.cos(a));
  const en = (g, x, y, z) => { g.translate(x, y, z); return g; };

  // ---------- los dos coches patrulla ----------
  const pintura = new THREE.MeshPhysicalMaterial({ color: color(0xf4f6f5), roughness: 0.22, metalness: 0.25, clearcoat: 1, clearcoatRoughness: 0.06, envMapIntensity: 1.2, side: THREE.DoubleSide }),
    verde = new THREE.MeshStandardMaterial({ color: color(0x0f8a45), roughness: 0.25, metalness: 0.4 }),
    cristal = new THREE.MeshStandardMaterial({ color: color(0x1c2c3c), roughness: 0.04, metalness: 0.9, envMapIntensity: 1.8 }),
    goma = new THREE.MeshStandardMaterial({ color: color(0x141416), roughness: 0.9 }), llanta = new THREE.MeshStandardMaterial({ color: color(0xd4d9e0), roughness: 0.18, metalness: 0.95 }),
    negro = new THREE.MeshStandardMaterial({ color: color(0x22252a), roughness: 0.5, metalness: 0.3 }),
    faro = new THREE.MeshStandardMaterial({ color: color(0xffffff), emissive: color(0xfff2cc), emissiveIntensity: 1 }), piloto = new THREE.MeshStandardMaterial({ color: color(0x700008), emissive: color(0xd0021c), emissiveIntensity: 1 }),
    azulA = new THREE.MeshBasicMaterial({ color: 0x2f7bff }), azulB = new THREE.MeshBasicMaterial({ color: 0x0a1c55 });
  const lienzo_ = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return t; };
  const rotulo = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.25, metalness: 0.2, polygonOffset: true, polygonOffsetFactor: -4, map: lienzo_(1024, 224, (g, w, h) => {
    g.fillStyle = '#0f8a45'; g.fillRect(0, 128, w, 60); g.fillRect(0, 198, w, 20);
    g.font = 'italic 900 88px "Arial Black",Arial,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#0b6233'; g.fillText('GUARDIA DE CHOZAS', w / 2, 66, w - 40);
    g.font = '800 34px Arial,sans-serif'; g.fillStyle = '#fff'; g.fillText('PATRULLA LOCAL · 12 UVAS', w / 2, 159, w - 60);
  }) });
  const halo = lienzo_(128, 128, g => { const d = g.createRadialGradient(64, 64, 2, 64, 64, 64); d.addColorStop(0, 'rgba(190,220,255,1)'); d.addColorStop(0.3, 'rgba(40,110,255,.75)'); d.addColorStop(1, 'rgba(20,60,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
  const brillo = () => new THREE.MeshBasicMaterial({ map: halo, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
  const MODELOS = {
    berlina: { techoY: 1.5, medio: 0.9, cuerpo: [[-2.25, 0.7, 0.42, 0.9], [-2.05, 0.86, 0.3, 1.02], [-1.2, 0.9, 0.24, 1.04], [1.0, 0.9, 0.24, 1.0], [1.7, 0.86, 0.26, 0.9], [2.15, 0.78, 0.32, 0.78], [2.28, 0.6, 0.42, 0.66]],
      vidrio: [[-1.45, 0.76, 0.96, 1.08], [-0.95, 0.79, 0.96, 1.48], [0.2, 0.79, 0.96, 1.5], [1.05, 0.76, 0.94, 1.04]], tapa: [[-0.98, 0.7, 1.43, 1.53], [0.16, 0.7, 1.44, 1.56]], rueda: 0.36 },
    todoterreno: { techoY: 1.98, medio: 0.96, cuerpo: [[-2.2, 0.84, 0.5, 1.22], [-2.0, 0.95, 0.36, 1.3], [-1.2, 0.96, 0.32, 1.3], [1.0, 0.96, 0.32, 1.28], [1.6, 0.94, 0.34, 1.18], [2.05, 0.9, 0.42, 1.06], [2.2, 0.74, 0.52, 0.9]],
      vidrio: [[-2.1, 0.86, 1.2, 1.7], [-1.9, 0.89, 1.2, 1.94], [0.45, 0.89, 1.2, 1.96], [1.15, 0.84, 1.18, 1.36]], tapa: [[-1.95, 0.82, 1.9, 2.0], [0.4, 0.82, 1.9, 2.02]], rueda: 0.44 }
  };
  for (const m of Object.values(MODELOS)) {
    const r = m.rueda, ejes = [-1, 1].flatMap(x => [-1.42, 1.42].map(z => [x, z]));
    m.geo = {
      cuerpo: casco(m.cuerpo), vidrio: casco(m.vidrio), tapa: casco(m.tapa),
      goma: junta(ejes.map(([x, z]) => en(new THREE.CylinderGeometry(r, r, 0.3, 22).rotateZ(Math.PI / 2), x * (m.medio - 0.07), r, z))),
      llanta: junta(ejes.flatMap(([x, z]) => { const cx = x * (m.medio + 0.09); return [en(new THREE.TorusGeometry(r * 0.6, 0.022, 8, 22).rotateY(Math.PI / 2), cx, r, z), en(new THREE.CylinderGeometry(r * 0.18, r * 0.18, 0.05, 10).rotateZ(Math.PI / 2), cx, r, z), ...[0, 1, 2, 3, 4].map(i => { const a = i * 1.2566; return en(new THREE.BoxGeometry(0.03, r * 0.5, 0.06).translate(0, r * 0.34, 0).rotateX(a), cx, r, z); })]; })),
      negro: junta([...ejes.map(([x, z]) => en(new THREE.CylinderGeometry(r + 0.09, r + 0.09, 0.07, 22, 1, false, 0, Math.PI).rotateZ(Math.PI / 2), x * (m.medio - 0.01), r, z)),
        en(new THREE.BoxGeometry(m.medio * 1.75, 0.2, 0.14), 0, 0.48, m.cuerpo[m.cuerpo.length - 1][0] - 0.02), en(new THREE.BoxGeometry(m.medio * 1.75, 0.2, 0.14), 0, 0.52, m.cuerpo[0][0] + 0.02),
        en(new THREE.BoxGeometry(1.2, 0.06, 0.34), 0, m.techoY + 0.06, -0.35), ...[-1, 1].map(x => en(new THREE.BoxGeometry(0.22, 0.15, 0.12), x * (m.medio + 0.1), m.techoY * 0.7, 0.82))]),
      faro: junta([-0.52, 0.52].map(x => en(new THREE.BoxGeometry(0.36, 0.13, 0.07), x * m.medio / 0.9, m.techoY * 0.46, m.cuerpo[m.cuerpo.length - 1][0] - 0.07))),
      piloto: junta([-0.66, 0.66].map(x => en(new THREE.BoxGeometry(0.2, 0.2, 0.07), x * m.medio / 0.9, m.techoY * 0.54, m.cuerpo[0][0] + 0.06)))
    };
  }
  function crearPatrulla(tipo) {
    const m = MODELOS[tipo], g = new THREE.Group(), alto = tipo === 'berlina' ? 0.68 : 0.86;
    const pieza_ = (geo, mat, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(geo, mat); o.position.set(x, y, z); o.castShadow = mat === pintura; g.add(o); return o; };
    pieza_(m.geo.cuerpo, pintura); pieza_(m.geo.vidrio, cristal); pieza_(m.geo.tapa, pintura); pieza_(m.geo.goma, goma); pieza_(m.geo.llanta, llanta); pieza_(m.geo.negro, negro); pieza_(m.geo.faro, faro); pieza_(m.geo.piloto, piloto);
    for (const x of [-1, 1]) pieza_(new THREE.PlaneGeometry(2.1, 0.46), rotulo, x * (m.medio + 0.006), alto, 0).rotation.y = x * Math.PI / 2;
    for (const x of [-0.5, 0.5]) { pieza_(new THREE.BoxGeometry(0.1, 0.02, 0.9), verde, x * 0.5, tipo === 'berlina' ? 1.0 : 1.275, 1.25).rotation.x = 0.06; }
    const luces = [-0.34, 0.34].map(x => pieza_(new THREE.BoxGeometry(0.46, 0.14, 0.28), azulA, x, m.techoY + 0.16, -0.35));
    const halos = [-0.34, 0.34].map(x => { const o = pieza_(new THREE.PlaneGeometry(1.9, 1.9), brillo(), x, m.techoY + 0.2, -0.35); o.castShadow = false; return o; });
    const suelo = pieza_(new THREE.PlaneGeometry(11, 11), brillo(), 0, 0.12, 0); suelo.rotation.x = -Math.PI / 2; suelo.material.opacity = 0.35;
    g.rotation.order = 'YXZ'; g.visible = false; scene.add(g);
    return { g, luces, halos, suelo, tipo, x: 0, z: 0, h: 0, v: 0, activo: false, atras: 0, parado: 0, ruta: null };
  }
  const patrullas = ['berlina', 'todoterreno', 'berlina'].map(crearPatrulla);
  trafico.extra.push(...patrullas);
  // una sola luz de verdad, la de la patrulla más cercana: tiñe de azul las fachadas
  const luz = new THREE.PointLight(0x2f6bff, 0, 30, 1.6); scene.add(luz);

  // ---------- conos de obra que salen volando ----------
  const conos = [];
  {
    const cuerpo = new THREE.MeshStandardMaterial({ color: color(0xff5a00), roughness: 0.5 }), banda = new THREE.MeshStandardMaterial({ color: color(0xf2f2f2), roughness: 0.3, emissive: 0x333333 });
    const g1 = new THREE.CylinderGeometry(0.06, 0.24, 0.75, 14), g2 = new THREE.CylinderGeometry(0.125, 0.17, 0.16, 14), g3 = new THREE.BoxGeometry(0.52, 0.06, 0.52);
    const usados = [];
    for (const n of trafico.nodos) {
      if (usados.length >= 9) break;
      const d = Math.hypot(n.x - 8, n.z + 70); if (d < 40 || d > 420 || !n.sal.length || usados.some(u => Math.hypot(u.x - n.x, u.z - n.z) < 90) || az() > 0.3) continue;
      const o = n.sal[0].b, L = Math.hypot(o.x - n.x, o.z - n.z) || 1, ux = (o.x - n.x) / L, uz = (o.z - n.z) / L, f = n.sal[0].ancho / 2 - 0.7;
      usados.push(n);
      for (let i = 0; i < 4; i++) {
        const x = n.x + ux * (3 + i * 1.5) - uz * f, z = n.z + uz * (3 + i * 1.5) + ux * f; if (ocupado(x, z)) continue;
        const g = new THREE.Group(), pieza_ = (geo, m, y) => { const p = new THREE.Mesh(geo, m); p.position.y = y; p.castShadow = true; g.add(p); };
        pieza_(g1, cuerpo, 0.4); pieza_(g2, banda, 0.46); pieza_(g3, cuerpo, 0.03); g.position.set(x, PISO(x, z), z); scene.add(g);
        conos.push({ g, x, z, x0: x, z0: z, vuela: 0, vx: 0, vz: 0, vy: 0 });
      }
    }
  }

  // ---------- avisos en pantalla ----------
  const caja = document.body.appendChild(document.createElement('div')); caja.id = 'busca'; caja.hidden = true;
  caja.innerHTML = '<div id="estrellas"></div><div id="queHacer"></div><div class="barra"><i></i></div>';
  const velo = document.body.appendChild(document.createElement('div')); velo.id = 'pillado'; velo.hidden = true;

  // ---------- sirena ----------
  let sirena = null;
  function sonar(vol, t) {
    if (!audio) return;
    if (!sirena) {
      const o = audio.createOscillator(), f = audio.createBiquadFilter(), g = audio.createGain();
      o.type = 'square'; f.type = 'lowpass'; f.frequency.value = 1700; g.gain.value = 0; o.connect(f); f.connect(g); g.connect(audio.destination); o.start(); sirena = { o, g };
    }
    sirena.o.frequency.setTargetAtTime((t % 1.1) < 0.55 ? 660 : 880, audio.currentTime, 0.03);
    sirena.g.gain.setTargetAtTime(vol, audio.currentTime, 0.1);
  }

  // ---------- búsqueda ----------
  let calor = 0, estrellas = 0, oculto = 0, pillando = 0, acera = 0, espera = 0, golpes = 0, golpesCoche = 0, ruta = 0, tiempo = 0, pausaPillado = 0, libre = 0;
  const UMBRAL = [1, 3.5, 6.5], ESCAPE = [9, 12, 15];
  function sube(cuanto, motivo) {
    if (pausaPillado > 0) return;
    calor = Math.min(8, calor + cuanto); oculto = 0;
    const n = UMBRAL.filter(u => calor >= u).length;
    if (n > estrellas) { estrellas = n; pon(`${'★'.repeat(n)} ${motivo}. ¡La Guardia de Chozas va a por ti!`, 3); nota(880, 0.18, 0, 'square', 0.1); nota(1175, 0.25, 0.18, 'square', 0.1); }
    else if (!estrellas) pon(`⚠️ ${motivo}. Ojo, que te están mirando.`, 2);
  }
  function limpiar() {
    calor = estrellas = oculto = pillando = 0; luz.intensity = 0; caja.hidden = true;
    for (const p of patrullas) { p.activo = false; p.g.visible = false; p.x = p.z = 1e5; }
    if (sirena) sirena.g.gain.value = 0;
  }
  limpiar();
  const seVen = (ax, az_, bx, bz) => { const d = Math.hypot(bx - ax, bz - az_), n = Math.ceil(d / 2.5); for (let i = 1; i < n; i++) if (ocupado(ax + (bx - ax) * i / n, az_ + (bz - az_) * i / n)) return false; return true; };
  const nodoCerca = (x, z) => { let m = 1e9, r = null; for (const n of trafico.nodos) { const d = (n.x - x) ** 2 + (n.z - z) ** 2; if (d < m) { m = d; r = n; } } return r; };
  // caminos hacia el jugador por el callejero: desde su nodo hacia todos (anchura primero, cada 0,6 s)
  function caminos(jx, jz) {
    const o = nodoCerca(jx, jz), hacia = new Map([[o, null]]), cola = [o];
    for (let i = 0; i < cola.length && i < 2500; i++) for (const { b } of cola[i].sal) if (!hacia.has(b)) { hacia.set(b, cola[i]); cola.push(b); }
    return hacia;
  }
  let hacia = null;
  function aparecer(p, jx, jz) {
    // mejor por delante de donde vas, para cortarte el paso
    const v = Math.hypot(mando.vx, mando.vz), cerco = n => { const d = Math.hypot(n.x - jx, n.z - jz); return d > 35 && d < 70; };
    let l = v > 4 ? trafico.nodos.filter(n => cerco(n) && ((n.x - jx) * mando.vx + (n.z - jz) * mando.vz) / (v * Math.hypot(n.x - jx, n.z - jz)) > 0.6) : [];
    if (!l.length) l = trafico.nodos.filter(cerco);
    if (!l.length) return false;
    let n = null;
    for (let i = 0; i < 12; i++) { n = l[az() * l.length | 0]; if (!seVen(n.x, n.z, jx, jz) && !patrullas.some(o => o.activo && Math.hypot(o.x - n.x, o.z - n.z) < 20)) break; }
    p.x = n.x; p.z = n.z; p.h = Math.atan2(jx - n.x, jz - n.z); p.v = 8; p.activo = true; p.g.visible = true; p.parado = p.atras = 0; p.ruta = null;
    return true;
  }
  const q = { x: 0, z: 0 };
  function mover(p, i, dt, j, dist, ve) {
    let mx = j.x, mz = j.z;
    const velJ = Math.hypot(mando.vx, mando.vz);
    if (ve && dist < 45) {
      // la primera va a por ti; las otras se cruzan por delante y por el costado
      if (i === 1 && j.coche) { mx += mando.vx * 1.4; mz += mando.vz * 1.4; }
      if (i === 2 && j.coche) { mx += mando.vx * 0.7 - Math.cos(mando.h) * 5; mz += mando.vz * 0.7 + Math.sin(mando.h) * 5; }
      p.ruta = null;
    } else if (hacia) {
      if (!p.ruta || Math.hypot(p.ruta.x - p.x, p.ruta.z - p.z) < 6) { let n = p.ruta && hacia.has(p.ruta) ? p.ruta : nodoCerca(p.x, p.z); const sig = hacia.get(n); p.ruta = sig || n; }
      mx = p.ruta.x; mz = p.ruta.z;
    }
    const quiere = Math.atan2(mx - p.x, mz - p.z), dif = ang(quiere - p.h);
    // un punto más lentas que el descapotable (21,5 m/s): si conduces bien, escapas
    let tope = ([16.5, 18.5, 19.5][estrellas - 1] || 16.5) + (dist > 28 ? 1.5 : 0);
    tope *= 1 - Math.min(0.5, Math.abs(dif) * 0.3);
    if (ve && dist < 14) tope = Math.min(tope, velJ + (dist > 5 ? 5 : 1.5));
    if (ve && dist < 6 && velJ < 3) tope = dist < 5 ? -2.5 : 0;   // te cierran, pero dejan hueco para salir
    if (p.atras > 0) { p.atras -= dt; p.v += (-5 - p.v) * Math.min(1, dt * 5); p.h += dif > 0 ? -dt * 1.6 : dt * 1.6; }
    else {
      p.v += Math.max(-26 * dt, Math.min(12 * dt, tope - p.v));
      p.h += Math.max(-3.4 * dt, Math.min(3.4 * dt, dif)) * Math.min(1, Math.abs(p.v) / 3 + 0.2);
    }
    const fx = Math.sin(p.h), fz = Math.cos(p.h), pasos = Math.max(1, Math.ceil(Math.abs(p.v) * dt / 0.5));
    for (let k = 0; k < pasos; k++) {
      p.x += fx * p.v * dt / pasos; p.z += fz * p.v * dt / pasos;
      for (const l of [1.5, -1.5]) { q.x = p.x + fx * l; q.z = p.z + fz * l; const ax = q.x, az_ = q.z; chocar(q, 0.95); p.x += q.x - ax; p.z += q.z - az_; if (Math.hypot(q.x - ax, q.z - az_) > 0.04) p.v *= 0.93; }
    }
    for (const o of patrullas) if (o !== p && o.activo) { const d = Math.hypot(p.x - o.x, p.z - o.z); if (d < 3.4 && d > 0.01) { p.x += (p.x - o.x) / d * (3.4 - d) * 0.5; p.z += (p.z - o.z) / d * (3.4 - d) * 0.5; } }
    // embestida suave: te empuja y te frena, sin destrozar
    const d = Math.hypot(j.x - p.x, j.z - p.z);
    if (j.coche && d < 3.4 && d > 0.01) {
      const nx = (j.x - p.x) / d, nz = (j.z - p.z) / d, rel = Math.max(0, (fx * p.v - mando.vx) * nx + (fz * p.v - mando.vz) * nz);
      mando.x += nx * (3.4 - d) * 0.7; mando.z += nz * (3.4 - d) * 0.7; p.x -= nx * (3.4 - d) * 0.3; p.z -= nz * (3.4 - d) * 0.3;
      mando.vx = mando.vx * (1 - dt * 1.2) + nx * rel * 0.35; mando.vz = mando.vz * (1 - dt * 1.2) + nz * rel * 0.35;
      if (rel > 4) { mando.temblor = Math.min(0.35, rel * 0.03); if (navigator.vibrate) try { navigator.vibrate(60); } catch (e) {} nota(90, 0.2, 0, 'sawtooth', 0.2); p.v *= 0.55; }
    }
    p.parado = Math.abs(p.v) < 1.2 && !(ve && dist < 9) ? p.parado + dt : 0;
    if (p.parado > 1.6) { p.parado = 0; if (dist > 35 && !ve) aparecer(p, j.x, j.z); else p.atras = 1; p.ruta = null; }
    if (dist > 85 && !ve) aparecer(p, j.x, j.z);
    trafico.colocarCoche(p.g, p.x, p.z, p.h);
  }

  function pillado() {
    pausaPillado = 4;
    const puntos = 150 * estrellas;
    limpiar(); penaliza(puntos);
    velo.innerHTML = `<div>🚓<b>¡TE HAN PILLADO!</b><span>La Guardia de Chozas te devuelve a la plaza.<br>−${puntos} puntos</span></div>`; velo.hidden = false;
    nota(330, 0.3, 0, 'square', 0.15); nota(247, 0.6, 0.3, 'square', 0.15);
    setTimeout(() => { aPlaza(); velo.hidden = true; }, 2600);
  }

  return {
    patrullas, conos, get estrellas() { return estrellas; }, limpiar, sube,
    actualizar(dt, j, camara, gente) {   // j: {x, z, coche}
      tiempo += dt; pausaPillado -= dt; espera -= dt;
      const velJ = Math.hypot(mando.vx, mando.vz);
      // lo que te busca problemas
      if (mando.golpes > golpes) { golpes = mando.golpes; if (espera <= 0) { const conCoche = (mando.golpesCoche || 0) > golpesCoche; if (conCoche) { sube(1.3, 'Has chocado con un coche'); espera = 1.5; } else if (estrellas) { sube(0.4, 'Vaya golpe'); espera = 1.5; } } }
      golpesCoche = mando.golpesCoche || 0;
      if (j.coche && velJ > 3) {
        for (const v of gente) if (v.raiz.visible && !(v.golpeado > tiempo) && Math.hypot(v.x - j.x, v.z - j.z) < 2.2) {
          v.golpeado = tiempo + 4; const d = Math.hypot(v.x - j.x, v.z - j.z) || 1; v.huye = 1.4; v.vx = (v.x - j.x) / d; v.vz = (v.z - j.z) / d;
          sube(1.5, 'Casi te llevas a un vecino'); nota(700, 0.12, 0, 'triangle', 0.15); mando.vx *= 0.75; mando.vz *= 0.75;
        }
        for (const c of conos) if (!c.vuela && Math.hypot(c.x - j.x, c.z - j.z) < 2.1) {
          const d = Math.hypot(c.x - j.x, c.z - j.z) || 1; c.vuela = 8; c.vx = mando.vx * 0.7 + (c.x - j.x) / d * 4; c.vz = mando.vz * 0.7 + (c.z - j.z) / d * 4; c.vy = 5;
          sube(0.55, 'Has tirado un cono'); nota(180, 0.15, 0, 'square', 0.14);
        }
      }
      acera = j.coche && velJ > 11 && !calzada(j.x, j.z) && !PLAZA.sinCalzada(j.x, j.z) ? acera + dt : Math.max(0, acera - dt * 2);
      if (acera > 1) { acera = 0; sube(1, 'Por la acera a toda velocidad'); }
      for (const c of conos) if (c.vuela) {
        c.vuela -= dt; const suelo = PISO(c.x, c.z);
        if (c.g.position.y > suelo - 0.01 || c.vy > 0) { c.x += c.vx * dt; c.z += c.vz * dt; c.vy -= 16 * dt; c.g.position.set(c.x, Math.max(suelo + 0.15, c.g.position.y + c.vy * dt), c.z); c.g.rotation.x += dt * 9; c.g.rotation.z += dt * 5; if (c.g.position.y <= suelo + 0.16) { c.vy = 0; c.vx *= 0.9; c.vz *= 0.9; c.g.position.y = suelo + 0.15; c.g.rotation.set(Math.PI / 2, 0, c.g.rotation.z); c.vx = c.vz = 0; } }
        if (c.vuela <= 0 && Math.hypot(c.x0 - j.x, c.z0 - j.z) > 60) { c.vuela = 0; c.x = c.x0; c.z = c.z0; c.g.position.set(c.x, PISO(c.x, c.z), c.z); c.g.rotation.set(0, 0, 0); } else if (c.vuela <= 0) c.vuela = 0.5;
      }
      if (!estrellas) { calor = Math.max(0, calor - dt * 0.08); caja.hidden = true; return; }
      // persecución
      ruta -= dt; if (ruta <= 0) { ruta = 0.6; hacia = caminos(j.x, j.z); }
      let cerca = 1e9, mas = null, visto = false;
      patrullas.forEach((p, i) => {
        if (i >= estrellas) { if (p.activo) { p.activo = false; p.g.visible = false; p.x = p.z = 1e5; } return; }
        if (!p.activo && !aparecer(p, j.x, j.z)) return;
        const dist = Math.hypot(p.x - j.x, p.z - j.z), ve = dist < 55 && seVen(p.x, p.z, j.x, j.z);
        if (ve) visto = true;
        mover(p, i, dt, j, dist, ve);
        const parpadeo = Math.floor(tiempo * 7 + i) % 2;
        p.luces[0].material = parpadeo ? azulA : azulB; p.luces[1].material = parpadeo ? azulB : azulA;
        p.halos.forEach((h, k) => { h.material.opacity = (k ^ parpadeo) ? 0.15 : 0.95; h.quaternion.copy(p.g.quaternion).invert().multiply(camara.quaternion); });
        p.suelo.material.opacity = parpadeo ? 0.4 : 0.14;
        if (dist < cerca) { cerca = dist; mas = p; }
      });
      if (mas) { luz.position.set(mas.x, PISO(mas.x, mas.z) + 2.8, mas.z); luz.intensity = (Math.floor(tiempo * 7) % 2) ? 3.2 : 0.8; }
      sonar(mas ? Math.max(0.006, 0.07 * (1 - cerca / 100)) : 0, tiempo);
      // ¿te pillan?
      pillando = cerca < 6.5 && velJ < 2.2 ? pillando + dt : Math.max(0, pillando - dt);
      if (pillando > 3) return pillado();
      // ¿te pierden?
      const callejon = calles.some(c => c.ancho < 6 && c.p.some((a, i) => i && (() => { const [ax, az_] = c.p[i - 1], dx = a[0] - ax, dz = a[1] - az_, t = Math.max(0, Math.min(1, ((j.x - ax) * dx + (j.z - az_) * dz) / (dx * dx + dz * dz || 1))); return Math.hypot(j.x - ax - dx * t, j.z - az_ - dz * t) < c.ancho / 2 + 1; })()));
      libre = ESCAPE[estrellas - 1];
      oculto = visto && cerca < 40 ? Math.max(0, oculto - dt * 2) : oculto + dt * (callejon && !visto ? 1.8 : 1);
      if (oculto >= libre) {
        estrellas--; oculto = 0; calor = estrellas ? UMBRAL[estrellas - 1] : 0;
        if (!estrellas) { limpiar(); pon('😎 Les has dado esquinazo. Te dejan en paz.', 3); nota(660, 0.2); nota(990, 0.3, 0.15); return; }
        pon('Has perdido una estrella. Sigue así.', 2);
      }
      caja.hidden = false;
      $('estrellas').textContent = '★'.repeat(estrellas) + '☆'.repeat(3 - estrellas);
      $('queHacer').textContent = pillando > 0.2 ? '¡ARRANCA! Que te pillan' : visto && cerca < 40 ? 'Piérdelos: dobla esquinas o métete por un callejón' : callejon ? 'Escondido en el callejón, aguanta…' : 'No te ven, aguanta…';
      caja.classList.toggle('peligro', pillando > 0.2);
      caja.querySelector('i').style.width = `${pillando > 0.2 ? Math.min(100, pillando / 3 * 100) : Math.min(100, oculto / libre * 100)}%`;
    }
  };
}
