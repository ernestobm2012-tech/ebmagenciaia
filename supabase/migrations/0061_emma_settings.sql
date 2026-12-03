-- Emma Magic Party: ajustes (titular y condiciones) y firma de contratos que no se puede repetir.
-- Los valores de 'owner' (nombre, DNI, dirección) se pusieron por SQL y NO están aquí porque este repositorio es público.
create table if not exists public.emma_settings (
  key text primary key,
  value jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.emma_settings enable row level security;
create policy emma_settings_admin on public.emma_settings for all using (private.is_emma()) with check (private.is_emma());

-- rules: {deposit, cleaning, extra_hour, capacity, cancel_days, deposit_return_days}
insert into public.emma_settings (key, value) values
  ('rules', '{"deposit":50,"cleaning":30,"extra_hour":25,"capacity":52,"cancel_days":10,"deposit_return_days":5}')
on conflict (key) do nothing;

-- Titular y condiciones, solo para quien tiene un enlace de contrato válido.
create or replace function public.emma_contract_owner(p_token uuid)
returns jsonb language sql stable security definer set search_path = public as $$
  select case when exists (select 1 from public.emma_reservations where contract_token = p_token)
    then jsonb_build_object('owner', (select value from public.emma_settings where key='owner'),
                            'rules', (select value from public.emma_settings where key='rules'))
    else null end;
$$;

create or replace function public.emma_public_rules()
returns jsonb language sql stable security definer set search_path = public as $$
  select value from public.emma_settings where key = 'rules';
$$;
grant execute on function public.emma_contract_owner(uuid), public.emma_public_rules() to anon, authenticated;

-- Un contrato firmado ya no se puede volver a firmar ni sobrescribir; reservas anuladas, no.
create or replace function public.emma_submit_contract_signature(p_token uuid, p_dni text, p_address text, p_town text,
  p_full_name text, p_phone text, p_email text, p_signature_typed_name text, p_signature_image text, p_accepted boolean, p_user_agent text)
returns void language plpgsql security definer set search_path = public as $$
declare v uuid;
begin
  select id into v from public.emma_reservations where contract_token = p_token and status <> 'cancelada';
  if v is null then raise exception 'Enlace no válido'; end if;
  if not p_accepted then raise exception 'Debes aceptar los términos del contrato'; end if;
  if exists (select 1 from public.emma_contract_signatures where reservation_id = v) then raise exception 'Este contrato ya está firmado'; end if;
  if coalesce(length(p_signature_image),0) > 400000 then raise exception 'La firma es demasiado grande'; end if;
  insert into public.emma_contract_signatures (reservation_id, client_dni, client_address, client_town, client_full_name,
    client_phone, client_email, signature_typed_name, signature_image, accepted_terms, user_agent)
  values (v, left(p_dni,20), left(p_address,200), left(p_town,100), left(p_full_name,150), left(p_phone,30), left(p_email,150),
    left(p_signature_typed_name,150), p_signature_image, p_accepted, left(p_user_agent,300));
end $$;
