-- Reserve short commercial quote numbers independently of saved customer documents.
-- No customer information is recorded when a PDF is generated without saving.
create table public.commercial_quote_numbers (
  quote_id uuid primary key,
  number integer generated always as identity (sequence name public.commercial_quote_number_seq start with 1000 minvalue 1000 maxvalue 99999 no cycle) not null unique,
  created_at timestamptz not null default now()
);
alter table public.commercial_quote_numbers enable row level security;
revoke all on table public.commercial_quote_numbers from public, anon, authenticated;
revoke all on sequence public.commercial_quote_number_seq from public, anon, authenticated;
grant select, insert on table public.commercial_quote_numbers to service_role;
grant usage, select on sequence public.commercial_quote_number_seq to service_role;
notify pgrst, 'reload schema';
