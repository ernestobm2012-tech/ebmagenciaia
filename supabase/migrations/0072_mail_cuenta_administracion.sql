-- Tercera cuenta de envío: administracion@ebmagenciaia.es (facturas). Secreto MAIL_ADMINISTRACION_PASSWORD.
alter table public.outgoing_mail drop constraint outgoing_mail_account_check,
  add constraint outgoing_mail_account_check check (account = any (array['ebermejo','info','administracion']));
