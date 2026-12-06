-- Conexión del panel con el CRM de un cliente (primero DZZERO, CRM de Grupo Gestyde).
-- Nada se envía mientras crm_connections.enabled sea false o sync_since esté vacío.
create table if not exists public.crm_connections (
  client_id uuid primary key references public.clients(id) on delete cascade,
  provider text not null default 'crm-gestyde',
  base_url text not null,
  enabled boolean not null default false,
  sync_since timestamptz,
  created_at timestamptz not null default now()
);
alter table public.crm_connections enable row level security;

create table if not exists public.crm_outbox (
  id uuid primary key default gen_random_uuid(),
  client_id uuid not null references public.clients(id) on delete cascade,
  lead_id uuid not null references public.leads(id) on delete cascade,
  event text not null,
  payload jsonb not null,
  status text not null default 'pending' check (status in ('pending','done','failed')),
  attempts int not null default 0,
  next_try_at timestamptz not null default now(),
  last_error text,
  created_at timestamptz not null default now(),
  done_at timestamptz
);
alter table public.crm_outbox enable row level security;
create index if not exists crm_outbox_pending on public.crm_outbox (status, next_try_at);

alter table public.leads add column if not exists crm_id text;
alter table public.leads add column if not exists crm_checked_at timestamptz;
alter table public.leads add column if not exists crm_is_customer boolean not null default false;

create or replace function private.crm_phone(t text) returns text
language sql immutable set search_path = '' as $$
  select case
    when length(d) = 9 then d
    when length(d) > 9 and d ~ '^(0034|34)' and length(regexp_replace(d, '^(0034|34)', '')) = 9 then regexp_replace(d, '^(0034|34)', '')
  end
  from (select regexp_replace(coalesce(t, ''), '\D', '', 'g') as d) x
$$;

create or replace function private.crm_enqueue_lead(p_lead uuid, p_event text default 'lead.updated', p_force boolean default false)
returns uuid language plpgsql security definer set search_path = '' as $$
declare l public.leads; c public.crm_connections; ph text; st text; lead_obj jsonb; oid uuid;
begin
  select * into l from public.leads where id = p_lead;
  if not found then return null; end if;
  select * into c from public.crm_connections where client_id = l.client_id and enabled;
  if not found then return null; end if;
  if not p_force and (c.sync_since is null or l.created_at < c.sync_since) then return null; end if;
  if l.kind = 'averia' or l.crm_is_customer then return null; end if;
  ph := private.crm_phone(l.contact);
  if ph is null then return null; end if;
  st := case l.status when 'scheduled' then 'scheduled' when 'lost' then 'cancelled' else null end;
  lead_obj := jsonb_strip_nulls(jsonb_build_object(
    'ebm_id', l.id, 'phone', ph, 'name', nullif(l.name, ''), 'email', nullif(l.email, ''),
    'address', nullif(trim(concat_ws(', ', nullif(l.address, ''), nullif(l.address_extra, ''))), ''),
    'town', nullif(l.town, ''), 'postal_code', nullif(l.postal_code, ''), 'province', nullif(l.province, ''),
    'channel', case l.source when 'whatsapp' then 'whatsapp' else 'chat' end, 'status', st));
  insert into public.crm_outbox (client_id, lead_id, event, payload)
  values (l.client_id, l.id, p_event, jsonb_build_object(
    'event_id', gen_random_uuid(), 'event', p_event,
    'occurred_at', to_char(now() at time zone 'utc', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'), 'lead', lead_obj))
  returning id into oid;
  perform net.http_post(url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/crm-sync?action=drain',
    headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb);
  return oid;
end $$;

create or replace function private.crm_lead_trigger() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  if tg_op = 'INSERT' then
    perform private.crm_enqueue_lead(new.id, 'lead.created');
  elsif (new.contact, new.name, new.email, new.address, new.address_extra, new.town, new.postal_code, new.province, new.status)
        is distinct from (old.contact, old.name, old.email, old.address, old.address_extra, old.town, old.postal_code, old.province, old.status) then
    perform private.crm_enqueue_lead(new.id, case when new.status is distinct from old.status then 'lead.status_changed' else 'lead.updated' end);
  end if;
  return new;
end $$;

create trigger crm_lead_sync after insert or update of contact, name, email, address, address_extra, town, postal_code, province, status
  on public.leads for each row execute function private.crm_lead_trigger();

select cron.schedule('crm-sync-drain', '*/2 * * * *', $c$ select net.http_post(url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/crm-sync?action=drain', headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb) $c$);
select cron.schedule('crm-sync-pull', '*/10 * * * *', $c$ select net.http_post(url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/crm-sync?action=pull', headers := '{"Content-Type": "application/json"}'::jsonb, body := '{}'::jsonb) $c$);

-- Conexión de DZZERO: enabled = true pero sync_since VACÍO, así que no se envía nada automáticamente.
-- Para encender el envío real el día del arranque: update crm_connections set sync_since = now() where client_id = <DZZERO>.
insert into public.crm_connections (client_id, base_url, enabled, sync_since)
select id, 'https://bronzze.crmparaempresas.es', true, null from public.clients where slug = 'dzzero'
on conflict (client_id) do update set base_url = excluded.base_url, enabled = true;
