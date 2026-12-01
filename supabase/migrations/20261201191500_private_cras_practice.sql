create table public.cras_private_practice (
  user_id uuid primary key references auth.users(id) on delete cascade,
  original jsonb not null check (jsonb_typeof(original) = 'object'),
  draft jsonb check (draft is null or jsonb_typeof(draft) = 'object'),
  revision integer not null default 0 check (revision >= 0),
  updated_at timestamptz not null default now()
);
alter table public.cras_private_practice enable row level security;
revoke all on table public.cras_private_practice from public, anon, authenticated;
grant select on table public.cras_private_practice to service_role;
grant update (draft, revision, updated_at) on table public.cras_private_practice to service_role;
