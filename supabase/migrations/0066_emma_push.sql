-- Avisos al móvil del panel de Emma Magic Party (06/12/2026): solicitud de reserva o plaza de evento
-- desde la web y contrato firmado. Los envía la función push (kinds emma_reserva / emma_contrato).
create trigger emma_res_push after insert on public.emma_reservations
  for each row when (new.source = 'web') execute function private.push_event('emma_reserva');
create trigger emma_sig_push after insert on public.emma_contract_signatures
  for each row execute function private.push_event('emma_contrato');
