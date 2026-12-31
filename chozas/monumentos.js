'use strict';
// Ayuntamiento e iglesia modelados a mano, colocados sobre su planta real.
function crearMonumentos(scene, plazas) {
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

  // ---------- IGLESIA (coordenadas del pueblo) ----------
  const ig = new THREE.Group();
  const nave = [[48.1, 114.5], [48.2, 119.9], [74.3, 117.1], [74, 105.1], [72.9, 105.1], [72.5, 101.2], [68.9, 99.2], [68.9, 96.1], [39.4, 96.8], [39.5, 103.6], [41, 114.9]];
  // muros con el dibujo a escala real (4 m por repetición) y tapa a la altura del alero
  {
    const p = [], uv = []; let u = 0;
    nave.forEach(([ax, az], i) => {
      const [bx, bz] = nave[(i + 1) % nave.length], L = Math.hypot(bx - ax, bz - az), v = u + L / 4;
      p.push(ax, 0, az, bx, 0, bz, bx, 9, bz, ax, 0, az, bx, 9, bz, ax, 9, az);
      uv.push(u, 0, v, 0, v, 2.25, u, 0, v, 2.25, u, 2.25); u = v;
    });
    for (const f of THREE.ShapeUtils.triangulateShape(nave.map(([x, z]) => new THREE.Vector2(x, z)), []))
      for (const i of f) { p.push(nave[i][0], 9, nave[i][1]); uv.push(nave[i][0] / 4, nave[i][1] / 4); }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals();
    malla(g, mamposteria, 0, 0, 0, ig);
  }
  dosAguas(30, 4, 17, teja(14, 2), 54.5, 9.02, 105.5, tosca, ig);
  caja(29.5, 1.6, .2, piedra, 54.1, .8, 96.3, ig).rotation.y = .024;
  arco(ig, 50, 0, 96.2, 3, 4.6, ladrillo, Math.PI); arco(ig, 50, 0, 96.17, 2.3, 4.2, M(0x4a2f1c), Math.PI); caja(1, .9, .1, cristal, 50, 6, 96.3, ig);
  const tx = 36, tz = 100;
  caja(7.2, 13, 7.2, tosca, tx, 6.5, tz, ig); caja(6.8, 5, 6.8, crema, tx, 15.5, tz, ig); caja(7.2, .35, 7.2, remate, tx, 18.1, tz, ig);
  caja(6.4, 6, 6.4, crema, tx, 21, tz, ig); caja(7.3, .6, 7.3, remate, tx, 24.2, tz, ig);
  for (let k = 0; k < 4; k++) {
    const g = new THREE.Group(); g.position.set(tx, 0, tz); g.rotation.y = k * Math.PI / 2; ig.add(g);
    for (const x of [-1.35, 1.35]) arco(g, x, 19.5, 3.22, 1.1, 3.05, oscuro, 0);
    for (const x of [-3.05, 0, 3.05]) caja(.3, 5.8, .15, crema, x, 21, 3.22, g);
  }
  cil(1.9, 5, 3, pizarra, tx, 26, tz, 4, ig).rotation.y = Math.PI / 4;
  caja(2.6, 3, 2.6, crema, tx, 28.8, tz, ig); caja(3, .3, 3, remate, tx, 30.4, tz, ig);
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2; arco(ig, tx + 1.31 * Math.sin(a), 28, tz + 1.31 * Math.cos(a), .9, 2, oscuro, a); }
  cil(0, 2.1, 4, pizarra, tx, 32.5, tz, 8, ig); cil(.06, .06, 2.6, hierro, tx, 35.5, tz, 6, ig); malla(new THREE.SphereGeometry(.4, 10, 8), hierro, tx, 35, tz, ig); caja(1, .1, .1, hierro, tx, 36.3, tz, ig);
  // cruz de granito y farol delante de la puerta
  caja(1.4, .8, 1.4, granito, 46, .4, 90, ig); caja(.55, 5, .55, granito, 46, 3.3, 90, ig); caja(2.8, .55, .55, granito, 46, 4.8, 90, ig); farola(ig, 54, 93, 1);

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
