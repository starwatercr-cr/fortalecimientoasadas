create table public.water_quality_semester_records (
 id uuid primary key default gen_random_uuid(), asada_id uuid not null references public.asadas(id),
 kind text not null check(kind in ('field','lab','report')),
 year integer not null check(year between 1900 and 2200), semester integer not null check(semester in (1,2)),
 date date not null, payload jsonb not null check(jsonb_typeof(payload)='object' and octet_length(payload::text)<=30000),
 version integer not null default 1 check(version>0), archived boolean not null default false,
 created_by uuid not null references auth.users(id), updated_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(), updated_at timestamptz not null default now(),
 check(extract(year from date)=year and semester=case when extract(month from date)<=6 then 1 else 2 end),
 unique(id,asada_id)
);
create unique index water_quality_report_one on public.water_quality_semester_records(asada_id,year,semester) where kind='report' and not archived;
create index water_quality_semester_scope on public.water_quality_semester_records(asada_id,year,semester,date) where not archived;
create table public.water_quality_semester_files (
 id uuid primary key default gen_random_uuid(), asada_id uuid not null references public.asadas(id), record_id uuid not null,
 path text not null unique, filename text not null, type text not null check(type in ('application/pdf','image/png','image/jpeg')),
 size integer not null check(size between 1 and 5242880), created_by uuid not null references auth.users(id),
 created_at timestamptz not null default now(),
 foreign key(record_id,asada_id) references public.water_quality_semester_records(id,asada_id)
);
create index water_quality_semester_files_scope on public.water_quality_semester_files(asada_id,record_id);
alter table public.water_quality_semester_records enable row level security;
alter table public.water_quality_semester_files enable row level security;
revoke all on public.water_quality_semester_records,public.water_quality_semester_files from public,anon,authenticated;
grant select,insert,update on public.water_quality_semester_records to service_role;
grant select,insert on public.water_quality_semester_files to service_role;
