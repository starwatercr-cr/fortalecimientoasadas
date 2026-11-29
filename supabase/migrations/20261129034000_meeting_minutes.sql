create table public.meeting_minutes (
 id uuid primary key default gen_random_uuid(),
 asada_id uuid not null references public.asadas(id),
 visit_date date not null,
 payload jsonb not null,
 version integer not null default 1 check(version>0),
 revision integer not null default 1 check(revision>0),
 attachments jsonb not null default '[]'::jsonb check(jsonb_typeof(attachments)='array' and jsonb_array_length(attachments)<=5),
 created_by uuid not null,
 updated_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.meeting_minutes enable row level security;
revoke all on public.meeting_minutes from public, anon, authenticated;
grant select, insert, update on public.meeting_minutes to service_role;
create index meeting_minutes_asada_date_idx on public.meeting_minutes(asada_id,visit_date desc,created_at desc,id);
