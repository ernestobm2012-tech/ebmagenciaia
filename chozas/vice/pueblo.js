'use strict';
// CHOZAS VICE: el mismo pueblo al atardecer, con materiales con relieve y reflejos, neones y el protagonista nuevo.
// Se carga después de juego.js (que no se toca): lo reviste y dibuja encima cada fotograma.
(() => {
  ponerNoche(false);
  const V = THREE.Vector3, ANISO = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const az = (() => { let s = 137; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  const lienzo_ = (w, h, f, srgb = true) => {
    const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(cv); t.anisotropy = ANISO; if (srgb) t.encoding = THREE.sRGBEncoding; return t;
  };
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputEncoding = THREE.sRGBEncoding; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  resize();

  // ---------- cielo de atardecer manchego (fondo y reflejos) ----------
  const cielo_ = lienzo_(2048, 1024, g => {
    const d = g.createLinearGradient(0, 0, 0, 1024);
    [[0, '#242a6b'], [0.25, '#55478f'], [0.38, '#b0558c'], [0.445, '#f0718a'], [0.48, '#ff9a5f'], [0.5, '#ffc877'], [0.505, '#a87660'], [0.6, '#5a4038'], [1, '#2a1e1c']].forEach(([p, c]) => d.addColorStop(p, c));
    g.fillStyle = d; g.fillRect(0, 0, 2048, 1024);
    const mancha = (x, y, r, c, ky = 1) => { for (const dx of [-2048, 0, 2048]) { g.save(); g.translate(x + dx, y); g.scale(1, ky); const s = g.createRadialGradient(0, 0, 2, 0, 0, r); s.addColorStop(0, c); s.addColorStop(1, 'rgba(255,140,120,0)'); g.fillStyle = s; g.fillRect(-r, -r, r * 2, r * 2); g.restore(); } };
    mancha(1540, 478, 330, 'rgba(255,190,110,.85)', 0.5);   // el sol, donde está la luz
    mancha(1540, 486, 40, 'rgba(255,248,220,1)');
    for (let i = 0; i < 170; i++) {
      const y = 250 + az() * 235, baja = (y - 250) / 235;
      mancha(az() * 2048, y, 40 + az() * 190, `rgba(255,${110 + baja * 100 | 0},${150 - baja * 70 | 0},${0.1 + az() * 0.28})`, 0.07 + az() * 0.1);
    }
    for (let i = 0; i < 60; i++) mancha(az() * 2048, 180 + az() * 200, 60 + az() * 160, `rgba(70,45,110,${0.12 + az() * 0.25})`, 0.1);
  });
  cielo_.mapping = THREE.EquirectangularReflectionMapping;
  const pm = new THREE.PMREMGenerator(renderer);
  const entorno = pm.fromEquirectangular(cielo_).texture;
  scene.environment = entorno; scene.background = cielo_;
  scene.fog = new THREE.Fog(new THREE.Color(0xd98a7c).convertSRGBToLinear(), 60, 430);
  camera.far = 900; camera.near = 0.3; camera.fov = 58; camera.updateProjectionMatrix();

  // ---------- todo a color lineal (para que la luz se comporte como en la realidad) ----------
  const vistos = new Set();
  const lin = t => { if (t && !vistos.has(t)) { vistos.add(t); t.encoding = THREE.sRGBEncoding; t.needsUpdate = true; } };
  scene.traverse(o => {
    const g = o.geometry;
    if (g && g.attributes.color && !vistos.has(g)) {
      vistos.add(g); const a = g.attributes.color, c = new THREE.Color();
      for (let i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).convertSRGBToLinear(); a.setXYZ(i, c.r, c.g, c.b); }
      a.needsUpdate = true;
    }
    if (o.isInstancedMesh && o.instanceColor && !vistos.has(o.instanceColor)) {
      vistos.add(o.instanceColor); const a = o.instanceColor, c = new THREE.Color();
      for (let i = 0; i < a.count; i++) { c.setRGB(a.getX(i), a.getY(i), a.getZ(i)).convertSRGBToLinear(); a.setXYZ(i, c.r, c.g, c.b); }
      a.needsUpdate = true;
    }
    for (const m of [].concat(o.material || [])) {
      if (vistos.has(m)) continue; vistos.add(m);
      if (m.color) m.color.convertSRGBToLinear();
      if (m.emissive) m.emissive.convertSRGBToLinear();
      lin(m.map); lin(m.emissiveMap);
      m.needsUpdate = true;
    }
  });

  // ---------- luz: sol bajo y dorado, relleno rosa del cielo ----------
  cielo.color.set(0xb9a0ff).convertSRGBToLinear(); cielo.groundColor.set(0x9a5f45).convertSRGBToLinear(); cielo.intensity = 0.3;
  sol.color.set(0xffb069).convertSRGBToLinear(); sol.intensity = 3.3;
  const SOL = new V(-52, 34, 30);   // de dónde viene (bajo: sombras largas)
  sol.shadow.mapSize.set(2048, 2048); sol.shadow.bias = -0.0004; sol.shadow.normalBias = 0.06; sol.shadow.radius = 3;
  Object.assign(sol.shadow.camera, { left: -48, right: 48, top: 48, bottom: -48, near: 1, far: 220 }); sol.shadow.camera.updateProjectionMatrix();

  // ---------- materiales del pueblo ----------
  // tex/lista.json dice qué texturas reales hay; si falta alguna se queda el dibujo de siempre
  const cargador = new THREE.TextureLoader();
  const textura = (f, srgb, rep) => { const t = cargador.load('vice/tex/' + f); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = ANISO; if (srgb) t.encoding = THREE.sRGBEncoding; if (rep) t.repeat.set(...rep); return t; };
  const ASPECTO = { revoco: [0.9, 0], ladrillo: [0.86, 0], piedra: [0.88, 0], teja: [0.7, 0], asfalto: [0.62, 0], acera: [0.75, 0], tierra: [1, 0], madera: [0.6, 0] };
  const nuevo = {};
  for (const k in ASPECTO) {
    const [roughness, metalness] = ASPECTO[k];
    nuevo[k] = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness, metalness, envMapIntensity: k === 'asfalto' ? 0.8 : 0.25, map: materiales[k] ? materiales[k].map : null });
  }
  // sin texturas descargadas: el asfalto ya tiene charcos de brillo y desgaste
  nuevo.asfalto.roughnessMap = lienzo_(512, 512, g => {
    g.fillStyle = '#e8e8e8'; g.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 26; i++) for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
      const x = (i * 197) % 512 + dx, y = (i * 331) % 512 + dy, r = 20 + (i * 53) % 55, d = g.createRadialGradient(x, y, 1, x, y, r);
      d.addColorStop(0, 'rgba(120,120,120,.6)'); d.addColorStop(1, 'rgba(130,130,130,0)'); g.fillStyle = d; g.fillRect(x - r, y - r, r * 2, r * 2);
    }
  }, false);
  nuevo.asfalto.roughnessMap.wrapS = nuevo.asfalto.roughnessMap.wrapT = THREE.RepeatWrapping; nuevo.asfalto.roughness = 0.85;
  nuevo.cristal = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.06, metalness: 0.92, envMapIntensity: 1.5 });
  nuevo.cristalLuz = new THREE.MeshStandardMaterial({ vertexColors: true, side: THREE.DoubleSide, roughness: 0.08, metalness: 0.5, envMapIntensity: 1.2, emissive: new THREE.Color(0xffa042).convertSRGBToLinear(), emissiveIntensity: 0.55 });
  fetch('vice/tex/lista.json').then(r => r.ok ? r.json() : {}).then(lista => {
    for (const k in lista) {
      const m = nuevo[k]; if (!m) continue;
      const d = lista[k], rep = d.rep ? [d.rep, d.rep] : null;
      if (k === 'acera') m.color.setScalar(0.85);
      if (d.c) m.map = textura(d.c, true, rep);
      if (d.n) { m.normalMap = textura(d.n, false, rep); m.normalScale.set(d.fuerza || 1, d.fuerza || 1); }
      if (d.r) { m.roughnessMap = textura(d.r, false, rep); m.roughness = d.aspereza || 1; }
      m.needsUpdate = true;
    }
  }).catch(() => {});

  // las puertas pasan a ser de madera (van pintadas de estos colores en la malla lisa)
  const MADERAS = [0x6b4128, 0x3f5f46, 0x7a2f28, 0x2f4a63, 0x5a3b28, 0x6b4a32].map(h => new THREE.Color(h).convertSRGBToLinear());
  const mallas = [];
  scene.traverse(o => { if (o.isMesh && !o.isInstancedMesh) mallas.push(o); });
  for (const o of mallas) {
    const k = Object.keys(materiales).find(n => materiales[n] === o.material);
    if (!k) continue;
    if (k !== 'liso') { o.material = nuevo[k]; continue; }
    const P = o.geometry.attributes.position.array, C = o.geometry.attributes.color.array, U = o.geometry.attributes.uv.array;
    const resto = { p: [], c: [], u: [] }, mad = { p: [], c: [], u: [] };
    for (let i = 0; i < P.length / 9; i++) {
      const q = i * 9, puerta = MADERAS.some(m => Math.abs(C[q] - m.r) + Math.abs(C[q + 1] - m.g) + Math.abs(C[q + 2] - m.b) < 0.004);
      const d = puerta ? mad : resto;
      for (let j = 0; j < 9; j++) { d.p.push(P[q + j]); d.c.push(C[q + j]); }
      for (let j = 0; j < 3; j++) d.u.push(U[i * 6 + j * 2] * (puerta ? 2.6 : 1), U[i * 6 + j * 2 + 1] * (puerta ? 2.6 : 1));
    }
    if (!mad.p.length) continue;
    const geo = d => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(d.c, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2)); g.computeVertexNormals(); return g; };
    o.geometry = geo(resto);
    const m = new THREE.Mesh(geo(mad), nuevo.madera); m.receiveShadow = true; scene.add(m);
  }
  nuevo.madera.map = materiales.revoco.map;

  // lo que va de un color plano (Ayuntamiento, iglesia, colegio…) coge el grano y las manchas de la cal o la veta de la madera
  const cal = textura('revoco_c.jpg', true), veta = textura('madera_c.jpg', true);
  const conDetalle = (m, t, metros, fuerza) => {
    m.onBeforeCompile = sh => {
      sh.uniforms.detalle = { value: t };
      sh.vertexShader = 'varying vec3 vMundo;\n' + sh.vertexShader.replace('#include <fog_vertex>', `#include <fog_vertex>
        vec4 wp = vec4(transformed, 1.0);
        #ifdef USE_INSTANCING
          wp = instanceMatrix * wp;
        #endif
        vMundo = (modelMatrix * wp).xyz;`);
      sh.fragmentShader = 'uniform sampler2D detalle;\nvarying vec3 vMundo;\n' + sh.fragmentShader.replace('#include <color_fragment>', `#include <color_fragment>
        vec3 d_ = sRGBToLinear(texture2D(detalle, vec2(vMundo.x + vMundo.z, vMundo.y + (vMundo.x - vMundo.z) * 0.13) / ${metros.toFixed(1)})).rgb;
        vec3 g_ = sRGBToLinear(texture2D(detalle, vMundo.xz / 17.0)).rgb;
        diffuseColor.rgb *= mix(vec3(1.0), d_ * g_ * 2.4, ${fuerza.toFixed(2)});`);
    };
    m.customProgramCacheKey = () => 'detalle' + metros + fuerza;
    m.needsUpdate = true;
  };
  const dePuerta = c => c.r > c.g * 1.7 && c.g > c.b * 1.2 && c.r < 0.25;   // marrones oscuros
  const hechos_ = new Set();
  scene.traverse(o => {
    const m = o.material;
    if (!o.isMesh || !m || !m.isMeshLambertMaterial || m.map || m.transparent || m.vertexColors || hechos_.has(m)) return;
    hechos_.add(m);
    if (dePuerta(m.color)) conDetalle(m, veta, 1.2, 0.8); else conDetalle(m, cal, 2.6, 0.75);
  });

  // ---------- farolas encendidas ----------
  bombillas.material.color.set(0xfff0c0);
  halos.visible = true; halos.material.size = 1.5; halos.material.opacity = 0.75;
  charcos.visible = true; charcos.material.opacity = 0.09;

  // ---------- neones ----------
  const neon = (texto, color, ancho, sub) => {
    const W = 1024, H = sub ? 400 : 256;
    const t = lienzo_(W, H, g => {
      g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
      const linea = (txt, y, tam, col) => {
        let s = tam; do { g.font = `italic 900 ${s}px "Arial Black",Arial,sans-serif`; s -= 4; } while (g.measureText(txt).width > W - 130);
        g.strokeStyle = col; g.shadowColor = col;
        for (const [b, a] of [[70, 22], [40, 14], [16, 9]]) { g.shadowBlur = b; g.lineWidth = a; g.strokeText(txt, W / 2, y); }
        g.shadowBlur = 8; g.lineWidth = 5; g.strokeStyle = '#fff'; g.strokeText(txt, W / 2, y); g.shadowBlur = 0;
      };
      g.fillStyle = 'rgba(14,6,26,.9)'; g.beginPath();
      const r = 46; g.moveTo(18 + r, 18); g.arcTo(W - 18, 18, W - 18, H - 18, r); g.arcTo(W - 18, H - 18, 18, H - 18, r); g.arcTo(18, H - 18, 18, 18, r); g.arcTo(18, 18, W - 18, 18, r); g.fill();
      g.strokeStyle = color; g.shadowColor = color; g.shadowBlur = 16; g.lineWidth = 7; g.stroke(); g.shadowBlur = 0;
      linea(texto, sub ? 140 : H / 2, 150, color);
      if (sub) linea(sub, 300, 76, '#ffd36b');
    });
    const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, ancho * H / W), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false, fog: false }));
    return m;
  };
  const brilloSuave = lienzo_(128, 128, g => { const d = g.createRadialGradient(64, 64, 2, 64, 64, 64); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.45, 'rgba(255,255,255,.35)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 128, 128); });
  const luzPintada = (w, h, color, fuerza) => new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: brilloSuave, color: new THREE.Color(color).convertSRGBToLinear(), transparent: true, opacity: fuerza, blending: THREE.AdditiveBlending, depthWrite: false, fog: false }));
  // neón sobre una fachada: letrero, resplandor en la pared y reflejo de color en el suelo
  const colgar = (x, z, ox, oz, alto, texto, color, ancho, sub) => {
    const y = PISO(x + ox * 1.5, z + oz * 1.5), giro = Math.atan2(ox, oz);
    const s = neon(texto, color, ancho, sub); s.position.set(x + ox * 0.34, y + alto, z + oz * 0.34); s.rotation.y = giro; scene.add(s);
    const pared = luzPintada(ancho * 1.5, ancho * 0.8, color, 0.34); pared.position.set(x + ox * 0.3, y + alto, z + oz * 0.3); pared.rotation.y = giro; scene.add(pared);
    const suelo_ = luzPintada(ancho * 1.5, 5, color, 0.38); suelo_.position.set(x + ox * 2.4, y + 0.17, z + oz * 2.4); suelo_.rotation.set(-Math.PI / 2, 0, giro); scene.add(suelo_);
  };
  const ROSA = '#ff2d8a', CIAN = '#16e0ff', AMBAR = '#ffb020', VERDE = '#37ff9b', VIOLETA = '#b05cff', COLORES = [ROSA, CIAN, AMBAR, VIOLETA, VERDE];
  let n = 0;
  for (const s of tiendas) {
    if (!/^Bar |Patio|Estanco|Fritar|Cofet|Gafrer|Dolcar|Porrilla|Kiasco|Pizz|Farrat/.test(s.nombre) || (!s.ox && !s.oz) || s.nombre === 'Bar Pilata') continue;
    colgar(s.x - s.ox * 0.22, s.z - s.oz * 0.22, s.ox, s.oz, 3.75, s.nombre.toUpperCase(), COLORES[n++ % 5], 3.6);
  }
  // las fachadas pintadas del centro: su normal sale de la pared donde van
  const fachada = (x, z) => {
    let mejor = null, m = 9;
    for (const e of edificios) for (const c of e.caras || []) {
      if (!c || !c.propia) continue;
      const cx = c.p[0] + c.ux * c.L / 2, cz = c.p[1] + c.uz * c.L / 2, d = Math.hypot(cx - x, cz - z);
      if (d < m) { m = d; mejor = { x: cx, z: cz, ox: c.ox, oz: c.oz, L: c.L }; }
    }
    return mejor;
  };
  for (const [x, z, texto, color, alto] of [[27, -45.6, 'BAR PILATA', ROSA, 2.75], [18.2, -30.4, 'FORMACIA ✚', VERDE, 2.9]]) {
    const f = fachada(x, z); if (f) colgar(f.x, f.z, f.ox, f.oz, alto, texto, color, Math.min(4.6, f.L * 0.7));
  }
  // carteles luminosos de EBM: en postes, de cara a la calle
  const vallas = [];
  const valla = (x, z, giro, alto = 4.2) => {
    vallas.push([+x.toFixed(1), +z.toFixed(1), +giro.toFixed(2)]);
    const g = new THREE.Group(), y = PISO(x, z);
    const oscuro = new THREE.MeshStandardMaterial({ color: 0x0b0a14, roughness: 0.4, metalness: 0.6 });
    const caja = new THREE.Mesh(new THREE.BoxGeometry(5.2, 2.2, 0.24), oscuro); caja.position.y = alto; caja.castShadow = true; g.add(caja);
    for (const dx of [-1.9, 1.9]) { const p = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.08, alto - 1, 8), oscuro); p.position.set(dx, (alto - 1) / 2, 0); p.castShadow = true; g.add(p); }
    for (const s of [1, -1]) {
      const l = neon('EBM', ROSA, 4.6, 'AGENCIA IA · ebmagenciaia.es'); l.position.set(0, alto, 0.14 * s); l.rotation.y = s > 0 ? 0 : Math.PI; g.add(l);
      const borde = luzPintada(8, 4.4, VIOLETA, 0.28); borde.position.set(0, alto, 0.16 * s); borde.rotation.y = l.rotation.y; g.add(borde);
    }
    const s_ = luzPintada(8, 6, ROSA, 0.25); s_.rotation.x = -Math.PI / 2; s_.position.y = 0.18; g.add(s_);
    g.position.set(x, y, z); g.rotation.y = giro; scene.add(g);
    meter({ r: [[x - 0.2, z - 0.2], [x + 0.2, z - 0.2], [x + 0.2, z + 0.2], [x - 0.2, z + 0.2]], x0: x - 0.2, x1: x + 0.2, z0: z - 0.2, z1: z + 0.2, h: 0 });
  };
  const paredEBM = (x, z, alto, ancho) => {
    let mejor = null, m = 30;
    for (const e of edificios) for (const c of e.caras || []) {
      if (!c || c.L < ancho + 0.6 || e.h < alto + 1 || (!c.calle && !c.propia)) continue;
      const cx = c.p[0] + c.ux * c.L / 2, cz = c.p[1] + c.uz * c.L / 2, d = Math.hypot(cx - x, cz - z);
      if (d < m) { m = d; mejor = { x: cx, z: cz, ox: c.ox, oz: c.oz }; }
    }
    if (mejor) colgar(mejor.x, mejor.z, mejor.ox, mejor.oz, alto, 'EBM', CIAN, ancho, 'AGENCIA IA');
  };
  paredEBM(20, -62, 4.4, 4.2); paredEBM(10, 26, 4.2, 4); paredEBM(40, -30, 4.4, 4);
  // en las calles de alrededor de la plaza: el cartel va en la orilla, de cara al que viene
  for (const [nombre, x0, z0] of [['Calle Cristo', -38, -104], ['Calle Agustina de Aragón', 50, -92], ['Calle San Sebastián', 78, -2], ['Calle Pero Moro', -10, 17]]) {
    let mejor = null, m = 40;
    for (const c of calles) if (c.nombre === nombre) for (let i = 0; i + 1 < c.p.length; i++) {
      const [ax, az_] = c.p[i], [bx, bz] = c.p[i + 1], d = Math.hypot((ax + bx) / 2 - x0, (az_ + bz) / 2 - z0);
      if (d < m) { m = d; mejor = { ax, az_, bx, bz, ancho: c.ancho }; }
    }
    if (!mejor) continue;
    const { ax, az_, bx, bz, ancho } = mejor, L = Math.hypot(bx - ax, bz - az_) || 1, ux = (bx - ax) / L, uz = (bz - az_) / L;
    for (const k of [1.6, -1.6, 3, -3, 4.5, -4.5, 6, -6]) {
      const x = (ax + bx) / 2 - uz * Math.sign(k) * (ancho / 2 + Math.abs(k)), z = (az_ + bz) / 2 + ux * Math.sign(k) * (ancho / 2 + Math.abs(k));
      if (![-2.6, 0, 2.6].some(d => ocupado(x - uz * d, z + ux * d)) && !farolas.some(f => Math.hypot(f[0] - x, f[1] - z) < 4.5)) { valla(x, z, Math.atan2(ux, uz)); break; }
    }
  }

  for (const [x, z] of [[-9, -80], [-8, -68], [-14, -88], [0, -55], [20, -70], [-4, -76]]) {
    if (![-3, -1.5, 0, 1.5, 3].some(d => ocupado(x + d, z) || ocupado(x, z + d))) { valla(x, z, Math.atan2(8 - x, -66 - z)); break; }
  }

  // más publicidad por el pueblo: la web y el Instagram, en neón
  [[55, 90, 'EBM', 'ebmagenciaia.es'], [-140, 430, 'EBM', '@ebmagenciaia'], [-380, 480, 'EBM', 'AGENCIA IA'], [240, 90, 'EBM', '@ebmagenciaia'], [-220, 225, 'EBM', 'ebmagenciaia.es'], [-340, 90, 'EBM', 'AGENCIA IA'], [-80, 300, 'EBM', '@ebmagenciaia'], [140, -40, 'EBM', 'ebmagenciaia.es'], [-40, -118, 'INSTAGRAM', '@ebmagenciaia'], [62, -12, 'EBM', '@ebmagenciaia']].forEach(([x, z, a, b], i) => {
    let mejor = null, m = 60;
    for (const e of edificios) {
      if (Math.abs(e.cx - x) > 80 || Math.abs(e.cz - z) > 80 || e.h < 5) continue;
      for (const c of e.caras || []) {
        if (!c || !c.calle || c.propia || c.L < 4.4 || c.base > 0.2 || (c.tiendas && c.tiendas.length)) continue;
        const cx = c.p[0] + c.ux * c.L / 2, cz = c.p[1] + c.uz * c.L / 2, d = Math.hypot(cx - x, cz - z);
        if (d < m && !ocupado(cx + c.ox * 2, cz + c.oz * 2)) { m = d; mejor = { cx, cz, ox: c.ox, oz: c.oz }; }
      }
    }
    if (mejor) colgar(mejor.cx, mejor.cz, mejor.ox, mejor.oz, 3.9, a, COLORES[i % 5], 3.8, b);
  });

  // ---------- fuera lo del juego de las uvas ----------
  for (const v of vecinos) v.g.visible = false;
  moverVecinos = () => {};
  for (const g of gentePuesta) g.visible = false;
  for (const u of uvas) u.m.visible = false;
  for (const s of carteles) { s.material.toneMapped = false; s.scale.multiplyScalar(0.55); }

  // ---------- el protagonista y el descapotable ----------
  yo.visible = false;
  const nuevoCoche = crearDescapotable();
  coche.clear(); ruedasCoche.length = 0; coche.add(nuevoCoche.coche);
  nuevoCoche.coche.traverse(o => { if (o.material) o.material.envMap = null; });
  const faros = luzPintada(4, 7, '#ffe9b0', 0.18); faros.rotation.x = -Math.PI / 2; faros.position.set(0, 0.12, 5.6); coche.add(faros);
  // aparcado en la plaza, esperando
  const aparcado = { x: 7.5, z: -75.5, giro: 1.25 };
  const aparcar = () => { scene.add(coche); coche.visible = true; coche.position.set(aparcado.x, PISO(aparcado.x, aparcado.z), aparcado.z); coche.rotation.set(0, aparcado.giro, 0); };
  aparcar();
  let heroe = null, anim = null, pelvisY = 1;
  const boton = $('jugar');
  const paseo = $('pasear');
  boton.disabled = true; boton.textContent = 'Cargando…'; paseo.hidden = true;
  cargarHeroe('vice/heroe/', renderer).then(h => {
    heroe = h; anim = crearAnimador(h);
    anim.raiz.updateMatrixWorld(true); pelvisY = h.huesos.pelvis.b.getWorldPosition(new V()).y;
    jugador.add(anim.raiz);
    boton.disabled = false; boton.textContent = 'Buscar las uvas 🍇'; paseo.hidden = false; paseo.textContent = '🌴 Paseo libre';
    document.body.classList.remove('cargando');
  }).catch(e => { console.error(e); document.body.classList.remove('cargando'); boton.textContent = 'No se ha podido cargar. Recarga la página.'; });
  const trafico = crearTrafico({ descapotable: nuevoCoche }), mando = trafico.yo;
  let vida = null;
  crearVida(crearAnimador).then(v => vida = v).catch(e => console.error(e));
  // subir y bajar del descapotable: 0,7 s de movimiento
  let volante = false, cambio = null, camCoche = 0;
  const PUERTA = { x: 1.55, z: -0.35 };
  const mundo = (x, z, px, pz, h) => [px + Math.cos(h) * x + Math.sin(h) * z, pz - Math.sin(h) * x + Math.cos(h) * z];
  function subir() {
    const p = jugador.position;
    if (Math.hypot(p.x - coche.position.x, p.z - coche.position.z) > 6) {   // está lejos: te lo traen
      const q = arrimar(p.x, p.z, 12) || [p.x + 2, p.z];
      scene.add(coche); trafico.colocarCoche(coche, q[0], q[1], jugador.rotation.y);
      avisar('🚗 Te traen el descapotable. Pulsa otra vez para subirte.', 2.5); return;
    }
    const h = coche.rotation.y, x = coche.position.x, z = coche.position.z, [lx, lz] = [p.x - x, p.z - z];
    const desde = { x: lx * Math.cos(h) - lz * Math.sin(h), z: lx * Math.sin(h) + lz * Math.cos(h) };
    Object.assign(mando, { x, z, h }); trafico.parar();
    p.x = x; p.z = z; jugador.rotation.y = h; camCoche = camAng;
    jugador.add(coche); coche.position.set(0, 0, 0); coche.rotation.set(0, 0, 0);
    volante = true; cambio = { t: 0, sube: true, desde }; $('bcoche').classList.add('on');
    avisar('Arriba acelera, abajo frena y marcha atrás, a los lados gira. Gira a tope y rápido: derrapa.', 4.5);
  }
  function bajar() {
    if (Math.abs(mando.v) > 4) return avisar('Frena antes de bajarte.', 1.5);
    const h = mando.h; let [x, z] = mundo(PUERTA.x, PUERTA.z, mando.x, mando.z, h);
    if (ocupado(x, z)) [x, z] = mundo(-PUERTA.x, PUERTA.z, mando.x, mando.z, h);
    trafico.parar(); volante = false;
    scene.add(coche); trafico.colocarCoche(coche, mando.x, mando.z, h);
    jugador.position.x = x; jugador.position.z = z; jugador.rotation.x = 0;
    cambio = { t: 0, sube: false }; chocar(jugador.position, 0.4); $('bcoche').classList.remove('on');
  }
  $('bcoche').onclick = () => { if (cambio) return; volante ? bajar() : subir(); };
  // pillado por la Guardia de Chozas: de vuelta a la plaza, coche incluido
  function aPlaza() {
    trafico.parar(); volante = false; cambio = null; scene.add(coche); aparcar(); $('bcoche').classList.remove('on');
    jugador.position.set(inicio[0], 0, inicio[1]); jugador.rotation.set(0, rumboIni, 0); camAng = camCoche = rumboIni; lista = false; misiones.pillado();
  }
  const pon = (texto, seg) => avisar(texto, seg);
  const policia = crearPolicia({ trafico, aPlaza, penaliza: n => misiones.penaliza(n), pon });
  const misiones = crearMisiones({ trafico, policia, pon, volante: () => volante });
  const entrar = () => {
    empezar('paseo'); volante = false; cambio = null; trafico.parar(); aparcar(); policia.limpiar(); misiones.reiniciar(); $('bcoche').classList.remove('on');
    avisar('Acércate al descapotable y pulsa 🚗. En 🎯 tienes las misiones.', 5);
  };
  boton.onclick = () => { entrar(); misiones.empezar('uvas'); };   // directo a las 12 uvas (en Reyes, los regalos)
  paseo.onclick = entrar;
  marcador = misiones.marcador;
  marcador();

  // ---------- cámara y animación en cada fotograma ----------
  const pinta = renderer.render.bind(renderer);
  let antes_ = performance.now(), t = 0, fase_ = 0, vel = 0, ux = jugador.position.x, uz = jugador.position.z, dCam = 6, lista = false, fov = 58;
  const cam = new V(), ojo = new V(), mira = new V();
  const fps = /[?&]fps/.test(location.search) ? document.body.appendChild(Object.assign(document.createElement('div'), { className: 'pill' })) : null;
  if (fps) fps.style.cssText = 'left:50%;transform:translateX(-50%);bottom:8px;font-size:12px';
  let cuadros = 0, desde_ = performance.now(), escalon = 0, suma = 0, muestras = 0;
  renderer.render = (esc, c) => {
    const ahora = performance.now(), dt = Math.max(0.001, Math.min(0.05, (ahora - antes_) / 1000)); antes_ = ahora; t += dt;
    const p = jugador.position;
    const mapa = $('grande').style.display === 'flex';
    const andando = modo !== 'menu' && $('notas').hidden && !mapa && !misiones.ocupado;
    if (volante && !mapa) {
      // mandos: arriba gas, abajo freno, lados girar
      const T = (a_, b_) => (teclas[a_] || teclas[b_]) ? 1 : 0;
      let gx = joy.x + T('d', 'arrowright') - T('a', 'arrowleft'), gy = joy.y + T('s', 'arrowdown') - T('w', 'arrowup');
      gx = Math.max(-1, Math.min(1, gx)); gy = Math.max(-1, Math.min(1, gy));
      if (!andando || cambio) gx = gy = 0;
      trafico.conducir(dt, t, Math.abs(gx) < 0.12 ? 0 : gx, Math.abs(gy) < 0.18 ? 0 : -gy);
      p.x = mando.x; p.z = mando.z; p.y = PISO(p.x, p.z); jugador.rotation.order = 'YXZ'; jugador.rotation.y = mando.h;
      const dx = Math.sin(mando.h) * 1.4, dz = Math.cos(mando.h) * 1.4;
      jugador.rotation.x = -Math.atan2(PISO(p.x + dx, p.z + dz) - PISO(p.x - dx, p.z - dz), 2.8);
      // la cámara se pone sola detrás, salvo que la estés arrastrando
      if (mirar.id !== null) camCoche = camAng; else if (Math.abs(mando.v) > 0.5) camCoche += Math.atan2(Math.sin(mando.h + (mando.v < -1 ? Math.PI : 0) - camCoche), Math.cos(mando.h + (mando.v < -1 ? Math.PI : 0) - camCoche)) * Math.min(1, dt * 3.5);
      camAng = camCoche;
    }
    const paso = Math.hypot(p.x - ux, p.z - uz);
    if (paso > 12) lista = false;
    vel += ((paso > 12 ? 0 : paso / dt) - vel) * Math.min(1, dt * 8); ux = p.x; uz = p.z;
    if (anim) {
      const a = anim.raiz, S = nuevoCoche.asiento, sy = S.y - pelvisY;
      let k = 1;
      if (cambio) { cambio.t += dt / 0.7; k = Math.min(1, cambio.t); k = k * k * (3 - 2 * k); }
      if (volante) {
        if (cambio) a.position.set(cambio.desde.x + (S.x - cambio.desde.x) * k, sy * k + Math.sin(k * Math.PI) * 0.75, cambio.desde.z + (S.z - cambio.desde.z) * k);
        else a.position.set(S.x, sy, S.z);
        nuevoCoche.volante.rotation.z = -mando.giro * 1.1;
        coche.updateMatrixWorld(true); a.updateMatrixWorld(true);
        const manos = {};
        for (const [l, s] of [['l', 1], ['r', -1]]) manos[l] = anim.cuerpo.worldToLocal(nuevoCoche.volante.localToWorld(new V(s * 0.15, 0.03, -0.03)));
        anim.actualiza(dt, { estado: cambio && k < 0.5 ? 'salto' : 'conducir', t, manos, giro: mando.giro, gas: Math.max(0, mando.gas), suelo: false, fase: 0, vy: 2, k: 0 });
        for (const r of nuevoCoche.ruedas) { r.r.rotation.x += mando.v * dt / 0.37; if (r.delante) r.giro.rotation.y = -mando.giro * 0.45; }
        heroe.viento(t, Math.min(1, vel / 18));
      } else {
        if (cambio) { const lado = jugador.position; const h = jugador.rotation.y, cx = coche.position.x - lado.x, cz = coche.position.z - lado.z;
          const lx = cx * Math.cos(h) - cz * Math.sin(h), lz = cx * Math.sin(h) + cz * Math.cos(h);
          a.position.set((lx + S.x) * (1 - k), sy * (1 - k) + Math.sin(k * Math.PI) * 0.75, (lz + S.z) * (1 - k));
        } else a.position.set(0, 0, 0);
        const estado = cambio && k < 0.7 ? 'salto' : vel > 3.6 ? 'correr' : vel > 0.25 ? 'andar' : 'quieto';
        const antes_f = fase_;
        fase_ += dt * (estado === 'correr' ? 4.5 + vel * 0.9 : 3 + vel * 2.2);
        if ((estado === 'andar' || estado === 'correr') && Math.floor(fase_ / Math.PI) !== Math.floor(antes_f / Math.PI)) trafico.paso();
        anim.actualiza(dt, { estado, t, fase: fase_, vy: 2, suelo: estado !== 'salto', k: 0 });
        heroe.viento(t, Math.min(1, vel / 9));
      }
      if (cambio && cambio.t >= 1) cambio = null;
    }
    if (modo !== 'menu') {
      if (vida) vida.actualizar(dt, p.x, p.z, volante ? Math.abs(mando.v) : vel, volante);
      if (!mapa) trafico.actualizar(dt, p.x, p.z, volante, vida ? vida.gente : []);
      if (andando) {
        policia.actualizar(dt, { x: p.x, z: p.z, coche: volante }, c, vida ? vida.gente : []);
        misiones.actualizar(dt, p.x, p.z, volante ? Math.abs(mando.v) : vel);
      }
    }
    // cámara detrás, sin meterse en las casas
    if (modo !== 'menu' && !aerea && !centro.dentro(p.x, p.z)) {
      const y = p.y, lejos = volante ? 8.2 + Math.max(0, mando.v) * 0.07 : 4.6, alto = (volante ? 3.9 : 2.15) + camAlto * 0.5, sx = Math.sin(camAng), cz = Math.cos(camAng);
      let libre = lejos;
      for (let d = 0.6; d <= lejos; d += 0.3) if (ocupado(p.x - sx * d, p.z - cz * d)) { libre = Math.max(1.2, d - 0.5); break; }
      dCam += (libre - dCam) * Math.min(1, dt * (libre < dCam ? 14 : 3));
      const sube = Math.max(0, lejos - dCam) * 0.45;   // si no cabe detrás, mira desde arriba
      ojo.set(p.x - sx * dCam, Math.max(y + alto + sube, PISO(p.x - sx * dCam, p.z - cz * dCam) + 0.6), p.z - cz * dCam);
      if (!lista) { cam.copy(ojo); lista = true; } else cam.lerp(ojo, Math.min(1, dt * 9));
      if (ocupado(cam.x, cam.z)) cam.copy(ojo);
      c.position.copy(cam);
      if (mando.temblor > 0.01) { c.position.x += (Math.random() - 0.5) * mando.temblor; c.position.y += (Math.random() - 0.5) * mando.temblor; }
      mira.set(p.x + sx * 1.6, y + (volante ? 0.9 : 1.4), p.z + cz * 1.6); c.lookAt(mira);
    } else lista = false;
    const quiere = volante ? 58 + Math.min(20, Math.abs(mando.v) * 0.85) : vel > 3.6 ? 62 : 56;
    fov += (quiere - fov) * Math.min(1, dt * 3);
    if (Math.abs(c.fov - fov) > 0.05) { c.fov = fov; c.updateProjectionMatrix(); }
    // el sol acompaña; se ajusta a la rejilla de la sombra para que no tiemble
    const q = 96 / 2048 * 4, x = Math.round(p.x / q) * q, z = Math.round(p.z / q) * q;
    sol.position.set(x + SOL.x, p.y + SOL.y, z + SOL.z); sol.target.position.set(x, p.y, z); sol.target.updateMatrixWorld();
    pinta(esc, c);
    // si el móvil va justo, baja sola la calidad (una vez por escalón)
    if (modo !== 'menu' && !document.hidden && escalon < 2) {
      suma += dt; muestras++;
      if (suma > 4) {
        if (muestras / suma < 38) { escalon++; if (escalon === 1) { renderer.setPixelRatio(Math.min(devicePixelRatio, 1.1)); resize(); } else { sol.shadow.mapSize.set(1024, 1024); if (sol.shadow.map) { sol.shadow.map.dispose(); sol.shadow.map = null; } renderer.setPixelRatio(1); resize(); } }
        suma = muestras = 0;
      }
    }
    if (fps && ++cuadros && ahora - desde_ > 500) { fps.textContent = `${Math.round(cuadros * 1000 / (ahora - desde_))} fps · ${renderer.info.render.calls} llamadas · ${Math.round(renderer.info.render.triangles / 1000)}k triángulos`; cuadros = 0; desde_ = ahora; }
  };
  window.__vice = { aparcado, aparcar, nuevo, vallas, trafico, policia, misiones, get vida() { return vida; }, get volante() { return volante; } };
})();
