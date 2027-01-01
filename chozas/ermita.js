'use strict';
// La ermita: a la salida de la plaza del Ayuntamiento, por la calle Cristo, hacia el Gorrudama.
// Fachada blanca con espadaña y campana, zócalo de granito, pilastras y portón de madera en arco.
const ERMITA = (() => {
  const A = [-28.6, -87], B = [-20.7, -79.6];   // línea de la fachada sobre las casas del Catastro
  function preparar(edificios) {
    for (const e of edificios) {
      if (!(Math.hypot(e.cx + 31.8, e.cz + 80) < 2.5 || Math.hypot(e.cx + 31, e.cz + 70) < 4)) continue;
      e.estilo = { nombre: 'ermita', tono: 0xf1f0ea, material: 'revoco', teja: 0xa8563a, zocalo: 0x9c9a95 };
      e.plantas = 2; e.h = 6.05;
    }
  }

  function crear({ scene, cartel }) {
    const dx = B[0] - A[0], dz = B[1] - A[1], L = Math.hypot(dx, dz), n = [dz / L, -dx / L];   // n mira a la calle
    const g = new THREE.Group();
    g.position.set((A[0] + B[0]) / 2 + n[0] * 0.5, 0, (A[1] + B[1]) / 2 + n[1] * 0.5);
    g.rotation.y = Math.atan2(n[0], n[1]);
    scene.add(g);
    const S = 0.018, X = px => (px - 450) * S, Y = py => (820 - py) * S;   // medidas sacadas de la foto, en píxeles
    const L_ = c => new THREE.MeshLambertMaterial({ color: c, emissive: c, emissiveIntensity: 0.28 });
    const blanco = L_(0xf1f0ea), gris = L_(0xd7d8d6), granito = L_(0x9c9a95), hierro = L_(0x2a2a2c), bronce = L_(0x5a4632);
    const pon = (geo, mat, x, y, z) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; g.add(m); return m; };
    const caja = (x0, x1, y0, y1, z, fondo, mat) => pon(new THREE.BoxGeometry(X(x1) - X(x0), Y(y0) - Y(y1), fondo), mat, (X(x0) + X(x1)) / 2, (Y(y0) + Y(y1)) / 2, z);

    // silueta con las curvas y el hueco de la campana
    const traza = (p, mx, my) => {
      p.moveTo(mx(205), my(820)); p.lineTo(mx(205), my(500));
      for (const [x, y] of [[250, 500], [250, 385], [232, 385], [232, 366], [262, 366]]) p.lineTo(mx(x), my(y));
      p.quadraticCurveTo(mx(382), my(362), mx(390), my(285));
      for (const [x, y] of [[374, 285], [374, 268], [398, 268], [398, 232], [386, 232], [386, 220], [462, 196], [538, 220], [538, 232], [526, 232], [526, 268], [550, 268], [550, 285], [534, 285]]) p.lineTo(mx(x), my(y));
      p.quadraticCurveTo(mx(542), my(362), mx(662), my(366));
      for (const [x, y] of [[692, 366], [692, 385], [674, 385], [674, 500], [695, 500], [695, 820]]) p.lineTo(mx(x), my(y));
      p.closePath();
    };
    const hueco = (p, mx, my, r) => { p.moveTo(mx(440), my(315)); p.lineTo(mx(440), my(262)); p.absarc(mx(462), my(262), r, Math.PI, 0, true); p.lineTo(mx(484), my(315)); p.closePath(); };

    // el grueso del muro
    const forma = new THREE.Shape(); traza(forma, X, Y);
    const agujero = new THREE.Path(); agujero.moveTo(X(440), Y(315)); agujero.lineTo(X(440), Y(262)); agujero.absarc(X(462), Y(262), 22 * S, Math.PI, 0, true); agujero.lineTo(X(484), Y(315));
    forma.holes.push(agujero);
    pon(new THREE.ExtrudeGeometry(forma, { depth: 0.5, bevelEnabled: false }), blanco, 0, 0, -0.5);

    // la cara pintada
    const cv = document.createElement('canvas'); cv.width = 1000; cv.height = 1280;
    const c = cv.getContext('2d'), U = x => (x - 200) * 2, V = y => (y - 180) * 2;
    const rect = (x0, y0, x1, y1, color) => { c.fillStyle = color; c.fillRect(U(x0), V(y0), (x1 - x0) * 2, (y1 - y0) * 2); };
    const poli = (pts, color) => { c.fillStyle = color; c.beginPath(); pts.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](U(x), V(y))); c.fill(); };
    const arco = (x0, x1, yArco, y1, color) => { c.fillStyle = color; c.beginPath(); c.moveTo(U(x0), V(y1)); c.lineTo(U(x0), V(yArco)); c.arc(U((x0 + x1) / 2), V(yArco), x1 - x0, Math.PI, 0); c.lineTo(U(x1), V(y1)); c.fill(); };
    c.save(); c.beginPath(); traza(c, U, V); c.clip();
    rect(200, 180, 700, 820, '#f3f2ec');
    for (let i = 0; i < 2600; i++) rect(200 + (i * 137.5) % 500, 180 + (i * 61.8) % 640, 202 + (i * 137.5) % 500, 182 + (i * 61.8) % 640, i % 2 ? 'rgba(0,0,0,.025)' : 'rgba(255,255,255,.35)');
    // molduras de las curvas
    c.strokeStyle = '#cfd0cd'; c.lineWidth = 22; c.beginPath(); traza(c, U, V); c.stroke();
    // hornacina con la cruz, sus pilastrillas y el frontón
    poli([[412, 408], [473, 352], [534, 408]], '#cfd1cf'); poli([[430, 402], [473, 364], [516, 402]], '#eceae3'); rect(412, 408, 534, 420, '#c4c6c4');
    rect(420, 420, 446, 500, '#d3d5d3'); rect(500, 420, 526, 500, '#d3d5d3');
    arco(450, 496, 455, 500, '#b7b9b8'); arco(455, 491, 455, 497, '#8f9496');
    rect(470, 445, 476, 494, '#5a3a22'); rect(461, 458, 485, 463, '#5a3a22');
    // zócalo de granito
    rect(200, 728, 700, 820, '#9c9a95');
    for (let i = 0; i < 2200; i++) rect(200 + (i * 91.7) % 500, 728 + (i * 37.3) % 92, 202 + (i * 91.7) % 500, 730 + (i * 37.3) % 92, i % 3 ? '#88857f' : '#b7b4ae');
    // portón de madera en arco
    arco(394, 566, 645, 820, '#d9d9d4'); arco(402, 558, 645, 820, '#6b3a1e');
    c.save(); c.beginPath(); c.moveTo(U(402), V(820)); c.lineTo(U(402), V(645)); c.arc(U(480), V(645), 156, Math.PI, 0); c.lineTo(U(558), V(820)); c.clip();
    for (let y = 572; y < 815; y += 30) for (let x = 406; x < 556; x += 25) {
      rect(x + 2, y + 2, x + 22, y + 27, '#7d4624'); rect(x + 5, y + 5, x + 19, y + 24, '#5d3119'); rect(x + 10, y + 12, x + 14, y + 17, '#241309');
    }
    rect(478, 560, 482, 820, '#2b170b'); c.restore();
    rect(414, 678, 458, 712, '#f2efe2'); for (let i = 0; i < 4; i++) rect(418, 684 + i * 7, 452, 686 + i * 7, '#55504a');
    rect(438, 725, 452, 733, '#1d120a'); rect(506, 725, 520, 733, '#1d120a');
    // azulejo, placa de la calle y portero
    rect(605, 588, 647, 642, '#7a4a2a'); rect(609, 592, 643, 638, '#d9c9a0'); rect(622, 598, 630, 634, '#5a2f1c'); rect(614, 608, 638, 614, '#5a2f1c');
    rect(604, 646, 648, 668, '#cfc4a8'); c.fillStyle = '#4a3a28'; c.font = '600 20px system-ui,sans-serif'; c.textAlign = 'center'; c.fillText('ERMITA', U(626), V(662));
    rect(298, 574, 340, 596, '#7a4a2a'); c.fillStyle = '#f3e8c8'; c.font = '600 18px system-ui,sans-serif'; c.fillText('C/ Cristo', U(319), V(591));
    rect(214, 664, 232, 706, '#b9bcbc'); rect(218, 670, 228, 682, '#3a3d40');
    c.restore();
    c.save(); c.globalCompositeOperation = 'destination-out'; c.beginPath(); c.moveTo(U(440), V(315)); c.lineTo(U(440), V(262)); c.arc(U(462), V(262), 44, Math.PI, 0); c.lineTo(U(484), V(315)); c.fill(); c.restore();
    const tex = new THREE.CanvasTexture(cv);
    const cara = new THREE.Mesh(new THREE.PlaneGeometry(500 * S, 640 * S), new THREE.MeshLambertMaterial({ map: tex, alphaTest: 0.5, emissive: 0xffffff, emissiveMap: tex, emissiveIntensity: 0.24 }));
    cara.position.set(0, 320 * S, 0.012); g.add(cara);

    // relieve: cornisas, pilastras, remates y escalón
    caja(200, 700, 508, 524, 0.14, 0.3, blanco); caja(203, 697, 524, 536, 0.08, 0.18, gris); caja(206, 694, 494, 508, 0.07, 0.16, gris);
    for (const x of [246, 350, 572, 652]) { caja(x, x + 38, 550, 728, 0.07, 0.14, gris); caja(x - 5, x + 43, 550, 566, 0.1, 0.2, blanco); caja(x - 5, x + 43, 725, 820, 0.1, 0.2, granito); }
    caja(380, 544, 268, 280, 0.06, 0.16, gris); caja(232, 262, 364, 374, 0.06, 0.16, gris); caja(662, 692, 364, 374, 0.06, 0.16, gris);
    caja(205, 695, 820, 870, -0.2, 0.62, granito);   // cimiento, por la cuesta
    caja(392, 568, 812, 822, 0.35, 0.6, granito);     // escalón
    const marco = pon(new THREE.TorusGeometry(82 * S, 0.1, 8, 28, Math.PI), gris, X(480), Y(645), 0.04);
    marco.castShadow = false;
    // campana, yugo y cruz de hierro
    const campana = new THREE.LatheGeometry([[0.01, 0.55], [0.14, 0.52], [0.2, 0.4], [0.22, 0.14], [0.34, 0]].map(([r, y]) => new THREE.Vector2(r, y)), 16);
    pon(campana, bronce, X(462), Y(308), -0.1).material.side = THREE.DoubleSide;
    caja(440, 484, 262, 271, -0.1, 0.16, hierro);
    caja(460, 464, 150, 197, 0, 0.06, hierro); caja(448, 476, 164, 168, 0, 0.06, hierro);
    if (cartel) cartel('La ermita', g.position.x, 13.2, g.position.z, 7);
  }
  return { preparar, crear };
})();
