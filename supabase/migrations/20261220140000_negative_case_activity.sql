alter table public.client_requests
  add column if not exists updated_at timestamptz,
  add column if not exists search_text text;

update public.client_requests
set details = jsonb_set(details, '{caseReference}', to_jsonb('SW-' || case
  when regexp_replace(coalesce(details->>'phone',''), '\D', '', 'g') ~ '^506[0-9]{8}$'
    then right(regexp_replace(details->>'phone', '\D', '', 'g'), 8)
  else regexp_replace(coalesce(details->>'phone',''), '\D', '', 'g') end), true)
where kind = 'negativa' and not (details ? 'caseReference');

create or replace function public.client_request_activity()
returns trigger language plpgsql set search_path = '' as $$
begin
  new.updated_at = pg_catalog.clock_timestamp();
  new.search_text = pg_catalog.translate(pg_catalog.lower(pg_catalog.concat_ws(' ', new.case_number::text,
    new.details->>'caseReference',new.details->>'name',new.details->>'asadaName',
    new.details->>'phone',pg_catalog.regexp_replace(coalesce(new.details->>'phone',''), '\D','','g'),
    new.details->>'location',new.details->>'ownerName',new.kind)), 'áéíóúüñ', 'aeiouun');
  return new;
end;
$$;

update public.client_requests set
  updated_at = greatest(created_at,coalesce((select max((step->>'createdAt')::timestamptz)
    from jsonb_array_elements(case when jsonb_typeof(details->'timeline')='array' then details->'timeline' else '[]'::jsonb end) step
    where step->>'createdAt' ~ '^\d{4}-\d{2}-\d{2}T'),created_at)),
  search_text = translate(lower(concat_ws(' ', case_number::text,details->>'caseReference',
    details->>'name',details->>'asadaName',details->>'phone',
    regexp_replace(coalesce(details->>'phone',''), '\D','','g'),
    details->>'location',details->>'ownerName',kind)), 'áéíóúüñ', 'aeiouun');

alter table public.client_requests alter column updated_at set not null;
drop trigger if exists client_requests_activity on public.client_requests;
create trigger client_requests_activity before insert or update on public.client_requests
for each row execute function public.client_request_activity();
create index if not exists client_requests_recent_idx on public.client_requests(kind,archived_at,updated_at desc,id desc);
revoke execute on function public.client_request_activity() from public,anon,authenticated;
