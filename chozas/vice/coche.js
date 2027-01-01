'use strict';
// Chozas Vice: el descapotable de EBM. Diseño propio, hecho entero aquí (carrocería por secciones).
function crearDescapotable() {
  const V = THREE.Vector3, coche = new THREE.Group();
  const pintura = new THREE.MeshPhysicalMaterial({ color: 0x0b1020, roughness: 0.34, metalness: 0.55, clearcoat: 1, clearcoatRoughness: 0.06, side: THREE.DoubleSide, envMapIntensity: 1.25 });
  const oro = new THREE.MeshStandardMaterial({ color: 0xd9a441, roughness: 0.24, metalness: 1, envMapIntensity: 1.3 });
  const negro = new THREE.MeshStandardMaterial({ color: 0x0c0c0e, roughness: 0.6, metalness: 0.1 });
  const goma = new THREE.MeshStandardMaterial({ color: 0x141416, roughness: 0.92 });
  const cromo = new THREE.MeshStandardMaterial({ color: 0xd8dde4, roughness: 0.12, metalness: 1 });
  const cuero = new THREE.MeshStandardMaterial({ color: 0x9a5a30, roughness: 0.55 });
  const cristal = new THREE.MeshPhysicalMaterial({ color: 0x9fd0e0, roughness: 0.03, metalness: 0.1, transparent: true, opacity: 0.22, side: THREE.DoubleSide, envMapIntensity: 2, depthWrite: false });
  const faro = new THREE.MeshStandardMaterial({ color: 0xcfd8e6, emissive: 0xfff2cc, emissiveIntensity: 0.35, roughness: 0.05, metalness: 0.7, envMapIntensity: 1.8 });
  const piloto = new THREE.MeshStandardMaterial({ color: 0x2a0004, emissive: 0xd0021c, emissiveIntensity: 0.75, roughness: 0.25 });
  const pon = (geo, mat, x, y, z, padre = coche) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = m.receiveShadow = true; padre.add(m); return m; };
  // curva suave por puntos [z, valor]
  const curva = p => z => {
    let i = 0; while (i < p.length - 2 && z > p[i + 1][0]) i++;
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)];
    const t = Math.max(0, Math.min(1, (z - b[0]) / (c[0] - b[0]))), m1 = (c[1] - a[1]) / (c[0] - a[0] || 1) * (c[0] - b[0]), m2 = (d[1] - b[1]) / (d[0] - b[0] || 1) * (c[0] - b[0]);
    const t2 = t * t, t3 = t2 * t;
    return (2 * t3 - 3 * t2 + 1) * b[1] + (t3 - 2 * t2 + t) * m1 + (-2 * t3 + 3 * t2) * c[1] + (t3 - t2) * m2;
  };
  const ancho = curva([[-2.3, 0.7], [-2.15, 0.88], [-1.4, 0.98], [-0.6, 0.93], [0.4, 0.93], [1.35, 0.97], [1.95, 0.87], [2.3, 0.62], [2.36, 0.42]]);
  const cintura = curva([[-2.3, 0.78], [-2.1, 0.9], [-1.35, 0.96], [-0.6, 0.86], [0.3, 0.86], [0.75, 0.9], [1.4, 0.84], [2.0, 0.66], [2.36, 0.5]]);
  const lomo = curva([[-2.3, 0.02], [-1.6, 0.04], [-1.0, 0.05], [0.6, 0.06], [1.4, 0.04], [2.36, 0.01]]);
  const EJE = 1.42, RUEDA = 0.37, PASO = 0.45;
  const bajo = z => {
    let y = z > 2.15 ? 0.24 + (z - 2.15) * 0.5 : z < -2.05 ? 0.26 - (z + 2.05) * 0.8 : 0.2;
    for (const e of [-EJE, EJE]) if (Math.abs(z - e) < PASO) y = Math.max(y, RUEDA + Math.sqrt(PASO * PASO - (z - e) ** 2));
    return y;
  };
  const HUECO = z => z > -0.98 && z < 0.62;
  // sección: media carrocería de abajo al centro hasta arriba al centro
  function seccion(z) {
    const w = ancho(z), yb = bajo(z), yt = Math.max(cintura(z), yb + 0.04), c = lomo(z);
    const y = v => Math.max(yb, Math.min(yt, v));
    const lado = [[0, yb], [w * 0.8, yb], [w * 0.95, yb + 0.02], [w * 0.99, y(0.42)], [w, y(0.58)], [w * 0.985, y(0.72)], [w * 0.955, yt - 0.012], [w * 0.9, yt + 0.012]];
    const arriba = HUECO(z)
      ? [[w * 0.84, yt + 0.004], [w * 0.8, yt - 0.06], [w * 0.78, 0.5], [w * 0.74, 0.34], [w * 0.4, 0.32], [0, 0.32]]
      : [[w * 0.8, yt + 0.03], [w * 0.66, yt + 0.035 + c * 0.4], [w * 0.5, yt + 0.03 + c * 0.8], [w * 0.34, yt + 0.03 + c], [w * 0.17, yt + 0.03 + c * 0.95], [0, yt + 0.03 + c * 0.9]];
    return lado.concat(arriba);
  }
  function loft(zs, cerrar) {
    const P = [], I = []; let n = 0;
    for (const z of zs) {
      const s = seccion(z), anillo = s.concat(s.slice(1, -1).reverse().map(([x, y]) => [-x, y]));
      n = anillo.length;
      for (const [x, y] of anillo) P.push(x, y, z);
    }
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < n; k++) {
      const a = i * n + k, b = i * n + (k + 1) % n, c = a + n, d = b + n;
      I.push(a, b, c, b, d, c);
    }
    if (cerrar) for (const [i, al] of [[0, true], [zs.length - 1, false]]) {
      const base = i * n, medio = P.length / 3; let sx = 0, sy = 0;
      for (let k = 0; k < n; k++) sy += P[(base + k) * 3 + 1];
      P.push(sx, sy / n, zs[i]);
      for (let k = 0; k < n; k++) { const a = base + k, b = base + (k + 1) % n; al ? I.push(medio, b, a) : I.push(medio, a, b); }
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals();
    return g;
  }
  const zs = []; for (let z = -2.3; z <= 2.3601; z += 0.04) zs.push(+z.toFixed(3));
  pon(loft(zs, true), pintura, 0, 0, 0);
  // tapas del habitáculo (salpicadero y trasera)
  for (const z of [-0.98, 0.62]) { const w = ancho(z); pon(new THREE.BoxGeometry(w * 1.6, cintura(z) - 0.32, 0.05), negro, 0, (cintura(z) + 0.32) / 2 - 0.01, z); }
  pon(new THREE.BoxGeometry(1.5, 0.12, 0.28), negro, 0, 0.8, 0.52);
  // líneas doradas: costado, faldón y borde del habitáculo
  const tubo = (pts, r, mat) => pon(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 3, r, 8, false), mat, 0, 0, 0);
  for (const s of [1, -1]) {
    const costado = [], faldon = [], borde = [];
    for (let z = -2.16; z <= 2.161; z += 0.12) costado.push(new V(s * ancho(z) * 0.988, Math.max(bajo(z) + 0.03, cintura(z) - 0.17), z));
    for (let z = -0.94; z <= 0.941; z += 0.13) faldon.push(new V(s * ancho(z) * 0.975, 0.255, z));
    for (let z = -1.0; z <= 0.651; z += 0.11) borde.push(new V(s * ancho(z) * 0.87, cintura(z) + 0.02, z));
    tubo(costado, 0.012, oro); tubo(faldon, 0.022, oro); tubo(borde, 0.022, cromo);
    for (const e of [-EJE, EJE]) { const a = []; for (let t = -1; t <= 1.001; t += 0.1) { const z = e + Math.sin(t * 1.4) * (PASO + 0.012); a.push(new V(s * (ancho(z) * 0.975 + 0.004), RUEDA + Math.cos(t * 1.4) * (PASO + 0.012), z)); } tubo(a, 0.016, negro); }
    // retrovisor y tirador
    const r = pon(new THREE.SphereGeometry(0.09, 16, 10), pintura, s * 1.02, 0.98, 0.56); r.scale.set(1.3, 0.75, 0.8);
    pon(new THREE.BoxGeometry(0.16, 0.025, 0.04), pintura, s * 0.92, 0.93, 0.56);
    pon(new THREE.BoxGeometry(0.018, 0.022, 0.16), cromo, s * 0.932, 0.74, -0.52);
    // faros, pilotos y escapes
    const f = pon(new THREE.SphereGeometry(0.08, 16, 10), faro, s * 0.47, 0.6, 2.235); f.scale.set(1.9, 0.38, 0.7); f.rotation.y = s * 0.5;
    pon(new THREE.BoxGeometry(0.4, 0.07, 0.05), piloto, s * 0.5, 0.73, -2.315);
    const es = pon(new THREE.CylinderGeometry(0.07, 0.07, 0.14, 16), cromo, s * 0.5, 0.3, -2.27); es.rotation.x = Math.PI / 2;
  }
  pon(new THREE.BoxGeometry(0.78, 0.15, 0.06), negro, 0, 0.36, 2.33);
  pon(new THREE.BoxGeometry(0.8, 0.03, 0.08), oro, 0, 0.255, 2.31);
  pon(new THREE.BoxGeometry(1.2, 0.1, 0.07), negro, 0, 0.33, -2.28);
  // parabrisas curvo con su marco
  const arriba = [], abajo = [];
  for (let i = 0; i <= 16; i++) { const u = i / 16 * 2 - 1; abajo.push(new V(u * 0.8, cintura(0.66) + 0.055 - 0.03 * u * u, 0.72 - 0.16 * u * u)); arriba.push(new V(u * 0.68, 1.25 - 0.05 * u * u, 0.36 - 0.14 * u * u)); }
  const pg = new THREE.BufferGeometry(), pp = [], pi = [];
  abajo.forEach((p, i) => { pp.push(p.x, p.y, p.z, arriba[i].x, arriba[i].y, arriba[i].z); if (i) { const a = i * 2 - 2; pi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } });
  pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setIndex(pi); pg.computeVertexNormals();
  pon(pg, cristal, 0, 0, 0).castShadow = false;
  tubo(arriba, 0.024, pintura); tubo(abajo, 0.018, negro); tubo([abajo[0], arriba[0]], 0.028, pintura); tubo([abajo[16], arriba[16]], 0.028, pintura);
  // asientos de cuero (respaldo bajo: la espalda del conductor se ve) y volante
  const redondo = (w, h, d, mat, x, y, z) => { const g = new THREE.BoxGeometry(w, h, d, 6, 6, 4), p = g.attributes.position, v = new V();
    const r = Math.min(w, h, d) * 0.45; for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i); const c = new V(Math.max(-w / 2 + r, Math.min(w / 2 - r, v.x)), Math.max(-h / 2 + r, Math.min(h / 2 - r, v.y)), Math.max(-d / 2 + r, Math.min(d / 2 - r, v.z))); v.sub(c).setLength(r).add(c); p.setXYZ(i, v.x, v.y, v.z); }
    g.computeVertexNormals(); return pon(g, mat, x, y, z); };
  for (const x of [0.4, -0.4]) {
    redondo(0.52, 0.14, 0.55, cuero, x, 0.53, -0.34);
    const resp = redondo(0.5, 0.4, 0.13, cuero, x, 0.69, -0.66); resp.rotation.x = -0.14;
    for (const dx of [-0.19, 0.19]) { const l = redondo(0.1, 0.36, 0.2, cuero, x + dx, 0.69, -0.63); l.rotation.x = -0.14; }
  }
  redondo(0.22, 0.22, 1.35, negro, 0, 0.5, -0.2);
  const volante = new THREE.Group(); volante.position.set(0.4, 0.9, 0.2); volante.rotation.x = -0.32; coche.add(volante);
  pon(new THREE.TorusGeometry(0.17, 0.022, 10, 32), negro, 0, 0, 0, volante);
  for (const a of [Math.PI / 2, -Math.PI / 2, Math.PI]) { const r = pon(new THREE.BoxGeometry(0.035, 0.16, 0.014), oro, Math.sin(a) * 0.085, Math.cos(a) * 0.085, 0, volante); r.rotation.z = -a; }
  const columna = pon(new THREE.CylinderGeometry(0.03, 0.03, 0.34, 10), negro, 0.4, 0.84, 0.35); columna.rotation.x = Math.PI / 2 - 0.32;
  // ruedas
  const ruedas = [];
  for (const [x, z] of [[0.86, EJE], [-0.86, EJE], [0.88, -EJE], [-0.88, -EJE]]) {
    const giro = new THREE.Group(), r = new THREE.Group(), s = Math.sign(x);
    giro.position.set(x, RUEDA, z); coche.add(giro); giro.add(r);
    const perfil = [[0.24, -0.14], [0.33, -0.15], [0.365, -0.11], [0.375, 0], [0.365, 0.11], [0.33, 0.15], [0.24, 0.14]].map(([a, b]) => new THREE.Vector2(a, b));
    pon(new THREE.LatheGeometry(perfil, 36), goma, 0, 0, 0, r).rotation.z = Math.PI / 2;
    pon(new THREE.CylinderGeometry(0.245, 0.245, 0.24, 32, 1, true), negro, 0, 0, 0, r).rotation.z = Math.PI / 2;
    pon(new THREE.TorusGeometry(0.245, 0.018, 8, 36), oro, s * 0.135, 0, 0, r).rotation.y = Math.PI / 2;
    for (let i = 0; i < 10; i++) { const a = i / 10 * 6.283, rayo = pon(new THREE.BoxGeometry(0.025, 0.23, 0.032), oro, s * 0.12, Math.cos(a) * 0.125, Math.sin(a) * 0.125, r); rayo.rotation.x = a + (i % 2 ? 0.14 : -0.14); }
    pon(new THREE.CylinderGeometry(0.06, 0.06, 0.05, 20), oro, s * 0.135, 0, 0, r).rotation.z = Math.PI / 2;
    ruedas.push({ giro, r, delante: z > 0 });
  }
  // EBM en las puertas y detrás
  const letrero = (w, h, cw, ch, dibuja) => {
    const cv = document.createElement('canvas'); cv.width = cw; cv.height = ch; dibuja(cv.getContext('2d'), cw, ch);
    const t = new THREE.CanvasTexture(cv); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8;
    return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.28, transparent: true, roughness: 0.25, metalness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 }));
  };
  const EBM = (g, w, h, tam) => {
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `italic 900 ${tam}px "Arial Black",Arial,Helvetica,sans-serif`;
    const o = g.createLinearGradient(0, h * 0.2, 0, h * 0.8); o.addColorStop(0, '#fff4c8'); o.addColorStop(0.5, '#f2c14e'); o.addColorStop(1, '#b57d1e');
    g.lineJoin = 'round'; g.lineWidth = 10; g.strokeStyle = '#1a1206'; g.strokeText('EBM', w / 2, h / 2); g.fillStyle = o; g.fillText('EBM', w / 2, h / 2);
  };
  for (const s of [1, -1]) {
    const m = letrero(0.76, 0.24, 760, 240, (g, w, h) => EBM(g, w, h, 190));
    m.position.set(s * 0.952, 0.55, -0.06); m.rotation.y = s * Math.PI / 2; coche.add(m);
  }
  const atras = letrero(0.6, 0.18, 600, 180, (g, w, h) => EBM(g, w, h, 140)); atras.position.set(0, 0.62, -2.345); atras.rotation.y = Math.PI; coche.add(atras);
  const placa = letrero(0.46, 0.11, 460, 110, (g, w, h) => { g.fillStyle = '#f4f4f0'; g.fillRect(0, 0, w, h); g.fillStyle = '#1245a8'; g.fillRect(0, 0, 44, h); g.fillStyle = '#111'; g.font = '800 70px Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EBM 2027', w / 2 + 18, h / 2 + 3); });
  placa.position.set(0, 0.44, -2.335); placa.rotation.y = Math.PI; coche.add(placa);
  return { coche, ruedas, volante, asiento: new V(0.4, 0.66, -0.4) };
}
