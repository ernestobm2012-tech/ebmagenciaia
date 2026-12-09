-- Emma Magic Party · endurecimiento de seguridad (09/12/2026)
-- 1) El rol anónimo solo tiene los permisos que la web pública necesita (antes tenía todos; solo la RLS lo frenaba).
revoke all on public.emma_contract_signatures, public.emma_coupons, public.emma_event_types, public.emma_events,
  public.emma_extras, public.emma_festivos, public.emma_gallery_images, public.emma_invitation_creations,
  public.emma_invoices, public.emma_packs, public.emma_partial_cancellations, public.emma_pricing_plans,
  public.emma_push_subscriptions, public.emma_reservations, public.emma_settings, public.emma_social_clicks,
  public.emma_videos from anon;
grant select on public.emma_event_types, public.emma_events, public.emma_extras, public.emma_festivos,
  public.emma_gallery_images, public.emma_packs, public.emma_pricing_plans, public.emma_videos to anon;
grant insert on public.emma_reservations, public.emma_social_clicks to anon;

-- 2) Freno a las solicitudes de la web: tamaños máximos y límite por teléfono y en general.
create or replace function private.emma_res_guard() returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.source = 'web' then
    if length(coalesce(new.full_name,'')) > 150 or length(coalesce(new.phone,'')) > 30 or length(coalesce(new.email,'')) > 150
       or length(coalesce(new.message,'')) > 2000 or length(coalesce(new.decoration_notes,'')) > 1000
       or length(coalesce(new.birthday_child,'')) > 150 or length(coalesce(new.event_type,'')) > 80
       or length(coalesce(new.coupon_code,'')) > 40 or coalesce(array_length(new.services,1),0) > 12 then
      raise exception 'Datos demasiado largos';
    end if;
    if (select count(*) from public.emma_reservations where source = 'web' and created_at > now() - interval '1 hour'
        and public.emma_normalize_phone(phone) = public.emma_normalize_phone(new.phone)) >= 5 then
      raise exception 'Demasiadas solicitudes seguidas';
    end if;
    if (select count(*) from public.emma_reservations where source = 'web' and created_at > now() - interval '10 minutes') >= 40 then
      raise exception 'Demasiadas solicitudes seguidas';
    end if;
  end if;
  return new;
end $$;
create trigger emma_res_guard before insert on public.emma_reservations for each row execute function private.emma_res_guard();

-- 3) Los clics en redes solo admiten las redes que hay en la web.
alter policy emma_clicks_public_insert on public.emma_social_clicks
  with check (network in ('instagram','threads','whatsapp','facebook','tiktok'));

-- 4) La búsqueda de invitaciones por teléfono solo enseña fiestas próximas (o de la última semana).
create or replace function public.emma_get_reservations_by_phone(p_phone text)
returns table(id uuid, full_name text, event_type text, event_date date, start_time time, end_time time, birthday_child text)
language sql security definer set search_path = public as $$
  select r.id, r.full_name, r.event_type, r.event_date, r.start_time, r.end_time, r.birthday_child
  from public.emma_reservations r
  where r.status = 'confirmada' and public.emma_normalize_phone(p_phone) <> ''
    and public.emma_normalize_phone(r.phone) = public.emma_normalize_phone(p_phone)
    and r.event_date >= current_date - 7
  order by r.event_date desc limit 20;
$$;

-- 5) Otros ajustes del asesor de seguridad.
revoke execute on function public.lead_resolve_averia(uuid, boolean) from public, anon;
grant execute on function public.lead_resolve_averia(uuid, boolean) to authenticated, service_role;
alter function public.emma_normalize_phone(text) set search_path = pg_catalog, public;
-- (catalog_search se queda ejecutable por anon a propósito: lo usa la herramienta de teléfono de Sara, de Palmo.)
