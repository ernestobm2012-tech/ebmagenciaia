'use strict';
// El campo de fútbol de la calle Presa (verde, cerrado con muros y con la puerta en la calle) y, al lado, la piscina municipal.
const CAMPO = (() => {
  const C = [662.2, 298.7], U = [0.843, 0.538], V = [-0.538, 0.843];   // centro, largo del campo y hacia la calle
  const ML = 51, B0 = -23, B1 = 30, MEDIO = 3, E0 = -47.8, E1 = -45.8;        // medio largo, fondo, lado de la calle, centro del césped y la puerta
  const P = (a, b) => [C[0] + U[0] * a + V[0] * b, C[1] + U[1] * a + V[1] * b];
  const local = (x, z) => [(x - C[0]) * U[0] + (z - C[1]) * U[1], (x - C[0]) * V[0] + (z - C[1]) * V[1]];
  const dentro = (x, z) => { const [a, b] = local(x, z); return Math.abs(a) < ML + 1.5 && b > B0 - 1.5 && b < B1 + 1; };
  const centro = P(0, MEDIO);
  const PISCINA = [[566, 278], [597, 290], [618, 257], [590, 239]];

  function crear({ scene, quad, trozo, meter, pieza }) {
    const suma = (p, u, k) => [p[0] + u[0] * k, p[1] + u[1] * k];
    const dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; };
    const chapa = (a, b, c, d, y, color, mat) => quad(trozo(a[0], a[1]), [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], color, mat);
    const pared = (a, b, y0, y1, color, mat) => {
      const { L, u } = dir(a, b), n = Math.max(1, Math.ceil(L / 3));
      for (let k = 0; k < n; k++) { const p = suma(a, u, L * k / n), q = suma(a, u, L * (k + 1) / n); quad(trozo(p[0], p[1]), [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color, mat); }
    };
    const choca = (a, b) => { const { L, u } = dir(a, b), n = Math.ceil(L / 5);
      for (let k = 0; k < n; k++) { const p = suma(a, u, L * k / n), q = suma(a, u, L * (k + 1) / n); meter({ r: [p, q], x0: Math.min(p[0], q[0]), x1: Math.max(p[0], q[0]), z0: Math.min(p[1], q[1]), z1: Math.max(p[1], q[1]) }); } };
    // muro de bloques de hormigón, con su albardilla y las juntas de las placas
    const muro = (a, b, alto) => {
      pared(a, b, 0, alto, 0xded2c4, 'revoco'); pared(a, b, alto, alto + 0.14, 0x9d968a); choca(a, b);
      const { L, u } = dir(a, b);
      for (let d = 0; d <= L + 0.01; d += L / Math.max(1, Math.round(L / 3))) { const p = suma(a, u, d); pieza(new THREE.BoxGeometry(0.22, alto + 0.2, 0.22), 0xbd8a82, p[0], (alto + 0.2) / 2, p[1]); }
    };
    // rótulo pintado en el muro; "n" es hacia dónde mira
    const pintados = new Map();
    const rotulo = (medio, n, ancho, y0, y1, texto, fondo, tinta, pintar) => {
      const clave = [texto, fondo, tinta, Math.round(ancho / (y1 - y0))].join();
      let mat = pintados.get(clave);
      if (!mat) {
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = Math.round(1024 * (y1 - y0) / ancho);
      const g = cv.getContext('2d'); g.fillStyle = fondo; g.fillRect(0, 0, cv.width, cv.height);
      if (pintar) pintar(g, cv.width, cv.height); else {
      g.fillStyle = tinta; g.textAlign = 'center'; g.textBaseline = 'middle';
      let px = cv.height * 0.84; do g.font = `900 ${px -= 2}px system-ui, Arial`; while (g.measureText(texto).width > cv.width * 0.95);
      g.fillText(texto, cv.width / 2, cv.height / 2 + px * 0.04);
      }
      pintados.set(clave, mat = new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
      }
      const der = [n[1], -n[0]], N = Math.ceil(ancho / 3), pos = [], uv = [];
      for (let k = 0; k < N; k++) {
        const s = [k / N, (k + 1) / N], [p, q] = s.map(t => suma(suma(medio, der, (t - 0.5) * ancho), n, 0.14));
        pos.push(p[0], y0, p[1], q[0], y0, q[1], q[0], y1, q[1], p[0], y0, p[1], q[0], y1, q[1], p[0], y1, p[1]);
        uv.push(s[0], 0, s[1], 0, s[1], 1, s[0], 0, s[1], 1, s[0], 1);
      }
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); geo.computeVertexNormals();
      scene.add(new THREE.Mesh(geo, mat));
    };
    const linea = (a, b) => {
      const { L, u } = dir(a, b), w = [-u[1] * 0.09, u[0] * 0.09], n = Math.ceil(L / 3);
      for (let k = 0; k < n; k++) { const p = suma(a, u, L * k / n), q = suma(a, u, L * (k + 1) / n); chapa(suma(p, w, 1), suma(q, w, 1), suma(q, w, -1), suma(p, w, -1), 0.095, 0xffffff); }
    };

    // césped a franjas y el albero de alrededor
    for (let i = 0; i < 12; i++) for (let j = 0; j < 6; j++) {
      const a0 = -ML + i * ML / 6, a1 = a0 + ML / 6, b0 = B0 + j * (B1 - B0) / 6, b1 = b0 + (B1 - B0) / 6;
      chapa(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), 0.06, i % 2 ? 0x3f8f3a : 0x4aa244);
    }
    // líneas, áreas, círculo central y porterías
    const LA = 46, LB = 22, M = MEDIO, Q = (a, b) => P(a, M + b);
    const caja = (a0, a1, b) => { linea(Q(a0, -b), Q(a1, -b)); linea(Q(a0, b), Q(a1, b)); linea(Q(a1, -b), Q(a1, b)); };
    linea(Q(-LA, -LB), Q(LA, -LB)); linea(Q(-LA, LB), Q(LA, LB)); linea(Q(-LA, -LB), Q(-LA, LB)); linea(Q(LA, -LB), Q(LA, LB)); linea(Q(0, -LB), Q(0, LB));
    for (let k = 0; k < 32; k++) { const t = k * Math.PI / 16, s = t + Math.PI / 16; linea(Q(Math.cos(t) * 9, Math.sin(t) * 9), Q(Math.cos(s) * 9, Math.sin(s) * 9)); }
    for (const s of [-1, 1]) {
      caja(s * LA, s * (LA - 14), 15); caja(s * LA, s * (LA - 5), 8);
      const f = Q(s * (LA + 0.15), 0), giro = Math.atan2(-V[1], V[0]);
      for (const b of [-3.6, 3.6]) { const p = suma(f, V, b); pieza(new THREE.CylinderGeometry(0.09, 0.09, 2.5, 6), 0xffffff, p[0], 1.25, p[1]); }
      pieza(new THREE.BoxGeometry(7.4, 0.16, 0.16), 0xffffff, f[0], 2.5, f[1]).rotation.y = giro;
      for (let b = -3; b <= 3; b += 1.2) { const p = suma(suma(f, U, s * 1.6), V, b); pieza(new THREE.CylinderGeometry(0.025, 0.025, 2.2, 4), 0xd9dde0, p[0], 1.1, p[1]); }
    }

    // el muro alrededor, con la puerta pequeña en la esquina de la calle Presa que da a la piscina y, al lado, el portón grande cerrado
    muro(P(-ML, B0), P(ML, B0), 3); muro(P(-ML, B0), P(-ML, B1), 3); muro(P(ML, B0), P(ML, B1), 4.4);
    muro(P(-ML, B1), P(E0, B1), 3); muro(P(E1, B1), P(ML, B1), 3);
    {
      const giro = Math.atan2(V[0], V[1]), en = (a, b, geo, color, y) => { const p = P(a, b); pieza(geo, color, p[0], y, p[1]).rotation.y = giro; };
      pared(P(E0, B1), P(E1, B1), 2.4, 3, 0xded2c4, 'revoco');                                  // dintel
      for (const x of [E0, E1]) en(x, B1, new THREE.BoxGeometry(0.16, 2.4, 0.4), 0x3a3d40, 1.2);   // cerco
      const h = P(E1, B1 - 0.2), f = P(E1 + 0.25, B1 - 2); pared(h, f, 0.1, 2.35, 0x2e3135); choca(h, f);   // la hoja, abierta hacia dentro
      en(-49.3, B1 + 0.14, new THREE.BoxGeometry(0.7, 0.9, 0.08), 0x1c1e20, 1.75);               // ventanita
      en(-49.9, B1 + 0.35, new THREE.BoxGeometry(0.9, 1.1, 0.45), 0xe8e6df, 0.55);               // caja de la luz
      pared(P(-43, B1 + 0.15), P(-37, B1 + 0.15), 0.08, 3.25, 0x5d5a52);                        // portón grande
      for (let x = -43; x <= -37; x += 0.5) en(x, B1 + 0.19, new THREE.BoxGeometry(0.07, 3.17, 0.05), x === -40 ? 0x1f1e1b : 0x48453f, 1.66);
    }

    const NOMBRE = 'CHOZAS DE CANALES', AZUL = '#14406b', CLARO = '#f4f1e8', menosV = [-V[0], -V[1]], menosU = [-U[0], -U[1]];
    for (const a of [-16, 26]) rotulo(P(a, B1), V, 40, 0.5, 2.8, NOMBRE, CLARO, AZUL);   // por fuera, en la calle Presa
    // el muro del fondo, como el de verdad: azul con estrellas y el nombre en rosa
    rotulo(P(ML, MEDIO), menosU, 44, 1.35, 4.35, 'Chozas de Canales', '#2257b5', '#f07fb4', (g, w, h) => {
      g.fillStyle = '#cfe0ff';
      for (let i = 0; i < 70; i++) {   // dos guirnaldas de estrellas y alguna suelta
        const x = i < 44 ? (i % 22) / 22 * w * 0.22 + (i < 22 ? w * 0.04 : w * 0.76) : (i * 137.5) % w, y = i < 44 ? h * (0.85 - (i % 22) / 22 * 0.7) : (i * 61) % h;
        g.beginPath(); for (let k = 0; k < 10; k++) { const q = k % 2 ? 1.6 : 4, t = k * Math.PI / 5; g.lineTo(x + Math.sin(t) * q, y - Math.cos(t) * q); } g.fill();
      }
      let px = h * 0.9; g.textAlign = 'center'; g.textBaseline = 'middle';
      do g.font = `italic 900 ${px -= 2}px "Segoe Script", "Dancing Script", "Comic Sans MS", cursive`; while (g.measureText('Chozas de Canales').width > w * 0.62);
      g.lineJoin = 'round'; g.strokeStyle = '#fff'; g.lineWidth = px * 0.16; g.strokeText('Chozas de Canales', w / 2, h * 0.55); g.fillStyle = '#e8619f'; g.fillText('Chozas de Canales', w / 2, h * 0.55);
    });
    // las redes altas de detrás de las porterías
    for (const s of [-1, 1]) {
      const x = s * (ML - 0.35), ini = P(x, B0 + 4), fin = P(x, B1 - 4), { L, u } = dir(ini, fin), n = Math.round(L / 6);
      for (let k = 0; k <= n; k++) { const p = suma(ini, u, L * k / n); pieza(new THREE.CylinderGeometry(0.07, 0.07, 7, 5), 0x4a4f55, p[0], 3.5, p[1]); }
      for (let y = s > 0 ? 5 : 3.5; y <= 7; y += 0.5) pared(ini, fin, y, y + 0.02, 0x8b9196);
      for (let d = 0.6; d < L; d += 0.6) pared(suma(ini, u, d), suma(ini, u, d + 0.02), s > 0 ? 4.5 : 3.1, 7, 0x8b9196);
    }

    // vallas de publicidad de EBM alrededor del césped, con el hueco de entrada en la esquina de la puerta
    const VA = 48.5, V0 = MEDIO - 23.5, V1 = MEDIO + 23;
    const valla = (a, b, n) => {   // n: hacia el campo
      const { L, u } = dir(a, b), k = Math.max(1, Math.round(L / 11)), fuera = [-n[0], -n[1]];
      pared(a, b, 0.05, 1.25, 0x0b1d33); choca(a, b);
      for (let i = 0; i < k; i++) {
        const m = suma(a, u, L * (i + 0.5) / k), w = L / k - 0.3, [txt, fondo, tinta] = [['EBM AGENCIA IA', '#ffffff', '#0F74C6'], ['ebmagenciaia.es', '#0F74C6', '#ffffff']][i % 2];
        rotulo(m, n, w, 0.12, 1.2, txt, fondo, tinta); rotulo(m, fuera, w, 0.12, 1.2, txt, fondo, tinta);
      }
    };
    valla(P(-VA, V0), P(VA, V0), V); valla(P(-VA, V0), P(-VA, V1), U); valla(P(VA, V0), P(VA, V1), menosU);
    valla(P(-43, V1), P(VA, V1), menosV);

    // vestuarios pegados al muro de la calle
    const v = [P(-34, 26.7), P(-18, 26.7), P(-18, 29.7), P(-34, 29.7)], vc = P(-26, 28.2);
    v.forEach((p, i) => { const q = v[(i + 1) % 4]; pared(p, q, 0, 3.1, 0xe6ded0, 'revoco'); choca(p, q); quad(trozo(vc[0], vc[1]), [p[0], 3.1, p[1]], [q[0], 3.1, q[1]], [vc[0], 4.3, vc[1]], [vc[0], 4.3, vc[1]], 0xa8492b, 'teja'); });
    for (const a of [-31, -26, -21]) { const p = P(a, 26.64); pieza(new THREE.BoxGeometry(1.1, 2.1, 0.08), 0x4a2f22, p[0], 1.05, p[1]).rotation.y = Math.atan2(V[0], V[1]); }
    // focos en las esquinas
    for (const [a, b] of [[-ML + 1.5, B0 + 1.5], [ML - 1.5, B0 + 1.5], [ML - 1.5, B1 - 1.5], [-ML + 1.5, B1 - 1.5]]) {
      const p = P(a, b); pieza(new THREE.CylinderGeometry(0.1, 0.16, 11, 7), 0x8d949a, p[0], 5.5, p[1]);
      pieza(new THREE.BoxGeometry(1.1, 0.5, 0.35), 0x3b4046, p[0], 11.2, p[1]).rotation.y = Math.atan2(-U[1], U[0]);
    }

    // la piscina municipal: muro de bloque, el vaso y la casa de tejado rojo
    const R = PISCINA, mez = (s, t) => { const a = suma(R[0], [R[1][0] - R[0][0], R[1][1] - R[0][1]], s), b = suma(R[3], [R[2][0] - R[3][0], R[2][1] - R[3][1]], s); return suma(a, [b[0] - a[0], b[1] - a[1]], t); };
    const rect = (s0, s1, t0, t1, y, color) => chapa(mez(s0, t0), mez(s1, t0), mez(s1, t1), mez(s0, t1), y, color);
    rect(0, 1, 0, 1, 0.05, 0xcfc8ba); rect(0.12, 0.88, 0.12, 0.62, 0.07, 0xf4f2ec); rect(0.15, 0.85, 0.15, 0.59, 0.09, 0x35a7d8);
    R.forEach((p, i) => muro(p, R[(i + 1) % 4], 1.9));
    const casa = [mez(0.18, 0.7), mez(0.82, 0.7), mez(0.82, 0.94), mez(0.18, 0.94)], cc = mez(0.5, 0.82);
    casa.forEach((p, i) => { const q = casa[(i + 1) % 4]; pared(p, q, 0, 1, 0xb23a2e); pared(p, q, 1, 3.2, 0xefe3cc, 'revoco'); choca(p, q); quad(trozo(cc[0], cc[1]), [p[0], 3.2, p[1]], [q[0], 3.2, q[1]], [cc[0], 5.2, cc[1]], [cc[0], 5.2, cc[1]], 0xb23a2e, 'teja'); });
    const fr = dir(R[0], R[1]), m = suma(R[0], fr.u, fr.L / 2), n = [-fr.u[1], fr.u[0]];
    rotulo(m, n[1] > 0 ? n : [-n[0], -n[1]], 20, 0.45, 1.7, 'PISCINA MUNICIPAL', CLARO, AZUL);
  }

  return { crear, dentro, centro };
})();
