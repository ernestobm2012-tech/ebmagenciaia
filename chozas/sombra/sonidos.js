'use strict';
// Sonidos del modo sombra, generados en el móvil (sin descargar nada): viento, pasos, golpes, campana y uvas.
function crearSonidos() {
  let ctx = null, salida = null, ruido = null, viento = null, silbido = null, ultimoAgarre = 0;
  const cuenta = { piedra: 0, teja: 0, campana: 0, uva: 0, golpe: 0, aleteo: 0, alto: 0, pillado: 0 };   // para las pruebas

  function arrancar() {
    if (ctx) { ctx.resume(); return; }
    try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
    salida = ctx.createDynamicsCompressor(); salida.connect(ctx.destination);
    const n = ctx.sampleRate * 2; ruido = ctx.createBuffer(1, n, ctx.sampleRate);
    const d = ruido.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
    // viento grave (siempre) y silbido agudo (solo arriba)
    const capa = (tipo, frec, q, vol, vaiven, cuanto) => {
      const f = ctx.createBufferSource(); f.buffer = ruido; f.loop = true;
      const filtro = ctx.createBiquadFilter(); filtro.type = tipo; filtro.frequency.value = frec; filtro.Q.value = q;
      const g = ctx.createGain(); g.gain.value = vol;
      const o = ctx.createOscillator(), go = ctx.createGain(); o.frequency.value = vaiven; go.gain.value = cuanto; o.connect(go).connect(filtro.frequency); o.start();
      f.connect(filtro).connect(g).connect(salida); f.start();
      return g;
    };
    viento = capa('lowpass', 420, 0.7, 0.09, 0.09, 190);
    silbido = capa('bandpass', 760, 5, 0, 0.17, 260);
    document.addEventListener('visibilitychange', () => document.hidden ? ctx.suspend() : ctx.resume());
  }
  function tono(f, dur, vol, cuando = 0, tipo = 'sine') {
    if (!ctx) return;
    const o = ctx.createOscillator(), g = ctx.createGain(), t = ctx.currentTime + cuando;
    o.type = tipo; o.frequency.setValueAtTime(f, t);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.006); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(salida); o.start(t); o.stop(t + dur + 0.02);
  }
  function roce(tipo, frec, q, dur, vol, cuando = 0) {
    if (!ctx) return;
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain(), t = ctx.currentTime + cuando;
    s.buffer = ruido; f.type = tipo; f.frequency.value = frec; f.Q.value = q;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(salida); s.start(t, Math.random() * 1.5, dur + 0.02);
  }
  const azar = (a, b) => a + Math.random() * (b - a);

  // pisada: en piedra suena sorda; en teja, seca y con un tintineo de barro
  function paso(teja, fuerza = 1) {
    cuenta[teja ? 'teja' : 'piedra']++;
    if (teja) {
      roce('bandpass', azar(1900, 2600), 3, 0.06, 0.28 * fuerza);
      tono(azar(1050, 1300), 0.07, 0.035 * fuerza, 0.008, 'triangle');
      tono(azar(1700, 2100), 0.05, 0.022 * fuerza, 0.035, 'triangle');
    } else {
      roce('lowpass', azar(480, 640), 0.8, 0.09, 0.5 * fuerza);
      roce('highpass', 3200, 0.7, 0.025, 0.06 * fuerza);
    }
  }
  function golpe(teja, fuerza) {
    cuenta.golpe++;
    tono(teja ? 130 : 85, 0.28, 0.22 * fuerza, 0, 'triangle');
    roce('lowpass', 500, 0.7, 0.22, 0.6 * fuerza);
    paso(teja, Math.min(1.6, 0.6 + fuerza));
    if (teja) for (let i = 1; i < 4; i++) tono(azar(900, 1900), 0.05, 0.03 * fuerza, i * 0.045, 'triangle');
  }
  function agarre() {
    if (!ctx || ctx.currentTime - ultimoAgarre < 0.14) return;
    ultimoAgarre = ctx.currentTime;
    roce('bandpass', azar(900, 1500), 1.2, 0.07, 0.16);
  }
  // campana de iglesia: varios armónicos desafinados entre sí y cola larga
  function campana() {
    cuenta.campana++;
    for (let toque = 0; toque < 3; toque++) {
      const c = toque * 1.25;
      for (const [r, v, d] of [[0.5, 0.05, 4.2], [1, 0.11, 3.2], [1.19, 0.06, 2.4], [1.5, 0.035, 1.8], [2, 0.05, 1.6], [2.66, 0.022, 0.9], [4.07, 0.012, 0.5]])
        tono(392 * r * azar(0.998, 1.002), d, v, c);
      roce('bandpass', 2600, 2, 0.04, 0.12, c);
    }
  }
  function uva() {
    cuenta.uva++;
    [784, 988, 1175, 1568].forEach((f, i) => tono(f, 0.55, 0.09, i * 0.07, 'triangle'));
    [2349, 3136, 3951].forEach((f, i) => tono(f, 0.35, 0.025, 0.28 + i * 0.06));
  }
  // palomas que levantan el vuelo, el grito de la guardia y cuando te pillan
  function aleteo() {
    cuenta.aleteo++;
    for (let i = 0; i < 16; i++) roce('bandpass', azar(700, 1700), 1.1, 0.05, 0.26 * (1 - i / 20), i * 0.055 + azar(0, 0.025));
  }
  function alto() {
    cuenta.alto++;
    for (const [c, f] of [[0, 330], [0.22, 440]]) { tono(f, 0.3, 0.12, c, 'sawtooth'); tono(f * 1.5, 0.25, 0.05, c, 'square'); }
  }
  function pillado() {
    cuenta.pillado++;
    [294, 233, 175, 117].forEach((f, i) => tono(f, 0.5, 0.14, i * 0.17, 'triangle'));
    roce('lowpass', 300, 0.7, 0.5, 0.5);
  }
  // el viento crece al subir a los tejados y un poco al correr
  function ambiente(altura, vel) {
    if (!ctx) return;
    const k = Math.max(0, Math.min(1, (altura - 1.5) / 5)), t = ctx.currentTime;
    viento.gain.setTargetAtTime(0.09 + k * 0.3 + Math.min(vel, 8) * 0.008, t, 0.5);
    silbido.gain.setTargetAtTime(k * 0.075, t, 0.8);
  }
  return { arrancar, tono, paso, golpe, agarre, campana, uva, aleteo, alto, pillado, ambiente, cuenta, get estado() { return ctx ? ctx.state : 'sin audio'; } };
}
