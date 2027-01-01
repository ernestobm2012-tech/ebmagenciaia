'use strict';
// Chozas Vice: monta el protagonista (esqueleto, ropa y texturas) a partir de heroe.json + heroe.bin
async function cargarHeroe(base, renderer, opciones = {}) {
  const [info, bin, piel] = await Promise.all([
    fetch(base + 'heroe.json').then(r => r.json()), fetch(base + 'heroe.bin').then(r => r.arrayBuffer()),
    new Promise((ok, mal) => new THREE.TextureLoader().load(base + 'piel.jpg', ok, undefined, mal))
  ]);
  const aniso = renderer.capabilities.getMaxAnisotropy();
  piel.encoding = THREE.sRGBEncoding; piel.anisotropy = aniso;
  let s = 11; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const lienzo = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); return cv; };
  const textura = cv => { const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = aniso; return t; };
  const manchas = (g, n, r0, r1, a, claro) => {
    for (let i = 0; i < n; i++) {
      const x = az() * 512, y = az() * 512, r = r0 + az() * (r1 - r0), c = az() < claro ? 255 : 0;
      for (const dx of [-512, 0, 512]) for (const dy of [-512, 0, 512]) {
        const d = g.createRadialGradient(x + dx, y + dy, 0, x + dx, y + dy, r);
        d.addColorStop(0, `rgba(${c},${c},${c},${a})`); d.addColorStop(1, `rgba(${c},${c},${c},0)`);
        g.fillStyle = d; g.fillRect(x + dx - r, y + dy - r, r * 2, r * 2);
      }
    }
  };
  const linea = (g, n, largo, ancho, color) => {
    g.strokeStyle = color; g.lineWidth = ancho; g.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      let x = az() * 512, y = az() * 512, a = az() * 6.3;
      g.beginPath(); g.moveTo(x, y);
      for (let k = 0; k < 4; k++) { a += az() * 1.4 - 0.7; x += Math.cos(a) * largo / 4; y += Math.sin(a) * largo / 4; g.lineTo(x, y); }
      g.stroke();
    }
  };
  // el gris 190 es "neutro": se multiplica por el color de cada prenda
  const TEX = {
    lino: lienzo(512, 512, g => {
      g.fillStyle = '#d6d6d6'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 512; i += 4) {
        g.fillStyle = `rgba(0,0,0,${0.04 + az() * 0.06})`; g.fillRect(0, i, 512, 2);
        g.fillStyle = `rgba(255,255,255,${az() * 0.16})`; g.fillRect(i, 0, 2, 512);
        g.fillStyle = `rgba(0,0,0,${az() * 0.07})`; g.fillRect(i + 2, 0, 1.5, 512);
      }
      manchas(g, 60, 20, 80, 0.09, 0.3); manchas(g, 260, 2, 9, 0.12, 0.4);
    }),
    cuero: lienzo(512, 512, g => {
      g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, 512, 512);
      manchas(g, 90, 14, 70, 0.22, 0.45); manchas(g, 2600, 2, 6, 0.16, 0.4);
      linea(g, 260, 34, 1.2, 'rgba(0,0,0,.34)'); linea(g, 60, 90, 1.8, 'rgba(0,0,0,.36)'); linea(g, 90, 22, 1, 'rgba(255,255,255,.4)');
      for (const y of [64, 320]) { g.fillStyle = 'rgba(0,0,0,.42)'; g.fillRect(0, y - 7, 512, 2.5); g.strokeStyle = 'rgba(255,240,205,.8)'; g.lineWidth = 2.6; g.setLineDash([9, 7]); g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); g.setLineDash([]); }
    }),
    metal: lienzo(512, 512, g => {
      g.fillStyle = '#d0d0d0'; g.fillRect(0, 0, 512, 512);
      manchas(g, 70, 20, 90, 0.28, 0.35); linea(g, 340, 60, 1, 'rgba(255,255,255,.7)'); linea(g, 200, 40, 1.2, 'rgba(0,0,0,.45)');
    }),
    pelo: lienzo(512, 512, g => {
      g.fillStyle = '#a0a0a0'; g.fillRect(0, 0, 512, 512);
      for (let i = 0; i < 9000; i++) { const x = az() * 512, y = az() * 512; g.strokeStyle = az() < 0.5 ? 'rgba(0,0,0,.55)' : 'rgba(255,255,255,.4)'; g.lineWidth = 1.6; g.beginPath(); g.moveTo(x, y); g.lineTo(x + az() * 8 - 4, y + 6 + az() * 12); g.stroke(); }
    })
  };
  // material PBR con la textura proyectada en las tres direcciones (sin costuras) y relieve
  function pbr(tex, { escala, rugoso, metal = 0, relieve }) {
    const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: rugoso, metalness: metal, skinning: true });
    const t = textura(tex);
    m.onBeforeCompile = sh => {
      sh.uniforms.tri = { value: t }; sh.uniforms.escala = { value: escala }; sh.uniforms.relieve = { value: relieve };
      sh.vertexShader = 'varying vec3 vB; varying vec3 vBn;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position; vBn = normal;');
      sh.fragmentShader = `uniform sampler2D tri; uniform float escala, relieve; varying vec3 vB; varying vec3 vBn;
float triVal(){ vec3 p = vB*escala; vec3 w = pow(abs(normalize(vBn)), vec3(5.)); w /= (w.x+w.y+w.z);
  return texture2D(tri, p.zy).r*w.x + texture2D(tri, p.xz).r*w.y + texture2D(tri, p.xy).r*w.z; }
` + sh.fragmentShader
        .replace('#include <color_fragment>', '#include <color_fragment>\nfloat tv = triVal(); diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2)) * pow(tv*1.22, 1.7);')
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = clamp(roughnessFactor + (0.75 - tv)*0.35, 0.05, 1.0);')
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
{ float h = tv*relieve; vec3 sx = dFdx(-vViewPosition), sy = dFdy(-vViewPosition);
  vec3 gA = cross(sy, normal), gB = cross(normal, sx); float det = dot(sx, gA);
  vec3 grad = sign(det)*(dFdx(h)*gA + dFdy(h)*gB); normal = normalize(abs(det)*normal - grad); }`);
    };
    m.customProgramCacheKey = () => 'tri';
    return m;
  }
  // pelo corto: cada capa deja ver solo las fibras que llegan hasta ahí
  const fibra = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.75, skinning: true });
  fibra.onBeforeCompile = sh => {
    sh.vertexShader = 'varying vec3 vB; varying vec2 vD;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvB = position; vD = uv;');
    sh.fragmentShader = 'varying vec3 vB; varying vec2 vD;\nfloat hs(vec3 p){ return fract(sin(dot(p, vec3(12.99, 78.23, 37.72)))*43758.55); }\n' + sh.fragmentShader
      .replace('#include <color_fragment>', '#include <color_fragment>\nfloat f = hs(floor(vB*1500.)); if (f > vD.x*0.97 || vD.y > 0.25 + hs(floor(vB*1500.)+7.)*0.8) discard; diffuseColor.rgb = pow(diffuseColor.rgb, vec3(2.2)) * (0.7 + hs(floor(vB*1500.)+3.)*0.6);');
  };
  fibra.customProgramCacheKey = () => 'fibra';
  // la camisa: estampado de atardecer con palmeras y EBM bien grande en la espalda (centro de la textura)
  const texCamisa = new THREE.CanvasTexture(lienzo(2048, 1024, (g, w, h) => {
    const d = g.createLinearGradient(0, 0, 0, h); d.addColorStop(0, '#0c2f45'); d.addColorStop(0.55, '#12485a'); d.addColorStop(0.72, '#c0436c'); d.addColorStop(0.86, '#f07a4a'); d.addColorStop(1, '#ffb45c');
    g.fillStyle = d; g.fillRect(0, 0, w, h);
    const hoja = (x, y, a, l, color) => {
      g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = color;
      g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * 0.5, -l * 0.16, l, l * 0.05); g.quadraticCurveTo(l * 0.5, l * 0.02, 0, 0); g.fill();
      for (let i = 1; i < 11; i++) { const t = i / 11, px = t * l, py = -l * 0.09 * Math.sin(t * 3.14) + l * 0.03 * t; for (const s_ of [-1, 1]) { g.beginPath(); g.moveTo(px, py); g.quadraticCurveTo(px + l * 0.08, py + s_ * l * 0.09, px + l * 0.17, py + s_ * l * 0.17 * (1 - t * 0.5)); g.quadraticCurveTo(px + l * 0.03, py + s_ * l * 0.06, px - l * 0.03, py); g.fill(); } }
      g.restore();
    };
    const COL = ['rgba(8,26,34,.85)', 'rgba(36,190,176,.8)', 'rgba(255,96,140,.85)', 'rgba(250,214,140,.75)'];
    for (let k = 0; k < 95; k++) {
      const x = az() * w, y = az() * h, c = COL[az() * 4 | 0], l = 60 + az() * 110, n = 4 + (az() * 3 | 0), a0 = az() * 6.3;
      for (const dx of [-w, 0, w]) for (let i = 0; i < n; i++) hoja(x + dx, y, a0 + i * 6.283 / n, l, c);
    }
    const p = g.createPattern(TEX.lino, 'repeat'); g.globalCompositeOperation = 'multiply'; g.fillStyle = p; g.globalAlpha = 0.55; g.fillRect(0, 0, w, h); g.globalAlpha = 1; g.globalCompositeOperation = 'source-over';
    // la placa de la espalda
    const cx = w / 2, cy = h * (1 - 0.6);
    g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineJoin = 'round';
    g.font = '900 270px "Arial Black",Arial,Helvetica,sans-serif';
    const ancho = g.measureText('EBM').width, k = Math.min(1, 600 / ancho);
    g.save(); g.translate(cx, cy); g.scale(k, 1);
    g.lineWidth = 54; g.strokeStyle = '#071a24'; g.strokeText('EBM', 0, 0);
    g.lineWidth = 18; g.strokeStyle = '#d9a83f'; g.strokeText('EBM', 0, 0);
    g.fillStyle = '#fffaf0'; g.fillText('EBM', 0, 0);
    g.restore();
    g.font = 'italic 800 62px "Arial Black",Arial,sans-serif'; g.lineWidth = 14; g.strokeStyle = '#071a24';
    g.strokeText('AGENCIA IA', cx, cy + 185); g.fillStyle = '#ffd36b'; g.fillText('AGENCIA IA', cx, cy + 185);
  }));
  texCamisa.encoding = THREE.sRGBEncoding; texCamisa.anisotropy = aniso; texCamisa.wrapS = THREE.RepeatWrapping;
  const MAT = {
    fibra,
    lino: pbr(TEX.lino, { escala: 1.9, rugoso: 0.93, relieve: 0.0016 }),
    cuero: pbr(TEX.cuero, { escala: 3.6, rugoso: 0.58, relieve: 0.0024 }),
    metal: pbr(TEX.metal, { escala: 5, rugoso: 0.34, metal: 0.85, relieve: 0.0008 }),
    pelo: pbr(TEX.pelo, { escala: 14, rugoso: 0.8, relieve: 0.0022 }),
    piel: new THREE.MeshStandardMaterial({ map: piel, roughness: 0.62, metalness: 0, skinning: true }),
    ojo: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.18, metalness: 0, skinning: true }),
    camisa: new THREE.MeshStandardMaterial({ map: texCamisa, emissive: 0xffffff, emissiveMap: texCamisa, emissiveIntensity: 0.16, roughness: 0.75, skinning: true }),
    oro: new THREE.MeshStandardMaterial({ color: 0xffc95e, roughness: 0.22, metalness: 1, skinning: true, envMapIntensity: 1.4 }),
    gafas: new THREE.MeshStandardMaterial({ color: 0x0a0a10, roughness: 0.04, metalness: 0.9, skinning: true, envMapIntensity: 1.8 })
  };

  const grupo = new THREE.Group();
  const huesos = info.huesos.map(h => { const b = new THREE.Bone(); b.name = h.n; return b; });
  info.huesos.forEach((h, i) => {
    const p = h.p < 0 ? [0, 0, 0] : info.huesos[h.p].c;
    huesos[i].position.set(h.c[0] - p[0], h.c[1] - p[1], h.c[2] - p[2]);
    (h.p < 0 ? grupo : huesos[h.p]).add(huesos[i]);
  });
  grupo.updateMatrixWorld(true);
  const esqueleto = new THREE.Skeleton(huesos);
  // En el juego: salida en color real (el juego no convierte), un poco de relleno para la noche y metal menos espejo
  if (opciones.juego) {
    MAT.metal.metalness = 0.35; MAT.metal.roughness = 0.45;
    for (const [nombre, m] of Object.entries(MAT)) {
      const antes = m.onBeforeCompile, clave = m.customProgramCacheKey();
      m.onBeforeCompile = sh => { antes(sh); sh.fragmentShader = sh.fragmentShader.replace('#include <encodings_fragment>', 'gl_FragColor.rgb = pow(gl_FragColor.rgb + diffuseColor.rgb * 0.2, vec3(0.4545));'); };
      m.customProgramCacheKey = () => 'juego-' + nombre + clave;
    }
  }
  // se juntan las piezas que comparten material: muchas menos llamadas de dibujo
  const dobles = {}, grupos = new Map();
  for (const q of info.piezas) {
    let o = q.o;
    const lee = (T, n) => { const a = new T(bin, o, n); o += Math.ceil(a.byteLength / 4) * 4; return a; };
    const d = { P: lee(Float32Array, q.n * 3), N: lee(Float32Array, q.n * 3), UV: lee(Float32Array, q.n * 2), C: lee(Float32Array, q.n * 3),
      Wt: lee(Float32Array, q.n * 4), Om: lee(Float32Array, q.n), J: lee(Uint16Array, q.n * 4), I: lee(Uint16Array, q.t * 3), n: q.n };
    const sombra = /lino|cuero|camisa/.test(q.mat), recibe = !/ojo|lente/.test(q.nombre);
    const k = [q.mat, !!q.doble, sombra, recibe].join();
    if (!grupos.has(k)) grupos.set(k, { q, sombra, recibe, l: [] });
    grupos.get(k).l.push(d);
  }
  const ondulan = [];
  for (const { q, sombra, recibe, l } of grupos.values()) {
    const total = l.reduce((s, d) => s + d.n, 0), g = new THREE.BufferGeometry();
    const junta = (campo, T, tam) => { const a = new T(total * tam); let o = 0; for (const d of l) { a.set(d[campo], o); o += d.n * tam; } return a; };
    const P = junta('P', Float32Array, 3), Om = junta('Om', Float32Array, 1);
    g.setAttribute('position', new THREE.BufferAttribute(P, 3));
    g.setAttribute('normal', new THREE.BufferAttribute(junta('N', Float32Array, 3), 3));
    g.setAttribute('uv', new THREE.BufferAttribute(junta('UV', Float32Array, 2), 2));
    g.setAttribute('color', new THREE.BufferAttribute(junta('C', Float32Array, 3), 3));
    g.setAttribute('skinIndex', new THREE.BufferAttribute(junta('J', Uint16Array, 4), 4));
    g.setAttribute('skinWeight', new THREE.BufferAttribute(junta('Wt', Float32Array, 4), 4));
    const I = []; let base_ = 0; for (const d of l) { for (const i of d.I) I.push(i + base_); base_ += d.n; }
    g.setIndex(new THREE.BufferAttribute(total > 65535 ? new Uint32Array(I) : new Uint16Array(I), 1));
    let mat = MAT[q.mat];
    if (q.doble) {
      if (!dobles[q.mat]) { const m = dobles[q.mat] = mat.clone(); m.side = THREE.DoubleSide; m.onBeforeCompile = mat.onBeforeCompile; m.customProgramCacheKey = mat.customProgramCacheKey; }
      mat = dobles[q.mat];
    }
    const m = new THREE.SkinnedMesh(g, mat); m.name = q.mat; m.frustumCulled = false; m.castShadow = sombra; m.receiveShadow = recibe;
    grupo.add(m); m.bind(esqueleto, new THREE.Matrix4());
    const moviles = []; Om.forEach((v, i) => { if (v > 0) moviles.push(i); });
    if (moviles.length) ondulan.push({ g, base: Float32Array.from(P), om: Om, moviles });
  }

  // ---------- posturas: cada hueso apunta en una dirección ----------
  const H = {}; info.huesos.forEach((h, i) => H[h.n] = { b: huesos[i], dir: new THREE.Vector3(h.f[0] - h.c[0], h.f[1] - h.c[1], h.f[2] - h.c[2]).normalize(), i, padre: h.p });
  const Q = new THREE.Quaternion(), Q2 = new THREE.Quaternion(), V3 = THREE.Vector3;
  // pon(hueso, [x,y,z]): lleva el hueso a esa dirección, dentro del espacio del cuerpo
  function pon(n, d) {
    const h = H[n]; grupo.updateMatrixWorld(true);
    h.b.parent.getWorldQuaternion(Q); grupo.getWorldQuaternion(Q2); Q.premultiply(Q2.invert());
    const quiero = new V3(...d).normalize().applyQuaternion(Q.clone().invert());
    h.b.quaternion.setFromUnitVectors(h.dir, quiero);
  }
  const gira = (n, x, y = 0, z = 0) => H[n].b.rotation.set(x, y, z);
  function quieto() {
    huesos.forEach(b => b.quaternion.identity());
    for (const [l, s] of [['l', 1], ['r', -1]]) {
      pon('upperarm_' + l, [s * 0.22, -1, -0.02]); pon('lowerarm_' + l, [s * 0.13, -1, 0.14]); pon('hand_' + l, [s * 0.06, -1, 0.14]);
      for (const d of ['index', 'middle', 'ring', 'pinky']) for (const k of [1, 2, 3]) H[`${d}_0${k}_${l}`].b.quaternion.setFromAxisAngle(new V3(0, 0, 1), -s * 0.16 * k);
      pon('thigh_' + l, [s * 0.075, -1, 0.012]); pon('calf_' + l, [s * 0.04, -1, -0.03]);
      pon('foot_' + l, [s * 0.16, -0.55, 0.83]);
    }
    gira('head', 0.09);
  }
  // viento en la capa, el faldón y la faja: vuelo 0 = en reposo, 1 = corriendo
  function viento(t, vuelo = 0.1) {
    for (const o of ondulan) {
      const p = o.g.attributes.position, b = o.base;
      for (const i of o.moviles) {
        const k = o.om[i];
        const x = b[i * 3], y = b[i * 3 + 1], z = b[i * 3 + 2], ola = Math.sin(t * 6 + y * 9 + x * 11) * 0.028 * k * (0.25 + vuelo);
        p.setXYZ(i, x * (1 + 0.12 * k * vuelo), y + 0.22 * k * vuelo * vuelo, z - 0.42 * k * vuelo + ola);
      }
      p.needsUpdate = true;
    }
  }
  quieto(); viento(0, 0.06);
  return { grupo, huesos: H, quieto, pon, gira, viento, alto: info.alto };
}
