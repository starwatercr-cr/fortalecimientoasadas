-- Preserve each assessment as an independent historical record.
-- New prospective ASADAs remain private to Star Water; they are not accounts.
create table public.diagnostic_prospects (
 id uuid primary key,
 name text not null check(char_length(name) between 1 and 160),
 created_by uuid not null,
 created_at timestamptz not null default now()
);
create table public.diagnostic_evaluations (
 id uuid primary key,
 asada_id uuid references public.asadas(id),
 prospect_id uuid references public.diagnostic_prospects(id),
 evaluation_date date not null,
 perspective text not null check(perspective in ('Junta Directiva','Administración')),
 model_version integer not null check(model_version>0),
 score integer check(score between 0 and 100),
 coverage integer not null check(coverage between 0 and 100),
 summary jsonb not null check(jsonb_typeof(summary)='object' and octet_length(summary::text)<=12000),
 payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=120000),
 signatures jsonb not null default '{}'::jsonb check(jsonb_typeof(signatures)='object' and octet_length(signatures::text)<=450000 and signatures - 'evaluator' - 'interviewee' = '{}'::jsonb),
 attachments jsonb not null default '[]'::jsonb check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=5),
 signature_count integer generated always as ((case when signatures ? 'evaluator' then 1 else 0 end)+(case when signatures ? 'interviewee' then 1 else 0 end)) stored,
 attachment_count integer generated always as (jsonb_array_length(attachments)) stored,
 version integer not null default 1 check(version>0),
 created_by uuid not null,
 updated_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now(),
 check ((asada_id is not null) <> (prospect_id is not null))
);
create index diagnostic_evaluations_asada_date_idx on public.diagnostic_evaluations(asada_id,evaluation_date desc,created_at desc,id) where asada_id is not null;
create index diagnostic_evaluations_prospect_date_idx on public.diagnostic_evaluations(prospect_id,evaluation_date desc,created_at desc,id) where prospect_id is not null;
alter table public.diagnostic_prospects enable row level security;
alter table public.diagnostic_evaluations enable row level security;
revoke all on public.diagnostic_prospects,public.diagnostic_evaluations from public,anon,authenticated;
grant select,insert on public.diagnostic_prospects to service_role;
grant select,insert,update on public.diagnostic_evaluations to service_role;
-- The historical content and existing signatures/evidence cannot be overwritten.
create function public.protect_diagnostic_evaluation() returns trigger language plpgsql security invoker set search_path='' as $$
begin
 if new.id <> old.id or new.asada_id is distinct from old.asada_id or new.prospect_id is distinct from old.prospect_id
    or new.evaluation_date <> old.evaluation_date or new.perspective <> old.perspective or new.model_version <> old.model_version
    or new.score is distinct from old.score or new.coverage <> old.coverage or new.summary <> old.summary or new.payload <> old.payload
    or new.created_by <> old.created_by or new.created_at <> old.created_at then
  raise exception 'The historical diagnostic is immutable';
 end if;
 if new.version <> old.version+1 or not (new.signatures @> old.signatures) or not (new.attachments @> old.attachments) then
  raise exception 'Invalid diagnostic evidence update';
 end if;
 return new;
end $$;
revoke all on function public.protect_diagnostic_evaluation() from public,anon,authenticated;
grant execute on function public.protect_diagnostic_evaluation() to service_role;
create trigger protect_diagnostic_evaluation before update on public.diagnostic_evaluations for each row execute function public.protect_diagnostic_evaluation();
