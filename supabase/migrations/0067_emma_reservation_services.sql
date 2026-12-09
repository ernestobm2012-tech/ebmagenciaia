-- Servicios que la familia marca al reservar en la web de Emma (precio por WhatsApp) y notas de decoración
alter table public.emma_reservations
  add column if not exists services text[] not null default '{}',
  add column if not exists decoration_notes text;
