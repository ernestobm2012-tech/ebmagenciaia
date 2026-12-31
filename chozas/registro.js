'use strict';
// Contador anónimo (sin cookies) y marcador de las 12 uvas. Solo en la web publicada del juego.
// Para no contar tus propias visitas: abre una vez la dirección con ?notrack=1
const REGISTRO = (() => {
  const URL_ = 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/juego';
  const activo = () => {
    if (!/github\.io$|ebmagenciaia\.es$/.test(location.hostname)) return false;
    try {
      const q = new URLSearchParams(location.search).get('notrack');
      if (q === '1') localStorage.setItem('chozas-notrack', '1');
      if (q === '0') localStorage.removeItem('chozas-notrack');
      return !localStorage.getItem('chozas-notrack');
    } catch (e) { return true; }
  };
  const enviar = d => fetch(URL_, { method: 'POST', body: JSON.stringify(d), keepalive: true });
  // ranking de quienes han cogido las 12 uvas, de más rápido a más lento
  const publicado = /github\.io$|ebmagenciaia\.es$/.test(location.hostname);
  const reloj = s => `${s / 60 | 0}:${String(s % 60).padStart(2, '0')}`;
  function ranking(lista, mio) {
    lista.textContent = publicado ? 'Cargando el ranking…' : '';
    if (!publicado) return Promise.resolve();
    return enviar({ a: 'ranking' }).then(r => r.json()).then(({ top, total }) => {
      lista.textContent = top.length ? '' : 'Todavía nadie. ¡Sé el primero!';
      if (!top.length) return;
      const t = document.createElement('table');
      top.forEach((f, i) => {
        const tr = t.insertRow();
        if (mio && f.id === mio) tr.className = 'yo';
        for (const v of [['🥇', '🥈', '🥉'][i] || i + 1, f.nombre || 'Sin nombre', reloj(f.segundos)]) tr.insertCell().textContent = v;
      });
      lista.append(t);
      if (total > top.length) lista.append(`y ${total - top.length} más`);
    }).catch(() => { lista.textContent = 'No se ha podido cargar el ranking.'; });
  }
  const verRanking = document.getElementById('branking');
  verRanking.hidden = !publicado;
  verRanking.onclick = () => ranking(document.getElementById('ranking'));
  if (activo()) enviar({ a: 'visita', r: document.referrer }).catch(() => {});
  return {
    uvas(segundos) {
      const caja = document.getElementById('marca');
      caja.hidden = true;
      const lista = document.getElementById('rankingFin');
      if (!activo()) return ranking(lista);
      enviar({ a: 'uvas', t: segundos }).then(r => r.json()).then(({ id }) => {
        if (!id) return ranking(lista);
        ranking(lista, id);
        const nombre = document.getElementById('nombre'), boton = document.getElementById('apuntar');
        nombre.hidden = boton.hidden = false;
        caja.hidden = false;
        boton.onclick = () => {
          const n = nombre.value.trim();
          if (!n) return nombre.focus();
          enviar({ a: 'nombre', id, n }).then(() => ranking(lista, id)).catch(() => {});
          nombre.hidden = boton.hidden = true;
          document.getElementById('marcaTexto').textContent = '¡Apuntado, ' + n + '!';
        };
        document.getElementById('marcaTexto').textContent = 'Pon tu nombre para salir en el ranking (lo ve todo el que juegue):';
      }).catch(() => {});
    }
  };
})();
