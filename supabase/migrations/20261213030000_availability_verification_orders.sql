-- Every availability request receives a linked field-verification order in the
-- same transaction as its case, including requests submitted through an invite.
create function public.create_availability_verification_order()
returns trigger language plpgsql security invoker set search_path = '' as $$
declare a jsonb;
begin
 if new.payload->>'type' <> 'Disponibilidad de agua' then return new; end if;
 a := new.payload->'availability';
 insert into public.panel_records(asada_id, year, kind, payload, created_by, updated_by)
 values (
  new.asada_id, new.case_year, 'service_order',
  pg_catalog.jsonb_build_object(
   'date', new.received_date::text,
   'title', pg_catalog.left('Verificar disponibilidad · AT-'||new.case_year||'-'||pg_catalog.lpad(new.case_no::text,4,'0')||' · '||coalesce(new.payload->>'subject',''),300),
   'sector', pg_catalog.left(coalesce(a->>'location','Ubicación por verificar'),160),
   'responsible', 'Pendiente de asignar',
   'due', new.received_date::text,
   'priority', 'Normal', 'state', 'Pendiente', 'pointId', '',
   'description', pg_catalog.left('Verificar en campo la solicitud de disponibilidad de agua. Ubicación: '||coalesce(a->>'location','')||'. Finca: '||coalesce(a->>'property','')||'. Plano: '||coalesce(a->>'plan','')||'. Uso: '||coalesce(a->>'purpose','')||'. Servicios solicitados: '||coalesce(a->>'services','')||'. '||coalesce(new.payload->>'description',''),1500),
   'resolution', '', 'documentId', '',
   'sourceCaseId', new.id::text,
   'needsScheduling', true
  ), new.created_by, new.updated_by
 );
 return new;
end $$;
revoke all on function public.create_availability_verification_order() from public, anon, authenticated;
grant execute on function public.create_availability_verification_order() to service_role;
create trigger subscriber_case_availability_order
after insert on public.subscriber_cases
for each row execute function public.create_availability_verification_order();
