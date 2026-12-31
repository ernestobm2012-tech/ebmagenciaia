'use strict';
// La Casa de la Cultura (con la biblioteca), dibujada a partir de cómo es por fuera.
const CULTURA = (() => {
  const CREMA = 0xf1cfa8, OCRE = 0xe6b35c, FRANJA = 0xb8473c, BLANCO = 0xf2efe8, HIERRO = 0x2b2e33;
  const centro = r => [r.reduce((s, p) => s + p[0], 0) / r.length, r.reduce((s, p) => s + p[1], 0) / r.length];
  const dentro = (r, x, z) => {
    let d = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, az] = r[i], [bx, bz] = r[j];
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d;
    }
    return d;
  };
  let larga = null, sala = null, torre = null, redonda = null;

  // los cuatro cuerpos del Catastro se dibujan aquí (siguen chocando como edificios)
  function preparar(edificios) {
    const en = (x, z) => edificios.find(e => dentro(e.r, x, z));
    larga = en(238, 92); sala = en(245, 76); torre = en(246, 89); redonda = en(244.2, 85.5);
    for (const e of [larga, sala, torre, redonda]) if (e) e.tipo = 5;
    if (larga) larga.h = 6.4; if (sala) sala.h = 7; if (torre) torre.h = 8.4; if (redonda) redonda.h = 8;
  }

  const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; };

  function crear({ scene, quad, trozo, meter, pieza }) {
    if (!larga) return;
    const muro = (a, b, y0, y1, color) => quad(trozo(a[0], a[1]), [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color);
    const tapia = (a, b) => meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
    const cuerpo = (e, blanco) => {
      e.r.forEach((p, i) => {
        const q = e.r[(i + 1) % e.r.length];
        if (blanco) muro(p, q, 0, e.h, BLANCO);
        else { muro(p, q, 0, 2.8, OCRE); muro(p, q, 2.8, 3.1, FRANJA); muro(p, q, 3.1, e.h, CREMA); muro(p, q, e.h, e.h + 0.18, 0xcdb294); }
      });
      const v = e.r.map(p => new THREE.Vector2(p[0], p[1]));
      for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
        const [a, b, c] = f.map(i => [e.r[i][0], e.h, e.r[i][1]]); quad(trozo(a[0], a[2]), a, b, c, c, 0x8d8a85);
      }
    };
    cuerpo(larga); if (sala) cuerpo(sala); if (torre) cuerpo(torre, true);

    // un cartel o ventana pegado a la pared a-b del edificio e, a "d" metros de a
    const pegar = (e, a, b, d, y, w, h, map) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      let nx = uz, nz = -ux;
      if (dentro(e.r, a[0] + ux * L / 2 + nx * 0.3, a[1] + uz * L / 2 + nz * 0.3)) { nx = -nx; nz = -nz; }
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map, transparent: true, alphaTest: 0.3, side: THREE.DoubleSide }));
      m.position.set(a[0] + ux * d + nx * 0.09, y, a[1] + uz * d + nz * 0.09); m.rotation.y = Math.atan2(nx, nz); scene.add(m);
    };
    const ojo = lienzo(256, 256, g => {
      g.save(); g.beginPath(); g.arc(128, 128, 122, 0, 7); g.clip();
      g.fillStyle = '#8fa6b4'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(40, 0, 46, 256);
      g.fillStyle = '#b8473c'; g.fillRect(150, 60, 26, 74);
      g.strokeStyle = '#e4e6e6'; g.lineWidth = 7; for (let k = 34; k < 256; k += 38) { g.beginPath(); g.moveTo(k, 0); g.lineTo(k, 256); g.moveTo(0, k); g.lineTo(256, k); g.stroke(); }
      g.restore(); g.strokeStyle = '#5d6368'; g.lineWidth = 9; g.beginPath(); g.arc(128, 128, 122, 0, 7); g.stroke();
    });
    const ventanuco = lienzo(64, 64, g => { g.fillStyle = '#efe6d8'; g.fillRect(0, 0, 64, 64); g.fillStyle = '#3f525e'; g.fillRect(9, 9, 46, 46); });
    const letras = lienzo(1024, 128, g => { g.fillStyle = '#2b2b2b'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 78px Georgia,serif'; g.fillText('CASA DE LA CULTURA', 512, 68, 1000); });
    // la fachada larga (a la calle San Sebastián) y la esquina
    const A = [227.5, 89], B = [246.1, 102.1], C = [249.5, 96.8];
    pegar(larga, A, B, 19.2, 3.5, 4.6, 4.6, ojo);
    pegar(larga, B, C, 3.1, 3.5, 4.4, 4.4, ojo);
    pegar(larga, A, B, 9.6, 3.9, 9.4, 1.18, letras);
    for (let d = 2.2; d < 9; d += 1.35) pegar(larga, A, B, d, 5.1, 0.6, 0.6, ventanuco);
    // la torre acristalada de la entrada
    const vidrio = lienzo(256, 384, g => {
      g.fillStyle = '#f2efe8'; g.fillRect(0, 0, 256, 384);
      for (let f = 0; f < 5; f++) for (let c = 0; c < 3; c++) { g.fillStyle = '#7f98a8'; g.fillRect(14 + c * 80, 14 + f * 70, 68, 56); }
      g.fillStyle = '#c23b34'; for (let f = 1; f < 4; f++) g.fillRect(174, 14 + f * 70, 40, 56);
      g.fillStyle = '#35434d'; g.fillRect(70, 300, 90, 84);
    });
    if (torre) pegar(torre, [246.6, 92], [246.9, 87.8], 2.1, 4.1, 4, 8, vidrio);
    // la torre redonda
    const cil = pieza(new THREE.CylinderGeometry(1.25, 1.25, 9.4, 16), BLANCO, 251, 4.7, 90.6);
    cil.castShadow = true; tapia([249.8, 89.4], [252.2, 91.8]); tapia([249.8, 91.8], [252.2, 89.4]);
    pieza(new THREE.CylinderGeometry(1.4, 1.4, 0.2, 16), 0xd8d4cc, 251, 9.5, 90.6);

    // patio de baldosa roja, con verja sobre un zócalo y la puerta
    const patio = [[246.6, 92], [246.9, 87.8], [255.1, 88.1], [249.5, 96.8], [246.4, 94.6]];
    const v = patio.map(p => new THREE.Vector2(p[0], p[1]));
    for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
      const [a, b, c] = f.map(i => [patio[i][0], 0.07, patio[i][1]]); quad(trozo(a[0], a[2]), a, b, c, c, 0xa84e42);
    }
    const P = C, Q = [255.1, 88.1], L = Math.hypot(Q[0] - P[0], Q[1] - P[1]), ux = (Q[0] - P[0]) / L, uz = (Q[1] - P[1]) / L;
    const en = d => [P[0] + ux * d, P[1] + uz * d];
    for (const [d0, d1] of [[0, L / 2 - 1.1], [L / 2 + 1.1, L]]) {
      muro(en(d0), en(d1), 0, 0.8, OCRE); muro(en(d0), en(d1), 0.8, 0.9, 0xd8d0c0); tapia(en(d0), en(d1));
    }
    for (let d = 0; d <= L; d += 0.24) { const puerta = Math.abs(d - L / 2) < 1.1; muro(en(d), en(d + 0.05), puerta ? 0.1 : 0.9, 2.7, HIERRO); }
    for (const y of [1.1, 2.4]) muro(en(0), en(L), y, y + 0.07, HIERRO);
    tapia(en(L / 2 - 1.1), en(L / 2 + 1.1));
    // bolardos blancos y rojos en la acera
    let fx = uz, fz = -ux; if (dentro(patio, (P[0] + Q[0]) / 2 + fx * 0.3, (P[1] + Q[1]) / 2 + fz * 0.3)) { fx = -fx; fz = -fz; }
    for (let d = 0.8; d < L; d += 1.9) {
      const x = en(d)[0] + fx * 0.7, z = en(d)[1] + fz * 0.7;
      [0xc23b34, BLANCO, 0xc23b34].forEach((color, k) => pieza(new THREE.CylinderGeometry(0.06, 0.06, 0.3, 6), color, x, 0.15 + k * 0.3, z));
    }
    // pasarela negra con barandilla y la pérgola de vigas
    const U = [246.8, 92.6], W = [253.6, 90.4], M = Math.hypot(W[0] - U[0], W[1] - U[1]), vx = (W[0] - U[0]) / M, vz = (W[1] - U[1]) / M, giro = Math.atan2(-vz, vx);
    const barra = (dx, y, w, h, d) => { const m = pieza(new THREE.BoxGeometry(w, h, d), HIERRO, U[0] + vx * dx, y, U[1] + vz * dx); m.rotation.y = giro; };
    barra(M / 2, 4, M, 0.22, 1.1); barra(M / 2, 5, M, 0.07, 0.07);
    for (let d = 0; d <= M; d += 0.6) barra(d, 4.55, 0.05, 0.9, 0.05);
    for (let d = 0.4; d <= M; d += 1.1) { const m = pieza(new THREE.BoxGeometry(0.14, 0.14, 2.6), 0x5a463a, U[0] + vx * d, 6.3, U[1] + vz * d); m.rotation.y = giro; }
    barra(0.1, 3.2, 0.14, 6.4, 0.14); barra(M - 0.1, 3.2, 0.14, 6.4, 0.14); barra(M / 2, 6.2, M, 0.14, 0.14);
    // bandera en la entrada
    pieza(new THREE.CylinderGeometry(0.035, 0.035, 4.2, 6), 0x9aa0a6, 248.2, 2.1, 94.6);
    [[0xb8322a, 4], [0xe8b020, 3.7], [0xb8322a, 3.4]].forEach(([color, y]) => pieza(new THREE.BoxGeometry(0.8, y === 3.7 ? 0.32 : 0.26, 0.04), color, 248.62, y, 94.6));
  }

  return { preparar, crear };
})();
