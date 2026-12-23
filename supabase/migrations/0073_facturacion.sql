-- Facturación mensual automática (23/12/2026). Solo estructura: los datos del emisor, el IBAN y los
-- importes de cada cliente se cargan por SQL y NO van en este archivo (el repositorio es público).
create table public.billing_settings (key text primary key, value jsonb not null);

create table public.billing_clients (
  client_id uuid primary key references public.clients(id) on delete cascade,
  display_name text not null,          -- como sale en la factura
  tax_id text not null,
  address_lines text[] not null,
  email_to text[] not null,
  email_cc text[] not null default '{}',
  greeting text not null,              -- «Emma», «Óscar»
  plural boolean not null default false,
  vat_pct numeric not null default 21,
  irpf_pct numeric not null default 7,
  invoice_order int not null default 100,
  active boolean not null default true
);

create table public.billing_items (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  concept text not null,               -- admite {mes} y {año}
  amount numeric(10,2) not null,
  from_period date not null,           -- primer día del primer mes
  to_period date,                      -- null = sin fin
  sort int not null default 0
);

create table public.billing_counters (year int primary key, last_seq int not null default 0);

create table public.invoices (
  id uuid primary key default gen_random_uuid(),
  number text not null unique,
  year int not null,
  seq int not null,
  client_id uuid not null references public.clients(id),
  period date not null,
  issue_date date not null,
  lines jsonb not null,
  base numeric(10,2) not null,
  vat_pct numeric not null,
  vat numeric(10,2) not null,
  irpf_pct numeric not null,
  irpf numeric(10,2) not null,
  total numeric(10,2) not null,
  pay_text text not null,
  status text not null default 'creada' check (status in ('creada','enviada','error')),
  document_id uuid,
  mail_id uuid,
  error text,
  created_at timestamptz not null default now(),
  sent_at timestamptz,
  unique (client_id, period)
);

alter table public.billing_settings enable row level security;
alter table public.billing_clients enable row level security;
alter table public.billing_items enable row level security;
alter table public.billing_counters enable row level security;
alter table public.invoices enable row level security;
create policy billing_admin_read on public.billing_clients for select using (private.is_admin());
create policy billing_admin_read on public.billing_items for select using (private.is_admin());
create policy billing_admin_read on public.invoices for select using (private.is_admin());

create function public.billing_next_seq(p_year int) returns int
language sql security definer set search_path = public as $$
  insert into public.billing_counters as c (year, last_seq) values (p_year, 1)
  on conflict (year) do update set last_seq = c.last_seq + 1
  returning last_seq;
$$;
revoke execute on function public.billing_next_seq(int) from public, anon, authenticated;
grant execute on function public.billing_next_seq(int) to service_role;

-- Ejecución diaria (07:05 UTC = 08:05 en invierno). El token vive en billing_settings › config y no está en este archivo.
select cron.schedule('billing-diario', '5 7 * * *', $cmd$
  select net.http_post(
    url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/billing',
    headers := jsonb_build_object('Content-Type','application/json','x-billing-token',(select value->>'token' from public.billing_settings where key='config')),
    body := '{}'::jsonb, timeout_milliseconds := 120000);
$cmd$);
