-- Emma Magic Party: reservar plazas de los eventos desde la web (03/12/2026)
alter table public.emma_reservations
  add column if not exists event_id uuid references public.emma_events(id) on delete set null,
  add column if not exists event_adults integer,
  add column if not exists event_companions integer;
alter table public.emma_events add column if not exists capacity integer; -- entradas de adulto + peque; null = sin límite

-- Plazas ya pedidas (no anuladas) por evento, para que la web enseñe «Quedan N plazas»
create or replace function public.emma_event_seats()
returns table(event_id uuid, taken integer)
language sql stable security definer set search_path=public as $$
  select r.event_id, coalesce(sum(coalesce(r.event_adults,0)),0)::int
  from emma_reservations r join emma_events e on e.id=r.event_id
  where e.active and e.event_date>=current_date and r.status<>'cancelada'
  group by r.event_id $$;
grant execute on function public.emma_event_seats() to anon, authenticated;
