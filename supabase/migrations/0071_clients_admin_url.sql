-- Dirección del panel propio de cada negocio (acceso directo desde Clientes en el panel de EBM).
alter table public.clients add column if not exists admin_url text;
