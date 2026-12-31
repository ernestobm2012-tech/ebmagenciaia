'use strict';
// Colegio Santa María Magdalena y pabellón municipal, a partir de fotos.
// Marco local: u = metros al oeste del eje de la calle Valladolid, v = metros al sur del cruce con Palencia.
function crearColegio({ scene, quad, trozo, meter, edificios, pieza }) {
  const O = [-141, 450], DV = [-0.0676, 0.9977], DU = [-0.9977, -0.0676];
  const P = (u, v) => [O[0] + DU[0] * u + DV[0] * v, O[1] + DU[1] * u + DV[1] * v];
  const giro = Math.atan2(-DU[0], -DU[1]); // mirando a la calle
  const dentroParcela = (x, z) => { const u = (x - O[0]) * DU[0] + (z - O[1]) * DU[1], v = (x - O[0]) * DV[0] + (z - O[1]) * DV[1]; return u > 7 && u < 58 && v > -58 && v < 106; };
  const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; };
  const mat = (map, extra) => new THREE.MeshBasicMaterial(Object.assign({ map, side: THREE.DoubleSide }, extra));
  const poli = (p, color, m) => quad(trozo(p[0][0], p[0][2]), ...p, color, m);
  const pared = (u0, v0, u1, v1, y0, y1, color, m) => { const a = P(u0, v0), b = P(u1, v1); poli([[a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]]], color, m); };
  const losa = (u0, v0, u1, v1, y, color, m) => poli([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)].map(p => [p[0], y, p[1]]), color, m);
  const choque = (r, h) => { const xs = r.map(p => p[0]), zs = r.map(p => p[1]); const e = { tipo: 5, r, h, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs), cx: (xs[0] + xs[1]) / 2, cz: (zs[0] + zs[1]) / 2 }; if (h) edificios.push(e); meter(e); };
  const caja = (u0, v0, u1, v1, y0, y1, color, m, techo = 0xb9bcbf) => {
    for (const [a, b, c, d] of [[u0, v0, u1, v0], [u1, v0, u1, v1], [u1, v1, u0, v1], [u0, v1, u0, v0]]) {
      const n = Math.ceil(Math.hypot(c - a, d - b) / 12);
      for (let i = 0; i < n; i++) pared(a + (c - a) * i / n, b + (d - b) * i / n, a + (c - a) * (i + 1) / n, b + (d - b) * (i + 1) / n, y0, y1, color, m);
    }
    if (techo) losa(u0, v0, u1, v1, y1, techo);
  };
  const solido = (u0, v0, u1, v1, h) => choque([P(u0, v0), P(u1, v0), P(u1, v1), P(u0, v1)], h);
  // panel en la cara que da a la calle (u constante)
  const panel = (u, v, y, w, h, m) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m), [x, z] = P(u, v); o.position.set(x, y, z); o.rotation.y = giro; scene.add(o); return o; };

  const CLARO = 0xffd9bd, BLANCO = 0xf4f4f1, VERDE = 0x7fa04a, GRIS = 0x4a4f4a;
  // ---- suelo del patio y pista azul ----
  losa(8, -9, 58, 104, 0.03, 0xc9c4bb, 'acera');
  losa(30, 3, 57, 44, 0.06, 0x3552a8);
  const raya = (u0, v0, u1, v1) => losa(u0, v0, u1, v1, 0.08, 0xffffff);
  raya(32, 5, 55, 5.2); raya(32, 41.8, 55, 42); raya(32, 5, 32.2, 42); raya(54.8, 5, 55, 42); raya(32, 23.4, 55, 23.6);
  const aro = (u, v, r, a0, a1) => { for (let i = 0; i < 16; i++) { const a = a0 + (a1 - a0) * i / 16, b = a0 + (a1 - a0) * (i + 1) / 16; raya2([u + Math.cos(a) * r, v + Math.sin(a) * r], [u + Math.cos(b) * r, v + Math.sin(b) * r]); } };
  function raya2(a, b) { const p = [P(a[0], a[1]), P(b[0], b[1]), P(b[0], b[1] + 0.2), P(a[0], a[1] + 0.2)].map(q => [q[0], 0.09, q[1]]); poli(p, 0xffffff); }
  aro(43.5, 23.5, 3, 0, Math.PI * 2); aro(43.5, 5, 6, 0, Math.PI); aro(43.5, 41.8, 6, Math.PI, Math.PI * 2);
  for (const v of [5, 42]) { // porterías
    for (const u of [42, 45]) { pared(u, v, u + 0.12, v, 0, 2, 0xd23c2f); solido(u, v - 0.1, u + 0.12, v + 0.1, 0); }
    pared(42, v, 45.12, v, 1.9, 2.05, 0xd23c2f);
  }

  // ---- edificio: ladrillo claro abajo, blanco arriba ----
  caja(11, 9, 28, 50, 0, 4.3, CLARO, 'ladrillo');
  caja(15, 12, 27.9, 50, 4.3, 8.4, BLANCO, 'revoco');
  caja(17, 16, 25, 26, 8.4, 10.2, BLANCO, 'revoco');
  caja(11, 50, 55, 100, 0, 4.3, CLARO, 'ladrillo', 0x9fa3a6);
  caja(16, 56, 50, 94, 4.3, 7.6, BLANCO, 'revoco');
  solido(11, 9, 28, 50, 4.3); solido(11, 50, 55, 100, 4.3);
  const lamas = mat(lienzo(256, 96, g => { g.fillStyle = '#565d5b'; g.fillRect(0, 0, 256, 96); g.fillStyle = '#8b928f'; for (let y = 6; y < 96; y += 11) g.fillRect(4, y, 248, 4); g.fillStyle = '#3b403e'; for (let x = 0; x < 256; x += 64) g.fillRect(x, 0, 4, 96); }));
  const toldo = new THREE.MeshLambertMaterial({ color: 0x23479c });
  for (let v = 16; v < 48; v += 6.4) {
    panel(14.9, v, 6.1, 5, 1.6, lamas);
    const [x, z] = P(14.5, v), t = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.14, 1), toldo);
    t.position.set(x, 7.05, z); t.rotation.order = 'YXZ'; t.rotation.y = giro; t.rotation.x = 0.35; scene.add(t);
  }
  for (const v of [14, 20, 44, 55, 63, 71, 79, 87, 95]) panel(10.9, v, 2, 4.4, 1.7, lamas);
  // entrada y rótulo
  panel(10.92, 32, 1.45, 7, 2.9, mat(lienzo(256, 104, g => { g.fillStyle = '#8a4b30'; g.fillRect(0, 0, 256, 104); g.fillStyle = '#23282b'; g.fillRect(22, 14, 212, 90); g.fillStyle = '#56707d'; for (let x = 32; x < 224; x += 40) g.fillRect(x, 26, 30, 78); })));
  panel(10.86, 32, 3.55, 13, 0.85, mat(lienzo(1024, 68, g => { g.font = '700 46px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillStyle = '#6b3a22'; g.fillText('COLEGIO SANTA MARÍA MAGDALENA', 512, 36); }), { transparent: true }));
  // banderas
  for (const [i, c] of [['#1c3f94', '#f4c20d'], ['#c8102e', '#f4c20d'], ['#b3122f', '#ffffff']].entries()) {
    const v = 39 + i * 1.3, [x, z] = P(9.6, v);
    pieza(new THREE.CylinderGeometry(0.05, 0.06, 6.4, 6), 0xd6d8da, x, 3.2, z);
    panel(9.6, v + 0.45, 5.9, 0.9, 0.62, mat(lienzo(90, 62, g => { g.fillStyle = c[0]; g.fillRect(0, 0, 90, 62); g.fillStyle = c[1]; g.fillRect(i === 2 ? 45 : 0, i === 1 ? 16 : i ? 0 : 25, i === 0 ? 0 : 90, i === 1 ? 30 : 62); if (!i) { g.beginPath(); g.arc(45, 31, 14, 0, 7); g.lineWidth = 6; g.setLineDash([6, 5]); g.strokeStyle = c[1]; g.stroke(); } })));
  }

  // ---- valla: zócalo verde y barrotes, con dos puertas ----
  const barrotes = lienzo(128, 64, g => { g.fillStyle = '#3f4540'; for (let x = 0; x < 128; x += 16) g.fillRect(x, 0, 7, 64); g.fillRect(0, 4, 128, 3); });
  const verja = (u0, v0, u1, v1) => {
    const L = Math.hypot(u1 - u0, v1 - v0), n = Math.max(1, Math.ceil(L / 4));
    for (let i = 0; i < n; i++) {
      const au = u0 + (u1 - u0) * i / n, av = v0 + (v1 - v0) * i / n, bu = u0 + (u1 - u0) * (i + 1) / n, bv = v0 + (v1 - v0) * (i + 1) / n;
      pared(au, av, bu, bv, 0, 0.7, VERDE);
      const a = P(au, av), b = P(bu, bv), l = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const t = barrotes.clone(); t.needsUpdate = true; t.wrapS = THREE.RepeatWrapping; t.repeat.set(l / 1.6, 1);
      const o = new THREE.Mesh(new THREE.PlaneGeometry(l, 1.8), mat(t, { transparent: true, alphaTest: 0.4 }));
      o.position.set((a[0] + b[0]) / 2, 1.6, (a[1] + b[1]) / 2); o.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); scene.add(o);
      choque([a, b], 0);
    }
  };
  verja(8, -9, 8, -5); verja(8, 0, 8, 29); verja(8, 35, 8, 106);
  verja(8, -9, 58, -9); verja(58, -9, 58, 92); verja(58, 92, 46, 106); verja(46, 106, 8, 106);
  for (const v of [-5, 0, 29, 35]) { const [x, z] = P(8, v); pieza(new THREE.BoxGeometry(0.3, 2.6, 0.3), GRIS, x, 1.3, z); }
  // bancos y el corazón para tapones
  for (const v of [46, 54, 62]) { const [x, z] = P(7.4, v), b = pieza(new THREE.BoxGeometry(1.8, 0.12, 0.5), 0x8a5a32, x, 0.5, z), r = pieza(new THREE.BoxGeometry(1.8, 0.4, 0.08), 0x8a5a32, x, 0.82, z); b.rotation.y = r.rotation.y = giro; }
  panel(7.7, 38, 0.75, 1.2, 1.2, mat(lienzo(128, 128, g => { g.fillStyle = '#6d2a86'; g.beginPath(); g.moveTo(64, 122); g.bezierCurveTo(-30, 55, 20, -15, 64, 35); g.bezierCurveTo(108, -15, 158, 55, 64, 122); g.fill(); }), { transparent: true }));

  // ---- pabellón municipal ----
  caja(11, -55, 37, -14, 0, 8, BLANCO, 'revoco', 0);
  caja(11, -55, 37, -14, 8, 10, 0x9cc0d6, 'cristal', 0);
  caja(10.8, -55.2, 37.2, -13.8, 10, 10.8, BLANCO, 'revoco', 0xd9dcde);
  for (let v = -55; v <= -14; v += 2.93) { pared(10.95, v, 10.95, v + 0.14, 8, 10, BLANCO); pared(37.05, v, 37.05, v + 0.14, 8, 10, BLANCO); }
  solido(11, -55, 37, -14, 10.8);
  panel(10.9, -34, 1.3, 3.4, 2.6, mat(lienzo(128, 98, g => { g.fillStyle = '#3f4a52'; g.fillRect(0, 0, 128, 98); g.fillStyle = '#7b97a8'; g.fillRect(8, 8, 52, 90); g.fillRect(68, 8, 52, 90); })));
  panel(10.86, -34, 4.2, 12, 1.5, mat(lienzo(1024, 128, g => { g.fillStyle = '#23479c'; g.fillRect(0, 0, 1024, 128); g.fillStyle = '#fff'; g.font = '800 62px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('PABELLÓN MUNICIPAL', 512, 68); })));

  return { dentroParcela, entradas: [['Colegio Santa María Magdalena', P(7, 32)], ['Pabellón Municipal', P(7, -34)]] };
}
