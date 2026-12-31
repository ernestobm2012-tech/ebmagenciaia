-- Contador del videojuego de Chozas (personal de Ernesto): visitas anónimas y quién completa las 12 uvas.
create table public.juego_visitas (id bigint generated always as identity primary key, day date not null, visitor text not null, referrer text, device text, created_at timestamptz not null default now());
create table public.juego_records (id uuid primary key default gen_random_uuid(), day date not null, visitor text not null, nombre text, segundos int not null, device text, created_at timestamptz not null default now());
create index juego_visitas_day on public.juego_visitas(day, visitor);
alter table public.juego_visitas enable row level security;
alter table public.juego_records enable row level security;
revoke all on public.juego_visitas, public.juego_records from anon, authenticated;
create function public.admin_juego_stats() returns jsonb language plpgsql security definer set search_path = '' as $f$
begin
  if not private.is_admin() then raise exception 'Solo administración'; end if;
  return jsonb_build_object(
    'daily', coalesce((select jsonb_agg(x) from (select day, count(*) visits, count(distinct visitor) people from public.juego_visitas group by day order by day desc limit 30) x), '[]'),
    'referrers', coalesce((select jsonb_agg(x) from (select coalesce(referrer, 'Directo o WhatsApp') ref, count(*) visits from public.juego_visitas group by 1 order by 2 desc limit 10) x), '[]'),
    'devices', coalesce((select jsonb_agg(x) from (select coalesce(device, '?') device, count(*) visits from public.juego_visitas group by 1 order by 2 desc) x), '[]'),
    'records', coalesce((select jsonb_agg(x) from (select coalesce(nombre, 'Sin nombre') nombre, segundos, device, created_at from public.juego_records order by created_at desc limit 200) x), '[]'));
end $f$;
revoke all on function public.admin_juego_stats() from public, anon;
grant execute on function public.admin_juego_stats() to authenticated;
