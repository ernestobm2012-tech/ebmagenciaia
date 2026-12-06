-- Canal de WhatsApp (Cloud API de Meta): un número por fila, asociado a un cliente.
create table if not exists public.whatsapp_numbers (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  phone_number_id text not null unique,   -- id del número en Meta (no es el teléfono)
  display_phone text,                     -- teléfono visible, solo informativo
  label text,
  is_test boolean not null default true,  -- true = número de prueba de Meta
  auto_reply boolean not null default true,
  last_error text,
  created_at timestamptz not null default now()
);
alter table public.whatsapp_numbers enable row level security;
create policy whatsapp_numbers_admin on public.whatsapp_numbers
  for select using (private.is_admin());
