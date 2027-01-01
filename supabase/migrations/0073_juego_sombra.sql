-- Ranking semanal del modo sombra: mismas filas que las uvas, marcadas con su modo.
alter table public.juego_records add column modo text not null default 'uvas', add column puntos int, add column pillajes int;
create or replace function public.admin_juego_stats() returns jsonb language plpgsql security definer set search_path = '' as $f$
begin
  if not private.is_admin() then raise exception 'Solo administración'; end if;
  return jsonb_build_object(
    'daily', coalesce((select jsonb_agg(x) from (select day, count(*) visits, count(distinct visitor) people from public.juego_visitas group by day order by day desc limit 30) x), '[]'),
    'referrers', coalesce((select jsonb_agg(x) from (select coalesce(referrer, 'Directo o WhatsApp') ref, count(*) visits from public.juego_visitas group by 1 order by 2 desc limit 10) x), '[]'),
    'devices', coalesce((select jsonb_agg(x) from (select coalesce(device, '?') device, count(*) visits from public.juego_visitas group by 1 order by 2 desc) x), '[]'),
    'records', coalesce((select jsonb_agg(x) from (select coalesce(nombre, 'Sin nombre') nombre, segundos, device, created_at from public.juego_records where modo = 'uvas' order by created_at desc limit 200) x), '[]'));
end $f$;
