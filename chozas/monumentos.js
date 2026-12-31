'use strict';
// Ayuntamiento e iglesia modelados a mano, colocados sobre su planta real.
// la nave de ladrillo de enfrente de la iglesia la dibuja este archivo (sigue chocando como edificio)
let naveLadrillo = false;
function prepararIglesia(edificios) {
  for (const [x, z] of [[51, 67], [68, 70]]) for (const e of edificios) {
    let d = false;
    for (let i = 0, j = e.r.length - 1; i < e.r.length; j = i++) { const [ax, az] = e.r[i], [bx, bz] = e.r[j]; if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d; }
    if (d) { e.tipo = 5; e.h = 6.3; naveLadrillo = true; }
  }
}
function crearMonumentos(scene, plazas, meter) {
  let semilla = 7; const rnd = () => (semilla = (semilla * 16807) % 2147483647) / 2147483647;
  function tex(w, h, dibujar, rx, ry) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; dibujar(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx || 1, ry || 1); t.anisotropy = 4; return t;
  }
  const piedras = (base, cols, n, s, ladrillo) => (g, w, h) => {
    g.fillStyle = base; g.fillRect(0, 0, w, h);
    for (let i = 0; i < n; i++) { g.fillStyle = cols[rnd() * cols.length | 0]; g.beginPath(); g.ellipse(rnd() * w, rnd() * h, s * (.5 + rnd()), s * (.4 + rnd() * .5), rnd(), 0, 7); g.fill(); }
    if (ladrillo) {
      g.fillStyle = '#a4664a';
      for (let y = 0; y < h; y += 64) for (let k = 0; k < 3; k++) for (let x = (k % 2) * 8; x < w; x += 18) g.fillRect(x, y + k * 5, 16, 4);
      for (let x = 0; x < w; x += 96) for (let y = 0; y < h; y += 6) g.fillRect(x + (y % 12 ? 0 : 5), y, 18, 4);
    }
  };
  const M = o => new THREE.MeshLambertMaterial(typeof o === 'number' ? { color: o } : o);
  const blanco = M({ color: 0xf2efe8, emissive: 0x2a2925 }), ladrillo = M(0x9a5638), piedra = M(0x8f8a82), madera = M(0x6e4324), oscuro = M(0x2a2523),
    hierro = M(0x222222), cristal = M(0x34404c), granito = M(0xc9c6bd), remate = M(0xd9bd72), pizarra = M(0x565d66);
  const crema = M({ map: tex(128, 128, piedras('#d8c9a6', ['#cdbd98', '#e2d5b5'], 120, 5), 3, 5) });
  const dibujoTeja = g => {
    g.fillStyle = '#b05c3c'; g.fillRect(0, 0, 64, 64);
    for (let x = 0; x < 64; x += 8) { g.fillStyle = '#8e4430'; g.fillRect(x, 0, 3, 64); g.fillStyle = '#c4714c'; g.fillRect(x + 4, 0, 2, 64); }
    g.fillStyle = '#0003'; for (let y = 0; y < 64; y += 16) g.fillRect(0, y, 64, 2);
  };
  const teja = (rx, ry) => M({ map: tex(64, 64, dibujoTeja, rx, ry), side: THREE.DoubleSide });
  const tejado = teja(10, 2), farol = new THREE.MeshBasicMaterial({ color: 0xffe9a8 });
  const mamposteria = M({ map: tex(256, 256, piedras('#b49a7c', ['#8f7d68', '#c9b595', '#a58c70', '#d2c2a4'], 420, 7, true)), side: THREE.DoubleSide });
  const tosca = M({ map: tex(128, 128, piedras('#a89b85', ['#857b6c', '#c4b8a0', '#968a76'], 170, 7), 2, 3) });

  const malla = (geo, m, x, y, z, p) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); p.add(o); return o; };
  const caja = (w, h, d, m, x, y, z, p) => malla(new THREE.BoxGeometry(w, h, d), m, x, y, z, p);
  const cil = (a, b, h, m, x, y, z, n, p) => malla(new THREE.CylinderGeometry(a, b, h, n || 10), m, x, y, z, p);
  // tejado a dos aguas, cumbrera en X
  function dosAguas(w, h, d, m, x, y, z, hastial, p) {
    const a = w / 2, b = d / 2;
    const v = [-a, 0, b, a, 0, b, a, h, 0, -a, 0, b, a, h, 0, -a, h, 0, a, 0, -b, -a, 0, -b, -a, h, 0, a, 0, -b, -a, h, 0, a, h, 0];
    const uv = [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1, 0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1];
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); malla(g, m, x, y, z, p);
    const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute([-a + .3, 0, b - .3, -a + .3, h, 0, -a + .3, 0, -b + .3, a - .3, 0, b - .3, a - .3, 0, -b + .3, a - .3, h, 0], 3));
    e.computeVertexNormals(); e.setAttribute('uv', new THREE.Float32BufferAttribute(new Array(12).fill(0), 2)); malla(e, hastial, x, y, z, p);
  }
  function hueco(g, x, y, w, h, m) { caja(w + .24, h + .2, .08, ladrillo, x, y, .04, g); caja(w, h, .1, m, x, y, .07, g); caja(.07, h, .12, madera, x, y, .08, g); }
  function balcon(g, x, y, w) {
    caja(w, .14, .8, piedra, x, y, .4, g); caja(w, .07, .07, hierro, x, y + 1, .78, g);
    for (let i = -w / 2; i <= w / 2 + .01; i += .22) caja(.04, 1, .04, hierro, x + i, y + .5, .78, g);
  }
  function farola(p, x, z, n) {
    cil(.08, .14, 3.6, hierro, x, 1.8, z, 8, p);
    for (let i = 0; i < n; i++) { const dx = n > 1 ? (i - 1) * .55 : 0, y = n > 1 && i === 1 ? 4.2 : 3.8; caja(.34, .4, .34, farol, x + dx, y, z, p); cil(0, .3, .25, hierro, x + dx, y + .32, z, 4, p); }
    if (n > 1) caja(1.2, .06, .06, hierro, x, 3.5, z, p);
  }
  const arco = (p, x, y, z, w, h, m, ry) => {
    const s = new THREE.Shape(); s.moveTo(-w / 2, 0); s.lineTo(w / 2, 0); s.lineTo(w / 2, h - w / 2); s.absarc(0, h - w / 2, w / 2, 0, Math.PI, false); s.lineTo(-w / 2, 0);
    const o = malla(new THREE.ShapeGeometry(s), m, x, y, z, p); o.rotation.y = ry; return o;
  };

  // ---------- AYUNTAMIENTO ----------
  // origen en el centro de la fachada, mirando a +z (hacia la plaza)
  const ay = new THREE.Group();
  ay.position.set(8.8, 0, -88.1); ay.rotation.y = -28.9 * Math.PI / 180; ay.scale.x = 33.6 / 36;
  caja(36, 7.4, 14.2, blanco, 0, 3.7, -7.1, ay); dosAguas(37, 2.6, 15.4, tejado, 0, 7.4, -7.1, blanco, ay);
  caja(36.2, .7, .12, piedra, 0, .35, .03, ay); caja(36.2, .35, .16, ladrillo, 0, 3.8, .05, ay); caja(36.2, .3, .2, ladrillo, 0, 7.2, .07, ay);
  for (let i = 0; i < 10; i++) { const x = -18 + i * 4; caja(.55, 7.4, .14, ladrillo, Math.max(-17.7, Math.min(17.7, x)), 3.7, .04, ay); }
  for (let i = 0; i < 9; i++) {
    const x = -16 + i * 4;
    if (i !== 4) hueco(ay, x, 1.75, 1.2, 2.7, oscuro);
    hueco(ay, x, 5.3, 1.15, 2.3, cristal);
    if (i < 3 || i > 5) balcon(ay, x, 4, 2);
  }
  balcon(ay, 0, 4, 11); hueco(ay, 0, 1.6, 1.7, 3, madera); caja(1.9, 1.2, .15, oscuro, -2, 2, .12, ay); caja(1.6, .95, .17, blanco, -2, 2, .13, ay);
  const tri = new THREE.Shape([new THREE.Vector2(-4.6, 0), new THREE.Vector2(4.6, 0), new THREE.Vector2(0, 2.7)]);
  malla(new THREE.ExtrudeGeometry(tri, { depth: .6, bevelEnabled: false }), blanco, 0, 7.35, -.3, ay);
  for (const s of [-1, 1]) caja(5.6, .25, 1.3, tejado, s * 2.35, 8.82, .05, ay).rotation.z = -s * .53;
  const lienzo = document.createElement('canvas'); lienzo.width = lienzo.height = 128; const texReloj = new THREE.CanvasTexture(lienzo);
  function reloj() {
    const g = lienzo.getContext('2d'), n = new Date();
    g.clearRect(0, 0, 128, 128); g.fillStyle = '#fbfaf4'; g.strokeStyle = '#8a4a30'; g.lineWidth = 8; g.beginPath(); g.arc(64, 64, 58, 0, 7); g.fill(); g.stroke(); g.strokeStyle = '#111';
    g.lineWidth = 2; for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; g.beginPath(); g.moveTo(64 + 44 * Math.sin(a), 64 - 44 * Math.cos(a)); g.lineTo(64 + 51 * Math.sin(a), 64 - 51 * Math.cos(a)); g.stroke(); }
    for (const [a, l, w] of [[(n.getHours() % 12 + n.getMinutes() / 60) / 12, 28, 7], [n.getMinutes() / 60, 44, 4]]) { g.lineWidth = w; g.beginPath(); g.moveTo(64, 64); g.lineTo(64 + l * Math.sin(a * 2 * Math.PI), 64 - l * Math.cos(a * 2 * Math.PI)); g.stroke(); }
    texReloj.needsUpdate = true;
  }
  reloj(); setInterval(reloj, 10000);
  malla(new THREE.CircleGeometry(.75, 32), new THREE.MeshBasicMaterial({ map: texReloj, transparent: true }), 0, 8.35, .32, ay);
  const bandera = (x, cols) => { cil(.04, .04, 2.6, hierro, x, 5.6, 1.2, 6, ay).rotation.x = .55; let y = 6.4; for (const [c, h] of cols) { caja(.08, h, .7, M(c), x, y - h / 2, 2, ay); y -= h; } };
  bandera(-2.6, [[0x26418f, 1.4]]); bandera(0, [[0xc60b1e, .35], [0xffc400, .7], [0xc60b1e, .35]]); bandera(2.6, [[0xa3143c, 1.4]]);
  for (const x of [-10, -6, 7, 11]) { caja(2, .1, .5, madera, x, .5, 1.4, ay); caja(2, .5, .08, madera, x, .85, 1.15, ay); caja(.1, .5, .45, hierro, x - .8, .25, 1.4, ay); caja(.1, .5, .45, hierro, x + .8, .25, 1.4, ay); }
  farola(ay, -15, 5, 3); farola(ay, 15, 5, 3);

  // ---------- IGLESIA (coordenadas del pueblo), como se ve hoy ----------
  const ig = new THREE.Group();
  // paño de ladrillo con cajones de piedra (una repetición = 4 x 4 m)
  const cajones = M({ map: tex(256, 256, g => {
    g.fillStyle = '#b57a55'; g.fillRect(0, 0, 256, 256);
    g.fillStyle = '#c99a75'; for (let y = 0; y < 256; y += 6) g.fillRect(0, y, 256, 1.5);
    for (let f = 0; f < 4; f++) for (let c = 0; c < 2; c++) {
      const x = 22 + c * 128 + (f % 2) * 6, y = f * 64 + 6;
      g.fillStyle = '#d8ccb2'; g.fillRect(x, y, 96, 40);
      for (let i = 0; i < 38; i++) { g.fillStyle = ['#a99a80', '#efe6d0', '#8f836e', '#c3b296'][rnd() * 4 | 0]; g.beginPath(); g.ellipse(x + 4 + rnd() * 88, y + 4 + rnd() * 32, 2 + rnd() * 4, 1.5 + rnd() * 3, rnd() * 3, 0, 7); g.fill(); }
    }
  }), side: THREE.DoubleSide });
  const sillar = (rx, ry) => M({ map: tex(128, 128, g => {
    g.fillStyle = '#8f8572'; g.fillRect(0, 0, 128, 128);
    for (let y = 0, f = 0; y < 128; y += 16, f++) for (let x = -(f % 2) * 11; x < 128; x += 22) { g.fillStyle = ['#b9ad93', '#a89c84', '#c8bda3', '#9d927d'][rnd() * 4 | 0]; g.fillRect(x + 1, y + 1, 20 - rnd() * 3, 14); }
  }, rx, ry), side: THREE.DoubleSide });
  const piedraT = sillar(2.2, 4), cal = M({ color: 0xe8e6df, emissive: 0x1e1d1a }), zocalo = M({ color: 0xf1efe9, emissive: 0x222120 }),
    tejaV = M({ map: tex(64, 64, dibujoTeja, 14, 2), color: 0xa5a684, side: THREE.DoubleSide }), tejaR = M({ map: tex(64, 64, dibujoTeja, 6, 1), side: THREE.DoubleSide }),
    enfoscado = M({ color: 0xcdb99a, side: THREE.DoubleSide }), cemento = M({ color: 0x8d877c, side: THREE.DoubleSide }),
    suelo1 = M({ color: 0xa49f92, side: THREE.DoubleSide }), suelo2 = M({ color: 0xa4604c, side: THREE.DoubleSide }), hoja = M(0x55713a), nido = M(0x6b563a);

  // triángulos sueltos (con su dibujo), para muros, suelos y tejados
  const suelta = (v, uv, m) => {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); malla(g, m, 0, 0, 0, ig);
  };
  const pano = (a, b, y0, y1, m, u0) => {
    const u = u0 || 0, v = u + Math.hypot(b[0] - a[0], b[1] - a[1]) / 4;
    suelta([a[0], y0, a[1], b[0], y0, b[1], b[0], y1, b[1], a[0], y0, a[1], b[0], y1, b[1], a[0], y1, a[1]], [u, y0 / 4, v, y0 / 4, v, y1 / 4, u, y0 / 4, v, y1 / 4, u, y1 / 4], m);
    return v;
  };
  const volumen = (pl, h, m, tapa) => {
    let u = 0; pl.forEach((a, i) => { u = pano(a, pl[(i + 1) % pl.length], 0, h, m, u); });
    for (const f of THREE.ShapeUtils.triangulateShape(pl.map(p => new THREE.Vector2(p[0], p[1])), []))
      suelta(f.flatMap(i => [pl[i][0], h, pl[i][1]]), f.flatMap(i => [pl[i][0] / 4, pl[i][1] / 4]), tapa || m);
  };
  // la nave, y por detrás las dependencias, más bajas
  volumen([[74.1, 114], [74, 105.1], [72.9, 105.1], [72.5, 101.2], [68.9, 99.2], [68.9, 96.1], [39.4, 96.8], [39.5, 103.6], [41, 114.9]], 9, cajones);
  volumen([[48.1, 114.4], [74.2, 113.9], [74.3, 117.1], [48.2, 119.9]], 4.2, enfoscado, tejaR);
  dosAguas(30, 3.6, 17.6, tejaV, 54.5, 9.02, 105.5, cajones, ig);

  // fachada principal (mira al norte): zócalo blanco, puerta de arco, ventanas y cruces de hierro
  const fa = new THREE.Group(); fa.position.set(54.15, 0, 96.45); fa.rotation.y = .0237; ig.add(fa);
  caja(29.5, 1.7, .12, zocalo, 0, .85, -.08, fa); caja(29.8, .3, .35, ladrillo, 0, 8.9, -.1, fa);
  arco(fa, -4, 0, -.16, 3.5, 4.9, ladrillo, Math.PI); arco(fa, -4, 0, -.19, 2.5, 4.3, M(0x4a2f1c), Math.PI); caja(.06, 4, .04, hierro, -4, 2, -.22, fa);
  for (const x of [-4, 9.5]) { caja(1.5, 1.8, .1, ladrillo, x, 6.6, -.08, fa); caja(1.1, 1.45, .1, cristal, x, 6.6, -.12, fa); caja(.06, 1.45, .04, hierro, x, 6.6, -.19, fa); caja(1.1, .06, .04, hierro, x, 6.6, -.19, fa); }
  for (const [x, y, t] of [[2, 4.9, 1], [3.1, 5.1, 1.35], [4.2, 4.9, 1], [10, 5.1, 1], [-9, 5.3, 1], [-12.5, 4.6, 1]]) { caja(.09, t, .06, hierro, x, y, -.12, fa); caja(t * .6, .09, .06, hierro, x, y + t * .18, -.12, fa); }
  caja(.85, 1, .08, zocalo, -6.6, 2.3, -.12, fa);
  caja(1.3, 1.4, 1.3, enfoscado, 0, 10.6, 3.6, fa); caja(1.7, .18, 1.7, tejaR, 0, 11.38, 3.6, fa);

  // costado de poniente, junto a la torre: arco cegado, ventanuco y cruces
  const po = new THREE.Group(); po.position.set(40.2, 0, 109.3); po.rotation.y = Math.atan2(-11.3, 1.5); ig.add(po);
  malla(new THREE.RingGeometry(1.4, 2, 20, 1, 0, Math.PI), ladrillo, 0, .9, .12, po);
  caja(.9, 1.1, .1, cristal, -3.6, 6.3, .08, po);
  for (const x of [-3, 0, 3]) { caja(.09, 1.1, .06, hierro, x, 4.6, .12, po); caja(.65, .09, .06, hierro, x, 4.8, .12, po); }

  // torre: sillería abajo, cuerpo encalado con las campanas, chapitel de pizarra y nido
  const tx = 36, tz = 100;
  caja(7.2, 13, 7.2, piedraT, tx, 6.5, tz, ig);
  for (const [y, w] of [[1, 7.6], [6.2, 7.4], [13.1, 7.7]]) caja(w, .35, w, piedra, tx, y, tz, ig);
  caja(6.6, 5, 6.6, cal, tx, 15.6, tz, ig); caja(6.9, .3, 6.9, piedra, tx, 18.15, tz, ig);
  caja(6.2, 6, 6.2, cal, tx, 21.2, tz, ig); caja(7, .5, 7, cal, tx, 24.35, tz, ig);
  for (let k = 0; k < 4; k++) {
    const g = new THREE.Group(); g.position.set(tx, 0, tz); g.rotation.y = k * Math.PI / 2; ig.add(g);
    for (const x of [-1.3, 1.3]) { arco(g, x, 19.6, 3.12, 1.1, 2.9, oscuro, 0); cil(.22, .42, .6, hierro, x, 20.5, 3.18, 8, g); }
    for (const x of [-2.95, 0, 2.95]) caja(.3, 5.8, .14, zocalo, x, 21.1, 3.12, g);
    for (const x of [-3.1, -1.05, 1.05, 3.1]) caja(.28, 4.8, .14, zocalo, x, 15.6, 3.32, g);
  }
  const oeste = -Math.PI / 2;
  arco(ig, tx - 3.63, 0, tz + .3, 1.9, 3.1, M(0x4a2f1c), oeste); caja(.1, 1.3, 1.2, oscuro, tx - 3.63, 4.9, tz, ig); arco(ig, tx, 2.2, tz - 3.63, .9, 1.7, oscuro, Math.PI);
  cil(1.8, 4.7, 1.8, pizarra, tx, 25.5, tz, 4, ig).rotation.y = Math.PI / 4;
  caja(2.4, 2.8, 2.4, cal, tx, 27.6, tz, ig); caja(2.9, .25, 2.9, piedra, tx, 29.1, tz, ig);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; arco(ig, tx + 1.21 * Math.sin(a), 26.8, tz + 1.21 * Math.cos(a), .9, 1.9, oscuro, a); }
  cil(0, 1.8, 3.4, pizarra, tx, 30.9, tz, 8, ig); cil(.05, .05, 2.4, hierro, tx, 33.5, tz, 6, ig); malla(new THREE.SphereGeometry(.34, 10, 8), hierro, tx, 32.9, tz, ig); caja(1.1, .25, .05, hierro, tx, 34.2, tz, ig);
  cil(1.05, .6, .6, nido, tx + 1.5, 29.7, tz + .6, 9, ig);

  // atrio: suelo, camino de ladrillo hasta la puerta, tapia con verja y entradas
  const atrio = [[25, 119.2], [36, 85], [39.8, 79], [73.8, 83.4], [76, 95], [73, 100.6], [68.9, 99.2], [68.9, 96.1], [39.4, 96.8], [39.5, 103.6], [41, 114.9], [48.1, 114.4], [48.2, 119.6]];
  const trocear = (a, b, c, y, m, n) => {
    const lados = [[a, b, c], [b, c, a], [c, a, b]].map(([p, q, r]) => [Math.hypot(q[0] - p[0], q[1] - p[1]), p, q, r]).sort((s, t) => t[0] - s[0]);
    const [L, p, q, r] = lados[0];
    if (L > 4.5 && n < 9) { const med = [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2]; trocear(p, med, r, y, m, n + 1); trocear(med, q, r, y, m, n + 1); return; }
    suelta([a[0], y, a[1], b[0], y, b[1], c[0], y, c[1]], [a[0] / 4, a[1] / 4, b[0] / 4, b[1] / 4, c[0] / 4, c[1] / 4], m);
  };
  for (const f of THREE.ShapeUtils.triangulateShape(atrio.map(p => new THREE.Vector2(p[0], p[1])), [])) trocear(atrio[f[0]], atrio[f[1]], atrio[f[2]], .06, suelo1, 0);
  for (let z = 82; z < 96; z += 3.5) {
    const z1 = Math.min(z + 3.5, 96.5);
    trocear([48.6, z], [51.6, z], [51.6, z1], .09, suelo2, 0); trocear([48.6, z], [51.6, z1], [48.6, z1], .09, suelo2, 0);
  }
  const tramo = (a, b) => {
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]), n = Math.ceil(L / 3), en = d => [a[0] + (b[0] - a[0]) * d / L, a[1] + (b[1] - a[1]) * d / L], giro = Math.atan2(-(b[1] - a[1]), b[0] - a[0]);
    const barra = (d, y, w, h, fondo, m) => { const [x, z] = en(d); caja(w, h, fondo, m, x, y, z, ig).rotation.y = giro; };
    for (let i = 0; i < n; i++) { const d = (i + .5) * L / n; barra(d, .4, L / n, .8, .4, cemento); barra(d, 1.05, L / n, .06, .06, hierro); barra(d, 1.55, L / n, .06, .06, hierro); }
    for (let d = .2; d < L; d += .34) barra(d, 1.25, .05, .95, .05, hierro);
    if (meter) meter({ r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) });
  };
  const pilar = (x, z) => { caja(.65, 2.1, .65, piedra, x, 1.05, z, ig); cil(0, .5, .45, piedra, x, 2.3, z, 4, ig).rotation.y = Math.PI / 4; };
  const linea = (a, b, t) => [a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t];
  const nw = atrio[2], ne = atrio[3], g1 = linea(nw, ne, (48.3 - nw[0]) / (ne[0] - nw[0])), g2 = linea(nw, ne, (51.9 - nw[0]) / (ne[0] - nw[0]));
  const w1 = linea(atrio[0], atrio[1], .66), w2 = linea(atrio[0], atrio[1], .77);
  tramo([48.2, 119.6], atrio[0]); tramo(atrio[0], w1); tramo(w2, atrio[1]); tramo(atrio[1], nw); tramo(nw, g1); tramo(g2, ne); tramo(ne, atrio[4]); tramo(atrio[4], atrio[5]);
  for (const [x, z] of [g1, g2, w1, w2]) pilar(x, z);
  // cruz de granito, bancos, faroles y el árbol
  caja(1.6, .5, 1.6, granito, 64, .25, 87.5, ig); caja(1.1, .5, 1.1, granito, 64, .7, 87.5, ig); caja(.45, 3.8, .45, granito, 64, 2.8, 87.5, ig); caja(2.2, .45, .45, granito, 64, 3.9, 87.5, ig);
  for (const [x, z] of [[57, 95.5], [64, 95.3]]) { caja(1.9, .1, .5, madera, x, .5, z, ig); caja(1.9, .45, .08, madera, x, .85, z + .25, ig); caja(.1, .5, .45, hierro, x - .75, .25, z, ig); caja(.1, .5, .45, hierro, x + .75, .25, z, ig); }
  farola(ig, 46, 92, 1); farola(ig, 58, 89, 1); farola(ig, 72, 92, 1);
  cil(.18, .25, 2.2, madera, 70.5, 1.1, 87, 7, ig); for (const [x, y, z, r] of [[70.5, 3.2, 87, 1.7], [69.4, 2.8, 87.6, 1.1], [71.5, 3, 86.4, 1.1]]) malla(new THREE.SphereGeometry(r, 9, 7), hoja, x, y, z, ig);

  // enfrente, al otro lado de la calle: la nave larga de ladrillo con sus ventanitas y el portón
  if (naveLadrillo) {
    const ladr = (claro) => M({ map: tex(256, 256, g => {
      g.fillStyle = claro ? '#e3d3c4' : '#9c4f37'; g.fillRect(0, 0, 256, 256);
      for (let y = 0; y < 256; y += 8) for (let x = (y / 8 % 2) * 8; x < 256; x += 17) { g.fillStyle = (claro ? ['#c98b70', '#d9b7a3', '#e8ddd2', '#b9735a', '#efe7de'] : ['#a9573c', '#b4644a', '#8f4631', '#a05b44'])[rnd() * (claro ? 5 : 4) | 0]; g.fillRect(x, y, 15, 6); }
    }), side: THREE.DoubleSide });
    const rojo = ladr(false), claro = ladr(true), a = [43, 62], b = [77.7, 67], c = [74.1, 74.6], d = [44.9, 70.2], o = linea(a, d, .5), e = linea(b, c, .5), h = 6.3, H = 8.6;
    pano(a, b, 0, h, claro); pano(d, c, 0, h, claro); pano(a, d, 0, h, rojo); pano(b, c, 0, h, rojo);
    for (const [p, q, m] of [[a, d, o], [b, c, e]]) suelta([p[0], h, p[1], q[0], h, q[1], m[0], H, m[1]], [0, 0, 2, 0, 1, .6], rojo);
    for (const [p, q] of [[a, b], [d, c]]) suelta([p[0], h, p[1], q[0], h, q[1], e[0], H, e[1], p[0], h, p[1], e[0], H, e[1], o[0], H, o[1]], [0, 0, 1, 0, 1, 1, 0, 0, 1, 1, 0, 1], tejaR);
    const sur = new THREE.Group(); sur.position.set(d[0], 0, d[1]); sur.rotation.y = -Math.atan2(c[1] - d[1], c[0] - d[0]); ig.add(sur);
    const L = Math.hypot(c[0] - d[0], c[1] - d[1]);
    caja(L, 1.2, .1, cemento, L / 2, .6, .06, sur);
    for (let x = 1.6; x < L - .8; x += 2.2) { caja(1.1, 1.2, .08, ladrillo, x, 4.6, .05, sur); caja(.8, .9, .1, oscuro, x, 4.55, .07, sur); caja(1, .7, .08, ladrillo, x, 2.3, .05, sur); caja(.8, .5, .1, oscuro, x, 2.27, .07, sur); }
    const pt = new THREE.Group(); pt.position.set(o[0], 0, o[1]); pt.rotation.y = Math.atan2(-(d[1] - a[1]), d[0] - a[0]) + Math.PI; ig.add(pt);
    const fuera = Math.sin(pt.rotation.y) < 0 ? 1 : -1;
    caja(3.4, 3.4, .1, M(0x5a3222), 0, 1.7, .07 * fuera, pt); caja(.08, 3.4, .04, hierro, 0, 1.7, .14 * fuera, pt); caja(1, 1.2, .1, oscuro, 0, 5, .07 * fuera, pt);
  }

  // ---------- una sola malla por material, para que vaya fluido ----------
  const porMaterial = new Map();
  for (const grupo of [ay, ig]) {
    grupo.updateMatrixWorld(true);
    grupo.traverse(o => {
      if (!o.isMesh) return;
      const g = o.geometry.index ? o.geometry.toNonIndexed() : o.geometry.clone();
      g.applyMatrix4(o.matrixWorld);
      if (!porMaterial.has(o.material)) porMaterial.set(o.material, { p: [], n: [], u: [] });
      const d = porMaterial.get(o.material);
      for (const v of g.attributes.position.array) d.p.push(v);
      for (const v of g.attributes.normal.array) d.n.push(v);
      for (const v of g.attributes.uv.array) d.u.push(v);
    });
  }
  for (const [mat, d] of porMaterial) {
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(d.p, 3));
    g.setAttribute('normal', new THREE.Float32BufferAttribute(d.n, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(d.u, 2));
    const o = new THREE.Mesh(g, mat); o.castShadow = o.receiveShadow = true; scene.add(o);
  }

  // empedrado de la plaza
  const suelo = M({ map: tex(128, 128, g => {
    g.fillStyle = '#a98a70'; g.fillRect(0, 0, 128, 128);
    for (let y = 0; y < 128; y += 8) for (let x = (y / 8 % 2) * 8; x < 128; x += 16) { g.fillStyle = ['#c29c80', '#b98f74', '#c7a68a'][rnd() * 3 | 0]; g.fillRect(x, y, 15, 7); }
  }, .25, .25), side: THREE.DoubleSide });
  for (const r of plazas) {
    const g = new THREE.ShapeGeometry(new THREE.Shape(r.map(([x, z]) => new THREE.Vector2(x, z))));
    malla(g, suelo, 0, .03, 0, scene).rotation.x = Math.PI / 2;
  }
}
