'use strict';
// Música de fondo compuesta para el juego: se genera en el móvil, sin descargar nada.
const MUSICA = (() => {
  const PASO = 60 / 112 / 2; // corcheas a 112 pulsos por minuto
  // acordes (bajo y notas), cuatro compases por frase: Do · Sol · La menor · Fa / Fa · Sol · Do · Do
  const AC = { C: [48, [60, 64, 67]], G: [43, [59, 62, 67]], Am: [45, [60, 64, 69]], F: [41, [60, 65, 69]] };
  const RUEDA = ['C', 'G', 'Am', 'F', 'C', 'G', 'Am', 'F', 'F', 'G', 'C', 'Am', 'F', 'G', 'C', 'C'];
  // melodía: ocho corcheas por compás (0 = silencio, -1 = se alarga la anterior)
  const MEL = [
    [76, -1, 79, 76, 74, -1, 72, 0], [74, -1, 71, 74, 79, -1, -1, 0], [76, 76, 74, 72, 69, -1, 72, 0], [74, -1, 72, -1, 69, -1, -1, 0],
    [76, -1, 79, 76, 74, -1, 72, 74], [79, -1, 81, 79, 74, -1, -1, 0], [81, -1, 79, 76, 72, -1, 76, 0], [77, -1, 76, 74, 72, -1, -1, 0],
    [81, 0, 81, 79, 77, -1, 81, 0], [83, 0, 83, 81, 79, -1, -1, 0], [84, -1, 83, 79, 76, -1, 79, 0], [81, -1, -1, 79, 76, -1, -1, 0],
    [77, 79, 81, -1, 77, -1, 74, 0], [79, 81, 83, -1, 79, -1, 74, 0], [84, -1, -1, -1, 79, -1, 76, -1], [72, -1, -1, -1, 0, 0, 0, 0]];
  let ctx = null, salida = null, ruido = null, reloj = null, paso = 0, cuando = 0, activa = true;
  try { activa = localStorage.getItem('chozas-musica') !== 'no'; } catch (e) {}
  const hz = n => 440 * Math.pow(2, (n - 69) / 12);
  function voz(tipo, nota, t, dur, vol) {
    const o = ctx.createOscillator(), g = ctx.createGain();
    o.type = tipo; o.frequency.value = hz(nota);
    g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(vol, t + 0.015); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g).connect(salida); o.start(t); o.stop(t + dur + 0.02);
  }
  function golpe(t, vol, dur) {
    const s = ctx.createBufferSource(), f = ctx.createBiquadFilter(), g = ctx.createGain();
    s.buffer = ruido; f.type = 'highpass'; f.frequency.value = 6000;
    g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    s.connect(f).connect(g).connect(salida); s.start(t); s.stop(t + dur);
  }
  function tocar(i, t) {
    const c = (i >> 3) % RUEDA.length, n = i % 8, [bajo, notas] = AC[RUEDA[c]], m = MEL[c][n];
    if (m > 0) {
      let largo = 1; while (n + largo < 8 && MEL[c][n + largo] === -1) largo++;
      voz('triangle', m, t, PASO * largo * 0.95, 0.5); voz('sine', m + 12, t, PASO * 0.9, 0.08);
    }
    if (n === 0 || n === 4) voz('sine', bajo, t, PASO * 2.4, 0.7);
    if (n === 6) voz('sine', bajo + 7, t, PASO * 1.4, 0.45);
    if (n === 2 || n === 6) notas.forEach(x => voz('square', x, t, PASO * 0.7, 0.045));
    golpe(t, n % 2 ? 0.05 : 0.11, 0.05);
    if (n === 4) golpe(t, 0.12, 0.14);
  }
  function mirar() {
    if (ctx.currentTime > cuando) cuando = ctx.currentTime + 0.05;
    while (cuando < ctx.currentTime + 0.4) { tocar(paso++, cuando); cuando += PASO; }
  }
  function parar() { clearInterval(reloj); reloj = null; if (ctx) salida.gain.setTargetAtTime(0.0001, ctx.currentTime, 0.05); }
  function sonar() {
    if (!activa || !ctx || document.hidden) return;
    ctx.resume();
    salida.gain.setTargetAtTime(0.13, ctx.currentTime, 0.3);
    if (!reloj) reloj = setInterval(mirar, 100);
  }
  function arrancar() {
    if (!ctx) {
      try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch (e) { return; }
      salida = ctx.createGain(); salida.gain.value = 0.0001; salida.connect(ctx.destination);
      ruido = ctx.createBuffer(1, ctx.sampleRate * 0.2, ctx.sampleRate);
      const d = ruido.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    sonar();
  }
  document.addEventListener('visibilitychange', () => document.hidden ? parar() : sonar());
  const boton = document.getElementById('bmusica');
  const pintar = () => { boton.textContent = activa ? '🎵' : '🔇'; };
  boton.onclick = () => {
    activa = !activa; pintar();
    try { localStorage.setItem('chozas-musica', activa ? 'si' : 'no'); } catch (e) {}
    if (activa) arrancar(); else parar();
  };
  pintar();
  return { arrancar, parar, get sonando() { return !!reloj; } };
})();
