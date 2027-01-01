'use strict';
// Chozas Assassin (antes «modo sombra»): pantalla de victoria, ranking de la semana y tarjeta para compartir con el logo de EBM.
function crearFinal() {
  const URL_ = 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/juego';
  const $f = id => document.getElementById(id);
  const publicado = /github\.io$|ebmagenciaia\.es$/.test(location.hostname);
  const cuenta = () => { try { return !localStorage.getItem('chozas-notrack'); } catch (e) { return true; } };
  const enviar = d => fetch(URL_, { method: 'POST', body: JSON.stringify(d) });
  const tiempo = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  const logo = new Image(); logo.src = '../assets/logo-ebm.png';
  let datos = null, tarjeta = null;

  function ranking(lista, mio) {
    lista.textContent = publicado ? 'Cargando el ranking…' : '';
    if (!publicado) return;
    enviar({ a: 'ranking', m: 'sombra' }).then(r => r.json()).then(({ top, total }) => {
      lista.textContent = top.length ? '' : 'Esta semana todavía nadie. ¡Sé el primero!';
      if (!top.length) return;
      const t = document.createElement('table');
      top.forEach((f, i) => {
        const tr = t.insertRow();
        if (mio && f.id === mio) tr.className = 'yo';
        for (const v of [['🥇', '🥈', '🥉'][i] || i + 1, f.nombre || 'Sin nombre', `⭐ ${f.puntos}`, tiempo(f.segundos)]) tr.insertCell().textContent = v;
      });
      lista.append('🏆 Ranking de la semana', t);
      if (total > top.length) lista.append(`y ${total - top.length} más`);
    }).catch(() => { lista.textContent = 'No se ha podido cargar el ranking.'; });
  }

  // tarjeta con el resultado, para mandarla por WhatsApp o donde sea
  function pintaTarjeta() {
    const cv = document.createElement('canvas'); cv.width = 1080; cv.height = 1350;
    const g = cv.getContext('2d'), cielo = g.createLinearGradient(0, 0, 0, 1350);
    cielo.addColorStop(0, '#0b1220'); cielo.addColorStop(1, '#2a3552');
    g.fillStyle = cielo; g.fillRect(0, 0, 1080, 1350);
    g.fillStyle = 'rgba(255,255,255,.7)'; for (let i = 0; i < 90; i++) g.fillRect((i * 397) % 1080, (i * 131) % 520, 3, 3);
    g.strokeStyle = '#8a6a2f'; g.lineWidth = 6; g.strokeRect(36, 36, 1008, 1278);
    const texto = (t, y, px, color, peso = 800) => { g.fillStyle = color; g.font = `${peso} ${px}px system-ui,-apple-system,Roboto,sans-serif`; g.textAlign = 'center'; g.fillText(t, 540, y, 940); };
    if (logo.complete && logo.naturalWidth) {
      const ancho = 520, alto = ancho * logo.naturalHeight / logo.naturalWidth, h = Math.min(alto, 230), w = h * logo.naturalWidth / logo.naturalHeight;
      g.fillStyle = '#fff'; g.beginPath(); g.roundRect ? g.roundRect(540 - w / 2 - 30, 90, w + 60, h + 40, 28) : g.rect(540 - w / 2 - 30, 90, w + 60, h + 40); g.fill();
      g.drawImage(logo, 540 - w / 2, 110, w, h);
    } else texto('EBM Agencia IA', 220, 90, '#fff');
    texto('Chozas de Canales', 490, 84, '#d9b565');
    texto('Chozas Assassin', 560, 48, '#e9e2d0', 600);
    texto('🍇 Las 12 uvas en', 700, 50, '#e9e2d0', 600);
    texto(tiempo(datos.segundos), 880, 200, '#fff', 900);
    texto(`⭐ ${datos.puntos} puntos`, 990, 70, '#d9b565');
    texto(datos.pillajes ? `La guardia me pilló ${datos.pillajes} ${datos.pillajes === 1 ? 'vez' : 'veces'}` : 'Sin que me pillara la guardia ni una vez', 1070, 40, '#b9c2d6', 600);
    texto('¿Me ganas? ebmagenciaia.es/chozas/sombra', 1240, 42, '#fff', 700);
    return new Promise(ok => cv.toBlob(b => ok(b && new File([b], 'chozas-creed.png', { type: 'image/png' })), 'image/png'));
  }
  $f('compartir').onclick = async () => {
    if (!datos) return;
    const url = 'https://ebmagenciaia.es/chozas/sombra/';
    const text = `He cogido las 12 uvas de Chozas de Canales en ${tiempo(datos.segundos)} con ${datos.puntos} puntos. ¿Me ganas? ${url}`;
    try {
      if (tarjeta && navigator.canShare && navigator.canShare({ files: [tarjeta] })) return await navigator.share({ files: [tarjeta], text });
      if (navigator.share) return await navigator.share({ text });
    } catch (e) { if (e.name === 'AbortError') return; }
    // sin menú de compartir: WhatsApp y la imagen descargada
    if (tarjeta) { const a = document.createElement('a'); a.href = URL.createObjectURL(tarjeta); a.download = tarjeta.name; a.click(); }
    window.open('https://wa.me/?text=' + encodeURIComponent(text), '_blank');
  };

  function ganar(d) {
    datos = d; tarjeta = null; pintaTarjeta().then(f => { tarjeta = f; }).catch(() => {});
    $f('resumen').innerHTML = `<b class="marca-t">${tiempo(d.segundos)}</b><br>⭐ ${d.puntos} puntos · ${d.limpias}/12 uvas limpias<br>` +
      (d.pillajes ? `Te pillaron ${d.pillajes} ${d.pillajes === 1 ? 'vez' : 'veces'} (+${d.pillajes * 30} s)` : '¡No te han pillado ni una vez!');
    const nombre = $f('nombre'), boton = $f('apuntar'), aviso = $f('marcaTexto'), lista = $f('rankingFin');
    $f('marca').hidden = true; aviso.textContent = '';
    if (!publicado || !cuenta()) return ranking(lista);
    enviar({ a: 'sombra', t: d.segundos, p: d.puntos, x: d.pillajes }).then(r => r.json()).then(({ id }) => {
      ranking(lista, id);
      if (!id) return;
      $f('marca').hidden = false; nombre.hidden = boton.hidden = false;
      aviso.textContent = 'Pon tu nombre para salir en el ranking (lo ve todo el que juegue):';
      boton.onclick = () => {
        const n = nombre.value.trim();
        if (!n) return nombre.focus();
        enviar({ a: 'nombre', id, n }).then(() => ranking(lista, id)).catch(() => {});
        nombre.hidden = boton.hidden = true; aviso.textContent = '¡Apuntado, ' + n + '!';
      };
    }).catch(() => ranking(lista));
  }
  const verRanking = $f('branking');
  verRanking.hidden = !publicado; verRanking.textContent = '🏆 Ranking de la semana';
  verRanking.onclick = () => ranking($f('ranking'));
  return { ganar, get tarjeta() { return tarjeta; } };
}
