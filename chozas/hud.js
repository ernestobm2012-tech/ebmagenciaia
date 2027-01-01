'use strict';
// Lo común de los tres juegos: volver al menú de juegos, cerrar ventanas con una X y botones cómodos para el dedo.
(() => {
  const MENU = /(^|\.)ebmagenciaia\.es$/.test(location.hostname) ? '/juegos/' : 'https://ebmagenciaia.es/juegos/';
  const $h = id => document.getElementById(id);
  const crea = (tag, props) => Object.assign(document.createElement(tag), props);
  document.head.appendChild(crea('style', { textContent: `
    .arriba{width:52px;height:52px;font-size:24px}
    #bmenu{top:calc(56px + env(safe-area-inset-top));z-index:4}
    #baerea{top:calc(114px + env(safe-area-inset-top))}
    #bnoche,#bmisiones{top:calc(172px + env(safe-area-inset-top))}
    #bnota{top:calc(230px + env(safe-area-inset-top))}
    #bmusica{top:calc(288px + env(safe-area-inset-top))}
    body.vice #bmusica{top:calc(230px + env(safe-area-inset-top))}
    @media (max-height:560px){   /* móvil apaisado: en fila */
      #bmenu,#baerea,#bnoche,#bmisiones,#bnota,#bmusica,body.vice #bmusica{top:calc(56px + env(safe-area-inset-top))}
      #baerea{left:calc(68px + env(safe-area-inset-left))}
      #bnoche,#bmisiones{left:calc(126px + env(safe-area-inset-left))}
      #bnota{left:calc(184px + env(safe-area-inset-left))}
      #bmusica{left:calc(242px + env(safe-area-inset-left))}
      body.vice #bmusica{left:calc(184px + env(safe-area-inset-left))}
    }
    .equis{border:0;border-radius:50%;width:48px;height:48px;background:#fff;color:#1d2a33;font:900 22px/1 system-ui,sans-serif;box-shadow:0 2px 10px rgba(0,0,0,.35)}
    #grande .equis{position:absolute;right:calc(10px + env(safe-area-inset-right));top:max(calc(10px + env(safe-area-inset-top)),calc(50% - min(47vw,43vh) - 58px))}
    #notas .caja{position:relative;padding-top:58px}
    #notas .caja .equis{position:absolute;right:10px;top:10px;width:48px;margin:0;padding:0;background:#eee4d3;color:#1d2a33;box-shadow:none}
    .caja button.cierraRanking{background:#eee4d3;color:#1d2a33;margin-top:10px}
    .vice-velo button.cierraRanking,#menu button.cierraRanking{min-height:48px}
    body.vice #menu button.cierraRanking{background:#ffffff1f;color:#fff}
    .caja button.alMenu{background:none!important;color:inherit;border:2px solid currentColor;opacity:.85;font-size:15px;padding:12px}
  ` }));

  // ---------- contar la visita (anónima, sin cookies) ----------
  if (/github\.io$|ebmagenciaia\.es$/.test(location.hostname)) {
    let contar = true;
    try {
      const q = new URLSearchParams(location.search).get('notrack');
      if (q === '1') localStorage.setItem('chozas-notrack', '1');
      if (q === '0') localStorage.removeItem('chozas-notrack');
      contar = !localStorage.getItem('chozas-notrack') && !localStorage.getItem('ebm_notrack');
    } catch (e) {}
    const juego = /sombra/.test(location.pathname) ? 'creed' : /vice/.test(location.pathname) ? 'vice' : 'clasico';
    if (contar) fetch('https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/juego', { method: 'POST', keepalive: true,
      body: JSON.stringify({ a: 'visita', r: document.referrer, j: juego, v: FIESTA.reyes ? 'reyes' : 'nochevieja' }) }).catch(() => {});
  }

  // ---------- volver al menú de juegos ----------
  const aMedias = () => {
    const m = $h('mision');
    return (m && !m.hidden) || ($h('fin').hidden && /[1-9]\d*\/12/.test($h('top').textContent));
  };
  const salir = preguntar => { if (preguntar && aMedias() && !confirm('¿Salir al menú de juegos? Se pierde la partida.')) return; location.href = MENU; };
  const boton = crea('button', { id: 'bmenu', className: 'arriba', textContent: '🏠' });
  boton.setAttribute('aria-label', 'Volver al menú de juegos');
  boton.onclick = () => salir(true);
  document.body.appendChild(boton);
  for (const id of ['menu', 'fin']) {   // y también dentro de la portada y de la pantalla final
    const caja = $h(id) && $h(id).querySelector('.caja');
    if (!caja) continue;
    const b = crea('button', { className: 'sec alMenu', textContent: '🏠 Menú de juegos' });
    b.onclick = () => salir(false);
    caja.insertBefore(b, caja.querySelector('small'));
  }

  // ---------- X para cerrar el mapa, la nota y el ranking ----------
  const equis = padre => { const b = crea('button', { className: 'equis', textContent: '✕' }); b.setAttribute('aria-label', 'Cerrar'); return padre.appendChild(b); };
  if ($h('grande')) equis($h('grande'));   // el toque llega al mapa, que ya se cierra solo
  const notas_ = $h('notas') && $h('notas').querySelector('.caja');
  if (notas_) equis(notas_).onclick = () => $h('cerrar').click();
  const ranking = $h('ranking');
  if (ranking) {
    const cierra = crea('button', { className: 'sec cierraRanking', textContent: '✕ Cerrar ranking', hidden: true });
    ranking.before(cierra);
    cierra.onclick = () => { ranking.textContent = ''; };
    new MutationObserver(() => { cierra.hidden = !ranking.textContent.trim(); }).observe(ranking, { childList: true, subtree: true, characterData: true });
  }
})();
