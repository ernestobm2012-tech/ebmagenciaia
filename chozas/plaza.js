'use strict';
// El centro peatonal: plaza de la Constitución, plaza Rocanales y plaza Palacios.
const PLAZA = (() => {
  const PEATONAL = [[-45, -126], [-14, -91], [-6, -96], [23.5, -80], [19, -64], [13, -52], [24, -43], [31, -42], [50, -28], [63, -16], [60, -11], [30, -8], [22, -8], [17, -22], [14, -34], [8, -49], [-3, -61], [-17, -77], [-53, -118]];
  const PALACIOS = [[-0.4, 16.8], [2.6, 4.2], [24.2, 6.8], [27, 20.2]];
  const dentro = (r, x, z) => {
    let d = false;
    for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
      const [ax, az] = r[i], [bx, bz] = r[j];
      if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d;
    }
    return d;
  };
  const sinCalzada = (x, z) => dentro(PEATONAL, x, z) || Math.hypot(x - 13, z - 12) < 27;
  const SALUD = [[-389, 494], [-374, 477], [-342, 513], [-359, 529]]; // la parcela del centro de salud (Grecia con Austria)
  let salud = null;
  const ocupaPlaza = (x, z) => dentro(PEATONAL, x, z) || dentro(PALACIOS, x, z) || dentro(SALUD, x, z);

  // fachadas pintadas a mano: [punto junto a la fachada, dibujo, alto de más por encima del tejado]
  const FACHADAS = [
    [[27, -45.6], 'piloto', 2.2], [[19.3, -50.8], 'banco', 0], [[18.2, -30.4], 'farmacia', 0],
    [[27.6, -3.9], 'ocre', 0], [[37, -1.7], 'ocre', 0], [[9.6, 25.1], 'piedra', 0]
  ];
  let elegidas = [];
  function preparar(edificios) {
    elegidas = [];
    salud = edificios.find(e => dentro(e.r, -364, 505)) || null;
    if (salud) { salud.tipo = 5; salud.h = 3.8; } // se dibuja aparte
    for (const [[x, z], tipo, extra] of FACHADAS) {
      let mejor = null, m = 7;
      for (const e of edificios) {
        if (e.tipo === 1 || e.tipo === 2 || e.tipo === 5) continue;
        for (const c of e.caras) {
          if (!c || c.L < 4 || c.propia) continue;
          const d = Math.hypot(c.p[0] + c.ux * c.L / 2 - x, c.p[1] + c.uz * c.L / 2 - z);
          if (d < m) { m = d; mejor = { e, c, tipo, extra }; }
        }
      }
      if (mejor) { mejor.c.propia = true; mejor.c.calle = false; elegidas.push(mejor); }
    }
  }

  // ---------- dibujo de fachadas ----------
  const PX = 48; // píxeles por metro
  function pintarFachada(tipo, L, h, extra) {
    const cv = document.createElement('canvas'); cv.width = Math.round(L * PX); cv.height = Math.round((h + extra) * PX);
    const g = cv.getContext('2d'), W = L, H = h + extra;
    // coordenadas en metros: x desde la izquierda, y desde el suelo
    const caja = (x, y, w, a, color) => { g.fillStyle = color; g.fillRect(x * PX, (H - y - a) * PX, w * PX, a * PX); };
    const texto = (t, x, y, alto, color, ancho) => { g.fillStyle = color; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${alto * PX}px Georgia,serif`; g.fillText(t, x * PX, (H - y) * PX, ancho * PX); };
    const ladrillo = (x, y, w, a, base, junta) => {
      caja(x, y, w, a, junta);
      for (let f = 0; f * 0.11 < a; f++) for (let k = x - (f % 2) * 0.14; k < x + w; k += 0.28) {
        const x0 = Math.max(x, k), x1 = Math.min(x + w, k + 0.26);
        if (x1 > x0) caja(x0, y + f * 0.11, x1 - x0, Math.min(0.09, a - f * 0.11), base[(f * 7 + Math.round(k * 5) + 99) % base.length]);
      }
    };
    const reja = (x, y, w, a) => { for (let k = 0; k <= w; k += 0.16) caja(x + k, y, 0.035, a, '#1d1d1d'); caja(x, y, w, 0.05, '#1d1d1d'); caja(x, y + a - 0.05, w, 0.05, '#1d1d1d'); };
    const ventana = (x, y, w, a, marco, persiana) => {
      caja(x - 0.12, y - 0.12, w + 0.24, a + 0.24, marco); caja(x, y, w, a, '#4f6f86');
      caja(x + w / 2 - 0.02, y, 0.04, a, marco); if (persiana) for (let k = a * 0.45; k < a; k += 0.1) caja(x, y + k, w, 0.085, persiana);
    };
    const balcon = (x, y, w) => { caja(x - 0.1, y - 0.14, w + 0.2, 0.14, '#b9ab97'); reja(x, y, w, 0.95); };
    const teja = (x, y, w, a) => { caja(x, y, w, a, '#b4532f'); for (let k = 0; k < w; k += 0.22) caja(x + k, y, 0.07, a, '#96421f'); caja(x, y, w, 0.08, '#e8ddc8'); };
    const cartel = (x, y, w, a, fondo, color, t) => { caja(x, y, w, a, fondo); texto(t, x + w / 2, y + a / 2, a * 0.62, color, w - 0.2); };

    if (tipo === 'piloto') {
      ladrillo(0, 0, W, h, ['#c98a62', '#bd7c55', '#d39a72'], '#e6d8c4');
      const c = W / 2;
      // frontón con arco y azulejos
      g.fillStyle = '#e3cfae'; g.beginPath(); g.moveTo((c - 2.2) * PX, (H - h) * PX); g.lineTo((c - 1.3) * PX, (H - h - 1.3) * PX);
      g.arc(c * PX, (H - h - 1.1) * PX, 1.32 * PX, Math.PI, 0); g.lineTo((c + 2.2) * PX, (H - h) * PX); g.fill();
      teja(c - 2.3, h - 0.02, 4.6, 0.16);
      g.fillStyle = '#2f6fa3'; g.beginPath(); g.arc(c * PX, (H - h - 0.75) * PX, 0.95 * PX, Math.PI, 0); g.fill();
      for (let k = 0; k < 16; k++) caja(c - 0.7 + (k % 8) * 0.18, h + 0.8 + (k >> 3) * 0.2, 0.13, 0.15, k % 3 ? '#f4f0e4' : '#e2b53c');
      for (const x of [0.5, W - 1.7]) { ventana(x, 3.35, 1.2, 1.75, '#d8c3a0', '#8a5a36'); balcon(x - 0.15, 3.3, 1.5); caja(x + 0.2, 3.0, 0.8, 0.45, '#e9e9e6'); }
      ventana(c - 1.35, 3.6, 2.7, 1.5, '#d8c3a0', '#7b4a2a');
      teja(c - 2.1, 2.95, 4.2, 0.35);
      cartel(c - 1.7, 2.35, 3.4, 0.55, '#f1e6c8', '#7a2a1a', 'BAR RESTAURANTE PILATA');
      caja(c - 1.4, 1.75, 2.8, 0.55, '#8d9092'); caja(c - 1.2, 0, 2.4, 1.75, '#3a2417');
      for (const dx of [-0.05, 0.62]) { caja(c + dx, 0, 0.55, 0.85, '#7a4a24'); caja(c + dx, 0.2, 0.55, 0.06, '#222'); caja(c + dx, 0.62, 0.55, 0.06, '#222'); }
      caja(c - 1.15, 0.1, 0.45, 1.3, '#2456a6');
      ventana(0.5, 0.8, 1.2, 1.5, '#d8c3a0'); reja(0.4, 0.75, 1.4, 1.65);
      cartel(W - 2.3, 2.25, 2.2, 0.55, '#b3202a', '#fff', 'BAR PILATA');
      ventana(W - 1.8, 0.8, 1.2, 1.3, '#d8c3a0'); reja(W - 1.9, 0.75, 1.4, 1.4);
    } else if (tipo === 'banco') {
      caja(0, 0, W, h, '#eeeae0'); caja(0, 0, W, 2.55, '#b7b0a4');
      for (let y = 0.3; y < 2.5; y += 0.45) caja(0, y, W, 0.02, '#9d968a');
      const xc = W - 2.3; // celosía
      for (let y = 2.8; y < h - 0.4; y += 0.3) for (let x = xc; x < xc + 1.8; x += 0.3) { caja(x, y, 0.26, 0.26, '#cfcac0'); caja(x + 0.06, y + 0.06, 0.14, 0.14, '#5b574f'); }
      for (let y = 3.3; y + 1.2 < h; y += 2.85) for (const x of [0.8, W * 0.42]) ventana(x, y, 1.25, 1.35, '#d9d3c6', '#e4e1da');
      cartel(0.1, 2.05, W * 0.62, 0.5, '#0f8a46', '#fff', 'Coja Rurel de Chozas');
      ventana(0.9, 0.85, 2.3, 1.0, '#8d877b'); reja(0.85, 0.8, 2.4, 1.1);
      caja(W * 0.6, 1.0, 0.55, 0.8, '#2e8f55'); caja(W * 0.6 + 0.1, 1.35, 0.35, 0.3, '#cfe3d8');
      caja(W - 1.6, 0, 1.05, 2.25, '#332a24');
    } else if (tipo === 'farmacia') {
      ladrillo(0, 0, W, h, ['#c4775a', '#b56a4f', '#cd8667'], '#dcc9b4');
      caja(0, h - 0.3, W, 0.3, '#e8dcc4');
      for (let x = 0.7; x + 1.1 < W; x += 2.2) { ventana(x, 3.3, 1.05, 1.5, '#e8dcc4', '#8a5a36'); balcon(x - 0.1, 3.25, 1.25); }
      cartel(W / 2 - 1.8, 2.55, 3.6, 0.5, '#e9efe4', '#1d7a3c', 'FORMACIA');
      for (let k = 0; k < 12; k++) caja(W / 2 - 1.9 + k * 0.32, 2.1, 0.3, 0.42, '#f6f6f2');
      caja(W / 2 - 1.4, 0, 2.8, 2.1, '#37606a'); caja(W / 2 - 0.45, 0, 0.9, 2.0, '#8fb6bd'); caja(W / 2 - 0.02, 0, 0.04, 2.0, '#37606a');
      caja(W / 2 + 2.05, 2.55, 0.18, 0.55, '#1faa4a'); caja(W / 2 + 1.86, 2.74, 0.55, 0.18, '#1faa4a');
    } else if (tipo === 'muro') { // pared rosada arriba y el frente de ladrillo rojo oscuro, con pilastras y rejas
      ladrillo(0, 0, W, h, ['#d98a6f', '#d18066', '#df957b'], '#e3b8a4');
      ladrillo(0, 0, W, 3.3, ['#8a3524', '#7c2e20', '#98402c'], '#5e2a20');
      const n = Math.max(2, Math.round(W / 1.9)), paso = W / n;
      for (let k = 0; k <= n; k++) { const x = Math.min(W - 0.32, Math.max(0, k * paso - 0.16)); caja(x, 0, 0.32, 3.1, '#a8482f'); caja(x - 0.05, 2.75, 0.42, 0.14, '#c2674a'); caja(x - 0.05, 0, 0.42, 0.35, '#6a281b'); }
      for (let k = 0; k < n; k++) { const x = paso * (k + 0.5) - 0.42; caja(x - 0.14, 0.65, 1.12, 1.95, '#b35a3e'); caja(x, 0.75, 0.84, 1.7, '#3a211b'); reja(x, 0.75, 0.84, 1.7); }
      for (let x = 0; x < W; x += 0.34) caja(x, 3.0, 0.18, 0.2, '#5e2015');
      teja(0, 3.3, W, 0.38);
    } else if (tipo === 'ocre') {
      caja(0, 0, W, h, '#dd9a3a'); caja(0, 0, W, 0.8, '#c9bda6'); caja(0, h - 0.35, W, 0.35, '#f1ece0');
      caja(0, 0, 0.28, h, '#f1ece0'); caja(W - 0.28, 0, 0.28, h, '#f1ece0');
      for (let x = 1.0; x + 1.2 < W; x += 2.9) { ventana(x, 3.25, 1.05, 1.6, '#f4efe2'); balcon(x - 0.1, 3.2, 1.25); ventana(x, 1.0, 1.05, 1.4, '#f4efe2'); reja(x - 0.08, 0.95, 1.2, 1.55); }
      if (W < 9) cartel(0.45, 2.55, 1.3, 0.5, '#efe6d2', '#5a3a22', 'Plaza Palacios');
    } else { // la casona de piedra
      caja(0, 0, W, h, '#cdbfa4');
      for (let k = 0; k < W * h * 5; k++) caja((k * 7.31) % W, (k * 3.17) % h, 0.3, 0.12, k % 2 ? '#c4b59a' : '#d6c9b0');
      caja(0, 0, W, 0.7, '#a9a092'); caja(0, 2.95, W, 0.22, '#b4a68d'); caja(0, h - 0.3, W, 0.3, '#b4a68d');
      const n = 5, paso = W / n;
      for (let k = 0; k < n; k++) {
        const x = paso * (k + 0.5) - 0.6;
        caja(x - 0.3, 3.35, 1.8, 2.05, '#b4a68d'); caja(x, 3.45, 1.2, 1.75, '#5b3a26'); caja(x + 0.58, 3.45, 0.04, 1.75, '#3c2517');
        if (k === 0 || k === n - 1) balcon(x - 0.25, 3.4, 1.7);
        caja(x - 0.2, 0.75, 1.6, 2.0, '#b4a68d');
        if (k === 2) { caja(x, 0, 1.2, 2.55, '#23332b'); caja(x + 0.58, 0, 0.04, 2.55, '#111'); }
        else { caja(x, 0.9, 1.2, 1.7, '#3f4c58'); reja(x - 0.05, 0.85, 1.3, 1.8); }
      }
    }
    return new THREE.CanvasTexture(cv);
  }

  // ---------- el centro de salud: cubo de placas blancas, naves oscuras y verja ----------
  function centroSalud({ scene, quad, trozo, pieza, redondo, tapia }) {
    if (!salud) return;
    const r = salud.r, t = trozo(salud.cx, salud.cz), h = salud.h;
    r.forEach((p, i) => {
      const q = r[(i + 1) % r.length];
      quad(t, [p[0], 0, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], 0, q[1]], 0x6a5d52);
      quad(t, [p[0], h - 0.3, p[1]], [p[0], h + 0.1, p[1]], [q[0], h + 0.1, q[1]], [q[0], h - 0.3, q[1]], 0x3f3833);
    });
    const v = r.map(p => new THREE.Vector2(p[0], p[1]));
    for (const f of THREE.ShapeUtils.triangulateShape(v, [])) {
      const [a, b, c] = f.map(i => [r[i][0], h, r[i][1]]); quad(t, a, b, c, c, 0x55524e);
    }
    const eje = Math.atan2(0.65, 0.76);
    // el cubo blanco de la entrada, con la S
    const cv = document.createElement('canvas'); cv.width = cv.height = 256; const g = cv.getContext('2d');
    g.fillStyle = '#e9e8e3'; g.fillRect(0, 0, 256, 256); g.strokeStyle = '#bcbbb5'; g.lineWidth = 2;
    for (let k = 0; k <= 8; k++) { g.beginPath(); g.moveTo(k * 32, 0); g.lineTo(k * 32, 256); g.moveTo(0, k * 43); g.lineTo(256, k * 43); g.stroke(); }
    g.fillStyle = '#25262a'; g.font = '900 56px Georgia,serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('S', 204, 80);
    const cubo = new THREE.Mesh(new THREE.BoxGeometry(8, 5.6, 8), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv) }));
    cubo.position.set(-378.5, 2.8, 490.5); cubo.rotation.y = eje; scene.add(cubo);
    const alero = pieza(new THREE.BoxGeometry(9, 1.1, 12), 0xa63f2c, -350, 4.4, 514); alero.rotation.y = eje; // el tejado rojo del fondo
    // verja de barrotes con zócalo, abierta por la entrada
    const barra = (a, b, y0, y1, color) => quad(trozo(a[0], a[1]), [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], color);
    SALUD.forEach((a, i) => {
      const b = SALUD[(i + 1) % SALUD.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const en = d => [a[0] + ux * d, a[1] + uz * d];
      for (const [d0, d1] of i === 0 ? [[0, L / 2 - 2.5], [L / 2 + 2.5, L]] : [[0, L]]) {
        for (let d = d0; d < d1 - 0.1; d += 2) {
          const fin = Math.min(d1, d + 2);
          barra(en(d), en(fin), 0, 0.45, 0xbdbbb4); barra(en(d), en(fin), 2.0, 2.08, 0x9a9da0);
          barra(en(d), en(d + 0.1), 0, 2.3, 0x85888c);
        }
        for (let d = d0; d < d1; d += 0.28) barra(en(d), en(d + 0.05), 0.45, 2.2, 0x9a9da0);
        tapia(en(d0), en(d1));
      }
    });
    // paso de cebra, badén, bancos con papelera, árboles de invierno y coches
    const raya = (cx, cz, ux, uz, largo, ancho, color, y = 0.11) => {
      const nx = -uz * ancho / 2, nz = ux * ancho / 2, ax = cx - ux * largo / 2, az = cz - uz * largo / 2, bx = cx + ux * largo / 2, bz = cz + uz * largo / 2;
      quad(trozo(cx, cz), [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], color);
    };
    for (const [x, z, ux, uz] of [[-384.2, 483.3, 0.65, -0.76], [-386.5, 504.4, 0.67, 0.74]])
      for (let k = -2.2; k <= 2.3; k += 0.9) raya(x - uz * k, z + ux * k, ux, uz, 2.8, 0.5, 0xecece6);
    for (let k = -4; k <= 4; k++) raya(-379 - 0.74 * k * 0.6, 512.8 + 0.67 * k * 0.6, -0.74, 0.67, 0.56, 0.7, k % 2 ? 0xe0b52a : 0x22211f, 0.13);
    for (const [x, z] of [[-399, 492], [-392, 484]]) {
      const banco = pieza(new THREE.BoxGeometry(1.8, 0.45, 0.5), 0xc9c6bd, x, 0.35, z); banco.rotation.y = Math.atan2(0.76, 0.65); redondo(x, z, 0.6);
      pieza(new THREE.CylinderGeometry(0.22, 0.2, 0.7, 7), 0x2f3236, x + 1.4, 0.6, z - 1.2);
    }
    for (const [x, z] of [[-403, 494], [-396, 486], [-389, 478], [-382, 470], [-372, 474]]) {
      pieza(new THREE.CylinderGeometry(0.1, 0.17, 3, 6), 0x6b5a48, x, 1.5, z); redondo(x, z, 0.2);
      for (let k = 0; k < 5; k++) {
        const rama = pieza(new THREE.CylinderGeometry(0.02, 0.07, 1.8, 4), 0x6b5a48, x + Math.sin(k * 1.26) * 0.45, 3.5 + (k % 2) * 0.35, z + Math.cos(k * 1.26) * 0.45);
        rama.rotation.set(Math.cos(k * 1.26) * 0.6, 0, -Math.sin(k * 1.26) * 0.6);
      }
    }
    for (const [d, color] of [[24, 0x2c4a78], [30, 0xb9bdc2], [36, 0x55585e]]) {
      const x = -394.6 + 0.67 * d + 1.6, z = 495.5 + 0.74 * d - 1.45, giro = Math.atan2(0.67, 0.74);
      const c = new THREE.Group(); c.position.set(x, 0, z); c.rotation.y = giro; scene.add(c);
      pieza(new THREE.BoxGeometry(1.75, 0.6, 4), color, 0, 0.66, 0, c); pieza(new THREE.BoxGeometry(1.62, 0.55, 2.1), 0x33414d, 0, 1.2, -0.25, c);
      for (const sx of [-0.82, 0.82]) for (const sz of [-1.3, 1.3]) pieza(new THREE.BoxGeometry(0.22, 0.62, 0.62), 0x15161a, sx, 0.33, sz, c);
      tapia([x - Math.sin(giro) * 2, z - Math.cos(giro) * 2], [x + Math.sin(giro) * 2, z + Math.cos(giro) * 2]);
    }
  }

  function crear({ scene, quad, trozo, meter, pieza }) {
    const tapia = (a, b) => meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
    const redondo = (x, z, r) => meter({ r: [[x - r, z - r], [x + r, z - r], [x + r, z + r], [x - r, z + r]], x0: x - r, x1: x + r, z0: z - r, z1: z + r });

    for (const { e, c, tipo, extra } of elegidas) {
      const h = e.h, L = c.L;
      const m = new THREE.Mesh(new THREE.PlaneGeometry(L, h + extra), new THREE.MeshLambertMaterial({ map: pintarFachada(tipo, L, h, extra), alphaTest: 0.5 }));
      m.position.set(c.p[0] + c.ux * L / 2 + c.ox * 0.09, (h + extra) / 2, c.p[1] + c.uz * L / 2 + c.oz * 0.09);
      m.rotation.y = Math.atan2(c.ox, c.oz); scene.add(m);
    }

    centroSalud({ scene, quad, trozo, meter, pieza, redondo, tapia });

    // ---------- suelo ----------
    const suelo = (lista, y, color, mat) => {
      const tri = (a, b, c) => {
        const lados = [Math.hypot(a[0] - b[0], a[1] - b[1]), Math.hypot(b[0] - c[0], b[1] - c[1]), Math.hypot(c[0] - a[0], c[1] - a[1])];
        const l = Math.max(...lados);
        if (l > 4.5) {
          const med = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
          if (l === lados[0]) { const m = med(a, b); tri(a, m, c); tri(m, b, c); }
          else if (l === lados[1]) { const m = med(b, c); tri(a, b, m); tri(a, m, c); }
          else { const m = med(c, a); tri(a, b, m); tri(m, b, c); }
          return;
        }
        const t = trozo(a[0], a[1]);
        quad(t, [a[0], y, a[1]], [b[0], y, b[1]], [c[0], y, c[1]], [c[0], y, c[1]], color, mat);
      };
      const v = lista.map(p => new THREE.Vector2(p[0], p[1]));
      for (const f of THREE.ShapeUtils.triangulateShape(v, [])) tri(lista[f[0]], lista[f[1]], lista[f[2]]);
    };
    const franja = (a, b, ancho, y, color, mat = 'liso') => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, nx = -uz * ancho / 2, nz = ux * ancho / 2;
      const n = Math.ceil(L / 4);
      for (let k = 0; k < n; k++) {
        const x0 = a[0] + ux * L * k / n, z0 = a[1] + uz * L * k / n, x1 = a[0] + ux * L * (k + 1) / n, z1 = a[1] + uz * L * (k + 1) / n;
        quad(trozo(x0, z0), [x0 + nx, y, z0 + nz], [x1 + nx, y, z1 + nz], [x1 - nx, y, z1 - nz], [x0 - nx, y, z0 - nz], color, mat);
      }
    };
    suelo(PEATONAL, 0.14, 0xd3c6b4, 'acera');
    for (const [a, b] of [[[23, -9], [22, -40]], [[27.5, -9], [26, -40]], [[22, -42], [-2, -66]], [[-2, -66], [-42, -116]]]) franja(a, b, 0.35, 0.16, 0x8d8378, 'acera');

    // cuadro amarillo a la entrada
    const A = [21.5, -8], B = [30, -8], fondo = 3.4;
    for (const [a, b] of [[A, B], [[A[0], A[1] + fondo], [B[0], B[1] + fondo]], [A, [A[0], A[1] + fondo]], [B, [B[0], B[1] + fondo]]]) franja(a, b, 0.14, 0.13, 0xe0b52a);
    for (let x = A[0]; x + fondo <= B[0] + 0.1; x += 1.7) { franja([x, A[1]], [x + fondo, A[1] + fondo], 0.11, 0.13, 0xe0b52a); franja([x + fondo, A[1]], [x, A[1] + fondo], 0.11, 0.13, 0xe0b52a); }

    // ---------- mobiliario ----------
    const cil = (r0, r1, h, color, x, y, z, padre) => pieza(new THREE.CylinderGeometry(r0, r1, h, 7), color, x, y, z, padre);
    const caja = (w, h, d, color, x, y, z, padre) => pieza(new THREE.BoxGeometry(w, h, d), color, x, y, z, padre);
    const grupo = (x, z, giro = 0) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = giro; scene.add(g); return g; };
    const platano = (x, z) => { // plátano podado, tronco blanco
      const g = grupo(x, z, x * 2);
      cil(0.2, 0.32, 3.2, 0xd9d6c8, 0, 1.6, 0, g);
      for (const [a, inc, l] of [[0, 0.75, 2.2], [2.1, 0.9, 1.9], [4.2, 0.65, 2.0], [1, 0.2, 1.5]]) {
        const r = new THREE.Group(); r.position.y = 3; r.rotation.set(0, a, inc); g.add(r);
        cil(0.11, 0.18, l, 0xd9d6c8, 0, l / 2, 0, r); pieza(new THREE.IcosahedronGeometry(0.2, 0), 0xa58a6c, 0, l, 0, r); cil(0.03, 0.06, 0.9, 0x8d7458, 0.15, l + 0.35, 0, r).rotation.z = -0.5;
      }
      redondo(x, z, 0.3);
    };
    const farol = (x, z, alto = 3.9) => {
      const g = grupo(x, z);
      cil(0.06, 0.11, alto, 0x191a1c, 0, alto / 2, 0, g); cil(0.16, 0.18, 0.4, 0x191a1c, 0, 0.2, 0, g);
      cil(0.22, 0.14, 0.45, 0xf4e8c0, 0, alto + 0.2, 0, g); cil(0.03, 0.3, 0.22, 0x191a1c, 0, alto + 0.52, 0, g);
      redondo(x, z, 0.16);
    };
    const banco = (x, z, giro, color = 0xdad5ca) => {
      const g = grupo(x, z, giro);
      caja(1.9, 0.12, 0.5, color, 0, 0.5, 0, g); caja(1.9, 0.45, 0.1, color, 0, 0.9, -0.24, g);
      for (const s of [-0.8, 0.8]) caja(0.18, 0.55, 0.55, color, s, 0.28, 0, g);
      const dx = Math.cos(giro) * 0.95, dz = -Math.sin(giro) * 0.95; tapia([x - dx, z - dz], [x + dx, z + dz]);
    };
    const macetero = (x, z) => { cil(0.55, 0.32, 0.55, 0xe6e2d8, x, 0.45, z); cil(0.28, 0.34, 0.2, 0xbdb8ad, x, 0.1, z); redondo(x, z, 0.5); };
    const bolardo = (x, z) => { for (let k = 0; k < 4; k++) cil(0.055, 0.055, 0.27, k % 2 ? 0xf1f1ee : 0xc02a2a, x, 0.14 + k * 0.27, z); redondo(x, z, 0.1); };
    const letrero = (x, z, giro, w, h, y, pintar) => {
      const cv = document.createElement('canvas'); cv.width = w * 128; cv.height = h * 128; pintar(cv.getContext('2d'), cv.width, cv.height);
      const g = grupo(x, z, giro); cil(0.04, 0.04, y, 0x8c8f93, 0, y / 2, 0, g);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshLambertMaterial({ map: new THREE.CanvasTexture(cv), side: THREE.DoubleSide }));
      m.position.set(0, y + h / 2, 0); g.add(m); redondo(x, z, 0.12);
    };

    // el muro de ladrillo oscuro con tejadillo que cierra el hueco junto al estanco, con sus maceteros
    {
      const a = [-0.2, -59.6], b = [10.4, -49.3], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L;
      const nx = uz, nz = -ux, mx = (a[0] + b[0]) / 2, mz = (a[1] + b[1]) / 2; // n mira a la calle
      const cara = pintarFachada('muro', L, 3.3, 0.4);
      for (const s of [1, -1]) {
        const m = new THREE.Mesh(new THREE.PlaneGeometry(L, 3.7), new THREE.MeshLambertMaterial({ map: cara, alphaTest: 0.5 }));
        m.position.set(mx + nx * 0.19 * s, 1.85, mz + nz * 0.19 * s); m.rotation.y = Math.atan2(nx * s, nz * s); scene.add(m);
      }
      const giro = Math.atan2(nx, nz);
      pieza(new THREE.BoxGeometry(L, 3.3, 0.34), 0x7c2e20, mx, 1.65, mz).rotation.y = giro;
      pieza(new THREE.BoxGeometry(L + 0.1, 0.16, 0.8), 0xa8482f, mx, 3.42, mz).rotation.y = giro;
      tapia(a, b);
      for (let d = 1.2; d < L - 0.8; d += 1.9) {
        const x = a[0] + ux * d + nx * 0.45, z = a[1] + uz * d + nz * 0.45; // pegados al muro, sin estorbar
        pieza(new THREE.BoxGeometry(1.15, 0.45, 0.55), 0xeeebe2, x, 0.38, z).rotation.y = giro;
      }
    }

    // porche blanco con franja roja, junto al bar
    {
      const g = grupo(34.5, -28, -Math.atan2(0.6, 0.8)), W = 9, D = 4, H = 2.9;
      for (const x of [-W / 2, -W / 6, W / 6, W / 2]) for (const z of [-D / 2, D / 2]) {
        caja(0.26, H, 0.26, 0xf4f3ee, x, H / 2, z, g);
        redondo(34.5 + x * 0.8 - z * 0.6, -28 + x * 0.6 + z * 0.8, 0.18);
      }
      caja(W + 0.4, 0.45, D + 0.4, 0xf4f3ee, 0, H + 0.2, 0, g); caja(W + 0.46, 0.14, D + 0.46, 0xb8262c, 0, H + 0.12, 0, g);
    }

    // parterre de los plátanos con su valla de colores
    const P = [[29.5, -21], [37, -22], [50, -14.5], [46, -12.5], [29.5, -12.5]];
    suelo(P, 0.2, 0xb9a887, 'tierra');
    P.forEach((a, i) => { const b = P[(i + 1) % P.length]; franja(a, b, 0.25, 0.24, 0xe7e3d8); });
    for (let i = 0; i < 2 + 1; i++) { // lados norte y oeste
      const [a, b] = [[P[4], P[0]], [P[0], P[1]], [P[1], P[2]]][i];
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 0.28), giro = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      for (let k = 0; k <= n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n, color = [0x2456b0, 0xc92f2f, 0xc92f2f, 0x2f8a45][(k / 6 | 0 + i) % 4];
        caja(0.12, 0.85, 0.06, color, x, 0.62, z).rotation.y = giro;
        if (k % 6 === 0) caja(0.14, 1.0, 0.14, 0x2f8a45, x, 0.7, z);
      }
      for (const y of [0.45, 0.85]) caja(L, 0.08, 0.05, 0xc92f2f, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2).rotation.y = giro;
      tapia(a, b);
    }
    for (const [x, z] of [[33, -18.5], [40, -17], [45.5, -15]]) platano(x, z);
    banco(35, -23.5, -Math.atan2(-1, 7.5) + Math.PI); banco(40, -13.6, 0);
    farol(31.5, -23.5); farol(47, -18.5);
    for (const [x, z] of [[29.5, -10], [28, -36.5], [3, -73]]) macetero(x, z);

    // la tapia de azulejos con reja de la casa de la esquina
    {
      const a = [20.2, -5], b = [22.2, -16], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 128; const c = cv.getContext('2d');
      for (let x = 0; x < 1024; x += 32) for (let y = 0; y < 128; y += 32) {
        c.fillStyle = '#eee9da'; c.fillRect(x, y, 31, 31);
        c.fillStyle = ['#2f66a8', '#d9a425', '#3f8f6a', '#2f66a8'][(x / 32 + y / 16) % 4]; c.beginPath(); c.arc(x + 16, y + 16, 10, 0, 7); c.fill();
        c.fillStyle = '#eee9da'; c.fillRect(x + 12, y + 12, 8, 8);
      }
      const tex = new THREE.CanvasTexture(cv), giro = -Math.atan2(b[1] - a[1], b[0] - a[0]);
      const muro = new THREE.Mesh(new THREE.BoxGeometry(L, 1.15, 0.28), new THREE.MeshLambertMaterial({ map: tex }));
      muro.position.set((a[0] + b[0]) / 2, 0.58, (a[1] + b[1]) / 2); muro.rotation.y = giro; scene.add(muro);
      for (let k = 0; k <= 44; k++) cil(0.02, 0.02, 0.75, 0x17181a, a[0] + (b[0] - a[0]) * k / 44, 1.52, a[1] + (b[1] - a[1]) * k / 44);
      caja(L, 0.05, 0.05, 0x17181a, (a[0] + b[0]) / 2, 1.9, (a[1] + b[1]) / 2).rotation.y = giro;
      for (const p of [a, b, [(a[0] + b[0]) / 2, (a[1] + b[1]) / 2]]) caja(0.45, 1.75, 0.45, 0xe8e0cc, p[0], 0.88, p[1]).rotation.y = giro;
      tapia(a, b);
    }
    bolardo(22.6, -8.6); bolardo(29.6, -8.4); bolardo(23.3, -5.4);
    letrero(22.4, -7, 0, 1.0, 0.75, 2.2, (c, w, h) => { // señal de calle residencial
      c.fillStyle = '#1c5fb8'; c.fillRect(0, 0, w, h); c.strokeStyle = '#fff'; c.lineWidth = 3; c.strokeRect(5, 5, w - 10, h - 10);
      c.fillStyle = '#fff';
      c.beginPath(); c.moveTo(70, 42); c.lineTo(96, 16); c.lineTo(122, 42); c.fill(); c.fillRect(78, 42, 36, 24);
      c.fillRect(14, 30, 40, 14); c.fillRect(22, 18, 24, 14); c.fillRect(18, 44, 8, 8); c.fillRect(42, 44, 8, 8);
      for (const [x, s] of [[36, 1], [62, 0.7]]) { c.beginPath(); c.arc(x, 60, 6 * s, 0, 7); c.fill(); c.fillRect(x - 4 * s, 66, 8 * s, 22 * s); }
    });

    // ---------- plaza Palacios ----------
    suelo(PALACIOS, 0.17, 0xb9b6b0, 'acera');
    PALACIOS.forEach((a, i) => {
      const b = PALACIOS[(i + 1) % PALACIOS.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, giro = -Math.atan2(uz, ux);
      // bordillo amarillo y murete de piedra, con paso en medio de cada lado
      const hueco = 1.4;
      for (const [d0, d1] of [[0, L / 2 - hueco], [L / 2 + hueco, L]]) {
        const n = Math.ceil((d1 - d0) / 2.2), s = (d1 - d0) / n;
        for (let k = 0; k < n; k++) {
          const d = d0 + s * (k + 0.5), x = a[0] + ux * d, z = a[1] + uz * d;
          caja(s + 0.02, 0.45, 0.42, k % 2 ? 0x8a7b68 : 0x9a8a74, x, 0.3, z).rotation.y = giro;
          caja(s + 0.02, 0.09, 0.5, 0xc9c5bd, x, 0.57, z).rotation.y = giro;
        }
        tapia([a[0] + ux * d0, a[1] + uz * d0], [a[0] + ux * d1, a[1] + uz * d1]);
      }
      franja([a[0] + uz * 0.55, a[1] - ux * 0.55], [b[0] + uz * 0.55, b[1] - ux * 0.55], 0.2, 0.15, 0xe0b52a);
    });
    const pino = (x, z, s) => {
      const g = grupo(x, z, x);
      cil(0.14 * s, 0.26 * s, 4.6 * s, 0x8a5a3e, 0, 2.3 * s, 0, g).rotation.z = 0.06;
      for (const [dx, dy, dz, r] of [[0, 5.4, 0, 2.2], [1.4, 5.0, 0.6, 1.5], [-1.4, 5.1, -0.4, 1.6], [0.2, 5.0, -1.4, 1.4]]) {
        const m = pieza(new THREE.IcosahedronGeometry(r * s, 1), 0x33572f, dx * s, dy * s, dz * s, g); m.scale.y = 0.55; m.castShadow = true;
      }
      redondo(x, z, 0.3);
    };
    for (const [x, z, s] of [[4.5, 7, 1.05], [21.5, 9, 1.15], [3.5, 14.5, 0.95], [23.5, 17.5, 1], [9, 17, 0.55]]) pino(x, z, s);
    for (const [w, y] of [[3.2, 0.3], [2.4, 0.6], [1.6, 0.9]]) caja(w, 0.3, w, 0xc7c2b8, 13.3, y, 11.7);
    cil(0.09, 0.12, 6, 0x8c9095, 13.3, 4, 11.7); caja(0.7, 0.14, 0.28, 0x55595e, 13.65, 7, 11.7); redondo(13.3, 11.7, 1.6);
    letrero(13.3, 12.62, 0, 0.55, 0.65, 2.6, (c, w, h) => {
      c.fillStyle = '#fff'; c.fillRect(0, 0, w, h); c.fillStyle = '#c0222a'; c.font = 'bold 11px system-ui'; c.textAlign = 'center';
      ['PROHIBIDO', 'JUGAR', 'AL BALÓN'].forEach((t, i) => c.fillText(t, w / 2, 24 + i * 19));
    });
    banco(8, 7.2, Math.PI - 0.12 + Math.PI); banco(18.5, 8.3, -0.12); banco(7, 16.4, Math.PI - 0.12); banco(20, 18.3, Math.PI - 0.12);
    farol(2.6, 5.6, 3.6); farol(25.5, 18.8, 3.6);

    // paso de cebra del lado oeste y coches aparcados
    { const ux = -0.2, uz = 0.98; for (let k = -2.2; k <= 2.3; k += 0.9) franja([-2.4 - uz * k - ux * 1.5, 12 + ux * k - uz * 1.5], [-2.4 - uz * k + ux * 1.5, 12 + ux * k + uz * 1.5], 0.5, 0.15, 0xecece6); }
    const coche = (x, z, giro, color) => {
      const g = grupo(x, z, giro);
      caja(1.75, 0.6, 4, color, 0, 0.66, 0, g); caja(1.62, 0.55, 2.1, 0x33414d, 0, 1.2, -0.25, g); caja(1.66, 0.08, 1.7, color, 0, 1.52, -0.3, g);
      for (const sx of [-0.82, 0.82]) for (const sz of [-1.3, 1.3]) caja(0.22, 0.62, 0.62, 0x15161a, sx, 0.33, sz, g);
      tapia([x - Math.sin(giro) * 2, z - Math.cos(giro) * 2], [x + Math.sin(giro) * 2, z + Math.cos(giro) * 2]);
    };
    coche(12, 22.6, 1.72, 0x7d2b2b); coche(19, 23.6, 1.72, 0xb9bdc2);
    // la bajada de la iglesia por Calle Toledo: a la derecha todo son tapias altas
    const tapiaAlta = (pts, alto, color, pie, teja) => {
      for (let i = 0; i + 1 < pts.length; i++) {
        const [a, b] = [pts[i], pts[i + 1]], n = Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / 3);
        for (let k = 0; k < n; k++) {
          const p = [a[0] + (b[0] - a[0]) * k / n, a[1] + (b[1] - a[1]) * k / n], q = [a[0] + (b[0] - a[0]) * (k + 1) / n, a[1] + (b[1] - a[1]) * (k + 1) / n];
          const banda = (y0, y1, c, m) => quad(trozo(p[0], p[1]), [p[0], y0, p[1]], [p[0], y1, p[1]], [q[0], y1, q[1]], [q[0], y0, q[1]], c, m);
          banda(0, 0.55, pie, 'revoco'); banda(0.55, alto, color, 'revoco'); banda(alto, alto + 0.14, teja);
        }
        meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
      }
    };
    tapiaAlta([[43, 62.3], [42, 58], [37.9, 40.9], [37.8, 39.7]], 4, 0xc4c0b5, 0x9d998f, 0x8a8478);
    tapiaAlta([[35.7, 30.6], [33.7, 22.9]], 3.8, 0xc4c0b5, 0x9d998f, 0x8a8478);
    tapiaAlta([[33.7, 22.9], [33, 20]], 3.1, 0x3d4146, 0x2f3236, 0x2b2b2b); // portón
    tapiaAlta([[33, 20], [30.8, 10.5], [28.5, -0.3]], 2.8, 0xf1efe8, 0x4c5054, 0xa4563a);
    // la palmera que asoma por detrás
    pieza(new THREE.CylinderGeometry(0.22, 0.34, 7, 8), 0x7a6248, 34.5, 3.5, 12);
    for (let k = 0; k < 9; k++) {
      const a = k * Math.PI * 2 / 9, hoja = pieza(new THREE.BoxGeometry(3, 0.07, 0.5), k % 2 ? 0x6f8a3c : 0x87a04a, 34.5 + Math.cos(a) * 1.35, 6.8, 12 + Math.sin(a) * 1.35);
      hoja.rotation.order = 'YXZ'; hoja.rotation.y = -a; hoja.rotation.z = -0.32;
    }
    // paso de cebra al final de la bajada
    for (let k = -2; k <= 2; k++) {
      const cx = 32.4 + k * 0.98, cz = 27.3 - k * 0.21, ux = 0.21 * 1.4, uz = 0.98 * 1.4, ax = 0.98 * 0.27, az = -0.21 * 0.27;
      quad(trozo(cx, cz), [cx - ux - ax, 0.1, cz - uz - az], [cx + ux - ax, 0.1, cz + uz - az], [cx + ux + ax, 0.1, cz + uz + az], [cx - ux + ax, 0.1, cz - uz + az], 0xeeeae0);
    }
  }

  return { preparar, crear, sinCalzada, ocupaPlaza };
})();
