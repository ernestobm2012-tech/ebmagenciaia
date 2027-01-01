'use strict';
// Publicidad de EBM Agencia IA por el pueblo. Cada juego pone la suya con su estilo:
// bloques (Clásico), madera y estandartes antiguos (Sombra) y neón (Vice, en vice/pueblo.js).
(() => {
  const estilo = window.PUBLI || 'bloques';
  const ANISO = renderer.capabilities.getMaxAnisotropy();
  let s = 5; const az = () => (s = (s * 16807) % 2147483647) / 2147483647;
  const textura = cv => { const t = new THREE.CanvasTexture(cv); t.anisotropy = ANISO; return t; };
  const lienzo_ = (w, h, f) => { const cv = document.createElement('canvas'); cv.width = w; cv.height = h; f(cv.getContext('2d'), w, h); return cv; };

  // letra de puntos para el estilo de bloques (5 x 7)
  const LETRAS = { A: '01110100011000111111100011000110001', B: '11110100011111010001100011000111110', C: '01110100011000010000100001000101110', E: '11111100001000011110100001000011111', G: '01110100011000010111100011000101111', I: '11111001000010000100001000010011111', M: '10001110111010110101100011000110001', N: '10001110011010110011100011000110001', S: '01111100001000001110000010000111110', ' ': '00000000000000000000000000000000000', '.': '00000000000000000000000000110001100', '@': '01110100011011110101101111000001110' };
  const puntos = (g, texto, cx, y, p, color, sombra) => {
    const t = texto.toUpperCase(), w = t.length * 6 * p - p;
    [[p * 0.6, sombra], [0, color]].forEach(([d, c]) => {
      g.fillStyle = c;
      [...t].forEach((l, i) => { const m = LETRAS[l]; if (!m) return; for (let k = 0; k < 35; k++) if (m[k] === '1') g.fillRect(Math.round(cx - w / 2 + (i * 6 + k % 5) * p + d), y + (k / 5 | 0) * p + d, p, p); });
    });
  };

  // los tres anuncios
  const TEXTOS = [['EBM', 'AGENCIA IA'], ['EBM', 'EBMAGENCIAIA.ES'], ['EBM', '@EBMAGENCIAIA']];

  function dibujoBloques([a, b], n) {
    return lienzo_(512, 256, (g, w, h) => {
      const tablas = [['#8a6237', '#7a552f', '#96703f'], ['#5b8c3a', '#4e7a31', '#68a043'], ['#6f7780', '#626a72', '#7d858e']][n % 3];
      for (let y = 0; y < h; y += 32) for (let x = 0; x < w; x += 32) { g.fillStyle = tablas[az() * 3 | 0]; g.fillRect(x, y, 32, 32); g.fillStyle = 'rgba(0,0,0,.14)'; g.fillRect(x, y + 28, 32, 4); g.fillRect(x + 28, y, 4, 32); }
      g.strokeStyle = '#3a2a18'; g.lineWidth = 16; g.strokeRect(8, 8, w - 16, h - 16);
      puntos(g, a, w / 2, 34, 16, '#ffd83d', '#3a2a18');
      puntos(g, b, w / 2, 176, Math.min(8, Math.floor((w - 60) / (b.length * 6))), '#ffffff', '#2a1c0e');
    });
  }

  function dibujoAntiguo([a, b], n) {
    return lienzo_(512, 320, (g, w, h) => {
      const tela = n % 2 === 0;   // estandarte de tela o tablón de taberna
      if (tela) {
        g.fillStyle = '#7d1c1c'; g.beginPath(); g.moveTo(0, 0); g.lineTo(w, 0); g.lineTo(w, h - 46); g.lineTo(w / 2, h); g.lineTo(0, h - 46); g.fill();
        for (let x = 0; x < w; x += 3) { g.fillStyle = `rgba(0,0,0,${az() * 0.14})`; g.fillRect(x, 0, 2, h - 46); }
        g.strokeStyle = '#d9b25c'; g.lineWidth = 7; g.beginPath(); g.moveTo(16, 16); g.lineTo(w - 16, 16); g.lineTo(w - 16, h - 56); g.lineTo(w / 2, h - 16); g.lineTo(16, h - 56); g.closePath(); g.stroke();
      } else {
        for (let y = 0; y < h; y += 64) {
          g.fillStyle = ['#5a3c22', '#654427', '#4f341d'][az() * 3 | 0]; g.fillRect(0, y, w, 62);
          g.strokeStyle = 'rgba(25,14,6,.45)'; g.lineWidth = 1.5;
          for (let i = 0; i < 12; i++) { const yy = y + az() * 60; g.beginPath(); g.moveTo(0, yy); g.bezierCurveTo(w * 0.3, yy + az() * 12 - 6, w * 0.7, yy + az() * 12 - 6, w, yy); g.stroke(); }
        }
        g.fillStyle = '#2b2826'; for (const x of [22, w - 22]) for (const y of [22, h - 22]) { g.beginPath(); g.arc(x, y, 9, 0, 7); g.fill(); }
        g.strokeStyle = '#2b2826'; g.lineWidth = 12; g.strokeRect(6, 6, w - 12, h - 12);
      }
      g.textAlign = 'center'; g.textBaseline = 'middle';
      const oro = g.createLinearGradient(0, 40, 0, 180); oro.addColorStop(0, '#fff0bd'); oro.addColorStop(1, '#c08a2e');
      g.fillStyle = oro; g.shadowColor = 'rgba(0,0,0,.6)'; g.shadowOffsetY = 5; g.shadowBlur = 4;
      g.font = '900 140px Georgia,"Times New Roman",serif'; g.fillText(a, w / 2, 112);
      const texto = b === 'AGENCIA IA' ? 'Agencia IA' : b.toLowerCase();
      let t = 56; do { g.font = `italic 700 ${t}px Georgia,"Times New Roman",serif`; t -= 2; } while (g.measureText(texto).width > w - 70);
      g.fillStyle = '#f4e4bd'; g.fillText(texto, w / 2, 222);
    });
  }

  const MADERA = new THREE.MeshLambertMaterial({ color: estilo === 'bloques' ? 0x6b4a2a : 0x3a2716 });
  function cartel(n) {
    const t = TEXTOS[n % 3], bloques = estilo === 'bloques';
    const tx = textura(bloques ? dibujoBloques(t, n) : dibujoAntiguo(t, n));
    if (bloques) { tx.magFilter = THREE.NearestFilter; }
    const ancho = bloques ? 3.4 : 2.6, alto = bloques ? 1.7 : 1.625;
    const g = new THREE.Group();
    const plano = new THREE.Mesh(new THREE.PlaneGeometry(ancho, alto), new THREE.MeshLambertMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: bloques ? 0.3 : 0.38, transparent: !bloques, alphaTest: 0.5 }));
    plano.position.z = 0.13; g.add(plano);
    const pon = (w, h, d, x, y, z, m = MADERA) => { const c = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); c.position.set(x, y, z); c.castShadow = true; g.add(c); return c; };
    if (bloques) { // marco de cubos
      for (let x = -ancho / 2; x <= ancho / 2 + 0.01; x += ancho / 10) { pon(0.3, 0.3, 0.24, x, alto / 2 + 0.1, 0.05); pon(0.3, 0.3, 0.24, x, -alto / 2 - 0.1, 0.05); }
      for (const x of [-ancho / 2 - 0.12, ancho / 2 + 0.12]) for (let y = -alto / 2 + 0.2; y < alto / 2; y += 0.34) pon(0.3, 0.3, 0.24, x, y, 0.05);
    } else { // barra de la que cuelga y dos faroles
      pon(ancho + 0.4, 0.09, 0.09, 0, alto / 2 + 0.05, 0.13);
      const llama = new THREE.MeshBasicMaterial({ color: 0xffb347 });
      for (const x of [-ancho / 2 - 0.22, ancho / 2 + 0.22]) pon(0.14, 0.2, 0.14, x, alto / 2 - 0.15, 0.2, llama);
    }
    return g;
  }

  // dónde: repartidos por el pueblo, en la pared más cercana que dé a la calle
  const ZONAS = [[22, -62], [8, -90], [12, 26], [45, -30], [55, 90], [-40, -110], [70, -88], [-140, 430], [-380, 480], [240, 90], [-220, 225], [-340, 90], [-230, -500], [-80, 300], [140, -40], [-150, -40]];
  const usadas = new Set(), puestos = [];
  ZONAS.forEach(([x, z], n) => {
    let mejor = null, m = 55;
    for (const e of edificios) {
      if (Math.abs(e.cx - x) > 80 || Math.abs(e.cz - z) > 80 || e.h < 4.2) continue;
      for (const c of e.caras || []) {
        if (!c || !c.calle || c.propia || c.L < 4 || usadas.has(c) || (c.tiendas && c.tiendas.length) || c.base > 0.2) continue;
        const cx = c.p[0] + c.ux * c.L / 2, cz = c.p[1] + c.uz * c.L / 2, d = Math.hypot(cx - x, cz - z);
        if (d < m && !ocupado(cx + c.ox * 2, cz + c.oz * 2)) { m = d; mejor = { c, cx, cz }; }
      }
    }
    if (!mejor) return;
    const { c, cx, cz } = mejor; usadas.add(c);
    const g = cartel(n);
    g.position.set(cx + c.ox * 0.05, PISO(cx + c.ox * 1.2, cz + c.oz * 1.2) + 3.25, cz + c.oz * 0.05);
    g.rotation.y = Math.atan2(c.ox, c.oz); scene.add(g);
    puestos.push([+cx.toFixed(1), +cz.toFixed(1), +c.ox.toFixed(2), +c.oz.toFixed(2)]);
  });
  window.__publi = puestos;
})();
