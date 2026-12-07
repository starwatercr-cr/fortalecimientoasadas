create table public.administration_contracts (
  id uuid primary key,
  asada text not null check (char_length(btrim(asada)) between 1 and 200),
  reference text not null check (char_length(btrim(reference)) between 1 and 45),
  created_at timestamptz not null default now(),
  created_by uuid not null,
  pdf_base64 text not null check (char_length(pdf_base64) between 136 and 2796204),
  pdf_sha256 text not null check (pdf_sha256 ~ '^[a-f0-9]{64}$')
);
create index administration_contracts_archive_order_idx on public.administration_contracts (created_at desc, id desc);
alter table public.administration_contracts enable row level security;
revoke all on table public.administration_contracts from public, anon, authenticated, service_role;
grant select, insert on table public.administration_contracts to service_role;
notify pgrst, 'reload schema';
