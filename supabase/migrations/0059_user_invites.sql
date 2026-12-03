-- Alta de usuarios de un negocio desde la base (03/12/2026, primero Fer de Natura Salón).
-- Se inserta una fila por SQL y el trigger llama a la función invite-user, que crea el usuario,
-- le pone su perfil (rol client, negocio, acceso completo) y le manda por correo el enlace para
-- elegir su contraseña. La función solo procesa filas pendientes: desde fuera no se puede pedir nada.
create table public.user_invites (
  id          uuid primary key default gen_random_uuid(),
  client_id   uuid not null references public.clients (id) on delete cascade,
  email       text not null,
  full_name   text,
  member_id   uuid references public.team_members (id) on delete set null,
  team_admin  boolean not null default true,
  status      text not null default 'pending' check (status in ('pending', 'working', 'done', 'error')),
  result      jsonb,
  created_at  timestamptz not null default now()
);
alter table public.user_invites enable row level security;
revoke all on public.user_invites from anon, authenticated;

create function private.user_invite_event() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  perform net.http_post(
    url := 'https://rhjbpkaesobsbnkvioyh.supabase.co/functions/v1/invite-user',
    headers := '{"Content-Type": "application/json"}'::jsonb,
    body := jsonb_build_object('job_id', new.id),
    timeout_milliseconds := 60000);
  return new;
end $$;
create trigger user_invite_event after insert on public.user_invites
  for each row execute function private.user_invite_event();
