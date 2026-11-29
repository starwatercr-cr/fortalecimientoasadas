create table public.technical_study_proposals (
 id uuid primary key,
 source_invitation_id uuid references public.technical_study_quote_invitations(id),
 previous_id uuid references public.technical_study_proposals(id),
 payload jsonb not null check (jsonb_typeof(payload) = 'object' and octet_length(payload::text) <= 24000),
 pdf_base64 text not null check (char_length(pdf_base64) between 1 and 2796204),
 pdf_sha256 text not null check (pdf_sha256 ~ '^[0-9a-f]{64}$'),
 created_by uuid not null,
 created_at timestamptz not null default now(),
 check (previous_id is null or previous_id <> id)
);
alter table public.technical_study_proposals enable row level security;
revoke all on public.technical_study_proposals from public, anon, authenticated, service_role;
grant select, insert on public.technical_study_proposals to service_role;
create index technical_study_proposal_created_idx on public.technical_study_proposals(created_at desc,id);
create index technical_study_proposal_invitation_idx on public.technical_study_proposals(source_invitation_id) where source_invitation_id is not null;
create index technical_study_proposal_previous_idx on public.technical_study_proposals(previous_id) where previous_id is not null;
