'use strict';
// Centro comercial (con pasillo por dentro) y parques vallados, a partir de fotos.
function crearCentro({ scene, quad, trozo, meter, edificios }) {
  const O = [-185.9, 173.5], DU = [-0.6295, 0.7771], DV = [0.777, 0.6295], L = 89, A = 17, P2 = 3.2, T0 = 39, T1 = 45, H = 8, TECHO = 3.6;
  const P = (u, v) => [O[0] + DU[0] * u + DV[0] * v, O[1] + DU[1] * u + DV[1] * v];
  const LOC = (x, z) => [(x - O[0]) * DU[0] + (z - O[1]) * DU[1], (x - O[0]) * DV[0] + (z - O[1]) * DV[1]];
  const dir = (du, dv) => [DU[0] * du + DV[0] * dv, DU[1] * du + DV[1] * dv];
  const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; };
  const repetir = (t, x, y) => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(x, y); return t; };
  const mat = (map, extra) => new THREE.MeshBasicMaterial(Object.assign({ map, side: THREE.DoubleSide }, extra));
  // panel vertical centrado en (u, v), mirando hacia (nu, nv)
  const panel = (u, v, y, w, h, m, nu, nv) => {
    const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), [x, z] = P(u, v), n = dir(nu, nv);
    o.position.set(x, y, z); o.rotation.y = Math.atan2(n[0], n[1]); scene.add(o); return o;
  };
  // pared de la malla general entre dos puntos locales
  const pared = (u0, v0, u1, v1, y0, y1, color, m) => {
    const a = P(u0, v0), b = P(u1, v1);
    quad(trozo(a[0], a[1]), [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color, m);
  };
  const losa = (u0, v0, u1, v1, y, color, m) => {
    const [a, b, c, d] = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map(p => [p[0], y, p[1]]);
    quad(trozo(a[0], a[2]), a, b, c, d, color, m);
  };
  const bloque = (u0, v0, u1, v1) => {
    const r = [P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], xs = r.map(p => p[0]), zs = r.map(p => p[1]);
    const e = { tipo: 5, r, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), cx: (xs[0] + xs[2]) / 2, cz: (zs[0] + zs[2]) / 2, h: H, macizo: true };
    edificios.push(e); meter(e);
  };
  bloque(0, P2, L, A); bloque(0, -A, T0, -P2); bloque(T1, -A, L, -P2); bloque(0, -P2, 5, P2);

  // ---- fuera: ladrillo, remate granate y cubierta ----
  const LAD = 0xffab7a, GRANATE = 0x7c2b2a;
  const fachada = (u0, v0, u1, v1, y0 = 0) => {
    const n = Math.ceil(Math.hypot(u1 - u0, v1 - v0) / 12);
    for (let i = 0; i < n; i++) {
      const a = i / n, b = (i + 1) / n, p = [u0 + (u1 - u0) * a, v0 + (v1 - v0) * a], q = [u0 + (u1 - u0) * b, v0 + (v1 - v0) * b];
      pared(p[0], p[1], q[0], q[1], y0, H, LAD, 'ladrillo'); pared(p[0], p[1], q[0], q[1], H - 0.3, H + 0.15, GRANATE);
    }
  };
  fachada(0, A, L, A); fachada(0, -A, 0, A); fachada(0, -A, T0, -A); fachada(T1, -A, L, -A);
  fachada(T0, -A, T1, -A, TECHO); fachada(L, -A, L, -P2); fachada(L, P2, L, A); fachada(L, -P2, L, P2, TECHO);
  losa(0, -A, L, A, H, 0xb9bcbf);

  // ventanas con reja granate
  const reja = mat(lienzo(128, 128, g => {
    g.fillStyle = '#44525c'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d8dde0'; g.fillRect(8, 8, 112, 4); g.fillRect(62, 8, 4, 112); g.fillRect(8, 44, 112, 4);
    g.fillStyle = '#3b1c1c'; for (let x = 4; x < 128; x += 15) g.fillRect(x, 0, 4, 128); g.fillRect(0, 0, 128, 5); g.fillRect(0, 123, 128, 5); g.fillRect(0, 62, 128, 4);
  }));
  const cristal = mat(lienzo(128, 128, g => { g.fillStyle = '#e8e4da'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#5d7c92'; g.fillRect(8, 8, 52, 112); g.fillRect(68, 8, 52, 112); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(14, 14, 16, 100); }));
  for (let u = 8; u < L - 3; u += 7) {
    if (u < T0 - 3 || u > T1 + 3) panel(u, -A - 0.08, 1.9, 2.6, 1.9, reja, 0, -1);
    panel(u, A + 0.08, 1.9, 2.6, 1.9, reja, 0, 1); panel(u, A + 0.08, 5.6, 2.6, 1.7, cristal, 0, 1);
    if (u > 50) panel(u, -A - 0.08, 5.6, 2.6, 1.7, cristal, 0, -1);
  }
  for (const v of [-12, -6.5, 6.5, 12]) { panel(L + 0.08, v, 1.9, 3.4, 2, reja, 1, 0); panel(L + 0.08, v, 5.5, 3.2, 1.8, cristal, 1, 0); }

  // ---- rótulos ----
  const bolsa = (g, x, y) => {
    ['#e0568c', '#f0902f', '#5aa53c', '#5b2d8e'].forEach((c, i) => { g.fillStyle = c; g.beginPath(); g.moveTo(x, y + 4); g.arc(x, y + 4, 52, Math.PI * (0.05 + i * 0.22), Math.PI * (0.27 + i * 0.22)); g.fill(); });
    g.fillStyle = '#4a8be0'; g.fillRect(x - 30, y - 42, 60, 46); g.strokeStyle = '#2f63b0'; g.lineWidth = 7; g.beginPath(); g.arc(x, y - 42, 16, Math.PI, 0); g.stroke();
  };
  const cartelCC = mat(lienzo(1024, 220, g => {
    g.fillStyle = '#f4f1f6'; g.fillRect(0, 0, 1024, 220); bolsa(g, 90, 112); bolsa(g, 934, 112);
    g.textAlign = 'center'; g.fillStyle = '#20295c'; g.font = '800 64px system-ui,sans-serif'; g.fillText('CENTRO COMERCIAL', 512, 88);
    g.fillStyle = '#6a2c8c'; g.font = 'italic 700 92px "Comic Sans MS","Segoe Script",cursive'; g.fillText('La Pocheca', 512, 184);
  }));
  panel(42, -A - 0.14, 5.1, 9, 1.95, cartelCC, 0, -1); panel(L + 0.14, 0, 6.6, 9, 1.95, cartelCC, 1, 0);
  // verja granate de la entrada
  const verja = mat(lienzo(256, 64, g => { g.fillStyle = '#7c2b2a'; for (let x = 0; x < 256; x += 17) g.fillRect(x, 0, 5, 64); g.fillRect(0, 0, 256, 6); g.fillRect(0, 56, 256, 8); }), { transparent: true, alphaTest: 0.5 });
  panel(42, -A, TECHO - 0.45, T1 - T0, 0.9, verja, 0, -1); panel(L, 0, TECHO - 0.45, P2 * 2, 0.9, verja, 1, 0);
  for (const u of [T0, T1]) pared(u, -A - 0.05, u + 0.18, -A - 0.05, 0, TECHO, GRANATE);
  for (const v of [-P2, P2 - 0.18]) pared(L + 0.05, v, L + 0.05, v + 0.18, 0, TECHO, GRANATE);
  // ---- Mi Pequeño Rincón: con su nombre y su logo ----
  const logo = new Image(), conLogo = [];
  const lienzoMPR = (w, h, f) => { const m = mat(lienzo(w, h, g => f(g, null))); conLogo.push(() => { f(m.map.image.getContext('2d'), logo); m.map.needsUpdate = true; }); return m; };
  logo.onload = () => conLogo.forEach(f => f());
  logo.src = 'logo-mpr.jpg';
  const poner = (g, img, x, y, alto) => { if (img) g.drawImage(img, x, y, alto * img.width / img.height, alto); };
  // cartel de fuera, a la izquierda de la entrada
  panel(27, -A - 0.14, 3.75, 4.8, 2.1, lienzoMPR(512, 224, (g, img) => {
    g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 224); g.strokeStyle = '#222'; g.lineWidth = 6; g.strokeRect(3, 3, 506, 218);
    poner(g, img, 14, 10, 204);
    g.fillStyle = '#1d1d1d'; g.textAlign = 'center'; g.font = '700 44px Georgia,serif'; g.fillText('Mi Pequeño', 345, 86); g.fillText('Rincón', 345, 136);
    g.fillStyle = '#4c5a2c'; g.font = '600 27px system-ui,sans-serif'; g.fillText('Sala de eventos', 345, 184);
  }), 0, -1);
  const tiendaMPR = lienzoMPR(512, 384, (g, img) => {
    g.fillStyle = '#f4f1ea'; g.fillRect(0, 0, 512, 384); g.fillStyle = '#4c5a2c'; g.fillRect(0, 0, 512, 82);
    g.fillStyle = '#fff'; g.textAlign = 'center'; g.font = '700 44px Georgia,serif'; g.fillText('Mi Pequeño Rincón', 256, 56);
    g.fillStyle = '#fff'; g.fillRect(34, 98, 276, 268); g.strokeStyle = '#1d1d1d'; g.lineWidth = 5; g.strokeRect(34, 98, 276, 268);
    poner(g, img, 76, 104, 256);
    g.fillStyle = '#3a3f42'; g.fillRect(346, 94, 154, 290); g.fillStyle = '#d8e6ec'; g.fillRect(358, 106, 130, 272); g.fillStyle = '#c9a227'; g.fillRect(372, 236, 14, 40);
  });

  // panadería, con su pérgola blanca
  panel(69, -A - 0.14, 6.9, 8.5, 1.5, mat(lienzo(768, 136, g => {
    g.fillStyle = '#e9dfc4'; g.fillRect(0, 0, 768, 136); g.fillStyle = '#4a3a22'; g.textAlign = 'center';
    g.font = '800 58px Georgia,serif'; g.fillText('HIRNO DE PON', 384, 66); g.font = '700 34px Georgia,serif'; g.fillText('PASTELERÍA · CAFETERÍA', 384, 116);
  })), 0, -1);
  for (let u = 58; u <= 82; u += 1) losa(u, -A - 3.6, u + 0.35, -A, 3.9, 0xe9e9e4);
  for (let u = 58; u <= 82; u += 8) pared(u, -A - 3.5, u + 0.14, -A - 3.5, 0, 3.9, 0xcfd2d0);
  for (let u = 61; u <= 79; u += 6) panel(u, -A - 0.1, 1.5, 3, 2.6, cristal, 0, -1);
  // tapia ocre que da a la travesía
  for (const [v0, v1] of [[-A - 1, -P2 - 0.4], [P2 + 0.4, A + 1]]) { pared(L + 2.6, v0, L + 2.6, v1, 0, 1.7, 0xd9b48c, 'revoco'); pared(L + 2.6, v0, L + 2.6, v1, 1.7, 1.85, 0x9a4a30); meter({ r: [P(L + 2.6, v0), P(L + 2.6, v1)], x0: Math.min(P(L + 2.6, v0)[0], P(L + 2.6, v1)[0]), x1: Math.max(P(L + 2.6, v0)[0], P(L + 2.6, v1)[0]), z0: Math.min(P(L + 2.6, v0)[1], P(L + 2.6, v1)[1]), z1: Math.max(P(L + 2.6, v0)[1], P(L + 2.6, v1)[1]) }); }

  // ---- dentro: suelo de granito, techo con focos, pilares y escaparates ----
  const granito = lienzo(256, 256, g => { g.fillStyle = '#b9bcbd'; g.fillRect(0, 0, 256, 256); for (let i = 0; i < 2600; i++) { g.fillStyle = ['#8d9294', '#d8dadb', '#a3a6a8', '#c9cbcc'][i % 4]; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2); } g.strokeStyle = '#8f9496'; g.lineWidth = 2; for (let x = 0; x <= 256; x += 128) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.moveTo(0, x); g.lineTo(256, x); g.stroke(); } });
  const placas = lienzo(256, 256, g => { g.fillStyle = '#e4e4e1'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#4c4f52'; g.lineWidth = 5; for (let x = 0; x <= 256; x += 64) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 256); g.moveTo(0, x); g.lineTo(256, x); g.stroke(); } g.fillStyle = '#fffdf2'; g.shadowColor = '#fff'; g.shadowBlur = 14; g.beginPath(); g.arc(160, 96, 20, 0, 7); g.fill(); });
  const plano = (u0, v0, u1, v1, y, t) => {
    const g = new THREE.BufferGeometry(), pos = [], uv = [];
    for (const [u, v] of [[u0, v0], [u1, v0], [u1, v1], [u0, v0], [u1, v1], [u0, v1]]) { const [x, z] = P(u, v); pos.push(x, y, z); uv.push(u / 2.4, v / 2.4); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    scene.add(new THREE.Mesh(g, mat(repetir(t, 1, 1))));
  };
  plano(5, -P2, L, P2, 0.08, granito); plano(T0, -A, T1, -P2, 0.081, granito);
  plano(5, -P2, L, P2, TECHO, placas); plano(T0, -A, T1, -P2, TECHO, placas);
  const ladrilloInt = lienzo(64, 256, g => { g.fillStyle = '#c9b7a8'; g.fillRect(0, 0, 64, 256); for (let y = 0; y < 256; y += 12) for (let x = -32; x < 64; x += 32) { g.fillStyle = ['#8d3b2e', '#a04634', '#7f342a'][(x + y) % 3 < 0 ? 0 : (x + y) % 3]; g.fillRect(x + ((y / 12) % 2) * 16 + 1, y + 1, 29, 10); } });
  const pilar = mat(ladrilloInt);
  const escaparate = (nombre, fondo, letra, clase) => mat(lienzo(512, 384, g => {
    g.fillStyle = '#ddd9d2'; g.fillRect(0, 0, 512, 384); g.fillStyle = fondo; g.fillRect(0, 0, 512, 82);
    g.fillStyle = letra; g.textAlign = 'center'; let s = 46; do { g.font = `800 ${s}px system-ui,sans-serif`; s -= 2; } while (g.measureText(nombre).width > 490); g.fillText(nombre, 256, 56);
    if (clase === 'cerrado') { g.fillStyle = '#9ba0a3'; g.fillRect(12, 92, 488, 280); g.fillStyle = '#7d8285'; for (let y = 92; y < 372; y += 16) g.fillRect(12, y, 488, 4); return; }
    g.fillStyle = '#cfe2ea'; g.fillRect(12, 94, 320, 222); g.fillStyle = '#5b6468'; g.fillRect(346, 94, 154, 290); g.fillStyle = '#bcd3dd'; g.fillRect(358, 106, 130, 272);
    g.fillStyle = '#8b8f92'; g.fillRect(0, 320, 340, 64);
    const cosas = { carne: ['#b8372f', '#e07a55', '#f0c23a', '#5f9a3a'], fruta: ['#f0c23a', '#e05a2f', '#5f9a3a', '#c0392b'], globos: ['#e0568c', '#4a8be0', '#f0c23a', '#7ac04a'], hierro: ['#55606a', '#c0392b', '#e0a100', '#2f63b0'], pizza: ['#e0a14a'] }[clase] || ['#888888'];
    if (clase === 'pizza') for (let i = 0; i < 3; i++) { const x = 70 + i * 100; g.fillStyle = '#e0a14a'; g.beginPath(); g.arc(x, 210, 44, 0, 7); g.fill(); g.fillStyle = '#f2d06b'; g.beginPath(); g.arc(x, 210, 34, 0, 7); g.fill(); g.fillStyle = '#b8372f'; for (let k = 0; k < 6; k++) { g.beginPath(); g.arc(x + Math.cos(k) * 20, 210 + Math.sin(k) * 20, 7, 0, 7); g.fill(); } }
    else for (let i = 0; i < 24; i++) { g.fillStyle = cosas[i % cosas.length]; const x = 34 + (i % 8) * 37, y = 150 + (i / 8 | 0) * 62; if (clase === 'globos') { g.beginPath(); g.ellipse(x, y, 15, 19, 0, 0, 7); g.fill(); g.fillRect(x - 1, y + 18, 2, 26); } else g.fillRect(x - 13, y, 27, 34); g.fillStyle = '#7a6a55'; if (clase !== 'globos') g.fillRect(20, y + 34, 304, 5); }
  }));
  const persiana = escaparate('SE ALQUILA', '#8a8f92', '#ffffff', 'cerrado');
  const NW = [escaparate('CARNICERÍA ALI BOBA', '#f0d23a', '#8a1f1f', 'carne'), escaparate('PRODUCTOS LATINOS', '#3f7a3a', '#ffffff', 'fruta'), tiendaMPR];
  const SE = [escaparate('GOANCARLA PIZZAS', '#2f6b4f', '#ffffff', 'pizza'), escaparate('FARRATERÍA · BAZAR', '#f4f4f0', '#1d3a6b', 'hierro')];
  for (let k = 0, u = 8; u + 6 <= L; k++, u += 6.6) {
    const c = u + 3;
    if (c + 3 < T0 || c - 3 > T1) panel(c, -P2 + 0.04, 1.75, 5.9, 3.45, NW[[12, 10, 8].indexOf(k)] || persiana, 0, 1);
    panel(c, P2 - 0.04, 1.75, 5.9, 3.45, SE[[9, 6].indexOf(k)] || persiana, 0, -1);
  }
  for (let u = 8 - 0.3; u < L; u += 6.6) for (const s of [-1, 1]) {
    if (s < 0 && u > T0 - 0.5 && u < T1 + 0.5) continue;
    panel(u, s * (P2 - 0.12), TECHO / 2, 0.55, TECHO, pilar, 0, -s);
  }
  for (const u of [T0 + 0.03, T1 - 0.03]) panel(u, -(A + P2) / 2, TECHO / 2, A - P2, TECHO, mat(repetir(ladrilloInt.clone(), 16, 1)), u < 42 ? 1 : -1, 0).material.map.needsUpdate = true;
  panel(5.05, 0, 1.75, P2 * 2, 3.5, escaparate('SÚPER CHAZOS', '#f4f4f0', '#1f4f86', 'fruta'), 1, 0);

  return {
    dentro(x, z) { const [u, v] = LOC(x, z); return (u > 5 && u < L && Math.abs(v) < P2) || (u > T0 && u < T1 && v <= -P2 + 0.01 && v > -A); },
    // cámara bajo el techo y sin salirse del pasillo
    camara(x, z, rumbo) {
      let [u, v] = LOC(x - Math.sin(rumbo) * 4.5, z - Math.cos(rumbo) * 4.5);
      const pv = LOC(x, z)[1];
      if (pv < -P2) { u = Math.max(T0 + 0.6, Math.min(T1 - 0.6, u)); v = Math.max(-A - 1, Math.min(0, v)); }
      else { u = Math.max(5.6, Math.min(L + 1, u)); v = Math.max(-P2 + 0.5, Math.min(P2 - 0.5, v)); }
      return P(u, v);
    },
    gente: [[20, 1.2], [33, -1.4], [55, 0.8]].map(([u, v]) => P(u, v)),
    entrada: P(42, -A - 6)
  };
}

// valla de simple torsión con postes, puerta entre pilares de ladrillo, bancos y juegos
function crearParques({ scene, quad, trozo, meter, pieza, zonas, cercaCalle }) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'); g.strokeStyle = '#8f9a96'; g.lineWidth = 3;
  for (let i = -64; i <= 128; i += 21.33) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke(); }
  const tex = new THREE.CanvasTexture(cv); tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  const malla = new THREE.MeshBasicMaterial({ map: tex, transparent: true, alphaTest: 0.25, side: THREE.DoubleSide, color: 0x9aa6a0 });
  const pos = [], uv = [];
  const tramo = (a, b) => meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
  const vert = (a, b, y0, y1, color, m) => quad(trozo(a[0], a[1]), [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color, m);
  for (const { r, juegos } of zonas) {
    let puertaEn = 0, largo = 0;
    r.forEach((p, i) => { const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L > largo) { largo = L; puertaEn = i; } });
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length], L = Math.hypot(q[0] - p[0], q[1] - p[1]);
      if (L < 1) return;
      const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, en = u => [p[0] + ux * u, p[1] + uz * u];
      const puerta = i === puertaEn && L > 8;
      for (const [u0, u1] of puerta ? [[0, L / 2 - 2], [L / 2 + 2, L]] : [[0, L]]) for (let u = u0; u < u1 - 0.05; u += 2.6) {
        const fin = Math.min(u + 2.6, u1), a = en(u), b = en(fin), m = en((u + fin) / 2);
        if (cercaCalle(m[0], m[1], -0.4)) continue;
        for (const [x, y, z] of [[a[0], 0, a[1]], [b[0], 0, b[1]], [b[0], 1.9, b[1]], [a[0], 0, a[1]], [b[0], 1.9, b[1]], [a[0], 1.9, a[1]]]) pos.push(x, y, z);
        const s = u * 2.2, f = fin * 2.2; uv.push(s, 0, f, 0, f, 4, s, 0, f, 4, s, 4);
        vert(a, en(u + 0.07), 0, 2, 0x6f7a76); vert(a, b, 1.88, 1.93, 0x6f7a76);
        tramo(a, b);
      }
      if (puerta && !cercaCalle(...en(L / 2), -0.4)) {
        for (const s of [-1, 1]) {
          const c = en(L / 2 + s * 1.35), m = new THREE.Mesh(new THREE.BoxGeometry(1.3, 2.2, 0.45), new THREE.MeshLambertMaterial({ color: 0xb4603f }));
          m.position.set(c[0], 1.1, c[1]); m.rotation.y = -Math.atan2(uz, ux); m.castShadow = true; scene.add(m);
          tramo(en(L / 2 + s * 0.7), en(L / 2 + s * 2));
        }
        // la hoja de la puerta, abierta
        const b = en(L / 2 - 0.65), dentro = [b[0] - uz * 1.2, b[1] + ux * 1.2];
        for (let k = 0; k <= 8; k++) { const x = b[0] + (dentro[0] - b[0]) * k / 8, z = b[1] + (dentro[1] - b[1]) * k / 8; vert([x, z], [x + 0.04, z + 0.04], 0.1, 1.9, 0x5a3324); }
        for (const y of [0.1, 1.85]) vert(b, dentro, y, y + 0.08, 0x5a3324);
      }
    });
    if (!juegos) continue;
    const cx = r.reduce((s, p) => s + p[0], 0) / r.length, cz = r.reduce((s, p) => s + p[1], 0) / r.length;
    const caja = (w, h, d, color, x, y, z, rx = 0) => { const m = pieza(new THREE.BoxGeometry(w, h, d), color, cx + x, y, cz + z); m.rotation.x = rx; return m; };
    // tobogán
    caja(0.9, 0.12, 2.9, 0xc0392b, -4, 0.95, 1.2, 0.58); caja(1, 0.12, 1, 0x1f5fa8, -4, 1.75, -0.6); for (const dx of [-0.45, 0.45]) for (const dz of [-1.05, -0.15]) caja(0.09, 2.5, 0.09, 0x1f5fa8, -4 + dx, 1.25, dz);
    caja(1.2, 0.1, 1.2, 0xc0392b, -4, 2.55, -0.6);
    // columpio
    for (const dx of [-1.6, 1.6]) for (const s of [-1, 1]) caja(0.1, 2.6, 0.1, 0x2f8f5b, 3.5 + dx, 1.2, -2 + s * 0.5, -s * 0.38);
    caja(3.4, 0.1, 0.1, 0x2f8f5b, 3.5, 2.45, -2);
    for (const dx of [-0.7, 0.7]) { caja(0.5, 0.06, 0.24, 0xe0a100, 3.5 + dx, 0.6, -2); for (const s of [-0.22, 0.22]) caja(0.03, 1.85, 0.03, 0x444444, 3.5 + dx + s, 1.52, -2); }
    for (const dz of [3.5, -5]) { caja(1.9, 0.09, 0.45, 0x5a3324, 1, 0.48, dz); caja(1.9, 0.5, 0.08, 0x5a3324, 1, 0.82, dz + 0.22); for (const dx of [-0.8, 0.8]) caja(0.1, 0.48, 0.4, 0x3a2a20, 1 + dx, 0.24, dz); }
    caja(0.34, 0.55, 0.34, 0x8a4a30, 4.5, 0.75, 3); caja(0.36, 0.12, 0.36, 0x222222, 4.5, 1.08, 3);
    // árboles de invierno
    for (const [dx, dz] of [[-6, -5], [6, 4], [-2, 6], [7, -4]]) {
      const x = cx + dx, z = cz + dz;
      pieza(new THREE.CylinderGeometry(0.12, 0.2, 2.6, 6), 0x5c4636, x, 1.3, z);
      for (let k = 0; k < 9; k++) { const a = k * 2.4, m = pieza(new THREE.CylinderGeometry(0.02, 0.07, 1.8 - (k % 3) * 0.3, 4), 0x5c4636, x + Math.cos(a) * 0.45, 2.9 + (k % 3) * 0.4, z + Math.sin(a) * 0.45); m.rotation.set(Math.sin(a) * 0.7, 0, -Math.cos(a) * 0.7); }
    }
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  const m = new THREE.Mesh(geo, malla); m.frustumCulled = false; scene.add(m);
}
