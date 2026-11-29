create table public.advisory_proposals (
 id uuid primary key,
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 10000),
 pdf_base64 text not null check (char_length(pdf_base64) between 1 and 2796204),
 pdf_sha256 text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
 revision integer not null default 1 check (revision > 0),
 created_by uuid not null,
 updated_by uuid not null,
 created_at timestamptz not null default now(),
 updated_at timestamptz not null default now()
);
alter table public.advisory_proposals enable row level security;
revoke all on public.advisory_proposals from public, anon, authenticated, service_role;
grant select, insert, update, delete on public.advisory_proposals to service_role;
create index advisory_proposals_updated_idx on public.advisory_proposals(updated_at desc,id);
