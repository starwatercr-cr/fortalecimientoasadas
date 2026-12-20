-- Keep the shared request statuses while allowing detailed stages only for water-negative cases.
set local lock_timeout = '5s';

alter table public.client_requests
  drop constraint client_requests_status_check;

alter table public.client_requests
  add constraint client_requests_status_check check (
    status in ('Nuevo','En revisión','Pendiente de información','Cerrado')
    or (kind = 'negativa' and status in (
      'Pendiente de revisión',
      'Revisado por Starlen',
      'Pendiente de elaborar el primer documento',
      'Revisión del primer documento con el cliente',
      'Borrador revisado por el cliente',
      'Primer documento remitido',
      'En seguimiento del primer documento',
      'Borrador del segundo documento',
      'Revisión del segundo borrador',
      'Segundo documento enviado'
    ))
  );
