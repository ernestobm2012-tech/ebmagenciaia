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
  if (activo()) enviar({ a: 'visita', r: document.referrer }).catch(() => {});
  return {
    uvas(segundos) {
      const caja = document.getElementById('marca');
      caja.hidden = true;
      if (!activo()) return;
      enviar({ a: 'uvas', t: segundos }).then(r => r.json()).then(({ id }) => {
        if (!id) return;
        const nombre = document.getElementById('nombre'), boton = document.getElementById('apuntar');
        nombre.hidden = boton.hidden = false;
        caja.hidden = false;
        boton.onclick = () => {
          const n = nombre.value.trim();
          if (!n) return nombre.focus();
          enviar({ a: 'nombre', id, n }).catch(() => {});
          nombre.hidden = boton.hidden = true;
          document.getElementById('marcaTexto').textContent = '¡Apuntado, ' + n + '!';
        };
        document.getElementById('marcaTexto').textContent = 'Pon tu nombre para quedar guardado (solo lo ve quien hizo el juego):';
      }).catch(() => {});
    }
  };
})();
