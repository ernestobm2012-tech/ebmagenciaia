'use strict';
// Chozas Vice: misiones, marcador, ranking de la semana, compartir y radio del coche.
function crearMisiones({ trafico, policia, pon, volante }) {
  const API = 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/juego';
  const enviar = body => fetch(API, { method: 'POST', body: JSON.stringify(body) });
  const color = h => new THREE.Color(h).convertSRGBToLinear();
  const crea = (tag, props, padre = document.body) => padre.appendChild(Object.assign(document.createElement(tag), props));
  const sitio = n => uvas.find(u => u.s.nombre === n).s;
  const de = (nombre, x, z) => ({ nombre, x, z });

  const MISIONES = [
    { id: 'uvas', icono: '🍇', nombre: 'Las 12 uvas', texto: 'Recoge las 12 uvas por todo el pueblo antes de 7 minutos, a pie o en coche. Cuenta para el ranking.', limite: 420, libre: true, base: 1000,
      puntos: () => uvas.map(u => u.s.nombre === 'Mi Pequeño Rincón' ? de(u.s.nombre, centro.entrada[0], centro.entrada[1])
        : u.s.nombre === 'La fuente de la entrada' ? de(u.s.nombre, 565, -173)   // en la calle: la isleta no se pisa con el coche
        : de(u.s.nombre, u.s.x, u.s.z)) },
    { id: 'paquete', icono: '📦', nombre: 'El paquete del Ayuntamiento', texto: 'Recoge el paquete en C.C. La Pocheca y llévalo al Ayuntamiento.', limite: 150, base: 300,
      puntos: () => [de('Recoge el paquete · La Pocheca', centro.entrada[0], centro.entrada[1]), de('Entrega en el Ayuntamiento', sitio('Ayuntamiento').x, sitio('Ayuntamiento').z)] },
    { id: 'futbol', icono: '⚽', nombre: 'Que empieza el partido', texto: 'Llega al campo de fútbol antes de que pite el árbitro.', limite: 80, base: 250,
      puntos: () => [de('Campo de fútbol', sitio('Campo de fútbol').x, sitio('Campo de fútbol').z)] },
    { id: 'aparca', icono: '🅿️', nombre: 'Aparca sin un rasguño', texto: 'Ve en coche al colegio, vuelve y aparca en la plaza. Un solo golpe y se acabó.', limite: 240, base: 400, coche: true,
      puntos: () => [de('Pasa por el colegio', sitio('El colegio').x, sitio('El colegio').z), Object.assign(de('Aparca en la plaza y párate', 8, -70), { parado: true })] }
  ];

  // ---------- marcas en el mundo ----------
  const haz = new THREE.CylinderGeometry(1.1, 1.1, 24, 20, 1, true), aro = new THREE.RingGeometry(1.5, 2.1, 32).rotateX(-Math.PI / 2);
  const mat = (c, o) => new THREE.MeshBasicMaterial({ color: color(c), transparent: true, opacity: o, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending });
  const HAZ = mat(0xffc93c, 0.16), ARO = mat(0xff2d8a, 0.85);
  const marcas = [];
  // el racimo, como en los otros dos juegos (en Reyes va un regalo)
  const UVA = new THREE.MeshPhongMaterial({ color: color(0x8fce3a), emissive: color(0x2c4a08), shininess: 80 });
  function racimo() {
    const g = new THREE.Group();
    for (const [x, y, z] of [[0, 0, 0], [-0.4, 0.42, 0], [0.4, 0.42, 0], [0, 0.45, 0.35], [0, 0.45, -0.35], [-0.55, 0.85, 0], [0, 0.88, 0], [0.55, 0.85, 0], [0, -0.42, 0]]) { const m = new THREE.Mesh(geoUva, UVA); m.position.set(x, y, z); g.add(m); }
    pieza(new THREE.CylinderGeometry(0.07, 0.07, 0.6, 5), 0x6b4a25, 0, 1.3, 0, g);
    return g;
  }
  function marca(p) {
    const g = new THREE.Group(), h = new THREE.Mesh(haz, HAZ), a = new THREE.Mesh(aro, ARO); h.position.y = 12; a.position.y = 0.14; g.add(h, a);
    let cosa = null;
    if (actual && actual.m.id === 'uvas') { cosa = FIESTA.reyes ? FIESTA.regalo() : racimo(); cosa.position.y = 1.4; g.add(cosa); }
    else if (FIESTA.reyes && !p.parado) { const r = FIESTA.regalo(); r.position.y = 1.5; g.add(r); }
    g.position.set(p.x, PISO(p.x, p.z), p.z); scene.add(g); marcas.push({ p, g, a, cosa });
  }
  const quitar = p => { for (let i = marcas.length - 1; i >= 0; i--) if (!p || marcas[i].p === p) { scene.remove(marcas[i].g); marcas.splice(i, 1); } };

  // ---------- pantalla ----------
  const barra = crea('div', { id: 'mision', hidden: true }); barra.innerHTML = '<span></span><button aria-label="Dejar la misión">✕</button>';
  const boton = crea('button', { id: 'bmisiones', className: 'arriba', textContent: '🎯' }); boton.setAttribute('aria-label', 'Misiones');
  const lista = crea('div', { className: 'velo vice-velo', id: 'misiones', hidden: true }), final = crea('div', { className: 'velo vice-velo', id: 'finVice', hidden: true });
  let puntos = 0, actual = null;
  const marcadorVice = () => { $('top').textContent = `VICE · ${puntos} pts`; };
  const suma = n => { puntos = Math.max(0, puntos + n); marcadorVice(); };

  boton.onclick = () => {
    lista.innerHTML = `<div class="caja"><h1>Misiones</h1>${MISIONES.map(m => `<button class="mis" data-id="${m.id}"><b>${m.icono} ${m.nombre}</b><span>${m.texto}</span></button>`).join('')}<button class="sec" data-id="">Seguir paseando</button></div>`;
    lista.hidden = false;
    lista.querySelectorAll('button').forEach(b => b.onclick = () => { lista.hidden = true; if (b.dataset.id) empezarMision(b.dataset.id); });
  };
  function empezarMision(id) {
    const m = MISIONES.find(x => x.id === id);
    policia.limpiar(); quitar();
    actual = { m, quedan: m.puntos(), total: 0, t: 0, golpes: trafico.yo.golpes };
    actual.total = actual.quedan.length;
    (m.libre ? actual.quedan : actual.quedan.slice(0, 1)).forEach(marca);
    barra.hidden = false; nota(660, 0.2); nota(880, 0.25, 0.14);
    pon(`${m.icono} ${m.texto}${volante() ? '' : ' Coge el descapotable, irás más rápido.'}`, 5);
  }
  barra.querySelector('button').onclick = () => { dejar(); pon('Misión cancelada.', 2); };
  function dejar() { actual = null; quitar(); barra.hidden = true; }
  function fallar(porque) { pon(`❌ ${porque} Vuelve a intentarlo desde 🎯.`, 4); nota(220, 0.5, 0, 'sawtooth', 0.15); dejar(); }

  function completar() {
    const { m, t } = actual, ganados = Math.round(m.base + Math.max(0, m.limite - t) * 3);
    suma(ganados); dejar(); campanadas(); cohetes();
    const record = (() => { try { const k = 'vice-' + m.id, a = +localStorage.getItem(k) || 0; if (!a || t < a) localStorage.setItem(k, t); return a; } catch (e) { return 0; } })();
    final.innerHTML = `<div class="caja"><img src="https://ebmagenciaia.es/assets/logo-ebm.webp" alt="EBM Agencia IA" class="logo">
      <h1>${m.id !== 'uvas' ? m.icono + ' ¡Misión cumplida!' : FIESTA.reyes ? '👑 ¡Han llegado los Reyes!' : '¡Feliz 2027! 🎆'}</h1><p class="grande">${reloj(t)}</p><p>${m.nombre} · +${ganados} puntos${record ? t < record ? ' · ¡récord tuyo!' : ` · tu récord: ${reloj(record)}` : ''}</p>
      <div class="apunte" hidden><input id="nombreVice" maxlength="24" placeholder="Tu nombre para el ranking" autocomplete="off"><button class="sec">Apuntarme</button></div>
      <div class="ranking"></div><button class="comparte">Compartir</button><button class="sec otra">Otra vez</button><button class="sec sigue">Seguir paseando</button><button class="sec alMenu">🏠 Menú de juegos</button></div>`;
    final.querySelector('.otra').onclick = () => { final.hidden = true; empezarMision(m.id); };
    final.querySelector('.sigue').onclick = () => { final.hidden = true; };
    final.querySelector('.alMenu').onclick = () => $('bmenu').onclick();
    final.querySelector('.comparte').onclick = () => compartir(m, t);
    if (m.id === 'uvas') {
      const tabla = final.querySelector('.ranking'), total = puntos;
      enviar({ a: 'vice', t: Math.round(t), p: Math.min(20000, total) }).then(r => r.json()).then(({ id }) => {
        ranking(tabla, id);
        if (!id) return;
        const a = final.querySelector('.apunte'); a.hidden = false;
        a.querySelector('button').onclick = () => { const n = $('nombreVice').value.trim(); if (!n) return; enviar({ a: 'nombre', id, n }).then(() => { a.hidden = true; ranking(tabla, id); }); };
      }).catch(() => { tabla.textContent = 'No se ha podido guardar en el ranking.'; });
    }
    if (m.id === 'uvas') FIESTA.escena(() => { final.hidden = false; }, 2200); else setTimeout(() => { final.hidden = false; }, 1400);
  }
  function ranking(donde, mio) {
    enviar({ a: 'ranking', m: 'vice' }).then(r => r.json()).then(({ top }) => {
      donde.innerHTML = top.length ? '<p><b>Las 12 uvas en Vice · esta semana</b></p><table></table>' : '<p>Nadie en el ranking esta semana. ¡Sé el primero!</p>';
      const tabla = donde.querySelector('table');
      top.slice(0, 10).forEach((x, i) => { const f = tabla.insertRow(); if (x.id === mio) f.className = 'yo'; [['🥇', '🥈', '🥉'][i] || i + 1, x.nombre || 'Anónimo', reloj(x.segundos)].forEach(v => f.insertCell().textContent = v); });
    }).catch(() => { donde.textContent = 'No se ha podido leer el ranking.'; });
  }
  function compartir(m, t) {
    const url = 'https://ebmagenciaia.es/chozas/vice/', texto = `He completado «${m.nombre}» en Chozas Vice en ${reloj(t)}. ¿Me ganas?`;
    const cv = crea('canvas', { width: 1080, height: 1350 }, document.createDocumentFragment()), g = cv.getContext('2d');
    const d = g.createLinearGradient(0, 0, 0, 1350); d.addColorStop(0, '#2a1250'); d.addColorStop(0.55, '#c8376f'); d.addColorStop(1, '#ffae5c'); g.fillStyle = d; g.fillRect(0, 0, 1080, 1350);
    const escribe = (s, y, px, c, peso = 900) => { g.font = `italic ${peso} ${px}px "Arial Black",Arial,sans-serif`; g.textAlign = 'center'; g.fillStyle = c; g.fillText(s, 540, y, 1000); };
    escribe('CHOZAS VICE', 250, 110, '#fff'); escribe(m.nombre, 470, 56, '#ffe3a3'); escribe(reloj(t), 690, 210, '#fff'); escribe(`${puntos} puntos`, 810, 62, '#fff', 700);
    escribe('EBM', 1040, 150, '#ffd36b'); escribe('AGENCIA IA', 1110, 52, '#fff'); escribe('ebmagenciaia.es · @ebmagenciaia', 1240, 40, '#3a1030', 700);
    cv.toBlob(async b => {
      const f = b && new File([b], 'chozas-vice.png', { type: 'image/png' });
      try {
        if (f && navigator.canShare && navigator.canShare({ files: [f] })) await navigator.share({ files: [f], text: `${texto} ${url}` });
        else if (navigator.share) await navigator.share({ text: texto, url });
        else { await navigator.clipboard.writeText(`${texto} ${url}`); pon('Enlace copiado.', 2); }
      } catch (e) {}
    });
  }

  // ---------- radio del coche (música propia, hecha en el momento) ----------
  const EMISORAS = [
    { nombre: 'Radio Vice · años 80', bpm: 104, acordes: [[45, 57, 60, 64], [41, 57, 60, 65], [48, 55, 60, 64], [43, 55, 59, 62]],
      paso(p, a, t) { if (p % 2 === 0) tono(a[0] + (p % 4 === 2 ? 12 : 0), t, 0.2, 'sawtooth', 0.16, 500); tono(a[1 + (p * 5 % 3)] + 12, t, 0.13, 'square', 0.035, 2600); if (p % 16 === 0) for (const n of a.slice(1)) tono(n, t, 2.2, 'triangle', 0.06);
        if (p % 4 === 0) bombo(t); if (p % 8 === 4) ruido(t, 0.16, 1800, 0.16); if (p % 2 === 1) ruido(t, 0.04, 7000, 0.05); } },
    { nombre: 'Radio La Plaza · rumba', bpm: 112, acordes: [[45, 57, 60, 64], [43, 55, 59, 62], [41, 53, 57, 60], [40, 52, 56, 59]],
      paso(p, a, t) { const golpe = [1, 0, 0.5, 1, 0, 0.5, 1, 0.5][p % 8]; if (golpe) a.slice(1).forEach((n, i) => tono(n + 12, t + i * 0.012, 0.16, 'triangle', 0.085 * golpe));
        if (p % 8 === 0 || p % 8 === 3) tono(a[0], t, 0.28, 'triangle', 0.22); if (p % 8 === 2 || p % 8 === 6) ruido(t, 0.07, 1300, 0.14); if (p % 16 >= 12) tono(a[1 + p % 3] + 24, t, 0.12, 'square', 0.025, 3000); } }
  ];
  let emisora = 0, master = null, blanco = null, sig = 0, paso = 0, pajaro = 8;
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function tono(n, t, dur, tipo, vol, corte) {
    const o = audio.createOscillator(), g = audio.createGain(); o.type = tipo; o.frequency.value = hz(n);
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur);
    if (corte) { const f = audio.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = corte; o.connect(f); f.connect(g); } else o.connect(g);
    g.connect(master); o.start(t); o.stop(t + dur + 0.05);
  }
  function bombo(t) { const o = audio.createOscillator(), g = audio.createGain(); o.frequency.setValueAtTime(140, t); o.frequency.exponentialRampToValueAtTime(40, t + 0.14); g.gain.setValueAtTime(0.35, t); g.gain.exponentialRampToValueAtTime(0.001, t + 0.18); o.connect(g); g.connect(master); o.start(t); o.stop(t + 0.2); }
  function ruido(t, dur, freq, vol) { const r = audio.createBufferSource(), f = audio.createBiquadFilter(), g = audio.createGain(); r.buffer = blanco; f.type = 'highpass'; f.frequency.value = freq; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.001, t + dur); r.connect(f); f.connect(g); g.connect(master); r.start(t); r.stop(t + dur + 0.02); }
  function radio() {
    if (!audio || audio.state !== 'running' || emisora < 0 || document.hidden) return;
    if (!master) { master = audio.createGain(); master.connect(audio.destination); blanco = audio.createBuffer(1, audio.sampleRate, audio.sampleRate); const d = blanco.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; }
    master.gain.value = (volante() ? 0.55 : 0.28) * (policia.estrellas ? 0.4 : 1);
    const e = EMISORAS[emisora], dur = 60 / e.bpm / 4;
    if (sig < audio.currentTime) sig = audio.currentTime + 0.05;
    while (sig < audio.currentTime + 0.3) { e.paso(paso, e.acordes[(paso / 16 | 0) % e.acordes.length], sig); paso++; sig += dur; }
  }
  setInterval(radio, 100);
  const bradio = $('bmusica');
  bradio.textContent = '📻';
  bradio.onclick = () => {
    emisora = emisora + 1 >= EMISORAS.length ? -1 : emisora + 1; paso = 0;
    if (master) { master.disconnect(); master = null; }
    pon(emisora < 0 ? '📻 Radio apagada' : `📻 ${EMISORAS[emisora].nombre}`, 2);
  };

  // ---------- el mapa: misiones y patrullas ----------
  const mini0 = mini, grande0 = mapaGrande;
  mini = () => {
    mini0();
    const g = $('mini').getContext('2d'), z = 1.25, p = jugador.position;
    const dentro = (x, z_) => { let a = (x - p.x) * z, b = (z_ - p.z) * z; const d = Math.hypot(a, b); if (d > 100) { a *= 100 / d; b *= 100 / d; } return [118 + a, 118 + b]; };
    g.font = '26px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const m of marcas) { const [x, y] = dentro(m.p.x, m.p.z); g.fillText(actual.m.icono, x, y); }
    for (const c of policia.patrullas) if (c.activo) { const [x, y] = dentro(c.x, c.z); punto(g, x, y, 9, Date.now() % 400 < 200 ? '#1d6bff' : '#0b2a7a'); }
    g.textBaseline = 'alphabetic';
  };
  mapaGrande = () => grande0((g, ocupados) => {
    const z = 900 / 1500, X = x => (x + 700) * z, Y = y => (y + 720) * z;
    g.font = '30px system-ui'; g.textAlign = 'center'; g.textBaseline = 'middle';
    for (const m of marcas) { const x = X(m.p.x), y = Y(m.p.z); g.fillText(actual.m.icono, x, y); ocupados.push([x - 15, y - 15, x + 15, y + 15]); }
    for (const c of policia.patrullas) if (c.activo) punto(g, X(c.x), Y(c.z), 11, '#1d6bff');
    // leyenda, abajo a la derecha (ahí solo hay campo)
    g.fillStyle = 'rgba(255,255,255,.94)'; g.fillRect(466, 720, 420, 168); ocupados.push([466, 720, 886, 888]);
    g.textAlign = 'left'; g.font = '700 22px system-ui,sans-serif'; g.fillStyle = '#1d2a33';
    [['🔵', 'Patrullas de la Guardia de Chozas'], ['➤', 'Tú'], ['🎯', actual ? `${actual.m.icono} ${actual.m.nombre}` : 'Misiones: botón 🎯'], ['📻', 'Radio: botón 📻']].forEach(([i, s], k) => { g.fillText(i, 482, 748 + k * 38); g.fillText(s, 526, 748 + k * 38, 350); });
    g.textBaseline = 'alphabetic';
  });
  $('bmapa').onclick = () => mapaGrande();

  $('branking').hidden = false;
  $('branking').onclick = () => ranking($('ranking'));

  return {
    penaliza: n => suma(-n), marcador: marcadorVice, get actual() { return actual; }, get puntos() { return puntos; }, empezar: empezarMision,
    reiniciar() { puntos = 0; dejar(); final.hidden = lista.hidden = true; marcadorVice(); },
    pillado() { if (actual) { dejar(); } },
    get ocupado() { return !lista.hidden || !final.hidden; },
    actualizar(dt, x, z, v) {
      if (audio && (pajaro -= dt) <= 0) { pajaro = 9 + Math.random() * 18; for (let i = 0; i < 3; i++) nota(2600 + Math.random() * 900, 0.07, i * 0.11, 'sine', 0.025); }
      ARO.opacity = 0.55 + Math.sin(performance.now() / 180) * 0.35;
      for (const k of marcas) if (k.cosa) k.cosa.rotation.y += dt * 1.4;
      if (!actual) return;
      const m = actual.m; actual.t += dt;
      if (actual.t > m.limite) return fallar('Se acabó el tiempo.');
      if (m.coche && trafico.yo.golpes > actual.golpes) return fallar('Un golpe: el coche ya tiene un rasguño.');
      for (const p of (m.libre ? actual.quedan : actual.quedan.slice(0, 1))) {
        const d = Math.hypot(p.x - x, p.z - z);
        if (d > (volante() ? 6 : 3.5) || (m.coche && !volante())) continue;
        if (p.parado && (d > 3.5 || v > 0.6)) continue;
        actual.quedan.splice(actual.quedan.indexOf(p), 1); quitar(p); suma(20);
        nota(660 + (actual.total - actual.quedan.length) * 45, 0.22); nota(990, 0.3, 0.1);
        if (!actual.quedan.length) return completar();
        pon(m.libre ? `${m.icono} ${p.nombre} (${actual.total - actual.quedan.length}/${actual.total})` : `✅ Ahora: ${actual.quedan[0].nombre}`, 2.5);
        if (!m.libre) marca(actual.quedan[0]);
        break;
      }
      const cerca = (m.libre ? actual.quedan : actual.quedan.slice(0, 1)).reduce((a, p) => { const d = Math.hypot(p.x - x, p.z - z); return !a || d < a.d ? { p, d } : a; }, null);
      barra.querySelector('span').textContent = `${m.icono} ${m.libre ? `${actual.total - actual.quedan.length}/${actual.total} · ` : `${cerca.p.nombre} · `}${Math.round(cerca.d)} m · ⏱ ${reloj(m.limite - actual.t)}`;
    }
  };
}
