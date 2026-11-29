alter table public.technical_study_proposals
 add column revision integer not null default 1 check (revision > 0),
 add column updated_at timestamptz;
alter table public.technical_study_proposals
 drop constraint technical_study_proposals_previous_id_fkey,
 add constraint technical_study_proposals_previous_id_fkey foreign key (previous_id)
 references public.technical_study_proposals(id) on delete set null;
grant update, delete on public.technical_study_proposals to service_role;
