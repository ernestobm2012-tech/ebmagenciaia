-- Invitaciones con la dirección y la descripción del panel propio del negocio (06/12/2026, primero Emma Magic Party)
alter table public.user_invites add column if not exists panel_url text, add column if not exists panel_features text;
