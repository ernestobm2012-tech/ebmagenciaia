'use strict';
// Las pistas de Calle Andalucía: dos campos con sus redes, el quiosco, los focos, los badenes y el muro blanco de enfrente.
const PISTAS = (() => {
  let quiosco = null;
  function preparar(edificios) {
    quiosco = edificios.find(e => { const x = e.r.reduce((t, p) => t + p[0], 0) / e.r.length, z = e.r.reduce((t, p) => t + p[1], 0) / e.r.length; return Math.hypot(x + 343.3, z - 60) < 5; });
    if (quiosco) { quiosco.tipo = 5; quiosco.h = 3.4; }
  }

  function crear({ scene, quad, trozo, meter, pieza }) {
    const METAL = 0x9ea5ab, MURO = 0xe9e7e0;
    const suma = (p, u, k) => [p[0] + u[0] * k, p[1] + u[1] * k];
    const dir = (a, b) => { const L = Math.hypot(b[0] - a[0], b[1] - a[1]); return { L, u: [(b[0] - a[0]) / L, (b[1] - a[1]) / L] }; };
    const chapa = (a, b, c, d, y, color) => quad(trozo(a[0], a[1]), [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [d[0], y, d[1]], color);
    const muro = (a, b, y0, y1, color) => {
      const { L, u } = dir(a, b), n = Math.ceil(L / 3);
      for (let k = 0; k < n; k++) { const p = suma(a, u, L * k / n), q = suma(a, u, L * (k + 1) / n); quad(trozo(p[0], p[1]), [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], color); }
    };
    const choca = (a, b) => meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
    // alambrada: postes, hilos tumbados y de pie
    const red = (a, b, alto) => {
      const { L, u } = dir(a, b);
      if (L < 0.3) return;
      const n = Math.ceil(L / 4);
      for (let k = 0; k <= n; k++) { const p = suma(a, u, L * k / n); pieza(new THREE.CylinderGeometry(0.05, 0.05, alto, 5), METAL, p[0], alto / 2, p[1]); }
      for (let y = 0.3; y <= alto; y += 0.75) muro(a, b, y, y + 0.025, METAL);
      for (let d = 0.5; d < L; d += 0.7) muro(suma(a, u, d), suma(a, u, d + 0.022), 0.1, alto, METAL);
      choca(a, b);
    };
    const linea = (a, b) => {
      const { L, u } = dir(a, b), w = [-u[1] * 0.06, u[0] * 0.06], n = Math.ceil(L / 3);
      for (let k = 0; k < n; k++) { const p = suma(a, u, L * k / n), q = suma(a, u, L * (k + 1) / n); chapa(suma(p, w, 1), suma(q, w, 1), suma(q, w, -1), suma(p, w, -1), 0.085, 0xf4f2ec); }
    };
    // una pista: centro, dirección larga, medio largo, medio ancho, color
    const pista = (c, u, ml, ma, color, tipo) => {
      const v = [-u[1], u[0]], P = (a, b) => suma(suma(c, u, a), v, b);
      for (let i = 0; i < 10; i++) for (let j = 0; j < 5; j++) {
        const a0 = -ml + i * ml / 5, a1 = a0 + ml / 5, b0 = -ma + j * ma * 0.4, b1 = b0 + ma * 0.4;
        chapa(P(a0, b0), P(a1, b0), P(a1, b1), P(a0, b1), 0.05, color);
      }
      const L = ml - 1.2, A = ma - 1.2;
      linea(P(-L, -A), P(L, -A)); linea(P(-L, A), P(L, A)); linea(P(-L, -A), P(-L, A)); linea(P(L, -A), P(L, A)); linea(P(0, -A), P(0, A));
      const arco = (a, r, desde, hasta) => { for (let k = 0; k < 12; k++) { const t = desde + (hasta - desde) * k / 12, s = desde + (hasta - desde) * (k + 1) / 12; linea(P(a + Math.cos(t) * r, Math.sin(t) * r), P(a + Math.cos(s) * r, Math.sin(s) * r)); } };
      arco(0, 3, 0, Math.PI * 2);
      for (const s of [-1, 1]) {
        arco(s * L, Math.min(6, A - 1), s > 0 ? Math.PI / 2 : -Math.PI / 2, s > 0 ? Math.PI * 1.5 : Math.PI / 2);
        const f = P(s * (L + 0.1), 0), giro = Math.atan2(-v[1], v[0]);
        if (tipo === 'porteria') {
          for (const b of [-1.5, 1.5]) { const p = suma(f, v, b); pieza(new THREE.CylinderGeometry(0.07, 0.07, 2, 6), 0xf4f2ec, p[0], 1, p[1]); }
          pieza(new THREE.BoxGeometry(3.1, 0.12, 0.12), 0xf4f2ec, f[0], 2, f[1]).rotation.y = giro;
        } else {
          pieza(new THREE.CylinderGeometry(0.09, 0.09, 3.4, 8), 0x4d545b, f[0], 1.7, f[1]);
          const t = suma(f, u, -s * 0.5), aro = suma(f, u, -s * 0.85);
          pieza(new THREE.BoxGeometry(1.8, 1.1, 0.08), 0xf4f2ec, t[0], 3.45, t[1]).rotation.y = giro;
          pieza(new THREE.TorusGeometry(0.23, 0.03, 6, 14), 0xd8602a, aro[0], 3.05, aro[1]).rotation.x = Math.PI / 2;
        }
      }
      // redes alrededor, con una entrada en el lado del quiosco
      const q = [-343.3, 60], lado = (q[0] - c[0]) * u[0] + (q[1] - c[1]) * u[1] > 0 ? 1 : -1;
      red(P(-ml, -ma), P(ml, -ma), 5); red(P(-ml, ma), P(ml, ma), 5); red(P(-lado * ml, -ma), P(-lado * ml, ma), 5);
      red(P(lado * ml, -ma), P(lado * ml, -1.6), 5); red(P(lado * ml, 1.6), P(lado * ml, ma), 5);
      // focos en las cuatro esquinas
      for (const [a, b] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
        const p = P(a * (ml + 0.5), b * (ma + 0.5));
        pieza(new THREE.CylinderGeometry(0.09, 0.14, 10, 7), 0xb9bec3, p[0], 5, p[1]);
        for (const k of [-0.35, 0.35]) { const f = suma(p, u, k); pieza(new THREE.BoxGeometry(0.5, 0.34, 0.24), 0x3b4046, f[0], 10.1, f[1]).rotation.y = Math.atan2(-u[1], u[0]); }
      }
    };
    pista([-372.2, 63.5], [0.489, -0.872], 21.4, 10.4, 0xc4765c, 'porteria');
    pista([-326.2, 78.6], [0.87, 0.493], 13.8, 8.3, 0x9c3f31, 'canasta');
    // cemento alrededor de las pistas
    const solar = [[-376, 34.4], [-346.1, 52.7], [-316.1, 70.9], [-304, 78.3], [-318, 94], [-343, 80], [-355, 99], [-370, 92], [-399.5, 79], [-386.8, 56]];
    for (const f of THREE.ShapeUtils.triangulateShape(solar.map(p => new THREE.Vector2(p[0], p[1])), [])) {
      const [A, B, C] = f.map(i => [solar[i][0], 0.03, solar[i][1]]); quad(trozo(A[0], A[2]), A, B, C, C, 0xbcb9b1, 'acera');
    }
    // la zona verde de en medio
    chapa([-357.8, 95.6], [-349.1, 77.9], [-359.6, 72.7], [-368.4, 90.4], 0.05, 0x5f9a5a);

    // verja de la calle Andalucía y de Badajoz, con la entrada junto al quiosco
    const cerca = [[-376, 34.4], [-346.1, 52.7], [-316.1, 70.9], [-304, 78.3]];
    const { L, u } = dir(cerca[0], cerca[1]);
    red(cerca[0], suma(cerca[0], u, L - 2), 2.8); red(suma(cerca[1], u, 3), cerca[2], 2.8); red(cerca[2], cerca[3], 2.8);
    red([-376, 34.4], [-386.8, 56], 2.8); red([-386.8, 56], [-399.5, 79], 2.8);

    // el quiosco: casita blanca con el zócalo rojizo y tejado a dos aguas
    if (quiosco) {
      const r = quiosco.r, c = [r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length];
      r.forEach((p, i) => { const q = r[(i + 1) % r.length]; muro(p, q, 0, 1, 0xb5705e); muro(p, q, 1, 3, 0xf2efe8); quad(trozo(c[0], c[1]), [p[0], 3, p[1]], [q[0], 3, q[1]], [c[0], 4.4, c[1]], [c[0], 4.4, c[1]], 0xa85c3e); });
      const giro = Math.atan2(-0.519, 0.855), f = [c[0] + 0.519 * 3.2, c[1] - 0.855 * 3.2];
      pieza(new THREE.BoxGeometry(1.1, 2.1, 0.12), 0x4a5258, f[0], 1.05, f[1]).rotation.y = giro;
    }

    // enfrente, el muro blanco largo y sus arbolillos pelados
    const tapia = [[-371.1, 26.3], [-341.2, 44.6], [-311.2, 62.8], [-299, 70]];
    for (let i = 0; i + 1 < tapia.length; i++) {
      const a = tapia[i], b = tapia[i + 1];
      muro(a, b, 0, 0.7, 0xb3ad9f); muro(a, b, 0.7, 1.9, MURO); muro(a, b, 1.9, 2, 0xcfccc3); choca(a, b);
      const d = dir(a, b);
      for (let k = 3; k < d.L; k += 7) {
        const p = suma(suma(a, d.u, k), [-d.u[1], d.u[0]], 0.8);
        pieza(new THREE.CylinderGeometry(0.07, 0.11, 2.4, 6), 0x8a7560, p[0], 1.2, p[1]);
        for (const [rx, rz] of [[0.6, 0.1], [-0.5, 0.3], [0.1, -0.6]]) { const m = pieza(new THREE.CylinderGeometry(0.02, 0.05, 1.1, 4), 0x8a7560, p[0] - rz * 0.3, 2.75, p[1] + rx * 0.3); m.rotation.x = rx * 0.8; m.rotation.z = rz * 0.8; }
      }
    }

    // badenes negros y amarillos
    for (const [x, z] of [[-358, 39.7], [-322.6, 61.2]]) {
      const giro = Math.atan2(-0.855, -0.519);
      for (let k = -5; k <= 5; k++) pieza(new THREE.BoxGeometry(0.48, 0.09, 0.4), k % 2 ? 0x1f1f1f : 0xe0b42a, x + 0.519 * k * 0.5, 0.1, z - 0.855 * k * 0.5).rotation.y = giro;
    }
  }

  return { preparar, crear };
})();
