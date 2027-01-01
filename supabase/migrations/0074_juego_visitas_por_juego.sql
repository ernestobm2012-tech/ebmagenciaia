-- Visitas por juego (clásico, Creed, Vice) y resumen por juego, menú incluido, en el panel.
alter table public.juego_visitas add column if not exists juego text not null default 'clasico', add column if not exists version text;
-- admin_juego_stats(): añade 'byGame' (hoy, 7 y 30 días, con el menú desde web_visits) y 'finished' (quién completa cada modo).
-- El cuerpo completo de la función está aplicado en la base.
