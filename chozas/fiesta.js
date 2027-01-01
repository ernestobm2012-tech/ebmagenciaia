'use strict';
// Las dos versiones de cada juego. Nochevieja (las 12 uvas, como siempre) y Reyes (?v=reyes):
// 12 regalos, noche estrellada y, al encontrarlos todos, llegan los tres Reyes Magos.
window.FIESTA = (() => {
  const reyes = new URLSearchParams(location.search).get('v') === 'reyes';
  const juego = /sombra/.test(location.pathname) ? 'creed' : /vice/.test(location.pathname) ? 'vice' : 'clasico';
  const ruta = { clasico: 'chozas/', creed: 'chozas/sombra/', vice: 'chozas/vice/' }[juego];
  const $f = id => document.getElementById(id);

  // ---------- la pantalla de victoria: logo de EBM y compartir también en el clásico ----------
  const fin = $f('fin');
  if (fin && juego === 'clasico') {
    const caja = fin.querySelector('.caja');
    const logo = Object.assign(document.createElement('img'), { src: 'https://ebmagenciaia.es/assets/logo-ebm.webp', alt: 'EBM Agencia IA' });
    logo.style.cssText = 'display:block;width:170px;max-width:60%;margin:0 auto 10px';
    caja.prepend(logo);
    const b = Object.assign(document.createElement('button'), { textContent: '📤 Compartir' });
    b.onclick = async () => {
      const url = `https://ebmagenciaia.es/${ruta}?v=${reyes ? 'reyes' : 'nochevieja'}`;
      const text = `${$f('resumen').textContent.split('.')[0]}. ¿Me ganas? Juega en Chozas de Canales 3D: ${url}`;
      try { if (navigator.share) return await navigator.share({ text }); } catch (e) { if (e.name === 'AbortError') return; }
      window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
    };
    $f('otra').before(b);
  }
  if (!reyes) {
    if (fin && juego === 'creed') fin.querySelector('h1').textContent = '¡Feliz 2027! 🎆';
    return { reyes, escena: (ya, ms) => setTimeout(ya, ms) };
  }

  // ---------- textos: donde pone uvas, regalos ----------
  const CAMBIOS = [[/\bLas (12 )?uvas\b/g, 'Los $1regalos'], [/\blas (12 )?uvas\b/g, 'los $1regalos'], [/\buvas limpias\b/g, 'regalos limpios'],
    [/Entrar en Chozas Vice/g, 'Buscar los regalos 🎁'], [/\bUvas\b/g, 'Regalos'], [/\buvas\b/g, 'regalos'], [/\buva\b/g, 'regalo'], [/🍇/g, '🎁']];
  const traduce = t => CAMBIOS.reduce((s, [a, b]) => s.replace(a, b), String(t));
  const repasa = n => {
    if (n.nodeType === 3) { const t = traduce(n.nodeValue); if (t !== n.nodeValue) n.nodeValue = t; }
    else if (n.nodeType === 1 && !/SCRIPT|STYLE|TEXTAREA|INPUT/.test(n.tagName)) n.childNodes.forEach(repasa);
  };
  const pintar = CanvasRenderingContext2D.prototype.fillText;   // también lo escrito en el mapa y en la tarjeta de compartir
  CanvasRenderingContext2D.prototype.fillText = function (t, ...r) { return pintar.call(this, traduce(t), ...r); };
  if (navigator.share) {
    const comparte = navigator.share.bind(navigator);
    const con = s => s && traduce(s).replace(new RegExp(`(ebmagenciaia\\.es/${ruta})(?![\\w?/])`, 'g'), '$1?v=reyes');
    try { navigator.share = d => comparte(Object.assign({}, d, d.text && { text: con(d.text) }, d.url && { url: con(d.url) })); } catch (e) {}
  }

  // ---------- ranking aparte ----------
  const MODO = { clasico: 'reyes', creed: 'reyes-sombra', vice: 'reyes-vice' }[juego], pide = window.fetch.bind(window);
  window.fetch = (u, o) => {
    if (String(u).includes('/functions/v1/juego') && o && o.body) {
      const d = JSON.parse(o.body);
      if (d.a === 'uvas' || d.a === 'sombra' || d.a === 'vice') d.a = MODO;
      if (d.a === 'ranking') d.m = MODO;
      o = Object.assign({}, o, { body: JSON.stringify(d) });
    }
    return pide(u, o);
  };

  // ---------- portada ----------
  document.title = 'Reyes · ' + document.title;
  const menu = $f('menu'), parrafo = menu && menu.querySelector('p:not(.ebm)');
  if (parrafo) parrafo.innerHTML = {
    clasico: 'Es la <b>noche de Reyes</b> y <b>12 regalos</b> se han escondido por todo el pueblo. Encuéntralos y vendrán Sus Majestades.',
    creed: '<b>Noche de Reyes.</b> El pueblo duerme con niebla y hay <b>12 regalos</b> escondidos. Encuéntralos y vendrán Sus Majestades.',
    vice: '<b>Noche de Reyes.</b> Hay <b>12 regalos</b> por todo el pueblo: búscalos en el descapotable antes de que pasen los Reyes.'
  }[juego];
  if (fin) { const h = fin.querySelector('h1'); if (h) h.textContent = '¡Han llegado los Reyes! 👑'; }
  repasa(document.body);
  new MutationObserver(l => l.forEach(m => m.type === 'characterData' ? repasa(m.target) : m.addedNodes.forEach(repasa)))
    .observe(document.body, { childList: true, characterData: true, subtree: true });

  // Vice trabaja en color lineal: lo que se crea después hay que convertirlo
  const tono = c => juego === 'vice' ? new THREE.Color(c).convertSRGBToLinear() : c;
  // ---------- los regalos ----------
  const papel = [0xd8342c, 0x2f7fd0, 0x2f9e57, 0x8a4fc0, 0xe08a1e, 0xd84c8c];
  const lazo = new THREE.MeshLambertMaterial({ color: tono(0xffd34d), emissive: tono(0x6a4a00) });
  let n = 0;
  function regalo() {
    const g = new THREE.Group(), c = papel[n++ % papel.length], mat = new THREE.MeshLambertMaterial({ color: tono(c), emissive: tono(c), emissiveIntensity: 0.28 });
    const pon = (geo, m, x, y, z, rz = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.rotation.z = rz; g.add(o); return o; };
    pon(new THREE.BoxGeometry(1.1, 0.9, 1.1), mat, 0, 0, 0);
    pon(new THREE.BoxGeometry(1.22, 0.24, 1.22), mat, 0, 0.5, 0);
    pon(new THREE.BoxGeometry(0.2, 1.08, 1.25), lazo, 0, 0.07, 0); pon(new THREE.BoxGeometry(1.25, 1.08, 0.2), lazo, 0, 0.07, 0);
    for (const s of [-1, 1]) pon(new THREE.TorusGeometry(0.2, 0.065, 8, 16), lazo, s * 0.19, 0.78, 0, s * 0.6);
    return g;
  }
  for (const u of uvas) {
    for (const h of u.m.children) if (h.geometry === geoUva || (h.geometry.parameters && h.geometry.parameters.height < 1)) h.visible = false;
    const g = regalo(); u.m.add(g); u.m.children.unshift(u.m.children.pop());   // delante: lo último del grupo lo usa cada juego para su brillo
  }

  // ---------- noche estrellada ----------
  const estrellasCielo = () => {
    const p = [];
    for (let i = 0; i < 700; i++) { const a = i * 2.399, h = 0.08 + ((i * 0.618) % 1) * 0.9, r = Math.sqrt(1 - h * h); p.push(Math.cos(a) * r * 380, h * 380, Math.sin(a) * r * 380); }
    const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
    const m = new THREE.Points(geo, new THREE.PointsMaterial({ color: 0xffffff, size: 1.8, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.9, toneMapped: false }));
    m.frustumCulled = false; m.onBeforeRender = (r, s, cam) => { m.position.copy(cam.position); m.updateMatrixWorld(); }; scene.add(m);
  };
  if (juego === 'clasico') {
    ponerNoche(true);
    for (const id of ['jugar', 'pasear', 'otra']) { const b = $f(id), antes = b && b.onclick; if (antes) b.onclick = e => { antes.call(b, e); ponerNoche(true); }; }
    $f('jugar').textContent = 'Buscar los regalos 🎁';
  }
  if (juego === 'vice') {
    const lin = h => new THREE.Color(h).convertSRGBToLinear();
    scene.background = lin(0x0b1230); scene.fog = new THREE.Fog(lin(0x16204a), 60, 430);
    sol.color.copy(lin(0x9fb4ff)); sol.intensity = 0.9; cielo.color.copy(lin(0x6a7cd0)); cielo.groundColor.copy(lin(0x4a3a50)); cielo.intensity = 0.55;
    estrellasCielo();
  }

  // ---------- los tres Reyes Magos ----------
  function rey({ manto, tunica, piel, barba, corona }) {
    const g = new THREE.Group();
    const L = (c, extra) => new THREE.MeshLambertMaterial(Object.assign({ color: tono(c), emissive: tono(c), emissiveIntensity: juego === 'vice' ? 0.1 : 0.22 }, extra));
    const pon = (geo, mat, x, y, z, padre = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); m.castShadow = true; padre.add(m); return m; };
    const perfil = pts => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), 20);
    const oro = L(0xf2c34a), armino = L(0xf4f0e6), piel_ = L(piel), ropa = L(tunica), capa = L(manto, { side: THREE.DoubleSide });
    pon(perfil([[0.46, 0], [0.42, 0.25], [0.3, 0.9], [0.25, 1.25], [0.28, 1.45], [0.13, 1.58], [0, 1.6]]), ropa, 0, 0, 0);          // túnica
    pon(perfil([[0.47, 0.02], [0.47, 0.12], [0.43, 0.13]]), oro, 0, 0, 0);
    pon(new THREE.CylinderGeometry(0.27, 0.29, 0.1, 20), oro, 0, 0.98, 0);                                                          // fajín
    const geoCapa = new THREE.CylinderGeometry(0.33, 0.68, 1.45, 24, 1, true, Math.PI * 0.35, Math.PI * 1.3);
    pon(geoCapa, capa, 0, 0.78, -0.03);
    pon(new THREE.TorusGeometry(0.27, 0.085, 8, 22), armino, 0, 1.47, 0).rotation.x = Math.PI / 2;                                    // cuello de armiño
    pon(new THREE.SphereGeometry(0.2, 18, 14), piel_, 0, 1.76, 0);
    for (const s of [-1, 1]) pon(new THREE.SphereGeometry(0.024, 8, 6), L(0x1a120e), s * 0.07, 1.8, 0.185);
    pon(new THREE.SphereGeometry(0.035, 8, 6), piel_, 0, 1.74, 0.2);
    const pelo = L(barba);
    const b = pon(new THREE.ConeGeometry(0.15, 0.36, 14), pelo, 0, 1.52, 0.15); b.rotation.x = Math.PI - 0.18; b.scale.z = 0.6;
    pon(new THREE.TorusGeometry(0.065, 0.028, 6, 12, Math.PI), pelo, 0, 1.69, 0.185);
    pon(new THREE.SphereGeometry(0.22, 16, 10, Math.PI, Math.PI, 0, Math.PI * 0.75), pelo, 0, 1.76, -0.015);                         // melena
    pon(new THREE.CylinderGeometry(0.175, 0.165, 0.13, 20, 1, true), L(0xf2c34a, { side: THREE.DoubleSide }), 0, 1.97, 0);
    for (let i = 0; i < 7; i++) {
      const a = i / 7 * Math.PI * 2;
      pon(new THREE.ConeGeometry(0.035, 0.13, 6), oro, Math.sin(a) * 0.17, 2.09, Math.cos(a) * 0.17);
      pon(new THREE.SphereGeometry(0.022, 6, 5), L(corona), Math.sin(a + 0.45) * 0.175, 1.97, Math.cos(a + 0.45) * 0.175);
    }
    for (const s of [-1, 1]) {                                                                                                       // brazos con el regalo delante
      const br = pon(new THREE.CylinderGeometry(0.075, 0.11, 0.56, 10), ropa, s * 0.3, 1.24, 0.16); br.rotation.x = -1.05; br.rotation.z = s * 0.28;
      pon(new THREE.SphereGeometry(0.065, 10, 8), piel_, s * 0.21, 1.1, 0.42);
    }
    const caja = regalo(); caja.scale.setScalar(0.34); caja.position.set(0, 1.13, 0.48); g.add(caja);
    g.userData.caja = caja; g.scale.setScalar(1.12); return g;
  }

  let enMarcha = null;
  function escena(ya) {
    if (enMarcha) { enMarcha(); enMarcha = null; }
    // los Reyes salen por donde hay sitio, y la cámara se pone baja y cerca: así no los tapa un porche ni una pared
    const base = jugador.position.clone(), solidos = [], rayo = new THREE.Raycaster();
    const ver = o => { if (o === jugador) return; if (o.isMesh && !o.isInstancedMesh && !o.material.transparent) solidos.push(o); o.children.forEach(ver); };
    scene.children.forEach(ver);
    const libre = (g, hasta) => { rayo.set(base.clone().setY(base.y + 1.4), new THREE.Vector3(Math.sin(g), 0, Math.cos(g))); rayo.far = hasta; const h = rayo.intersectObjects(solidos, false)[0]; return h ? h.distance : hasta; };
    let a = jugador.rotation.y, mejor = -1, atras = 5.5;
    for (let i = 0; i < 8; i++) {
      const g = jugador.rotation.y + i * Math.PI / 4, delante = libre(g, 10), detras = libre(g + Math.PI, 5.5);
      if (delante + detras * 1.5 > mejor + 0.5) { mejor = delante + detras * 1.5; a = g; atras = detras; }
    }
    jugador.rotation.y = a;
    const fx = Math.sin(a), fz = Math.cos(a), lejosCam = Math.max(2.5, atras - 0.4);
    const antes = scene.onBeforeRender;
    scene.onBeforeRender = (r_, s_, cam) => {
      cam.position.set(base.x - fx * lejosCam - fz * 1.3, base.y + 2.6, base.z - fz * lejosCam + fx * 1.3);
      cam.lookAt(base.x + fx * 4, base.y + 1.5, base.z + fz * 4); cam.updateMatrixWorld();
    };
    const suelta = () => { scene.onBeforeRender = antes; };
    const reyes_ = [
      rey({ manto: 0x8e1f2c, tunica: 0xd9a82c, piel: 0xe6b48e, barba: 0xf2efe8, corona: 0xd8342c }),   // Melchor
      rey({ manto: 0x1f6b45, tunica: 0x9a4a2a, piel: 0xd9a37c, barba: 0x8a4a20, corona: 0x2f7fd0 }),   // Gaspar
      rey({ manto: 0x4a2a86, tunica: 0x1f6f8a, piel: 0x6b4430, barba: 0x1c1512, corona: 0x2f9e57 })    // Baltasar
    ];
    reyes_.forEach(r => scene.add(r));
    // la estrella que los guía
    const cv = document.createElement('canvas'); cv.width = cv.height = 128;
    const g = cv.getContext('2d'); g.fillStyle = '#fff3bd'; g.shadowColor = '#ffd34d'; g.shadowBlur = 18; g.beginPath();
    for (let i = 0; i < 16; i++) { const r = i % 2 ? 9 : i % 4 ? 30 : 58, t = i * Math.PI / 8; g[i ? 'lineTo' : 'moveTo'](64 + Math.sin(t) * r, 64 - Math.cos(t) * r); }
    g.fill();
    const estrella = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(cv), fog: false, depthWrite: false, toneMapped: false }));
    estrella.scale.set(3, 3, 1); scene.add(estrella);
    const luz = new THREE.PointLight(0xffd98a, 1.4, 16); scene.add(luz);
    const aviso = Object.assign(document.createElement('div'), { textContent: '👑 ¡Vienen los Reyes Magos!' });
    aviso.style.cssText = 'position:fixed;left:50%;top:22%;transform:translateX(-50%);white-space:nowrap;background:#3a1d6e;color:#ffe9a8;font:800 18px system-ui;padding:10px 18px;border-radius:999px;border:2px solid #ffd34d;z-index:6';
    document.body.append(aviso);
    const t0 = performance.now(), entrega = new THREE.Vector3(), desde = new THREE.Vector3();
    let dado = null, viva = true;
    enMarcha = () => { viva = false; suelta(); reyes_.forEach(r => scene.remove(r)); scene.remove(estrella, luz); if (dado) scene.remove(dado); aviso.remove(); };
    const paso = ahora => {
      if (!viva) return;
      const t = (ahora - t0) / 1000, k = Math.min(1, t / 4.2), d = 15 - 11.2 * k;
      reyes_.forEach((r, i) => {
        const lado = [-1.7, 0.25, 2][i], lejos = d + (i === 1 ? 0.5 : 0);
        r.position.set(base.x + fx * lejos - fz * lado, base.y + (k < 1 ? Math.abs(Math.sin(t * 6 + i)) * 0.07 : 0), base.z + fz * lejos + fx * lado);
        r.rotation.y = a + Math.PI + (k < 1 ? Math.sin(t * 6 + i) * 0.06 : [0.35, 0, -0.35][i]);
      });
      estrella.position.set(base.x + fx * (d + 2), base.y + 6 + Math.sin(t * 2) * 0.25, base.z + fz * (d + 2));
      luz.position.set(base.x + fx * (d - 1.5), base.y + 3, base.z + fz * (d - 1.5));
      if (t > 4.6 && !dado) {   // el rey del medio te entrega su regalo
        const c = reyes_[1].userData.caja; dado = regalo(); c.getWorldPosition(desde); c.visible = false; scene.add(dado);
        aviso.textContent = '🎁 «Este es para ti»'; campanadas(); cohetes();
      }
      if (dado) {
        const q = Math.min(1, (t - 4.6) / 1.6);
        entrega.set(base.x, base.y + 2.35, base.z);
        dado.position.lerpVectors(desde, entrega, q); dado.position.y += Math.sin(q * Math.PI) * 1.2;
        dado.scale.setScalar(0.34 + q * 0.14); dado.rotation.y = t * 3;
      }
      requestAnimationFrame(paso);
    };
    requestAnimationFrame(paso);
    setTimeout(() => { if (viva) { aviso.remove(); ya(); } }, 8200);
    // al volver a jugar, los Reyes se van
    for (const s of ['#otra', '#seguir', '#finVice .otra', '#finVice .sigue']) {
      const vigila = () => { const b = document.querySelector(s); if (b) b.addEventListener('click', () => { if (enMarcha) { enMarcha(); enMarcha = null; } }, { once: true }); };
      setTimeout(vigila, 8300);
    }
  }
  return { reyes, escena, regalo, traduce };
})();
