'use strict';
const $ = id => document.getElementById(id);
const M = window.MAPA;
const pisos = new Map(); // superficies sobre las que se anda (se llena al final)
const pts = a => { const r = []; for (let i = 0; i < a.length; i += 2) r.push([a[i] / 10, a[i + 1] / 10]); return r; };
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

const renderer = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x9fd0f0);
scene.fog = new THREE.Fog(0xb9d9ee, 130, 520);
const camera = new THREE.PerspectiveCamera(62, 1, 0.5, 900);
function resize() { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize); resize();
const cielo = new THREE.HemisphereLight(0xdcefff, 0x8a7050, 0.75); scene.add(cielo);
const sol = new THREE.DirectionalLight(0xfff1d0, 0.65); sol.position.set(-40, 60, 25); scene.add(sol);
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
sol.castShadow = true; sol.shadow.mapSize.set(1024, 1024); sol.shadow.bias = -0.0015;
Object.assign(sol.shadow.camera, { left: -55, right: 55, top: 55, bottom: -55, near: 1, far: 200 });
scene.add(sol.target);

// ---------- geometría por parcelas de 160 m ----------
const CEL = 160, trozos = new Map();
function trozo(x, z) {
  const k = Math.floor(x / CEL) + ',' + Math.floor(z / CEL);
  if (!trozos.has(k)) trozos.set(k, {});
  return trozos.get(k);
}
const col = new THREE.Color();
// metros que ocupa cada repetición del dibujo
const ESCALA = { liso: 4, revoco: 3, ladrillo: 1.6, piedra: 2.4, teja: 2, asfalto: 5, acera: 2, tierra: 9, cristal: 4, cristalLuz: 4 };
const corta = (poli, eje, v, menor) => {
  const sale = [];
  for (let i = 0; i < poli.length; i++) {
    const p = poli[i], q = poli[(i + 1) % poli.length], dp = menor ? v - p[eje] : p[eje] - v, dq = menor ? v - q[eje] : q[eje] - v;
    if (dp >= 0) sale.push(p);
    if (dp * dq < 0) { const k = dp / (dp - dq); sale.push([p[0] + (q[0] - p[0]) * k, p[1], p[2] + (q[2] - p[2]) * k]); }
  }
  return sale;
};
function alSuelo(t, poli, color, mat) {
  const X0 = -1022.21, Z0 = -1154.45, P = mat === 'asfalto' || mat === 'acera' ? 2.5 : 5, rango = (eje, o) => { const v = poli.map(p => p[eje]); return [Math.floor((Math.min(...v) - o) / P), Math.floor((Math.max(...v) - o) / P)]; };
  const [i0, i1] = rango(0, X0), [j0, j1] = rango(2, Z0);
  for (let i = i0; i <= i1; i++) {
    const tira = corta(corta(poli, 0, X0 + i * P, false), 0, X0 + (i + 1) * P, true);
    if (tira.length < 3) continue;
    for (let j = j0; j <= j1; j++) {
      const q = corta(corta(tira, 2, Z0 + j * P, false), 2, Z0 + (j + 1) * P, true);
      for (let k = 1; k + 1 < q.length; k++) tri(t, q[0], q[k], q[k + 1], color, mat, 0);
    }
  }
}
// "fino": lado máximo de los triángulos. El suelo se trocea más para que calzada, acera y campo sigan igual la cuesta y no se atraviesen
function tri(t, a, b, c, color, mat = 'liso', fino = 11) {
  const lado = (p, q) => Math.hypot(q[0] - p[0], q[2] - p[2]);
  const l1 = lado(a, b), l2 = lado(b, c), l3 = lado(c, a), l = Math.max(l1, l2, l3);
  // lo que va tumbado a ras de suelo se corta por la cuadrícula del terreno (cada 5 m, y las calles cada 2,5): así todo sube y baja igual
  if (fino > 0 && a[1] === b[1] && b[1] === c[1] && a[1] > 0 && a[1] < 0.2) { alSuelo(t, [a, b, c], color, mat); return; }
  if (fino > 0 && l > fino) {
    const med = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2, (p[2] + q[2]) / 2];
    if (l === l1) { const m = med(a, b); tri(t, a, m, c, color, mat, fino); tri(t, m, b, c, color, mat, fino); }
    else if (l === l2) { const m = med(b, c); tri(t, a, b, m, color, mat, fino); tri(t, a, m, c, color, mat, fino); }
    else { const m = med(c, a); tri(t, a, b, m, color, mat, fino); tri(t, m, b, c, color, mat, fino); }
    return;
  }
  col.set(color);
  const d = t[mat] || (t[mat] = { p: [], c: [], u: [] });
  d.p.push(...a, ...b, ...c);
  const ux = b[0] - a[0], uy = b[1] - a[1], uz = b[2] - a[2], vx = c[0] - a[0], vy = c[1] - a[1], vz = c[2] - a[2];
  const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
  const h = Math.hypot(nx, nz), plano = Math.abs(ny) > h * 4, e = ESCALA[mat];
  for (const q of [a, b, c]) {
    d.c.push(col.r, col.g, col.b);
    if (plano) d.u.push(q[0] / e, q[2] / e);
    else d.u.push((q[0] * -nz + q[2] * nx) / (h || 1) / e, q[1] * (Math.abs(ny) > h * 0.3 ? 2.2 : 1) / e);
  }
}
const quad = (t, a, b, c, d, color, mat) => { tri(t, a, b, c, color, mat); tri(t, a, c, d, color, mat); };

// ---------- edificios ----------
const PAREDES = [0xf2ead8, 0xe9d9b8, 0xd9a878, 0xc9825f, 0xf6f1e8, 0xe6c79a, 0xb96f52, 0xefe0c0];
const TEJAS = [0xb4532f, 0xa8492b, 0xc0623a, 0x99452c];
const edificios = [];
let iglesia = null, ayunto = null;
for (const [tipo, plano, plantas, tejado, ref] of M.b) {
  const r = pts(plano);
  let area = 0, cx = 0, cz = 0;
  r.forEach((p, i) => { const q = r[(i + 1) % r.length]; area += p[0] * q[1] - q[0] * p[1]; cx += p[0]; cz += p[1]; });
  if (area < 0) r.reverse();
  cx /= r.length; cz /= r.length; area = Math.abs(area) / 2;
  const xs = r.map(p => p[0]), zs = r.map(p => p[1]);
  const e = { tipo, r, cx, cz, area, ref, tejado, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) };
  e.plantas = plantas || (tipo === 3 ? 2 : rnd() < 0.3 ? 1 : 2);
  e.h = tipo === 1 ? 11 : tipo === 2 ? 8 : tipo === 3 ? Math.max(5, e.plantas * 3) : 0.35 + e.plantas * 2.85;
  if (tipo === 1) iglesia = e; if (tipo === 2) ayunto = e;
  edificios.push(e);
}

// rejilla para choques
const REJ = 24, rejilla = new Map();
function meter(e) {
  for (let i = Math.floor((e.x0 - 2) / REJ); i <= Math.floor((e.x1 + 2) / REJ); i++)
    for (let j = Math.floor((e.z0 - 2) / REJ); j <= Math.floor((e.z1 + 2) / REJ); j++) {
      const k = i + ',' + j; if (!rejilla.has(k)) rejilla.set(k, []); rejilla.get(k).push(e);
    }
}
edificios.forEach(meter);
const cerca = (x, z) => rejilla.get(Math.floor(x / REJ) + ',' + Math.floor(z / REJ)) || [];
function dentroDe(r, x, z) {
  let d = false;
  for (let i = 0, j = r.length - 1; i < r.length; j = i++) {
    const [ax, az] = r[i], [bx, bz] = r[j];
    if ((az > z) !== (bz > z) && x < (bx - ax) * (z - az) / (bz - az) + ax) d = !d;
  }
  return d;
}
const ocupado = (x, z) => cerca(x, z).some(e => x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1 && dentroDe(e.r, x, z));
function chocar(pos, radio) {
  for (let vuelta = 0; vuelta < 2; vuelta++) for (const e of cerca(pos.x, pos.z)) {
    if (pos.x < e.x0 - radio || pos.x > e.x1 + radio || pos.z < e.z0 - radio || pos.z > e.z1 + radio) continue;
    let mejor = 1e9, mx = 0, mz = 0;
    for (let i = 0; i < e.r.length; i++) {
      const [ax, az] = e.r[i], [bx, bz] = e.r[(i + 1) % e.r.length];
      const dx = bx - ax, dz = bz - az;
      const s = Math.max(0, Math.min(1, ((pos.x - ax) * dx + (pos.z - az) * dz) / (dx * dx + dz * dz || 1)));
      const px = ax + dx * s, pz = az + dz * s, d = Math.hypot(pos.x - px, pos.z - pz);
      if (d < mejor) { mejor = d; mx = px; mz = pz; }
    }
    const dentro = dentroDe(e.r, pos.x, pos.z);
    if (!dentro && mejor >= radio) continue;
    const s = dentro ? -1 : 1, d = mejor || 0.001;
    pos.x = mx + (pos.x - mx) / d * s * radio;
    pos.z = mz + (pos.z - mz) / d * s * radio;
  }
}

// ---------- calles por rejilla (para saber qué fachada da a la calle) ----------
const calles = M.r.map(([nombre, ancho, plano]) => ({ nombre, ancho, p: pts(plano) }));
// el de detrás del campo de fútbol no es una calle: es un camino de tierra
for (const c of calles) if (!c.nombre && c.p.some(p => Math.hypot(p[0] - 630.4, p[1] - 249.2) < 1)) c.ancho = 3.8;
const tramos = new Map();
for (const c of calles) for (let i = 0; i + 1 < c.p.length; i++) {
  const [ax, az] = c.p[i], [bx, bz] = c.p[i + 1], m = 26;
  for (let x = Math.floor((Math.min(ax, bx) - m) / REJ); x <= Math.floor((Math.max(ax, bx) + m) / REJ); x++)
    for (let z = Math.floor((Math.min(az, bz) - m) / REJ); z <= Math.floor((Math.max(az, bz) + m) / REJ); z++) {
      const k = x + ',' + z; if (!tramos.has(k)) tramos.set(k, []); tramos.get(k).push([ax, az, bx, bz, c.ancho]);
    }
}
function cercaCalle(x, z, margen) {
  return (tramos.get(Math.floor(x / REJ) + ',' + Math.floor(z / REJ)) || []).some(([ax, az, bx, bz, ancho]) => {
    const dx = bx - ax, dz = bz - az;
    const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    return Math.hypot(x - ax - dx * s, z - az - dz * s) < ancho / 2 + margen;
  });
}
const alturaEn = (x, z, yo) => cerca(x, z).reduce((h, e) => e !== yo && x > e.x0 && x < e.x1 && z > e.z0 && z < e.z1 && dentroDe(e.r, x, z) ? Math.max(h, e.h) : h, 0);

// cada tramo de fachada: qué tiene delante y si da a la calle
for (const e of edificios) e.caras = e.r.map((p, i) => {
  const q = e.r[(i + 1) % e.r.length], dx = q[0] - p[0], dz = q[1] - p[1], L = Math.hypot(dx, dz);
  if (L < 0.05) return null;
  const ux = dx / L, uz = dz / L, ox = uz, oz = -ux;
  let base = 1e9;
  for (const f of [0.2, 0.5, 0.8]) base = Math.min(base, alturaEn(p[0] + dx * f + ox * 0.3, p[1] + dz * f + oz * 0.3, e));
  const calle = base === 0 && L > 2 && cercaCalle(p[0] + dx / 2 + ox * 3, p[1] + dz / 2 + oz * 3, 7);
  return { p, q, L, ux, uz, ox, oz, base, calle, tiendas: [] };
});

PLAZA.preparar(edificios);
CULTURA.preparar(edificios);
PISTAS.preparar(edificios);
prepararIglesia(edificios);
ENTRADA.preparar(edificios);
ERMITA.preparar(edificios);

// ---------- comercios (con el nombre cambiado) ----------
const TOLDOS = [0xb8322a, 0x1f6b4f, 0x1f4f86, 0xc98512, 0x6b3b7a, 0x2b2f33];
function rotulo(texto, color) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 80;
  const g = cv.getContext('2d');
  g.fillStyle = '#' + color.toString(16).padStart(6, '0'); g.fillRect(0, 0, 512, 80);
  g.strokeStyle = '#f4e6c0'; g.lineWidth = 4; g.strokeRect(7, 7, 498, 66);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 50; do { g.font = `800 ${s}px Georgia,serif`; s -= 2; } while (g.measureText(texto).width > 476);
  g.fillText(texto, 256, 43);
  return new THREE.CanvasTexture(cv);
}
const tiendas = [];
(M.c || []).forEach(([nombre, x, z], n) => {
  if (nombre === 'Bar Pilata' || nombre === 'Coja Rurel' || nombre === 'Formacia') return; // su rótulo va pintado en la fachada
  let mejor = null, nota_ = 1e9;
  for (const e of edificios) {
    if (e.tipo === 1 || e.tipo === 2 || e.tipo === 5 || x < e.x0 - 60 || x > e.x1 + 60 || z < e.z0 - 60 || z > e.z1 + 60) continue;
    for (const c of e.caras) {
      if (!c || !c.calle || c.L < 3.2) continue;
      const w = Math.min(4.4, c.L - 0.3), dx = x - c.p[0], dz = z - c.p[1];
      let u = Math.max(w / 2 + 0.1, Math.min(c.L - w / 2 - 0.1, dx * c.ux + dz * c.uz));
      // no pisar otro comercio en la misma fachada
      const libre = v => v - w / 2 >= 0 && v + w / 2 <= c.L && !c.tiendas.some(t => Math.abs(t.u - v) < (t.w + w) / 2 + 0.2);
      if (!libre(u)) u = [u - w - 0.3, u + w + 0.3].find(libre);
      if (u === undefined) continue;
      const d = Math.hypot(c.p[0] + c.ux * u - x, c.p[1] + c.uz * u - z);
      if (d < nota_) { nota_ = d; mejor = { c, u, w }; }
    }
  }
  if (!mejor) return;
  const { c, u, w } = mejor, color = TOLDOS[n % TOLDOS.length];
  c.tiendas.push({ u, w, color });
  const px = c.p[0] + c.ux * u + c.ox * 0.22, pz = c.p[1] + c.uz * u + c.oz * 0.22;
  const sp = new THREE.Mesh(new THREE.PlaneGeometry(w, w * 80 / 512 + 0.08), new THREE.MeshBasicMaterial({ map: rotulo(nombre, color) }));
  sp.position.set(px, 2.95, pz); sp.rotation.y = Math.atan2(c.ox, c.oz); scene.add(sp);
  tiendas.push({ nombre, x: px, z: pz, ox: c.ox, oz: c.oz });
});

// ---------- fachadas y tejados ----------
const mezcla = (a, b, f) => col.set(a).lerp(new THREE.Color(b), f).getHex();
for (const ed of edificios) {
  const { tipo, r, cx, cz, area, h, plantas, caras } = ed;
  if (tipo === 1 || tipo === 2) continue;
  if (tipo === 5) continue;
  const t = trozo(cx, cz);
  let s = ed.ref || (rnd() * 9972 | 0) + 1; const az = () => (s = (s * 16807) % 2147483647) / 2147483647; az(); az();
  const est = ed.estilo;
  const pared = tipo === 3 ? 0xcfd2d4 : PAREDES[az() * PAREDES.length | 0];
  const teja = est ? est.teja : tipo === 3 ? 0x9aa0a6 : ed.tejado != null ? mezcla(ed.tejado, TEJAS[az() * TEJAS.length | 0], 0.55) : TEJAS[az() * TEJAS.length | 0];
  const az_ = az(), material = tipo === 3 ? 'liso' : az_ < 0.55 ? 'revoco' : az_ < 0.82 ? 'ladrillo' : 'piedra';
  const tono = material === 'ladrillo' ? [0xc4704a, 0xb05f40, 0xcf8660][az() * 3 | 0] : material === 'piedra' ? [0xd8c6a4, 0xc9b690][az() * 2 | 0] : pared;
  const marco = [0xfbf7ee, 0x6b4a32, 0xfbf7ee, 0x3f5f46][az() * 4 | 0], portal = [0x6b4128, 0x3f5f46, 0x7a2f28, 0x2f4a63][az() * 4 | 0];
  let puerta = false;
  // los chalets de la zona de Rumanía y Valladolid: ladrillo anaranjado, garaje blanco y tejadillo
  const barrio = tipo === 0 && cx < -60 && cz > 320;
  for (const c of caras) {
    if (!c || c.base >= h - 0.3) continue;   // pared pegada a otra casa: no se ve
    const { p, q, L, ux, uz, base } = c;
    quad(t, [p[0], base, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], base, q[1]], barrio ? 0xffa878 : est ? est.tono : tono, barrio ? 'ladrillo' : est ? est.material : material);
    if (!base && !barrio) quad(t, [p[0], 0, p[1]], [p[0], 0.55, p[1]], [q[0], 0.55, q[1]], [q[0], 0, q[1]], est ? est.zocalo : 0x9c8a74, 'piedra');
    quad(t, [p[0], h - 0.22, p[1]], [p[0], h, p[1]], [q[0], h, q[1]], [q[0], h - 0.22, q[1]], 0x8e5a40);
    if (c.propia) continue;   // fachada dibujada aparte (plaza.js)
    const hueco = (u, ancho, y0, y1, color, sep, mat) => {
      const ax = p[0] + ux * (u - ancho / 2) + c.ox * 0.04 * sep, a_ = p[1] + uz * (u - ancho / 2) + c.oz * 0.04 * sep;
      const bx = ax + ux * ancho, bz = a_ + uz * ancho;
      quad(t, [ax, y0, a_], [ax, y1, a_], [bx, y1, bz], [bx, y0, bz], color, mat);
    };
    const vidrio = () => az() < 0.34 ? 'cristalLuz' : 'cristal';
    if (est && (est.nombre === 'ermita' || ENTRADA.fachada(est, c, h, plantas, hueco))) continue;
    for (const s_ of c.tiendas) {
      hueco(s_.u, s_.w, 0, 2.45, 0x2a2f33, 1);
      hueco(s_.u - s_.w * 0.3, s_.w * 0.34, 0.6, 2.3, 0x88a9bd, 2, 'cristalLuz');
      hueco(s_.u + s_.w * 0.3, s_.w * 0.34, 0.6, 2.3, 0x88a9bd, 2, 'cristalLuz');
      hueco(s_.u, Math.min(1.1, s_.w * 0.24), 0, 2.3, 0x6f8fa3, 2, 'cristalLuz');
      const x0 = p[0] + ux * (s_.u - s_.w / 2), z0 = p[1] + uz * (s_.u - s_.w / 2), x1 = x0 + ux * s_.w, z1 = z0 + uz * s_.w;
      quad(t, [x0, 2.68, z0], [x1, 2.68, z1], [x1 + c.ox * 0.75, 2.42, z1 + c.oz * 0.75], [x0 + c.ox * 0.75, 2.42, z0 + c.oz * 0.75], s_.color);
    }
    const n = Math.floor(L / (c.calle ? 3.2 : 4.6));
    for (let k = 0; k < n; k++) {
      const u = (k + 0.5) * L / n;
      for (let f = 0; f < plantas; f++) {
        const y = 0.35 + f * 2.85;
        if (y + 2.4 < base || y + 2.5 > h) continue;
        if (!f && c.tiendas.some(s_ => Math.abs(s_.u - u) < s_.w / 2 + 0.8)) continue;
        if (!f && c.calle && !puerta) {
          puerta = true; hueco(u, 1.5, 0, 2.5, 0xf4efe4, 1); hueco(u, 1.2, 0, 2.3, portal, 2); hueco(u, 0.05, 0, 2.3, 0x1d1712, 3);
          if (barrio) { // tejadillo sobre la puerta
            const x0 = p[0] + ux * (u - 1.1), z0 = p[1] + uz * (u - 1.1), x1 = p[0] + ux * (u + 1.1), z1 = p[1] + uz * (u + 1.1);
            quad(t, [x0, 3, z0], [x1, 3, z1], [x1 + c.ox * 0.85, 2.55, z1 + c.oz * 0.85], [x0 + c.ox * 0.85, 2.55, z0 + c.oz * 0.85], 0xb4532f, 'teja');
          }
          continue;
        }
        if (barrio && !f && c.calle) { // garaje
          const w = Math.min(2.5, L / n - 0.4);
          hueco(u, w + 0.16, 0, 2.42, 0x8e5a40, 1); hueco(u, w, 0, 2.34, 0xf4f4f1, 2);
          for (let y_ = 0.45; y_ < 2.3; y_ += 0.45) hueco(u, w, y_, y_ + 0.03, 0xc9cbc8, 3);
          continue;
        }
        hueco(u, 1.35, y + 0.75, y + 2.15, marco, 1); hueco(u, 1.1, y + 0.87, y + 2.03, 0x5b7f96, 2, vidrio());
        if (!c.calle) continue;
        hueco(u, 0.07, y + 0.87, y + 2.03, marco, 3); hueco(u, 1.5, y + 0.65, y + 0.77, 0xd8d0c0, 3);
        if (f === 1 && k % 2 === 0) {
          hueco(u, 2, y + 0.55, y + 0.7, 0x9c9488, 4);
          for (let b = -0.9; b <= 0.91; b += 0.36) hueco(u + b, 0.05, y + 0.7, y + 1.45, 0x222222, 6);
          hueco(u, 1.9, y + 1.43, y + 1.5, 0x222222, 6);
        }
      }
    }
  }
  // tejado
  const anillo = r.map(p => new THREE.Vector2(p[0], p[1]));
  const mTejado = tipo === 3 ? 'liso' : 'teja';
  const tapa = (lista, y, color) => {
    for (const f of THREE.ShapeUtils.triangulateShape(lista, []))
      tri(t, ...f.map(i => [lista[i].x, y, lista[i].y]), color, mTejado);
  };
  if (tipo !== 3 && area > 18 && area < 420 && r.length <= 10) {
    const dentro = anillo.map(v => new THREE.Vector2(v.x + (cx - v.x) * 0.62, v.y + (cz - v.y) * 0.62));
    const alto = Math.min(1.9, Math.sqrt(area) * 0.16), teja2 = mezcla(teja, 0x000000, 0.1);
    anillo.forEach((v, i) => {
      const j = (i + 1) % anillo.length;
      quad(t, [v.x, h, v.y], [dentro[i].x, h + alto, dentro[i].y], [dentro[j].x, h + alto, dentro[j].y], [anillo[j].x, h, anillo[j].y], i % 2 ? teja : teja2, 'teja');
    });
    tapa(dentro, h + alto, teja);
  } else tapa(anillo, h, teja);
}

// ---------- muros de los patios (según las parcelas) ----------
const pared_ = (a, b) => { const e = { r: [a, b], x0: Math.min(a[0], b[0]), x1: Math.max(a[0], b[0]), z0: Math.min(a[1], b[1]), z1: Math.max(a[1], b[1]) }; meter(e); };
for (const [x1, z1, x2, z2, puerta, ref] of M.t || []) {
  if (CAMPO.dentro((x1 + x2) / 20, (z1 + z2) / 20)) continue;
  const a = [x1 / 10, z1 / 10], b = [x2 / 10, z2 / 10], t = trozo(a[0], a[1]);
  const alto = 2 + (ref % 3) * 0.15, mat = ['revoco', 'revoco', 'ladrillo', 'piedra'][ref % 4];
  const color = mat === 'ladrillo' ? 0xb86a48 : mat === 'piedra' ? 0xcbb894 : [0xf0e8d6, 0xe4cfa8, 0xd9b08a][ref % 3];
  const banda = (y0, y1, col_, m_) => quad(t, [a[0], y0, a[1]], [a[0], y1, a[1]], [b[0], y1, b[1]], [b[0], y0, b[1]], col_, m_);
  if (puerta) {
    banda(0, 2.1, [0x5a3b28, 0x2f4a3a, 0x3b4048][ref % 3]);
    const L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1, nx = -(b[1] - a[1]) / L * 0.05, nz = (b[0] - a[0]) / L * 0.05;
    for (const s of [-1, 1]) for (let k = 1; k < 6; k++) {
      const x = a[0] + (b[0] - a[0]) * k / 6 + nx * s, z = a[1] + (b[1] - a[1]) * k / 6 + nz * s, ex = (b[0] - a[0]) / L * 0.03, ez = (b[1] - a[1]) / L * 0.03;
      quad(t, [x - ex, 0.1, z - ez], [x - ex, 2, z - ez], [x + ex, 2, z + ez], [x + ex, 0.1, z + ez], 0x1f1b18);
    }
  } else {
    banda(0, alto, color, mat);
    banda(alto, alto + 0.16, 0x9a4a30);
  }
  pared_(a, b);
}

// ---------- centro comercial y parques ----------
const centro = crearCentro({ scene, quad, trozo, meter, edificios });
const pieza = (geo, color, x, y, z, padre = scene) => {
  const m = new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ color }));
  m.position.set(x, y, z); padre.add(m); return m;
};
const colegio = crearColegio({ scene, quad, trozo, meter, edificios, pieza });
for (const [nombre, [x, z]] of colegio.entradas) tiendas.push({ nombre, x, z, ox: 0.998, oz: 0.068 });
crearParques({ scene, quad, trozo, meter, pieza, cercaCalle, zonas: M.a.filter(z => (z[0] === 'p' || z[0] === 'y') && !pts(z[2]).some(([x, zz]) => x > 15 && x < 65 && zz > -45 && zz < -5)).map(z => ({ r: pts(z[2]), juegos: z[0] === 'y' })) });
tiendas.push({ nombre: 'C.C. La Pocheca', x: centro.entrada[0], z: centro.entrada[1], ox: -0.777, oz: -0.6295 });

PLAZA.crear({ scene, quad, trozo, meter, pieza });
CULTURA.crear({ scene, quad, trozo, meter, pieza });
PISTAS.crear({ scene, quad, trozo, meter, pieza });
CAMPO.crear({ scene, quad, trozo, meter, pieza });
ENTRADA.crear({ scene, trozo, tri, quad, meter });
for (const [nombre, x, z] of [['Bar Pilata', 29, -40], ['Coja Rurel', 20, -47], ['Formacia', 20, -31]]) tiendas.push({ nombre, x, z, ox: 0, oz: 1 });

// ---------- suelo, calles y zonas ----------
const granoSuelo = document.createElement('canvas'); granoSuelo.width = granoSuelo.height = 256;
{ const g = granoSuelo.getContext('2d'); g.fillStyle = '#c9b584'; g.fillRect(0, 0, 256, 256);
  const tonos = ['#bda770', '#d3c193', '#a9a262', '#c2ae7c', '#97955a'];
  for (let i = 0; i < 2600; i++) { g.fillStyle = tonos[rnd() * tonos.length | 0]; g.fillRect(rnd() * 256, rnd() * 256, 2 + rnd() * 5, 2 + rnd() * 5); } }
const texSuelo = new THREE.CanvasTexture(granoSuelo); texSuelo.wrapS = texSuelo.wrapT = THREE.RepeatWrapping; texSuelo.repeat.set(300, 260);
const geoSuelo = new THREE.PlaneGeometry(4200, 3600, 350, 300); geoSuelo.rotateX(-Math.PI / 2); geoSuelo.translate(0, -0.22, 0);
// el campo va en cuadros de 12 m: donde en medio el terreno queda más hondo, se baja para que no tape las calles
{
  const p = geoSuelo.attributes.position, idx = geoSuelo.index, baja = new Float32Array(p.count);
  for (let i = 0; i < idx.count; i += 3) {
    const v = [idx.getX(i), idx.getX(i + 1), idx.getX(i + 2)], x = v.map(k => p.getX(k)), z = v.map(k => p.getZ(k)), h = x.map((q, k) => RELIEVE(q, z[k]));
    let sobra = 0;
    for (let a = 0; a <= 4; a++) for (let b = 0; a + b <= 4; b++) {
      const u = a / 4, w = b / 4, r = 1 - u - w;
      sobra = Math.max(sobra, h[0] * r + h[1] * u + h[2] * w - RELIEVE(x[0] * r + x[1] * u + x[2] * w, z[0] * r + z[1] * u + z[2] * w));
    }
    for (const k of v) if (sobra > baja[k]) baja[k] = sobra;
  }
  for (let k = 0; k < p.count; k++) p.setY(k, p.getY(k) - baja[k]);
}
const suelo = new THREE.Mesh(geoSuelo, new THREE.MeshLambertMaterial({ map: texSuelo }));
suelo.receiveShadow = true;
scene.add(suelo);
const COLZONA = { p: 0x86b05a, d: 0xc56b47, z: 0xd8d0c0, c: 0xbfa66c, h: 0x9fae5e, y: 0xe2b873 };
M.a.forEach(([k, , plano], n) => {
  const lista = pts(plano).map(p => new THREE.Vector2(p[0], p[1]));
  if (k === 'd' && lista.some(p => CAMPO.dentro(p.x, p.y))) return; // el campo de fútbol lo dibuja campo.js
  const bajo = k === 'c' || k === 'h', y = bajo ? -0.03 : 0.004 + (n % 17) * 0.0004;
  for (const f of THREE.ShapeUtils.triangulateShape(lista, [])) {
    const t = trozo(lista[f[0]].x, lista[f[0]].y);
    tri(t, ...f.map(i => [lista[i].x, y, lista[i].y]), COLZONA[k], k === 'z' ? 'acera' : 'tierra', 11);
  }
});
calles.forEach((c, n) => {
  const color = c.ancho < 4 ? 0xb0905f : c.ancho >= 7 ? 0x4c5056 : 0x6d6f73;
  const y = 0.04 + (c.ancho >= 7 ? 0.03 : c.ancho >= 4 ? 0.02 : 0) + (n % 7) * 0.001, w = c.ancho / 2;
  for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az] = c.p[i], [bx, bz] = c.p[i + 1], L = Math.hypot(bx - ax, bz - az) || 1;
    const nx = -(bz - az) / L * w, nz = (bx - ax) / L * w, t = trozo(ax, az);
    const firme = c.ancho < 4 ? 'tierra' : 'asfalto';
    quad(t, [ax + nx, y, az + nz], [bx + nx, y, bz + nz], [bx - nx, y, bz - nz], [ax - nx, y, az - nz], color, firme);
    if (c.ancho >= 4) {
      const f = (w + 1.3) / w, ya = 0.006 + (n % 5) * 0.001;
      quad(t, [ax + nx * f, ya, az + nz * f], [bx + nx * f, ya, bz + nz * f], [bx - nx * f, ya, bz - nz * f], [ax - nx * f, ya, az - nz * f], 0xd9cfc0, 'acera');
    }
    for (const [px, pz] of [[ax, az], [bx, bz]])
      for (let k = 0; k < 8; k++) {
        const a = k * Math.PI / 4, b = a + Math.PI / 4;
        tri(t, [px, y - 0.001, pz], [px + Math.cos(a) * w, y - 0.001, pz + Math.sin(a) * w], [px + Math.cos(b) * w, y - 0.001, pz + Math.sin(b) * w], color, firme);
      }
  }
});

// ---------- líneas de la calzada y pasos de cebra (en los cruces, como aproximación) ----------
{
  const raya = (ax, az, ux, uz, largo, ancho) => {
    const nx = -uz * ancho / 2, nz = ux * ancho / 2, bx = ax + ux * largo, bz = az + uz * largo;
    quad(trozo(ax, az), [ax + nx, 0.095, az + nz], [bx + nx, 0.095, bz + nz], [bx - nx, 0.095, bz - nz], [ax - nx, 0.095, az - nz], 0xe9e9e2, 'liso');
  };
  const cebra = (x, z, ux, uz, ancho) => { for (let k = -ancho / 2 + 0.5; k < ancho / 2 - 0.3; k += 1) raya(x - uz * k - ux * 1.4, z + ux * k - uz * 1.4, ux, uz, 2.8, 0.5); };
  const nudos = new Map();
  for (const c of calles) if (c.ancho >= 4) c.p.forEach((p, i) => {
    const k = Math.round(p[0]) + ',' + Math.round(p[1]);
    if (!nudos.has(k)) nudos.set(k, []);
    for (const q of [c.p[i - 1], c.p[i + 1]]) if (q) nudos.get(k).push({ p, q, ancho: c.ancho });
  });
  const hechos = [[-147.3, 482]];
  cebra(-147.3, 482, -0.068, 0.998, 6); // delante del colegio
  for (const brazos of nudos.values()) {
    if (brazos.length < 3) continue;
    for (const { p, q, ancho } of brazos) {
      const L = Math.hypot(q[0] - p[0], q[1] - p[1]); if (L < 14) continue;
      const ux = (q[0] - p[0]) / L, uz = (q[1] - p[1]) / L, x = p[0] + ux * 7, z = p[1] + uz * 7;
      if (PLAZA.sinCalzada(x, z) || hechos.some(h => Math.hypot(h[0] - x, h[1] - z) < 12)) continue;
      hechos.push([x, z]); cebra(x, z, ux, uz, ancho);
    }
  }
  for (const c of calles) if (c.ancho >= 5) for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az] = c.p[i], dx = c.p[i + 1][0] - ax, dz = c.p[i + 1][1] - az, L = Math.hypot(dx, dz);
    for (let d = 4; d < L - 4; d += 6) { const x = ax + dx * d / L, z = az + dz * d / L; if (!PLAZA.sinCalzada(x, z) && !hechos.some(h => Math.hypot(h[0] - x, h[1] - z) < 4)) raya(x, z, dx / L, dz / L, 2.2, 0.14); }
  }
}

function dibujo(pintar) {
  const cv = document.createElement('canvas'); cv.width = cv.height = 256;
  const g = cv.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, 256, 256); pintar(g);
  const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = renderer.capabilities.getMaxAnisotropy();
  return t;
}
const gris = (a, b) => { const v = a + rnd() * (b - a) | 0; return `rgb(${v},${v},${v})`; };
const motas = (g, n, min, max, t) => { for (let i = 0; i < n; i++) { g.fillStyle = gris(min, max); g.fillRect(rnd() * 256, rnd() * 256, 1 + rnd() * t, 1 + rnd() * t); } };
const DIBUJOS = {
  revoco: g => motas(g, 5200, 205, 255, 3),
  ladrillo: g => {
    g.fillStyle = '#e8e2da'; g.fillRect(0, 0, 256, 256);
    for (let f = 0; f < 16; f++) for (let k = -1; k < 6; k++) { g.fillStyle = gris(170, 255); g.fillRect(k * 51.2 + (f % 2) * 25.6 + 2, f * 16 + 2, 47, 12); }
  },
  piedra: g => {
    g.fillStyle = '#b9b4ac'; g.fillRect(0, 0, 256, 256);
    for (let f = 0; f < 8; f++) { let x = -rnd() * 30; while (x < 256) { const w = 28 + rnd() * 42; g.fillStyle = gris(190, 255); g.fillRect(x + 2, f * 32 + 2 + rnd() * 3, w - 4, 27); x += w; } }
    motas(g, 900, 150, 255, 2);
  },
  teja: g => {
    for (let x = 0; x < 256; x += 32) {
      const d = g.createLinearGradient(x, 0, x + 32, 0);
      d.addColorStop(0, '#8d8d8d'); d.addColorStop(0.35, '#ffffff'); d.addColorStop(0.65, '#e4e4e4'); d.addColorStop(1, '#828282');
      g.fillStyle = d; g.fillRect(x, 0, 32, 256);
    }
    for (let y = 0; y < 256; y += 42.67) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(0, y, 256, 5); }
    motas(g, 500, 120, 230, 4);
  },
  asfalto: g => motas(g, 7000, 175, 255, 2),
  acera: g => {
    g.fillStyle = '#c4c0ba'; g.fillRect(0, 0, 256, 256);
    for (let f = 0; f < 8; f++) for (let k = 0; k < 8; k++) { g.fillStyle = gris(220, 255); g.fillRect(k * 32 + (f % 2) * 16 + 1, f * 32 + 1, 30, 30); }
  },
  tierra: g => motas(g, 3800, 185, 255, 5)
};
const materiales = { liso: new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }) };
for (const k of ['cristal', 'cristalLuz']) materiales[k] = new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide });
for (const k in DIBUJOS) materiales[k] = new THREE.MeshLambertMaterial({ map: dibujo(DIBUJOS[k]), vertexColors: true, side: THREE.DoubleSide });
for (const t of trozos.values()) for (const k in t) {
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(t[k].p, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(t[k].c, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(t[k].u, 2));
  g.computeVertexNormals();
  const m = new THREE.Mesh(g, materiales[k]); m.receiveShadow = true; m.castShadow = k === 'revoco' || k === 'ladrillo' || k === 'piedra' || k === 'teja'; scene.add(m);
}
trozos.clear();

// ---------- árboles ----------
const arboles = [];
function arbol(x, z) { if (Math.hypot(x - 7, z + 80) > 20 && !ocupado(x, z) && !cercaCalle(x, z, 1.2) && !colegio.dentroParcela(x, z) && !CAMPO.dentro(x, z) && !PLAZA.ocupaPlaza(x, z)) arboles.push([x, z, 0.55 + rnd() * 0.4]); }
for (const [k, , plano] of M.a) {
  if (k !== 'p' && k !== 'z' && k !== 'h') continue;
  const r = pts(plano), xs = r.map(p => p[0]), zs = r.map(p => p[1]);
  const x0 = Math.min(...xs), z0 = Math.min(...zs), W = Math.max(...xs) - x0, H = Math.max(...zs) - z0;
  for (let i = 0, n = Math.min(60, W * H / 70); i < n; i++) {
    const x = x0 + rnd() * W, z = z0 + rnd() * H; if (dentroDe(r, x, z)) arbol(x, z);
  }
}
for (let i = 0; i < 1600; i++) arbol((rnd() - 0.45) * 1700, (rnd() - 0.45) * 1400);
const tronco = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.18, 0.28, 2.2, 5), new THREE.MeshLambertMaterial({ color: 0x7a5533 }), arboles.length);
const copa = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(1.7, 1), new THREE.MeshLambertMaterial({ color: 0x5f8a45, flatShading: true }), arboles.length);
const mm = new THREE.Object3D();
arboles.forEach(([x, z, s], i) => {
  mm.scale.set(s, s, s); mm.position.set(x, 1.1 * s, z); mm.updateMatrix(); tronco.setMatrixAt(i, mm.matrix);
  mm.position.y = 3.1 * s; mm.updateMatrix(); copa.setMatrixAt(i, mm.matrix);
});
tronco.frustumCulled = copa.frustumCulled = false;
copa.castShadow = true;
scene.add(tronco, copa);

// ---------- la calle Rumanía: árboles de otoño en las aceras y coches aparcados ----------
{
  const sitiosArbol = [], coches = [];
  for (const c of calles) {
    if (c.nombre !== 'Calle Rumanía') continue;
    for (let i = 0; i + 1 < c.p.length; i++) {
      const [ax, az] = c.p[i], dx = c.p[i + 1][0] - ax, dz = c.p[i + 1][1] - az, L = Math.hypot(dx, dz);
      for (let d = 5; d < L - 4; d += 6.5) for (const s_ of [-1, 1]) {
        const k = Math.round(d / 6.5), x = ax + dx * d / L, z = az + dz * d / L, nx = -dz / L * s_, nz = dx / L * s_;
        const r = c.ancho / 2;
        if (k % 2 === 0 && !ocupado(x + nx * (r + 1), z + nz * (r + 1))) sitiosArbol.push([x + nx * (r + 1), z + nz * (r + 1), 0.7 + rnd() * 0.3]);
        else if (k % 2 && rnd() < 0.7) coches.push([x + nx * (r - 0.9), z + nz * (r - 0.9), Math.atan2(dx, dz)]);
      }
    }
  }
  const o = new THREE.Object3D();
  const poner = (geo, color, lista, pon) => {
    const m = new THREE.InstancedMesh(geo, new THREE.MeshLambertMaterial({ color, flatShading: true }), lista.length);
    lista.forEach((q, i) => { o.rotation.set(0, 0, 0); o.scale.set(1, 1, 1); pon(q); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (m.setColorAt && color === 0xffffff) m.setColorAt(i, col.set([0xf2f2f2, 0x2b2e33, 0xa8acb0, 0x8e2a2a, 0x2c4a78, 0x4a2c52][i % 6])); });
    m.frustumCulled = false; m.castShadow = true; scene.add(m);
  };
  poner(new THREE.CylinderGeometry(0.12, 0.18, 2, 5), 0x6b5038, sitiosArbol, ([x, z, k]) => { o.position.set(x, k, z); o.scale.set(k, k, k); });
  poner(new THREE.IcosahedronGeometry(1.4, 1), 0xb08452, sitiosArbol, ([x, z, k]) => { o.position.set(x, 2.7 * k, z); o.scale.set(k, k * 0.85, k); });
  const local = (x, z, a, y, d) => { o.position.set(x + Math.sin(a) * d, y, z + Math.cos(a) * d); o.rotation.y = a; };
  poner(new THREE.BoxGeometry(1.75, 0.6, 4.1), 0xffffff, coches, ([x, z, a]) => local(x, z, a, 0.62, 0));
  poner(new THREE.BoxGeometry(1.6, 0.55, 2.1), 0x33414d, coches, ([x, z, a]) => local(x, z, a, 1.18, -0.25));
  for (const [lado, d] of [[-0.82, 1.3], [0.82, 1.3], [-0.82, -1.3], [0.82, -1.3]])
    poner(new THREE.BoxGeometry(0.22, 0.62, 0.62), 0x15161a, coches, ([x, z, a]) => { local(x, z, a, 0.31, d); o.position.x += Math.cos(a) * lado; o.position.z -= Math.sin(a) * lado; });
  for (const [x, z, a] of coches) {
    const p0 = [x - Math.sin(a) * 1.8, z - Math.cos(a) * 1.8], p1 = [x + Math.sin(a) * 1.8, z + Math.cos(a) * 1.8];
    meter({ r: [p0, p1], x0: Math.min(p0[0], p1[0]), x1: Math.max(p0[0], p1[0]), z0: Math.min(p0[1], p1[1]), z1: Math.max(p0[1], p1[1]) });
  }
}

// ---------- farolas (solo luz pintada, para que vaya fluido en el móvil) ----------
const farolas = [];
for (const c of calles) {
  if (c.ancho < 4) continue;
  let resto = 12;
  for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az] = c.p[i], dx = c.p[i + 1][0] - ax, dz = c.p[i + 1][1] - az, L = Math.hypot(dx, dz);
    for (; resto < L; resto += 28) {
      const x = ax + dx * resto / L - dz / L * (c.ancho / 2 + 0.2), z = az + dz * resto / L + dx / L * (c.ancho / 2 + 0.2);
      if (!ocupado(x, z) && !PLAZA.ocupaPlaza(x, z) && !farolas.some(f => Math.hypot(f[0] - x, f[1] - z) < 14)) farolas.push([x, z]);
    }
    resto -= L;
  }
}
const instanciar = (geo, mat, y, giro) => {
  const m = new THREE.InstancedMesh(geo, mat, farolas.length), o = new THREE.Object3D();
  farolas.forEach(([x, z], i) => { o.position.set(x, y, z); o.rotation.x = giro || 0; o.updateMatrix(); m.setMatrixAt(i, o.matrix); });
  m.frustumCulled = false; scene.add(m); return m;
};
instanciar(new THREE.CylinderGeometry(0.07, 0.1, 3.8, 5), new THREE.MeshLambertMaterial({ color: 0x2b2f33 }), 1.9);
const bombillas = instanciar(new THREE.SphereGeometry(0.24, 8, 6), new THREE.MeshBasicMaterial({ color: 0x8d8f8a }), 3.9);
const charcos = instanciar(new THREE.CircleGeometry(5.5, 16), new THREE.MeshBasicMaterial({ color: 0xffc766, transparent: true, opacity: 0.2, depthWrite: false, blending: THREE.AdditiveBlending }), 0.13, -Math.PI / 2);
charcos.visible = false;

// ---------- carteles y monumentos ----------
const carteles = [];
function cartel(texto, x, y, z, ancho = 13) {
  const cv = document.createElement('canvas'); cv.width = 512; cv.height = 112;
  const g = cv.getContext('2d');
  g.fillStyle = '#fff'; g.fillRect(0, 0, 512, 112); g.fillStyle = '#8a3b22'; g.fillRect(8, 8, 496, 96);
  g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle';
  let s = 54; do { g.font = `800 ${s}px system-ui,sans-serif`; s -= 2; } while (g.measureText(texto).width > 468);
  g.fillText(texto, 256, 58);
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv) }));
  sp.scale.set(ancho, ancho * 112 / 512, 1); sp.position.set(x, y, z); scene.add(sp); carteles.push(sp); return sp;
}
// el empedrado de la plaza peatonal ya lo pone plaza.js (el otro tapaba al muñeco en la cuesta)
crearMonumentos(scene, M.a.filter(z => z[0] === 'z').map(z => pts(z[2])).filter(r => !PLAZA.ocupaPlaza(r.reduce((t, p) => t + p[0], 0) / r.length, r.reduce((t, p) => t + p[1], 0) / r.length)), meter);
if (iglesia) cartel('Iglesia de Sta. María Magdalena', 52, 17, 106, 17);
if (ayunto) cartel('Ayuntamiento', ayunto.cx, 14, ayunto.cz, 11);
ERMITA.crear({ scene, cartel });
// punto de calle libre más cercano
function enCalle(x, z) {
  let m = 1e9, r = [x, z];
  for (const c of calles) for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az] = c.p[i], [bx, bz] = c.p[i + 1];
    for (let s = 0; s <= 1; s += 0.1) {
      const px = ax + (bx - ax) * s, pz = az + (bz - az) * s, d = Math.hypot(px - x, pz - z);
      if (d < m && !ocupado(px, pz)) { m = d; r = [px, pz]; }
    }
  }
  return r;
}
const SITIOS = [
  ['El colegio', -141, 450], ['Ayuntamiento', 12, -94], ['La iglesia', 55, 106],
  ['Centro de salud', -392, 490], ['Casa de la Cultura', 253, 87], ['Mi Pequeño Rincón', -226.4, 220.4],
  ['Parque de las Espigas', -232, -533], ['Las pistas', -359, 84], ['Parque infantil del oeste', -571, 74],
  ['Campo de fútbol', ...CAMPO.centro], ['La fuente de la entrada', ...ENTRADA.UVA], ['Plaza Rocanales', 36, -24]
];
// la de Mi Pequeño Rincón va dentro del centro comercial, en su puerta: no se arrastra a la calle
const sitios = SITIOS.map(([nombre, x, z]) => { const [px, pz] = nombre === 'Mi Pequeño Rincón' || nombre === 'La fuente de la entrada' || nombre === 'Campo de fútbol' ? [x, z] : enCalle(x, z); return { nombre, x: px, z: pz }; });
for (const s of sitios) if (!['Ayuntamiento', 'La iglesia'].includes(s.nombre)) cartel(s.nombre, s.x, 8.5, s.z, 10);

// ---------- uvas ----------
const geoUva = new THREE.SphereGeometry(0.34, 10, 8);
function hacerUvas(s) {
  const g = new THREE.Group();
  [[0, 0, 0], [-0.4, 0.42, 0], [0.4, 0.42, 0], [0, 0.45, 0.35], [0, 0.45, -0.35], [-0.55, 0.85, 0], [0, 0.88, 0], [0.55, 0.85, 0], [0, -0.42, 0]]
    .forEach(([x, y, z]) => { const m = new THREE.Mesh(geoUva, new THREE.MeshPhongMaterial({ color: 0x8fce3a, emissive: 0x2c4a08, shininess: 80 })); m.position.set(x, y, z); g.add(m); });
  pieza(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 5), 0x6b4a25, 0, 1.3, 0, g);
  const luz = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 40, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe36b, transparent: true, opacity: 0.22, side: THREE.DoubleSide, depthWrite: false, fog: false }));
  luz.position.y = 18; g.add(luz);
  g.position.set(s.x, RELIEVE(s.x, s.z) + 1.6, s.z); scene.add(g); return g;
}
const uvas = sitios.map(s => ({ s, m: hacerUvas(s), cogida: false }));

// ---------- personajes ----------
function persona(o) {
  const g = new THREE.Group(), piel = o.piel || 0xd9a37c;
  const pierna = dx => {
    const p = new THREE.Group(); p.position.set(dx, 0.85, 0); g.add(p);
    pieza(new THREE.BoxGeometry(0.26, 0.85, 0.3), o.pantalon, 0, -0.42, 0, p);
    pieza(new THREE.BoxGeometry(0.28, 0.14, 0.45), 0x2b2b2b, 0, -0.8, 0.07, p);
    return p;
  };
  const brazo = dx => {
    const p = new THREE.Group(); p.position.set(dx, 1.48, 0); g.add(p);
    pieza(new THREE.BoxGeometry(0.18, 0.3, 0.22), o.camisa, 0, -0.13, 0, p);
    pieza(new THREE.BoxGeometry(0.15, 0.45, 0.17), piel, 0, -0.5, 0, p);
    return p;
  };
  const partes = [pierna(-0.16), pierna(0.16), brazo(-0.43), brazo(0.43)];
  pieza(new THREE.BoxGeometry(0.66, 0.72, 0.38), o.camisa, 0, 1.22, 0, g);
  pieza(new THREE.SphereGeometry(0.27, 16, 12), piel, 0, 1.86, 0, g);
  for (const dx of [-0.09, 0.09]) pieza(new THREE.SphereGeometry(0.033, 6, 6), 0x222222, dx, 1.9, 0.25, g);
  if (o.pelo) pieza(new THREE.SphereGeometry(0.29, 14, 10, 0, Math.PI * 2, 0, Math.PI * 0.42), o.pelo, 0, 1.89, -0.02, g);
  if (o.barba) {
    pieza(new THREE.BoxGeometry(0.2, 0.05, 0.06), o.barba, 0, 1.79, 0.26, g);
    pieza(new THREE.BoxGeometry(0.13, 0.1, 0.08), o.barba, 0, 1.68, 0.21, g);
  }
  g.partes = partes; return g;
}
function andar(g, fase, fuerza) {
  const a = Math.sin(fase) * 0.75 * fuerza;
  g.partes[0].rotation.x = a; g.partes[1].rotation.x = -a; g.partes[2].rotation.x = -a; g.partes[3].rotation.x = a;
}
const jugador = new THREE.Group(); scene.add(jugador);
const yo = persona({ camisa: 0xf7f7f7, pantalon: 0x31476a }); jugador.add(yo);
{
  const lienzo_ = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d')); const t = new THREE.CanvasTexture(cv); t.anisotropy = 4; return t; };
  const punteado = (g, n, x, y, w, h, color) => { g.fillStyle = color; for (let i = 0; i < n; i++) g.fillRect(x + Math.random() * w, y + Math.random() * h, 2, 2); };
  // cabeza con la cara pintada: calvo, cejas, bigote y perilla
  const cara = lienzo_(512, 256, g => {
    g.fillStyle = '#d9a37c'; g.fillRect(0, 0, 512, 256);
    punteado(g, 1400, 0, 0, 512, 256, 'rgba(150,90,60,.18)');
    const c = 128;  // el frente de la esfera (u = 0,25)
    for (const dx of [-28, 28]) {
      g.fillStyle = '#fff'; g.beginPath(); g.ellipse(c + dx, 118, 12, 7, 0, 0, 7); g.fill();
      g.fillStyle = '#4a2f1d'; g.beginPath(); g.arc(c + dx, 118, 5.5, 0, 7); g.fill();
      g.strokeStyle = '#3a281c'; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(c + dx - 14, 103); g.quadraticCurveTo(c + dx, 97, c + dx + 14, 103); g.stroke();
    }
    g.strokeStyle = '#b77b58'; g.lineWidth = 4; g.beginPath(); g.moveTo(c - 3, 120); g.quadraticCurveTo(c - 10, 145, c + 3, 147); g.stroke();
    punteado(g, 1100, c - 62, 148, 124, 58, 'rgba(70,52,40,.33)');
    g.fillStyle = '#3f2d20'; g.beginPath(); g.moveTo(c - 32, 164); g.quadraticCurveTo(c, 146, c + 32, 164); g.quadraticCurveTo(c, 158, c - 32, 164); g.fill();
    g.fillRect(c - 31, 160, 7, 24); g.fillRect(c + 24, 160, 7, 24);
    g.strokeStyle = '#8d4a3c'; g.lineWidth = 4; g.beginPath(); g.moveTo(c - 17, 168); g.quadraticCurveTo(c, 176, c + 17, 168); g.stroke();
    g.fillStyle = '#3f2d20'; g.beginPath(); g.ellipse(c, 191, 27, 15, 0, 0, 7); g.fill();
    punteado(g, 120, c - 26, 180, 52, 24, 'rgba(160,140,125,.55)');
  });
  const tejido = base => lienzo_(128, 128, g => { g.fillStyle = base; g.fillRect(0, 0, 128, 128); punteado(g, 900, 0, 0, 128, 128, 'rgba(0,0,0,.09)'); punteado(g, 400, 0, 0, 128, 128, 'rgba(255,255,255,.14)'); });
  const con = (m, t) => { m.material.map = t; m.material.color.set(0xffffff); m.material.needsUpdate = true; };
  const polo = tejido('#f6f6f3'), vaquero = tejido('#3a5276');
  for (const m of yo.children) if (m.geometry) {
    if (m.geometry.type === 'SphereGeometry' && m.geometry.parameters.radius > 0.2) con(m, cara);
    else if (m.geometry.type === 'SphereGeometry') m.visible = false;
    else if (m.geometry.type === 'BoxGeometry') con(m, polo);
  }
  yo.partes[0].children.concat(yo.partes[1].children).forEach((m, i) => { if (i % 2 === 0) con(m, vaquero); else m.material.color.set(0xeeeeee); });
  yo.partes[2].children.concat(yo.partes[3].children).forEach((m, i) => { if (i % 2 === 0) con(m, polo); });
  for (const dx of [-0.27, 0.27]) pieza(new THREE.SphereGeometry(0.055, 8, 8), 0xd0986f, dx, 1.86, 0, yo);
  pieza(new THREE.ConeGeometry(0.04, 0.09, 6), 0xd29a73, 0, 1.845, 0.28, yo).rotation.x = Math.PI / 2;
  pieza(new THREE.CylinderGeometry(0.11, 0.12, 0.12, 12), 0xd0986f, 0, 1.62, 0, yo);
  // cuello del polo, tapeta con botones y cinturón
  for (const dx of [-0.1, 0.1]) { const c = pieza(new THREE.BoxGeometry(0.19, 0.035, 0.14), 0xffffff, dx, 1.57, 0.17, yo); c.rotation.set(0.55, 0, dx > 0 ? 0.45 : -0.45); }
  pieza(new THREE.BoxGeometry(0.07, 0.24, 0.012), 0xe2e2de, 0, 1.45, 0.195, yo);
  for (const y of [1.53, 1.45, 1.37]) pieza(new THREE.SphereGeometry(0.012, 6, 6), 0x55606a, 0, y, 0.205, yo);
  pieza(new THREE.BoxGeometry(0.68, 0.09, 0.4), 0x4a3020, 0, 0.87, 0, yo);
  const mat = new THREE.MeshBasicMaterial({ map: lienzo_(128, 64, g => { g.fillStyle = '#1483dc'; g.font = '900 52px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('EBM', 64, 34); }), transparent: true });
  const pecho = new THREE.Mesh(new THREE.PlaneGeometry(0.2, 0.1), mat); pecho.position.set(0.17, 1.38, 0.197); yo.add(pecho);
  const espalda = new THREE.Mesh(new THREE.PlaneGeometry(0.44, 0.22), mat); espalda.position.set(0, 1.34, -0.197); espalda.rotation.y = Math.PI; yo.add(espalda);
}
const bici = new THREE.Group(); bici.visible = false; jugador.add(bici);
const ruedas = [-0.65, 0.65].map(z => {
  const r = pieza(new THREE.TorusGeometry(0.42, 0.06, 8, 20), 0x222222, 0, 0.45, z, bici); r.rotation.y = Math.PI / 2; return r;
});
pieza(new THREE.BoxGeometry(0.08, 0.08, 1.2), 0xc8102e, 0, 0.72, 0, bici);
pieza(new THREE.BoxGeometry(0.08, 0.6, 0.08), 0xc8102e, 0, 0.75, 0.55, bici);
pieza(new THREE.BoxGeometry(0.7, 0.07, 0.07), 0x222222, 0, 1.08, 0.55, bici);
pieza(new THREE.BoxGeometry(0.22, 0.08, 0.34), 0x222222, 0, 0.95, -0.3, bici);

// el descapotable: solo anda por la carretera y el conductor va con la cabeza fuera
const coche = new THREE.Group(); coche.visible = false; jugador.add(coche);
const ruedasCoche = [];
{
  const caja = (w, h, d, color, x, y, z) => pieza(new THREE.BoxGeometry(w, h, d), color, x, y, z, coche);
  const ROJO = 0xd1122a, OSCURO = 0x1b1b1f, CUERO = 0x7a5236;
  caja(1.72, 0.16, 3.5, OSCURO, 0, 0.36, 0);                                   // bajos
  caja(1.76, 0.4, 1.15, ROJO, 0, 0.64, 1.2); caja(1.6, 0.1, 0.9, ROJO, 0, 0.89, 1.2);  // morro
  caja(1.76, 0.5, 0.72, ROJO, 0, 0.69, -1.4);                                  // maletero
  for (const x of [-0.8, 0.8]) { caja(0.16, 0.46, 1.68, ROJO, x, 0.67, -0.21); caja(0.18, 0.05, 1.68, 0xf0f0f0, x, 0.92, -0.21); }
  caja(1.46, 0.24, 0.2, OSCURO, 0, 0.82, 0.52);                                // salpicadero
  for (const x of [-0.38, 0.38]) { caja(0.56, 0.14, 0.55, CUERO, x, 0.5, -0.5); caja(0.56, 0.55, 0.14, CUERO, x, 0.8, -0.85); }
  for (const x of [-0.76, 0.76]) caja(0.06, 0.36, 0.06, 0xc9ced4, x, 1.1, 0.62);   // parabrisas bajito
  caja(1.58, 0.06, 0.06, 0xc9ced4, 0, 1.29, 0.62);
  pieza(new THREE.TorusGeometry(0.19, 0.03, 6, 18), OSCURO, 0.38, 1.0, 0.33, coche).rotation.x = -0.45;
  for (const x of [-0.62, 0.62]) { caja(0.3, 0.16, 0.05, 0xfff3c4, x, 0.68, 1.79); caja(0.3, 0.12, 0.05, 0xff5533, x, 0.76, -1.78); }
  caja(0.62, 0.17, 0.04, 0xffffff, 0, 0.62, -1.78);                             // matrícula
  for (const x of [-0.86, 0.86]) for (const z of [-1.15, 1.2]) {
    const g = new THREE.Group(); g.position.set(x, 0.38, z); coche.add(g);
    pieza(new THREE.CylinderGeometry(0.38, 0.38, 0.26, 18), 0x17171a, 0, 0, 0, g).rotation.z = Math.PI / 2;
    pieza(new THREE.BoxGeometry(0.28, 0.4, 0.09), 0xc9ced4, 0, 0, 0, g);
    pieza(new THREE.BoxGeometry(0.28, 0.09, 0.4), 0xc9ced4, 0, 0, 0, g);
    ruedasCoche.push(g);
  }
}
let enCoche = false, avisoCoche = 0;
const MARGEN = -0.7;   // metros hacia dentro desde el borde del asfalto
const calzada = (x, z) => cercaCalle(x, z, MARGEN) && !PLAZA.sinCalzada(x, z);
// el punto de asfalto más cercano (o nada, si queda lejos o es peatonal)
function arrimar(x, z, max) {
  let m = max, r = null;
  for (const [ax, az, bx, bz, ancho] of tramos.get(Math.floor(x / REJ) + ',' + Math.floor(z / REJ)) || []) {
    const dx = bx - ax, dz = bz - az, s_ = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const cx = ax + dx * s_, cz = az + dz * s_, d = Math.hypot(x - cx, z - cz), tope = Math.max(0.3, ancho / 2 + MARGEN - 0.05), fuera = d - tope;
    if (fuera >= m) continue;
    const k = d > tope ? tope / d : 1, px = cx + (x - cx) * k, pz = cz + (z - cz) * k;
    if (!PLAZA.sinCalzada(px, pz)) { m = fuera; r = [px, pz]; }
  }
  return r;
}
function sentar(si) {
  yo.position.set(si ? 0.38 : 0, si ? -0.3 : 0, si ? -0.45 : 0);
  if (!si) yo.partes.forEach(q => { q.rotation.x = 0; });
}
function subirCoche() {
  const p = jugador.position, q = calzada(p.x, p.z) ? [p.x, p.z] : arrimar(p.x, p.z, 7);
  if (!q) return avisar('El coche solo va por la carretera. Acércate a una calle.', 3);
  if (enBici) cambiarBici();
  p.x = q[0]; p.z = q[1];
  jugador.add(coche); coche.position.set(0, 0, 0); coche.rotation.set(0, 0, 0); coche.visible = true;
  enCoche = true; sentar(true); $('bcoche').classList.add('on');
  avisar('🚗 Al volante. Solo por la carretera: para salirte, bájate.', 3);
}
function bajarCoche() {
  enCoche = false; sentar(false); $('bcoche').classList.remove('on');
  // el coche se queda aparcado y tú sales por la puerta del conductor
  coche.position.copy(jugador.position); coche.rotation.set(jugador.rotation.x, jugador.rotation.y, 0, 'YXZ'); scene.add(coche);
  jugador.rotation.x = 0;
  const a = jugador.rotation.y;
  jugador.position.x += Math.cos(a) * 1.7; jugador.position.z -= Math.sin(a) * 1.7;
  chocar(jugador.position, 0.55);
}

// vecinos que pasean por las calles
const paseables = calles.filter(c => c.ancho >= 4 && c.p.some(p => Math.hypot(p[0], p[1]) < 420));
const ROPA = [0xc8102e, 0x1f5fa8, 0x2f8f5b, 0xe0a100, 0x7a4fa3, 0x333f48, 0xd96c9a];
const SALUDOS = ['¡Feliz año!', '¡Hombre, qué tal!', '¿Ya tienes las uvas?', '¡Vaya frío hace!', '¡Hasta luego!', '¿Vas a la plaza?'];
const vecinos = [];
for (let i = 0; i < 45 && paseables.length; i++) {
  const c = paseables[rnd() * paseables.length | 0];
  const g = persona({ camisa: ROPA[rnd() * ROPA.length | 0], pantalon: rnd() < 0.5 ? 0x39424e : 0x6b5a48, pelo: rnd() < 0.75 ? [0x2a1d14, 0x6b4526, 0xb9b4ac][rnd() * 3 | 0] : 0 });
  scene.add(g); vecinos.push({ g, c, i: rnd() * (c.p.length - 1) | 0, s: rnd(), dir: rnd() < 0.5 ? 1 : -1, fase: rnd() * 6, saludo: 0 });
}
// gente dentro del centro comercial
const gentePuesta = new Set();
centro.gente.forEach(([x, z], i) => { const g = persona({ camisa: ROPA[(i * 2 + 1) % ROPA.length], pantalon: 0x39424e, pelo: [0x2a1d14, 0x6b4526, 0xb9b4ac][i] }); g.position.set(x, RELIEVE(x, z), z); g.rotation.y = i * 2; scene.add(g); gentePuesta.add(g); });
function moverVecinos(dt) {
  for (const v of vecinos) {
    let a = v.c.p[v.i], b = v.c.p[v.i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    v.s += v.dir * 1.3 * dt / L;
    if (v.s > 1) { if (v.i < v.c.p.length - 2) { v.i++; v.s = 0; } else { v.dir = -1; v.s = 1; } }
    if (v.s < 0) { if (v.i > 0) { v.i--; v.s = 1; } else { v.dir = 1; v.s = 0; } }
    a = v.c.p[v.i]; b = v.c.p[v.i + 1]; L = Math.hypot(b[0] - a[0], b[1] - a[1]) || 1;
    const ux = (b[0] - a[0]) / L, uz = (b[1] - a[1]) / L, lado = v.dir * (v.c.ancho / 2 - 0.8);
    const x = a[0] + (b[0] - a[0]) * v.s - uz * lado, z = a[1] + (b[1] - a[1]) * v.s + ux * lado;
    v.g.position.set(x, PISO(x, z), z); v.g.rotation.y = Math.atan2(ux * v.dir, uz * v.dir);
    const d = Math.hypot(x - jugador.position.x, z - jugador.position.z);
    v.g.visible = d < 220;
    if (v.g.visible) andar(v.g, v.fase += dt * 6, 0.6);
    v.saludo -= dt;
    if (d < 3.2 && v.saludo <= 0) { v.saludo = 30; avisar('🗨️ ' + SALUDOS[Math.random() * SALUDOS.length | 0], 2); }
  }
}

// ---------- sonido ----------
let audio = null;
function nota(f, dur, cuando = 0, tipo = 'sine', vol = 0.18) {
  if (!audio) return;
  const o = audio.createOscillator(), g = audio.createGain(), t = audio.currentTime + cuando;
  o.type = tipo; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
  o.connect(g).connect(audio.destination); o.start(t); o.stop(t + dur);
}
function campanadas() { for (let i = 0; i < 12; i++) { nota(392, 1.4, i * 0.75, 'triangle', 0.22); nota(587, 0.9, i * 0.75, 'sine', 0.08); } }

// ---------- estado ----------
let modo = 'menu', tiempo = 0, cogidas = 0, enBici = false, camAng = 0, camAlto = 0, fase = 0, tSin = 9, avisoT = 0;
// se empieza en el centro de la plaza, mirando al ayuntamiento y con sitio libre alrededor
const inicio = [8, -70];
const rumboIni = Math.atan2(2, -24);
jugador.position.set(inicio[0], 0, inicio[1]); jugador.rotation.y = camAng = rumboIni;
const reloj = s => `${s / 60 | 0}:${String(s % 60 | 0).padStart(2, '0')}`;
function avisar(t, seg = 2.5) { $('aviso').textContent = t; $('aviso').style.opacity = 1; avisoT = seg; }
function marcador() { $('top').textContent = modo === 'paseo' ? '🚶 Paseando' : `🍇 ${cogidas}/12 · ${reloj(tiempo)}`; }
function empezar(m) {
  MUSICA.arrancar();
  try { audio = audio || new (window.AudioContext || window.webkitAudioContext)(); } catch (e) {}
  modo = m; tiempo = 0; cogidas = 0; tSin = 9;
  uvas.forEach(u => { u.cogida = false; u.m.visible = m === 'juego'; });
  if (enCoche) bajarCoche();
  coche.visible = false;
  jugador.position.set(inicio[0], 0, inicio[1]); jugador.rotation.y = camAng = rumboIni;
  $('menu').hidden = true; $('fin').hidden = true; marcador();
  if (m === 'juego') avisar('Sigue los rayos de luz. El mapa 🗺️ te dice dónde están.', 4);
}
$('jugar').onclick = () => empezar('juego');
$('pasear').onclick = () => empezar('paseo');
$('otra').onclick = () => empezar('juego');
$('seguir').onclick = () => { modo = 'paseo'; $('fin').hidden = true; marcador(); };
$('bcoche').onclick = () => { if (enCoche) bajarCoche(); else subirCoche(); };
function cambiarBici() { if (enCoche) bajarCoche(); enBici = !enBici; bici.visible = enBici; yo.position.y = enBici ? 0.22 : 0; $('bbici').classList.toggle('on', enBici); }
$('bbici').onclick = cambiarBici;
function ganar() {
  marcador(); modo = 'fin'; let mejor = 0;
  const clave = window.FIESTA && FIESTA.reyes ? 'chozas-mejor-reyes' : 'chozas-mejor';
  try { mejor = +localStorage.getItem(clave) || 0; if (!mejor || tiempo < mejor) localStorage.setItem(clave, tiempo); } catch (e) {}
  $('resumen').textContent = `Las 12 uvas en ${reloj(tiempo)}. ` + (!mejor ? 'Primer récord del pueblo.' : tiempo < mejor ? `¡Nuevo récord! Antes: ${reloj(mejor)}.` : `Tu récord: ${reloj(mejor)}.`);
  REGISTRO.uvas(tiempo); MUSICA.parar(); setTimeout(MUSICA.arrancar, 10000); campanadas(); cohetes(); FIESTA.escena(() => { if (modo === 'fin') $('fin').hidden = false; }, 4000);
}

// ---------- fuegos artificiales ----------
const chispas = [];
function cohetes() {
  for (let k = 0; k < 14; k++) setTimeout(() => {
    const n = 90, p = new Float32Array(n * 3), v = [];
    const suelo_ = jugador.position.y, cx = jugador.position.x + (Math.random() - 0.5) * 30 - Math.sin(camAng) * -30, cz = jugador.position.z + (Math.random() - 0.5) * 30 + Math.cos(camAng) * 30, cy = suelo_ + 14 + Math.random() * 8;
    for (let i = 0; i < n; i++) {
      p.set([cx, cy, cz], i * 3);
      const a = Math.random() * Math.PI * 2, b = Math.acos(2 * Math.random() - 1), s = 6 + Math.random() * 3;
      v.push([Math.sin(b) * Math.cos(a) * s, Math.cos(b) * s, Math.sin(b) * Math.sin(a) * s]);
    }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const m = new THREE.Points(g, new THREE.PointsMaterial({ color: new THREE.Color().setHSL(Math.random(), 1, 0.55), size: 0.8, transparent: true, fog: false }));
    scene.add(m); chispas.push({ m, v, t: 0 });
  }, k * 450);
}
function moverChispas(dt) {
  for (let i = chispas.length - 1; i >= 0; i--) {
    const c = chispas[i], p = c.m.geometry.attributes.position;
    c.t += dt;
    c.v.forEach((v, j) => { v[1] -= 5 * dt; p.setXYZ(j, p.getX(j) + v[0] * dt, p.getY(j) + v[1] * dt, p.getZ(j) + v[2] * dt); });
    p.needsUpdate = true; c.m.material.opacity = Math.max(0, 1 - c.t / 2);
    if (c.t > 2) { scene.remove(c.m); c.m.geometry.dispose(); c.m.material.dispose(); chispas.splice(i, 1); }
  }
}

// ---------- mandos ----------
const teclas = {};
addEventListener('keydown', e => { if (e.target.tagName === 'TEXTAREA' || e.target.tagName === 'INPUT') return; teclas[e.key.toLowerCase()] = 1; if (e.key.toLowerCase() === 'b') cambiarBici(); if (e.key.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => { teclas[e.key.toLowerCase()] = 0; });
const joy = { id: null, x: 0, y: 0 }, mirar = { id: null, x: 0, y: 0 };
const lienzo = $('c');
function palanca(e) {
  const r = $('joy').getBoundingClientRect();
  let x = (e.clientX - r.left - r.width / 2) / 46, y = (e.clientY - r.top - r.height / 2) / 46;
  const L = Math.hypot(x, y); if (L > 1) { x /= L; y /= L; }
  joy.x = x; joy.y = y; $('knob').style.transform = `translate(${x * 40}px,${y * 40}px)`;
}
lienzo.addEventListener('pointerdown', e => {
  lienzo.setPointerCapture(e.pointerId);
  const r = $('joy').getBoundingClientRect();
  if (joy.id === null && Math.hypot(e.clientX - r.left - 60, e.clientY - r.top - 60) < 95) { joy.id = e.pointerId; palanca(e); }
  else if (mirar.id === null) { mirar.id = e.pointerId; mirar.x = e.clientX; mirar.y = e.clientY; }
});
lienzo.addEventListener('pointermove', e => {
  if (e.pointerId === joy.id) palanca(e);
  else if (e.pointerId === mirar.id) {
    camAng -= (e.clientX - mirar.x) * 0.006; camAlto = Math.max(-2, Math.min(14, camAlto + (e.clientY - mirar.y) * 0.04));
    mirar.x = e.clientX; mirar.y = e.clientY;
  }
});
for (const ev of ['pointerup', 'pointercancel', 'lostpointercapture']) lienzo.addEventListener(ev, e => {
  if (e.pointerId === joy.id) { joy.id = null; joy.x = joy.y = 0; $('knob').style.transform = ''; }
  if (e.pointerId === mirar.id) mirar.id = null;
});

// ---------- noche, vista aérea y notas ----------
let noche = false, aerea = false;
const brillo = (() => {
  const cv = document.createElement('canvas'); cv.width = cv.height = 64;
  const g = cv.getContext('2d'), d = g.createRadialGradient(32, 32, 2, 32, 32, 32);
  d.addColorStop(0, 'rgba(255,240,200,1)'); d.addColorStop(0.25, 'rgba(255,200,110,.5)'); d.addColorStop(1, 'rgba(255,180,80,0)');
  g.fillStyle = d; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(cv);
})();
const puntos = (p, mat) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); const m = new THREE.Points(g, mat); m.frustumCulled = false; m.visible = false; scene.add(m); return m; };
const halos = puntos(farolas.flatMap(([x, z]) => [x, 3.9, z]), new THREE.PointsMaterial({ map: brillo, size: 2.6, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending }));
const firmamento = [];
for (let i = 0; i < 700; i++) { const a = rnd() * 6.283, e = 0.08 + rnd() * 1.4; firmamento.push(Math.cos(a) * Math.cos(e) * 600, Math.sin(e) * 600, Math.sin(a) * Math.cos(e) * 600); }
const estrellas = puntos(firmamento, new THREE.PointsMaterial({ color: 0xffffff, size: 1.6, sizeAttenuation: false, fog: false }));
const luna = new THREE.Sprite(new THREE.SpriteMaterial({ map: brillo, color: 0xdfe8ff, fog: false }));
luna.scale.set(70, 70, 1); luna.visible = false; scene.add(luna);
function ponerNoche(n) {
  noche = n;
  scene.background.set(n ? 0x0e1a33 : 0x9fd0f0); scene.fog.color.set(n ? 0x131f38 : 0xb9d9ee);
  cielo.intensity = n ? 0.68 : 0.75; cielo.color.set(n ? 0x7f98d0 : 0xdcefff); sol.intensity = n ? 0.15 : 0.65;
  bombillas.material.color.set(n ? 0xffe2a0 : 0x8d8f8a); charcos.visible = n;
  halos.visible = estrellas.visible = luna.visible = n;
  materiales.cristalLuz.emissive.set(n ? 0xd99a45 : 0x000000);
  $('bnoche').textContent = n ? '☀️' : '🌙';
}
function ponerAerea(a) {
  aerea = a; $('baerea').classList.toggle('on', a);
  scene.fog.near = a ? 420 : 130; scene.fog.far = a ? 1300 : 520;
  camera.far = a ? 1800 : 900; camera.updateProjectionMatrix();
}
$('bnoche').onclick = () => ponerNoche(!noche);
$('baerea').onclick = () => ponerAerea(!aerea);
let notas = [];
try { notas = JSON.parse(localStorage.getItem('chozas-notas')) || []; } catch (e) {}
let aqui = null;
const textoNotas = () => notas.map((n, i) => `${i + 1}. ${n.calle || 'sin calle'} [x ${n.x}, z ${n.z}, rumbo ${n.rumbo}]: ${n.texto}`).join('\n');
function pintarNotas() {
  $('lista').textContent = notas.length ? `Notas guardadas en este móvil: ${notas.length}. La última: «${notas[notas.length - 1].texto}»` : 'Todavía no hay notas guardadas.';
}
$('bnota').onclick = () => {
  const p = jugador.position;
  nombreCalle();
  aqui = { calle: $('calle').textContent, x: Math.round(p.x), z: Math.round(p.z), rumbo: ((Math.round(180 - camAng * 180 / Math.PI) % 360) + 360) % 360 };
  $('donde').textContent = 'Estás en ' + (aqui.calle || 'un sitio sin calle') + '. Mira hacia lo que quieres corregir.';
  $('todas').hidden = true; pintarNotas(); $('notas').hidden = false;
};
$('cerrar').onclick = () => { $('notas').hidden = true; };
$('guardar').onclick = () => {
  const t = $('texto').value.trim();
  if (!t) return;
  notas.push({ ...aqui, texto: t });
  try { localStorage.setItem('chozas-notas', JSON.stringify(notas)); } catch (e) {}
  $('texto').value = ''; $('notas').hidden = true; avisar(`📝 Nota ${notas.length} guardada`);
};
$('copiar').onclick = () => {
  if (!notas.length) return;
  const t = textoNotas();
  $('todas').value = t; $('todas').hidden = false; $('todas').select();
  const ok = () => { $('lista').textContent = 'Copiadas. Pégalas en el chat con Claude.'; };
  const mal = () => { $('lista').textContent = 'Mantén pulsado el texto de abajo y cópialo.'; };
  if (navigator.clipboard) navigator.clipboard.writeText(t).then(ok, mal); else mal();
};

// ---------- mapa ----------
const plano = document.createElement('canvas'); const ESC = 1.4, X0 = -900, Z0 = -700; plano.width = 1800 * ESC; plano.height = 1300 * ESC;
{
  const g = plano.getContext('2d'); g.scale(ESC, ESC); g.translate(-X0, -Z0);
  const camino = r => { g.beginPath(); r.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); };
  g.fillStyle = '#d9caa3'; g.fillRect(X0, Z0, 1800, 1300);
  for (const [k, , p] of M.a) { camino(pts(p)); g.fillStyle = k === 'd' && pts(p).some(q => CAMPO.dentro(q[0], q[1])) ? '#4aa244' : '#' + COLZONA[k].toString(16).padStart(6, '0'); g.fill(); }
  g.lineCap = g.lineJoin = 'round';
  for (const c of calles) { camino(c.p); g.strokeStyle = c.ancho < 4 ? '#b9a071' : '#fff'; g.lineWidth = c.ancho * 1.1; g.stroke(); }
  g.fillStyle = '#b4735a'; for (const e of edificios) { camino(e.r); g.fill(); }
}
function punto(g, x, y, r, color) { g.beginPath(); g.arc(x, y, r, 0, 7); g.fillStyle = color; g.fill(); g.lineWidth = r / 3; g.strokeStyle = '#fff'; g.stroke(); }
function flecha(g, x, y, r) {
  g.save(); g.translate(x, y); g.rotate(-jugador.rotation.y + Math.PI);
  g.beginPath(); g.moveTo(0, -r); g.lineTo(r * 0.7, r * 0.8); g.lineTo(0, r * 0.35); g.lineTo(-r * 0.7, r * 0.8); g.closePath();
  g.fillStyle = '#1483dc'; g.fill(); g.lineWidth = 3; g.strokeStyle = '#fff'; g.stroke(); g.restore();
}
function mini() {
  const cv = $('mini'), g = cv.getContext('2d'), z = 1.25, p = jugador.position;
  g.fillStyle = '#d9caa3'; g.fillRect(0, 0, 236, 236);
  g.drawImage(plano, 118 - (p.x - X0) * z, 118 - (p.z - Z0) * z, 1800 * z, 1300 * z);
  if (modo === 'juego') for (const u of uvas) if (!u.cogida) {
    let x = (u.s.x - p.x) * z, y = (u.s.z - p.z) * z; const d = Math.hypot(x, y);
    if (d > 100) { x *= 100 / d; y *= 100 / d; }
    punto(g, 118 + x, 118 + y, d > 100 ? 6 : 10, '#6fae1f');
  }
  flecha(g, 118, 118, 13);
}
function mapaGrande(encima) {
  const cv = $('grande').querySelector('canvas'), g = cv.getContext('2d'), L = 1500, z = 900 / L, x0 = -700, z0 = -720;
  g.fillStyle = '#d9caa3'; g.fillRect(0, 0, 900, 900);
  g.drawImage(plano, (X0 - x0) * z, (Z0 - z0) * z, 1800 * z, 1300 * z);
  const ocupados = [], sitios_ = [];
  for (const u of uvas) {
    if (modo === 'juego' && u.cogida) continue;
    const x = (u.s.x - x0) * z, y = (u.s.z - z0) * z;
    punto(g, x, y, 9, modo === 'juego' ? '#6fae1f' : '#8a3b22');
    ocupados.push([x - 15, y - 15, x + 15, y + 15]); sitios_.push([x, y, u.s.nombre]);
  }
  const yox = (jugador.position.x - x0) * z, yoy = (jugador.position.z - z0) * z;
  flecha(g, yox, yoy, 17); ocupados.push([yox - 16, yoy - 16, yox + 16, yoy + 16]);
  if (typeof encima === 'function') encima(g, ocupados);   // lo que añada cada juego (y sitio que ocupa)
  // cada nombre, en el primer hueco libre alrededor de su punto; si queda lejos, con una rayita
  g.font = '800 19px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  for (const [x, y, nombre] of sitios_) {
    const w = g.measureText(nombre).width / 2 + 7, h = 13;
    let mejor = null;
    for (let r = 0; r < 7 && !mejor; r++) {
      const d = 27 + r * 24, l = w + 17 + r * 24;
      for (const [dx, dy] of [[0, -d], [0, d], [l, 0], [-l, 0], [l, -d], [-l, -d], [l, d], [-l, d]]) {
        const tx = Math.max(w, Math.min(900 - w, x + dx)), ty = Math.max(h, Math.min(900 - h, y + dy));
        if (!ocupados.some(q => tx - w < q[2] && tx + w > q[0] && ty - h < q[3] && ty + h > q[1])) { mejor = [tx, ty]; break; }
      }
    }
    const [tx, ty] = mejor || [x, y - 27];
    ocupados.push([tx - w, ty - h, tx + w, ty + h]);
    if (Math.hypot(tx - x, ty - y) > 34 && Math.abs(ty - y) + Math.max(0, Math.abs(tx - x) - w) > 34) {
      g.beginPath(); g.moveTo(x, y); g.lineTo(Math.max(tx - w, Math.min(tx + w, x)), Math.max(ty - h, Math.min(ty + h, y))); g.strokeStyle = '#1d2a33'; g.lineWidth = 2; g.stroke();
    }
    g.fillStyle = 'rgba(255,255,255,.92)'; g.fillRect(tx - w, ty - h, w * 2, h * 2);
    g.fillStyle = '#1d2a33'; g.fillText(nombre, tx, ty + 1);
  }
  g.textBaseline = 'alphabetic';
  $('grande').style.display = 'flex';
}
$('bmapa').onclick = mapaGrande;
$('grande').onclick = () => { $('grande').style.display = 'none'; };
function nombreCalle() {
  const { x, z } = jugador.position; let m = 9, n = '';
  for (const c of calles) if (c.nombre) for (let i = 0; i + 1 < c.p.length; i++) {
    const [ax, az] = c.p[i], dx = c.p[i + 1][0] - ax, dz = c.p[i + 1][1] - az;
    const s = Math.max(0, Math.min(1, ((x - ax) * dx + (z - az) * dz) / (dx * dx + dz * dz || 1)));
    const d = Math.hypot(x - ax - dx * s, z - az - dz * s);
    if (d < m) { m = d; n = c.nombre; }
  }
  if (centro.dentro(x, z)) n = 'C.C. La Pocheca';
  $('calle').textContent = n; $('calle').style.opacity = n ? 1 : 0;
}

// ---------- bucle ----------
let antes = performance.now(), cont = 0;
const objetivo = new THREE.Vector3();
function cuadro(ahora) {
  const dt = Math.min(0.05, (ahora - antes) / 1000); antes = ahora;
  const jugando = modo !== 'menu' && $('grande').style.display !== 'flex' && $('notas').hidden;
  let ix = joy.x + ((teclas.d || teclas.arrowright) ? 1 : 0) - ((teclas.a || teclas.arrowleft) ? 1 : 0);
  let iy = joy.y + ((teclas.s || teclas.arrowdown) ? 1 : 0) - ((teclas.w || teclas.arrowup) ? 1 : 0);
  let fuerza = Math.min(1, Math.hypot(ix, iy)); if (!jugando || fuerza < 0.12) fuerza = 0;
  if (fuerza) {
    const rumbo = camAng + Math.atan2(-ix, -iy);
    const vel = (aerea ? 28 : enCoche ? 22 : enBici ? 15 : 6.5) * fuerza, pasos = Math.ceil(vel * dt / 0.3);
    for (let i = 0; i < pasos; i++) {
      const p = jugador.position, ax = p.x, az = p.z;
      p.x += Math.sin(rumbo) * vel * dt / pasos; p.z += Math.cos(rumbo) * vel * dt / pasos;
      if (!enCoche) { chocar(p, 0.55); continue; }
      chocar(p, 0.5);
      if (calzada(p.x, p.z)) continue;
      const q = arrimar(p.x, p.z, 2);
      if (q) { p.x = q[0]; p.z = q[1]; } else { p.x = ax; p.z = az; }
      if (Math.hypot(p.x - ax, p.z - az) < vel * dt / pasos * 0.3 && ahora > avisoCoche) {
        avisoCoche = ahora + 6000; avisar('El coche no sale de la carretera. Pulsa 🚗 para bajarte.', 3);
      }
    }
    let dif = Math.atan2(Math.sin(rumbo - jugador.rotation.y), Math.cos(rumbo - jugador.rotation.y));
    jugador.rotation.y += dif * Math.min(1, dt * (enCoche ? 7 : 12));
    fase += dt * (enBici ? 7 : 11);
    ruedas.forEach(r => { r.rotation.z += vel * dt / 0.42; });
    if (enCoche) ruedasCoche.forEach(r => { r.rotation.x += vel * dt / 0.38; });
    if (mirar.id === null && iy < 0.3) {
      dif = Math.atan2(Math.sin(rumbo - camAng), Math.cos(rumbo - camAng)); camAng += dif * Math.min(1, dt * 1.4);
    }
  }
  if (enCoche) yo.partes.forEach((q, i) => { q.rotation.x = i < 2 ? -1.5 : -1.05; });
  else andar(yo, fase, fuerza ? (enBici ? 0.55 : 1) : 0);
  if (modo === 'juego') {
    if (jugando) tiempo += dt;
    for (const u of uvas) {
      if (u.cogida) continue;
      u.m.rotation.y += dt * 1.6; u.m.position.y = RELIEVE(u.s.x, u.s.z) + 1.6 + Math.sin(ahora / 350) * 0.2;
      if (Math.hypot(u.s.x - jugador.position.x, u.s.z - jugador.position.z) < 2.6) {
        u.cogida = true; u.m.visible = false; cogidas++;
        nota(660 + cogidas * 40, 0.25); nota(990 + cogidas * 50, 0.35, 0.1);
        avisar(`🍇 ${u.s.nombre} (${cogidas}/12)`);
        if (cogidas === 12) ganar();
      }
    }
  }
  if (avisoT > 0 && (avisoT -= dt) <= 0) $('aviso').style.opacity = 0;
  moverVecinos(dt); moverChispas(dt);

  // cámara: se acerca si una casa se interpone
  const p = jugador.position, hs = PISO(p.x, p.z);
  p.y = hs;
  if (enCoche) {   // el coche se inclina con la cuesta
    const a = jugador.rotation.y, dx = Math.sin(a) * 1.3, dz = Math.cos(a) * 1.3;
    jugador.rotation.order = 'YXZ'; jugador.rotation.x = -Math.atan2(PISO(p.x + dx, p.z + dz) - PISO(p.x - dx, p.z - dz), 2.6);
  }
  let dist = 8.5, alto = 4.2 + camAlto;
  for (let d = 1.5; d <= 8.5; d += 0.5) if (ocupado(p.x - Math.sin(camAng) * d, p.z - Math.cos(camAng) * d)) {
    dist = Math.max(5, d - 0.7); alto = Math.max(alto, 10.5); break;
  }
  objetivo.set(p.x - Math.sin(camAng) * dist, Math.max(2, alto), p.z - Math.cos(camAng) * dist);
  if (aerea) objetivo.set(p.x - Math.sin(camAng) * 150, 190 + camAlto * 8, p.z - Math.cos(camAng) * 150);
  if (modo === 'menu') { camAng += dt * 0.07; objetivo.set(p.x - Math.sin(camAng) * 46, 30, p.z - Math.cos(camAng) * 46); }
  objetivo.y += hs;
  if (!aerea) objetivo.y = Math.max(objetivo.y, RELIEVE(objetivo.x, objetivo.z) + 2);
  sol.position.set(p.x - 40, hs + 60, p.z + 25); sol.target.position.set(p.x, hs, p.z);
  estrellas.position.set(p.x, hs, p.z); luna.position.set(p.x + 220, hs + 230, p.z - 420);
  const bajoTecho = !aerea && modo !== 'menu' && centro.dentro(p.x, p.z);
  if (bajoTecho) { const [cx, cz] = centro.camara(p.x, p.z, camAng); objetivo.set(cx, RELIEVE(cx, cz) + 2.9, cz); camera.position.copy(objetivo); }
  camera.position.lerp(objetivo, Math.min(1, dt * 7));
  camera.lookAt(p.x, hs + (bajoTecho ? 1.7 : 2), p.z);

  for (const c of carteles) c.material.opacity = Math.max(0, Math.min(1, (Math.hypot(c.position.x - p.x, c.position.z - p.z) - 14) / 14));
  if (++cont % 6 === 0) { mini(); nombreCalle(); if (modo === 'juego') marcador(); }
  renderer.render(scene, camera);
  requestAnimationFrame(cuadro);
}

// ---------- cuestas: todo lo fijo se apoya en la altura real del terreno ----------
{
  const moviles = new Set([jugador, estrellas, luna, ...uvas.map(u => u.m), ...vecinos.map(v => v.g), ...gentePuesta]);
  const M4 = new THREE.Matrix4(), hechas = new Set();
  for (const o of scene.children) {
    if (moviles.has(o) || o.isLight || o === sol.target) continue;
    if (o.isInstancedMesh) {
      for (let i = 0; i < o.count; i++) { o.getMatrixAt(i, M4); const e = M4.elements; e[13] += RELIEVE(e[12], e[14]); o.setMatrixAt(i, M4); }
      o.instanceMatrix.needsUpdate = true;
    } else if ((o.isMesh || o.isPoints) && !o.position.lengthSq() && !o.rotation.x && !o.rotation.y) {
      if (hechas.has(o.geometry)) continue;
      hechas.add(o.geometry);
      const a = o.geometry.attributes.position;
      for (let i = 0; i < a.count; i++) a.setY(i, a.getY(i) + RELIEVE(a.getX(i), a.getZ(i)));
      a.needsUpdate = true; o.geometry.computeBoundingSphere();
      if (o.isMesh && o.geometry.attributes.normal) o.geometry.computeVertexNormals();
    } else if (o.isGroup) { // ayuntamiento, iglesia…: una sola altura, la de su centro
      const c = new THREE.Box3().setFromObject(o).getCenter(new THREE.Vector3());
      if (isFinite(c.x)) o.position.y += RELIEVE(c.x, c.z) - 0.1;
    } else o.position.y += RELIEVE(o.position.x, o.position.z);
  }
}

// ---------- el muñeco pisa lo que se ve ----------
// En las cuestas el suelo dibujado (triángulos grandes) queda por encima de la altura real y lo tapaba.
// Se guardan las superficies planas cercanas al suelo y se anda por la más alta que haya debajo.
{
  const M5 = 5, v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), tr = new THREE.Triangle();
  const moviles = new Set([jugador, estrellas, luna, ...uvas.map(u => u.m), ...vecinos.map(v_ => v_.g), ...gentePuesta]);
  scene.updateMatrixWorld(true);
  const meterSuelo = o => {
    if (moviles.has(o)) return;
    o.children.forEach(meterSuelo);
    if (!o.isMesh || o.isInstancedMesh || o.material.transparent) return;
    const a = o.geometry.attributes.position, idx = o.geometry.index, N = idx ? idx.count : a.count;
    for (let i = 0; i < N; i += 3) {
      for (let k = 0; k < 3; k++) v[k].fromBufferAttribute(a, idx ? idx.getX(i + k) : i + k).applyMatrix4(o.matrixWorld);
      tr.set(v[0], v[1], v[2]);
      if (tr.getArea() < 0.05) continue;
      tr.getNormal(n); if (Math.abs(n.y) < 0.85) continue;
      if (Math.min(...v.map(q => q.y - RELIEVE(q.x, q.z))) > 1.8) continue; // tejados y porches, no
      const t = [v[0].x, v[0].y, v[0].z, v[1].x, v[1].y, v[1].z, v[2].x, v[2].y, v[2].z];
      for (let x = Math.floor(Math.min(t[0], t[3], t[6]) / M5); x <= Math.floor(Math.max(t[0], t[3], t[6]) / M5); x++)
        for (let z = Math.floor(Math.min(t[2], t[5], t[8]) / M5); z <= Math.floor(Math.max(t[2], t[5], t[8]) / M5); z++) {
          const k = x * 100000 + z; let l = pisos.get(k); if (!l) pisos.set(k, l = []); l.push(t);
        }
    }
  };
  scene.children.forEach(meterSuelo);
  for (const g of gentePuesta) g.position.y = PISO(g.position.x, g.position.z);
}
function PISO(x, z) {
  const base = RELIEVE(x, z); let y = base;
  for (const t of pisos.get(Math.floor(x / 5) * 100000 + Math.floor(z / 5)) || []) {
    const d = (t[5] - t[8]) * (t[0] - t[6]) + (t[6] - t[3]) * (t[2] - t[8]);
    if (!d) continue;
    const a = ((t[5] - t[8]) * (x - t[6]) + (t[6] - t[3]) * (z - t[8])) / d;
    const b = ((t[8] - t[2]) * (x - t[6]) + (t[0] - t[6]) * (z - t[8])) / d;
    if (a < 0 || b < 0 || a + b > 1) continue;
    const h = a * t[1] + b * t[4] + (1 - a - b) * t[7];
    if (h > y && h - base < 1.8) y = h;
  }
  return y;
}

// conservar la partida si la página se actualiza
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ modo, tiempo, enBici, enCoche, x: jugador.position.x, z: jugador.position.z, camAng, c: uvas.map(u => u.cogida) }));
function arrancar(d) {
  if (d && (d.modo === 'juego' || d.modo === 'paseo')) {
    empezar(d.modo); tiempo = d.tiempo; jugador.position.set(d.x, 0, d.z); camAng = d.camAng;
    uvas.forEach((u, i) => { u.cogida = d.c[i]; u.m.visible = !u.cogida && d.modo === 'juego'; });
    cogidas = d.c.filter(Boolean).length; if (d.enBici) cambiarBici(); if (d.enCoche) subirCoche();
  }
  camera.position.set(jugador.position.x, RELIEVE(jugador.position.x, jugador.position.z) + 30, jugador.position.z + 46);
  requestAnimationFrame(cuadro);
}
{ const hora = new Date().getHours(); if (hora >= 18 || hora < 8) ponerNoche(true); }
window.__juego = { piso: PISO, escena: scene, tiendas, ponerNoche, jugador, uvas, sitios, empezar, get estado() { return { modo, cogidas, tiempo, tris: renderer.info.render.triangles, calls: renderer.info.render.calls }; }, mirarA(a) { camAng = a; } };
if (hot && hot.ready) hot.ready(arrancar); else arrancar((hot && hot.data) || null);
