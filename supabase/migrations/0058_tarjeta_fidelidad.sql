-- Tarjeta de fidelidad para los negocios con reservas (03/12/2026, primero Natura Salón).
-- Ajustes en site_settings.data.loyalty = {enabled, goal (10), reward_pct (30), reward_months (6)}.
-- Cada cliente tiene una tarjeta con un token secreto (va en su QR y en el enlace tarjeta.html?t=).
-- Los sellos se suman desde el panel (escaneando el QR, desde la ficha o al marcar una cita como
-- hecha). Al completar la tarjeta se crea un cupón de un solo uso con el premio y vuelve a cero.

create table public.loyalty_cards (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  customer_id uuid not null unique references public.customers (id) on delete cascade,
  token       text not null unique default encode(extensions.gen_random_bytes(12), 'hex'),
  stamps      int not null default 0 check (stamps >= 0),
  rewards     int not null default 0,
  wallet_saved boolean not null default false,
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now()
);
create index on public.loyalty_cards (client_id);

create table public.loyalty_events (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  card_id     uuid not null references public.loyalty_cards (id) on delete cascade,
  kind        text not null check (kind in ('stamp', 'reward', 'undo')),
  event_id    uuid unique references public.calendar_events (id) on delete set null,
  coupon_id   uuid references public.coupons (id) on delete set null,
  stamps_after int not null,
  created_by  uuid,
  notified    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index on public.loyalty_events (card_id, created_at desc);

alter table public.loyalty_cards enable row level security;
alter table public.loyalty_events enable row level security;
create policy own_or_admin on public.loyalty_cards for select
  using ((select private.is_admin()) or client_id = any ((select private.my_client_ids())::uuid[]));
create policy own_or_admin on public.loyalty_events for select
  using ((select private.is_admin()) or client_id = any ((select private.my_client_ids())::uuid[]));
revoke insert, update, delete on public.loyalty_cards, public.loyalty_events from anon, authenticated;

-- Crea (si no existe) la tarjeta de un cliente y la devuelve.
create function public.loyalty_card(p_customer uuid) returns public.loyalty_cards
language plpgsql security definer set search_path = '' as $$
declare v_client uuid; v_card public.loyalty_cards;
begin
  select client_id into v_client from public.customers where id = p_customer;
  if v_client is null then raise exception 'Cliente no encontrado'; end if;
  if not (private.is_admin() or v_client = any (private.my_client_ids())) then raise exception 'Sin permiso'; end if;
  insert into public.loyalty_cards (client_id, customer_id) values (v_client, p_customer)
    on conflict (customer_id) do nothing;
  select * into v_card from public.loyalty_cards where customer_id = p_customer;
  return v_card;
end $$;

-- Suma un sello (por token del QR, por cliente o por cita). Si completa, crea el cupón del premio.
create function public.loyalty_stamp(p_token text default null, p_customer uuid default null, p_event uuid default null)
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
  v_card public.loyalty_cards; v_cust public.customers; v_set jsonb;
  v_goal int; v_pct numeric; v_months int; v_code text; v_coupon uuid; v_completed boolean := false;
  v_prefix text; v_name text;
begin
  if p_event is not null then
    select customer_id into p_customer from public.calendar_events where id = p_event;
    if p_customer is null then raise exception 'La cita no tiene cliente'; end if;
    if exists (select 1 from public.loyalty_events where event_id = p_event) then
      raise exception 'Esta cita ya sumó su sello';
    end if;
  end if;
  if p_token is not null then
    select * into v_card from public.loyalty_cards where token = p_token;
    if v_card.id is null then raise exception 'Tarjeta no encontrada'; end if;
  elsif p_customer is not null then
    v_card := public.loyalty_card(p_customer);
  else raise exception 'Falta la tarjeta'; end if;
  if not (private.is_admin() or v_card.client_id = any (private.my_client_ids())) then raise exception 'Sin permiso'; end if;

  select data -> 'loyalty' into v_set from public.site_settings where client_id = v_card.client_id;
  v_goal := greatest(coalesce((v_set ->> 'goal')::int, 10), 2);
  v_pct := coalesce((v_set ->> 'reward_pct')::numeric, 30);
  v_months := coalesce((v_set ->> 'reward_months')::int, 6);
  select * into v_cust from public.customers where id = v_card.customer_id;

  update public.loyalty_cards set stamps = stamps + 1, updated_at = now() where id = v_card.id returning * into v_card;
  insert into public.loyalty_events (client_id, card_id, kind, event_id, stamps_after, created_by)
    values (v_card.client_id, v_card.id, 'stamp', p_event, v_card.stamps, auth.uid());

  if v_card.stamps >= v_goal then
    v_completed := true;
    select name into v_name from public.clients where id = v_card.client_id;
    v_prefix := upper(left(regexp_replace(translate(coalesce(v_name, 'PREMIO'), 'áéíóúÁÉÍÓÚñÑ', 'aeiouAEIOUnN'), '[^A-Za-z]', '', 'g'), 6));
    v_code := coalesce(nullif(v_prefix, ''), 'PREMIO') || '-' || upper(encode(extensions.gen_random_bytes(3), 'hex'));
    insert into public.coupons (client_id, code, title, kind, value, max_uses, once_per_customer, valid_from, valid_until, show_on_web, active)
      values (v_card.client_id, v_code, 'Premio de la tarjeta de fidelidad · ' || coalesce(v_cust.name, ''), 'percent', v_pct, 1, true,
              current_date, (current_date + make_interval(months => v_months))::date, false, true)
      returning id into v_coupon;
    update public.loyalty_cards set stamps = 0, rewards = rewards + 1, updated_at = now() where id = v_card.id returning * into v_card;
    insert into public.loyalty_events (client_id, card_id, kind, coupon_id, stamps_after, created_by)
      values (v_card.client_id, v_card.id, 'reward', v_coupon, 0, auth.uid());
  end if;

  return jsonb_build_object(
    'card_id', v_card.id, 'token', v_card.token, 'stamps', v_card.stamps, 'goal', v_goal, 'reward_pct', v_pct,
    'completed', v_completed, 'coupon_code', v_code, 'half', (not v_completed and v_card.stamps = v_goal / 2),
    'left', case when v_completed then v_goal else v_goal - v_card.stamps end, 'rewards', v_card.rewards,
    'customer', jsonb_build_object('id', v_cust.id, 'name', v_cust.name, 'phone', v_cust.phone, 'email', v_cust.email));
end $$;

-- Quita el último sello (por si se suma por error). No deshace un premio ya dado.
create function public.loyalty_undo(p_card uuid) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare v_card public.loyalty_cards;
begin
  select * into v_card from public.loyalty_cards where id = p_card;
  if v_card.id is null then raise exception 'Tarjeta no encontrada'; end if;
  if not (private.is_admin() or v_card.client_id = any (private.my_client_ids())) then raise exception 'Sin permiso'; end if;
  if v_card.stamps = 0 then raise exception 'La tarjeta no tiene sellos que quitar'; end if;
  update public.loyalty_cards set stamps = stamps - 1, updated_at = now() where id = p_card returning * into v_card;
  insert into public.loyalty_events (client_id, card_id, kind, stamps_after, created_by, notified)
    values (v_card.client_id, v_card.id, 'undo', v_card.stamps, auth.uid(), true);
  update public.loyalty_events set event_id = null
    where id = (select id from public.loyalty_events where card_id = p_card and kind = 'stamp' order by created_at desc limit 1);
  return jsonb_build_object('stamps', v_card.stamps);
end $$;

revoke all on function public.loyalty_card(uuid), public.loyalty_stamp(text, uuid, uuid), public.loyalty_undo(uuid) from public, anon;
grant execute on function public.loyalty_card(uuid), public.loyalty_stamp(text, uuid, uuid), public.loyalty_undo(uuid) to authenticated;

-- Cada sello avisa a la función fidelidad (correo a mitad y al completar, y Google Wallet).
create function private.loyalty_event_notify() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if new.kind in ('stamp', 'reward') then
    perform net.http_post(
      url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/fidelidad',
      headers := '{"Content-Type": "application/json"}'::jsonb,
      body := jsonb_build_object('action', 'event', 'event_id', new.id),
      timeout_milliseconds := 30000);
  end if;
  return new;
end $$;
create trigger loyalty_event_notify after insert on public.loyalty_events
  for each row execute function private.loyalty_event_notify();

-- Tipos de correo nuevos en el registro de envíos.
alter table public.message_log drop constraint message_log_kind_check, add constraint message_log_kind_check
  check (kind = any (array['confirm','reminder','review','comeback','birthday','waitlist','gift','loyalty_half','loyalty_reward','loyalty_card']));
