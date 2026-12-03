-- Emma Magic Party (sala de celebraciones, Leganés): web con reservas y panel propio.
-- Mismo modelo que Mi Pequeño Rincón (se piden fechas y la dueña confirma), con tablas propias
-- prefijadas emma_ dentro de la base de EBM. Gestiona: administración de EBM o usuarios del
-- cliente emma-magic-party.

insert into public.clients (name, slug, status, services, website_url, contact_phone, drive_folder_id, logo_url)
select 'Emma Magic Party', 'emma-magic-party', 'demo', '{web}', 'https://emmamagicparty.com', '653548310',
       '1oJ0LFTC5OvHWD94m5jFJ8LNo3VuTy4ZO', null
where not exists (select 1 from public.clients where slug = 'emma-magic-party');

create or replace function private.is_emma()
returns boolean language sql stable security definer set search_path = '' as $$
  select private.is_admin()
      or exists (select 1 from public.clients c where c.slug = 'emma-magic-party' and c.id = any(private.my_client_ids()));
$$;

create table if not exists public.emma_pricing_plans (
  id uuid primary key default gen_random_uuid(),
  day_group text not null,              -- 'lunes_jueves' | 'viernes_visperas' | 'finde_festivos'
  label text not null,                  -- Mañana, Tarde, Día completo, Día completo plus
  hours_range text not null,            -- '11:00 - 15:00'
  price numeric not null default 0,
  sort_order int not null default 0,
  active boolean not null default true
);

create table if not exists public.emma_packs (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  subtitle text,
  price numeric,
  options jsonb not null default '[]',  -- [{"title":"Opción 1","items":["…"]}] o un solo bloque
  tag text,                             -- «El más especial»
  sort_order int not null default 0,
  active boolean not null default true
);

create table if not exists public.emma_extras (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  price numeric not null default 0,
  unit text not null default 'fijo',    -- 'fijo' | 'hora'
  active boolean not null default true
);

create table if not exists public.emma_event_types (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  image_path text,
  sort_order int not null default 0
);

create table if not exists public.emma_events (
  id uuid primary key default gen_random_uuid(),
  title text not null,
  event_date date not null,
  start_time time, end_time time,
  price_adult numeric, price_companion numeric,
  includes text,
  image_path text,
  active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_reservations (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  event_date date not null,
  start_time time, end_time time,
  pricing_plan_id uuid references public.emma_pricing_plans(id) on delete set null,
  pack_id uuid references public.emma_packs(id) on delete set null,
  pack_option text,
  event_type text,
  full_name text not null,
  phone text not null,
  email text,
  guests_estimate int,
  kids_count int,
  birthday_child text,
  extra_hours int not null default 0,
  wants_cleaning boolean not null default false,
  message text,
  status text not null default 'pendiente',   -- pendiente | confirmada | cancelada
  source text not null default 'web',
  coupon_code text,
  discount_amount numeric not null default 0,
  deposit_paid boolean not null default false,
  deposit_method text,
  deposit_returned boolean not null default false,
  manual_price numeric,
  admin_notes text,
  contract_token uuid,
  contract_sent_at timestamptz,
  reminder_sent_at timestamptz,
  review_requested_at timestamptz
);
create index if not exists emma_reservations_date on public.emma_reservations(event_date);

create table if not exists public.emma_festivos (event_date date primary key, nombre text);

create table if not exists public.emma_coupons (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  discount_type text not null default 'porcentaje',  -- porcentaje | fijo | precio_final | hora_extra
  discount_value numeric not null default 0,
  description text,
  active boolean not null default true,
  expires_at date,
  applies_to text not null default 'todos',          -- todos | entre_semana | finde
  created_at timestamptz not null default now()
);

create table if not exists public.emma_gallery_images (
  id uuid primary key default gen_random_uuid(),
  section text not null,
  image_path text not null,
  caption text,
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_videos (
  id uuid primary key default gen_random_uuid(),
  youtube_id text not null, caption text,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_partial_cancellations (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid references public.emma_reservations(id) on delete cascade,
  amount numeric not null, note text,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_invoices (
  id uuid primary key default gen_random_uuid(),
  invoice_number text not null unique,
  issue_date date not null default current_date,
  reservation_id uuid references public.emma_reservations(id) on delete set null,
  client_name text, client_dni text, client_address text, client_town text, client_phone text, client_email text,
  concept text not null default 'ALQUILER SALA DE EVENTOS.',
  total_amount numeric not null,
  iva_rate numeric not null default 21,
  payment_method text,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_contract_signatures (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid unique references public.emma_reservations(id) on delete cascade,
  client_dni text, client_address text, client_town text, client_full_name text, client_phone text, client_email text,
  signature_typed_name text, signature_image text,
  accepted_terms boolean not null default false,
  signed_at timestamptz not null default now(),
  user_agent text
);

create table if not exists public.emma_invitation_creations (
  id uuid primary key default gen_random_uuid(),
  reservation_id uuid references public.emma_reservations(id) on delete cascade,
  design_id text,
  created_at timestamptz not null default now()
);

create table if not exists public.emma_social_clicks (
  id uuid primary key default gen_random_uuid(),
  network text, clicked_at timestamptz not null default now()
);

create table if not exists public.emma_push_subscriptions (
  id uuid primary key default gen_random_uuid(),
  endpoint text unique, p256dh text, auth text,
  created_at timestamptz not null default now()
);

-- RLS
do $$
declare t text;
begin
  foreach t in array array['emma_pricing_plans','emma_packs','emma_extras','emma_event_types','emma_events','emma_reservations',
    'emma_festivos','emma_coupons','emma_gallery_images','emma_videos','emma_partial_cancellations','emma_invoices',
    'emma_contract_signatures','emma_invitation_creations','emma_social_clicks','emma_push_subscriptions'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('create policy %I on public.%I for all to authenticated using (private.is_emma()) with check (private.is_emma())', t||'_admin', t);
  end loop;
end $$;

create policy emma_pricing_public on public.emma_pricing_plans for select using (active);
create policy emma_packs_public on public.emma_packs for select using (active);
create policy emma_extras_public on public.emma_extras for select using (active);
create policy emma_event_types_public on public.emma_event_types for select using (true);
create policy emma_events_public on public.emma_events for select using (active);
create policy emma_festivos_public on public.emma_festivos for select using (true);
create policy emma_gallery_public on public.emma_gallery_images for select using (true);
create policy emma_videos_public on public.emma_videos for select using (true);
create policy emma_res_public_insert on public.emma_reservations for insert to anon, authenticated
  with check (status = 'pendiente' and source = 'web' and contract_token is null and manual_price is null and deposit_paid = false);
create policy emma_clicks_public_insert on public.emma_social_clicks for insert to anon, authenticated with check (true);

grant select on public.emma_pricing_plans, public.emma_packs, public.emma_extras, public.emma_event_types, public.emma_events,
  public.emma_festivos, public.emma_gallery_images, public.emma_videos to anon;
grant insert on public.emma_reservations, public.emma_social_clicks to anon;

-- Funciones públicas (como en Mi Pequeño Rincón)
create or replace function public.emma_normalize_phone(p_phone text)
returns text language plpgsql immutable as $$
declare d text;
begin
  d := regexp_replace(coalesce(p_phone,''), '\D', '', 'g');
  if left(d,4) = '0034' then d := substring(d from 3); end if;
  if length(d) = 9 then d := '34' || d; end if;
  return d;
end $$;

create or replace function public.emma_check_coupon(p_code text, p_date date)
returns table(code text, discount_type text, discount_value numeric, description text, applies_to text)
language sql stable security definer set search_path = public as $$
  select c.code, c.discount_type, c.discount_value, c.description, c.applies_to
  from public.emma_coupons c
  where upper(c.code) = upper(trim(p_code)) and c.active and (c.expires_at is null or c.expires_at >= coalesce(p_date, current_date));
$$;

create or replace function public.emma_get_contract_data(p_token uuid)
returns table(reservation_id uuid, full_name text, phone text, email text, event_date date, start_time time, end_time time,
  event_type text, pricing_plan_id uuid, pack_id uuid, pack_option text, extra_hours int, wants_cleaning boolean,
  discount_amount numeric, manual_price numeric, already_signed boolean)
language sql security definer set search_path = public as $$
  select r.id, r.full_name, r.phone, r.email, r.event_date, r.start_time, r.end_time, r.event_type, r.pricing_plan_id,
    r.pack_id, r.pack_option, r.extra_hours, r.wants_cleaning, r.discount_amount, r.manual_price,
    exists(select 1 from public.emma_contract_signatures s where s.reservation_id = r.id)
  from public.emma_reservations r where r.contract_token = p_token;
$$;

create or replace function public.emma_submit_contract_signature(p_token uuid, p_dni text, p_address text, p_town text,
  p_full_name text, p_phone text, p_email text, p_signature_typed_name text, p_signature_image text, p_accepted boolean, p_user_agent text)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from public.emma_reservations where contract_token = p_token;
  if v is null then raise exception 'Enlace no válido'; end if;
  if not p_accepted then raise exception 'Debes aceptar los términos del contrato'; end if;
  insert into public.emma_contract_signatures (reservation_id, client_dni, client_address, client_town, client_full_name,
    client_phone, client_email, signature_typed_name, signature_image, accepted_terms, user_agent)
  values (v, p_dni, p_address, p_town, p_full_name, p_phone, p_email, p_signature_typed_name, p_signature_image, p_accepted, p_user_agent)
  on conflict (reservation_id) do update set client_dni = excluded.client_dni, client_address = excluded.client_address,
    client_town = excluded.client_town, client_full_name = excluded.client_full_name, client_phone = excluded.client_phone,
    client_email = excluded.client_email, signature_typed_name = excluded.signature_typed_name,
    signature_image = excluded.signature_image, accepted_terms = excluded.accepted_terms, signed_at = now(), user_agent = excluded.user_agent;
end $$;

create or replace function public.emma_get_reservations_by_phone(p_phone text)
returns table(id uuid, full_name text, event_type text, event_date date, start_time time, end_time time, birthday_child text)
language sql security definer set search_path = public as $$
  select r.id, r.full_name, r.event_type, r.event_date, r.start_time, r.end_time, r.birthday_child
  from public.emma_reservations r
  where r.status = 'confirmada' and public.emma_normalize_phone(p_phone) <> ''
    and public.emma_normalize_phone(r.phone) = public.emma_normalize_phone(p_phone)
  order by r.event_date desc limit 20;
$$;

create or replace function public.emma_log_invitation_creation(p_reservation_id uuid, p_design_id text)
returns void language plpgsql security definer set search_path = public as $$
begin
  if exists (select 1 from public.emma_reservations where id = p_reservation_id and status = 'confirmada') then
    insert into public.emma_invitation_creations (reservation_id, design_id) values (p_reservation_id, p_design_id);
  end if;
end $$;

grant execute on function public.emma_check_coupon(text, date), public.emma_get_contract_data(uuid),
  public.emma_submit_contract_signature(uuid,text,text,text,text,text,text,text,text,boolean,text),
  public.emma_get_reservations_by_phone(text), public.emma_log_invitation_creation(uuid,text) to anon, authenticated;

-- Fotos de la web
insert into storage.buckets (id, name, public) values ('emma-galeria', 'emma-galeria', true) on conflict (id) do nothing;
create policy emma_galeria_read on storage.objects for select using (bucket_id = 'emma-galeria');
create policy emma_galeria_write on storage.objects for insert to authenticated with check (bucket_id = 'emma-galeria' and private.is_emma());
create policy emma_galeria_update on storage.objects for update to authenticated using (bucket_id = 'emma-galeria' and private.is_emma());
create policy emma_galeria_delete on storage.objects for delete to authenticated using (bucket_id = 'emma-galeria' and private.is_emma());
