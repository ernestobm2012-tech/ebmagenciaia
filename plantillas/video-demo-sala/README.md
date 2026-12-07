# Plantilla: vídeo demo para salas de fiestas infantiles

Recorrido grabado de la web y del panel de reservas (basado en el repositorio `emma-magic-party`), con subtítulos y la voz de Beatriz. Se usó por primera vez para «Érase una vez» (Fuenlabrada) el 07/12/2026.

**Idea clave:** las frases de la voz son genéricas («vuestra web», «vuestra sala»…) y valen para cualquier sala. Para un cliente nuevo solo se genera la frase `INTRO` con su nombre (unos 65 créditos de ElevenLabs). Las otras 23 se vuelven a descargar gratis.

## Pasos para un cliente nuevo

1. Clona `emma-magic-party` en `site/` y cambia la marca del cliente:
   - nombre, logo e iconos;
   - colores (variables de `assets/css/base.css` y los rgba de `web.css` y `admin.css`);
   - fotos en `assets/img`, teléfono y WhatsApp, dirección y mapa (`assets/js/web.js`);
   - textos de `index.html`.
2. Quita el script de supabase-js en `index.html`, `admin.html`, `invitacion.html` y `contrato.html`, y pon `<script src="assets/js/mock.js"></script>`. Esta carpeta trae `mock.js`, con datos inventados que puedes ajustar: tarifas, packs y shows.
3. Sirve la web: `cd site && python3 -m http.server 8765`.
4. Graba el recorrido con `node record.js`. Genera `rec/raw.webm` y `marks.json`.
5. En `guion.json`, cambia solo la línea `INTRO` (el nombre). Cambia también el nombre del cliente en `cards.html` (portada y cierre).
6. Prepara la voz:
   - genera **solo** `INTRO` en ElevenLabs con la voz Beatriz `7PnO6LCTNAdZoyseKGdw`, modelo `eleven_v4` y una sola toma;
   - las demás frases están en el flow `1cHq3KVdqW9Y6Moh9ndo` (ids abajo). Pide sus enlaces con `creative_get_generations` (gratis) y guárdalas en `voz/<clave>.mp3`.
7. Monta el vídeo:
   - `node rcards.js` crea los subtítulos y las tarjetas;
   - `python3 build.py` crea un tramo por escena y congela la imagen si la frase no cabe;
   - `python3 final.py` añade portada, cierre y voz, y saca las versiones HD y ligera.

Si cambias una frase de `guion.json`, tienes que volver a generar esa frase. El resto sirve igual.

## Frases genéricas ya generadas (flow `1cHq3KVdqW9Y6Moh9ndo`)

| Clave | generation_id | Clave | generation_id |
|---|---|---|---|
| S01 | ZWsiJQacqJIcgGNZYMi3 | S13 | aCgwAfPLK7ftEqJAO6yB |
| S02 | eXPETIMKX5GJtolZUiMz | S14 | focOQoHxkmtzX83KPsSW |
| S03 | tPAtRSpZalFu3Dx568Ge | S15 | uKSFR0TMtGsn80FKG2p3 |
| S04 | mKt5HdcC4WuhwGRLAf9Z | S16 | nMqDDM5aDTj6kuuhXaBm |
| S05 | tXJuUZtn28c3V1PSCt9c | S17 | p1JtYRQuCqb8Y1NVtCTQ |
| S06 | ec7PGtc9kiSOVMJOZA67 | S18 | HjyzOeRdhnwgz4tvhXap |
| S07 | nbkEFlBOd1U9te3RXP7U | S19 | QOe418Fri77b3wq9gfQy |
| S08 | 5DZgTinlmRwafvRiJVgM | S20 | guZAQ0PgU5YEsgD1wFb3 |
| S09 | y5DOLeIh1XF7ZKdSy1vs | S21 | Q8sHkGZ3HhG0bq3Viagd |
| S10 | QAVgU7nosoxjoljMI6FP | S22 | OlwAHJH78LwDglT8XtF0 |
| S11 | vOs7WXSnE7UGtpb6Chn9 | END | RrwOz547NonV7eSItlbA |
| S12 | U1cfUE9tucRFQFzSpVJp | INTRO (Érase una vez) | rJWUdbUtziLg7X3ij3zS |

Aquí no se guardan fotos, voz ni datos reales de clientes: este repositorio es público.
