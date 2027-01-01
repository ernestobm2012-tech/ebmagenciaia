'use strict';
// La entrada del pueblo (Avenida de Madrid con el Camino de Illescas): la isleta de la fuente con sus tinajas,
// el cartel de «Chozas de Canales», la finca vallada y las casas de alrededor, cada una con su aspecto.
const ENTRADA = (() => {
  // el contorno de la isleta, entre las dos calles
  const ISLA = [[569, -174.4], [569, -182], [580, -183.6], [592.5, -186.2], [585, -181.5], [576, -177.2]];
  // qué casa es cada una: [x, z, radio, estilo]
  const CASAS = [
    [681, -168, 20, 'bloque'], [679, -188, 10, 'bloque'], [681, -196, 8, 'bloque'],   // los pisos de tres plantas con terrazas
    [650, -172, 11, 'salmon'], [655, -158, 7, 'salmon'],                              // los chalets rosados con la palmera
    [597, -162, 5, 'arcos'],                                                           // la casona blanca de ventanas verdes
    [586, -155, 4, 'ladrillo'], [612, -171, 5, 'ladrillo'], [558, -199, 6, 'ladrillo'] // las casas de ladrillo de enfrente
  ];
  const ESTILOS = {
    bloque: { tono: 0xe2bd6e, material: 'revoco', teja: 0x5d5a57, zocalo: 0x9a6247 },
    salmon: { tono: 0xe8b292, material: 'revoco', teja: 0xb4532f, zocalo: 0xcf9274 },
    arcos: { tono: 0xf5f3ee, material: 'revoco', teja: 0x8c4a34, zocalo: 0xbcb3a6 },
    ladrillo: { tono: 0xbd6544, material: 'ladrillo', teja: 0x9a7358, zocalo: 0xc9ab84 }
  };
  function preparar(edificios) {
    for (const e of edificios) {
      if (e.tipo !== 0) continue;
      const c = CASAS.find(([x, z, r]) => Math.hypot(e.cx - x, e.cz - z) < r);
      if (c) e.estilo = Object.assign({ nombre: c[3] }, ESTILOS[c[3]]);
    }
  }

  // ventanas propias de cada estilo (hueco(u, ancho, y0, y1, color, capa, material) lo pone juego.js)
  function fachada({ nombre }, { L, calle, base }, h, plantas, hueco) {
    if (nombre === 'bloque') {
      const n = Math.max(1, Math.floor(L / 3.4));
      for (let f = 0; f < plantas; f++) {
        const y = 0.35 + f * 2.85;
        if (y + 2.4 < base || y + 2.5 > h) continue;
        if (L > 3) for (let k = 0; k <= n; k++) hueco(Math.max(0.3, Math.min(L - 0.3, k * L / n)), 0.55, y - 0.35, y + 2.5, 0xb0714f, 0.5, 'ladrillo'); // las pilastras
        for (let k = 0; k < n; k++) {
          const u = (k + 0.5) * L / n, w = Math.min(2.1, L / n - 0.6);
          if (w < 0.8) continue;
          hueco(u, w + 0.16, y + 0.1, y + 2.25, 0x3a3f45, 1); hueco(u, w, y + 0.18, y + 2.17, 0x6d8698, 2, 'cristal'); hueco(u, 0.07, y + 0.18, y + 2.17, 0x3a3f45, 3);
        }
        if (f && calle && L > 3) { hueco(L / 2, L - 0.4, y - 0.12, y + 0.08, 0xd8d0c2, 5); hueco(L / 2, L - 0.5, y + 0.12, y + 1, 0x49606d, 7); hueco(L / 2, L - 0.5, y + 1, y + 1.07, 0xc9ced2, 8); }
      }
      return true;
    }
    if (nombre === 'arcos') {
      const n = Math.floor(L / 2.6);
      for (let k = 0; k < n; k++) {
        const u = (k + 0.5) * L / n;
        for (let f = 0; f < plantas; f++) {
          const y = 0.35 + f * 2.85;
          if (y + 2.4 < base || y + 2.5 > h) continue;
          hueco(u, 1.2, y + 0.7, y + 1.85, 0x2f6b49, 1);
          for (const [w, a, b] of [[1.08, 1.85, 2.02], [0.86, 2.02, 2.17], [0.52, 2.17, 2.28]]) hueco(u, w, y + a, y + b, 0x2f6b49, 1); // el medio punto
          hueco(u, 0.06, y + 0.7, y + 2.2, 0xe9e6dd, 3); hueco(u, 1.34, y + 0.58, y + 0.7, 0xc9c2b2, 3);
        }
      }
      return true;
    }
    return false; // los demás, ventanas normales
  }

  // texturas propias (las demás piezas usan el ladrillo, la piedra y la tierra de cada juego)
  function textura(pinta, rx = 1, ry = 1) {
    const c = document.createElement('canvas'); c.width = c.height = 256; pinta(c.getContext('2d'));
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  }
  let s = 91; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const manchas = (g, n, colores, r0, r1) => { for (let i = 0; i < n; i++) { g.fillStyle = colores[az() * colores.length | 0]; g.beginPath(); g.arc(az() * 256, az() * 256, r0 + az() * (r1 - r0), 0, 7); g.fill(); } };
  const oxido = g => {
    g.fillStyle = '#6a4130'; g.fillRect(0, 0, 256, 256);
    manchas(g, 160, ['rgba(140,72,34,.35)', 'rgba(52,32,26,.35)', 'rgba(170,94,42,.25)'], 6, 30);
    for (let i = 0; i < 40; i++) { g.fillStyle = 'rgba(40,24,18,.22)'; g.fillRect(az() * 256, az() * 120, 1 + az() * 3, 40 + az() * 140); }   // los chorretones
    manchas(g, 1400, ['rgba(215,130,60,.5)', 'rgba(30,18,14,.5)'], 0.6, 1.8);
  };
  const barroT = g => {
    g.fillStyle = '#b8704a'; g.fillRect(0, 0, 256, 256);
    manchas(g, 130, ['rgba(220,150,100,.28)', 'rgba(110,56,34,.28)', 'rgba(205,190,165,.16)'], 5, 26);
    for (let y = 8; y < 256; y += 17) { g.fillStyle = 'rgba(80,40,24,.3)'; g.fillRect(0, y, 256, 2); g.fillStyle = 'rgba(240,190,140,.22)'; g.fillRect(0, y + 2, 256, 2); }   // los anillos del torno
    manchas(g, 900, ['rgba(60,30,18,.45)', 'rgba(245,210,170,.35)'], 0.6, 1.6);
  };

  function crear({ scene, trozo, tri, quad, meter }) {
    const t = trozo(580, -180);
    const tapia = (a, b) => meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
    // un prisma sobre el suelo, de a hasta b
    const muro = (t_, a, b, ancho, y0, y1, color, mat) => {
      const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * ancho / 2, nz = (b[0] - a[0]) / L * ancho / 2;
      const p = [[a[0] + nx, a[1] + nz], [b[0] + nx, b[1] + nz], [b[0] - nx, b[1] - nz], [a[0] - nx, a[1] - nz]];
      p.forEach((q, i) => { const r = p[(i + 1) % 4]; quad(t_, [q[0], y0, q[1]], [q[0], y1, q[1]], [r[0], y1, r[1]], [r[0], y0, r[1]], color, mat); });
      quad(t_, [p[0][0], y1, p[0][1]], [p[1][0], y1, p[1][1]], [p[2][0], y1, p[2][1]], [p[3][0], y1, p[3][1]], color, mat);
    };
    // el césped de la isleta y el bordillo rojo y blanco
    const cx = 576, cz = -180;
    ISLA.forEach((a, i) => {
      const b = ISLA[(i + 1) % ISLA.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.max(1, Math.round(L / 0.9));
      tri(t, [cx, 0.16, cz], [b[0], 0.16, b[1]], [a[0], 0.16, a[1]], 0x86c47a, 'tierra');
      for (let k = 0; k < n; k++) {
        const p = j => [a[0] + (b[0] - a[0]) * j / n, a[1] + (b[1] - a[1]) * j / n];
        muro(t, p(k), p(k + 1), 0.34, 0, 0.3, k % 2 ? 0xf2efe8 : 0xc8352c, 'revoco');
      }
    });
    // la grava donde están las tinajas
    const GRAVA = [[573.5, -177], [575, -180.6], [583.5, -182.6], [585, -182]];
    for (let k = 1; k + 1 < GRAVA.length; k++) tri(t, ...[GRAVA[0], GRAVA[k + 1], GRAVA[k]].map(([x, z]) => [x, 0.22, z]), 0xb9a68a, 'tierra');

    // la fuente de ladrillo, con su hornacina y el pilón, mirando al oeste
    const fx = 573.4;
    muro(t, [fx, -181], [fx, -177.4], 0.8, 0, 2.5, 0xb4603c, 'ladrillo');
    muro(t, [fx, -181.15], [fx, -177.25], 0.95, 2.5, 2.72, 0xc9794f, 'ladrillo');
    const cara = fx - 0.43, z0 = -179.2;
    const arco = (r, x, color) => {
      quad(t, [x, 0.6, z0 - r], [x, 1.45, z0 - r], [x, 1.45, z0 + r], [x, 0.6, z0 + r], color, 'ladrillo');
      for (let k = 0; k < 10; k++) {
        const a = Math.PI * k / 10, b = Math.PI * (k + 1) / 10;
        tri(t, [x, 1.45, z0], [x, 1.45 + Math.sin(a) * r, z0 + Math.cos(a) * r], [x, 1.45 + Math.sin(b) * r, z0 + Math.cos(b) * r], color, 'ladrillo');
      }
    };
    arco(0.75, cara, 0xd4855a); arco(0.52, cara - 0.02, 0x8a4630);
    for (const [y, z] of [[0.95, -180.45], [1.75, -180.4], [0.95, -177.95], [1.75, -178]]) // las piedras labradas de los lados
      quad(t, [cara - 0.01, y - 0.22, z - 0.25], [cara - 0.01, y + 0.22, z - 0.25], [cara - 0.01, y + 0.22, z + 0.25], [cara - 0.01, y - 0.22, z + 0.25], 0xd6cbb2, 'piedra');
    muro(t, [fx - 1, -180], [fx - 1, -178.4], 0.65, 0, 0.55, 0xcfc8b8, 'piedra');
    quad(t, [fx - 1.25, 0.56, -179.9], [fx - 1.25, 0.56, -178.5], [fx - 0.75, 0.56, -178.5], [fx - 0.75, 0.56, -179.9], 0x6fb4d0, 'cristal');
    muro(t, [cara - 0.05, z0], [cara - 0.3, z0], 0.08, 1.05, 1.12, 0x4a4038, 'liso'); // el caño
    tapia([fx, -181], [fx, -177.4]); tapia([fx - 1, -180], [fx - 1, -178.4]);
    // los muros de acero oxidado, en zigzag
    const ACERO = [[574.2, -181.3], [578, -180.6], [579.4, -182.6], [584.4, -182.4]];
    const acero = new THREE.MeshLambertMaterial({ map: textura(oxido, 1.6, 0.8) });
    for (let i = 0; i + 1 < ACERO.length; i++) {
      const a = ACERO[i], b = ACERO[i + 1], m = new THREE.Mesh(new THREE.BoxGeometry(Math.hypot(b[0] - a[0], b[1] - a[1]) + 0.1, 1.85, 0.14), acero);
      m.position.set((a[0] + b[0]) / 2, 0.925, (a[1] + b[1]) / 2); m.rotation.y = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); m.castShadow = true; scene.add(m); tapia(a, b);
    }
    // las dos tinajas de barro, tumbadas
    const barro = new THREE.MeshLambertMaterial({ map: textura(barroT, 2, 1) }), boca = new THREE.MeshLambertMaterial({ color: 0x3a2115 });
    const perfil = [[0, -0.95], [0.3, -0.9], [0.62, -0.45], [0.74, 0.05], [0.62, 0.5], [0.34, 0.78], [0.3, 0.9], [0.4, 0.98]].map(([r, y]) => new THREE.Vector2(r, y));
    for (const [x, z, esc, giro] of [[576.6, -179.1, 1, 0.5], [581.6, -181.25, 0.82, -0.7]]) {
      const g = new THREE.Group(); g.position.set(x, 0.72 * esc, z); g.rotation.y = giro; g.scale.setScalar(esc); scene.add(g);
      const v = new THREE.Mesh(new THREE.LatheGeometry(perfil, 20), barro); v.rotation.z = 1.42; v.castShadow = true; g.add(v);
      const o = new THREE.Mesh(new THREE.CircleGeometry(0.31, 16), boca); o.position.set(-0.93, 0.14, 0); o.rotation.y = -Math.PI / 2; g.add(o);
      tapia([x - 0.7 * esc, z], [x + 0.7 * esc, z]);
    }
    // banco de piedra, poste de la bomba y la farola de dos faroles
    muro(t, [571.2, -175.6], [573.6, -175.9], 0.5, 0, 0.45, 0xcbc4b4, 'piedra');
    muro(t, [586, -183.1], [586.01, -183.1], 0.22, 0, 1.5, 0x6b4a2c, 'liso'); muro(t, [585.7, -183.1], [586.35, -183.1], 0.18, 1.05, 1.35, 0x4a3520, 'liso');
    const farola = (x, z) => {
      muro(t, [x, z], [x + 0.01, z], 0.16, 0, 6.2, 0x4d5055, 'liso'); tapia([x - 0.1, z], [x + 0.1, z]);
      for (const [y, dx] of [[6.2, -0.75], [4.6, 0.75]]) {
        muro(t, [x, z], [x + dx, z], 0.07, y - 0.05, y + 0.03, 0x4d5055, 'liso');
        muro(t, [x + dx - 0.25, z], [x + dx + 0.25, z], 0.5, y - 0.35, y - 0.12, 0x2f3236, 'liso');
        muro(t, [x + dx - 0.13, z], [x + dx + 0.13, z], 0.26, y - 0.48, y - 0.35, 0xffe9a8, 'cristalLuz');
      }
    };
    farola(575.4, -176.6);

    // señales: prohibido el paso en la punta oeste, 30 a la entrada y el cartel del pueblo
    const lienzo = (w, h, pinta) => { const c = document.createElement('canvas'); c.width = w; c.height = h; pinta(c.getContext('2d')); const tx = new THREE.CanvasTexture(c); tx.anisotropy = 4; return tx; };
    const senal = (x, z, giro, ancho, alto, y, tex, patas = 1) => {
      const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = giro; scene.add(g);
      const m = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshLambertMaterial({ map: tex, transparent: true, alphaTest: 0.5, side: THREE.DoubleSide, emissive: 0x333333, emissiveMap: tex }));
      m.position.y = y; g.add(m);
      for (const dx of patas > 1 ? [-ancho * 0.36, ancho * 0.36] : [0]) {
        const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, y - alto / 2 + 0.05, 6), new THREE.MeshLambertMaterial({ color: 0x9aa0a6 }));
        p.position.set(dx, (y - alto / 2) / 2, -0.03); g.add(p);
      }
    };
    const disco = (g, color, r) => { g.fillStyle = color; g.beginPath(); g.arc(64, 64, r, 0, 7); g.fill(); };
    senal(569.8, -175.6, -Math.PI / 2, 0.9, 0.9, 2.3, lienzo(128, 128, g => { disco(g, '#fff', 63); disco(g, '#c8251f', 58); g.fillStyle = '#fff'; g.fillRect(22, 52, 84, 24); }));
    const treinta = lienzo(128, 128, g => { disco(g, '#c8251f', 63); disco(g, '#fff', 48); g.fillStyle = '#111'; g.font = '800 60px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('30', 64, 68); });
    senal(634, -204, 1.1, 0.9, 0.9, 2.3, treinta);
    const cartel = lienzo(512, 192, g => {
      g.fillStyle = '#c8251f'; g.fillRect(0, 0, 512, 192); g.fillStyle = '#fff'; g.fillRect(16, 16, 480, 160);
      g.fillStyle = '#111'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '800 88px Arial'; g.fillText('CHOZAS', 256, 70); g.font = '800 46px Arial'; g.fillText('DE CANALES', 256, 140);
    });
    senal(706, -239.5, 1.1, 2.6, 0.98, 2.1, cartel, 2);
    for (const [x, z] of [[634, -204], [706, -239.5]]) tapia([x - 0.1, z], [x + 0.1, z]);

    // la finca de enfrente: tapia baja, postes blancos de hormigón y alambrada
    const FINCA = [[566, -193.2], [584, -194.6], [604, -197.6], [622, -200.5]];
    for (let i = 0; i + 1 < FINCA.length; i++) {
      const a = FINCA[i], b = FINCA[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.round(L / 3);
      muro(t, a, b, 0.25, 0, 0.55, 0xd9d4c8, 'revoco'); tapia(a, b);
      for (const y of [1.0, 1.4, 1.8]) muro(t, a, b, 0.025, y, y + 0.025, 0x8b9095, 'liso');
      for (let k = 0; k < n; k++) {
        const x = a[0] + (b[0] - a[0]) * k / n, z = a[1] + (b[1] - a[1]) * k / n;
        muro(t, [x - 0.14, z], [x + 0.14, z], 0.28, 0, 2.05, 0xeeebe2, 'revoco'); muro(t, [x - 0.18, z], [x + 0.18, z], 0.36, 2.05, 2.18, 0xd8d4ca, 'revoco');
      }
    }
    // los contenedores verdes de vidrio
    const verde = new THREE.MeshLambertMaterial({ color: 0x2f8f4e });
    for (const x of [598, 600.2]) {
      const z = -195 - (x - 598) * 0.15, m = new THREE.Mesh(new THREE.SphereGeometry(0.85, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.72), verde);
      m.position.set(x, 0.62, z + 0.9); m.castShadow = true; scene.add(m);
      tapia([x - 0.8, z + 0.9], [x + 0.8, z + 0.9]);
    }
    // la palmera de los chalets rosados y unos árboles de invierno en la finca
    const arbol = (x, z, alto, palmera) => {
      muro(t, [x, z], [x + 0.01, z], palmera ? 0.42 : 0.3, 0, alto, palmera ? 0x8a6b48 : 0x6d5844, 'liso'); tapia([x - 0.2, z], [x + 0.2, z]);
      for (let k = 0; k < (palmera ? 11 : 9); k++) {
        const a = k * 2.4, r = palmera ? 2.2 : 0.9 + (k % 3) * 0.5, y = palmera ? alto - 0.9 : alto + (k % 3) * 0.55;
        const p = [x + Math.cos(a) * r, palmera ? y + (k % 2) * 0.5 : y + 0.6, z + Math.sin(a) * r];
        if (palmera) { const nx = -Math.sin(a) * 0.4, nz = Math.cos(a) * 0.4, m = [x + Math.cos(a) * 1.2, alto + 0.6, z + Math.sin(a) * 1.2];
          tri(t, [x, alto, z], [m[0] + nx, m[1], m[2] + nz], p, 0x2f6b34, 'liso'); tri(t, [x, alto, z], p, [m[0] - nx, m[1], m[2] - nz], 0x3f7f3c, 'liso');
          tri(t, [x, alto, z], p, [m[0] + nx, m[1], m[2] + nz], 0x2f6b34, 'liso'); tri(t, [x, alto, z], [m[0] - nx, m[1], m[2] - nz], p, 0x3f7f3c, 'liso');
        } else muro(t, [x, z], p.filter((_, i) => i !== 1), 0.09, y - 0.5, y, 0x6d5844, 'liso');
      }
    };
    arbol(645, -193.5, 5.2, true);
    arbol(578, -202, 3.4); arbol(612, -208, 3.8); arbol(628, -214, 3);
  }

  return { preparar, fachada, crear, ISLA, UVA: [570.9, -177.6] };
})();
