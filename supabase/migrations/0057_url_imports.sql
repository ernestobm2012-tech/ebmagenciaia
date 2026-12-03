-- Fotos públicas (p. ej. portadas de Instagram) a la web de un negocio (03/12/2026).
-- Igual que drive_imports (0043): la fila solo se crea desde la base (administración);
-- el trigger avisa a la función media-import, que la procesa una vez. Solo se aceptan
-- direcciones del CDN de Instagram/Facebook.
create table public.url_imports (
  id         uuid primary key default gen_random_uuid(),
  client_id  uuid not null references public.clients (id) on delete cascade,
  -- [{ "url": "https://scontent….cdninstagram.com/…jpg", "name": "ig-01.jpg", "title": "Balayage caramelo", "category": "Color", "sort": 1, "publish": true }]
  items      jsonb not null check (jsonb_typeof(items) = 'array'),
  status     text not null default 'pending' check (status in ('pending', 'working', 'done', 'error')),
  result     jsonb,
  created_at timestamptz not null default now()
);
alter table public.url_imports enable row level security;
revoke all on public.url_imports from anon, authenticated;

create function private.url_import_event() returns trigger
language plpgsql security definer set search_path = ''
as $$
begin
  perform net.http_post(
    url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/media-import',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object('job_id', new.id),
    timeout_milliseconds := 120000
  );
  return new;
end;
$$;

create trigger url_import after insert on public.url_imports
  for each row execute function private.url_import_event();
